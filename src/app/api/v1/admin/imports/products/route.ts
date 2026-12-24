import { db } from "@/lib/db";
import { ok, err, GUARD_FORBIDDEN } from "@/lib/api";
import { requireStaff } from "@/lib/guard";
import { parseCsv, tableToObjects } from "@/lib/csv";
import { logAudit } from "@/lib/audit";
import { digitsToLatin } from "@/lib/money";

export const runtime = "nodejs";

type Row = Record<string, string>;

const WARNINGS = { newBrand: "برند جدید ساخته شد", noStock: "موجودی وارد نشده؛ بدون تغییر ماند", noPriceUpdate: "قیمت وارد نشده؛ بدون تغییر ماند" } as const;

function parseAttrs(s: string): [string, string][] {
  return s.split("|").map((p) => p.split("=", 2) as [string, string]).filter((p) => p[0]?.trim() && p[1] !== undefined);
}

/** POST /api/v1/admin/imports/products — ورود گروهی CSV با Dry Run و گزارش خطا (بخش ۷ سند) */
export async function POST(req: Request) {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return err("BAD_REQUEST", "فایل باید به‌صورت multipart/form-data ارسال شود");
  }
  const file = form.get("file") as File | null;
  const mode = (form.get("mode") as string) === "COMMIT" ? "COMMIT" : "DRY_RUN";
  const warehouseId = (form.get("warehouseId") as string) || null;
  if (!file) return err("NO_FILE", "فایل CSV الزامی است");
  if (file.size > 5 * 1024 * 1024) return err("TOO_LARGE", "حداکثر حجم فایل ۵ مگابایت است");

  const text = await file.text();
  const table = parseCsv(text);
  if (table.length < 2) return err("EMPTY_FILE", "فایل خالی است یا فقط سرستون دارد");
  const rows = tableToObjects(table);

  const job = await db.importJob.create({
    data: { filename: file.name, mode, status: "RUNNING", totalRows: rows.length, userId: user.id },
  });

  // داده‌های مرجع
  const categories = await db.category.findMany({ include: { attributes: true } });
  const catBySlug = new Map(categories.map((c) => [c.slug, c]));
  const brands = await db.brand.findMany();
  const brandByName = new Map(brands.map((b) => [b.name.trim(), b]));
  const suppliers = await db.supplier.findMany();
  const supByCode = new Map(suppliers.map((s) => [s.code, s]));
  const warehouses = await db.warehouse.findMany();
  const central = warehouses.find((w) => w.isCentral) ?? warehouses[0];
  const wh = warehouseId && warehouses.some((w) => w.id === warehouseId) ? warehouseId : central?.id;

  const seenSkus = new Set<string>();
  const results: { rowNo: number; sku: string | null; status: string; message: string | null; data: Row }[] = [];
  let okRows = 0, errorRows = 0, warnRows = 0;

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const rowNo = i + 2; // +2: سرستون و شروع از ۱
    const sku = digitsToLatin(row["sku"] ?? "").trim();
    const messages: string[] = [];
    const blockers: string[] = [];

    if (!sku) blockers.push("SKU الزامی است");
    else if (seenSkus.has(sku)) blockers.push("SKU در این فایل تکراری است");
    if (sku) seenSkus.add(sku);

    if (!row["name_fa"]?.trim()) blockers.push("نام فارسی الزامی است");

    const cat = catBySlug.get(row["category_slug"]?.trim() ?? "");
    if (!cat) blockers.push(`دسته «${row["category_slug"]}» یافت نشد`);

    let priceCash: bigint | null = null;
    if (row["price_cash_toman"]?.trim()) {
      const n = Number(digitsToLatin(row["price_cash_toman"]).replace(/,/g, ""));
      if (!isFinite(n) || n <= 0) blockers.push("قیمت فروش باید عدد مثبت باشد (تومان)");
      else priceCash = BigInt(Math.round(n * 10));
    } else {
      messages.push(WARNINGS.noPriceUpdate);
    }

    let stock: number | null = null;
    if (row["stock"]?.trim()) {
      const n = Number(digitsToLatin(row["stock"]));
      if (!isFinite(n) || n < 0) blockers.push("موجودی باید عدد نامنفی باشد");
      else stock = Math.floor(n);
    } else {
      messages.push(WARNINGS.noStock);
    }

    // برند: موجود یا ایجاد با هشدار
    let brandId: string | null = null;
    if (row["brand"]?.trim()) {
      const b = brandByName.get(row["brand"].trim());
      if (b) brandId = b.id;
      else {
        const nb = await db.brand.create({ data: { name: row["brand"].trim() } });
        brandByName.set(nb.name, nb);
        brandId = nb.id;
        messages.push(WARNINGS.newBrand);
      }
    }
    if (!brandId && !blockers.some((x) => x.startsWith("برند"))) {
      // برند برای محصول جدید الزامی است؛ برای به‌روزرسانی اختیاری
      const existing = sku ? await db.product.findUnique({ where: { sku } }) : null;
      if (!existing) blockers.push("برند الزامی است (برای محصول جدید)");
    }

    // تأمین‌کننده
    let supplierId: string | null = user.role === "SUPPLIER" ? (user.supplierId ?? null) : null;
    if (user.role !== "SUPPLIER" && row["supplier_code"]?.trim()) {
      const s = supByCode.get(row["supplier_code"].trim());
      if (!s) messages.push(`تأمین‌کننده «${row["supplier_code"]}» یافت نشد؛ بدون تغییر`);
      else supplierId = s.id;
    }

    // ویژگی‌های پویا
    const attrPairs = parseAttrs(row["attributes"] ?? "");
    const validatedAttrs: { key: string; value: string; warn?: string }[] = [];
    if (cat) {
      const attrByKey = new Map(cat.attributes.map((a) => [a.key, a]));
      for (const [k, v] of attrPairs) {
        const a = attrByKey.get(k.trim());
        if (!a) { validatedAttrs.push({ key: k, value: v, warn: `ویژگی «${k}» برای دسته تعریف نشده؛ نادیده گرفته شد` }); continue; }
        if (a.type === "NUMBER" && !isFinite(Number(digitsToLatin(v)))) blockers.push(`مقدار عددی نامعتبر برای «${k}»`);
        else if (a.type === "BOOLEAN" && !["true", "false", "1", "0"].includes(v.trim().toLowerCase())) blockers.push(`مقدار بولی نامعتبر برای «${k}»`);
        else if (a.type === "ENUM") {
          const opts = a.options ? (JSON.parse(a.options) as string[]) : [];
          if (opts.length > 0 && !opts.includes(v.trim())) blockers.push(`گزینه نامعتبر برای «${k}» (مجاز: ${opts.join("، ")})`);
          else validatedAttrs.push({ key: k, value: v });
        } else validatedAttrs.push({ key: k, value: v });
      }
      // ویژگی‌های اجباری دسته برای محصول جدید
      const existing = sku ? await db.product.findUnique({ where: { sku } }) : null;
      if (!existing) {
        for (const a of cat.attributes) {
          if (a.isRequired && !validatedAttrs.some((x) => x.key === a.key)) {
            blockers.push(`ویژگی اجباری «${a.name}» (${a.key}) ثبت نشده است`);
          }
        }
      }
    }

    const status = blockers.length > 0 ? "ERROR" : messages.length > 0 ? "WARNING" : "OK";
    const message = [...blockers, ...messages].join(" | ") || null;
    if (status === "ERROR") errorRows++;
    else if (status === "WARNING") warnRows++;
    else okRows++;

    await db.importRow.create({
      data: { jobId: job.id, rowNo, sku: sku || null, status, message, data: JSON.stringify(row) },
    });
    results.push({ rowNo, sku: sku || null, status, message, data: row });

    // اجرای نهایی: درج یا به‌روزرسانی انتخابی
    if (mode === "COMMIT" && status !== "ERROR" && cat && sku && row["name_fa"]?.trim()) {
      const existing = await db.product.findUnique({ where: { sku } });
      const data = {
        nameFa: row["name_fa"].trim(),
        nameLatin: row["name_latin"]?.trim() || undefined,
        model: row["model"]?.trim() || undefined,
        brandId: brandId ?? undefined,
        categoryId: cat.id,
        supplierId: supplierId ?? undefined,
        shortDesc: row["short_desc"]?.trim() || undefined,
        priceCash: priceCash ?? undefined,
        priceMarket: row["price_market_toman"]?.trim() ? BigInt(Math.round(Number(digitsToLatin(row["price_market_toman"]).replace(/,/g, "")) * 10)) : undefined,
        warrantyMonths: row["warranty_months"]?.trim() ? Number(digitsToLatin(row["warranty_months"])) : undefined,
        isHeavy: row["is_heavy"] === "1" || row["is_heavy"] === "true",
        requiresInstall: row["requires_install"] === "1" || row["requires_install"] === "true",
        mainImage: row["image_url"]?.trim() || undefined,
        // کاربر کارخانه نمی‌تواند مستقیماً منتشر کند (بخش ۶ سند)
        status: user.role === "SUPPLIER" ? (existing ? undefined : "REVIEW") : (row["status"]?.trim() || (existing ? undefined : "DRAFT")),
      };
      let productId: string;
      if (existing) {
        const upd = await db.product.update({ where: { id: existing.id }, data });
        productId = upd.id;
        if (priceCash && priceCash !== existing.priceCash) {
          await db.priceHistory.create({ data: { productId: upd.id, source: "INTERNAL", priceType: "CASH", amount: priceCash } });
        }
      } else {
        const created = await db.product.create({
          data: { ...data, sku, priceCash: priceCash ?? 0n, priceMarket: data.priceMarket ?? null, status: data.status ?? (user.role === "SUPPLIER" ? "REVIEW" : "DRAFT") } as never,
        });
        productId = created.id;
        await db.priceHistory.create({ data: { productId, source: "INTERNAL", priceType: "CASH", amount: priceCash ?? 0n } });
      }
      if (row["image_url"]?.trim()) {
        await db.productImage.deleteMany({ where: { productId, url: row["image_url"].trim() } });
        await db.productImage.create({ data: { productId, url: row["image_url"].trim(), alt: row["name_fa"], isMain: true, order: 0 } });
      }
      // ویژگی‌های معتبر
      for (const av of validatedAttrs.filter((x) => !x.warn)) {
        const a = cat.attributes.find((x) => x.key === av.key);
        if (!a) continue;
        await db.productAttribute.upsert({
          where: { productId_attributeId: { productId, attributeId: a.id } },
          create: { productId, attributeId: a.id, value: av.value.trim() },
          update: { value: av.value.trim() },
        });
      }
      // موجودی فقط انبار مشخص (فایل یک کارخانه موجودی دیگری را تغییر نمی‌دهد)
      if (stock !== null && wh) {
        await db.inventoryBalance.upsert({
          where: { productId_warehouseId: { productId, warehouseId: wh } },
          create: { productId, warehouseId: wh, qty: stock },
          update: { qty: stock },
        });
        await db.stockMovement.create({
          data: { productId, warehouseId: wh, qty: stock, type: "RESTOCK", refType: "IMPORT", refId: job.id, note: `ورود گروهی (${file.name})` },
        });
      }
    }
  }

  await db.importJob.update({
    where: { id: job.id },
    data: { status: "DONE", okRows, errorRows, warnRows, finishedAt: new Date() },
  });
  await logAudit({
    action: "IMPORT_RUN", entity: "import_job", entityId: job.id,
    after: { mode, total: rows.length, okRows, errorRows, warnRows, filename: file.name },
  });

  return ok({
    job: { id: job.id, mode, totalRows: rows.length, okRows, errorRows, warnRows, filename: file.name },
    preview: results.slice(0, 50),
  });
}

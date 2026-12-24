/**
 * LEVINO — به‌روزرسانی کاتالوگ نسخه 1.3.1 (idempotent — پس از هر استقرار اجرا می‌شود)
 *  ۱) افزودن ۱۳ بخاری جدید با عکس و قیمت واقعی ترب (در صورت نبود)
 *  ۲) به‌روزرسانی قیمت‌های ۱۴۰۵ محصولات موجود + ثبت در تاریخچه قیمت + لاگ ممیزی
 *  ۳) اصلاح تصویر اصلی محصولات قدیمی از svg به jpg واقعی
 *  ۴) واحد ویژگی «توان حرارتی» دسته بخاری (وات/کیلوکالری)
 *  ۵) ترمیم اسناد محصول: URL دفترچه راهنما و ضمانت‌نامه به صفحهٔ سند واقعی (/docs/…)
 * هیچ داده‌ای حذف نمی‌شود؛ اجرای مکرر بدون اثر است.
 */
import { PrismaClient } from "@prisma/client";
import {
  HEATER_BRANDS, HEATER_PRODUCTS, PRICE_REFRESH, THERMAL_POWER_UNIT, T,
} from "../prisma/heater-catalog";

const db = new PrismaClient();
const day = (n: number) => new Date(Date.now() + n * 86400000);

/** مولد اعداد شبه‌تصادفی قطعی (مطابق seed) */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

async function ensureBrands() {
  let created = 0;
  for (const [name, latin] of HEATER_BRANDS) {
    const exists = await db.brand.findUnique({ where: { name } });
    if (exists) continue;
    await db.brand.create({ data: { name, nameLatin: latin } });
    created++;
  }
  if (created > 0) console.log(`✔ ${created} برند جدید ساخته شد (${HEATER_BRANDS.map((b) => b[0]).join("، ")})`);
}

async function ensureThermalPowerUnit() {
  const heater = await db.category.findUnique({ where: { slug: "heater" }, include: { attributes: true } });
  if (!heater) return;
  const tp = heater.attributes.find((a) => a.key === "thermal_power");
  if (!tp || tp.unit === THERMAL_POWER_UNIT) return;
  await db.categoryAttribute.update({ where: { id: tp.id }, data: { unit: THERMAL_POWER_UNIT } });
  console.log(`✔ واحد «توان حرارتی» به «${THERMAL_POWER_UNIT}» تغییر کرد`);
}

async function ensureHeaterProducts() {
  const cat = await db.category.findUnique({ where: { slug: "heater" }, include: { attributes: true } });
  if (!cat) {
    console.log("⚠ دسته heater یافت نشد — محصولات بخاری نادیده گرفته شدند");
    return;
  }
  const attrIds: Record<string, string> = {};
  for (const a of cat.attributes) attrIds[a.key] = a.id;
  const central =
    (await db.warehouse.findFirst({ where: { isCentral: true } })) ??
    (await db.warehouse.findFirst());
  const alborz = await db.supplier.findUnique({ where: { code: "SUP-ALBORZ" } });

  let created = 0;
  for (const def of HEATER_PRODUCTS) {
    const exists = await db.product.findUnique({ where: { sku: def.sku } });
    if (exists) continue;

    const brand = await db.brand.findUnique({ where: { name: def.brand } });
    if (!brand) {
      console.log(`⚠ برند ${def.brand} برای ${def.sku} یافت نشد — رد شد`);
      continue;
    }
    if (!alborz || !central) {
      console.log("⚠ تأمین‌کننده/انبار مرکزی یافت نشد — محصولات بخاری نادیده گرفته شدند");
      return;
    }

    const prod = await db.product.create({
      data: {
        sku: def.sku, nameFa: def.name, nameLatin: def.latin, model: def.latin,
        brandId: brand.id, categoryId: cat.id, supplierId: alborz.id,
        shortDesc: def.short,
        description: `${def.name} — محصولی از ${def.brand} با ضمانت رسمی ${def.brand} به مدت ${def.warrantyMonths} ماه. گارانتی و خدمات پس از فروش در سراسر کشور برقرار است. قیمت این کالا بر اساس کف قیمت بازار (ترب) تعیین شده است.`,
        packageContents: "دستگاه اصلی، دفترچه راهنما، کارت ضمانت، لوازم جانبی پایه",
        priceCash: T(def.cash), priceMarket: T(def.market), priceSupplier: T(def.supplierPrice),
        status: "PUBLISHED", warrantyMonths: def.warrantyMonths, warrantyProvider: def.brand,
        weightGrams: def.weight, isHeavy: def.weight >= 20000, requiresInstall: false,
        featured: def.featured ?? false, mainImage: `/products/${def.sku}.jpg`,
      },
    });

    for (const [key, value] of Object.entries(def.attrs)) {
      const attrId = attrIds[key];
      if (!attrId || value === undefined) continue;
      await db.productAttribute.create({ data: { productId: prod.id, attributeId: attrId, value } });
    }

    await db.productImage.create({
      data: { productId: prod.id, url: `/products/${def.sku}.jpg`, alt: def.name, isMain: true, order: 0 },
    });
    await db.productDocument.create({
      data: { productId: prod.id, title: `دفترچه راهنما ${def.name}`, url: `/docs/manual/${def.sku}`, type: "MANUAL" },
    });
    await db.productDocument.create({
      data: { productId: prod.id, title: `ضمانت‌نامه ${def.brand}`, url: `/docs/warranty/${def.sku}`, type: "WARRANTY" },
    });

    await db.inventoryBalance.create({
      data: { productId: prod.id, warehouseId: central.id, qty: def.stock },
    });

    // تاریخچه قیمت ۳۰ روزه (پیمایش به سمت قیمت فعلی) — مطابق seed
    const rand = rng(def.sku.split("").reduce((a, c) => a + c.charCodeAt(0), 13));
    const pts = 30;
    const walk: bigint[] = [];
    let cur = Number(prod.priceCash) * (1 + (rand() - 0.3) * 0.12);
    for (let i = 0; i < pts; i++) {
      const target = Number(prod.priceCash);
      cur = cur * 0.86 + target * 0.14 * (1 + (rand() - 0.5) * 0.016);
      walk.push(BigInt(Math.round(cur)));
    }
    walk[pts - 1] = prod.priceCash;
    for (let i = 0; i < pts; i++) {
      await db.priceHistory.create({
        data: {
          productId: prod.id, source: "INTERNAL", priceType: "CASH", amount: walk[i],
          recordedAt: day(-(pts - 1 - i)),
          discountPercent: Number(prod.priceCash) > Number(walk[i])
            ? Math.round(((Number(prod.priceCash) - Number(walk[i])) / Number(prod.priceCash)) * 100)
            : 0,
        },
      });
    }
    // لنگر قیمت ترب (منبع بیرونی) برای شفافیت
    await db.priceHistory.create({
      data: {
        productId: prod.id, source: "TOROB", priceType: "CASH", amount: T(def.torobPrice),
        recordedAt: day(0),
      },
    });

    created++;
    console.log(`✔ بخاری جدید ${def.sku} — ${def.name}`);
  }
  if (created === 0) console.log("بخاری‌های جدید از قبل موجود بودند (بدون تغییر)");
}

async function refreshPrices() {
  const admin = await db.user.findFirst({ where: { role: "ADMIN" } });
  let updated = 0;
  for (const [sku, p] of Object.entries(PRICE_REFRESH)) {
    const prod = await db.product.findUnique({ where: { sku } });
    if (!prod) continue;
    const cash = T(p.cash);
    const market = T(p.market);
    const supplier = T(p.supplier);
    if (prod.priceCash === cash) continue;

    await db.product.update({
      where: { id: prod.id },
      data: { priceCash: cash, priceMarket: market, priceSupplier: supplier },
    });
    await db.priceHistory.create({
      data: { productId: prod.id, source: "INTERNAL", priceType: "CASH", amount: cash, recordedAt: day(0) },
    });
    await db.priceHistory.create({
      data: { productId: prod.id, source: "MARKET", priceType: "MARKET", amount: market, recordedAt: day(0) },
    });
    if (admin) {
      await db.auditLog.create({
        data: {
          userId: admin.id, userPhone: admin.phone, action: "PRICE_UPDATE", entity: "product", entityId: prod.id,
          before: JSON.stringify({ priceCash: prod.priceCash.toString(), priceMarket: prod.priceMarket?.toString() }),
          after: JSON.stringify({ priceCash: cash.toString(), priceMarket: market.toString(), source: "بازار ۱۴۰۵ / ترب" }),
        },
      });
    }
    updated++;
  }
  if (updated > 0) console.log(`✔ قیمت ${updated} محصول به‌روز شد (تاریخچه قیمت + لاگ ممیزی ثبت شد)`);
  else console.log("قیمت‌ها از قبل به‌روز بودند (بدون تغییر)");
}

/** تصویر اصلی محصولات قدیمی: svg مکان‌نما → jpg واقعی (اگر هنوز باقی مانده باشد) */
async function normalizeImages() {
  const prods = await db.product.findMany({
    where: { OR: [{ mainImage: { endsWith: ".svg" } }] },
    select: { id: true, sku: true },
  });
  for (const p of prods) {
    await db.product.update({ where: { id: p.id }, data: { mainImage: `/products/${p.sku}.jpg` } });
    await db.productImage.updateMany({
      where: { productId: p.id, url: `/products/${p.sku}.svg` },
      data: { url: `/products/${p.sku}.jpg` },
    });
  }
  if (prods.length > 0) console.log(`✔ تصویر اصلی ${prods.length} محصول قدیمی به jpg اصلاح شد`);
}

/**
 * ترمیم اسناد محصول (v1.3.1): در نسخه‌های قبلی URL دفترچه/ضمانت به عکس کالا اشاره می‌کرد
 * و کلیک روی سند، صفحهٔ خالی (عکس) باز می‌کرد. این مرحله همهٔ اسناد را به صفحهٔ سند واقعی
 * (/docs/manual/{sku} و /docs/warranty/{sku}) هدایت می‌کند — روی دیتابیس موجود سرور نیز اعمال می‌شود.
 */
async function normalizeDocuments() {
  const prods = await db.product.findMany({
    where: { documents: { some: {} } },
    select: { id: true, sku: true, nameFa: true, warrantyProvider: true, documents: { select: { id: true, type: true, url: true, title: true } } },
  });
  let fixed = 0;
  for (const p of prods) {
    for (const d of p.documents) {
      if (d.type === "MANUAL" && d.url !== `/docs/manual/${p.sku}`) {
        await db.productDocument.update({ where: { id: d.id }, data: { url: `/docs/manual/${p.sku}` } });
        fixed++;
      } else if (d.type === "WARRANTY" && d.url !== `/docs/warranty/${p.sku}`) {
        await db.productDocument.update({
          where: { id: d.id },
          data: { url: `/docs/warranty/${p.sku}`, title: d.title.startsWith("برگه ضمانت") ? d.title.replace("برگه ضمانت", "ضمانت‌نامه") : d.title },
        });
        fixed++;
      }
    }
    // کالاهایی که سند ندارند، سند پیش‌فرض برایشان ساخته می‌شود
    const hasManual = p.documents.some((d) => d.type === "MANUAL");
    const hasWarranty = p.documents.some((d) => d.type === "WARRANTY");
    if (!hasManual) {
      await db.productDocument.create({ data: { productId: p.id, title: `دفترچه راهنما ${p.nameFa}`, url: `/docs/manual/${p.sku}`, type: "MANUAL" } });
      fixed++;
    }
    if (!hasWarranty) {
      await db.productDocument.create({ data: { productId: p.id, title: `ضمانت‌نامه ${p.warrantyProvider ?? "LEVINO"}`, url: `/docs/warranty/${p.sku}`, type: "WARRANTY" } });
      fixed++;
    }
  }
  if (fixed > 0) console.log(`✔ ${fixed} سند محصول ترمیم/ایجاد شد (لینک دفترچه و ضمانت‌نامه به صفحهٔ سند واقعی)`);
  else console.log("اسناد محصولات از قبل سالم بودند (بدون تغییر)");
}

async function main() {
  console.log("==> به‌روزرسانی کاتالوگ v1.3.1 (بخاری‌های ترب + قیمت‌های ۱۴۰۵ + ترمیم اسناد)");
  await ensureBrands();
  await ensureThermalPowerUnit();
  await ensureHeaterProducts();
  await refreshPrices();
  await normalizeImages();
  await normalizeDocuments();
  console.log("✔ کاتالوگ به‌روزرسانی شد (idempotent)");
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => db.$disconnect());

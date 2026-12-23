"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { api, PRODUCT_LABELS } from "@/components/ui";

type CatOption = { id: string; slug: string; name: string };
type Attr = { id: string; key: string; name: string; type: string; unit: string | null; options: string[] | null; isRequired: boolean; isFilterable: boolean };
type Brand = { id: string; name: string };
type Supplier = { id: string; name: string };
type Warehouse = { id: string; name: string; isCentral: boolean };

type FormShape = {
  sku: string; nameFa: string; nameLatin: string; model: string; gtin: string;
  brandId: string; categoryId: string; supplierId: string;
  shortDesc: string; description: string; packageContents: string;
  priceCash: string; priceMarket: string; priceSupplier: string;
  status: string; warrantyMonths: string; warrantyProvider: string;
  weightGrams: string; isHeavy: boolean; requiresInstall: boolean; featured: boolean;
  mainImage: string;
};

const EMPTY: FormShape = {
  sku: "", nameFa: "", nameLatin: "", model: "", gtin: "",
  brandId: "", categoryId: "", supplierId: "",
  shortDesc: "", description: "", packageContents: "",
  priceCash: "", priceMarket: "", priceSupplier: "",
  status: "DRAFT", warrantyMonths: "", warrantyProvider: "",
  weightGrams: "", isHeavy: false, requiresInstall: false, featured: false, mainImage: "",
};

export default function ProductFormPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const isEdit = Boolean(id);
  const [form, setForm] = useState<FormShape>(EMPTY);
  const [images, setImages] = useState<{ url: string; alt?: string }[]>([]);
  const [attrs, setAttrs] = useState<Record<string, string>>({});
  const [cats, setCats] = useState<CatOption[]>([]);
  const [leafAttrs, setLeafAttrs] = useState<Attr[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [stockAdj, setStockAdj] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<{ categories: { name: string; children: { id: string; slug: string; name: string }[] }[] }>("/api/v1/categories").then((d) => {
      const flat: { id: string; slug: string; name: string }[] = [];
      for (const g of d.categories) for (const leaf of g.children) flat.push({ id: leaf.id, slug: leaf.slug, name: `${g.name} → ${leaf.name}` });
      setCats(flat);
    }).catch(() => {});
    api<{ brands: Brand[] }>("/api/v1/brands").then((d) => setBrands(d.brands)).catch(() => {});
    api<{ suppliers: Supplier[] }>("/api/v1/admin/suppliers").then((d) => setSuppliers(d.suppliers)).catch(() => {});
    api<{ warehouses: Warehouse[] }>("/api/v1/admin/warehouses").then((d) => setWarehouses(d.warehouses)).catch(() => {});

    if (isEdit) {
      api<{ product: Record<string, unknown> & { attributes: { key: string; value: string }[]; images: { url: string; alt?: string }[] } }>(`/api/v1/admin/products/${id}`)
        .then((d) => {
          const p = d.product;
          setForm({
            sku: p.sku as string, nameFa: p.nameFa as string, nameLatin: (p.nameLatin as string) ?? "",
            model: (p.model as string) ?? "", gtin: (p.gtin as string) ?? "",
            brandId: (p.brandId as string) ?? "", categoryId: (p.categoryId as string) ?? "",
            supplierId: (p.supplierId as string) ?? "",
            shortDesc: (p.shortDesc as string) ?? "", description: (p.description as string) ?? "",
            packageContents: (p.packageContents as string) ?? "",
            priceCash: String(Number(p.priceCash) / 10), priceMarket: p.priceMarket ? String(Number(p.priceMarket) / 10) : "",
            priceSupplier: p.priceSupplier ? String(Number(p.priceSupplier) / 10) : "",
            status: p.status as string, warrantyMonths: p.warrantyMonths ? String(p.warrantyMonths) : "",
            warrantyProvider: (p.warrantyProvider as string) ?? "",
            weightGrams: p.weightGrams ? String(p.weightGrams) : "",
            isHeavy: !!p.isHeavy, requiresInstall: !!p.requiresInstall, featured: !!p.featured,
            mainImage: (p.mainImage as string) ?? "",
          });
          setImages(p.images);
          setAttrs(Object.fromEntries(p.attributes.map((a) => [a.key, a.value])));
        })
        .catch((e) => setError((e as Error).message));
    }
  }, [id, isEdit]);

  useEffect(() => {
    if (!form.categoryId) { setLeafAttrs([]); return; }
    api<{ categories: { children: { id: string; attributes: Attr[] }[] }[] }>("/api/v1/categories").then((d) => {
      for (const g of d.categories) {
        const leaf = g.children.find((c) => c.id === form.categoryId);
        if (leaf) { setLeafAttrs(leaf.attributes); return; }
      }
      setLeafAttrs([]);
    }).catch(() => {});
  }, [form.categoryId]);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      const body = {
        ...form,
        priceCash: form.priceCash || "0",
        images: images.filter((i) => i.url?.trim()),
        attributes: Object.entries(attrs).filter(([, v]) => v?.trim()).map(([key, value]) => ({ key, value })),
        ...(isEdit ? { stockAdjust: Object.entries(stockAdj).filter(([, v]) => v && Number(v) !== 0).map(([warehouseId, v]) => ({ warehouseId, qty: Number(v) })) } : {}),
      };
      if (isEdit) {
        await api(`/api/v1/admin/products/${id}`, { method: "PATCH", body });
        router.push("/admin/products");
      } else {
        const d = await api<{ product: { id: string } }>("/api/v1/admin/products", { body });
        router.push(`/admin/products/${d.product.id}`);
      }
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  async function deactivate() {
    if (!isEdit) return;
    await api(`/api/v1/admin/products/${id}`, { method: "DELETE" });
    router.push("/admin/products");
  }

  const priceFields = useMemo(() => [
    ["priceCash", "قیمت فروش نقدی (تومان) *"],
    ["priceMarket", "قیمت مرجع بازار (تومان)"],
    ["priceSupplier", "قیمت تأمین‌کننده (تومان)"],
  ] as [keyof FormShape, string][], []);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-black text-slate-800">{isEdit ? "ویرایش محصول" : "محصول جدید"}</h1>
        {isEdit && (
          <div className="flex gap-2">
            <button onClick={save} disabled={busy} className="btn-primary">ذخیره تغییرات</button>
            <button onClick={deactivate} className="btn-danger">غیرفعال‌سازی</button>
          </div>
        )}
      </div>

      {error && <div className="rounded-xl bg-rose-50 px-4 py-2 text-sm text-rose-700">{error}</div>}

      <div className="grid gap-5 xl:grid-cols-[1fr,380px]">
        <div className="space-y-5">
          <div className="card grid gap-3 p-5 sm:grid-cols-2">
            <div><label className="label">SKU (شناسه یکتا) *</label><input className="input" dir="ltr" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} disabled={isEdit} /></div>
            <div><label className="label">نام فارسی *</label><input className="input" value={form.nameFa} onChange={(e) => setForm({ ...form, nameFa: e.target.value })} /></div>
            <div><label className="label">نام لاتین / مدل سازنده</label><input className="input" dir="ltr" value={form.nameLatin} onChange={(e) => setForm({ ...form, nameLatin: e.target.value })} /></div>
            <div><label className="label">GTIN/EAN (در صورت وجود)</label><input className="input" dir="ltr" value={form.gtin} onChange={(e) => setForm({ ...form, gtin: e.target.value })} /></div>
            <div><label className="label">برند *</label>
              <select className="input" value={form.brandId} onChange={(e) => setForm({ ...form, brandId: e.target.value })}>
                <option value="">انتخاب برند…</option>
                {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
            <div><label className="label">دسته *</label>
              <select className="input" value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
                <option value="">انتخاب دسته…</option>
                {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div><label className="label">تأمین‌کننده / کارخانه</label>
              <select className="input" value={form.supplierId} onChange={(e) => setForm({ ...form, supplierId: e.target.value })}>
                <option value="">—</option>
                {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div><label className="label">وضعیت انتشار</label>
              <select className="input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                {Object.entries(PRODUCT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
          </div>

          {leafAttrs.length > 0 && (
            <div className="card p-5">
              <h2 className="mb-1 font-black text-slate-800">ویژگی‌های تخصصی دسته (پویا)</h2>
              <p className="mb-4 text-xs text-slate-400">
                مقدار نامعلوم را خالی بگذارید؛ «اعلام‌نشده» ثبت می‌شود و صفر وارد نمی‌شود. (بخش ۵ سند)
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                {leafAttrs.map((a) => (
                  <div key={a.key}>
                    <label className="label">
                      {a.name}{a.unit ? ` (${a.unit})` : ""}{a.isRequired && <span className="text-rose-500"> *</span>}
                    </label>
                    {a.type === "ENUM" ? (
                      <select className="input" value={attrs[a.key] ?? ""} onChange={(e) => setAttrs({ ...attrs, [a.key]: e.target.value })}>
                        <option value="">اعلام‌نشده</option>
                        {(a.options ?? []).map((o) => <option key={o} value={o}>{o}</option>)}
                      </select>
                    ) : a.type === "BOOLEAN" ? (
                      <select className="input" value={attrs[a.key] ?? ""} onChange={(e) => setAttrs({ ...attrs, [a.key]: e.target.value })}>
                        <option value="">اعلام‌نشده</option>
                        <option value="true">دارد</option>
                        <option value="false">ندارد</option>
                      </select>
                    ) : (
                      <input
                        className="input" type={a.type === "NUMBER" ? "number" : "text"} step="any"
                        value={attrs[a.key] ?? ""}
                        onChange={(e) => setAttrs({ ...attrs, [a.key]: e.target.value })}
                        placeholder={a.type === "NUMBER" ? "عدد" : "متن"}
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="card grid gap-3 p-5 sm:grid-cols-2">
            {priceFields.map(([key, label]) => (
              <div key={key}>
                <label className="label">{label}</label>
                <input className="input" inputMode="numeric" value={form[key] as string} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
              </div>
            ))}
            <div><label className="label">ضمانت (ماه)</label><input className="input" inputMode="numeric" value={form.warrantyMonths} onChange={(e) => setForm({ ...form, warrantyMonths: e.target.value })} /></div>
            <div><label className="label">ضمانت‌کننده</label><input className="input" value={form.warrantyProvider} onChange={(e) => setForm({ ...form, warrantyProvider: e.target.value })} /></div>
            <div><label className="label">وزن (گرم)</label><input className="input" inputMode="numeric" value={form.weightGrams} onChange={(e) => setForm({ ...form, weightGrams: e.target.value })} /></div>
            <div className="space-y-2 pt-6">
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.isHeavy} onChange={(e) => setForm({ ...form, isHeavy: e.target.checked })} /> کالای حجیم (باربری)</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.requiresInstall} onChange={(e) => setForm({ ...form, requiresInstall: e.target.checked })} /> نیازمند نصب تخصصی</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.featured} onChange={(e) => setForm({ ...form, featured: e.target.checked })} /> نمایش در پیشنهاد ویژه</label>
            </div>
            <div className="sm:col-span-2"><label className="label">شرح کوتاه</label><input className="input" value={form.shortDesc} onChange={(e) => setForm({ ...form, shortDesc: e.target.value })} /></div>
            <div className="sm:col-span-2"><label className="label">شرح کامل</label><textarea className="input" rows={4} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
            <div className="sm:col-span-2"><label className="label">محتویات بسته</label><input className="input" value={form.packageContents} onChange={(e) => setForm({ ...form, packageContents: e.target.value })} /></div>
          </div>

          <div className="card p-5">
            <h2 className="mb-3 font-black text-slate-800">تصاویر (URL یا مسیر فایل)</h2>
            <div className="space-y-2">
              {images.map((img, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input className="input" dir="ltr" value={img.url} onChange={(e) => setImages(images.map((x, j) => (j === i ? { url: e.target.value } : x)))} />
                  <button onClick={() => setImages(images.filter((_, j) => j !== i))} className="btn-danger btn-sm">حذف</button>
                </div>
              ))}
              <button onClick={() => setImages([...images, { url: "" }])} className="btn-outline btn-sm">+ افزودن تصویر</button>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          {!isEdit && (
            <button onClick={save} disabled={busy} className="btn-primary w-full">ایجاد محصول</button>
          )}
          <div className="card p-5">
            <h2 className="mb-3 font-black text-slate-800">تصویر اصلی</h2>
            <input className="input" dir="ltr" placeholder="/products/SKU.svg" value={form.mainImage} onChange={(e) => setForm({ ...form, mainImage: e.target.value })} />
            {form.mainImage && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={form.mainImage} alt="" className="mt-3 aspect-square w-full rounded-xl object-cover" />
            )}
          </div>

          {isEdit && warehouses.length > 0 && (
            <div className="card p-5">
              <h2 className="mb-3 font-black text-slate-800">اصلاح موجودی انبار</h2>
              <div className="space-y-3">
                {warehouses.map((w) => (
                  <div key={w.id}>
                    <label className="label">{w.name}{w.isCentral ? " (مرکزی)" : ""} — افزایش/کاهش</label>
                    <input className="input" inputMode="numeric" placeholder="مثلاً 5 یا -2" value={stockAdj[w.id] ?? ""} onChange={(e) => setStockAdj({ ...stockAdj, [w.id]: e.target.value })} />
                  </div>
                ))}
              </div>
              <button onClick={save} disabled={busy} className="btn-primary mt-3 w-full">اعمال و ذخیره</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

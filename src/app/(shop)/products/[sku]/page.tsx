import { notFound } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { formatToman } from "@/lib/money";
import { AddToCartBox, PriceHistorySection, ProductGallery, ReviewSection, PriceAlertButton } from "./detail-client";
import { InstallmentSteps, ProductCard } from "@/components/ui";
import { PRODUCT_STATUS_LABEL } from "@/lib/status";
import { DOC_TYPE_FA } from "@/lib/doc-content";

export const dynamic = "force-dynamic";

export default async function ProductPage({ params }: { params: Promise<{ sku: string }> }) {
  const { sku } = await params;
  const product = await db.product.findFirst({
    where: { OR: [{ sku }, { id: sku }] },
    include: {
      brand: true,
      category: { include: { parent: true, attributes: { orderBy: { order: "asc" } } } },
      supplier: { select: { name: true } },
      attributes: { include: { attribute: true } },
      images: { orderBy: { order: "asc" } },
      documents: true,
      inventory: { include: { warehouse: true } },
    },
  });
  if (!product) notFound();

  const available = product.inventory.reduce((a, b) => a + Math.max(0, b.qty - b.reserved), 0);

  // طرح‌های اقساط مجاز
  const providers = await db.creditProvider.findMany({
    where: { active: true },
    include: { plans: { where: { active: true }, orderBy: { priority: "desc" } } },
  });
  const plans = providers.flatMap((prov) =>
    prov.plans
      .filter((pl) => {
        if (product.priceCash < pl.minAmount || product.priceCash > pl.maxAmount) return false;
        if (!pl.categoryIds) return true;
        try {
          const ids = JSON.parse(pl.categoryIds) as string[];
          return ids.length === 0 || ids.includes(product.categoryId);
        } catch {
          return true;
        }
      })
      .map((pl) => ({
        id: pl.id, title: pl.title, providerCode: prov.code, providerName: prov.name,
        downPaymentPercent: pl.downPaymentPercent,
        monthsOptions: JSON.parse(pl.monthsOptions || "[]") as number[],
        feePercent: pl.feePercent,
      }))
  );

  const attrValues = new Map(product.attributes.map((a) => [a.attribute.key, a.value]));

  // کالاهای مشابه (ترب): همان دسته
  const similar = await db.product.findMany({
    where: { categoryId: product.categoryId, status: "PUBLISHED", id: { not: product.id } },
    include: { brand: { select: { name: true } }, inventory: true },
    orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
    take: 4,
  });

  // میانگین امتیاز تأییدشده برای نمایش در بالای صفحه
  const reviewAgg = await db.review.aggregate({
    where: { productId: product.id, status: "APPROVED" },
    _avg: { overall: true }, _count: true,
  });

  return (
    <div className="space-y-8">
      {/* breadcrumb */}
      <nav className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
        <Link href="/" className="rounded-lg bg-white px-2.5 py-1 font-bold shadow-sm transition hover:text-indigo-600">خانه</Link>
        <span>/</span>
        <Link href="/products" className="rounded-lg bg-white px-2.5 py-1 font-bold shadow-sm transition hover:text-indigo-600">فروشگاه</Link>
        {product.category.parent && (
          <>
            <span>/</span>
            <Link href={`/products?category=${product.category.parent.slug}`} className="rounded-lg bg-white px-2.5 py-1 font-bold shadow-sm transition hover:text-indigo-600">
              {product.category.parent.name}
            </Link>
          </>
        )}
        <span>/</span>
        <Link href={`/products?category=${product.category.slug}`} className="rounded-lg bg-indigo-50 px-2.5 py-1 font-bold text-indigo-700">
          {product.category.name}
        </Link>
      </nav>

      {product.status !== "PUBLISHED" && (
        <div className="rounded-2xl bg-amber-50 px-4 py-3 text-sm font-bold text-amber-800">
          این کالا در وضعیت «{PRODUCT_STATUS_LABEL[product.status]}» است و به‌صورت عمومی نمایش داده می‌شود ولی قابل خرید نیست.
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_1fr_360px]">
        <ProductGallery
          images={product.images.map((i) => ({ url: i.url, alt: i.alt }))}
          name={product.nameFa}
          sku={product.sku}
        />

        <div className="space-y-5">
          <div>
            <div className="text-sm font-bold text-indigo-500">{product.brand.name} {product.nameLatin ? <span className="text-slate-400">— {product.nameLatin}</span> : ""}</div>
            <h1 className="mt-1 text-2xl font-black leading-relaxed text-slate-900">{product.nameFa}</h1>
            <div className="mt-3 flex flex-wrap gap-2 text-xs">
              {reviewAgg._count > 0 && (
                <a href="#reviews" className="badge bg-amber-50 text-amber-700 hover:bg-amber-100">
                  ★ {reviewAgg._avg.overall ? new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 1 }).format(reviewAgg._avg.overall) : "۰"} از ۵ ({new Intl.NumberFormat("fa-IR").format(reviewAgg._count)} نظر)
                </a>
              )}
              <span className="badge bg-slate-100 text-slate-500">SKU: {product.sku}</span>
              {product.warrantyMonths && (
                <span className="badge bg-emerald-50 text-emerald-700">
                  ضمانت {product.warrantyProvider} — {product.warrantyMonths} ماه
                </span>
              )}
              {product.isHeavy && <span className="badge bg-amber-50 text-amber-700">ارسال با باربری</span>}
              {product.requiresInstall && <span className="badge bg-sky-50 text-sky-700">نیازمند نصب تخصصی</span>}
            </div>
          </div>

          <div className="card p-5">
            <h3 className="mb-3 font-black text-slate-900">مشخصات فنی</h3>
            <div className="overflow-hidden rounded-2xl border border-slate-100">
              {product.category.attributes.length === 0 && (
                <div className="p-4 text-sm text-slate-400">برای این دسته ویژگی تعریف نشده است</div>
              )}
              {product.category.attributes.map((a, idx) => (
                <div key={a.id} className={`flex items-center justify-between px-4 py-2.5 text-sm ${idx % 2 === 0 ? "bg-slate-50/70" : "bg-white"}`}>
                  <span className="text-slate-500">
                    {a.name}{a.unit ? ` (${a.unit})` : ""}
                    {a.isRequired && <span className="text-rose-500"> *</span>}
                  </span>
                  <span className="font-bold text-slate-800">
                    {attrValues.get(a.key) ?? <span className="text-xs font-normal text-slate-400">اعلام‌نشده</span>}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="card space-y-3 p-5">
            <h3 className="font-black text-slate-900">درباره این محصول</h3>
            <p className="text-sm leading-7 text-slate-600">{product.shortDesc}</p>
            <p className="text-sm leading-7 text-slate-500">{product.description}</p>
            <p className="text-xs leading-6 text-slate-400">
              محتویات بسته: {product.packageContents}
            </p>
          </div>

          {product.documents.length > 0 && (
            <div className="card p-5">
              <h3 className="mb-3 font-black text-slate-900">اسناد و ضمانت‌نامه‌ها</h3>
              <ul className="space-y-2 text-sm">
                {product.documents.map((d) => (
                  <li key={d.id}>
                    <a href={d.url} target="_blank" rel="noreferrer" className="font-bold text-indigo-600 hover:underline">
                      {d.title}
                    </a>
                    <span className="text-xs text-slate-400"> — {DOC_TYPE_FA[d.type] ?? d.type}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="space-y-4">
          <AddToCartBox
            productId={product.id}
            priceCash={Number(product.priceCash)}
            isHeavy={product.isHeavy}
            requiresInstall={product.requiresInstall}
            available={available}
            plans={plans}
          />
          <PriceAlertButton productId={product.id} priceCash={Number(product.priceCash)} />
          {product.priceMarket && (
            <div className="card p-4 text-sm">
              <div className="text-xs font-bold text-slate-400">قیمت مرجع بازار</div>
              <div className="font-black text-slate-700">{formatToman(Number(product.priceMarket))}</div>
              <div className="mt-1 text-xs text-slate-400">داده مرجع رقبا؛ قیمت قابل خرید از فروشگاه، قیمت نقدی بالاست.</div>
            </div>
          )}
          {product.supplier && (
            <div className="card p-4 text-xs text-slate-400">
              تأمین‌کننده: {product.supplier.name}
            </div>
          )}
        </div>
      </div>

      {/* مسیر خرید اقساطی */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-black text-slate-900">
            این کالا را اقساطی بخرید — مسیر خرید در ۴ گام
          </h2>
          <Link href="/installment" className="text-sm font-bold text-indigo-600 hover:underline">راهنمای کامل ←</Link>
        </div>
        <InstallmentSteps />
      </section>

      <PriceHistorySection productId={product.id} />

      {/* نظرات و امتیازدهی خریداران (دیجی‌کالا) */}
      <section id="reviews">
        <ReviewSection productId={product.id} />
      </section>

      {/* کالاهای مشابه (ترب) */}
      {similar.length > 0 && (
        <section>
          <h2 className="mb-4 text-lg font-black text-slate-900">کالاهای مشابه در دسته {product.category.name}</h2>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {similar.map((p) => (
              <ProductCard
                key={p.id}
                p={{
                  id: p.id,
                  sku: p.sku,
                  nameFa: p.nameFa,
                  shortDesc: p.shortDesc,
                  priceCash: Number(p.priceCash),
                  priceMarket: p.priceMarket ? Number(p.priceMarket) : null,
                  mainImage: p.mainImage,
                  warrantyMonths: p.warrantyMonths,
                  isHeavy: p.isHeavy,
                  available: p.inventory.reduce((a, b) => a + Math.max(0, b.qty - b.reserved), 0),
                  brand: { name: p.brand.name },
                }}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

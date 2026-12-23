import Link from "next/link";
import { db } from "@/lib/db";
import { ProductCard } from "@/components/ui";
import { faNum } from "@/lib/money";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [groups, featured, latest] = await Promise.all([
    db.category.findMany({ where: { parentId: null, isActive: true }, orderBy: { order: "asc" } }),
    db.product.findMany({
      where: { status: "PUBLISHED", featured: true },
      include: { brand: true },
      orderBy: { updatedAt: "desc" },
      take: 8,
    }),
    db.product.findMany({
      where: { status: "PUBLISHED" },
      include: { brand: true },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
  ]);

  const counts = await db.product.groupBy({ by: ["categoryId"], _count: true, where: { status: "PUBLISHED" } });
  const countMap = new Map(counts.map((c) => [c.categoryId, c._count]));

  return (
    <div className="space-y-10">
      {/* بنر اصلی */}
      <section className="overflow-hidden rounded-3xl bg-gradient-to-l from-emerald-700 via-emerald-600 to-teal-500 text-white shadow-md">
        <div className="grid items-center gap-6 p-8 md:grid-cols-2 md:p-12">
          <div>
            <div className="mb-3 inline-flex rounded-full bg-white/15 px-4 py-1 text-sm font-bold">
              خرید اقساطی با تأیید سریع
            </div>
            <h1 className="text-2xl font-black leading-relaxed md:text-4xl">
              لوازم خانگی مورد نیازتان را نقدی بخرید یا اقساطی پرداخت کنید
            </h1>
            <p className="mt-4 leading-8 text-emerald-50">
              یخچال، تلویزیون، لباسشویی، کولر و فرش از برندهای معتبر؛ با ضمانت رسمی،
              مقایسه شفاف قیمت بازار و پیش‌نمایش آنی مبلغ هر قسط.
            </p>
            <div className="mt-6 flex gap-3">
              <Link href="/products" className="rounded-xl bg-white px-6 py-3 font-bold text-emerald-700 hover:bg-emerald-50">
                ورود به فروشگاه
              </Link>
              <Link href="/products?category=split-cooler" className="rounded-xl border border-white/50 px-6 py-3 font-bold hover:bg-white/10">
                کولر گازی اقساطی
              </Link>
            </div>
          </div>
          <div className="hidden justify-center gap-4 md:flex">
            {["RF-101", "TV-200", "AC-500"].map((sku) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={sku} src={`/products/${sku}.svg`} alt="" className="h-44 w-44 rounded-2xl shadow-lg" />
            ))}
          </div>
        </div>
      </section>

      {/* گروه‌های کالایی */}
      <section>
        <h2 className="mb-4 text-lg font-black text-slate-800">گروه‌های کالایی</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {groups.map((g) => (
            <Link key={g.id} href={`/products?category=${g.slug}`} className="card flex flex-col items-center gap-2 p-4 transition hover:shadow-md">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={g.icon ?? "/products/cat-home.svg"} alt={g.name} className="h-12 w-12 opacity-70" />
              <span className="text-sm font-bold text-slate-700">{g.name}</span>
              <span className="text-xs text-slate-400">{faNum(countMap.get(g.id) ?? 0)} محصول</span>
            </Link>
          ))}
        </div>
      </section>

      {/* کمپین اقساط */}
      <section className="rounded-3xl border border-violet-200 bg-violet-50 p-6">
        <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
          <div>
            <h3 className="text-lg font-black text-violet-900">پیش‌پرداخت از ۲۰٪ — تا ۱۸ ماه قسط</h3>
            <p className="mt-1 text-sm leading-7 text-violet-700">
              طرح‌های اقساطی، داده‌محور و شفاف: پیش‌پرداخت، تعداد اقساط، کارمزد و مبلغ هر قسط پیش از ثبت سفارش
              به‌صورت آنی محاسبه می‌شود. (در نسخه پایلوت، شرکای اعتباری پس از عقد قرارداد فعال می‌شوند)
            </p>
          </div>
          <Link href="/products?sort=price_desc" className="btn-primary shrink-0">
            کالاهای واجد شرایط اقساط
          </Link>
        </div>
      </section>

      {/* پیشنهاد ویژه */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-black text-slate-800">پیشنهاد ویژه</h2>
          <Link href="/products" className="text-sm font-bold text-emerald-700 hover:underline">مشاهده همه</Link>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {featured.map((p) => (
            <ProductCard
              key={p.id}
              p={{
                id: p.id, sku: p.sku, nameFa: p.nameFa, shortDesc: p.shortDesc,
                priceCash: Number(p.priceCash), priceMarket: p.priceMarket ? Number(p.priceMarket) : null,
                mainImage: p.mainImage, warrantyMonths: p.warrantyMonths, isHeavy: p.isHeavy,
                brand: { name: p.brand.name },
              }}
            />
          ))}
        </div>
      </section>

      {/* جدیدترین‌ها */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-black text-slate-800">جدیدترین محصولات</h2>
          <Link href="/products" className="text-sm font-bold text-emerald-700 hover:underline">مشاهده همه</Link>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {latest.map((p) => (
            <ProductCard
              key={p.id}
              p={{
                id: p.id, sku: p.sku, nameFa: p.nameFa, shortDesc: p.shortDesc,
                priceCash: Number(p.priceCash), priceMarket: p.priceMarket ? Number(p.priceMarket) : null,
                mainImage: p.mainImage, warrantyMonths: p.warrantyMonths, isHeavy: p.isHeavy,
                brand: { name: p.brand.name },
              }}
            />
          ))}
        </div>
      </section>
    </div>
  );
}

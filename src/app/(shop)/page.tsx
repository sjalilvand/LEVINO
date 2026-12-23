import Link from "next/link";
import { db } from "@/lib/db";
import { ProductCard, InstallmentSteps } from "@/components/ui";
import { QrCodeBox } from "@/components/chrome";
import { faNum } from "@/lib/money";
import { PUBLIC_SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";

const TILE_COLORS = ["tile-1", "tile-2", "tile-3", "tile-4", "tile-5", "tile-6", "tile-7", "tile-8", "tile-9"];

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
  const totalProducts = [...countMap.values()].reduce((a, b) => a + b, 0);

  const heroSkus = ["RF-101", "TV-200", "AC-500"];

  return (
    <div className="space-y-12">
      {/* هیرو */}
      <section className="hero-mesh fade-up relative overflow-hidden rounded-[2rem] text-white shadow-2xl shadow-indigo-900/30">
        <div className="hero-dots absolute inset-0" />
        <div className="relative grid items-center gap-8 p-8 md:grid-cols-2 md:p-12">
          <div>
            <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-xs font-bold ring-1 ring-white/20 backdrop-blur">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              پلتفرم فروش نقدی و اقساطی لوازم خانگی
            </div>
            <h1 className="text-2xl font-black leading-relaxed md:text-4xl md:leading-[1.7]">
              لوازم خانگی برندهای معتبر را
              <span className="mx-2 rounded-2xl bg-white/15 px-3 py-0.5">نقدی</span>
              بخرید یا
              <span className="mx-2 rounded-2xl bg-gradient-to-l from-amber-400 to-orange-400 px-3 py-0.5 text-slate-900">اقساطی</span>
              پرداخت کنید
            </h1>
            <p className="mt-5 max-w-xl leading-8 text-indigo-100">
              یخچال، تلویزیون، لباسشویی، کولر و فرش؛ با ضمانت رسمی، قیمت شفاف نسبت به بازار و
              <b className="text-amber-300"> پیش‌نمایش آنی مبلغ هر قسط</b> پیش از ثبت سفارش.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/products" className="rounded-2xl bg-white px-7 py-3 font-black text-indigo-700 shadow-lg shadow-indigo-900/30 transition hover:bg-indigo-50">
                ورود به فروشگاه
              </Link>
              <Link href="/installment" className="rounded-2xl border border-white/40 bg-white/5 px-7 py-3 font-black backdrop-blur transition hover:bg-white/15">
                خرید اقساطی چطور است؟
              </Link>
            </div>
            {/* نوار آمار */}
            <div className="mt-8 flex flex-wrap gap-6 text-sm">
              <div>
                <div className="text-xl font-black text-amber-300">{faNum(totalProducts)}+</div>
                <div className="text-indigo-200">محصول فعال</div>
              </div>
              <div>
                <div className="text-xl font-black text-amber-300">۱۸ ماه</div>
                <div className="text-indigo-200">سقف اقساط</div>
              </div>
              <div>
                <div className="text-xl font-black text-amber-300">۲۰٪</div>
                <div className="text-indigo-200">پیش‌پرداخت از</div>
              </div>
              <div>
                <div className="text-xl font-black text-amber-300">۲۴/۷</div>
                <div className="text-indigo-200">ثبت سفارش آنلاین</div>
              </div>
            </div>
          </div>

          {/* کولاژ تصاویر + QR */}
          <div className="hidden justify-center md:flex">
            <div className="relative">
              <div className="float-slow flex items-center justify-center gap-4">
                {heroSkus.map((sku, i) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={sku}
                    src={`/products/${sku}.jpg`}
                    alt=""
                    className={`h-40 w-40 rounded-3xl bg-white object-contain p-2 shadow-2xl shadow-indigo-950/40 ring-1 ring-white/30 ${i === 1 ? "h-48 w-48" : ""} ${i === 2 ? "mt-8" : ""}`}
                  />
                ))}
              </div>
              <div className="absolute -bottom-8 -right-4 flex items-center gap-3 rounded-2xl bg-white/10 p-3 ring-1 ring-white/25 backdrop-blur-md">
                <QrCodeBox url={PUBLIC_SITE_URL} size={2.5} />
                <div className="text-xs font-bold leading-5 text-white">
                  اسکن کنید
                  <span className="block text-[10px] font-medium text-indigo-100">نسخه موبایل فروشگاه</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* نوار اعتماد */}
      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { t: "ضمانت رسمی کالا", d: "گارانتی معتبر برندها", icon: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" },
          { t: "پرداخت امن", d: "درگاه‌های پرداخت مجاز", icon: "M3 11h18M5 11V7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v4M5 11v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8" },
          { t: "ارسال و باربری", d: "کالای حجیم با باربری", icon: "M1 3h15v13H1zM16 8h4l3 3v5h-7M5.5 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zm13 0a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z" },
          { t: "خرید اقساطی شفاف", d: "پیش‌نمایش آنی اقساط", icon: "M9 14l2 2 4-5M12 22a10 10 0 1 1 0-20 10 10 0 0 1 0 20z" },
        ].map((f) => (
          <div key={f.t} className="card card-hover flex items-center gap-3 p-4">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-indigo-50 text-indigo-600">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5.5 w-5.5">
                <path d={f.icon} />
              </svg>
            </span>
            <div>
              <div className="text-sm font-black text-slate-800">{f.t}</div>
              <div className="text-[11px] text-slate-400">{f.d}</div>
            </div>
          </div>
        ))}
      </section>

      {/* گروه‌های کالایی */}
      <section>
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-xl font-black text-slate-900">گروه‌های کالایی</h2>
          <Link href="/products" className="text-sm font-bold text-indigo-600 hover:underline">مشاهده همه محصولات ←</Link>
        </div>
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {groups.map((g, i) => (
            <Link key={g.id} href={`/products?category=${g.slug}`} className={`tile ${TILE_COLORS[i % TILE_COLORS.length]} flex flex-col items-center gap-2 p-5`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={g.icon ?? "/products/cat-home.svg"} alt={g.name} className="h-12 w-12 drop-shadow" />
              <span className="text-center text-xs font-black leading-5">{g.name}</span>
              <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-bold">{faNum(countMap.get(g.id) ?? 0)} محصول</span>
            </Link>
          ))}
        </div>
      </section>

      {/* کمپین اقساط */}
      <section className="fade-up relative overflow-hidden rounded-[2rem] bg-gradient-to-l from-violet-600 via-violet-500 to-fuchsia-500 p-7 text-white shadow-xl shadow-violet-500/30 md:p-9">
        <div className="hero-dots absolute inset-0" />
        <div className="relative flex flex-col items-start justify-between gap-5 md:flex-row md:items-center">
          <div>
            <h3 className="text-xl font-black md:text-2xl">پیش‌پرداخت از ۲۰٪ — تا ۱۸ ماه قسط</h3>
            <p className="mt-2 max-w-2xl leading-7 text-violet-100">
              طرح‌های اقساطی شفاف: پیش‌پرداخت، تعداد اقساط، کارمزد و مبلغ هر قسط پیش از ثبت سفارش آنی محاسبه می‌شود.
              مسیر کامل خرید اقساطی را در ۴ گام ببینید.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-3">
            <Link href="/installment" className="rounded-2xl bg-white px-6 py-3 font-black text-violet-700 shadow-lg transition hover:bg-violet-50">
              راهنمای ۴ گام
            </Link>
            <Link href="/products?sort=price_desc" className="rounded-2xl border border-white/50 px-6 py-3 font-black transition hover:bg-white/10">
              کالاهای واجد شرایط
            </Link>
          </div>
        </div>
      </section>

      {/* خرید اقساطی در ۴ گام */}
      <section>
        <div className="mb-5">
          <h2 className="text-xl font-black text-slate-900">خرید اقساطی در ۴ گام</h2>
          <p className="mt-1 text-sm text-slate-500">مسیر خرید اقساطی به‌صورت گام‌به‌گام و شفاف — وضعیت درخواست شما در هر لحظه در «سفارش‌های من» قابل پیگیری است.</p>
        </div>
        <InstallmentSteps />
      </section>

      {/* پیشنهاد ویژه */}
      <section>
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-xl font-black text-slate-900">پیشنهاد ویژه</h2>
          <Link href="/products" className="text-sm font-bold text-indigo-600 hover:underline">مشاهده همه ←</Link>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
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
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-xl font-black text-slate-900">جدیدترین محصولات</h2>
          <Link href="/products" className="text-sm font-bold text-indigo-600 hover:underline">مشاهده همه ←</Link>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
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

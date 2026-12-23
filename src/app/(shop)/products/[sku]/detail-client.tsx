"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api, formatToman, faNum, resolveProductImage } from "@/components/ui";
import { faPercent } from "@/lib/money";

type Plan = {
  id: string; title: string; providerCode: string; providerName: string;
  downPaymentPercent: number; monthsOptions: number[]; feePercent: number;
};

export function AddToCartBox({
  productId, priceCash, isHeavy, requiresInstall, available, plans,
}: {
  productId: string; priceCash: number; isHeavy: boolean; requiresInstall: boolean;
  available: number; plans: Plan[];
}) {
  const router = useRouter();
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [planId, setPlanId] = useState<string | null>(null);
  const [months, setMonths] = useState<number>(12);
  const [quote, setQuote] = useState<{
    downPayment: number; financed: number; monthly: number; lastMonthly: number;
    totalPayable: number; fee: number; serviceFee: number; months: number;
  } | null>(null);

  const plan = plans.find((p) => p.id === planId) ?? null;

  async function previewPlan(id: string, m: number) {
    setPlanId(id);
    setMonths(m);
    try {
      const d = await api<{ installment: typeof quote | null }>("/api/v1/checkout/quote", {
        body: { items: [{ productId, qty }], planId: id, months: m },
      });
      setQuote(d.installment);
    } catch {
      setQuote(null);
    }
  }

  async function addToCart(goCheckout: boolean) {
    setBusy(true);
    setMsg(null);
    try {
      await api("/api/v1/carts/items", { body: { productId, qty } });
      if (goCheckout) router.push("/cart");
      else {
        setMsg("به سبد خرید اضافه شد");
        router.refresh();
      }
    } catch (e) {
      setMsg((e as Error).message);
    }
    setBusy(false);
  }

  async function buyInstallment() {
    if (!plan) return;
    setBusy(true);
    try {
      await api("/api/v1/carts/items", { body: { productId, qty } });
      router.push(`/checkout?planId=${plan.id}&months=${months}`);
    } catch (e) {
      setMsg((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="card space-y-5 p-6">
      {/* قیمت */}
      <div>
        <div className="text-xs font-bold text-slate-400">قیمت نقدی فروشگاه</div>
        <div className="mt-1 text-2xl font-black text-slate-900">{formatToman(priceCash)}</div>
        {plans.length > 0 && (
          <div className="mt-2 inline-flex rounded-full bg-violet-50 px-3 py-1 text-[11px] font-bold text-violet-700">
            قابل خرید اقساطی — پیش‌پرداخت از {faPercent(plans[0].downPaymentPercent)}
          </div>
        )}
        <div className="mt-3 space-y-1 text-xs text-slate-500">
          <div>موجودی: {available > 0 ? `${faNum(available)} عدد` : "ناموجود"}</div>
          {isHeavy && <div className="text-amber-600">این کالا با باربری ارسال می‌شود؛ هزینه حمل بر اساس منطقه محاسبه می‌گردد.</div>}
          {requiresInstall && <div className="text-sky-600">نصب استاندارد این کالا توسط تکنسین مجاز انجام می‌شود.</div>}
        </div>
      </div>

      {available > 0 && (
        <>
          <div className="flex items-center gap-3">
            <span className="text-sm font-bold text-slate-500">تعداد:</span>
            <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-1">
              <button onClick={() => setQty(Math.max(1, qty - 1))} className="grid h-8 w-8 place-items-center rounded-xl bg-slate-100 font-black text-slate-600 hover:bg-slate-200">−</button>
              <span className="w-8 text-center font-black">{faNum(qty)}</span>
              <button onClick={() => setQty(Math.min(10, available, qty + 1))} className="grid h-8 w-8 place-items-center rounded-xl bg-slate-100 font-black text-slate-600 hover:bg-slate-200">+</button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button onClick={() => addToCart(false)} disabled={busy} className="btn-outline">افزودن به سبد</button>
            <button onClick={() => addToCart(true)} disabled={busy} className="btn-primary">خرید نقدی سریع</button>
          </div>
        </>
      )}

      {/* طرح‌های اقساط */}
      {plans.length > 0 && available > 0 && (
        <div className="rounded-3xl border border-violet-200 bg-gradient-to-br from-violet-50 to-fuchsia-50/60 p-5">
          <div className="mb-1 flex items-center justify-between">
            <div className="text-sm font-black text-violet-900">خرید اقساطی</div>
            <Link href="/installment" className="text-[11px] font-bold text-violet-600 hover:underline">راهنمای خرید اقساطی ←</Link>
          </div>
          <div className="mb-3 text-[11px] leading-5 text-violet-600/80">
            طرح و مدت را انتخاب کنید تا مبلغ پیش‌پرداخت و هر قسط آنی محاسبه شود.
          </div>
          <div className="space-y-2">
            {plans.map((p) => (
              <button
                key={p.id}
                onClick={() => previewPlan(p.id, p.monthsOptions[0])}
                className={`w-full rounded-2xl border p-3.5 text-right text-sm transition ${planId === p.id ? "border-violet-500 bg-white shadow-lg shadow-violet-500/10" : "border-violet-200 bg-white/60 hover:bg-white"}`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-black text-violet-900">{p.title}</span>
                  {planId === p.id && (
                    <span className="grid h-5 w-5 place-items-center rounded-full bg-violet-600 text-[11px] text-white">✓</span>
                  )}
                </div>
                <div className="mt-0.5 text-[11px] text-violet-700">
                  {p.providerName} — پیش‌پرداخت {faPercent(p.downPaymentPercent)} — کارمزد {faPercent(p.feePercent)}
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {p.monthsOptions.map((m) => (
                    <button
                      key={m}
                      onClick={(e) => { e.stopPropagation(); previewPlan(p.id, m); }}
                      className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${planId === p.id && months === m ? "bg-gradient-to-l from-violet-600 to-fuchsia-500 text-white shadow-md" : "bg-violet-100 text-violet-700 hover:bg-violet-200"}`}
                    >
                      {faNum(m)} ماه
                    </button>
                  ))}
                </div>
              </button>
            ))}
          </div>

          {quote && (
            <div className="fade-up mt-4 rounded-2xl bg-white p-4 shadow-md">
              <div className="mb-3 text-xs font-black text-slate-400">برآورد اقساط شما</div>
              <div className="grid grid-cols-2 gap-2 text-sm text-slate-600">
                <div className="rounded-xl bg-slate-50 px-3 py-2">پیش‌پرداخت: <b className="text-slate-800">{formatToman(quote.downPayment)}</b></div>
                <div className="rounded-xl bg-violet-50 px-3 py-2">هر قسط: <b className="text-violet-700">{formatToman(quote.monthly)}</b></div>
                <div className="rounded-xl bg-slate-50 px-3 py-2">قسط آخر: <b className="text-slate-800">{formatToman(quote.lastMonthly)}</b></div>
                <div className="rounded-xl bg-slate-50 px-3 py-2">جمع پرداخت: <b className="text-slate-800">{formatToman(quote.totalPayable)}</b></div>
              </div>
              <div className="mt-2 text-[11px] text-slate-400">
                شامل کارمزد {formatToman(quote.fee)} و هزینه خدمات {formatToman(quote.serviceFee)} — نرخ طبق طرح شریک اعتباری
              </div>
              <button onClick={buyInstallment} disabled={busy} className="btn-primary mt-3 w-full bg-gradient-to-l from-violet-600 to-fuchsia-500 shadow-violet-600/30">
                ثبت درخواست خرید اقساطی ←
              </button>

              {/* چه اتفاقی بعد می‌افتد؟ */}
              <div className="mt-4 rounded-xl bg-slate-50 p-3">
                <div className="mb-2 text-[11px] font-black text-slate-500">پس از ثبت درخواست چه اتفاقی می‌افتد؟</div>
                <ol className="space-y-1.5 text-[11px] leading-5 text-slate-500">
                  <li className="flex gap-2"><span className="font-black text-violet-600">۱.</span> درخواست برای شریک اعتباری ارسال می‌شود و وضعیت سفارش «در انتظار تأیید اعتبار» می‌گردد.</li>
                  <li className="flex gap-2"><span className="font-black text-violet-600">۲.</span> نتیجه بررسی در «سفارش‌های من» به‌صورت زنده به‌روز می‌شود (در این نسخه، بررسی به‌صورت شبیه‌سازی انجام می‌شود).</li>
                  <li className="flex gap-2"><span className="font-black text-violet-600">۳.</span> پس از تأیید، جدول اقساط صادر و کالا ارسال می‌گردد؛ تا پیش از تأیید، خرید قطعی نیست.</li>
                </ol>
              </div>
            </div>
          )}
        </div>
      )}

      {msg && <div className="rounded-2xl bg-emerald-50 px-3.5 py-2.5 text-sm font-bold text-emerald-800">{msg}</div>}
    </div>
  );
}

export function PriceHistorySection({ productId }: { productId: string }) {
  const [days, setDays] = useState(60);
  const [data, setData] = useState<{
    cash: { t: string; amount: number }[]; market: { t: string; amount: number }[];
    cashStats: { min: number; max: number; avg: number; median: number } | null;
  } | null>(null);

  useEffect(() => {
    api<typeof data>(`/api/v1/products/${productId}/price-history?days=${days}`).then(setData).catch(() => setData(null));
  }, [productId, days]);

  return (
    <div className="card p-6">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="font-black text-slate-900">تاریخچه و روند قیمت</h3>
        <select className="input max-w-40" value={days} onChange={(e) => setDays(Number(e.target.value))}>
          <option value={30}>۳۰ روز</option>
          <option value={60}>۶۰ روز</option>
          <option value={90}>۹۰ روز</option>
          <option value={365}>یک سال</option>
        </select>
      </div>
      <LazyChart productId={productId} days={days} />
      {data?.cashStats && (
        <div className="mt-4 grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
          <div className="rounded-2xl bg-slate-50 p-3"><div className="text-xs text-slate-400">کمینه</div><b>{formatToman(data.cashStats.min)}</b></div>
          <div className="rounded-2xl bg-slate-50 p-3"><div className="text-xs text-slate-400">بیشینه</div><b>{formatToman(data.cashStats.max)}</b></div>
          <div className="rounded-2xl bg-slate-50 p-3"><div className="text-xs text-slate-400">میانگین</div><b>{formatToman(data.cashStats.avg)}</b></div>
          <div className="rounded-2xl bg-slate-50 p-3"><div className="text-xs text-slate-400">میانه</div><b>{formatToman(data.cashStats.median)}</b></div>
        </div>
      )}
    </div>
  );
}

function LazyChart({ productId, days }: { productId: string; days: number }) {
  const [PriceChart, setPriceChart] = useState<null | React.ComponentType<{ cash: { t: string; amount: number }[]; market: { t: string; amount: number }[] }>>(null);
  const [chartData, setChartData] = useState<{ cash: { t: string; amount: number }[]; market: { t: string; amount: number }[] } | null>(null);

  useEffect(() => {
    import("@/components/ui").then((m) => setPriceChart(() => m.PriceChart));
    api<{ cash: { t: string; amount: number }[]; market: { t: string; amount: number }[] }>(
      `/api/v1/products/${productId}/price-history?days=${days}`
    ).then(setChartData).catch(() => setChartData(null));
  }, [productId, days]);

  if (!PriceChart || !chartData) return <div className="skeleton h-56" />;
  return <PriceChart cash={chartData.cash} market={chartData.market} />;
}

export function ProductGallery({ images, name, sku }: { images: { url: string; alt: string | null }[]; name: string; sku?: string }) {
  const [active, setActive] = useState(0);
  const realImages = images.filter((i) => i.url && !i.url.endsWith(".svg"));
  const list = realImages.length > 0
    ? realImages
    : [{ url: resolveProductImage(sku ?? "", null), alt: name }];
  return (
    <div>
      <div className="card overflow-hidden bg-gradient-to-br from-slate-50 to-indigo-50/40">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={list[active].url} alt={list[active].alt ?? name} className="aspect-square w-full object-contain p-6" />
      </div>
      {list.length > 1 && (
        <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto">
          {list.map((img, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={i}
              src={img.url}
              alt={img.alt ?? name}
              onClick={() => setActive(i)}
              className={`h-20 w-20 cursor-pointer rounded-2xl border-2 bg-white object-contain p-1 transition ${i === active ? "border-indigo-600 shadow-md" : "border-slate-200 hover:border-indigo-300"}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}

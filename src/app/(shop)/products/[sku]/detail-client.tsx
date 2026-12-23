"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, formatToman, faNum } from "@/components/ui";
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
      // افزودن به سبد و انتقال به تسویه با انتخاب طرح
      await api("/api/v1/carts/items", { body: { productId, qty } });
      router.push(`/checkout?planId=${plan.id}&months=${months}`);
    } catch (e) {
      setMsg((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="card space-y-4 p-5">
      <div>
        <div className="text-xs text-slate-400">قیمت نقدی فروشگاه</div>
        <div className="text-2xl font-black text-slate-900">{formatToman(priceCash)}</div>
        {isHeavy && <div className="mt-1 text-xs text-amber-600">این کالا با باربری ارسال می‌شود؛ هزینه حمل بر اساس منطقه محاسبه می‌گردد.</div>}
        {requiresInstall && <div className="mt-1 text-xs text-sky-600">نصب استاندارد این کالا توسط تکنسین مجاز انجام می‌شود.</div>}
        <div className="mt-2 text-sm text-slate-500">
          موجودی: {available > 0 ? `${faNum(available)} عدد` : "ناموجود"}
        </div>
      </div>

      {available > 0 && (
        <>
          <div className="flex items-center gap-3">
            <span className="text-sm font-semibold text-slate-600">تعداد:</span>
            <div className="flex items-center gap-2">
              <button onClick={() => setQty(Math.max(1, qty - 1))} className="btn-outline btn-sm">−</button>
              <span className="w-8 text-center font-bold">{faNum(qty)}</span>
              <button onClick={() => setQty(Math.min(10, available, qty + 1))} className="btn-outline btn-sm">+</button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => addToCart(false)} disabled={busy} className="btn-outline">افزودن به سبد</button>
            <button onClick={() => addToCart(true)} disabled={busy} className="btn-primary">خرید نقدی سریع</button>
          </div>
        </>
      )}

      {/* طرح‌های اقساط */}
      {plans.length > 0 && available > 0 && (
        <div className="rounded-2xl border border-violet-200 bg-violet-50/60 p-4">
          <div className="mb-3 text-sm font-black text-violet-900">خرید اقساطی</div>
          <div className="space-y-2">
            {plans.map((p) => (
              <button
                key={p.id}
                onClick={() => previewPlan(p.id, p.monthsOptions[0])}
                className={`w-full rounded-xl border p-3 text-right text-sm transition ${planId === p.id ? "border-violet-500 bg-white shadow-sm" : "border-violet-200 bg-white/60 hover:bg-white"}`}
              >
                <div className="font-bold text-violet-900">{p.title}</div>
                <div className="mt-0.5 text-xs text-violet-700">
                  {p.providerName} — پیش‌پرداخت {faPercent(p.downPaymentPercent)} — کارمزد {faPercent(p.feePercent)}
                </div>
                <div className="mt-1 flex flex-wrap gap-1">
                  {p.monthsOptions.map((m) => (
                    <button
                      key={m}
                      onClick={(e) => { e.stopPropagation(); previewPlan(p.id, m); }}
                      className={`rounded-lg px-2 py-1 text-xs font-semibold ${planId === p.id && months === m ? "bg-violet-600 text-white" : "bg-violet-100 text-violet-700 hover:bg-violet-200"}`}
                    >
                      {faNum(m)} ماه
                    </button>
                  ))}
                </div>
              </button>
            ))}
          </div>

          {quote && (
            <div className="mt-3 rounded-xl bg-white p-3 text-sm shadow-sm">
              <div className="grid grid-cols-2 gap-2 text-slate-600">
                <div>پیش‌پرداخت: <b className="text-slate-800">{formatToman(quote.downPayment)}</b></div>
                <div>مبلغ هر قسط: <b className="text-violet-700">{formatToman(quote.monthly)}</b></div>
                <div>قسط آخر: <b className="text-slate-800">{formatToman(quote.lastMonthly)}</b></div>
                <div>جمع پرداخت: <b className="text-slate-800">{formatToman(quote.totalPayable)}</b></div>
              </div>
              <div className="mt-2 text-xs text-slate-400">
                شامل کارمزد {formatToman(quote.fee)} و هزینه خدمات {formatToman(quote.serviceFee)} — نرخ طبق طرح شریک اعتباری
              </div>
              <button onClick={buyInstallment} disabled={busy} className="btn-primary mt-3 w-full">
                ثبت درخواست خرید اقساطی
              </button>
              <p className="mt-2 text-[11px] leading-5 text-slate-400">
                پیشنهاد اعتباری تا پیش از احراز و تأیید شریک، خرید قطعی تلقی نمی‌شود.
              </p>
            </div>
          )}
        </div>
      )}

      {msg && <div className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{msg}</div>}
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
    <div className="card p-5">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="font-black text-slate-800">تاریخچه و روند قیمت</h3>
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
          <div className="rounded-xl bg-slate-50 p-3"><div className="text-xs text-slate-400">کمینه</div><b>{formatToman(data.cashStats.min)}</b></div>
          <div className="rounded-xl bg-slate-50 p-3"><div className="text-xs text-slate-400">بیشینه</div><b>{formatToman(data.cashStats.max)}</b></div>
          <div className="rounded-xl bg-slate-50 p-3"><div className="text-xs text-slate-400">میانگین</div><b>{formatToman(data.cashStats.avg)}</b></div>
          <div className="rounded-xl bg-slate-50 p-3"><div className="text-xs text-slate-400">میانه</div><b>{formatToman(data.cashStats.median)}</b></div>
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

  if (!PriceChart || !chartData) return <div className="h-56 animate-pulse rounded-xl bg-slate-100" />;
  return <PriceChart cash={chartData.cash} market={chartData.market} />;
}

export function ProductGallery({ images, name }: { images: { url: string; alt: string | null }[]; name: string }) {
  const [active, setActive] = useState(0);
  const list = images.length > 0 ? images : [{ url: "/products/GEN-000.svg", alt: name }];
  return (
    <div>
      <div className="card overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={list[active].url} alt={list[active].alt ?? name} className="aspect-square w-full object-cover" />
      </div>
      {list.length > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto">
          {list.map((img, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={i}
              src={img.url}
              alt={img.alt ?? name}
              onClick={() => setActive(i)}
              className={`h-20 w-20 cursor-pointer rounded-xl border-2 object-cover ${i === active ? "border-emerald-600" : "border-transparent"}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}

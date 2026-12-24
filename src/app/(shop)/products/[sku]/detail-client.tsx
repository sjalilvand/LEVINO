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

// ─── امتیاز ستاره‌ای ────────────────────────────────────────

function Stars({ value, size = "h-4 w-4" }: { value: number; size?: string }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`امتیاز ${faNum(value)} از ۵`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <svg key={i} viewBox="0 0 20 20" className={`${size} ${i <= Math.round(value) ? "fill-amber-400" : "fill-slate-200"}`}>
          <path d="M10 1.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L10 14.9l-5.2 2.7 1-5.8L1.5 7.7l5.9-.9L10 1.5z" />
        </svg>
      ))}
    </span>
  );
}

// ─── نظرات و امتیازدهی چندبعدی (دیجی‌کالا) ──────────────────

type ReviewsData = {
  summary: {
    count: number; avgOverall: number; avgQuality: number; avgValue: number; avgEase: number;
    distribution: { star: number; count: number }[];
  };
  reviews: {
    id: string; overall: number; quality: number; value: number; ease: number; body: string;
    isVerifiedBuyer: boolean; helpful: number; notHelpful: number; author: string;
    createdAt: string; myVote: boolean | null;
  }[];
};

const DIM_LABELS: Record<string, string> = { quality: "کیفیت ساخت", value: "ارزش خرید", ease: "سهولت استفاده" };

export function ReviewSection({ productId }: { productId: string }) {
  const [data, setData] = useState<ReviewsData | null>(null);
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null);
  const [ratings, setRatings] = useState({ quality: 0, value: 0, ease: 0 });
  const [text, setText] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      setData(await api<ReviewsData>(`/api/v1/products/${productId}/reviews`));
    } catch { setData(null); }
  }
  useEffect(() => {
    load();
    api<{ user: unknown | null }>("/api/v1/auth/me").then((d) => setLoggedIn(Boolean(d.user))).catch(() => setLoggedIn(false));
  }, [productId]);

  async function submit() {
    setBusy(true);
    setMsg(null);
    try {
      const r = await api<{ message: string }>(`/api/v1/products/${productId}/reviews`, {
        body: { ...ratings, body: text },
      });
      setMsg({ ok: true, text: r.message });
      setText("");
      setRatings({ quality: 0, value: 0, ease: 0 });
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    }
    setBusy(false);
  }

  async function vote(reviewId: string, helpful: boolean) {
    try {
      await api(`/api/v1/reviews/${reviewId}/vote`, { body: { helpful } });
      await load();
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    }
  }

  const s = data?.summary;
  const maxDist = Math.max(1, ...(s?.distribution.map((d) => d.count) ?? [1]));

  return (
    <div className="card p-6">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="font-black text-slate-900">نظرات و امتیاز خریداران</h3>
        {s && s.count > 0 && <span className="badge bg-amber-50 text-amber-700">{faNum(s.count)} نظر ثبت‌شده</span>}
      </div>

      {s && s.count > 0 && (
        <div className="grid gap-5 rounded-3xl bg-slate-50 p-5 md:grid-cols-[auto_1fr]">
          <div className="flex flex-col items-center justify-center gap-1 px-4">
            <div className="text-3xl font-black text-slate-900">{faNum(s.avgOverall)}</div>
            <Stars value={s.avgOverall} size="h-5 w-5" />
            <div className="text-[11px] text-slate-400">از {faNum(s.count)} نظر</div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              {s.distribution.map((d) => (
                <div key={d.star} className="flex items-center gap-2 text-xs">
                  <span className="w-6 font-bold text-slate-500">{faNum(d.star)}★</span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200">
                    <div className="h-full rounded-full bg-amber-400" style={{ width: `${(d.count / maxDist) * 100}%` }} />
                  </div>
                  <span className="w-8 text-left text-slate-400">{faNum(d.count)}</span>
                </div>
              ))}
            </div>
            <div className="space-y-2">
              {([["avgQuality", "کیفیت ساخت"], ["avgValue", "ارزش خرید"], ["avgEase", "سهولت استفاده"]] as const).map(([k, label]) => (
                <div key={k} className="flex items-center justify-between rounded-xl bg-white px-3 py-1.5 text-xs">
                  <span className="text-slate-500">{label}</span>
                  <span className="flex items-center gap-2"><Stars value={s[k]} /><b className="text-slate-700">{faNum(s[k])}</b></span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {s?.count === 0 && <div className="rounded-2xl bg-slate-50 p-5 text-center text-sm text-slate-400">هنوز نظری برای این کالا ثبت نشده؛ اولین نفر باشید!</div>}

      <div className="mt-5 space-y-3">
        {data?.reviews.map((r) => (
          <div key={r.id} className="rounded-2xl border border-slate-100 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-indigo-50 text-xs font-black text-indigo-600">{r.author.slice(0, 2)}</span>
                <b className="text-sm text-slate-700">{r.author}</b>
                {r.isVerifiedBuyer && <span className="badge bg-emerald-50 text-[10px] text-emerald-700">خریدار واقعی</span>}
              </div>
              <div className="flex items-center gap-2">
                <Stars value={r.overall} />
                <span className="text-[11px] text-slate-400">{faDate(r.createdAt)}</span>
              </div>
            </div>
            <p className="mt-2 text-sm leading-7 text-slate-600">{r.body}</p>
            <div className="mt-2 flex items-center gap-2 text-xs text-slate-400">
              <span>کیفیت {faNum(r.quality)} • ارزش {faNum(r.value)} • سهولت {faNum(r.ease)}</span>
              {loggedIn && (
                <span className="mr-auto flex items-center gap-1.5">
                  <button
                    onClick={() => vote(r.id, true)}
                    className={`rounded-lg px-2 py-1 font-bold transition ${r.myVote === true ? "bg-emerald-100 text-emerald-700" : "hover:bg-slate-100"}`}
                  >
                    مفید بود ({faNum(r.helpful)})
                  </button>
                  <button
                    onClick={() => vote(r.id, false)}
                    className={`rounded-lg px-2 py-1 font-bold transition ${r.myVote === false ? "bg-rose-100 text-rose-700" : "hover:bg-slate-100"}`}
                  >
                    مفید نبود ({faNum(r.notHelpful)})
                  </button>
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      {loggedIn === false && (
        <div className="mt-5 rounded-2xl bg-indigo-50 p-4 text-center text-sm text-indigo-700">
          برای ثبت نظر <a href="/login" className="font-black underline">وارد حساب خود شوید</a>
        </div>
      )}

      {loggedIn && (
        <div className="mt-5 rounded-3xl border border-slate-200 p-5">
          <div className="mb-3 font-black text-slate-800">ثبت نظر شما</div>
          <div className="grid gap-3 sm:grid-cols-3">
            {(["quality", "value", "ease"] as const).map((k) => (
              <div key={k} className="rounded-2xl bg-slate-50 p-3">
                <div className="mb-2 text-xs font-bold text-slate-500">{DIM_LABELS[k]}</div>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <button
                      key={i}
                      onClick={() => setRatings({ ...ratings, [k]: i })}
                      aria-label={`${DIM_LABELS[k]}: ${i} ستاره`}
                      className={`h-7 w-7 rounded-lg text-sm transition ${ratings[k] >= i ? "bg-amber-400 text-white" : "bg-white text-slate-300 hover:text-amber-300"}`}
                    >
                      ★
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <textarea
            className="input mt-3"
            rows={3}
            placeholder="تجربه خود از این کالا را بنویسید (حداقل ۱۰ نویسه)…"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <button onClick={submit} disabled={busy || !text.trim() || !ratings.quality} className="btn-primary mt-3 w-full disabled:opacity-40">
            ارسال نظر برای تأیید
          </button>
          <p className="mt-2 text-[11px] leading-5 text-slate-400">
            نظر پس از تأیید پشتیبانی منتشر می‌شود و ۲۰ امتیاز باشگاه مشتریان می‌گیرید. اگر این کالا را از LEVINO خریده باشید، نظر شما با نشان «خریدار واقعی» منتشر می‌شود.
          </p>
        </div>
      )}

      {msg && <div className={`mt-3 rounded-2xl px-4 py-2.5 text-sm font-bold ${msg.ok ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-700"}`}>{msg.text}</div>}
    </div>
  );
}

// ─── زنگوله هشدار قیمت (ترب) ────────────────────────────────

export function PriceAlertButton({ productId, priceCash }: { productId: string; priceCash: number }) {
  const router = useRouter();
  const [state, setState] = useState<"none" | "active" | "loading">("loading");
  const [msg, setMsg] = useState<string | null>(null);
  const [showTarget, setShowTarget] = useState(false);
  const [target, setTarget] = useState("");

  useEffect(() => {
    api<{ user: unknown | null }>("/api/v1/auth/me")
      .then((d) => {
        if (!d.user) { setState("none"); return; }
        return api<{ alerts: { product: { id: string }; active: boolean }[] }>("/api/v1/me/price-alerts").then((a) => {
          const mine = a.alerts.find((x) => x.active && x.product.id === productId);
          setState(mine ? "active" : "none");
        });
      })
      .catch(() => setState("none"));
  }, [productId]);

  async function activate(withTarget: boolean) {
    setState("loading");
    setMsg(null);
    try {
      const r = await api<{ message: string }>(`/api/v1/products/${productId}/price-alert`, {
        body: withTarget && target ? { targetPriceToman: target } : {},
      });
      setState("active");
      setShowTarget(false);
      setMsg(r.message);
    } catch (e) {
      setState("none");
      const errText = (e as Error).message;
      if (errText.includes("وارد حساب")) {
        setMsg("برای هشدار قیمت ابتدا وارد حساب شوید");
        setTimeout(() => router.push("/login"), 1200);
      } else setMsg(errText);
    }
  }

  async function deactivate() {
    setState("loading");
    try {
      await api(`/api/v1/products/${productId}/price-alert`, { method: "DELETE" });
      setState("none");
      setMsg("هشدار قیمت خاموش شد");
    } catch (e) {
      setMsg((e as Error).message);
      setState("active");
    }
  }

  return (
    <div className="card p-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-sm font-black text-slate-800">هشدار تغییر قیمت</div>
          <div className="mt-0.5 text-[11px] leading-5 text-slate-400">با کاهش قیمت یا رسیدن به قیمت هدف، در حساب کاربری خبردار شوید.</div>
        </div>
        {state === "active" ? (
          <button onClick={deactivate} className="btn-soft shrink-0 text-emerald-700">هشدار فعال ✓</button>
        ) : (
          <button onClick={() => setShowTarget((v) => !v)} disabled={state === "loading"} className="btn-outline shrink-0">
            فعال‌سازی زنگ
          </button>
        )}
      </div>
      {showTarget && state !== "active" && (
        <div className="fade-up mt-3 space-y-2">
          <input className="input" dir="ltr" placeholder="قیمت هدف به تومان (اختیاری)" value={target} onChange={(e) => setTarget(e.target.value)} />
          <div className="flex gap-2">
            <button onClick={() => activate(true)} className="btn-primary btn-sm flex-1">با قیمت هدف</button>
            <button onClick={() => activate(false)} className="btn-outline btn-sm flex-1">هر کاهش قیمت</button>
          </div>
        </div>
      )}
      {msg && <div className="mt-2 rounded-xl bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-700">{msg}</div>}
    </div>
  );
}

function faDate(d: string | null | undefined): string {
  if (!d) return "—";
  return new Intl.DateTimeFormat("fa-IR", { year: "numeric", month: "long", day: "numeric" }).format(new Date(d));
}

"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, formatToman, faNum, Stepper } from "@/components/ui";

type CartData = {
  cartId: string;
  items: { id: string; productId: string; qty: number; nameFa: string; lineTotal: number; isHeavy: boolean; requiresInstall: boolean; available: number }[];
  subtotal: number; count: number;
};
type Quote = {
  items: { nameFa: string; qty: number; lineTotal: number }[];
  subtotal: number; discount: number; shipping: number; total: number;
  couponCode?: string; couponError?: string; shippingMethod: string;
  walletUsed?: number; walletBalance?: number; payable?: number;
  installment?: { downPayment: number; financed: number; monthly: number; lastMonthly: number; totalPayable: number; months: number } | null;
};
type Provider = {
  id: string; code: string; name: string;
  plans: { id: string; title: string; minAmount: number; maxAmount: number; downPaymentPercent: number; monthsOptions: number[]; feePercent: number }[];
};
type Address = { id: string; title: string; province: string; city: string; line: string; receiverName: string; receiverPhone: string; isDefault: boolean };

export default function CheckoutPage() {
  const router = useRouter();
  const [cart, setCart] = useState<CartData | null>(null);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [user, setUser] = useState<{ id: string; phone: string } | null>(null);
  const [addressId, setAddressId] = useState<string>("");
  const [form, setForm] = useState({ province: "تهران", city: "تهران", line: "", postalCode: "", receiverName: "", receiverPhone: "" });
  const [coupon, setCoupon] = useState("");
  const [method, setMethod] = useState<"CASH" | "INSTALLMENT">("CASH");
  const [planId, setPlanId] = useState<string | null>(null);
  const [months, setMonths] = useState(12);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [walletBalance, setWalletBalance] = useState<number | null>(null);
  const [useWallet, setUseWallet] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<CartData>("/api/v1/carts/current").then(setCart).catch(() => {});
    api<{ providers: Provider[] }>("/api/v1/credits/providers").then((d) => setProviders(d.providers)).catch(() => {});
    api<{ user: { id: string; phone: string } | null }>("/api/v1/auth/me")
      .then((d) => {
        setUser(d.user);
        if (!d.user) router.replace("/login?next=/checkout");
        else {
          // موجودی کیف پول (دیجی‌پی)
          api<{ balance: number }>("/api/v1/me/wallet").then((w) => setWalletBalance(w.balance)).catch(() => setWalletBalance(0));
        }
      })
      .catch(() => {});
  }, [router]);

  // بارگذاری نشانی‌ها از طریق API کاربر
  useEffect(() => {
    api<{ user: { id: string } | null }>("/api/v1/auth/me").then(async (d) => {
      if (!d.user) return;
      try {
        const r = await fetch("/api/v1/addresses").then((x) => x.json());
        if (r?.data?.addresses) {
          setAddresses(r.data.addresses);
          const def = r.data.addresses.find((a: Address) => a.isDefault) ?? r.data.addresses[0];
          if (def) {
            setAddressId(def.id);
            setForm({ province: def.province, city: def.city, line: def.line, postalCode: "", receiverName: def.receiverName, receiverPhone: def.receiverPhone });
          }
        }
      } catch { /* نشانی اختصاصی در این نسخه اختیاری است */ }
    }).catch(() => {});
  }, []);

  // پیش‌فاکتور زنده
  useEffect(() => {
    if (!cart || cart.items.length === 0) return;
    const shippingMethod = cart.items.some((i) => i.isHeavy) ? "CARGO" : "NORMAL";
    api<Quote>("/api/v1/checkout/quote", {
      body: {
        couponCode: coupon || undefined, shippingMethod,
        ...(method === "INSTALLMENT" && planId ? { planId, months } : {}),
        ...(method === "CASH" && useWallet ? { useWallet: true } : {}),
      },
    }).then(setQuote).catch((e) => setError((e as Error).message));
  }, [cart, coupon, method, planId, months, useWallet]);

  const plans = useMemo(() => providers.flatMap((p) => p.plans.map((pl) => ({ ...pl, providerName: p.name, providerCode: p.code }))), [providers]);

  async function placeOrder() {
    setBusy(true);
    setError(null);
    try {
      const d = await api<{ paymentUrl: string | null; creditApplication: { status: string } | null; code: string }>("/api/v1/orders", {
        body: {
          address: form,
          shippingMethod: quote?.shippingMethod,
          couponCode: coupon || undefined,
          method,
          ...(method === "INSTALLMENT" ? { planId, months } : {}),
          ...(method === "CASH" && useWallet ? { useWallet: true } : {}),
        },
      });
      if (d.paymentUrl) router.push(d.paymentUrl);
      else router.push(`/orders?placed=${d.code}`);
    } catch (e) {
      const err = e as Error & { details?: string[] };
      setError(err.details?.length ? err.details.join(" — ") : err.message);
      setBusy(false);
    }
  }

  if (!cart) return <div className="card p-10 text-center text-slate-400">در حال بارگذاری…</div>;
  if (cart.items.length === 0) {
    return (
      <div className="card p-12 text-center">
        <div className="text-4xl">🛒</div>
        <div className="mt-3 font-black text-slate-700">سبد خرید خالی است</div>
        <Link href="/products" className="btn-primary mt-4 inline-flex">رفتن به فروشگاه</Link>
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="space-y-5">
        <h1 className="text-xl font-black text-slate-900">تسویه حساب</h1>
        <Stepper steps={["سبد خرید", "اطلاعات ارسال", "روش پرداخت", "ثبت نهایی"]} current={2} />

        {/* نشانی */}
        <div className="card space-y-4 p-6">
          <h2 className="font-black text-slate-900">نشانی تحویل</h2>
          {addresses.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {addresses.map((a) => (
                <button
                  key={a.id}
                  onClick={() => {
                    setAddressId(a.id);
                    setForm({ province: a.province, city: a.city, line: a.line, postalCode: "", receiverName: a.receiverName, receiverPhone: a.receiverPhone });
                  }}
                  className={`rounded-2xl border px-4 py-2 text-sm font-bold transition ${addressId === a.id ? "border-indigo-600 bg-indigo-50 text-indigo-700 shadow-sm" : "border-slate-200 text-slate-600 hover:bg-slate-50"}`}
                >
                  {a.title}
                </button>
              ))}
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label">نام گیرنده</label><input className="input" value={form.receiverName} onChange={(e) => setForm({ ...form, receiverName: e.target.value })} /></div>
            <div><label className="label">موبایل گیرنده</label><input className="input" dir="ltr" placeholder="09123456789" value={form.receiverPhone} onChange={(e) => setForm({ ...form, receiverPhone: e.target.value })} /></div>
            <div><label className="label">استان</label><input className="input" value={form.province} onChange={(e) => setForm({ ...form, province: e.target.value })} /></div>
            <div><label className="label">شهر</label><input className="input" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></div>
            <div className="sm:col-span-2"><label className="label">نشانی کامل</label><textarea className="input" rows={2} value={form.line} onChange={(e) => setForm({ ...form, line: e.target.value })} /></div>
          </div>
        </div>

        {/* روش پرداخت */}
        <div className="card space-y-4 p-6">
          <h2 className="font-black text-slate-900">روش پرداخت</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <button
              onClick={() => setMethod("CASH")}
              className={`rounded-3xl border p-5 text-right transition ${method === "CASH" ? "border-indigo-600 bg-indigo-50/70 shadow-md" : "border-slate-200 hover:border-indigo-300"}`}
            >
              <div className="flex items-center gap-2">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-indigo-100 text-indigo-700">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="h-4.5 w-4.5"><path d="M3 11h18M5 11V7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v4M5 11v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8" /></svg>
                </span>
                <div className="font-black text-slate-900">پرداخت نقدی آنلاین</div>
              </div>
              <div className="mt-2 text-xs leading-5 text-slate-500">انتقال به درگاه پرداخت امن (زرین‌پال — حالت دمو)</div>
            </button>
            <button
              onClick={() => setMethod("INSTALLMENT")}
              disabled={plans.length === 0}
              className={`rounded-3xl border p-5 text-right transition disabled:opacity-40 ${method === "INSTALLMENT" ? "border-violet-600 bg-violet-50/70 shadow-md" : "border-slate-200 hover:border-violet-300"}`}
            >
              <div className="flex items-center gap-2">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-violet-100 text-violet-700">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="h-4.5 w-4.5"><path d="M12 8v4l3 3M12 22a10 10 0 1 1 0-20 10 10 0 0 1 0 20z" /></svg>
                </span>
                <div className="font-black text-slate-900">خرید اقساطی</div>
              </div>
              <div className="mt-2 text-xs leading-5 text-slate-500">
                {plans.length > 0 ? "انتخاب طرح و استعلام از شریک اعتباری" : "طرح اقساط فعالی برای این سبد وجود ندارد"}
              </div>
            </button>
          </div>

          {method === "INSTALLMENT" && (
            <div className="space-y-3">
              {/* توضیح شفاف مسیر اقساط */}
              <div className="rounded-2xl border border-violet-200 bg-violet-50/70 p-4 text-[13px] leading-7 text-violet-800">
                <b>مسیر خرید اقساطی:</b> پس از انتخاب طرح و ثبت سفارش، درخواست اعتبار شما برای بررسی به شریک اعتباری ارسال می‌شود و
                وضعیت آن در «سفارش‌های من» به‌صورت زنده به‌روز می‌گردد؛ پس از تأیید، جدول اقساط صادر و کالا ارسال می‌شود.
                تا پیش از تأیید شریک، خرید قطعی تلقی نمی‌شود. <Link href="/installment" className="font-black underline">راهنمای کامل ۴ گام ←</Link>
              </div>
              {plans.map((pl) => (
                <button
                  key={pl.id}
                  onClick={() => { setPlanId(pl.id); setMonths(pl.monthsOptions[0]); }}
                  className={`w-full rounded-2xl border p-4 text-right text-sm transition ${planId === pl.id ? "border-violet-500 bg-white shadow-lg shadow-violet-500/10" : "border-slate-200 hover:bg-slate-50"}`}
                >
                  <b>{pl.title}</b>
                  <span className="text-xs text-slate-400"> — {pl.providerName} — پیش‌پرداخت {faNum(pl.downPaymentPercent)}٪</span>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {pl.monthsOptions.map((m) => (
                      <span
                        key={m}
                        onClick={(e) => { e.stopPropagation(); setPlanId(pl.id); setMonths(m); }}
                        className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold transition ${planId === pl.id && months === m ? "bg-gradient-to-l from-violet-600 to-fuchsia-500 text-white shadow-md" : "bg-violet-100 text-violet-700 hover:bg-violet-200"}`}
                      >
                        {faNum(m)} ماه
                      </span>
                    ))}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* پیش‌فاکتور */}
      <aside className="card h-fit space-y-4 p-6 lg:sticky lg:top-24">
        <h2 className="font-black text-slate-900">پیش‌فاکتور</h2>
        {quote ? (
          <>
            <div className="space-y-2 text-sm text-slate-600">
              {quote.items.map((i, idx) => (
                <div key={idx} className="flex justify-between gap-2">
                  <span className="line-clamp-1">{i.nameFa} × {faNum(i.qty)}</span>
                  <span className="shrink-0">{formatToman(i.lineTotal)}</span>
                </div>
              ))}
            </div>
            <hr />
            <div className="space-y-2 text-sm">
              <div className="flex justify-between text-slate-600"><span>جمع کالاها</span><span>{formatToman(quote.subtotal)}</span></div>
              {quote.discount > 0 && (
                <div className="flex justify-between font-bold text-emerald-600"><span>تخفیف ({quote.couponCode})</span><span>−{formatToman(quote.discount)}</span></div>
              )}
              {quote.couponError && <div className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">{quote.couponError}</div>}
              <div className="flex justify-between text-slate-600">
                <span>ارسال ({quote.shippingMethod === "CARGO" ? "باربری کالای حجیم" : quote.shippingMethod === "PICKUP" ? "تحویل حضوری" : "پیک عادی"})</span>
                <span>{quote.shipping === 0 ? "رایگان" : formatToman(quote.shipping)}</span>
              </div>
              <hr />
              {method === "CASH" && (walletBalance ?? 0) > 0 && (
                <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-50/60 px-4 py-3">
                  <span className="text-xs font-bold text-emerald-800">
                    استفاده از کیف پول — موجودی {formatToman(walletBalance)}
                  </span>
                  <input type="checkbox" checked={useWallet} onChange={(e) => setUseWallet(e.target.checked)} className="h-5 w-5 accent-emerald-600" />
                </label>
              )}
              {method === "CASH" && useWallet && quote.walletUsed != null && (
                <div className="space-y-2 fade-up">
                  <div className="flex justify-between font-bold text-emerald-700"><span>پرداخت از کیف پول</span><span>−{formatToman(quote.walletUsed)}</span></div>
                  <div className="flex justify-between font-black text-slate-900"><span>باقی‌مانده برای درگاه</span><span>{formatToman(quote.payable ?? quote.total)}</span></div>
                  {(quote.payable ?? 1) === 0 && <div className="rounded-xl bg-emerald-100 px-3 py-2 text-xs font-bold text-emerald-800">پرداخت کامل با کیف پول — بدون انتقال به درگاه</div>}
                </div>
              )}
              {!(method === "CASH" && useWallet && quote.walletUsed != null) && (
                <div className="flex justify-between text-lg font-black text-slate-900">
                  <span>مبلغ نهایی</span>
                  <span>{formatToman(quote.total)}</span>
                </div>
              )}
              {quote.installment && (
                <div className="fade-up rounded-2xl bg-violet-50 p-4 text-sm text-violet-800">
                  <div className="mb-2 text-xs font-black text-violet-900">برآورد اقساط شما</div>
                  <div>پیش‌پرداخت: <b>{formatToman(quote.installment.downPayment)}</b></div>
                  <div>هر قسط: <b>{formatToman(quote.installment.monthly)}</b> ({faNum(quote.installment.months)} قسط)</div>
                  <div>جمع پرداخت اقساطی: <b>{formatToman(quote.installment.totalPayable)}</b></div>
                </div>
              )}
            </div>
            <div>
              <label className="label">کد تخفیف</label>
              <div className="flex gap-2">
                <input className="input" dir="ltr" placeholder="WELCOME10" value={coupon} onChange={(e) => setCoupon(e.target.value.toUpperCase())} />
              </div>
            </div>
            {error && <div className="rounded-2xl bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-700">{error}</div>}
            <button onClick={placeOrder} disabled={busy || (method === "INSTALLMENT" && !planId)} className="btn-primary w-full">
              {method === "CASH" ? "ثبت سفارش و پرداخت" : "ثبت سفارش و درخواست اعتبار"}
            </button>
            <p className="text-[11px] leading-5 text-slate-400">
              با ثبت سفارش، موجودی کالاها رزرو می‌شود. پیشنهاد اعتباری تا احراز و تأیید شریک، خرید قطعی تلقی نمی‌شود.
            </p>
          </>
        ) : (
          <div className="skeleton h-40" />
        )}
      </aside>
    </div>
  );
}

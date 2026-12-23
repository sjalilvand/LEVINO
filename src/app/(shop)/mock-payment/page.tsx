"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api, formatToman } from "@/components/ui";

type Intent = { intentToken: string; provider: string; amount: number; status: string; orderCode: string };

/**
 * درگاه پرداخت آزمایشی — شبیه‌ساز زرین‌پال برای MVP.
 * در تولید، کاربر به صفحه امن درگاه هدایت می‌شود و callback پس از Verify سمت سرور ثبت می‌گردد.
 * هیچ اطلاعات کارت در فروشگاه ذخیره یا پردازش نمی‌شود (بخش ۱۵ و ۲۱ سند).
 */
function MockPaymentContent() {
  const router = useRouter();
  const sp = useSearchParams();
  const intent = sp.get("intent");
  const [data, setData] = useState<Intent | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (intent) api<Intent>(`/api/v1/payments/intent/${intent}`).then(setData).catch((e) => setError((e as Error).message));
  }, [intent]);

  async function pay(result: "OK" | "NOK") {
    if (!intent) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/api/v1/payments/zarinpal/callback`, {
        body: { intentToken: intent, authority: `SIM-${Date.now()}`, result },
      });
      router.push("/orders");
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  if (!intent || (!data && !error)) {
    return <div className="card mx-auto max-w-lg p-10 text-center text-slate-400">در حال اتصال به درگاه…</div>;
  }

  return (
    <div className="mx-auto max-w-lg">
      <div className="card overflow-hidden">
        <div className="hero-mesh p-5 text-white">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[11px] font-bold text-indigo-200">درگاه پرداخت آزمایشی (شبیه‌ساز زرین‌پال)</div>
              <div className="mt-1 text-lg font-black">پرداخت امن سفارش {data?.orderCode}</div>
            </div>
            <span className="rounded-full bg-emerald-400/20 px-3 py-1 text-[11px] font-bold text-emerald-300 ring-1 ring-emerald-300/40">
              محیط تست
            </span>
          </div>
        </div>
        <div className="space-y-4 p-6">
          <div className="flex items-center justify-between rounded-2xl bg-slate-50 p-4">
            <span className="text-sm text-slate-500">مبلغ قابل پرداخت</span>
            <b className="text-xl font-black text-slate-900">{formatToman(data?.amount ?? 0)}</b>
          </div>
          <div className="flex justify-between text-sm text-slate-600">
            <span>شناسه تراکنش</span>
            <span dir="ltr" className="text-xs text-slate-400">{data?.intentToken.slice(0, 16)}…</span>
          </div>
          <div className="rounded-2xl bg-amber-50 p-3.5 text-[11px] leading-5 text-amber-800">
            این صفحه صرفاً شبیه‌ساز درگاه برای تست است و هیچ پرداخت واقعی انجام نمی‌شود. در نسخه تولید، Verify و تطبیق مبلغ
            سمت سرور انجام می‌شود و تراکنش‌های تکراری دوباره ثبت نمی‌شوند.
          </div>
          {error && <div className="rounded-2xl bg-rose-50 px-4 py-2.5 text-sm font-bold text-rose-700">{error}</div>}
          <div className="grid grid-cols-2 gap-3">
            <button onClick={() => pay("NOK")} disabled={busy} className="btn-outline">انصراف / ناموفق</button>
            <button onClick={() => pay("OK")} disabled={busy} className="btn-primary">پرداخت موفق</button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function MockPaymentPage() {
  return (
    <Suspense fallback={<div className="card p-10 text-center text-slate-400">در حال بارگذاری…</div>}>
      <MockPaymentContent />
    </Suspense>
  );
}

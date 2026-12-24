"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, formatToman, faDateTime } from "@/components/ui";

type Tx = { id: string; amount: number; type: string; refType: string | null; refId: string | null; note: string | null; createdAt: string };

const TYPE_FA: Record<string, string> = { CHARGE: "شارژ", SPEND: "هزینه", REFUND: "برگشت وجه", ADJUST: "اصلاح" };
const TYPE_CLS: Record<string, string> = {
  CHARGE: "text-emerald-700", REFUND: "text-emerald-700",
  SPEND: "text-rose-600", ADJUST: "text-slate-500",
};

export default function WalletPage() {
  const [balance, setBalance] = useState<number | null>(null);
  const [txs, setTxs] = useState<Tx[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<{ balance: number; txs: Tx[] }>("/api/v1/me/wallet")
      .then((d) => { setBalance(d.balance); setTxs(d.txs); })
      .catch((e) => setError((e as Error).message));
  }, []);

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-black text-slate-900">کیف پول من</h1>

      <div className="rounded-3xl bg-gradient-to-l from-emerald-600 via-emerald-500 to-teal-500 p-6 text-white shadow-lg shadow-emerald-600/25">
        <div className="text-xs opacity-80">موجودی قابل استفاده</div>
        <div className="mt-1 text-3xl font-black">{balance === null ? "…" : formatToman(balance)}</div>
        <p className="mt-3 text-xs leading-6 opacity-90">
          در تسویه‌حساب، هزینه سفارش نقدی به‌صورت خودکار از کیف پول کسر می‌شود؛ اگر موجودی کل مبلغ را بپوشاند، حتی بدون مراجعه به درگاه پرداخت می‌شود.
          شارژ توسط پشتیبانی و برگشت‌های مرجوعی/لغو در همین‌جا ثبت می‌شود.
        </p>
      </div>

      {error && <div className="card p-6 text-center text-sm text-rose-600">{error}</div>}

      <div className="card p-5">
        <h2 className="mb-3 font-black text-slate-800">گردش حساب</h2>
        {txs.length === 0 ? (
          <div className="py-6 text-center text-sm text-slate-400">هنوز تراکنشی ثبت نشده است</div>
        ) : (
          <div className="space-y-2">
            {txs.map((t) => (
              <div key={t.id} className="flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3 text-sm">
                <div>
                  <b className={TYPE_CLS[t.type] ?? "text-slate-600"}>{TYPE_FA[t.type] ?? t.type}</b>
                  {t.note && <span className="text-xs text-slate-400"> — {t.note}</span>}
                  <div className="text-[11px] text-slate-400">{faDateTime(t.createdAt)}</div>
                </div>
                <b className={Number(t.amount) >= 0 ? "text-emerald-700" : "text-rose-600"}>
                  {Number(t.amount) >= 0 ? "+" : "−"}{formatToman(Math.abs(Number(t.amount)))}
                </b>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="card p-5 text-sm text-slate-600">
        <b className="text-slate-800">سؤالات پرتکرار</b>
        <ul className="mt-2 list-inside list-disc space-y-1.5 text-xs leading-6 text-slate-500">
          <li>شارژ کیف پول توسط پشتیبانی انجام می‌شود — از <Link href="/account/chat" className="font-bold text-indigo-600 hover:underline">گفتگوی آنلاین</Link> درخواست دهید.</li>
          <li>در صورت لغو سفارش، مبلغ مصرف‌شده از کیف پول خودکار برگشت داده می‌شود.</li>
          <li>استفاده از کیف پول فقط برای خرید نقدی فعال است (خرید اقساطی طبق قرارداد شریک اعتباری است).</li>
        </ul>
      </div>
    </div>
  );
}

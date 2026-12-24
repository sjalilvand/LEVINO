"use client";

import { useEffect, useState } from "react";
import { api, formatToman, faDateTime, faNum } from "@/components/ui";

type Tx = { id: string; points: number; reason: string; refType: string | null; refId: string | null; note: string | null; createdAt: string };

const REASON_FA: Record<string, string> = { ORDER: "خرید موفق", REVIEW: "نظر تأییدشده", REDEEM: "تبدیل به کد تخفیف" };

export default function LoyaltyPage() {
  const [balance, setBalance] = useState<number | null>(null);
  const [rules, setRules] = useState<{ pointsPerOrderToman: number; reviewPoints: number; minRedeem: number; pointValueToman: number } | null>(null);
  const [txs, setTxs] = useState<Tx[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      const d = await api<{ balance: number; rules: typeof rules; txs: Tx[] }>("/api/v1/me/loyalty");
      setBalance(d.balance); setRules(d.rules); setTxs(d.txs);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  useEffect(() => { load(); }, []);

  async function redeem() {
    setBusy(true);
    setMsg(null);
    try {
      const r = await api<{ code: string; valueIrr: number; message: string }>("/api/v1/me/loyalty/redeem", { body: { points: rules?.minRedeem ?? 100 } });
      setMsg({ ok: true, text: `${r.message} — کد: ${r.code} (${formatToman(r.valueIrr)})` });
      await load();
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    }
    setBusy(false);
  }

  const redeemable = (balance ?? 0) >= (rules?.minRedeem ?? 100);
  const redeemValue = ((rules?.minRedeem ?? 100) * (rules?.pointValueToman ?? 1000));

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-black text-slate-900">باشگاه مشتریان LEVINO</h1>

      <div className="rounded-3xl bg-gradient-to-l from-fuchsia-600 via-violet-600 to-indigo-600 p-6 text-white shadow-lg shadow-violet-600/25">
        <div className="text-xs opacity-80">امتیازهای شما</div>
        <div className="mt-1 text-4xl font-black">{balance === null ? "…" : faNum(balance)}</div>
        {rules && (
          <p className="mt-3 text-xs leading-6 opacity-90">
            هر {faNum(rules.pointsPerOrderToman)} تومان خرید موفق = {faNum(1)} امتیاز | هر نظر تأییدشده = {faNum(rules.reviewPoints)} امتیاز |
            هر امتیاز = {faNum(rules.pointValueToman)} تومان کد تخفیف (حداقل {faNum(rules.minRedeem)} امتیاز)
          </p>
        )}
      </div>

      <div className="card flex flex-wrap items-center justify-between gap-3 p-5">
        <div className="text-sm text-slate-600">
          تبدیل {faNum(rules?.minRedeem ?? 100)} امتیاز به کد تخفیف <b className="text-violet-700">{formatToman(redeemValue)}</b> (تک‌مصرف — ۳۰ روز اعتبار)
        </div>
        <button onClick={redeem} disabled={busy || !redeemable} className="btn-primary disabled:opacity-40">
          {redeemable ? "تبدیل امتیاز به کد تخفیف" : `حداقل ${faNum(rules?.minRedeem ?? 100)} امتیاز لازم است`}
        </button>
      </div>

      {msg && <div className={`rounded-2xl px-4 py-3 text-sm font-bold ${msg.ok ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-700"}`}>{msg.text}</div>}
      {error && <div className="card p-6 text-center text-sm text-rose-600">{error}</div>}

      <div className="card p-5">
        <h2 className="mb-3 font-black text-slate-800">گردش امتیاز</h2>
        {txs.length === 0 ? (
          <div className="py-6 text-center text-sm text-slate-400">هنوز امتیازی ثبت نشده — با اولین خرید موفق یا ثبت نظر، امتیاز بگیرید</div>
        ) : (
          <div className="space-y-2">
            {txs.map((t) => (
              <div key={t.id} className="flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3 text-sm">
                <div>
                  <b className="text-slate-700">{REASON_FA[t.reason] ?? t.reason}</b>
                  {t.note && <span className="text-xs text-slate-400"> — {t.note}</span>}
                  <div className="text-[11px] text-slate-400">{faDateTime(t.createdAt)}</div>
                </div>
                <b className={t.points >= 0 ? "text-emerald-700" : "text-rose-600"}>
                  {t.points >= 0 ? "+" : "−"}{faNum(Math.abs(t.points))} امتیاز
                </b>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

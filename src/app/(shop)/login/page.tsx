"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api, faNum } from "@/components/ui";

function LoginContent() {
  const router = useRouter();
  const sp = useSearchParams();
  const next = sp.get("next") ?? "/";
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function requestCode() {
    setBusy(true);
    setError(null);
    try {
      const d = await api<{ devCode?: string }>("/api/v1/auth/otp/request", { body: { phone } });
      setDevCode(d.devCode ?? null);
      setStep("code");
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  }

  async function verify() {
    setBusy(true);
    setError(null);
    try {
      const d = await api<{ user: { role: string } }>("/api/v1/auth/otp/verify", { body: { phone, code } });
      router.push(d.user.role !== "CUSTOMER" && next === "/" ? "/admin" : next);
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md">
      <div className="card space-y-5 p-8">
        <div className="text-center">
          <div className="mx-auto mb-3 grid h-16 w-16 place-items-center rounded-3xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-500 text-2xl font-black text-white shadow-xl shadow-indigo-600/30">L</div>
          <h1 className="text-lg font-black text-slate-900">ورود / ثبت‌نام با موبایل</h1>
          <p className="mt-1 text-xs text-slate-500">ثبت‌نام موبایل با کد یک‌بارمصرف (OTP) — بدون رمز عبور</p>
        </div>

        {step === "phone" ? (
          <>
            <div>
              <label className="label">شماره موبایل</label>
              <input
                className="input text-center" dir="ltr" inputMode="numeric"
                placeholder="09123456789" value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 11))}
              />
            </div>
            <button onClick={requestCode} disabled={busy || !/^09\d{9}$/.test(phone)} className="btn-primary w-full">
              دریافت کد تأیید
            </button>
          </>
        ) : (
          <>
            <div>
              <label className="label">کد ۶ رقمی ارسال‌شده به {phone}</label>
              <input
                className="input text-center text-lg tracking-[0.5em]" dir="ltr" inputMode="numeric"
                placeholder="------" value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              />
            </div>
            {devCode && (
              <div className="rounded-2xl bg-amber-50 px-4 py-3 text-center text-sm text-amber-800">
                شبیه‌سازی پیامک — کد آزمایشی: <b dir="ltr">{devCode}</b>
                <div className="mt-1 text-[11px] text-amber-600">
                  تا عقد قرارداد سرویس پیامک، کد در همین صفحه نمایش داده می‌شود؛ پس از اتصال، کد فقط پیامک می‌شود.
                </div>
              </div>
            )}
            <button onClick={verify} disabled={busy || code.length !== 6} className="btn-primary w-full">تأیید و ورود</button>
            <button onClick={() => { setStep("phone"); setCode(""); }} className="btn-outline w-full">
              اصلاح شماره
            </button>
          </>
        )}

        {error && <div className="rounded-2xl bg-rose-50 px-4 py-2.5 text-sm font-bold text-rose-700">{error}</div>}

        <div className="rounded-xl bg-slate-50 p-3 text-[11px] leading-5 text-slate-500">
          حساب‌های نمونه:
          <br />مدیر: 09120000001 — کاربر کارخانه: 09120000002 — مشتری دمو: 09120000010
          <br />(بعد از ۶۰ ثانیه می‌توانید کد جدید بگیرید؛ سقف {faNum(3)} دقیقه اعتبار کد)
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="card p-8 text-center text-slate-400">در حال بارگذاری…</div>}>
      <LoginContent />
    </Suspense>
  );
}

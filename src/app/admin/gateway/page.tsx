"use client";

import { useEffect, useState } from "react";
import { api, faNum } from "@/components/ui";

type GatewaySettings = {
  zarinpal: {
    mode: "SIMULATION" | "LIVE";
    merchantId: string;
    baseUrl: string;
    amountUnit: "IRR" | "IRT";
    liveReady: boolean;
    siteBaseUrl: string;
    callbackUrl: string;
  };
  providers: {
    id: string; code: string; name: string; active: boolean; note: string | null;
    mode: "SIMULATION" | "LIVE"; baseUrl: string; hasApiKey: boolean; hasWebhookSecret: boolean;
    webhookUrl: string;
  }[];
};

type HealthResult = { ok: boolean; mode: string; latencyMs: number; endpoint: string; message: string };

const EVENTS = [
  ["application.under_review", "در بررسی شد"],
  ["application.action_required", "اقدام مشتری لازم"],
  ["application.approved", "اعتبارسنجی تأیید شد"],
  ["application.purchase_confirmed", "خرید تأیید شد"],
  ["application.rejected", "درخواست رد شد"],
  ["installment.paid", "قسط پرداخت شد"],
] as const;

export default function AdminGatewayPage() {
  const [data, setData] = useState<GatewaySettings | null>(null);
  const [zarin, setZarin] = useState({ mode: "SIMULATION" as "SIMULATION" | "LIVE", merchantId: "", baseUrl: "https://payment.zarinpal.com", amountUnit: "IRR" as "IRR" | "IRT", siteBaseUrl: "" });
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [health, setHealth] = useState<Record<string, HealthResult | "loading">>({});
  const [unverified, setUnverified] = useState<{ authorities: string[]; message?: string } | null>(null);

  async function load() {
    const d = await api<GatewaySettings>("/api/v1/admin/gateway-settings");
    setData(d);
    setZarin({
      mode: d.zarinpal.mode,
      merchantId: d.zarinpal.merchantId,
      baseUrl: d.zarinpal.baseUrl,
      amountUnit: d.zarinpal.amountUnit,
      siteBaseUrl: d.zarinpal.siteBaseUrl,
    });
  }
  useEffect(() => { load().catch((e) => setMsg((e as Error).message)); }, []);

  async function saveZarinpal() {
    setBusy("zarinpal");
    setMsg(null);
    try {
      await api("/api/v1/admin/gateway-settings", { method: "PUT", body: { zarinpal: zarin } });
      setMsg(zarin.mode === "LIVE" ? "درگاه در حالت واقعی ثبت شد — پس از عقد قرارداد پذیرندگی، تراکنش‌ها به زرین‌پال می‌روند" : "درگاه در حالت شبیه‌سازی ثبت شد");
      await load();
    } catch (e) { setMsg((e as Error).message); }
    setBusy(null);
  }

  async function saveProvider(p: GatewaySettings["providers"][number], patch: Record<string, unknown>) {
    setBusy(p.id);
    setMsg(null);
    try {
      await api("/api/v1/admin/gateway-settings", { method: "PUT", body: { providers: [{ id: p.id, ...patch }] } });
      setMsg(`تنظیمات «${p.name}» ذخیره شد`);
      await load();
    } catch (e) { setMsg((e as Error).message); }
    setBusy(null);
  }

  async function checkHealth(p: GatewaySettings["providers"][number]) {
    setHealth((h) => ({ ...h, [p.id]: "loading" }));
    try {
      const r = await api<{ health: HealthResult }>(`/api/v1/admin/credit/providers/${p.id}/health`);
      setHealth((h) => ({ ...h, [p.id]: r.health }));
    } catch (e) {
      setHealth((h) => ({ ...h, [p.id]: { ok: false, mode: "-", latencyMs: 0, endpoint: "-", message: (e as Error).message } }));
    }
  }

  async function simulateWebhook(p: GatewaySettings["providers"][number], event: string, invalid: boolean) {
    setBusy(`${p.id}-wh`);
    setMsg(null);
    try {
      const r = await api<{ verified: boolean; message?: string; outcome?: { message: string } }>(`/api/v1/admin/credit/providers/${p.id}/simulate-webhook`, {
        body: { event, signatureMode: invalid ? "INVALID" : "VALID" },
      });
      setMsg(!r.verified ? "امضای نامعتبر به‌درستی رد شد — کنترل امضا سالم است" : `رویداد اعمال شد: ${r.outcome?.message ?? r.message}`);
    } catch (e) { setMsg((e as Error).message); }
    setBusy(null);
  }

  async function reconcile(p: GatewaySettings["providers"][number]) {
    setBusy(`${p.id}-rec`);
    setMsg(null);
    try {
      const r = await api<{ message: string; findings: Record<string, unknown> }>("/api/v1/admin/credit/reconcile", { body: { providerId: p.id } });
      setMsg(`تطبیق: ${r.message}`);
    } catch (e) { setMsg((e as Error).message); }
    setBusy(null);
  }

  async function fetchUnverified() {
    setBusy("unverified");
    setMsg(null);
    try {
      const r = await api<{ authorities: string[]; message?: string }>("/api/v1/admin/payments/unverified", { body: { action: "LIST" } });
      setUnverified(r);
    } catch (e) { setMsg((e as Error).message); }
    setBusy(null);
  }

  if (!data) return <div className="card p-8 text-center text-slate-400">در حال بارگذاری…</div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-black text-slate-800">درگاه پرداخت و اتصالات</h1>
        <p className="mt-1 text-xs leading-5 text-slate-500">
          اتصال واقعی زرین‌پال و اعتباردهنده طبق ROADMAP آماده است؛ تا عقد قرارداد در حالت «شبیه‌سازی» کار می‌کند.
          پس از دریافت Merchant ID / مشخصات API شریک، حالت را به «واقعی» تغییر دهید.
        </p>
      </div>

      {msg && <div className="rounded-xl bg-emerald-50 px-4 py-2 text-sm text-emerald-800">{msg}</div>}

      {/* زرین‌پال */}
      <section className="card space-y-4 p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-black text-slate-800">درگاه زرین‌پال</h2>
          <span className={`rounded-full px-3 py-1 text-xs font-bold ${data.zarinpal.mode === "LIVE" ? (data.zarinpal.liveReady ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700") : "bg-amber-100 text-amber-800"}`}>
            {data.zarinpal.mode === "LIVE" ? (data.zarinpal.liveReady ? "واقعی — آماده" : "واقعی — Merchant ID ثبت نشده") : "شبیه‌سازی"}
          </span>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <label className="block text-sm">
            <span className="label">حالت اجرا</span>
            <select className="input mt-1" value={zarin.mode} onChange={(e) => setZarin({ ...zarin, mode: e.target.value as "SIMULATION" | "LIVE" })}>
              <option value="SIMULATION">شبیه‌سازی (درگاه داخلی — تا عقد قرارداد)</option>
              <option value="LIVE">واقعی (REST نسخه ۴ زرین‌پال)</option>
            </select>
          </label>
          <label className="block text-sm">
            <span className="label">Merchant ID پذیرنده</span>
            <input className="input mt-1" dir="ltr" placeholder="UUID پذیرندگی زرین‌پال" value={zarin.merchantId} onChange={(e) => setZarin({ ...zarin, merchantId: e.target.value })} />
          </label>
          <label className="block text-sm">
            <span className="label">آدرس پایه درگاه</span>
            <input className="input mt-1" dir="ltr" value={zarin.baseUrl} onChange={(e) => setZarin({ ...zarin, baseUrl: e.target.value })} />
            <span className="mt-1 block text-[11px] text-slate-400">تولید: payment.zarinpal.com — سندباکس: sandbox.zarinpal.com</span>
          </label>
          <label className="block text-sm">
            <span className="label">واحد مبلغ حساب پذیرنده</span>
            <select className="input mt-1" value={zarin.amountUnit} onChange={(e) => setZarin({ ...zarin, amountUnit: e.target.value as "IRR" | "IRT" })}>
              <option value="IRR">ریال (پیش‌فرض)</option>
              <option value="IRT">تومان (تقسیم بر ۱۰)</option>
            </select>
          </label>
          <label className="block text-sm md:col-span-2">
            <span className="label">آدرس پایه سایت (برای callback درگاه)</span>
            <input className="input mt-1" dir="ltr" placeholder="http://130.185.73.157:8040" value={zarin.siteBaseUrl} onChange={(e) => setZarin({ ...zarin, siteBaseUrl: e.target.value })} />
          </label>
        </div>
        <div className="rounded-xl bg-slate-50 p-3 text-[11px] leading-5 text-slate-500" dir="ltr">
          callback: {data.zarinpal.callbackUrl}
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={saveZarinpal} disabled={busy === "zarinpal"} className="btn-primary">
            {busy === "zarinpal" ? "در حال ذخیره…" : "ذخیره تنظیمات درگاه"}
          </button>
          <button onClick={fetchUnverified} disabled={busy === "unverified"} className="btn-outline">
            استعلام تراکنش‌های نامشخص
          </button>
        </div>
        {unverified && (
          <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
            {unverified.authorities.length === 0 ? (unverified.message ?? "تراکنش نامشخصی وجود ندارد") : (
              <div className="space-y-1">
                <b>Authorityهای باز نزد درگاه:</b>
                {unverified.authorities.map((a) => <div key={a} dir="ltr" className="font-mono text-[11px]">{a}</div>)}
              </div>
            )}
          </div>
        )}
      </section>

      {/* اعتباردهندگان */}
      <section className="card space-y-4 p-5">
        <h2 className="font-black text-slate-800">اعتباردهندگان (اولین اتصال پس از عقد قرارداد)</h2>
        <div className="space-y-4">
          {data.providers.map((p) => {
            const h = health[p.id];
            return (
              <div key={p.id} className="rounded-2xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <b className="text-slate-800">{p.name}</b>
                    <span className="mx-2 font-mono text-xs text-slate-400" dir="ltr">{p.code}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${p.active ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                      {p.active ? "فعال" : "غیرفعال"}
                    </span>
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${p.mode === "LIVE" ? "bg-sky-100 text-sky-700" : "bg-amber-100 text-amber-800"}`}>
                      {p.mode === "LIVE" ? "اتصال واقعی" : "شبیه‌سازی"}
                    </span>
                  </div>
                  <button onClick={() => checkHealth(p)} disabled={h === "loading"} className="btn-outline !px-3 !py-1.5 text-xs">
                    {h === "loading" ? "بررسی…" : "کنترل سلامت (Health Check)"}
                  </button>
                </div>
                {h && h !== "loading" && (
                  <div className={`mt-2 rounded-xl px-3 py-2 text-xs ${h.ok ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
                    {h.message} — {faNum(h.latencyMs)}ms — <span dir="ltr" className="font-mono">{h.endpoint}</span>
                  </div>
                )}
                <div className="mt-3 grid gap-2 md:grid-cols-[repeat(2,1fr)]">
                  <label className="block text-xs">
                    <span className="label">حالت</span>
                    <select className="input mt-1" defaultValue={p.mode} onChange={(e) => saveProvider(p, { mode: e.target.value })}>
                      <option value="SIMULATION">شبیه‌سازی</option>
                      <option value="LIVE">واقعی (پس از قرارداد)</option>
                    </select>
                  </label>
                  <label className="block text-xs">
                    <span className="label">فعال بودن در فروشگاه</span>
                    <select className="input mt-1" defaultValue={String(p.active)} onChange={(e) => saveProvider(p, { active: e.target.value === "true" })}>
                      <option value="true">فعال</option>
                      <option value="false">غیرفعال</option>
                    </select>
                  </label>
                  <label className="block text-xs md:col-span-2">
                    <span className="label">آدرس پایه API شریک {p.hasApiKey ? "(کلید API ثبت شده است)" : "(کلید API ثبت نشده)"}</span>
                    <input className="input mt-1" dir="ltr" placeholder="https://partner-api.example.ir" defaultValue={p.baseUrl}
                      onBlur={(e) => { if (e.target.value !== p.baseUrl) saveProvider(p, { baseUrl: e.target.value }); }} />
                  </label>
                </div>
                <div className="mt-2 rounded-xl bg-slate-50 p-2 text-[11px] text-slate-500" dir="ltr">
                  webhook: POST {p.webhookUrl} — header: x-levino-signature = HMAC-SHA256(body, webhookSecret) {p.hasWebhookSecret ? "✔ secret ثبت شده" : "— در اولین استفاده ساخته می‌شود"}
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <select className="input !w-auto !py-1.5 text-xs" id={`event-${p.id}`} defaultValue="application.purchase_confirmed">
                    {EVENTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                  <button
                    onClick={() => simulateWebhook(p, (document.getElementById(`event-${p.id}`) as HTMLSelectElement).value, false)}
                    disabled={busy === `${p.id}-wh`}
                    className="btn-outline !px-3 !py-1.5 text-xs"
                  >
                    شبیه‌سازی وب‌هوک امضاشده
                  </button>
                  <button
                    onClick={() => simulateWebhook(p, (document.getElementById(`event-${p.id}`) as HTMLSelectElement).value, true)}
                    disabled={busy === `${p.id}-wh`}
                    className="btn-outline !px-3 !py-1.5 text-xs"
                  >
                    آزمون امضای نامعتبر
                  </button>
                  <button onClick={() => reconcile(p)} disabled={busy === `${p.id}-rec`} className="btn-outline !px-3 !py-1.5 text-xs">
                    تطبیق (Reconciliation)
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

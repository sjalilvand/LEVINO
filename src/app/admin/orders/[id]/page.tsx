"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { api, formatToman, faNum, faDateTime, ORDER_STATUS_FA, StatusBadge } from "@/components/ui";

type OrderDetail = {
  order: {
    id: string; code: string; status: string; method: string;
    subtotal: number; discount: number; shipping: number; total: number;
    couponCode: string | null; city: string; shippingMethod: string; createdAt: string; note: string | null;
    addressSnapshot: string;
    items: { id: string; sku: string; nameFa: string; unitPrice: number; qty: number; lineTotal: number }[];
    statusHistory: { id: string; from: string | null; to: string; note: string | null; createdAt: string }[];
    payments: { id: string; provider: string; method: string; amount: number; status: string; refId: string | null; intentToken: string }[];
    shipments: { id: string; trackingCode: string | null; status: string; carrierName: string | null }[];
    installations: { id: string; technicianName: string; scheduledAt: string; status: string; serialNumber: string | null; customerSigned: boolean }[];
    returns: { id: string; code: string; status: string }[];
    creditApplication: { id: string; status: string; provider: { name: string }; months: number; monthlyInstallment: number } | null;
    user: { phone: string; name: string | null } | null;
  };
};

export default function AdminOrderDetail() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<OrderDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [tracking, setTracking] = useState("");
  const [carrier, setCarrier] = useState("پیک LEVINO");
  const [installTech, setInstallTech] = useState("تکنسین مجاز LEVINO");
  const [serial, setSerial] = useState("");
  const [checklist, setChecklist] = useState(["بررسی سلامت ظاهری", "نصب طبق استاندارد", "تست عملکرد", "آموزش مشتری"]);
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    try {
      setData(await api<OrderDetail>(`/api/v1/orders/${id}`));
    } catch (e) { setError((e as Error).message); }
  }
  useEffect(() => { load(); }, [id]);

  async function transition(to: string) {
    setMsg(null);
    try {
      await api(`/api/v1/admin/orders/${id}/status`, {
        body: { to, note: note || undefined, trackingCode: to === "SHIPPED" ? tracking : undefined, carrierName: to === "SHIPPED" ? carrier : undefined },
      });
      setMsg(`وضعیت به «${ORDER_STATUS_FA[to]}» تغییر کرد`);
      setNote("");
      await load();
    } catch (e) { setMsg((e as Error).message); }
  }

  async function refund(paymentId: string) {
    setMsg(null);
    try {
      await api(`/api/v1/admin/payments/${paymentId}/refund`, { body: { reason: note || "برگشت وجه از پنل" } });
      setMsg("برگشت وجه ثبت شد");
      await load();
    } catch (e) { setMsg((e as Error).message); }
  }

  async function creditDecision(decision: string) {
    if (!data?.order.creditApplication) return;
    setMsg(null);
    try {
      await api(`/api/v1/admin/credit/applications/${data.order.creditApplication.id}/decision`, { body: { decision, note } });
      setMsg("تصمیم اعتباری ثبت شد");
      await load();
    } catch (e) { setMsg((e as Error).message); }
  }

  async function saveInstallation(instId: string) {
    setMsg(null);
    try {
      await api("/api/v1/admin/installations", {
        method: "PATCH",
        body: { id: instId, serialNumber: serial || undefined, checklist, customerSigned: true, status: "DONE" },
      });
      setMsg("نتیجه نصب ثبت شد");
      await load();
    } catch (e) { setMsg((e as Error).message); }
  }

  async function scheduleInstallation() {
    setMsg(null);
    try {
      await api("/api/v1/admin/installations", {
        body: { orderId: id, technicianName: installTech },
      });
      setMsg("برنامه نصب ثبت شد");
      await load();
    } catch (e) { setMsg((e as Error).message); }
  }

  if (error) return <div className="card p-8 text-center text-rose-600">{error}</div>;
  if (!data) return <div className="card p-8 text-center text-slate-400">در حال بارگذاری…</div>;
  const o = data.order;
  const address = JSON.parse(o.addressSnapshot || "{}");

  const nextStates: Record<string, string[]> = {
    AWAITING_PAYMENT: ["CONFIRMED", "CANCELLED", "EXPIRED"],
    AWAITING_CREDIT: ["CONFIRMED", "CANCELLED", "EXPIRED"],
    CONFIRMED: ["PREPARING", "CANCELLED"],
    PREPARING: ["READY_TO_SHIP", "CANCELLED"],
    READY_TO_SHIP: ["SHIPPED"],
    SHIPPED: ["DELIVERED"],
    DELIVERED: ["COMPLETED", "RETURNED"],
    COMPLETED: ["RETURNED"],
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-black text-slate-800">سفارش {o.code}</h1>
        <div className="flex items-center gap-2">
          <StatusBadge status={o.status} label={ORDER_STATUS_FA[o.status]} />
          <span className="text-sm text-slate-400">{faDateTime(o.createdAt)}</span>
        </div>
      </div>

      {msg && <div className="rounded-xl bg-slate-100 px-4 py-2 text-sm text-slate-700">{msg}</div>}

      <div className="grid gap-5 lg:grid-cols-[1fr,360px]">
        <div className="space-y-5">
          <div className="card p-5">
            <h3 className="mb-3 font-black text-slate-800">اقلام</h3>
            <table className="w-full">
              <thead><tr className="border-b border-slate-100"><th className="th">کالا</th><th className="th">تعداد</th><th className="th">مبلغ</th></tr></thead>
              <tbody>
                {o.items.map((i) => (
                  <tr key={i.id} className="border-b border-slate-50 text-sm">
                    <td className="td"><b>{i.nameFa}</b> <span className="text-xs text-slate-400" dir="ltr">{i.sku}</span></td>
                    <td className="td">{faNum(i.qty)}</td>
                    <td className="td font-bold">{formatToman(i.lineTotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mt-3 flex justify-between text-sm font-black"><span>مبلغ کل</span><span>{formatToman(o.total)}</span></div>
          </div>

          {/* گذار وضعیت */}
          <div className="card p-5">
            <h3 className="mb-3 font-black text-slate-800">تغییر وضعیت سفارش</h3>
            <div className="mb-3 flex flex-wrap gap-2">
              {(nextStates[o.status] ?? []).map((to) => (
                <button key={to} onClick={() => transition(to)} className="btn-outline btn-sm">
                  ← {ORDER_STATUS_FA[to] ?? to}
                </button>
              ))}
              {(nextStates[o.status] ?? []).length === 0 && <span className="text-sm text-slate-400">وضعیت پایانی</span>}
            </div>
            <input className="input mb-2" placeholder="یادداشت (اختیاری)" value={note} onChange={(e) => setNote(e.target.value)} />
            {o.status === "READY_TO_SHIP" && (
              <div className="mb-2 grid grid-cols-2 gap-2">
                <input className="input" dir="ltr" placeholder="کد رهگیری *" value={tracking} onChange={(e) => setTracking(e.target.value)} />
                <input className="input" placeholder="باربری/پیک" value={carrier} onChange={(e) => setCarrier(e.target.value)} />
              </div>
            )}
            <div className="mt-2 space-y-1 text-xs text-slate-500">
              {o.statusHistory.map((h) => (
                <div key={h.id}>
                  {faDateTime(h.createdAt)} — {h.from ? `${ORDER_STATUS_FA[h.from]} ← ` : ""}<b>{ORDER_STATUS_FA[h.to]}</b>{h.note ? ` — ${h.note}` : ""}
                </div>
              ))}
            </div>
          </div>

          {/* اقساط */}
          {o.creditApplication && (
            <div className="card p-5">
              <h3 className="mb-3 font-black text-slate-800">درخواست اعتبار — {o.creditApplication.provider.name}</h3>
              <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
                <StatusBadge status={o.creditApplication.status} />
                <span className="text-slate-500">{faNum(o.creditApplication.months)} قسط × {formatToman(o.creditApplication.monthlyInstallment)}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button onClick={() => creditDecision("under_review")} className="btn-outline btn-sm">در حال بررسی</button>
                <button onClick={() => creditDecision("action_required")} className="btn-outline btn-sm">اقدام مشتری</button>
                <button onClick={() => creditDecision("approve")} className="btn-primary btn-sm">تأیید اعتبار و ایجاد اقساط</button>
                <button onClick={() => creditDecision("reject")} className="btn-danger btn-sm">رد درخواست</button>
              </div>
              <p className="mt-2 text-[11px] text-slate-400">
                در نسخه واقعی، این تصمیم از API/Webhook شریک اعتباری دریافت می‌شود؛ اینجا برای پایلوت دستی است.
              </p>
            </div>
          )}

          {/* نصب */}
          <div className="card p-5">
            <h3 className="mb-3 font-black text-slate-800">نصب و خدمات</h3>
            {o.installations.length === 0 ? (
              <div className="space-y-2">
                <input className="input" value={installTech} onChange={(e) => setInstallTech(e.target.value)} placeholder="نام تکنسین" />
                <button onClick={scheduleInstallation} className="btn-outline btn-sm">ثبت برنامه نصب</button>
              </div>
            ) : (
              o.installations.map((inst) => (
                <div key={inst.id} className="space-y-2 text-sm">
                  <div>تکنسین: <b>{inst.technicianName}</b> — {faDateTime(inst.scheduledAt)} — <StatusBadge status={inst.status === "DONE" ? "COMPLETE" : "PENDING"} label={inst.status === "DONE" ? "انجام شد" : "در انتظار"} /></div>
                  {inst.serialNumber && <div>سریال: <b dir="ltr">{inst.serialNumber}</b></div>}
                  {inst.status !== "DONE" && (
                    <>
                      <input className="input" dir="ltr" placeholder="شماره سریال نصب‌شده" value={serial} onChange={(e) => setSerial(e.target.value)} />
                      <div className="text-xs text-slate-500">چک‌لیست: {checklist.join(" / ")}</div>
                      <button onClick={() => saveInstallation(inst.id)} className="btn-primary btn-sm">ثبت نتیجه نصب با تأیید مشتری</button>
                    </>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        <aside className="space-y-4">
          <div className="card p-5 text-sm text-slate-600">
            <h3 className="mb-2 font-black text-slate-800">مشتری و نشانی</h3>
            <div>{o.user?.name ?? "—"} — <span dir="ltr">{o.user?.phone}</span></div>
            <div className="mt-2 text-xs leading-6">{address.city} — {address.line}</div>
            <div className="mt-2 text-xs text-slate-400">گیرنده: {address.receiverName} (<span dir="ltr">{address.receiverPhone}</span>)</div>
          </div>

          <div className="card p-5 text-sm">
            <h3 className="mb-2 font-black text-slate-800">پرداخت‌ها</h3>
            {o.payments.map((p) => (
              <div key={p.id} className="mb-2 rounded-xl bg-slate-50 p-3">
                <div className="flex items-center justify-between">
                  <b>{p.provider}</b>
                  <StatusBadge status={p.status} />
                </div>
                <div className="mt-1 text-xs text-slate-400">{formatToman(p.amount)}{p.refId ? ` — ref: ${p.refId}` : ""}</div>
                {p.status === "VERIFIED" && (
                  <button onClick={() => refund(p.id)} className="btn-danger btn-sm mt-2">برگشت وجه کامل</button>
                )}
              </div>
            ))}
            {o.payments.length === 0 && <div className="text-xs text-slate-400">پرداختی ثبت نشده است</div>}
          </div>

          {o.returns.length > 0 && (
            <div className="card p-5 text-sm">
              <h3 className="mb-2 font-black text-slate-800">مرجوعی‌ها</h3>
              {o.returns.map((r) => (
                <div key={r.id} className="flex items-center justify-between"><b>{r.code}</b><StatusBadge status={r.status} /></div>
              ))}
              <a href="/admin/returns" className="mt-2 block text-xs font-bold text-emerald-700">مدیریت مرجوعی‌ها ←</a>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

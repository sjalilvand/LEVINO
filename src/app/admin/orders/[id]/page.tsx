"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { api, formatToman, faNum, faDateTime, faDate, ORDER_STATUS_FA, StatusBadge, CREDIT_STATUS_FA } from "@/components/ui";
import {
  orderNextAction, orderStepIndex, ORDER_FLOW_STEPS,
  ACTION_LEVEL_STYLE, ACTION_LEVEL_DOT, ACTION_LEVEL_FA,
} from "@/lib/order-flow";

type ScheduleRow = { id: string; monthNo: number; amount: number; dueDate: string; status: string };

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
    creditApplication: {
      id: string; status: string; statusNote: string | null;
      provider: { name: string }; months: number; monthlyInstallment: number;
      financedAmount: number; totalPayable: number;
      schedule: ScheduleRow[];
    } | null;
    user: { id: string; phone: string; name: string | null } | null;
  };
};

const SCHEDULE_STATUS_FA: Record<string, string> = {
  PENDING: "در انتظار پرداخت",
  PAID: "پرداخت‌شده",
  LATE: "معوق",
  ADJUSTED: "اصلاح‌شده",
  CANCELLED: "لغوشده",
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
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await api<OrderDetail>(`/api/v1/orders/${id}`));
    } catch (e) { setError((e as Error).message); }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  // به‌روزرسانی خودکار در وضعیت‌های انتظاری: پرداخت، اعتبار و ارسال
  const status = data?.order.status;
  useEffect(() => {
    if (!status || !["AWAITING_PAYMENT", "AWAITING_CREDIT", "SHIPPED"].includes(status)) return;
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [status, load]);

  async function transition(to: string) {
    setMsg(null);
    try {
      await api(`/api/v1/admin/orders/${id}/status`, {
        body: { to, note: note || undefined, trackingCode: to === "SHIPPED" ? tracking : undefined, carrierName: to === "SHIPPED" ? carrier : undefined },
      });
      setMsg({ type: "ok", text: `وضعیت به «${ORDER_STATUS_FA[to]}» تغییر کرد${to === "SHIPPED" && !tracking ? " — توجه: کد رهگیری ثبت نشد" : ""}` });
      setNote("");
      await load();
    } catch (e) { setMsg({ type: "err", text: (e as Error).message }); }
  }

  async function refund(paymentId: string) {
    setMsg(null);
    try {
      await api(`/api/v1/admin/payments/${paymentId}/refund`, { body: { reason: note || "برگشت وجه از پنل" } });
      setMsg({ type: "ok", text: "برگشت وجه ثبت شد" });
      await load();
    } catch (e) { setMsg({ type: "err", text: (e as Error).message }); }
  }

  async function creditDecision(decision: string) {
    if (!data?.order.creditApplication) return;
    setMsg(null);
    try {
      await api(`/api/v1/admin/credit/applications/${data.order.creditApplication.id}/decision`, { body: { decision, note } });
      setMsg({ type: "ok", text: decision === "approve" ? "اعتبار تأیید و جدول اقساط ایجاد شد" : "تصمیم اعتباری ثبت شد" });
      setNote("");
      await load();
    } catch (e) { setMsg({ type: "err", text: (e as Error).message }); }
  }

  async function saveInstallation(instId: string) {
    setMsg(null);
    try {
      await api("/api/v1/admin/installations", {
        method: "PATCH",
        body: { id: instId, serialNumber: serial || undefined, checklist, customerSigned: true, status: "DONE" },
      });
      setMsg({ type: "ok", text: "نتیجهٔ نصب با تأیید مشتری ثبت شد" });
      await load();
    } catch (e) { setMsg({ type: "err", text: (e as Error).message }); }
  }

  async function scheduleInstallation() {
    setMsg(null);
    try {
      await api("/api/v1/admin/installations", {
        body: { orderId: id, technicianName: installTech },
      });
      setMsg({ type: "ok", text: "برنامهٔ نصب ثبت شد — هماهنگی زمان را با مشتری انجام دهید" });
      await load();
    } catch (e) { setMsg({ type: "err", text: (e as Error).message }); }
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

  const action = orderNextAction({
    status: o.status,
    method: o.method,
    paymentStatus: o.payments[0]?.status,
    creditStatus: o.creditApplication?.status,
    creditScheduleCount: o.creditApplication?.schedule.length ?? 0,
  });

  const stepIdx = orderStepIndex(o.status);
  const terminal = stepIdx === -1;
  const credit = o.creditApplication;
  const creditClosed = !!credit && (["REJECTED", "APPROVED", "CANCELLED", "EXPIRED"].includes(credit.status) || credit.schedule.length > 0);

  // گذار پیشنهادی بر اساس وضعیت فعلی و پنل اقدام — دکمهٔ همان کار توصیه‌شده پررنگ می‌شود
  const recommendedTo =
    o.status === "AWAITING_PAYMENT" && o.payments[0]?.status === "VERIFIED" ? "CONFIRMED"
    : o.status === "AWAITING_CREDIT" && (credit?.status === "APPROVED" || (credit?.status === "PURCHASE_CONFIRMED" && credit.schedule.length > 0)) ? "CONFIRMED"
    : o.status === "CONFIRMED" ? "PREPARING"
    : o.status === "PREPARING" ? "READY_TO_SHIP"
    : o.status === "READY_TO_SHIP" ? "SHIPPED"
    : o.status === "SHIPPED" ? "DELIVERED"
    : o.status === "DELIVERED" ? "COMPLETED"
    : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-black text-slate-800">سفارش {o.code}</h1>
        <div className="flex items-center gap-2">
          <StatusBadge status={o.status} label={ORDER_STATUS_FA[o.status]} />
          <span className="text-sm text-slate-400">{faDateTime(o.createdAt)}</span>
        </div>
      </div>

      {/* پنل اقدام — مدیر باید همیشه بداند الان چه کاری لازم است */}
      <div className={`flex flex-wrap items-start gap-3 rounded-2xl border p-4 ${ACTION_LEVEL_STYLE[action.level]}`}>
        <span className={`mt-1.5 h-3 w-3 shrink-0 rounded-full ${ACTION_LEVEL_DOT[action.level]}`} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <b className="text-sm">{action.title}</b>
            <span className="badge bg-white/70 text-[10px]">{ACTION_LEVEL_FA[action.level]}</span>
            {["AWAITING_PAYMENT", "AWAITING_CREDIT", "SHIPPED"].includes(o.status) && (
              <span className="text-[10px] opacity-70">این صفحه هر ۳۰ ثانیه خودکار به‌روز می‌شود</span>
            )}
          </div>
          <p className="mt-1 text-xs leading-6 opacity-90">{action.desc}</p>
        </div>
      </div>

      {msg && (
        <div className={`rounded-xl px-4 py-2 text-sm ${msg.type === "ok" ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-800"}`}>
          {msg.text}
        </div>
      )}

      {/* استپر گردش کار */}
      {!terminal ? (
        <div className="card p-5">
          <h3 className="mb-4 font-black text-slate-800">گردش کار سفارش — گام {faNum(stepIdx + 1)} از {faNum(ORDER_FLOW_STEPS.length)}</h3>
          <div className="flex flex-wrap items-center gap-1.5">
            {ORDER_FLOW_STEPS.map((s, i) => {
              const done = i < stepIdx;
              const active = i === stepIdx;
              return (
                <div key={s.key} className="flex items-center gap-1.5">
                  <div
                    className={`rounded-2xl px-3 py-2 text-center transition ${
                      active
                        ? "bg-gradient-to-l from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-600/25"
                        : done
                          ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border border-slate-200 bg-slate-50 text-slate-400"
                    }`}
                    title={s.hint}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-black">
                      <span className={`grid h-5 w-5 place-items-center rounded-full text-[10px] ${active ? "bg-white/25 text-white" : done ? "bg-emerald-500 text-white" : "bg-slate-200 text-slate-500"}`}>
                        {done ? "✓" : faNum(i + 1)}
                      </span>
                      {s.label}
                    </div>
                    <div className={`mt-1 text-[10px] leading-4 ${active ? "text-white/85" : "text-slate-400"}`}>{s.hint}</div>
                  </div>
                  {i < ORDER_FLOW_STEPS.length - 1 && <span className={done ? "text-emerald-400" : "text-slate-300"}>←</span>}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="card flex items-center gap-3 p-5 text-sm text-slate-600">
          <span className="rounded-xl bg-slate-100 px-3 py-1.5 font-black text-slate-700">{ORDER_STATUS_FA[o.status]}</span>
          این سفارش خارج از مسیر عادی است و اقدام بعدی در پنل بالا ذکر شده است.
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
        <div className="space-y-5">
          <div className="card p-5">
            <h3 className="mb-3 font-black text-slate-800">اقلام ({faNum(o.items.length)})</h3>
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
            <div className="mb-2 text-xs leading-6 text-slate-500">
              فقط گذارهای مجاز نمایش داده می‌شوند؛ دکمه‌ای که در «پنل اقدام» بالا توصیه شده، پررنگ است.
            </div>
            <div className="mb-3 flex flex-wrap gap-2">
              {(nextStates[o.status] ?? []).map((to) => (
                <button key={to} onClick={() => transition(to)} className={`${recommendedTo === to ? "btn-primary" : "btn-outline"} btn-sm`}>
                  ← {ORDER_STATUS_FA[to] ?? to}
                </button>
              ))}
              {(nextStates[o.status] ?? []).length === 0 && <span className="text-sm text-slate-400">وضعیت پایانی</span>}
            </div>
            <input className="input mb-2" placeholder="یادداشت (اختیاری — در تاریخچه ثبت می‌شود)" value={note} onChange={(e) => setNote(e.target.value)} />
            {o.status === "READY_TO_SHIP" && (
              <div className="mb-2 grid grid-cols-2 gap-2">
                <input className="input" dir="ltr" placeholder="کد رهگیری *" value={tracking} onChange={(e) => setTracking(e.target.value)} />
                <input className="input" placeholder="باربری/پیک" value={carrier} onChange={(e) => setCarrier(e.target.value)} />
              </div>
            )}
            {o.status === "READY_TO_SHIP" && !tracking && (
              <div className="mb-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
                برای ثبت «ارسال‌شده» واردکردن کد رهگیری توصیه می‌شود تا مشتری بتواند مرسوله را پیگیری کند.
              </div>
            )}
            <div className="mt-3">
              <div className="mb-1.5 text-xs font-black text-slate-500">تاریخچه وضعیت‌ها</div>
              <div className="space-y-1 border-r-2 border-slate-100 pr-3 text-xs text-slate-500">
                {o.statusHistory.map((h) => (
                  <div key={h.id} className="relative">
                    <span className="absolute -right-[17px] top-2 h-2.5 w-2.5 rounded-full bg-indigo-400" />
                    {faDateTime(h.createdAt)} — {h.from ? `${ORDER_STATUS_FA[h.from]} ← ` : ""}<b>{ORDER_STATUS_FA[h.to]}</b>{h.note ? ` — ${h.note}` : ""}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* اقساط */}
          {credit && (
            <div className="card p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-black text-slate-800">درخواست اعتبار — {credit.provider.name}</h3>
                <StatusBadge status={credit.status} label={CREDIT_STATUS_FA[credit.status] ?? credit.status} />
              </div>
              <div className="mb-3 grid gap-2 text-sm sm:grid-cols-3">
                <div className="rounded-xl bg-slate-50 p-3"><div className="text-[11px] text-slate-400">مبلغ مالی‌شده</div><b>{formatToman(credit.financedAmount)}</b></div>
                <div className="rounded-xl bg-slate-50 p-3"><div className="text-[11px] text-slate-400">قسط ماهانه</div><b>{formatToman(credit.monthlyInstallment)}</b></div>
                <div className="rounded-xl bg-slate-50 p-3"><div className="text-[11px] text-slate-400">تعداد اقساط</div><b>{faNum(credit.months)}</b></div>
              </div>
              {credit.statusNote && (
                <div className="mb-3 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">یادداشت وضعیت: {credit.statusNote}</div>
              )}

              {credit.schedule.length > 0 && (
                <div className="mb-3">
                  <div className="mb-1.5 text-xs font-black text-slate-500">جدول اقساط ایجادشده ({faNum(credit.schedule.length)} قسط)</div>
                  <div className="overflow-hidden rounded-2xl border border-slate-100">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-50"><tr><th className="th">قسط</th><th className="th">سررسید</th><th className="th">مبلغ</th><th className="th">وضعیت</th></tr></thead>
                      <tbody>
                        {credit.schedule.slice(0, 6).map((r) => (
                          <tr key={r.id} className="border-t border-slate-50">
                            <td className="td">{faNum(r.monthNo)}</td>
                            <td className="td">{faDate(r.dueDate)}</td>
                            <td className="td font-bold">{formatToman(r.amount)}</td>
                            <td className="td">{SCHEDULE_STATUS_FA[r.status] ?? r.status}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {credit.schedule.length > 6 && <div className="px-4 py-2 text-[11px] text-slate-400">و {faNum(credit.schedule.length - 6)} قسط دیگر…</div>}
                  </div>
                </div>
              )}

              {!creditClosed ? (
                <div className="space-y-2">
                  <div className="text-xs leading-6 text-slate-500">
                    {credit.status === "PURCHASE_CONFIRMED"
                      ? "خرید نزد شریک تأیید شده است؛ برای ایجاد جدول اقساط، دکمهٔ «تأیید اعتبار و ایجاد اقساط» را بزنید."
                      : "تصمیم‌ها دستی است؛ در نسخهٔ LIVE تصمیم از API/Webhook شریک اعتباری دریافت می‌شود."}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button onClick={() => creditDecision("under_review")} className="btn-outline btn-sm">در حال بررسی</button>
                    <button onClick={() => creditDecision("action_required")} className="btn-outline btn-sm">اقدام مشتری</button>
                    <button onClick={() => creditDecision("approve")} className={`btn-sm ${credit.status === "PURCHASE_CONFIRMED" ? "btn-primary" : "btn-outline"}`}>
                      تأیید اعتبار و ایجاد اقساط
                    </button>
                    <button onClick={() => creditDecision("reject")} className="btn-danger btn-sm">رد درخواست</button>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-500">
                  {credit.schedule.length > 0
                    ? "اقساط ایجاد شده است؛ ادامهٔ کار = تأیید تجاری سفارش (کارت «تغییر وضعیت سفارش»)."
                    : credit.status === "APPROVED"
                      ? "اعتبار تأیید شده است؛ ادامهٔ کار = تأیید تجاری سفارش."
                      : credit.status === "REJECTED"
                        ? "درخواست رد شده است؛ با مشتری هماهنگ و در صورت نیاز سفارش را لغو کنید."
                        : "این درخواست اعتباری بسته شده است."}
                </div>
              )}
            </div>
          )}

          {/* نصب */}
          <div className="card p-5">
            <h3 className="mb-3 font-black text-slate-800">نصب و خدمات</h3>
            {o.installations.length === 0 ? (
              <div className="space-y-2">
                {["SHIPPED", "DELIVERED", "COMPLETED"].includes(o.status) && (
                  <div className="rounded-xl bg-sky-50 px-3 py-2 text-xs leading-6 text-sky-800">
                    اگر کالای این سفارش نیازمند نصب تخصصی است، برنامهٔ نصب را ثبت کنید؛ پس از انجام، نتیجهٔ نصب و شمارهٔ سریال را ثبت و سفارش را تکمیل کنید.
                  </div>
                )}
                <input className="input" value={installTech} onChange={(e) => setInstallTech(e.target.value)} placeholder="نام تکنسین" />
                <button onClick={scheduleInstallation} className="btn-outline btn-sm">ثبت برنامه نصب</button>
              </div>
            ) : (
              o.installations.map((inst) => (
                <div key={inst.id} className="space-y-2 text-sm">
                  <div>تکنسین: <b>{inst.technicianName}</b> — {faDateTime(inst.scheduledAt)} — <StatusBadge status={inst.status === "DONE" ? "COMPLETE" : "PENDING"} label={inst.status === "DONE" ? "انجام شد" : "در انتظار"} /></div>
                  {inst.serialNumber && <div>سریال: <b dir="ltr">{inst.serialNumber}</b></div>}
                  {inst.status !== "DONE" ? (
                    <>
                      <input className="input" dir="ltr" placeholder="شماره سریال نصب‌شده" value={serial} onChange={(e) => setSerial(e.target.value)} />
                      <div className="text-xs text-slate-500">چک‌لیست: {checklist.join(" / ")}</div>
                      <button onClick={() => saveInstallation(inst.id)} className="btn-primary btn-sm">ثبت نتیجه نصب با تأیید مشتری</button>
                    </>
                  ) : (
                    <div className="rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                      نصب انجام و با تأیید مشتری ثبت شد؛ در صورت نیاز سفارش را تکمیل کنید.
                    </div>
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
                {p.status === "SETTLEMENT_PENDING" && (
                  <div className="mt-2 rounded-lg bg-violet-50 px-2.5 py-1.5 text-[11px] leading-5 text-violet-800">
                    تسویهٔ نهایی با درگاه در جریان است — پس از تسویه، در گزارش «تسویه‌ها» دیده می‌شود؛ نیازی به اقدام نیست.
                  </div>
                )}
                {p.status === "VERIFIED" && (
                  <>
                    <div className="mt-2 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-[11px] leading-5 text-emerald-800">
                      پرداخت تأیید شده است؛ اگر سفارش هنوز «در انتظار پرداخت» است، دکمهٔ «تأیید تجاری» را بزنید.
                    </div>
                    <button onClick={() => refund(p.id)} className="btn-danger btn-sm mt-2">برگشت وجه کامل</button>
                  </>
                )}
              </div>
            ))}
            {o.payments.length === 0 && <div className="text-xs text-slate-400">پرداختی ثبت نشده است</div>}
          </div>

          {o.shipments.length > 0 && (
            <div className="card p-5 text-sm">
              <h3 className="mb-2 font-black text-slate-800">مرسوله</h3>
              {o.shipments.map((s) => (
                <div key={s.id} className="rounded-xl bg-slate-50 p-3 text-xs leading-6">
                  <div>باربری: <b>{s.carrierName ?? "—"}</b> — وضعیت: <b>{s.status}</b></div>
                  <div>کد رهگیری: <b dir="ltr">{s.trackingCode ?? "—"}</b></div>
                </div>
              ))}
            </div>
          )}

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

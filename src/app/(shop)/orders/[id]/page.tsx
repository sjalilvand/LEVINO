"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { api, formatToman, faNum, faDateTime, ORDER_STATUS_FA, StatusBadge } from "@/components/ui";

type OrderDetail = {
  order: {
    id: string; code: string; status: string; method: string;
    subtotal: number; discount: number; shipping: number; total: number; walletUsed: number;
    customerConfirmedAt: string | null;
    couponCode: string | null; city: string; shippingMethod: string; createdAt: string; note: string | null;
    addressSnapshot: string;
    items: { id: string; sku: string; nameFa: string; unitPrice: number; qty: number; lineTotal: number; warrantyMonths: number | null }[];
    statusHistory: { id: string; from: string | null; to: string; note: string | null; createdAt: string }[];
    payments: { id: string; provider: string; method: string; amount: number; status: string; refId: string | null; verifiedAt: string | null }[];
    shipments: { id: string; carrierName: string | null; trackingCode: string | null; status: string; events: { id: string; status: string; note: string | null; occurredAt: string }[] }[];
    installations: { id: string; technicianName: string; scheduledAt: string; doneAt: string | null; serialNumber: string | null; status: string; customerSigned: boolean }[];
    returns: { id: string; code: string; status: string; reason: string }[];
    creditApplication: {
      id: string; status: string; statusNote: string | null; provider: { name: string };
      months: number; downPaymentPercent: number; financedAmount: number; monthlyInstallment: number; totalPayable: number;
      schedule: { id: string; monthNo: number; amount: number; dueDate: string; status: string }[];
    } | null;
  };
};

const TIMELINE = ["DRAFT", "AWAITING_PAYMENT", "AWAITING_CREDIT", "CONFIRMED", "PREPARING", "READY_TO_SHIP", "SHIPPED", "DELIVERED", "COMPLETED"];

export default function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [data, setData] = useState<OrderDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [returnMsg, setReturnMsg] = useState<string | null>(null);
  const [confirmMsg, setConfirmMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      setData(await api<OrderDetail>(`/api/v1/orders/${id}`));
    } catch (e) {
      setError((e as Error).message);
    }
  }
  useEffect(() => { load(); }, [id]);

  async function requestReturn() {
    if (!data) return;
    try {
      const d = await api<{ returnRequest: { code: string } }>("/api/v1/returns", {
        body: {
          orderId: data.order.id,
          reason: "درخواست مرجوعی از سمت مشتری (دمو)",
          items: data.order.items.map((i) => ({ orderItemId: i.id, qty: i.qty })),
        },
      });
      setReturnMsg(`درخواست مرجوعی ${d.returnRequest.code} ثبت شد و در بررسی است.`);
      await load();
    } catch (e) {
      setReturnMsg((e as Error).message);
    }
  }

  async function confirmDelivery() {
    if (!data) return;
    setBusy(true);
    setConfirmMsg(null);
    try {
      await api(`/api/v1/orders/${data.order.id}/confirm-delivery`, { method: "POST" });
      setConfirmMsg("تحویل تأیید شد و سفارش تکمیل شد — از خرید شما متشکریم!");
      await load();
    } catch (e) {
      setConfirmMsg((e as Error).message);
    }
    setBusy(false);
  }

  if (error) return <div className="card p-8 text-center text-rose-600">{error}</div>;
  if (!data) return <div className="card p-8 text-center text-slate-400">در حال بارگذاری…</div>;

  const o = data.order;
  const address = JSON.parse(o.addressSnapshot || "{}") as { title?: string; city?: string; line?: string; receiverName?: string; receiverPhone?: string };
  const timeline = TIMELINE.filter((s) => (o.method === "CASH" ? s !== "AWAITING_CREDIT" : s !== "AWAITING_PAYMENT"));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-lg font-black text-slate-800">سفارش {o.code}</h1>
        <div className="flex items-center gap-2">
          <span className={`badge ${o.method === "CASH" ? "bg-sky-50 text-sky-700" : "bg-violet-50 text-violet-700"}`}>
            {o.method === "CASH" ? "پرداخت نقدی" : "خرید اقساطی"}
          </span>
          <StatusBadge status={o.status} label={ORDER_STATUS_FA[o.status]} />
        </div>
      </div>

      {/* نوار وضعیت */}
      <div className="card p-5">
        <div className="flex items-center overflow-x-auto">
          {timeline.map((s, i, arr) => {
            const currentIdx = arr.indexOf(o.status);
            const done = currentIdx >= i && currentIdx !== -1;
            return (
              <div key={s} className="flex items-center">
                <div className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-bold ${done ? "bg-emerald-600 text-white" : "bg-slate-200 text-slate-500"}`}>
                  {faNum(i + 1)}
                </div>
                {i < arr.length - 1 && <div className={`h-1 w-8 ${done && arr.indexOf(o.status) > i ? "bg-emerald-600" : "bg-slate-200"}`} />}
              </div>
            );
          })}
        </div>
        <div className="mt-2 flex justify-between text-[11px] text-slate-500">
          {["ثبت", "پرداخت", "تأیید", "آماده‌سازی", "ارسال", "تحویل", "تکمیل"].map((s) => <span key={s}>{s}</span>)}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          <div className="card p-5">
            <h3 className="mb-3 font-black text-slate-800">اقلام سفارش</h3>
            <div className="space-y-2">
              {o.items.map((i) => (
                <div key={i.id} className="flex items-center justify-between rounded-xl bg-slate-50 p-3 text-sm">
                  <div>
                    <b className="text-slate-800">{i.nameFa}</b>
                    <div className="text-xs text-slate-400">{i.sku} — تعداد {faNum(i.qty)}{i.warrantyMonths ? ` — ضمانت ${faNum(i.warrantyMonths)} ماه` : ""}</div>
                  </div>
                  <b>{formatToman(i.lineTotal)}</b>
                </div>
              ))}
            </div>
          </div>

          {/* اقساط */}
          {o.creditApplication && (
            <div className="card p-5">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-black text-slate-800">اقساط — {o.creditApplication.provider.name}</h3>
                <StatusBadge status={o.creditApplication.status} />
              </div>
              <div className="grid gap-2 text-sm text-slate-600 sm:grid-cols-3">
                <div>پیش‌پرداخت: <b>{formatToman(o.total - o.creditApplication.financedAmount)}</b></div>
                <div>مبلغ هر قسط: <b>{formatToman(o.creditApplication.monthlyInstallment)}</b></div>
                <div>جمع پرداخت: <b>{formatToman(o.creditApplication.totalPayable)}</b></div>
              </div>
              {o.creditApplication.schedule.length > 0 && (
                <table className="mt-4 w-full overflow-hidden rounded-xl border border-slate-100">
                  <thead className="bg-slate-50">
                    <tr><th className="th">قسط</th><th className="th">مبلغ</th><th className="th">سررسید</th><th className="th">وضعیت</th></tr>
                  </thead>
                  <tbody>
                    {o.creditApplication.schedule.map((s) => (
                      <tr key={s.id} className="border-t border-slate-100">
                        <td className="td">{faNum(s.monthNo)}</td>
                        <td className="td">{formatToman(s.amount)}</td>
                        <td className="td">{faDateTime(s.dueDate)}</td>
                        <td className="td"><StatusBadge status={s.status} label={s.status === "PENDING" ? "پرداخت‌نشده" : s.status === "ADJUSTED" ? "اصلاح‌شده" : s.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {/* ارسال و نصب */}
          {o.shipments.length > 0 && (
            <div className="card p-5">
              <h3 className="mb-3 font-black text-slate-800">ارسال</h3>
              {o.shipments.map((s) => (
                <div key={s.id} className="text-sm text-slate-600">
                  <div>باربری: {s.carrierName} — کد رهگیری: <b dir="ltr">{s.trackingCode}</b></div>
                  <div className="mt-2 space-y-1">
                    {s.events.map((ev) => (
                      <div key={ev.id} className="text-xs text-slate-500">
                        {faDateTime(ev.occurredAt)} — {ev.status}{ev.note ? ` (${ev.note})` : ""}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
          {o.installations.length > 0 && (
            <div className="card p-5">
              <h3 className="mb-3 font-black text-slate-800">نصب و خدمات</h3>
              {o.installations.map((inst) => (
                <div key={inst.id} className="text-sm text-slate-600">
                  تکنسین: <b>{inst.technicianName}</b> — زمان مراجعه: {faDateTime(inst.scheduledAt)}
                  {inst.serialNumber && <> — سریال: <b dir="ltr">{inst.serialNumber}</b></>}
                  {inst.customerSigned && " — تأیید مشتری ✓"}
                </div>
              ))}
            </div>
          )}

          {/* تاریخچه وضعیت */}
          <div className="card p-5">
            <h3 className="mb-3 font-black text-slate-800">تاریخچه سفارش</h3>
            <div className="space-y-2">
              {o.statusHistory.map((h) => (
                <div key={h.id} className="flex items-center justify-between text-sm">
                  <span className="text-slate-600">
                    {h.from ? `${ORDER_STATUS_FA[h.from] ?? h.from} ← ` : ""}
                    <b>{ORDER_STATUS_FA[h.to] ?? h.to}</b>
                    {h.note && <span className="text-xs text-slate-400"> — {h.note}</span>}
                  </span>
                  <span className="text-xs text-slate-400">{faDateTime(h.createdAt)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <aside className="space-y-4">
          <div className="card space-y-2 p-5 text-sm">
            <div className="flex justify-between text-slate-600"><span>جمع کالاها</span><span>{formatToman(o.subtotal)}</span></div>
            {o.discount > 0 && <div className="flex justify-between text-emerald-700"><span>تخفیف {o.couponCode}</span><span>−{formatToman(o.discount)}</span></div>}
            {o.walletUsed > 0 && <div className="flex justify-between text-emerald-700"><span>پرداخت از کیف پول</span><span>−{formatToman(o.walletUsed)}</span></div>}
            <div className="flex justify-between text-slate-600">
              <span>ارسال ({o.shippingMethod === "CARGO" ? "باربری" : o.shippingMethod === "PICKUP" ? "حضوری" : "پیک"})</span>
              <span>{o.shipping === 0 ? "رایگان" : formatToman(o.shipping)}</span>
            </div>
            <hr />
            <div className="flex justify-between text-base font-black text-slate-900"><span>مبلغ کل</span><span>{formatToman(o.total)}</span></div>
          </div>

          <div className="card space-y-2 p-5 text-sm text-slate-600">
            <h3 className="font-black text-slate-800">نشانی تحویل</h3>
            <div>{address.receiverName} — <span dir="ltr">{address.receiverPhone}</span></div>
            <div className="text-xs leading-6 text-slate-500">{address.city}، {address.line}</div>
          </div>

          {o.payments.length > 0 && (
            <div className="card p-5 text-sm">
              <h3 className="mb-2 font-black text-slate-800">پرداخت‌ها</h3>
              {o.payments.map((p) => (
                <div key={p.id} className="mb-2 rounded-xl bg-slate-50 p-3">
                  <div className="flex items-center justify-between">
                    <span>{p.provider}</span>
                    <StatusBadge status={p.status} />
                  </div>
                  <div className="mt-1 text-xs text-slate-400">
                    {formatToman(p.amount)}{p.refId ? ` — شناسه: ${p.refId}` : ""}{p.verifiedAt ? ` — ${faDateTime(p.verifiedAt)}` : ""}
                  </div>
                  {p.status === "CREATED" || p.status === "REDIRECTED" ? (
                    <button
                      onClick={async () => {
                        const d = await api<{ gatewayUrl: string }>("/api/v1/payments/intents", { body: { orderId: o.id } });
                        router.push(d.gatewayUrl);
                      }}
                      className="btn-primary btn-sm mt-2"
                    >
                      ادامه پرداخت
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
          )}

          {o.returns.length > 0 ? (
            <div className="card p-5 text-sm">
              <h3 className="mb-2 font-black text-slate-800">مرجوعی‌ها</h3>
              {o.returns.map((r) => (
                <div key={r.id} className="mb-2 rounded-xl bg-slate-50 p-3">
                  <div className="flex items-center justify-between"><b>{r.code}</b><StatusBadge status={r.status} /></div>
                  <div className="text-xs text-slate-400">{r.reason}</div>
                </div>
              ))}
            </div>
          ) : ["DELIVERED", "COMPLETED"].includes(o.status) ? (
            <button onClick={requestReturn} className="btn-outline w-full">درخواست مرجوعی</button>
          ) : null}

          {returnMsg && <div className="rounded-xl bg-emerald-50 px-4 py-2 text-sm text-emerald-800">{returnMsg}</div>}

          {/* تأیید تحویل مشتری — امانت‌داری وجه (باسلام) */}
          {o.status === "DELIVERED" && (
            <div className="card space-y-3 border-2 border-emerald-200 bg-emerald-50/40 p-5">
              <div className="font-black text-emerald-900">کالا را دریافت کردید؟</div>
              <p className="text-xs leading-6 text-emerald-800">
                با تأیید شما، سفارش تکمیل و تسویه نهایی ثبت می‌شود (در حالت شبیه‌سازی فقط وضعیت ثبت می‌شود). اگر مشکل دارد، پیش از تأیید درخواست مرجوعی بدهید.
              </p>
              <button onClick={confirmDelivery} disabled={busy} className="btn-primary w-full bg-gradient-to-l from-emerald-600 to-emerald-500">
                کالا را دریافت کردم و راضی هستم ✓
              </button>
              <button onClick={requestReturn} className="btn-outline w-full text-rose-600">مشکل دارد — درخواست مرجوعی</button>
            </div>
          )}
          {o.customerConfirmedAt && (
            <div className="rounded-2xl bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-800">
              تأیید مشتری: {faDateTime(o.customerConfirmedAt)}
            </div>
          )}
          {confirmMsg && <div className="rounded-xl bg-indigo-50 px-4 py-2 text-sm text-indigo-800">{confirmMsg}</div>}
        </aside>
      </div>
    </div>
  );
}

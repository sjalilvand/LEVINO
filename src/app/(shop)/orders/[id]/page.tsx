"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { api, formatToman, faNum, faDate, faDateTime, ORDER_STATUS_FA, StatusBadge, Icon, PAYMENT_FA, CREDIT_STATUS_FA } from "@/components/ui";
import { ORDER_FLOW_STEPS, orderStepIndex, ACTION_LEVEL_STYLE, ACTION_LEVEL_DOT, ACTION_LEVEL_FA, type ActionLevel } from "@/lib/order-flow";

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

const SCHEDULE_STATUS_FA: Record<string, string> = {
  PENDING: "پرداخت‌نشده",
  PAID: "پرداخت‌شده",
  LATE: "معوق",
  ADJUSTED: "اصلاح‌شده (مرجوعی)",
  CANCELLED: "لغو‌شده",
};

const PROVIDER_FA: Record<string, string> = {
  zarinpal: "زرین‌پال",
  demo: "درگاه نمایشی",
  wallet: "کیف پول LEVINO",
};

// آیکون هر گام استپر (lucide-style، تک‌path)
const STEP_ICONS: Record<string, string> = {
  REGISTER: "M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z M3 6h18 M16 10a4 4 0 0 1-8 0",
  PAYMENT: "M2 5h20v14H2z M2 10h20",
  PREPARING: "M21 8v13H3V8 M1 3h22v5H1z M10 12h4",
  READY: "M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2 M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2",
  SHIPPED: "M1 3h15v13H1z M16 8h4l3 3v5h-7V8z M5.5 19a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z M18.5 19a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
  DELIVERED: "M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z M9 22V12h6v10",
  COMPLETE: "M8 21h8 M12 17v4 M7 4h10v4a5 5 0 0 1-10 0z",
};

// آیکون و رنگ هر رویداد تایم‌لاین تاریخچه
const EVENT_META: Record<string, { icon: string; dot: string }> = {
  DRAFT: { icon: STEP_ICONS.REGISTER, dot: "bg-slate-400" },
  AWAITING_PAYMENT: { icon: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M12 6v6l4 2", dot: "bg-amber-500" },
  AWAITING_CREDIT: { icon: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M12 6v6l4 2", dot: "bg-violet-500" },
  CONFIRMED: { icon: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M9 12l2 2 4-4", dot: "bg-sky-500" },
  PREPARING: { icon: STEP_ICONS.PREPARING, dot: "bg-sky-600" },
  READY_TO_SHIP: { icon: STEP_ICONS.READY, dot: "bg-indigo-500" },
  SHIPPED: { icon: STEP_ICONS.SHIPPED, dot: "bg-blue-500" },
  DELIVERED: { icon: STEP_ICONS.DELIVERED, dot: "bg-emerald-500" },
  COMPLETED: { icon: STEP_ICONS.COMPLETE, dot: "bg-emerald-600" },
  CANCELLED: { icon: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M15 9l-6 6 M9 9l6 6", dot: "bg-rose-500" },
  EXPIRED: { icon: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M15 9l-6 6 M9 9l6 6", dot: "bg-rose-500" },
  RETURNED: { icon: "M9 14 4 9l5-5 M4 9h10.5a5.5 5.5 0 0 1 0 11H11", dot: "bg-orange-500" },
};

const TERMINAL_STATUSES = ["CANCELLED", "EXPIRED", "RETURNED"];

type CustomerAction = { level: ActionLevel; title: string; desc: string; cta?: "PAY" | "CONFIRM" | null };

/** «اقدام بعدی» از نگاه مشتری — همان زبانی که مدیر در پنل خود می‌بیند */
function customerNextAction(o: {
  status: string;
  creditStatus?: string | null;
}): CustomerAction {
  const s = o.status;
  if (s === "CANCELLED") return { level: "muted", title: "سفارش لغو شده است", desc: "در صورت پرداخت، وجه طبق روال ۷۲ ساعت کاری به کیف پول یا کارت شما برگشت داده می‌شود." };
  if (s === "EXPIRED") return { level: "muted", title: "سفارش منقضی شده است", desc: "مهلت پرداخت به پایان رسیده است؛ می‌توانید دوباره ثبت سفارش کنید." };
  if (s === "RETURNED") return { level: "warning", title: "سفارش مرجوع شده است", desc: "فرایند برگشت کالا و وجه در کارت «مرجوعی‌ها» پایین صفحه پیگیری می‌شود." };
  switch (s) {
    case "AWAITING_PAYMENT":
      return { level: "warning", title: "در انتظار تکمیل پرداخت", desc: "برای شروع آماده‌سازی سفارش، پرداخت را از کارت «پرداخت‌ها» تکمیل کنید.", cta: "PAY" };
    case "AWAITING_CREDIT":
      switch (o.creditStatus) {
        case "SUBMITTED":
        case "UNDER_REVIEW":
          return { level: "warning", title: "درخواست اقساط در حال بررسی نزد شریک اعتباری است", desc: "پس از تأیید اعتبار، سفارش به‌طور خودکار وارد آماده‌سازی می‌شود؛ نیازی به اقدام نیست." };
        case "ACTION_REQUIRED":
          return { level: "danger", title: "شریک اعتباری مدارک بیشتری نیاز دارد", desc: "همکاران ما با شما تماس می‌گیرند؛ می‌توانید از چت پشتیبانی مدارک را تکمیل کنید." };
        case "REJECTED":
          return { level: "danger", title: "درخواست خرید اقساطی رد شده است", desc: "می‌توانید همین سفارش را به‌صورت نقدی ثبت کنید یا با پشتیبانی هماهنگ نمایید." };
        default:
          return { level: "info", title: "اعتبار تأیید شده است", desc: "سفارش به‌زودی وارد مرحلهٔ آماده‌سازی می‌شود." };
      }
    case "CONFIRMED":
      return { level: "info", title: "سفارش شما تأیید شد", desc: "پرداخت ثبت شد و سفارش در حال انتقال به انبار برای آماده‌سازی است." };
    case "PREPARING":
      return { level: "info", title: "کالای شما در حال آماده‌سازی و بسته‌بندی است", desc: "پس از کنترل کیفیت و بسته‌بندی، وضعیت به «آماده ارسال» تغییر می‌کند." };
    case "READY_TO_SHIP":
      return { level: "info", title: "سفارش آماده ارسال است", desc: "به‌محض تحویل مرسوله به پیک یا باربری، کد رهگیری در همین صفحه ثبت می‌شود." };
    case "SHIPPED":
      return { level: "warning", title: "کالا در مسیر تحویل است", desc: "کد رهگیری در کارت «ارسال» قابل کپی و پیگیری است؛ مأمور ارسال پیش از مراجعه تماس می‌گیرد." };
    case "DELIVERED":
      return { level: "warning", title: "کالا به شما تحویل داده شد", desc: "اگر کالا سالم و مطابق سفارش است، «دریافت کردم» را تأیید کنید تا سفارش تکمیل شود.", cta: "CONFIRM" };
    case "COMPLETED":
      return { level: "success", title: "سفارش با موفقیت تکمیل شد", desc: "از اعتماد شما متشکریم؛ در صورت نیاز، درخواست مرجوعی از کارت‌های پایین صفحه فعال است." };
    default:
      return { level: "muted", title: "وضعیت سفارش در حال به‌روزرسانی است", desc: "چند لحظه دیگر صفحه را دوباره باز کنید." };
  }
}

export default function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [data, setData] = useState<OrderDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [returnMsg, setReturnMsg] = useState<string | null>(null);
  const [confirmMsg, setConfirmMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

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

  async function copyText(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setToast("کد رهگیری کپی شد");
      setTimeout(() => setToast(null), 2500);
    } catch {
      setToast("کپی خودکار ممکن نبود؛ کد را دستی انتخاب کنید");
      setTimeout(() => setToast(null), 2500);
    }
  }

  if (error) return <div className="card p-8 text-center text-rose-600">{error}</div>;
  if (!data) return <div className="card p-8 text-center text-slate-400">در حال بارگذاری…</div>;

  const o = data.order;
  const address = JSON.parse(o.addressSnapshot || "{}") as { title?: string; city?: string; line?: string; receiverName?: string; receiverPhone?: string };

  const stepIdx = orderStepIndex(o.status);
  const terminal = TERMINAL_STATUSES.includes(o.status);
  const finished = o.status === "COMPLETED";

  // در وضعیت‌های پایانی، استپر روی آخرین نقطهٔ پیشرفت واقعی متوقف می‌ماند
  let lastActiveIdx = stepIdx;
  if (terminal) {
    lastActiveIdx = 0;
    for (const h of o.statusHistory) {
      if (!TERMINAL_STATUSES.includes(h.to)) {
        const i = orderStepIndex(h.to);
        if (i > lastActiveIdx) lastActiveIdx = i;
      }
    }
  }

  const timeOf = (status: string) => {
    const rows = o.statusHistory.filter((h) => h.to === status);
    return rows.length ? rows[rows.length - 1].createdAt : null;
  };

  // تاریخ تکمیل هر گام استپر (وقتی سفارش از آن گام عبور کرده باشد)
  const stepDates: (string | null)[] = [
    o.createdAt,
    timeOf("CONFIRMED") ?? (o.payments.find((p) => p.status === "VERIFIED")?.verifiedAt ?? null),
    timeOf("READY_TO_SHIP"),
    timeOf("SHIPPED"),
    timeOf("DELIVERED"),
    o.customerConfirmedAt ?? timeOf("COMPLETED"),
    timeOf("COMPLETED"),
  ];

  const isStepDone = (i: number) => finished || (i < lastActiveIdx && lastActiveIdx !== -1);
  const isStepActive = (i: number) => !finished && !terminal && stepIdx === i;
  const doneCount = ORDER_FLOW_STEPS.filter((_, i) => isStepDone(i)).length;
  const progress = Math.round((doneCount / ORDER_FLOW_STEPS.length) * 100);

  const action = customerNextAction({ status: o.status, creditStatus: o.creditApplication?.status });
  const history = [...o.statusHistory].reverse(); // جدیدترین رویداد بالای تایم‌لاین

  const credit = o.creditApplication;
  const paidCount = credit ? credit.schedule.filter((s) => s.status === "PAID").length : 0;
  const lateCount = credit ? credit.schedule.filter((s) => s.status === "LATE").length : 0;
  const nextInstallment = credit ? credit.schedule.find((s) => s.status === "PENDING" || s.status === "LATE") : null;
  const installmentProgress = credit && credit.schedule.length > 0 ? Math.round((paidCount / credit.schedule.length) * 100) : 0;

  return (
    <div className="space-y-5">
      {/* ─── هیرو سفارش ─── */}
      <div className="overflow-hidden rounded-3xl bg-gradient-to-l from-indigo-700 via-indigo-600 to-violet-600 p-6 text-white shadow-xl shadow-indigo-600/25">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-indigo-200">
              <Icon d={STEP_ICONS.REGISTER} className="h-4 w-4" />
              سفارش شما
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-3">
              <b className="text-2xl font-black tracking-wide">{o.code}</b>
              <span className={`rounded-full px-3 py-1 text-xs font-black ${terminal ? "bg-rose-400/25 text-rose-100" : finished ? "bg-emerald-400/25 text-emerald-100" : "bg-white/15 text-white"}`}>
                {ORDER_STATUS_FA[o.status] ?? o.status}
              </span>
              <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold">
                {o.method === "CASH" ? "پرداخت نقدی" : "خرید اقساطی"}
              </span>
            </div>
            <div className="mt-2 text-xs text-indigo-200">ثبت‌شده در {faDateTime(o.createdAt)}</div>
          </div>
          <div className="text-left">
            <div className="text-xs text-indigo-200">مبلغ کل سفارش</div>
            <div className="mt-1 text-2xl font-black">{formatToman(o.total)}</div>
            <div className="mt-1 text-[11px] text-indigo-200">{faNum(o.items.length)} قلم کالا</div>
          </div>
        </div>

        {/* نوار پیشرفت */}
        <div className="mt-5">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="text-indigo-100">
              {terminal ? "سفارش خارج از مسیر عادی است" : finished ? "سفارش کامل شده است" : `گام ${faNum(stepIdx + 1)} از ${faNum(ORDER_FLOW_STEPS.length)}`}
            </span>
            <span className="font-black">{faNum(progress)}٪</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-white/20">
            <div
              className={`h-full rounded-full transition-all duration-700 ${terminal ? "bg-gradient-to-l from-rose-400 to-orange-400" : "bg-gradient-to-l from-emerald-400 to-teal-300"}`}
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      </div>

      {/* ─── پنل اقدام بعدی مشتری ─── */}
      <div className={`flex flex-wrap items-start gap-3 rounded-2xl border p-4 ${ACTION_LEVEL_STYLE[action.level]}`}>
        <span className={`mt-1.5 h-3 w-3 shrink-0 rounded-full ${ACTION_LEVEL_DOT[action.level]}`} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <b className="text-sm">چه اتفاقی می‌افتد؟ {action.title}</b>
            <span className="badge bg-white/70 text-[10px]">{ACTION_LEVEL_FA[action.level]}</span>
          </div>
          <p className="mt-1 text-xs leading-6 opacity-90">{action.desc}</p>
        </div>
        {action.cta === "PAY" && (
          <button
            onClick={async () => {
              const d = await api<{ gatewayUrl: string }>("/api/v1/payments/intents", { body: { orderId: o.id } });
              router.push(d.gatewayUrl);
            }}
            className="btn-primary btn-sm"
          >
            ادامه پرداخت ←
          </button>
        )}
        {action.cta === "CONFIRM" && (
          <button onClick={confirmDelivery} disabled={busy} className="btn-primary btn-sm bg-gradient-to-l from-emerald-600 to-emerald-500">
            دریافت کردم ✓
          </button>
        )}
      </div>

      {toast && (
        <div className="fixed bottom-6 left-6 z-50 rounded-xl bg-slate-900 px-4 py-2.5 text-sm text-white shadow-lg">{toast}</div>
      )}

      {/* ─── استپر گرافیکی روند سفارش ─── */}
      <div className="card p-5">
        <h3 className="mb-1 font-black text-slate-800">روند سفارش</h3>
        <p className="mb-4 text-xs text-slate-400">
          {terminal
            ? "این سفارش به یکی از وضعیت‌های پایانی رسیده است؛ گام‌های انجام‌شده تا نقطهٔ توقف نشان داده می‌شود."
            : finished
              ? "همهٔ گام‌ها با موفقیت انجام شد."
              : "گام فعلی با رنگ بنفش و گام‌های انجام‌شده با تیک سبز مشخص شده‌اند."}
        </p>
        <div className="overflow-x-auto pb-1">
          <div className="flex min-w-[660px] items-start">
            {ORDER_FLOW_STEPS.map((s, i) => {
              const done = isStepDone(i);
              const active = isStepActive(i);
              const stoppedHere = terminal && i === lastActiveIdx;
              return (
                <div key={s.key} className={i < ORDER_FLOW_STEPS.length - 1 ? "flex flex-1 items-start" : "flex items-start"}>
                  <div className="flex w-20 shrink-0 flex-col items-center text-center" title={s.hint}>
                    <div
                      className={`grid h-11 w-11 place-items-center rounded-2xl transition-all ${
                        active
                          ? "bg-gradient-to-l from-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-600/30 ring-4 ring-indigo-100"
                          : done
                            ? "bg-emerald-500 text-white"
                            : stoppedHere
                              ? "bg-rose-100 text-rose-600 ring-4 ring-rose-100"
                              : "border border-slate-200 bg-slate-50 text-slate-300"
                      }`}
                    >
                      {done && !active ? <Icon d="M20 6 9 17l-5-5" className="h-5 w-5" /> : <Icon d={STEP_ICONS[s.key]} className="h-5 w-5" />}
                    </div>
                    <div className={`mt-2 text-[11px] font-black leading-4 ${active ? "text-indigo-700" : done ? "text-emerald-700" : stoppedHere ? "text-rose-600" : "text-slate-400"}`}>
                      {s.label}
                    </div>
                    <div className="mt-0.5 text-[10px] leading-4 text-slate-400">
                      {done ? faDate(stepDates[i] ?? null) : active ? "در جریان…" : stoppedHere ? "متوقف شد" : "—"}
                    </div>
                  </div>
                  {i < ORDER_FLOW_STEPS.length - 1 && (
                    <div className={`mt-5 h-1 flex-1 rounded-full ${done ? "bg-emerald-400" : "bg-slate-200"}`} />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          {/* ─── اقلام سفارش ─── */}
          <div className="card p-5">
            <h3 className="mb-3 font-black text-slate-800">اقلام سفارش ({faNum(o.items.length)} قلم)</h3>
            <div className="space-y-2">
              {o.items.map((i) => (
                <div key={i.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/60 p-3 text-sm">
                  <div>
                    <b className="text-slate-800">{i.nameFa}</b>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
                      <span className="rounded-md bg-white px-1.5 py-0.5 font-mono" dir="ltr">{i.sku}</span>
                      <span>تعداد {faNum(i.qty)}</span>
                      <span>— واحد {formatToman(i.unitPrice)}</span>
                      {i.warrantyMonths ? <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-emerald-700">ضمانت {faNum(i.warrantyMonths)} ماهه</span> : null}
                    </div>
                  </div>
                  <b className="text-slate-900">{formatToman(i.lineTotal)}</b>
                </div>
              ))}
            </div>
          </div>

          {/* ─── اقساط با نوار پیشرفت ─── */}
          {credit && (
            <div className="card p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-black text-slate-800">اقساط — {credit.provider.name}</h3>
                <StatusBadge status={credit.status} label={CREDIT_STATUS_FA[credit.status] ?? credit.status} />
              </div>
              <div className="mb-4 grid gap-2 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400"><Icon d="M2 5h20v14H2z M2 10h20" className="h-3.5 w-3.5" />پیش‌پرداخت</div>
                  <b className="mt-1 block text-slate-900">{formatToman(o.total - credit.financedAmount)}</b>
                </div>
                <div className="rounded-xl border border-violet-100 bg-violet-50/60 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-violet-400"><Icon d="M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M12 6v6l4 2" className="h-3.5 w-3.5" />مبلغ هر قسط</div>
                  <b className="mt-1 block text-violet-900">{formatToman(credit.monthlyInstallment)}</b>
                </div>
                <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400"><Icon d="M8 21h8 M12 17v4 M7 4h10v4a5 5 0 0 1-10 0z" className="h-3.5 w-3.5" />جمع پرداخت اقساطی</div>
                  <b className="mt-1 block text-slate-900">{formatToman(credit.totalPayable)}</b>
                </div>
              </div>

              {credit.schedule.length > 0 && (
                <>
                  {/* نوار پیشرفت اقساط */}
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-black text-slate-600">
                      {faNum(paidCount)} قسط از {faNum(credit.schedule.length)} پرداخت شده
                      {lateCount > 0 && <span className="mr-2 rounded-md bg-rose-50 px-1.5 py-0.5 text-rose-700">{faNum(lateCount)} قسط معوق</span>}
                    </span>
                    <span className="text-slate-400">{faNum(installmentProgress)}٪</span>
                  </div>
                  <div className="mb-4 h-2.5 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-gradient-to-l from-emerald-500 to-teal-400 transition-all duration-700" style={{ width: `${installmentProgress}%` }} />
                  </div>

                  {nextInstallment && (
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
                      <div className="flex items-center gap-3">
                        <span className="grid h-10 w-10 place-items-center rounded-xl bg-amber-100 text-amber-700">
                          <Icon d="M8 2v4 M16 2v4 M3 6h18v16H3z M3 10h18" className="h-5 w-5" />
                        </span>
                        <div>
                          <div className="text-xs text-amber-700">قسط بعدی</div>
                          <b className="text-sm text-amber-900">قسط شمارهٔ {faNum(nextInstallment.monthNo)} — سررسید {faDate(nextInstallment.dueDate)}</b>
                        </div>
                      </div>
                      <b className="text-amber-900">{formatToman(nextInstallment.amount)}</b>
                    </div>
                  )}

                  <div className="overflow-hidden rounded-2xl border border-slate-100">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-50"><tr><th className="th">قسط</th><th className="th">سررسید</th><th className="th">مبلغ</th><th className="th">وضعیت</th></tr></thead>
                      <tbody>
                        {credit.schedule.map((s) => (
                          <tr key={s.id} className={`border-t border-slate-50 ${s.id === nextInstallment?.id ? "bg-amber-50/60" : ""}`}>
                            <td className="td font-black">{faNum(s.monthNo)}</td>
                            <td className="td">{faDate(s.dueDate)}</td>
                            <td className="td font-bold">{formatToman(s.amount)}</td>
                            <td className="td"><StatusBadge status={s.status === "PENDING" ? "AWAITING_PAYMENT" : s.status} label={SCHEDULE_STATUS_FA[s.status] ?? s.status} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
              {credit.statusNote && (
                <div className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-xs leading-6 text-slate-600">یادداشت شریک اعتباری: {credit.statusNote}</div>
              )}
            </div>
          )}

          {/* ─── ارسال با کد رهگیری قابل کپی ─── */}
          {o.shipments.length > 0 && (
            <div className="card p-5">
              <h3 className="mb-3 font-black text-slate-800">ارسال</h3>
              <div className="space-y-3">
                {o.shipments.map((s) => (
                  <div key={s.id} className="rounded-2xl border border-blue-100 bg-blue-50/50 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-sm">
                        <span className="grid h-9 w-9 place-items-center rounded-xl bg-blue-100 text-blue-700"><Icon d={STEP_ICONS.SHIPPED} className="h-5 w-5" /></span>
                        <div>
                          <b className="text-slate-800">{s.carrierName ?? "باربری LEVINO"}</b>
                          <div className="text-[11px] text-slate-400">وضعیت مرسوله: {SHIPMENT_FA[s.status] ?? s.status}</div>
                        </div>
                      </div>
                      <StatusBadge status={s.status} label={SHIPMENT_FA[s.status] ?? s.status} />
                    </div>
                    {s.trackingCode && (
                      <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2">
                        <div className="text-xs text-slate-500">کد رهگیری: <b className="font-mono text-sm text-slate-800" dir="ltr">{s.trackingCode}</b></div>
                        <button onClick={() => copyText(s.trackingCode!)} className="btn-outline btn-sm">کپی</button>
                      </div>
                    )}
                    {s.events.length > 0 && (
                      <div className="mt-3 space-y-2 border-r-2 border-blue-100 pr-4">
                        {[...s.events].reverse().map((ev) => (
                          <div key={ev.id} className="relative text-xs">
                            <span className="absolute -right-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-blue-400 ring-2 ring-white" />
                            <div className="text-slate-600">
                              <b>{SHIPMENT_EVENT_FA[ev.status] ?? ev.status}</b>
                              {ev.note ? ` — ${ev.note}` : ""}
                            </div>
                            <div className="text-[10px] text-slate-400">{faDateTime(ev.occurredAt)}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ─── نصب و خدمات ─── */}
          {o.installations.length > 0 && (
            <div className="card p-5">
              <h3 className="mb-3 font-black text-slate-800">نصب و خدمات</h3>
              <div className="space-y-2">
                {o.installations.map((inst) => (
                  <div key={inst.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/60 p-3 text-sm">
                    <div className="flex items-center gap-2">
                      <span className={`grid h-9 w-9 place-items-center rounded-xl ${inst.status === "DONE" ? "bg-emerald-100 text-emerald-700" : "bg-sky-100 text-sky-700"}`}>
                        <Icon d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" className="h-5 w-5" />
                      </span>
                      <div>
                        تکنسین: <b>{inst.technicianName}</b>
                        <div className="text-xs text-slate-400">زمان مراجعه: {faDateTime(inst.scheduledAt)}{inst.serialNumber ? <> — سریال: <b dir="ltr">{inst.serialNumber}</b></> : null}</div>
                      </div>
                    </div>
                    <StatusBadge status={inst.status === "DONE" ? "COMPLETE" : "PENDING"} label={inst.status === "DONE" ? "نصب انجام شد" : "برنامه‌ریزی‌شده"} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ─── تاریخچه سفارش — تایم‌لاین گرافیکی ─── */}
          <div className="card p-5">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-black text-slate-800">تاریخچه سفارش</h3>
              <span className="badge bg-slate-100 text-slate-500">{faNum(history.length)} رویداد</span>
            </div>
            <div className="relative">
              <div className="absolute bottom-3 right-[13px] top-3 w-0.5 rounded-full bg-gradient-to-b from-indigo-200 via-slate-200 to-emerald-200" />
              <div className="space-y-3">
                {history.map((h, idx) => {
                  const meta = EVENT_META[h.to] ?? EVENT_META.DRAFT;
                  const isLatest = idx === 0;
                  return (
                    <div key={h.id} className="relative pr-12">
                      <span
                        className={`absolute right-0 top-2 grid h-7 w-7 place-items-center rounded-full text-white ring-4 ring-white ${meta.dot} ${isLatest ? "ring-indigo-100" : ""}`}
                      >
                        <Icon d={meta.icon} className="h-3.5 w-3.5" />
                      </span>
                      <div className={`rounded-2xl border p-3 transition ${isLatest ? "border-indigo-200 bg-indigo-50/50 shadow-sm" : "border-slate-100 bg-white"}`}>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <b className={`text-sm ${isLatest ? "text-indigo-900" : "text-slate-800"}`}>
                            {ORDER_STATUS_FA[h.to] ?? h.to}
                            {isLatest && <span className="mr-2 rounded-md bg-indigo-600 px-1.5 py-0.5 text-[10px] font-bold text-white">آخرین وضعیت</span>}
                          </b>
                          <span className="text-xs text-slate-400">{faDateTime(h.createdAt)}</span>
                        </div>
                        {h.from && (
                          <div className="mt-0.5 text-xs text-slate-400">
                            تغییر از «{ORDER_STATUS_FA[h.from] ?? h.from}»
                          </div>
                        )}
                        {h.note && (
                          <div className="mt-1.5 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs leading-5 text-slate-600">{h.note}</div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <aside className="space-y-4">
          {/* ─── خلاصه پرداخت ─── */}
          <div className="card space-y-2.5 p-5 text-sm">
            <h3 className="mb-1 flex items-center gap-2 font-black text-slate-800">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-indigo-50 text-indigo-600"><Icon d="M2 5h20v14H2z M2 10h20" className="h-4 w-4" /></span>
              خلاصه پرداخت
            </h3>
            <div className="flex justify-between text-slate-600"><span>جمع کالاها</span><span>{formatToman(o.subtotal)}</span></div>
            {o.discount > 0 && (
              <div className="flex justify-between rounded-lg bg-emerald-50 px-2 py-1.5 text-emerald-700">
                <span>تخفیف {o.couponCode ? `(${o.couponCode})` : ""}</span><span>−{formatToman(o.discount)}</span>
              </div>
            )}
            {o.walletUsed > 0 && (
              <div className="flex justify-between rounded-lg bg-emerald-50 px-2 py-1.5 text-emerald-700">
                <span>پرداخت از کیف پول</span><span>−{formatToman(o.walletUsed)}</span>
              </div>
            )}
            <div className="flex justify-between text-slate-600">
              <span>ارسال ({o.shippingMethod === "CARGO" ? "باربری" : o.shippingMethod === "PICKUP" ? "حضوری" : "پیک"})</span>
              <span>{o.shipping === 0 ? "رایگان" : formatToman(o.shipping)}</span>
            </div>
            <hr />
            <div className="flex justify-between text-base font-black text-slate-900"><span>مبلغ کل</span><span className="text-indigo-700">{formatToman(o.total)}</span></div>
          </div>

          {/* ─── نشانی تحویل ─── */}
          <div className="card space-y-2 p-5 text-sm text-slate-600">
            <h3 className="flex items-center gap-2 font-black text-slate-800">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-50 text-emerald-600"><Icon d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0z M12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" className="h-4 w-4" /></span>
              نشانی تحویل
            </h3>
            <div className="font-bold text-slate-700">{address.receiverName} — <span dir="ltr">{address.receiverPhone}</span></div>
            <div className="text-xs leading-6 text-slate-500">{address.city}، {address.line}</div>
          </div>

          {/* ─── پرداخت‌ها ─── */}
          {o.payments.length > 0 && (
            <div className="card p-5 text-sm">
              <h3 className="mb-2 font-black text-slate-800">پرداخت‌ها</h3>
              {o.payments.map((p) => (
                <div key={p.id} className="mb-2 rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                  <div className="flex items-center justify-between">
                    <b>{PROVIDER_FA[p.provider] ?? p.provider}</b>
                    <StatusBadge status={p.status} label={PAYMENT_FA[p.status] ?? p.status} />
                  </div>
                  <div className="mt-1 text-xs text-slate-400">
                    {formatToman(p.amount)}{p.refId ? ` — شناسه: ${p.refId}` : ""}{p.verifiedAt ? ` — ${faDateTime(p.verifiedAt)}` : ""}
                  </div>
                  {p.status === "SETTLEMENT_PENDING" && (
                    <div className="mt-2 rounded-lg bg-violet-50 px-2.5 py-1.5 text-[11px] leading-5 text-violet-800">
                      تسویهٔ این قسط با درگاه در جریان است؛ نیازی به اقدام نیست.
                    </div>
                  )}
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

          {/* ─── مرجوعی‌ها ─── */}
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

          {/* ─── تأیید تحویل مشتری — امانت‌داری وجه ─── */}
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

const SHIPMENT_FA: Record<string, string> = {
  PENDING: "در انتظار",
  PREPARING: "در حال آماده‌سازی",
  SHIPPED: "ارسال‌شده",
  DELIVERED: "تحویل‌شده",
  FAILED: "ناموفق",
  RETURNED: "مرجوع",
};

const SHIPMENT_EVENT_FA: Record<string, string> = {
  ...SHIPMENT_FA,
  PICKED_UP: "تحویل به پیک",
  IN_TRANSIT: "در مسیر",
  OUT_FOR_DELIVERY: "خارج برای تحویل",
};

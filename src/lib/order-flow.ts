// گردش کار سفارش LEVINO — مشترک میان صفحات ادمین (فهرست و جزئیات)
// هدف: مدیر همیشه بداند سفارش در چه مرحله‌ای است و «الان دقیقاً چه اقدامی» لازم دارد.

export const ORDER_FLOW_STEPS = [
  { key: "REGISTER", label: "ثبت سفارش", hint: "سفارش مشتری در سیستم ثبت شد" },
  { key: "PAYMENT", label: "پرداخت / اعتبار", hint: "پرداخت نقدی تأیید یا درخواست اقساطی نهایی شود" },
  { key: "PREPARING", label: "آماده‌سازی", hint: "کنترل کالا، بسته‌بندی و برچسب‌گذاری در انبار" },
  { key: "READY", label: "آماده ارسال", hint: "کالا آماده تحویل به پیک یا باربری است" },
  { key: "SHIPPED", label: "ارسال", hint: "ارسال با ثبت کد رهگیری انجام شد" },
  { key: "DELIVERED", label: "تحویل", hint: "تحویل به مشتری و ثبت نصب در صورت نیاز" },
  { key: "COMPLETE", label: "تکمیل", hint: "تسویه با تأمین‌کننده و بستن سفارش" },
] as const;

/** گام جاری هر وضعیت (اندیس در ORDER_FLOW_STEPS). وضعیت‌های پایانی: -1 */
const STATUS_STEP: Record<string, number> = {
  DRAFT: 0,
  AWAITING_PAYMENT: 1,
  AWAITING_CREDIT: 1,
  CONFIRMED: 2,
  PREPARING: 2,
  READY_TO_SHIP: 3,
  SHIPPED: 4,
  DELIVERED: 5,
  COMPLETED: 6,
};

export function orderStepIndex(status: string): number {
  if (["CANCELLED", "EXPIRED", "RETURNED"].includes(status)) return -1;
  return STATUS_STEP[status] ?? 0;
}

export type ActionLevel = "danger" | "warning" | "info" | "success" | "muted";

export type NextAction = { level: ActionLevel; title: string; desc: string };

/**
 * «اقدام بعدی» هر سفارش بر اساس وضعیت، وضعیت پرداخت و وضعیت اعتبار.
 * متن‌ها دقیقاً به دکمه/کارت مرتبط در همان صفحه اشاره می‌کنند تا مدیر نداند فقط بلند شود عمل کند.
 */
export function orderNextAction(o: {
  status: string;
  method?: string;
  paymentStatus?: string | null;
  creditStatus?: string | null;
  creditScheduleCount?: number;
}): NextAction {
  const s = o.status;
  if (s === "CANCELLED") return { level: "muted", title: "سفارش لغو شده است", desc: "در صورت پرداخت مشتری، برگشت وجه را از کارت «پرداخت‌ها» ثبت کنید." };
  if (s === "EXPIRED") return { level: "muted", title: "سفارش منقضی شده است", desc: "اقدامی لازم نیست؛ سفارش بایگانی شده است." };
  if (s === "RETURNED") return { level: "muted", title: "سفارش مرجوع شده است", desc: "فرایند برگشت کالا و وجه از بخش «مرجوعی‌ها» پیگیری می‌شود." };

  switch (s) {
    case "AWAITING_PAYMENT": {
      if (o.paymentStatus === "VERIFIED")
        return { level: "info", title: "پرداخت تأیید شده — سفارش را تأیید تجاری کنید", desc: "در کارت «تغییر وضعیت سفارش» دکمهٔ «تأیید تجاری» را بزنید تا وارد آماده‌سازی شود." };
      if (o.paymentStatus === "FAILED")
        return { level: "danger", title: "آخرین پرداخت ناموفق بوده است", desc: "با مشتری تماس بگیرید تا دوباره پرداخت کند؛ در صورت انصراف، سفارش را لغو کنید." };
      if (o.paymentStatus === "REFUNDED")
        return { level: "danger", title: "وجه سفارش برگشت داده شده است", desc: "سفارش پرداخت معتبر ندارد؛ در صورت ادامهٔ خرید، سفارش جدید ثبت می‌شود." };
      return { level: "warning", title: "در انتظار پرداخت مشتری", desc: "تا تکمیل پرداخت اقدامی لازم نیست؛ این صفحه هر ۳۰ ثانیه به‌طور خودکار به‌روز می‌شود." };
    }
    case "AWAITING_CREDIT": {
      switch (o.creditStatus) {
        case "PURCHASE_CONFIRMED":
          return (o.creditScheduleCount ?? 0) > 0
            ? { level: "info", title: "اعتبار تأیید و اقساط ایجاد شد — سفارش را تأیید تجاری کنید", desc: "اقساط در کارت «درخواست اعتبار» ساخته شده است؛ دکمهٔ «تأیید تجاری» را بزنید." }
            : { level: "danger", title: "خرید نزد شریک تأیید شد — باید اقساط را بسازید", desc: "در کارت «درخواست اعتبار» دکمهٔ «تأیید اعتبار و ایجاد اقساط» را بزنید؛ جدول اقساط همان‌جا ساخته می‌شود." };
        case "SUBMITTED":
          return { level: "warning", title: "درخواست اعتبار نزد شریک ثبت شده است", desc: "در انتظار پاسخ شریک اعتباری هستید؛ اقدامی لازم نیست و وضعیت با وب‌هوک به‌روز می‌شود." };
        case "UNDER_REVIEW":
          return { level: "warning", title: "شریک اعتباری در حال بررسی است", desc: "منتظر وب‌هوک شریک بمانید؛ اگر مشتری مدارک ندارد، وضعیت را «نیازمند اقدام مشتری» علامت بزنید." };
        case "ACTION_REQUIRED":
          return { level: "danger", title: "شریک اعتباری مدارک بیشتری می‌خواهد", desc: "به مشتری اطلاع‌رسانی شده است؛ پس از تکمیل مدارک، وضعیت به‌روز می‌شود." };
        case "APPROVED":
          return { level: "info", title: "اعتبار تأیید شده — سفارش را تأیید تجاری کنید", desc: "دکمهٔ «تأیید تجاری» را بزنید تا وارد مرحلهٔ آماده‌سازی شود." };
        case "REJECTED":
          return { level: "danger", title: "درخواست اعتبار رد شده است", desc: "با مشتری برای روش جایگزین (نقدی یا شریک دیگر) هماهنگ کنید و سپس سفارش را لغو کنید." };
        default:
          return { level: "warning", title: "درخواست اعتبار هنوز ثبت نشده است", desc: "از بخش «اعتبار و اقساط» وضعیت ثبت درخواست را پیگیری کنید." };
      }
    }
    case "CONFIRMED":
      return { level: "info", title: "پرداخت/اعتبار تأیید شده — وارد آماده‌سازی شوید", desc: "دکمهٔ «در حال آماده‌سازی» را بزنید و موجودی کالا را از انبار کنترل کنید." };
    case "PREPARING":
      return { level: "info", title: "کالا در حال بسته‌بندی است", desc: "پس از کنترل و بسته‌بندی، دکمهٔ «آماده ارسال» را بزنید." };
    case "READY_TO_SHIP":
      return { level: "danger", title: "ارسال را با کد رهگیری ثبت کنید", desc: "کد رهگیری و نام باربری/پیک را در کارت «تغییر وضعیت سفارش» وارد و دکمهٔ «ارسال‌شده» را بزنید." };
    case "SHIPPED":
      return { level: "warning", title: "کالا در مسیر تحویل است", desc: "پس از تحویل، دکمهٔ «تحویل‌شده» را بزنید؛ برای کالاهای نیازمند نصب، کارت «نصب و خدمات» را هماهنگ کنید." };
    case "DELIVERED":
      return { level: "warning", title: "تحویل انجام شده — سفارش را تکمیل کنید", desc: "پس از ثبت نتیجهٔ نصب و رضایت مشتری، دکمهٔ «تکمیل‌شده» را بزنید تا تسویهٔ تأمین‌کننده فعال شود." };
    case "COMPLETED":
      return { level: "success", title: "سفارش کامل شده است", desc: "تسویه با تأمین‌کننده از گزارش «تسویه‌ها» انجام می‌شود؛ درخواست برگشت کالا از بخش «مرجوعی‌ها» پیگیری می‌شود." };
    default:
      return { level: "muted", title: "وضعیت سفارش نامشخص است", desc: "با پشتیبانی فنی سامانه تماس بگیرید." };
  }
}

export const ACTION_LEVEL_STYLE: Record<ActionLevel, string> = {
  danger: "border-rose-200 bg-rose-50 text-rose-900",
  warning: "border-amber-200 bg-amber-50 text-amber-900",
  info: "border-sky-200 bg-sky-50 text-sky-900",
  success: "border-emerald-200 bg-emerald-50 text-emerald-900",
  muted: "border-slate-200 bg-slate-50 text-slate-500",
};

export const ACTION_LEVEL_DOT: Record<ActionLevel, string> = {
  danger: "bg-rose-500",
  warning: "bg-amber-500",
  info: "bg-sky-500",
  success: "bg-emerald-500",
  muted: "bg-slate-300",
};

export const ACTION_LEVEL_FA: Record<ActionLevel, string> = {
  danger: "اقدام فوری",
  warning: "در انتظار رویداد",
  info: "اقدام پیشنهادی",
  success: "بدون اقدام",
  muted: "پایان‌یافته",
};

/** آیا این سفارش نیازمند توجه فعال مدیر است؟ (برای فیلتر «نیازمند اقدام») */
export function isActionRequired(o: { status: string; paymentStatus?: string | null; creditStatus?: string | null; creditScheduleCount?: number }): boolean {
  const a = orderNextAction(o);
  return a.level === "danger" || a.level === "info";
}

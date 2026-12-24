// ثابت‌های وضعیت و برچسب‌های فارسی — مطابق بخش ۲۳ سند جامع (گردش‌کارها و وضعیت‌ها)

export const ORDER_STATUS = {
  DRAFT: "DRAFT",
  AWAITING_PAYMENT: "AWAITING_PAYMENT",
  AWAITING_CREDIT: "AWAITING_CREDIT",
  CONFIRMED: "CONFIRMED",
  PREPARING: "PREPARING",
  READY_TO_SHIP: "READY_TO_SHIP",
  SHIPPED: "SHIPPED",
  DELIVERED: "DELIVERED",
  COMPLETED: "COMPLETED",
  CANCELLED: "CANCELLED",
  EXPIRED: "EXPIRED",
  RETURNED: "RETURNED",
} as const;

export const ORDER_STATUS_LABEL: Record<string, string> = {
  DRAFT: "پیش‌نویس",
  AWAITING_PAYMENT: "در انتظار پرداخت",
  AWAITING_CREDIT: "در انتظار تأیید اعتبار",
  CONFIRMED: "تأیید تجاری",
  PREPARING: "در حال آماده‌سازی",
  READY_TO_SHIP: "آماده ارسال",
  SHIPPED: "ارسال‌شده",
  DELIVERED: "تحویل‌شده",
  COMPLETED: "تکمیل‌شده",
  CANCELLED: "لغو‌شده",
  EXPIRED: "منقضی‌شده",
  RETURNED: "مرجوع‌شده",
};

export const ORDER_STATUS_COLOR: Record<string, string> = {
  DRAFT: "bg-slate-100 text-slate-700",
  AWAITING_PAYMENT: "bg-amber-100 text-amber-800",
  AWAITING_CREDIT: "bg-violet-100 text-violet-800",
  CONFIRMED: "bg-sky-100 text-sky-800",
  PREPARING: "bg-sky-100 text-sky-800",
  READY_TO_SHIP: "bg-sky-100 text-sky-800",
  SHIPPED: "bg-blue-100 text-blue-800",
  DELIVERED: "bg-emerald-100 text-emerald-800",
  COMPLETED: "bg-emerald-100 text-emerald-800",
  CANCELLED: "bg-rose-100 text-rose-800",
  EXPIRED: "bg-rose-100 text-rose-800",
  RETURNED: "bg-orange-100 text-orange-800",
};

// گذارهای مجاز وضعیت سفارش (بخش ۲۳-۱ سند)
export const ORDER_TRANSITIONS: Record<string, string[]> = {
  DRAFT: ["AWAITING_PAYMENT", "AWAITING_CREDIT", "CANCELLED"],
  AWAITING_PAYMENT: ["CONFIRMED", "CANCELLED", "EXPIRED"],
  AWAITING_CREDIT: ["CONFIRMED", "CANCELLED", "EXPIRED"],
  CONFIRMED: ["PREPARING", "CANCELLED"],
  PREPARING: ["READY_TO_SHIP", "CANCELLED"],
  READY_TO_SHIP: ["SHIPPED"],
  SHIPPED: ["DELIVERED"],
  DELIVERED: ["COMPLETED", "RETURNED"],
  COMPLETED: ["RETURNED"],
  CANCELLED: [],
  EXPIRED: [],
  RETURNED: [],
};

export const PAYMENT_STATUS = {
  CREATED: "CREATED",
  REDIRECTED: "REDIRECTED",
  AWAITING_RESULT: "AWAITING_RESULT",
  VERIFIED: "VERIFIED",
  FAILED: "FAILED",
  UNKNOWN: "UNKNOWN",
  REFUNDED: "REFUNDED",
  SETTLEMENT_PENDING: "SETTLEMENT_PENDING",
} as const;

export const PAYMENT_STATUS_LABEL: Record<string, string> = {
  CREATED: "ایجادشده",
  REDIRECTED: "هدایت‌شده به درگاه",
  AWAITING_RESULT: "در انتظار نتیجه",
  VERIFIED: "تأیید‌شده",
  FAILED: "ناموفق",
  UNKNOWN: "نامشخص",
  REFUNDED: "برگشت‌داده‌شده",
  SETTLEMENT_PENDING: "در انتظار تسویه شریک",
};

export const CREDIT_STATUS_LABEL: Record<string, string> = {
  SUBMITTED: "ارسال به شریک",
  UNDER_REVIEW: "در حال بررسی",
  ACTION_REQUIRED: "نیازمند اقدام مشتری",
  APPROVED: "تأیید‌شده",
  REJECTED: "رد‌شده",
  PURCHASE_CONFIRMED: "خرید نزد شریک تأیید شد",
  CANCELLED: "لغو‌شده",
  EXPIRED: "منقضی‌شده",
};

export const RETURN_STATUS_LABEL: Record<string, string> = {
  REQUESTED: "درخواست ثبت‌شده",
  UNDER_REVIEW: "در حال بررسی",
  APPROVED: "تأیید‌شده",
  REJECTED: "رد‌شده",
  RECEIVED: "کالا دریافت شد",
  REFUNDED: "برگشت وجه و اصلاح بدهی انجام شد",
  CLOSED: "بسته‌شده",
};

export const SETTLEMENT_STATUS_LABEL: Record<string, string> = {
  PENDING: "در انتظار",
  PARTIAL: "ناقص",
  COMPLETE: "کامل",
  DISCREPANCY: "دارای مغایرت",
};

export const SHIPMENT_STATUS_LABEL: Record<string, string> = {
  PENDING: "در انتظار",
  PREPARING: "در حال آماده‌سازی",
  SHIPPED: "ارسال‌شده",
  DELIVERED: "تحویل‌شده",
  FAILED: "ناموفق",
  RETURNED: "مرجوع",
};

export const INSTALLMENT_STATUS_LABEL: Record<string, string> = {
  PENDING: "پرداخت‌نشده",
  PAID: "پرداخت‌شده",
  LATE: "معوق",
  ADJUSTED: "اصلاح‌شده (مرجوعی)",
  CANCELLED: "لغو‌شده",
};

export const PRODUCT_STATUS_LABEL: Record<string, string> = {
  DRAFT: "پیش‌نویس",
  REVIEW: "در حال بررسی",
  PUBLISHED: "منتشر‌شده",
  OUT_OF_STOCK: "ناموجود",
  INACTIVE: "غیرفعال",
};

export const IMPORT_ROW_STATUS_LABEL: Record<string, string> = {
  OK: "موفق",
  ERROR: "خطای مسدودکننده",
  WARNING: "هشدار",
};

export const ROLES = [
  "ADMIN",
  "CATALOG",
  "SUPPLIER",
  "FINANCE",
  "WAREHOUSE",
  "SUPPORT",
  "ORG_ADMIN",
  "OBSERVER",
  "CUSTOMER",
] as const;

export const ROLE_LABEL: Record<string, string> = {
  ADMIN: "مدیر کل",
  CATALOG: "مدیر کاتالوگ",
  SUPPLIER: "کاربر کارخانه/تأمین‌کننده",
  FINANCE: "کارشناس مالی",
  WAREHOUSE: "انبار/ارسال",
  SUPPORT: "پشتیبانی",
  ORG_ADMIN: "مدیر سازمانی",
  OBSERVER: "ناظر",
  CUSTOMER: "مشتری",
};

export const STAFF_ROLES = ["ADMIN", "CATALOG", "SUPPLIER", "FINANCE", "WAREHOUSE", "SUPPORT", "ORG_ADMIN", "OBSERVER"];

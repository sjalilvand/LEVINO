// نرمال‌سازی فارسی برای جست‌وجو (بخش ۱۱ سند): ی/ي، ک/ك، نیم‌فاصله و ارقام

const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";

export function normalizeFa(input: string): string {
  let s = input ?? "";
  s = s.replace(/[يﻱﻲ]/g, "ی").replace(/[كﻙﻚ]/g, "ک");
  s = s.replace(/[ۀة]/g, "ه").replace(/[أإ]/g, "ا");
  s = s.replace(/[\u200B\u200E\u200F]/g, "");
  s = s.replace(/[\u200C\u200D]/g, " "); // نیم‌فاصله → فاصله
  s = s.replace(/\u064B-\u065F/g, ""); // اعراب
  for (let i = 0; i < 10; i++) {
    s = s.split(FA_DIGITS[i]).join(String(i)).split(AR_DIGITS[i]).join(String(i));
  }
  s = s.replace(/\s+/g, " ").trim().toLowerCase();
  return s;
}

/** تاریخ شمسی (تقویم جلالی با Intl) */
export function faDate(d: Date | string | null | undefined): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  return new Intl.DateTimeFormat("fa-IR", { year: "numeric", month: "long", day: "numeric" }).format(date);
}

export function faDateTime(d: Date | string | null | undefined): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  return new Intl.DateTimeFormat("fa-IR", {
    year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit",
  }).format(date);
}

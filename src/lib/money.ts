// ابزارهای پولی — مبالغ همیشه عدد صحیح ریال (بخش ۱۹ سند)، نمایش به تومان

const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";

export function digitsToLatin(input: string): string {
  let out = "";
  for (const ch of input) {
    const fa = FA_DIGITS.indexOf(ch);
    if (fa >= 0) { out += String(fa); continue; }
    const ar = AR_DIGITS.indexOf(ch);
    if (ar >= 0) { out += String(ar); continue; }
    out += ch;
  }
  return out;
}

/** تبدیل رشتهٔ ورودی کاربر به مبلغ ریال (ورودی تومان × ۱۰) */
export function parseTomanToIrr(input: string | number): bigint {
  const s = digitsToLatin(String(input)).replace(/[,\s٬]/g, "");
  const n = Number(s);
  if (!isFinite(n) || n < 0) throw new Error("مبلغ نامعتبر است");
  return BigInt(Math.round(n * 10));
}

/** نمایش ریال به تومان با ارقام فارسی */
export function formatToman(irr: bigint | number | null | undefined): string {
  if (irr === null || irr === undefined) return "—";
  const v = typeof irr === "bigint" ? irr : BigInt(Math.round(irr));
  const tomans = v / 10n;
  return new Intl.NumberFormat("fa-IR").format(Number(tomans)) + " تومان";
}

/** فقط عدد با ارقام فارسی (بدون واحد) */
export function faNumber(n: number | bigint): string {
  return new Intl.NumberFormat("fa-IR").format(Number(n));
}

/** درصد با ارقام فارسی */
export function faPercent(n: number): string {
  return new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 1 }).format(n) + "٪";
}

/** گرد کردن به بالا تقسیم BigInt */
export function ceilDiv(a: bigint, b: bigint): bigint {
  if (b === 0n) throw new Error("تقسیم بر صفر");
  const q = a / b;
  return q * b === a ? q : q + 1n;
}

/** نام کوتاه‌تر برای نمایش عدد فارسی */
export const faNum = faNumber;

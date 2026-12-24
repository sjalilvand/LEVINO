import { ceilDiv } from "./money";

export type InstallmentParams = {
  months: number;
  downPaymentPercent: number;
  feePercent: number; // کارمزد کل شریک اعتباری روی مبلغ مشمول اعتبار (بخش ۱۳-۲ سند)
  serviceFee?: bigint;
};

export type InstallmentQuote = {
  downPayment: bigint; // پیش‌پرداخت
  financed: bigint; // مبلغ مشمول اعتبار
  fee: bigint; // کارمزد اعتبار
  serviceFee: bigint; // هزینه خدمات
  monthly: bigint; // مبلغ هر قسط (به‌جز قسط آخر)
  lastMonthly: bigint; // قسط آخر با تعدیل دقیق
  totalPayable: bigint; // جمع پرداخت
  months: number;
};

/**
 * موتور محاسبه اقساط (بخش ۱۳-۲ سند).
 * نرخ و روش محاسبه در نسخه تولید فقط از قرارداد یا API شریک اعتباری خوانده می‌شود؛
 * در این نسخه پارامترها از داده طرح (InstallmentPlan) خوانده می‌شوند.
 */
export function calcInstallment(cashTotal: bigint, p: InstallmentParams): InstallmentQuote {
  const months = Math.max(1, Math.floor(p.months));
  const dp = Math.min(90, Math.max(0, Math.floor(p.downPaymentPercent)));
  const down = (cashTotal * BigInt(dp)) / 100n;
  const financed = cashTotal - down;
  const fee = (financed * BigInt(Math.max(0, p.feePercent))) / 100n;
  const serviceFee = p.serviceFee ?? 0n;
  const payable = financed + fee + serviceFee;
  const monthly = ceilDiv(payable, BigInt(months));
  const lastMonthly = payable - monthly * BigInt(months - 1);
  const totalPayable = down + payable;
  return { downPayment: down, financed, fee, serviceFee, monthly, lastMonthly, totalPayable, months };
}

/** انتخاب اقساط بین مبلغ کمینه/بیشینه طرح */
export function planAllowsAmount(plan: { minAmount: bigint; maxAmount: bigint }, cashTotal: bigint): boolean {
  return cashTotal >= plan.minAmount && cashTotal <= plan.maxAmount;
}

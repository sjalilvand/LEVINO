"use client";

import { useEffect, useState } from "react";
import { api, formatToman, faDateTime, StatusBadge } from "@/components/ui";

type Payment = {
  id: string; provider: string; method: string; amount: number; status: string;
  refId: string | null; intentToken: string; createdAt: string;
  order: { code: string; method: string; status: string };
  refunds: { id: string; amount: number; reason: string | null }[];
};

export default function AdminPaymentsPage() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [status, setStatus] = useState("");

  useEffect(() => {
    api<{ payments: Payment[] }>(`/api/v1/admin/payments?status=${status}`).then((d) => setPayments(d.payments)).catch(() => {});
  }, [status]);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-black text-slate-800">پرداخت‌ها و تراکنش‌ها</h1>
      <select className="input max-w-56" value={status} onChange={(e) => setStatus(e.target.value)}>
        <option value="">همه وضعیت‌ها</option>
        <option value="VERIFIED">تأییدشده</option>
        <option value="CREATED">ایجادشده</option>
        <option value="REDIRECTED">هدایت‌شده</option>
        <option value="FAILED">ناموفق</option>
        <option value="UNKNOWN">نامشخص</option>
        <option value="REFUNDED">برگشتی</option>
        <option value="SETTLEMENT_PENDING">در انتظار تسویه شریک</option>
      </select>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[860px]">
          <thead className="bg-slate-50">
            <tr>
              <th className="th">سفارش</th><th className="th">درگاه/شریک</th><th className="th">مبلغ</th>
              <th className="th">شناسه تراکنش</th><th className="th">زمان</th><th className="th">وضعیت</th><th className="th">برگشتی</th>
            </tr>
          </thead>
          <tbody>
            {payments.map((p) => (
              <tr key={p.id} className="border-t border-slate-100 hover:bg-slate-50">
                <td className="td"><b>{p.order.code}</b><div className="text-xs text-slate-400">{p.order.method === "CASH" ? "نقدی" : "اقساطی"}</div></td>
                <td className="td">{p.provider}</td>
                <td className="td font-bold">{formatToman(p.amount)}</td>
                <td className="td text-xs" dir="ltr">{p.refId ?? "—"}</td>
                <td className="td text-xs text-slate-400">{faDateTime(p.createdAt)}</td>
                <td className="td"><StatusBadge status={p.status} /></td>
                <td className="td text-xs">{p.refunds.length > 0 ? `${p.refunds.length} برگشت` : "—"}</td>
              </tr>
            ))}
            {payments.length === 0 && <tr><td className="td" colSpan={7}>تراکنشی یافت نشد</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-slate-400">
        طبق سند: پرداخت‌های نامشخص باید از طریق استعلام مجدد تعیین تکلیف شوند و callbackهای تکراری دوباره ثبت نمی‌شوند (idempotency).
      </p>
    </div>
  );
}

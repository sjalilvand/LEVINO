"use client";

import { useEffect, useState } from "react";
import { api, faDateTime, StatusBadge } from "@/components/ui";

type Log = {
  id: string; userId: string | null; userPhone: string | null; action: string;
  entity: string; entityId: string | null; before: string | null; after: string | null; ip: string | null; createdAt: string;
};

export default function AdminAuditPage() {
  const [logs, setLogs] = useState<Log[]>([]);
  const [action, setAction] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);

  useEffect(() => {
    api<{ logs: Log[] }>(`/api/v1/admin/audit?action=${encodeURIComponent(action)}`).then((d) => setLogs(d.logs)).catch(() => {});
  }, [action]);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-black text-slate-800">لاگ ممیزی (Audit Log)</h1>
      <p className="text-xs text-slate-400">
        تغییرهای مهم (قیمت، موجودی، سفارش، پرداخت، تخفیف، مرجوعی و نقش‌ها) با کاربر، زمان و مقدار قبل/بعد ثبت می‌شود (بخش‌های ۲۱ و ۲۲ سند).
      </p>
      <select className="input max-w-72" value={action} onChange={(e) => setAction(e.target.value)}>
        <option value="">همه رخدادها</option>
        {["PRODUCT_CREATE", "PRODUCT_UPDATE", "PRODUCT_DEACTIVATE", "PRICE_UPDATE", "ORDER_CREATE", "ORDER_STATUS", "PAYMENT_INTENT", "PAYMENT_VERIFIED", "PAYMENT_REFUND", "CREDIT_DECISION", "CREDIT_APPROVE", "CREDIT_REJECT", "RETURN_REQUEST", "RETURN_DECISION", "RETURN_REFUND", "COUPON_CREATE", "COUPON_UPDATE", "SUPPLIER_CREATE", "SUPPLIER_UPDATE", "PLAN_CREATE", "PLAN_UPDATE", "IMPORT_RUN", "EXTERNAL_SYNC", "USER_UPDATE", "LOGIN", "OTP_REQUEST", "SEED"].map((a) => (
          <option key={a} value={a}>{a}</option>
        ))}
      </select>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[860px]">
          <thead className="bg-slate-50">
            <tr><th className="th">زمان</th><th className="th">کاربر</th><th className="th">رخداد</th><th className="th">موجودیت</th><th className="th">جزئیات</th></tr>
          </thead>
          <tbody>
            {logs.map((l) => (
              <tr key={l.id} className="border-t border-slate-100 align-top">
                <td className="td text-xs text-slate-400 whitespace-nowrap">{faDateTime(l.createdAt)}</td>
                <td className="td text-xs" dir="ltr">{l.userPhone ?? l.userId ?? "—"}</td>
                <td className="td"><span className="badge bg-slate-100 text-slate-700" dir="ltr">{l.action}</span></td>
                <td className="td text-xs text-slate-500" dir="ltr">{l.entity}{l.entityId ? `:${l.entityId.slice(0, 10)}` : ""}</td>
                <td className="td">
                  {l.before || l.after ? (
                    <>
                      <button onClick={() => setExpanded(expanded === l.id ? null : l.id)} className="text-xs font-bold text-emerald-700">
                        {expanded === l.id ? "بستن" : "قبل/بعد"}
                      </button>
                      {expanded === l.id && (
                        <pre className="mt-2 max-w-md overflow-x-auto rounded-lg bg-slate-900 p-3 text-[10px] leading-4 text-emerald-200" dir="ltr">
{JSON.stringify({ before: l.before ? JSON.parse(l.before) : null, after: l.after ? JSON.parse(l.after) : null }, null, 2)}
                        </pre>
                      )}
                    </>
                  ) : "—"}
                </td>
              </tr>
            ))}
            {logs.length === 0 && <tr><td className="td" colSpan={5}>رخدادی ثبت نشده است</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

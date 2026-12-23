"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { api, formatToman, faNum, faDateTime, ORDER_STATUS_FA, StatusBadge } from "@/components/ui";

type OrderRow = {
  id: string; code: string; status: string; method: string; total: number; createdAt: string;
  items: { id: string; nameFa: string; qty: number }[];
  creditApplication?: { status: string; provider: { name: string } } | null;
};

function OrdersContent() {
  const router = useRouter();
  const sp = useSearchParams();
  const [orders, setOrders] = useState<OrderRow[] | null>(null);
  const [user, setUser] = useState<{ id: string; phone: string; role: string } | null>(null);

  useEffect(() => {
    api<{ user: { id: string; phone: string; role: string } | null }>("/api/v1/auth/me").then((d) => {
      if (!d.user) router.replace("/login?next=/orders");
      else setUser(d.user);
    }).catch(() => {});
    api<{ orders: OrderRow[] }>("/api/v1/orders").then((d) => setOrders(d.orders)).catch(() => setOrders([]));
  }, [router]);

  if (!orders) return <div className="card p-8 text-center text-slate-400">در حال بارگذاری…</div>;

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-black text-slate-800">سفارش‌های من</h1>
      {sp.get("placed") && (
        <div className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          سفارش <b>{sp.get("placed")}</b> با موفقیت ثبت شد.
        </div>
      )}
      {orders.length === 0 ? (
        <div className="card p-10 text-center">
          <div className="font-bold text-slate-700">هنوز سفارشی ثبت نکرده‌اید</div>
          <Link href="/products" className="btn-primary mt-4 inline-flex">شروع خرید</Link>
        </div>
      ) : (
        orders.map((o) => (
          <Link key={o.id} href={`/orders/${o.id}`} className="card block p-5 transition hover:shadow-md">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-black text-slate-800">سفارش {o.code}</div>
                <div className="mt-1 text-xs text-slate-400">{faDateTime(o.createdAt)}</div>
              </div>
              <div className="flex items-center gap-2">
                <span className={`badge ${o.method === "CASH" ? "bg-sky-50 text-sky-700" : "bg-violet-50 text-violet-700"}`}>
                  {o.method === "CASH" ? "نقدی" : "اقساطی"}
                </span>
                {o.creditApplication && (
                  <span className="badge bg-slate-100 text-slate-600">{o.creditApplication.provider.name}</span>
                )}
                <StatusBadge status={o.status} label={ORDER_STATUS_FA[o.status]} />
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="text-slate-500">
                {o.items.map((i) => `${i.nameFa} × ${faNum(i.qty)}`).join(" ، ").slice(0, 80)}
              </span>
              <b className="text-slate-900">{formatToman(o.total)}</b>
            </div>
          </Link>
        ))
      )}
    </div>
  );
}

export default function OrdersPage() {
  return (
    <Suspense fallback={<div className="card p-8 text-center text-slate-400">در حال بارگذاری…</div>}>
      <OrdersContent />
    </Suspense>
  );
}

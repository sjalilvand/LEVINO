"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, formatToman, faNum } from "@/components/ui";

type CartLine = {
  id: string; productId: string; qty: number; sku: string; nameFa: string;
  unitPrice: number; lineTotal: number; mainImage: string | null;
  isHeavy: boolean; requiresInstall: boolean; warrantyMonths: number | null; available: number;
};
type CartData = { cartId: string; items: CartLine[]; subtotal: number; count: number };

export default function CartPage() {
  const [cart, setCart] = useState<CartData | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    try {
      setCart(await api<CartData>("/api/v1/carts/current"));
    } catch (e) {
      setError((e as Error).message);
    }
  }
  useEffect(() => { load(); }, []);

  async function setQty(itemId: string, qty: number) {
    setBusy(true);
    try {
      const d = await api<CartData>(`/api/v1/carts/items/${itemId}`, { method: "PATCH", body: { qty } });
      setCart(d);
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  }

  async function remove(itemId: string) {
    setBusy(true);
    try {
      const d = await api<CartData>(`/api/v1/carts/items/${itemId}`, { method: "DELETE" });
      setCart(d);
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  }

  if (!cart) {
    return <div className="card p-8 text-center text-slate-400">در حال بارگذاری سبد…</div>;
  }

  if (cart.items.length === 0) {
    return (
      <div className="card p-10 text-center">
        <div className="text-lg font-black text-slate-700">سبد خرید شما خالی است</div>
        <p className="mt-2 text-sm text-slate-500">می‌توانید از فهرست محصولات خرید خود را شروع کنید.</p>
        <Link href="/products" className="btn-primary mt-6 inline-flex">رفتن به فروشگاه</Link>
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr,340px]">
      <div className="space-y-3">
        <h1 className="text-lg font-black text-slate-800">سبد خرید ({faNum(cart.count)} قلم)</h1>
        {error && <div className="rounded-xl bg-rose-50 px-4 py-2 text-sm text-rose-700">{error}</div>}
        {cart.items.map((it) => (
          <div key={it.id} className="card flex items-center gap-4 p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={it.mainImage ?? "/products/GEN-000.svg"} alt={it.nameFa} className="h-20 w-20 rounded-xl object-cover" />
            <div className="flex-1">
              <Link href={`/products/${it.sku}`} className="font-bold text-slate-800 hover:text-emerald-700">{it.nameFa}</Link>
              <div className="mt-1 flex flex-wrap gap-2 text-xs text-slate-400">
                <span>SKU: {it.sku}</span>
                {it.warrantyMonths && <span>ضمانت {faNum(it.warrantyMonths)} ماه</span>}
                {it.isHeavy && <span className="text-amber-600">باربری</span>}
                {it.requiresInstall && <span className="text-sky-600">نصب تخصصی</span>}
                <span>موجودی: {faNum(it.available)}</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => setQty(it.id, it.qty - 1)} disabled={busy} className="btn-outline btn-sm">−</button>
              <span className="w-6 text-center font-bold">{faNum(it.qty)}</span>
              <button onClick={() => setQty(it.id, Math.min(10, it.available, it.qty + 1))} disabled={busy || it.qty >= it.available} className="btn-outline btn-sm">+</button>
            </div>
            <div className="w-40 text-left">
              <div className="font-black text-slate-900">{formatToman(it.lineTotal)}</div>
              <button onClick={() => remove(it.id)} disabled={busy} className="mt-1 text-xs font-semibold text-rose-600 hover:underline">حذف</button>
            </div>
          </div>
        ))}
      </div>

      <aside className="card h-fit space-y-4 p-5">
        <h2 className="font-black text-slate-800">جمع سبد</h2>
        <div className="flex justify-between text-sm text-slate-600">
          <span>جمع کالاها</span>
          <b>{formatToman(cart.subtotal)}</b>
        </div>
        <div className="text-xs text-slate-400">
          هزینه ارسال و تخفیف در مرحله تسویه حساب بر اساس منطقه و روش ارسال محاسبه می‌شود.
        </div>
        <Link href="/checkout" className="btn-primary w-full">ادامه تسویه حساب</Link>
        <Link href="/products" className="btn-outline w-full">افزودن کالای بیشتر</Link>
      </aside>
    </div>
  );
}

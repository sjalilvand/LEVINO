"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, formatToman, faNum, resolveProductImage } from "@/components/ui";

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
    return <div className="card p-10 text-center text-slate-400">در حال بارگذاری سبد…</div>;
  }

  if (cart.items.length === 0) {
    return (
      <div className="card p-12 text-center">
        <div className="text-4xl">🛒</div>
        <div className="mt-3 text-lg font-black text-slate-700">سبد خرید شما خالی است</div>
        <p className="mt-2 text-sm text-slate-500">می‌توانید از فهرست محصولات خرید خود را شروع کنید.</p>
        <Link href="/products" className="btn-primary mt-6 inline-flex">رفتن به فروشگاه</Link>
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div className="space-y-3">
        <h1 className="text-xl font-black text-slate-900">سبد خرید ({faNum(cart.count)} قلم)</h1>
        {error && <div className="rounded-2xl bg-rose-50 px-4 py-2.5 text-sm font-bold text-rose-700">{error}</div>}
        {cart.items.map((it) => (
          <div key={it.id} className="card flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
            <div className="flex flex-1 items-center gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={resolveProductImage(it.sku, it.mainImage)}
                alt={it.nameFa}
                className="h-20 w-20 shrink-0 rounded-2xl bg-slate-50 object-contain p-1.5"
              />
              <div className="min-w-0 flex-1">
                <Link href={`/products/${it.sku}`} className="line-clamp-2 font-bold text-slate-800 hover:text-indigo-700">{it.nameFa}</Link>
                <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px]">
                  <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-slate-500">SKU: {it.sku}</span>
                  {it.warrantyMonths && <span className="rounded-lg bg-emerald-50 px-2 py-0.5 text-emerald-700">ضمانت {faNum(it.warrantyMonths)} ماه</span>}
                  {it.isHeavy && <span className="rounded-lg bg-amber-50 px-2 py-0.5 text-amber-700">باربری</span>}
                  {it.requiresInstall && <span className="rounded-lg bg-sky-50 px-2 py-0.5 text-sky-700">نصب تخصصی</span>}
                </div>
                <div className="mt-1.5 text-xs text-slate-400 sm:hidden">موجودی: {faNum(it.available)}</div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 sm:justify-end">
              <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-1">
                <button onClick={() => setQty(it.id, it.qty - 1)} disabled={busy} className="grid h-8 w-8 place-items-center rounded-xl bg-slate-100 font-black text-slate-600 hover:bg-slate-200">−</button>
                <span className="w-6 text-center font-black">{faNum(it.qty)}</span>
                <button onClick={() => setQty(it.id, Math.min(10, it.available, it.qty + 1))} disabled={busy || it.qty >= it.available} className="grid h-8 w-8 place-items-center rounded-xl bg-slate-100 font-black text-slate-600 hover:bg-slate-200">+</button>
              </div>
              <div className="text-left sm:w-44">
                <div className="font-black text-slate-900">{formatToman(it.lineTotal)}</div>
                <button onClick={() => remove(it.id)} disabled={busy} className="mt-0.5 text-xs font-bold text-rose-600 hover:underline">حذف</button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <aside className="card h-fit space-y-4 p-6 lg:sticky lg:top-24">
        <h2 className="font-black text-slate-900">جمع سبد</h2>
        <div className="flex justify-between text-sm text-slate-600">
          <span>جمع کالاها</span>
          <b className="text-slate-900">{formatToman(cart.subtotal)}</b>
        </div>
        <div className="rounded-2xl bg-violet-50 px-3.5 py-2.5 text-[11px] leading-5 text-violet-700">
          این کالاها قابلیت تبدیل به خرید اقساطی را دارند؛ در مرحله تسویه‌حساب گزینه «خرید اقساطی» را انتخاب کنید.
        </div>
        <div className="text-xs text-slate-400">
          هزینه ارسال و تخفیف در مرحله تسویه حساب بر اساس منطقه و روش ارسال محاسبه می‌شود.
        </div>
        <Link href="/checkout" className="btn-primary w-full">ادامه تسویه حساب ←</Link>
        <Link href="/products" className="btn-outline w-full">افزودن کالای بیشتر</Link>
      </aside>
    </div>
  );
}

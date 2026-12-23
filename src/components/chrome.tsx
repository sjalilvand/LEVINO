"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

type SessionUser = { id: string; phone: string; name: string | null; role: string } | null;

export function Header() {
  const [user, setUser] = useState<SessionUser>(null);
  const [cartCount, setCartCount] = useState(0);
  const [cats, setCats] = useState<{ slug: string; name: string; icon: string | null }[]>([]);
  const [q, setQ] = useState("");
  const router = useRouter();
  const pathname = usePathname();
  const isAdminArea = pathname?.startsWith("/admin");

  useEffect(() => {
    fetch("/api/v1/auth/me").then((r) => r.json()).then((d) => setUser(d?.data?.user ?? null)).catch(() => {});
    fetch("/api/v1/carts/current").then((r) => r.json()).then((d) => setCartCount(d?.data?.count ?? 0)).catch(() => {});
    fetch("/api/v1/categories")
      .then((r) => r.json())
      .then((d) => setCats((d?.data?.categories ?? []).slice(0, 6)))
      .catch(() => {});
  }, [pathname]);

  async function logout() {
    await fetch("/api/v1/auth/logout", { method: "POST" });
    router.refresh();
    window.location.href = "/";
  }

  function search(e: React.FormEvent) {
    e.preventDefault();
    router.push(`/products?q=${encodeURIComponent(q)}`);
  }

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto max-w-7xl px-4">
        <div className="flex items-center gap-4 py-3">
          <Link href="/" className="flex items-center gap-2">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-emerald-600 text-lg font-black text-white">L</span>
            <span className="text-xl font-black tracking-tight text-slate-800">LEVINO</span>
          </Link>

          {!isAdminArea && (
            <form onSubmit={search} className="hidden flex-1 md:block">
              <input
                className="input bg-slate-50"
                placeholder="جست‌وجوی محصول… مثلاً یخچال ساید بای ساید"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </form>
          )}

          <nav className="mr-auto flex items-center gap-2 text-sm">
            {!isAdminArea && (
              <Link href="/cart" className="relative rounded-xl px-3 py-2 font-semibold text-slate-700 hover:bg-slate-100">
                سبد خرید
                {cartCount > 0 && (
                  <span className="absolute -top-1 -left-1 grid h-5 w-5 place-items-center rounded-full bg-emerald-600 text-[11px] text-white">
                    {new Intl.NumberFormat("fa-IR").format(cartCount)}
                  </span>
                )}
              </Link>
            )}
            {user ? (
              <div className="flex items-center gap-2">
                {user.role !== "CUSTOMER" && (
                  <Link href="/admin" className="rounded-xl bg-slate-800 px-3 py-2 font-semibold text-white hover:bg-slate-900">
                    پنل مدیریت
                  </Link>
                )}
                <span className="hidden rounded-xl bg-slate-100 px-3 py-2 text-slate-600 sm:block">
                  {user.name ?? user.phone}
                </span>
                <button onClick={logout} className="rounded-xl px-3 py-2 font-semibold text-rose-600 hover:bg-rose-50">
                  خروج
                </button>
              </div>
            ) : (
              <Link href="/login" className="rounded-xl bg-emerald-600 px-4 py-2 font-bold text-white hover:bg-emerald-700">
                ورود / ثبت‌نام
              </Link>
            )}
          </nav>
        </div>

        {!isAdminArea && (
          <div className="flex items-center gap-1 overflow-x-auto pb-2 text-sm">
            {cats.map((c) => (
              <Link
                key={c.slug}
                href={`/products?category=${c.slug}`}
                className="whitespace-nowrap rounded-xl px-3 py-1.5 font-semibold text-slate-600 hover:bg-emerald-50 hover:text-emerald-700"
              >
                {c.name}
              </Link>
            ))}
            <Link href="/products?sort=price_asc" className="whitespace-nowrap rounded-xl px-3 py-1.5 font-semibold text-amber-600 hover:bg-amber-50">
              پیشنهاد اقساطی
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="mt-16 border-t border-slate-200 bg-white">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 text-sm text-slate-600 md:grid-cols-3">
        <div>
          <div className="mb-3 text-lg font-black text-slate-800">LEVINO</div>
          <p className="leading-7">
            فروشگاه هوشمند لوازم خانگی — فروش نقدی، اعتباری و اقساطی با مدیریت چندتأمین‌کننده‌ای،
            تاریخچه قیمت و مقایسه بازار.
          </p>
        </div>
        <div>
          <div className="mb-3 font-bold text-slate-800">دسترسی سریع</div>
          <ul className="space-y-2">
            <li><Link href="/products" className="hover:text-emerald-700">همه محصولات</Link></li>
            <li><Link href="/orders" className="hover:text-emerald-700">پیگیری سفارش‌ها</Link></li>
            <li><Link href="/products?category=split-cooler" className="hover:text-emerald-700">کولر گازی اقساطی</Link></li>
          </ul>
        </div>
        <div>
          <div className="mb-3 font-bold text-slate-800">اعتماد و ضمانت</div>
          <ul className="space-y-2">
            <li>ضمانت رسمی کالاها</li>
            <li>پرداخت امن از طریق درگاه‌های مجاز</li>
            <li>پشتیبانی نصب و خدمات پس از فروش</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-slate-100 py-4 text-center text-xs text-slate-400">
        نسخه MVP — پیاده‌سازی بر اساس سند جامع طراحی فروشگاه هوشمند لوازم خانگی (نسخه ۱.۰)
      </div>
    </footer>
  );
}

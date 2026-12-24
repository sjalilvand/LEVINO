"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

const NAV = [
  ["/admin", "داشبورد"],
  ["/admin/products", "محصولات"],
  ["/admin/categories", "دسته‌ها و ویژگی‌ها"],
  ["/admin/orders", "سفارش‌ها"],
  ["/admin/payments", "پرداخت‌ها"],
  ["/admin/gateway", "درگاه و اتصالات"],
  ["/admin/credit", "اعتبار و اقساط"],
  ["/admin/imports", "ورود گروهی CSV"],
  ["/admin/suppliers", "تأمین‌کنندگان"],
  ["/admin/returns", "مرجوعی‌ها"],
  ["/admin/coupons", "کد تخفیف"],
  ["/admin/reviews", "نظرات مشتریان"],
  ["/admin/chat", "گفتگو با مشتریان"],
  ["/admin/reports", "گزارش‌ها و تسویه"],
  ["/admin/external-sources", "منابع بیرونی"],
  ["/admin/audit", "ممیزی"],
  ["/admin/users", "کاربران و نقش‌ها"],
] as const;

const ROLE_LABELS: Record<string, string> = {
  ADMIN: "مدیر کل", CATALOG: "مدیر کاتالوگ", SUPPLIER: "کاربر کارخانه",
  FINANCE: "کارشناس مالی", WAREHOUSE: "انبار/ارسال", SUPPORT: "پشتیبانی",
  ORG_ADMIN: "مدیر سازمانی", OBSERVER: "ناظر", CUSTOMER: "مشتری",
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<{ id: string; phone: string; name: string | null; role: string } | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    fetch("/api/v1/auth/me")
      .then((r) => r.json())
      .then((d) => {
        const u = d?.data?.user;
        if (!u || u.role === "CUSTOMER") {
          router.replace(`/login?next=${encodeURIComponent(pathname ?? "/admin")}`);
        } else {
          setUser(u);
          setReady(true);
        }
      })
      .catch(() => router.replace("/login?next=/admin"));
  }, [router, pathname]);

  if (!ready) {
    return <div className="grid min-h-screen place-items-center text-slate-400">در حال بررسی دسترسی…</div>;
  }

  const nav = NAV.filter(([href]) => {
    if (user?.role === "SUPPLIER") {
      return ["/admin", "/admin/products", "/admin/orders", "/admin/imports", "/admin/audit"].includes(href);
    }
    if (user?.role === "OBSERVER") return true; // فقط‌خواندنی در سطح API اعمال می‌شود
    if (user?.role === "FINANCE") {
      return ["/admin", "/admin/orders", "/admin/payments", "/admin/credit", "/admin/reports", "/admin/returns", "/admin/audit"].includes(href);
    }
    return true;
  });

  return (
    <div className="flex min-h-screen bg-slate-100">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-l border-slate-200 bg-white lg:flex">
        <div className="flex items-center gap-2 border-b border-slate-100 p-4">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-slate-900 text-sm font-black text-white">L</span>
          <div>
            <div className="text-sm font-black text-slate-800">پنل LEVINO</div>
            <div className="text-[11px] text-slate-400">{ROLE_LABELS[user?.role ?? ""]}</div>
          </div>
        </div>
        <nav className="flex-1 overflow-y-auto p-3 text-sm">
          {nav.map(([href, label]) => {
            const active = href === "/admin" ? pathname === "/admin" : pathname?.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={`mb-1 block rounded-xl px-3 py-2 font-semibold transition ${active ? "bg-emerald-600 text-white" : "text-slate-600 hover:bg-slate-100"}`}
              >
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-slate-100 p-4 text-xs text-slate-400">
          <Link href="/" className="mb-2 block font-bold text-emerald-700 hover:underline">← بازگشت به فروشگاه</Link>
          {user?.phone} — دسترسی مبتنی بر نقش (RBAC)
        </div>
      </aside>
      <div className="flex-1 overflow-x-hidden">
        <div className="border-b border-slate-200 bg-white p-4 lg:hidden">
          <div className="flex items-center justify-between">
            <Link href="/admin" className="font-black text-slate-800">پنل LEVINO</Link>
            <Link href="/" className="text-sm font-bold text-emerald-700">فروشگاه ←</Link>
          </div>
          <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
            {nav.map(([href, label]) => (
              <Link key={href} href={href} className="whitespace-nowrap rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600">
                {label}
              </Link>
            ))}
          </div>
        </div>
        <main className="p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import qrcode from "qrcode-generator";
import { PUBLIC_SITE_URL, SUPPORT_PHONE } from "@/lib/site";

type SessionUser = { id: string; phone: string; name: string | null; role: string } | null;

// ─── آیکون‌های SVG ─────────────────────────────────────────
export function Icon({ d, className = "h-5 w-5" }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d={d} />
    </svg>
  );
}
const ICONS = {
  menu: "M4 6h16M4 12h16M4 18h16",
  close: "M6 6l12 12M18 6L6 18",
  search: "M21 21l-4.35-4.35M11 19a8 8 0 1 1 0-16 8 8 0 0 1 0 16z",
  cart: "M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.29 2.29A1 1 0 0 0 5.41 17H17M9 20a1 1 0 1 1-2 0 1 1 0 0 1 2 0zm8 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0z",
  home: "M3 10.5L12 3l9 7.5M5 9.7V21h5v-6h4v6h5V9.7",
  grid: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  user: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  phone: "M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.13 1 .36 1.96.7 2.9a2 2 0 0 1-.45 2.1L8.1 10a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.45c.94.34 1.9.57 2.9.7a2 2 0 0 1 1.7 2.05z",
  qr: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v2h-2zM14 18h2v2h-2zM18 18h2v2h-2z",
  bell: "M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0",
  chat: "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z",
  wallet: "M21 12V7H5a2 2 0 0 1 0-4h14v4M3 5v14a2 2 0 0 0 2 2h16v-5M18 12a2 2 0 0 0 0 4h4v-4z",
  gift: "M20 12v10H4V12M2 7h20v5H2zM12 22V7M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z",
};

// ─── QR کد ─────────────────────────────────────────────────
export function QrCodeBox({ url, size = 4, className = "" }: { url: string; size?: number; className?: string }) {
  const [svg, setSvg] = useState<string>("");
  useEffect(() => {
    try {
      const qr = qrcode(0, "M");
      qr.addData(url);
      qr.make();
      setSvg(qr.createSvgTag({ cellSize: size, margin: 1, scalable: true }));
    } catch {
      setSvg("");
    }
  }, [url, size]);
  return <div className={`qr-frame ${className}`} dangerouslySetInnerHTML={{ __html: svg }} />;
}

export function QrModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={onClose} />
      <div className="fade-up relative w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-2xl">
        <button onClick={onClose} className="absolute left-4 top-4 grid h-9 w-9 place-items-center rounded-xl bg-slate-100 text-slate-500 hover:bg-slate-200">
          <Icon d={ICONS.close} className="h-4 w-4" />
        </button>
        <div className="mx-auto mb-4 mt-2 w-fit">
          <QrCodeBox url={PUBLIC_SITE_URL} size={6} />
        </div>
        <h3 className="text-lg font-black text-slate-900">نسخه موبایل LEVINO</h3>
        <p className="mt-2 text-sm leading-7 text-slate-500">
          دوربین گوشی را روی کد بگیرید تا فروشگاه روی موبایل شما باز شود.
        </p>
        <div dir="ltr" className="mt-3 truncate rounded-xl bg-slate-50 px-3 py-2 text-xs text-indigo-600">
          {PUBLIC_SITE_URL}
        </div>
        <Link href="/" className="btn-soft mt-5 w-full">ادامه خرید در همین نسخه</Link>
      </div>
    </div>
  );
}

function QrFloating() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="card-hover fixed bottom-5 left-5 z-40 hidden w-32 flex-col items-center gap-2 rounded-3xl bg-white p-3 shadow-xl lg:flex"
        title="نسخه موبایل — اسکن کنید"
      >
        <QrCodeBox url={PUBLIC_SITE_URL} size={3} className="w-full" />
        <span className="flex items-center gap-1 text-[11px] font-bold text-indigo-600">
          <Icon d={ICONS.qr} className="h-3.5 w-3.5" />
          نسخه موبایل
        </span>
      </button>
      <QrModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}

// ─── زنگ اعلان‌ها ──────────────────────────────────────────
function NotificationBell() {
  const [unread, setUnread] = useState(0);
  const [user, setUser] = useState<SessionUser>(null);

  useEffect(() => {
    let alive = true;
    async function poll() {
      try {
        const me = await fetch("/api/v1/auth/me").then((r) => r.json());
        if (!alive) return;
        setUser(me?.data?.user ?? null);
        if (me?.data?.user) {
          const n = await fetch("/api/v1/me/notifications?limit=1").then((r) => r.json());
          if (alive) setUnread(n?.data?.unread ?? 0);
        } else setUnread(0);
      } catch { /* بیت‌صدا */ }
    }
    poll();
    const t = setInterval(poll, 30000);
    return () => { alive = false; clearInterval(t); };
  }, []);

  if (!user) return null;
  return (
    <Link
      href="/account/notifications"
      className="relative grid h-11 w-11 place-items-center rounded-2xl border border-slate-200 bg-white text-slate-600 transition hover:border-indigo-300 hover:text-indigo-600"
      title="اعلان‌ها"
    >
      <Icon d={ICONS.bell} />
      {unread > 0 && (
        <span className="absolute -top-1.5 -left-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-black text-white shadow">
          {new Intl.NumberFormat("fa-IR").format(unread)}
        </span>
      )}
    </Link>
  );
}

// ─── هدر ───────────────────────────────────────────────────
export function Header() {
  const [user, setUser] = useState<SessionUser>(null);
  const [cartCount, setCartCount] = useState(0);
  const [cats, setCats] = useState<{ slug: string; name: string; icon: string | null }[]>([]);
  const [q, setQ] = useState("");
  const [drawer, setDrawer] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const isAdminArea = pathname?.startsWith("/admin");

  useEffect(() => {
    fetch("/api/v1/auth/me").then((r) => r.json()).then((d) => setUser(d?.data?.user ?? null)).catch(() => {});
    fetch("/api/v1/carts/current").then((r) => r.json()).then((d) => setCartCount(d?.data?.count ?? 0)).catch(() => {});
    fetch("/api/v1/categories")
      .then((r) => r.json())
      .then((d) => setCats((d?.data?.categories ?? []).slice(0, 8)))
      .catch(() => {});
    setDrawer(false);
  }, [pathname]);

  async function logout() {
    await fetch("/api/v1/auth/logout", { method: "POST" });
    router.refresh();
    window.location.href = "/";
  }

  function search(e: React.FormEvent) {
    e.preventDefault();
    router.push(`/products?q=${encodeURIComponent(q)}`);
    setDrawer(false);
  }

  const cartBadge =
    cartCount > 0 ? (
      <span className="absolute -top-1.5 -left-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-gradient-to-l from-rose-600 to-orange-500 px-1 text-[10px] font-black text-white shadow">
        {new Intl.NumberFormat("fa-IR").format(cartCount)}
      </span>
    ) : null;

  return (
    <>
      <header className="glass sticky top-0 z-50">
        {/* نوار بالایی */}
        <div className="grad-band hidden text-white sm:block">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-1.5 text-[11px] font-semibold">
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1.5" dir="rtl">
                <Icon d={ICONS.phone} className="h-3.5 w-3.5" />
                پشتیبانی: <span dir="ltr" className="font-black">{SUPPORT_PHONE}</span>
              </span>
              <span className="hidden md:inline">خرید اقساطی تا ۱۸ ماه — تأیید سریع</span>
            </div>
            <div className="flex items-center gap-4">
              <Link href="/installment" className="hover:underline">راهنمای خرید اقساطی</Link>
              <Link href="/orders" className="hover:underline">پیگیری سفارش</Link>
              <Link href="/compare" className="hover:underline">مقایسه</Link>
            </div>
          </div>
        </div>

        <div className="mx-auto max-w-7xl px-4">
          <div className="flex items-center gap-3 py-3">
            {/* لوگو */}
            <Link href="/" className="flex shrink-0 items-center gap-2.5">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-500 text-xl font-black text-white shadow-lg shadow-indigo-600/30">L</span>
              <span className="hidden sm:block">
                <span className="block text-lg font-black leading-5 tracking-tight text-slate-900">LEVINO</span>
                <span className="block text-[10px] font-semibold text-slate-400">فروشگاه هوشمند لوازم خانگی</span>
              </span>
            </Link>

            {/* جست‌وجو */}
            {!isAdminArea && (
              <form onSubmit={search} className="relative mx-2 hidden flex-1 md:block">
                <input
                  className="input pr-11"
                  placeholder="جست‌وجوی محصول… مثلاً یخچال ساید بای ساید"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                />
                <button type="submit" className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-xl bg-indigo-50 text-indigo-600 hover:bg-indigo-100">
                  <Icon d={ICONS.search} className="h-4 w-4" />
                </button>
              </form>
            )}

            {/* اکشن‌ها */}
            <nav className="mr-auto flex items-center gap-2">
              {!isAdminArea && (
                <>
                  <NotificationBell />
                  <Link
                    href="/account/chat"
                    className="hidden h-11 w-11 place-items-center rounded-2xl border border-slate-200 bg-white text-slate-600 transition hover:border-indigo-300 hover:text-indigo-600 sm:grid"
                    title="گفتگو با پشتیبانی"
                  >
                    <Icon d={ICONS.chat} />
                  </Link>
                </>
              )}
              {!isAdminArea && (
                <Link href="/cart" className="relative grid h-11 w-11 place-items-center rounded-2xl border border-slate-200 bg-white text-slate-600 transition hover:border-indigo-300 hover:text-indigo-600">
                  <Icon d={ICONS.cart} />
                  {cartBadge}
                </Link>
              )}
              {user ? (
                <div className="flex items-center gap-2">
                  {user.role !== "CUSTOMER" && (
                    <Link href="/admin" className="hidden rounded-2xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white shadow hover:bg-slate-800 md:inline-flex">
                      پنل مدیریت
                    </Link>
                  )}
                  <Link href="/orders" className="hidden items-center gap-2 rounded-2xl bg-indigo-50 px-4 py-2.5 text-xs font-bold text-indigo-700 sm:inline-flex">
                    <Icon d={ICONS.user} className="h-4 w-4" />
                    {user.name ?? user.phone}
                  </Link>
                  <button onClick={logout} className="hidden rounded-2xl px-3 py-2.5 text-xs font-bold text-rose-600 hover:bg-rose-50 md:inline-flex">
                    خروج
                  </button>
                </div>
              ) : (
                <Link href="/login" className="btn-primary px-4 py-2.5 text-xs md:text-sm">
                  ورود / ثبت‌نام
                </Link>
              )}
              <button
                onClick={() => setDrawer(true)}
                className="grid h-11 w-11 place-items-center rounded-2xl border border-slate-200 bg-white text-slate-600 lg:hidden"
                aria-label="منو"
              >
                <Icon d={ICONS.menu} />
              </button>
            </nav>
          </div>

          {/* ردیف دسته‌ها */}
          {!isAdminArea && (
            <div className="no-scrollbar hidden items-center gap-1 overflow-x-auto pb-2.5 text-sm lg:flex">
              {cats.map((c) => (
                <Link
                  key={c.slug}
                  href={`/products?category=${c.slug}`}
                  className="whitespace-nowrap rounded-xl px-3.5 py-1.5 font-bold text-slate-600 transition hover:bg-indigo-50 hover:text-indigo-700"
                >
                  {c.name}
                </Link>
              ))}
              <span className="mx-1 h-4 w-px bg-slate-200" />
              <Link href="/products?sort=price_desc" className="whitespace-nowrap rounded-xl bg-violet-50 px-3.5 py-1.5 font-bold text-violet-700 transition hover:bg-violet-100">
                پیشنهاد اقساطی
              </Link>
              <Link href="/installment" className="whitespace-nowrap rounded-xl bg-amber-50 px-3.5 py-1.5 font-bold text-amber-700 transition hover:bg-amber-100">
                خرید اقساطی چطور است؟
              </Link>
            </div>
          )}
        </div>
      </header>

      {/* کشوی منوی موبایل */}
      {drawer && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <div className="absolute inset-0 bg-slate-950/50 backdrop-blur-sm" onClick={() => setDrawer(false)} />
          <div className="fade-up absolute inset-y-0 right-0 w-[300px] max-w-[86vw] overflow-y-auto bg-white p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <span className="flex items-center gap-2">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-base font-black text-white">L</span>
                <span className="font-black text-slate-900">LEVINO</span>
              </span>
              <button onClick={() => setDrawer(false)} className="grid h-9 w-9 place-items-center rounded-xl bg-slate-100 text-slate-500">
                <Icon d={ICONS.close} className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={search} className="relative mb-5">
              <input className="input pr-10" placeholder="جست‌وجوی محصول…" value={q} onChange={(e) => setQ(e.target.value)} />
              <button type="submit" className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-lg bg-indigo-50 text-indigo-600">
                <Icon d={ICONS.search} className="h-3.5 w-3.5" />
              </button>
            </form>

            <div className="mb-2 text-xs font-black text-slate-400">دسته‌ها</div>
            <div className="mb-5 space-y-1">
              {cats.map((c) => (
                <Link key={c.slug} href={`/products?category=${c.slug}`} className="block rounded-xl px-3 py-2.5 text-sm font-bold text-slate-700 hover:bg-indigo-50 hover:text-indigo-700">
                  {c.name}
                </Link>
              ))}
            </div>

            <div className="mb-2 text-xs font-black text-slate-400">حساب کاربری</div>
            <div className="mb-5 space-y-1">
              <Link href="/account/notifications" className="block rounded-xl px-3 py-2.5 text-sm font-bold text-slate-700 hover:bg-indigo-50 hover:text-indigo-700">اعلان‌ها و پیام‌ها</Link>
              <Link href="/account/chat" className="block rounded-xl px-3 py-2.5 text-sm font-bold text-slate-700 hover:bg-indigo-50 hover:text-indigo-700">گفتگو با پشتیبانی</Link>
              <Link href="/account/wallet" className="block rounded-xl px-3 py-2.5 text-sm font-bold text-slate-700 hover:bg-indigo-50 hover:text-indigo-700">کیف پول من</Link>
              <Link href="/account/loyalty" className="block rounded-xl px-3 py-2.5 text-sm font-bold text-slate-700 hover:bg-indigo-50 hover:text-indigo-700">باشگاه مشتریان (امتیازها)</Link>
              <Link href="/orders" className="block rounded-xl px-3 py-2.5 text-sm font-bold text-slate-700 hover:bg-indigo-50 hover:text-indigo-700">سفارش‌های من</Link>
            </div>

            <div className="mb-2 text-xs font-black text-slate-400">خدمات</div>
            <div className="space-y-1">
              <Link href="/installment" className="block rounded-xl bg-amber-50 px-3 py-2.5 text-sm font-bold text-amber-700">راهنمای خرید اقساطی</Link>
              <Link href="/products?sort=price_desc" className="block rounded-xl bg-violet-50 px-3 py-2.5 text-sm font-bold text-violet-700">پیشنهاد اقساطی</Link>
              <Link href="/compare" className="block rounded-xl px-3 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50">مقایسه محصولات</Link>
              <Link href="/orders" className="block rounded-xl px-3 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50">پیگیری سفارش‌ها</Link>
              {user?.role !== "CUSTOMER" && user && (
                <Link href="/admin" className="block rounded-xl bg-slate-900 px-3 py-2.5 text-sm font-bold text-white">پنل مدیریت</Link>
              )}
            </div>

            <div className="mt-5 border-t border-slate-100 pt-4">
              {user ? (
                <button onClick={logout} className="btn-outline w-full text-rose-600">
                  خروج از حساب ({user.name ?? user.phone})
                </button>
              ) : (
                <Link href="/login" className="btn-primary w-full">ورود / ثبت‌نام</Link>
              )}
              <div className="mt-3 flex items-center justify-center gap-2 text-[11px] text-slate-400" dir="rtl">
                <Icon d={ICONS.phone} className="h-3.5 w-3.5" />
                پشتیبانی: <span dir="ltr" className="font-bold">{SUPPORT_PHONE}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* نوار پایین موبایل */}
      {!isAdminArea && (
        <nav className="glass fixed inset-x-0 bottom-0 z-50 grid grid-cols-4 border-t md:hidden">
          {([
            { href: "/", label: "خانه", icon: ICONS.home },
            { href: "/products", label: "محصولات", icon: ICONS.grid },
            { href: "/cart", label: "سبد خرید", icon: ICONS.cart, badge: cartCount },
            user ? { href: "/orders", label: "سفارش‌ها", icon: ICONS.user } : { href: "/login", label: "ورود", icon: ICONS.user },
          ] as { href: string; label: string; icon: string; badge?: number }[]).map((it) => (
            <Link
              key={it.label}
              href={it.href}
              className={`relative flex flex-col items-center gap-1 py-2.5 text-[10px] font-bold ${pathname === it.href ? "text-indigo-600" : "text-slate-500"}`}
            >
              <Icon d={it.icon} className="h-5 w-5" />
              {it.label}
              {(it.badge ?? 0) > 0 && (
                <span className="absolute right-1/2 top-1 grid h-4 min-w-4 translate-x-6 place-items-center rounded-full bg-rose-500 px-1 text-[9px] text-white">
                  {new Intl.NumberFormat("fa-IR").format(it.badge ?? 0)}
                </span>
              )}
            </Link>
          ))}
        </nav>
      )}

      {!isAdminArea && <QrFloating />}
    </>
  );
}

// ─── فوتر ──────────────────────────────────────────────────
export function Footer() {
  return (
    <footer className="mt-16 bg-slate-950 text-slate-300">
      <div className="grad-band h-1.5 w-full" />
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 text-sm md:grid-cols-2 lg:grid-cols-4">
        <div>
          <div className="mb-3 flex items-center gap-2.5">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-500 text-lg font-black text-white">L</span>
            <span className="text-lg font-black text-white">LEVINO</span>
          </div>
          <p className="leading-7 text-slate-400">
            فروشگاه هوشمند لوازم خانگی — خرید نقدی، اعتباری و اقساطی با قیمت شفاف،
            مقایسه بازار و پیش‌نمایش آنی مبلغ اقساط.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {["پرداخت امن", "ضمانت اصالت کالا", "پشتیبانی نصب"].map((t) => (
              <span key={t} className="rounded-full bg-white/5 px-3 py-1 text-[11px] font-bold text-slate-300 ring-1 ring-white/10">{t}</span>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-3 font-black text-white">دسترسی سریع</div>
          <ul className="space-y-2.5">
            <li><Link href="/products" className="text-slate-400 hover:text-indigo-300">همه محصولات</Link></li>
            <li><Link href="/products?sort=price_desc" className="text-slate-400 hover:text-indigo-300">کالاهای اقساطی</Link></li>
            <li><Link href="/compare" className="text-slate-400 hover:text-indigo-300">مقایسه محصولات</Link></li>
            <li><Link href="/orders" className="text-slate-400 hover:text-indigo-300">پیگیری سفارش‌ها</Link></li>
          </ul>
        </div>

        <div>
          <div className="mb-3 font-black text-white">خدمات و راهنما</div>
          <ul className="space-y-2.5">
            <li><Link href="/installment" className="font-bold text-amber-300 hover:text-amber-200">راهنمای خرید اقساطی در ۴ گام</Link></li>
            <li><Link href="/login" className="text-slate-400 hover:text-indigo-300">ورود / ثبت‌نام</Link></li>
            <li className="flex items-center gap-2 text-slate-400">
              <Icon d={ICONS.phone} className="h-4 w-4" />
              پشتیبانی: <span dir="ltr" className="font-bold text-slate-200">{SUPPORT_PHONE}</span>
            </li>
            <li className="text-slate-500 text-xs leading-6">پاسخ‌گویی در ساعات اداری — پشتیبانی آنلاین از طریق حساب کاربری</li>
          </ul>
        </div>

        <div className="flex flex-col items-center md:items-start">
          <div className="mb-3 font-black text-white">نسخه موبایل</div>
          <div className="rounded-3xl bg-white/5 p-4 ring-1 ring-white/10">
            <QrCodeBox url={PUBLIC_SITE_URL} size={4} />
            <div className="mt-3 text-center md:text-right">
              <div className="text-xs font-bold text-slate-200">با دوربین گوشی اسکن کنید</div>
              <div dir="ltr" className="mt-1 text-[10px] text-indigo-300">{PUBLIC_SITE_URL}</div>
            </div>
          </div>
        </div>
      </div>
      <div className="border-t border-white/5 py-4 text-center text-xs text-slate-500">
        LEVINO — سامانه فروشگاه هوشمند لوازم خانگی | نسخه ۱.۳.۱ — با قابلیت‌های الهام‌گرفته از دیجی‌کالا، ترب و باسلام
      </div>
    </footer>
  );
}

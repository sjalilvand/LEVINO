import { Header, Footer } from "@/components/chrome";

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 md:py-8">{children}</main>
      <Footer />
      {/* فاصله برای نوار پایین موبایل */}
      <div className="h-[76px] md:hidden" />
    </div>
  );
}

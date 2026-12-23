import Link from "next/link";
import { InstallmentSteps } from "@/components/ui";

export const metadata = { title: "راهنمای خرید اقساطی — LEVINO" };

const FAQ = [
  {
    q: "خرید اقساطی دقیقاً چطور انجام می‌شود؟",
    a: "کالای واجد شرایط را انتخاب می‌کنید؛ طرح‌های اقساط (پیش‌پرداخت، تعداد اقساط و کارمزد) در صفحه کالا نمایش داده می‌شود. با انتخاب طرح و مدت، مبلغ پیش‌پرداخت و هر قسط به‌صورت آنی محاسبه می‌شود. پس از ثبت درخواست، آن برای بررسی به شریک اعتباری ارسال می‌شود و پس از تأیید، کالا ارسال و جدول اقساط شما صادر می‌گردد.",
  },
  {
    q: "وضعیت درخواست من را کجا ببینم؟",
    a: "در بخش «سفارش‌های من» وضعیت هر سفارش به‌صورت زنده به‌روز می‌شود: از «ارسال به شریک» تا «در حال بررسی» و سپس «تأیید‌شده» یا «نیازمند اقدام مشتری». همه مراحل شفاف و قابل پیگیری است.",
  },
  {
    q: "مبلغ هر قسط چطور محاسبه می‌شود؟",
    a: "مبلغ اعتبار (قیمت کالا منهای پیش‌پرداخت) به‌علاوه کارمزد طرح شریک، بر تعداد اقساط تقسیم می‌شود؛ قسط آخر با تعدیل دقیق محاسبه می‌شود تا هیچ مبلغ اضافه‌ای باقی نماند. همه این محاسبه پیش از ثبت سفارش به شما نمایش داده می‌شود.",
  },
  {
    q: "الان می‌توانم واقعاً اقساطی خرید کنم؟",
    a: "در نسخه پایلوت فعلی، کل مسیر خرید اقساطی به‌صورت شبیه‌سازی فعال است تا شما با تجربه کامل خرید آشنا شوید؛ پس از عقد قرارداد فروشگاه با شریک اعتباری، همان مسیر با بررسی واقعی و رسمی انجام می‌شود.",
  },
  {
    q: "اگر درخواست من تأیید نشود چه می‌شود؟",
    a: "هیچ تعهدی برای شما ایجاد نمی‌شود و کالای رزروشده آزاد می‌گردد. در صورت نیاز به اقدام از سوی شما (مثلاً تکمیل اطلاعات)، وضعیت سفارش «نیازمند اقدام مشتری» می‌شود و در همان صفحه راهنمایی می‌شوید.",
  },
];

export default function InstallmentGuidePage() {
  return (
    <div className="space-y-10">
      {/* هیرو */}
      <section className="hero-mesh fade-up relative overflow-hidden rounded-[2rem] p-8 text-white shadow-2xl shadow-indigo-900/30 md:p-12">
        <div className="hero-dots absolute inset-0" />
        <div className="relative max-w-3xl">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-xs font-bold ring-1 ring-white/20">
            راهنمای جامع
          </div>
          <h1 className="text-2xl font-black leading-relaxed md:text-4xl md:leading-[1.7]">
            خرید اقساطی در
            <span className="mx-2 rounded-2xl bg-gradient-to-l from-amber-400 to-orange-400 px-3 py-0.5 text-slate-900">۴ گام</span>
            ساده و شفاف
          </h1>
          <p className="mt-4 leading-8 text-indigo-100">
            از انتخاب کالا تا تحویل و پرداخت اقساط — همه‌چیز را همین‌جا ببینید.
            مبلغ هر قسط را پیش از ثبت سفارش به‌صورت آنی می‌بینید و وضعیت درخواست را لحظه‌به‌لحظه پیگیری می‌کنید.
          </p>
          <Link href="/products?sort=price_desc" className="mt-6 inline-flex rounded-2xl bg-white px-7 py-3 font-black text-indigo-700 shadow-lg transition hover:bg-indigo-50">
            دیدن کالاهای اقساطی
          </Link>
        </div>
      </section>

      {/* ۴ گام */}
      <section>
        <h2 className="mb-5 text-xl font-black text-slate-900">مراحل خرید اقساطی</h2>
        <InstallmentSteps />
      </section>

      {/* شرایط کلی */}
      <section className="grid gap-4 md:grid-cols-3">
        {[
          { t: "پیش‌پرداخت", d: "از ۲۰٪ قیمت کالا — بر اساس طرح انتخابی شریک اعتباری" },
          { t: "مدت اقساط", d: "گزینه‌های مختلف از کوتاه‌مدت تا ۱۸ ماه، بسته به طرح و مبلغ کالا" },
          { t: "کارمزد شفاف", d: "کارمزد طرح پیش از ثبت سفارش نمایش داده می‌شود؛ مبلغ قسط آخر با تعدیل دقیق محاسبه می‌شود" },
        ].map((c) => (
          <div key={c.t} className="card p-6">
            <div className="text-sm font-black text-indigo-600">{c.t}</div>
            <p className="mt-2 text-[13px] leading-7 text-slate-500">{c.d}</p>
          </div>
        ))}
      </section>

      {/* پرسش‌های متداول */}
      <section>
        <h2 className="mb-5 text-xl font-black text-slate-900">پرسش‌های متداول</h2>
        <div className="space-y-3">
          {FAQ.map((f) => (
            <details key={f.q} className="card group p-5 open:shadow-lg">
              <summary className="flex cursor-pointer items-center justify-between text-sm font-black text-slate-800 marker:hidden">
                {f.q}
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-indigo-50 text-indigo-600 transition group-open:rotate-45">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-4 w-4"><path d="M12 5v14M5 12h14" /></svg>
                </span>
              </summary>
              <p className="mt-3 border-t border-slate-100 pt-3 text-[13px] leading-7 text-slate-500">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="rounded-[2rem] bg-gradient-to-l from-indigo-600 to-violet-600 p-8 text-center text-white shadow-xl shadow-indigo-600/30 md:p-10">
        <h3 className="text-xl font-black md:text-2xl">آماده خرید اقساطی هستید؟</h3>
        <p className="mx-auto mt-2 max-w-xl leading-7 text-indigo-100">
          کالای موردنظر را انتخاب کنید و همان‌جا طرح و مبلغ اقساط را ببینید.
        </p>
        <Link href="/products" className="mt-5 inline-flex rounded-2xl bg-white px-8 py-3 font-black text-indigo-700 shadow-lg transition hover:bg-indigo-50">
          رفتن به فروشگاه
        </Link>
      </section>
    </div>
  );
}

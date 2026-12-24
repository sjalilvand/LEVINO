/**
 * LEVINO — محتوای نمونه idempotent (پس از هر استقرار اجرا می‌شود)
 * فقط موارد «نمونه» را در صورت نبود می‌سازد؛ هیچ داده واقعی را تغییر نمی‌دهد:
 *  - کد تخفیف خوش‌آمدگویی WELCOME10 (۱۰٪ با سقف)
 *  - چند نظر نمونه تأییدشده برای محصولات پرتکرار (فقط اگر محصول هیچ نظری ندارد)
 */
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();
const T = (toman: number) => BigInt(Math.round(toman * 10));

async function ensureCoupon() {
  const code = "WELCOME10";
  const existing = await db.coupon.findUnique({ where: { code } });
  if (existing) return;
  await db.coupon.create({
    data: {
      code,
      type: "PERCENT",
      value: 10,
      minCart: T(1_000_000),
      maxDiscount: T(2_000_000),
      usageLimit: 1000,
      active: true,
      source: "CAMPAIGN",
    },
  });
  console.log("✔ کد تخفیف نمونه WELCOME10 ساخته شد (۱۰٪ — سقف ۲ میلیون تومان)");
}

const SAMPLE_REVIEWS: { sku: string; authorName: string; overall: number; quality: number; value: number; ease: number; body: string }[] = [
  {
    sku: "WM-400", authorName: "سارا محمدی", overall: 5, quality: 5, value: 4, ease: 5,
    body: "بعد از یک ماه استفاده، کاملاً راضی‌ام. موتورش خیلی بی‌صداست و برنامه شبانه‌رانی واقعاً کمک می‌کند برق کمتری مصرف شود. بسته‌بندی و ارسال هم تمیز بود.",
  },
  {
    sku: "WM-400", authorName: "رضا کریمی", overall: 4, quality: 4, value: 4, ease: 4,
    body: "کیفیت ساخت خوبه و ظرفیتش برای خانواده چهارنفره مناسبه. فقط دفترچه راهنما بیشتر بخش‌هاش انگلیسیه؛ ولی پشتیبانی فروشگاه سریع راهنمایی کرد.",
  },
  {
    sku: "TV-200", authorName: "مهدی احمدی", overall: 5, quality: 5, value: 5, ease: 4,
    body: "رنگ‌ها خیلی طبیعی‌اند و اپلیکیشن همراه راحت نصب شد. خرید اقساطی هم بدون دردسر انجام شد؛ قسط‌ها دقیقاً مطابق جدولی بود که در سایت دیدم.",
  },
  {
    sku: "AC-500", authorName: "نرگس حیدری", overall: 4, quality: 4, value: 5, ease: 5,
    body: "سرمای اتاق ۲۵ متری رو خیلی سریع درمیاره و ریموت ساده‌ای داره. نصاب وقت‌گیری کرد و کار نصب تمیز انجام شد.",
  },
  {
    sku: "MW-110", authorName: "علی صفری", overall: 4, quality: 5, value: 4, ease: 5,
    body: "مایکروویو سبک و جمع‌وجوریه برای آشپزخونه کوچیک. پخت مجدد غذا عالیه؛ فقط آبکش فلانی داخلش نمی‌شه گذاشت که طبیعیه.",
  },
];

async function ensureReviews() {
  let created = 0;
  const demoUser = await db.user.findFirst({ where: { role: "ADMIN" } });
  if (!demoUser) return;
  const sampleCustomer = await db.user.findFirst({ where: { phone: "09120000010" } });
  const user = sampleCustomer ?? demoUser;
  for (const s of SAMPLE_REVIEWS) {
    const p = await db.product.findUnique({ where: { sku: s.sku } });
    if (!p) continue;
    const hasAny = await db.review.count({ where: { productId: p.id } });
    if (hasAny > 0) continue; // محصول نظری دارد — دست نمی‌زنیم
    await db.review.upsert({
      where: { productId_userId: { productId: p.id, userId: user.id } },
      update: {},
      create: {
        productId: p.id,
        userId: user.id,
        quality: s.quality,
        value: s.value,
        ease: s.ease,
        overall: s.overall,
        body: s.body,
        isVerifiedBuyer: true,
        status: "APPROVED",
        approvedAt: new Date(),
        helpful: Math.floor(Math.random() * 6) + 2,
        notHelpful: 0,
      },
    });
    created++;
  }
  if (created > 0) console.log(`✔ ${created} نظر نمونه تأییدشده ساخته شد`);
}

async function main() {
  await ensureCoupon();
  await ensureReviews();
  console.log("محتوای نمونه بررسی/ایجاد شد (idempotent)");
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => db.$disconnect());

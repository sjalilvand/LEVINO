import { db } from "@/lib/db";
import { ok, err, readJson, ERR_NOT_FOUND } from "@/lib/api";
import { getSessionUser } from "@/lib/session";

export const runtime = "nodejs";

/** GET /api/v1/products/{id}/reviews — نظرات تأییدشده + آمار چندبعدی (دیجی‌کالا) */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const key = id.trim();
  const product = await db.product.findFirst({ where: { OR: [{ id: key }, { sku: key }] }, select: { id: true } });
  if (!product) return ERR_NOT_FOUND("محصول یافت نشد");

  const reviews = await db.review.findMany({
    where: { productId: product.id, status: "APPROVED" },
    include: { user: { select: { name: true, phone: true } }, votes: { select: { userId: true, helpful: true } } },
    orderBy: [{ isVerifiedBuyer: "desc" }, { helpful: "desc" }, { createdAt: "desc" }],
    take: 50,
  });

  const agg = await db.review.aggregate({
    where: { productId: product.id, status: "APPROVED" },
    _avg: { quality: true, value: true, ease: true, overall: true },
    _count: true,
  });

  const rows = await db.review.groupBy({
    by: ["overall"],
    where: { productId: product.id, status: "APPROVED" },
    _count: true,
  });
  const dist = [5, 4, 3, 2, 1].map((star) => ({
    star,
    count: rows.find((r) => r.overall === star)?._count ?? 0,
  }));

  const user = await getSessionUser();
  const maskName = (name: string | null, phone: string) => name?.trim() || `کاربر ${phone.slice(-4)}`;

  return ok({
    summary: {
      count: agg._count,
      avgOverall: agg._avg.overall ? Math.round(agg._avg.overall * 10) / 10 : 0,
      avgQuality: agg._avg.quality ? Math.round(agg._avg.quality * 10) / 10 : 0,
      avgValue: agg._avg.value ? Math.round(agg._avg.value * 10) / 10 : 0,
      avgEase: agg._avg.ease ? Math.round(agg._avg.ease * 10) / 10 : 0,
      distribution: dist,
    },
    reviews: reviews.map((r) => ({
      id: r.id,
      overall: r.overall,
      quality: r.quality,
      value: r.value,
      ease: r.ease,
      body: r.body,
      isVerifiedBuyer: r.isVerifiedBuyer,
      helpful: r.helpful,
      notHelpful: r.notHelpful,
      author: maskName(r.user.name, r.user.phone),
      createdAt: r.createdAt,
      myVote: user ? (r.votes.find((v) => v.userId === user.id)?.helpful ?? null) : null,
    })),
  });
}

type PostBody = { quality?: number; value?: number; ease?: number; body?: string };

/** POST /api/v1/products/{id}/reviews — ثبت نظر (وضعیت PENDING تا تعدیل مدیر) */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user) return err("UNAUTHORIZED", "برای ثبت نظر ابتدا وارد حساب شوید", 401);
  const key = id.trim();
  const product = await db.product.findFirst({ where: { OR: [{ id: key }, { sku: key }] }, select: { id: true } });
  if (!product) return ERR_NOT_FOUND("محصول یافت نشد");

  const body = await readJson<PostBody>(req);
  const clamp = (n: unknown) => Math.min(5, Math.max(1, Math.round(Number(n) || 0)));
  const quality = clamp(body?.quality);
  const value = clamp(body?.value);
  const ease = clamp(body?.ease);
  if (!quality || !value || !ease) return err("BAD_RATING", "امتیازها را انتخاب کنید");
  const text = (body?.body ?? "").trim();
  if (text.length < 10) return err("BAD_BODY", "متن نظر باید حداقل ۱۰ نویسه باشد");
  const overall = Math.round((quality + value + ease) / 3);

  const existing = await db.review.findUnique({ where: { productId_userId: { productId: product.id, userId: user.id } } });
  if (existing) {
    if (existing.status === "REJECTED") {
      // امکان ویرایش نظر رد‌شده و ارسال دوباره برای بررسی
      const updated = await db.review.update({
        where: { id: existing.id },
        data: { quality, value, ease, overall, body: text, status: "PENDING" },
      });
      return ok({ review: { id: updated.id, status: updated.status }, message: "نظر ویرایش‌شده برای بررسی دوباره ثبت شد" });
    }
    return err("ALREADY_REVIEWED", "شما قبلاً برای این کالا نظر ثبت کرده‌اید", 409);
  }

  // خریدار واقعی؟ سفارش تحویل‌شده/تکمیل‌شده شامل این کالا
  const bought = await db.orderItem.findFirst({
    where: {
      productId: product.id,
      order: { userId: user.id, status: { in: ["DELIVERED", "COMPLETED"] } },
    },
  });

  const review = await db.review.create({
    data: {
      productId: product.id, userId: user.id,
      quality, value, ease, overall, body: text,
      isVerifiedBuyer: Boolean(bought),
      status: "PENDING",
    },
  });
  return ok({ review: { id: review.id, status: review.status }, message: "نظر شما ثبت شد و پس از تأیید مدیر نمایش داده می‌شود" });
}

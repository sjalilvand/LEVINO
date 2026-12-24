import { db } from "@/lib/db";
import { ok, err, readJson, ERR_NOT_FOUND } from "@/lib/api";
import { getSessionUser } from "@/lib/session";

export const runtime = "nodejs";

/**
 * POST /api/v1/reviews/{id}/vote — رأی مفید/نامفید (دیجی‌کالا)
 * رأی هر کاربر برای هر نظر یکتاست؛ رأی مجدد رأی قبلی را جایگزین و تکرار مجدد حذف می‌کند (toggle).
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user) return err("UNAUTHORIZED", "برای رأی دادن ابتدا وارد حساب شوید", 401);
  const review = await db.review.findUnique({ where: { id }, select: { id: true, userId: true, helpful: true, notHelpful: true } });
  if (!review) return ERR_NOT_FOUND("نظر یافت نشد");
  if (review.userId === user.id) return err("SELF_VOTE", "رأی دادن به نظر خودتان مجاز نیست", 409);

  const body = await readJson<{ helpful?: boolean }>(req);
  if (typeof body?.helpful !== "boolean") return err("BAD_REQUEST", "مقدار رأی نامعتبر است");

  const existing = await db.reviewVote.findUnique({ where: { reviewId_userId: { reviewId: review.id, userId: user.id } } });
  let helpful = review.helpful;
  let notHelpful = review.notHelpful;
  if (existing) {
    if (existing.helpful === body.helpful) {
      await db.reviewVote.delete({ where: { id: existing.id } });
      if (body.helpful) helpful = Math.max(0, helpful - 1);
      else notHelpful = Math.max(0, notHelpful - 1);
    } else {
      await db.reviewVote.update({ where: { id: existing.id }, data: { helpful: body.helpful } });
      if (body.helpful) { helpful += 1; notHelpful = Math.max(0, notHelpful - 1); }
      else { notHelpful += 1; helpful = Math.max(0, helpful - 1); }
    }
  } else {
    await db.reviewVote.create({ data: { reviewId: review.id, userId: user.id, helpful: body.helpful } });
    if (body.helpful) helpful += 1;
    else notHelpful += 1;
  }
  await db.review.update({ where: { id: review.id }, data: { helpful, notHelpful } });
  return ok({ helpful, notHelpful, myVote: body.helpful });
}

import { db } from "@/lib/db";
import { ok, err, readJson, ERR_NOT_FOUND } from "@/lib/api";
import { requireStaff, GUARD_FORBIDDEN } from "@/lib/guard";
import { logAudit } from "@/lib/audit";
import { notifyUser } from "@/lib/notify";
import { awardLoyaltyForReview } from "@/lib/loyalty";

export const runtime = "nodejs";

/** PATCH /api/v1/admin/reviews/{id} — تأیید/رد نظر + امتیاز باشگاه مشتریان هنگام تأیید */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  const { id } = await params;
  const review = await db.review.findUnique({
    where: { id },
    include: { product: { select: { sku: true, nameFa: true } } },
  });
  if (!review) return ERR_NOT_FOUND("نظر یافت نشد");

  const body = await readJson<{ status?: string }>(req);
  if (!["APPROVED", "REJECTED", "PENDING"].includes(body?.status ?? "")) return err("BAD_REQUEST", "وضعیت نامعتبر است");
  if (review.status === body?.status) return ok({ review: { id: review.id, status: review.status }, updated: 0 });

  const updated = await db.review.update({
    where: { id },
    data: { status: body!.status, approvedAt: body!.status === "APPROVED" ? new Date() : null },
  });
  await logAudit({ action: "REVIEW_MODERATE", entity: "review", entityId: id, before: { status: review.status }, after: { status: updated.status }, userId: user.id });

  if (updated.status === "APPROVED") {
    const pts = await awardLoyaltyForReview(review.id, review.userId);
    await notifyUser(
      review.userId, "REVIEW",
      "نظر شما منتشر شد",
      `نظر شما درباره «${review.product.nameFa}» تأیید و منتشر شد${pts > 0 ? ` — ${pts} امتیاز اضافه شد` : ""}.`,
      `/products/${review.product.sku}`
    );
  }
  return ok({ review: { id: updated.id, status: updated.status }, updated: 1 });
}

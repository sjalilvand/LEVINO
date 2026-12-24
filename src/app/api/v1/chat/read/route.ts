import { db } from "@/lib/db";
import { ok, err } from "@/lib/api";
import { getSessionUser } from "@/lib/session";

export const runtime = "nodejs";

/** POST /api/v1/chat/read — علامت‌گذاری پیام‌های فروشگاه به‌عنوان خوانده‌شده (سمت مشتری) */
export async function POST() {
  const user = await getSessionUser();
  if (!user) return err("UNAUTHORIZED", "ابتدا وارد حساب شوید", 401);
  const thread = await db.chatThread.findUnique({ where: { userId: user.id } });
  if (!thread) return ok({ done: true });
  await db.$transaction([
    db.chatMessage.updateMany({ where: { threadId: thread.id, senderRole: "STAFF", readAt: null }, data: { readAt: new Date() } }),
    db.chatThread.update({ where: { id: thread.id }, data: { unreadForUser: 0 } }),
  ]);
  return ok({ done: true });
}

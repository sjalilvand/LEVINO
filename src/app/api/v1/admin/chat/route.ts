import { db } from "@/lib/db";
import { ok, err, readJson } from "@/lib/api";
import { requireStaff, GUARD_FORBIDDEN } from "@/lib/guard";
import { notifyUser } from "@/lib/notify";

export const runtime = "nodejs";

/** GET /api/v1/admin/chat — فهرست گفتگوهای مشتریان (صندوق ورودی پشتیبانی) */
export async function GET() {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  const threads = await db.chatThread.findMany({
    include: {
      user: { select: { id: true, name: true, phone: true } },
      messages: { orderBy: { createdAt: "desc" }, take: 1 },
    },
    orderBy: { lastMessageAt: "desc" },
    take: 100,
  });
  const totalUnread = threads.reduce((a, t) => a + t.unreadForStaff, 0);
  return ok({
    totalUnread,
    threads: threads.map((t) => ({
      id: t.id,
      status: t.status,
      unreadForStaff: t.unreadForStaff,
      lastMessageAt: t.lastMessageAt,
      user: { id: t.user.id, name: t.user.name, phone: t.user.phone },
      lastMessage: t.messages[0]
        ? { body: t.messages[0].body, senderRole: t.messages[0].senderRole, createdAt: t.messages[0].createdAt }
        : null,
    })),
  });
}

/** POST — شروع گفتگو از سمت پشتیبانی برای کاربر خاص {userId, body} */
export async function POST(req: Request) {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  const body = await readJson<{ userId?: string; body?: string }>(req);
  if (!body?.userId || !body?.body?.trim()) return err("BAD_REQUEST", "کاربر و متن پیام الزامی است");
  const target = await db.user.findUnique({ where: { id: body.userId } });
  if (!target) return err("NOT_FOUND", "کاربر یافت نشد", 404);

  let thread = await db.chatThread.findUnique({ where: { userId: target.id } });
  if (!thread) thread = await db.chatThread.create({ data: { userId: target.id } });

  const [msg] = await db.$transaction([
    db.chatMessage.create({
      data: { threadId: thread.id, senderRole: "STAFF", senderName: user.name ?? user.phone, body: body.body.trim() },
    }),
    db.chatThread.update({
      where: { id: thread.id },
      data: { unreadForUser: { increment: 1 }, lastMessageAt: new Date() },
    }),
  ]);
  await notifyUser(target.id, "CHAT", "پاسخ جدید از پشتیبانی LEVINO", body.body.trim().slice(0, 80), "/account/chat");
  return ok({ message: { id: msg.id } });
}

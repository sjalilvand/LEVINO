import { db } from "@/lib/db";
import { ok, err, readJson } from "@/lib/api";
import { getSessionUser } from "@/lib/session";

export const runtime = "nodejs";

/** GET /api/v1/chat — گفتگوی من با فروشگاه (باسلام) — پیام‌های پس از ?after برای polling */
export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return err("UNAUTHORIZED", "ابتدا وارد حساب شوید", 401);
  const url = new URL(req.url);
  const after = url.searchParams.get("after");

  let thread = await db.chatThread.findUnique({ where: { userId: user.id } });
  if (!thread) {
    thread = await db.chatThread.create({ data: { userId: user.id } });
  }
  const messages = await db.chatMessage.findMany({
    where: { threadId: thread.id, ...(after ? { createdAt: { gt: new Date(after) } } : {}) },
    orderBy: { createdAt: "asc" },
    take: 200,
  });
  return ok({ thread: { id: thread.id, status: thread.status, unreadForUser: thread.unreadForUser, lastMessageAt: thread.lastMessageAt }, messages });
}

/** POST — ارسال پیام مشتری (در صورت نبود، گفتگو ساخته می‌شود) */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return err("UNAUTHORIZED", "ابتدا وارد حساب شوید", 401);
  const body = await readJson<{ body?: string }>(req);
  const text = (body?.body ?? "").trim();
  if (!text) return err("EMPTY_MESSAGE", "متن پیام خالی است");
  if (text.length > 2000) return err("TOO_LONG", "متن پیام بیش از حد بلند است");

  let thread = await db.chatThread.findUnique({ where: { userId: user.id } });
  if (!thread) thread = await db.chatThread.create({ data: { userId: user.id } });
  if (thread.status === "CLOSED")
    thread = await db.chatThread.update({ where: { id: thread.id }, data: { status: "OPEN" } });

  const [msg] = await db.$transaction([
    db.chatMessage.create({
      data: { threadId: thread.id, senderRole: "CUSTOMER", senderName: user.name ?? user.phone, body: text },
    }),
    db.chatThread.update({
      where: { id: thread.id },
      data: { unreadForStaff: { increment: 1 }, unreadForUser: 0, lastMessageAt: new Date() },
    }),
  ]);
  return ok({ message: { id: msg.id, senderRole: msg.senderRole, senderName: msg.senderName, body: msg.body, createdAt: msg.createdAt } });
}

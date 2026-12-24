import { db } from "@/lib/db";
import { ok, err, readJson, ERR_NOT_FOUND } from "@/lib/api";
import { requireStaff, GUARD_FORBIDDEN } from "@/lib/guard";
import { parseTomanToIrr } from "@/lib/money";
import { notifyUser } from "@/lib/notify";
import { logAudit } from "@/lib/audit";

export const runtime = "nodejs";

/** GET — پیام‌های یک گفتگو؛ ?after برای polling */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  const { id } = await params;
  const thread = await db.chatThread.findUnique({
    where: { id },
    include: { user: { select: { id: true, name: true, phone: true } } },
  });
  if (!thread) return ERR_NOT_FOUND("گفتگو یافت نشد");
  const url = new URL(req.url);
  const after = url.searchParams.get("after");
  const messages = await db.chatMessage.findMany({
    where: { threadId: thread.id, ...(after ? { createdAt: { gt: new Date(after) } } : {}) },
    orderBy: { createdAt: "asc" },
    take: 300,
  });
  return ok({
    thread: { id: thread.id, status: thread.status, unreadForStaff: thread.unreadForStaff, user: thread.user },
    messages,
  });
}

/** POST — پاسخ پشتیبانی به مشتری */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  const { id } = await params;
  const thread = await db.chatThread.findUnique({ where: { id } });
  if (!thread) return ERR_NOT_FOUND("گفتگو یافت نشد");
  const body = await readJson<{ body?: string }>(req);
  const text = (body?.body ?? "").trim();
  if (!text) return err("EMPTY_MESSAGE", "متن پیام خالی است");

  const [msg] = await db.$transaction([
    db.chatMessage.create({
      data: { threadId: thread.id, senderRole: "STAFF", senderName: user.name ?? user.phone, body: text },
    }),
    db.chatMessage.updateMany({ where: { threadId: thread.id, senderRole: "CUSTOMER", readAt: null }, data: { readAt: new Date() } }),
    db.chatThread.update({
      where: { id: thread.id },
      data: { unreadForStaff: 0, unreadForUser: { increment: 1 }, lastMessageAt: new Date() },
    }),
  ]);
  await notifyUser(thread.userId, "CHAT", "پاسخ جدید از پشتیبانی LEVINO", text.slice(0, 80), "/account/chat");
  return ok({ message: { id: msg.id, createdAt: msg.createdAt } });
}

/** PATCH — بستن گفتگو {status:"CLOSED"|"OPEN"} */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  const { id } = await params;
  const body = await readJson<{ status?: string }>(req);
  if (!["OPEN", "CLOSED"].includes(body?.status ?? "")) return err("BAD_REQUEST", "وضعیت نامعتبر است");
  const thread = await db.chatThread.update({ where: { id }, data: { status: body!.status } });
  await logAudit({ action: "CHAT_THREAD_STATUS", entity: "chatThread", entityId: id, after: { status: thread.status }, userId: user.id });
  return ok({ thread: { id: thread.id, status: thread.status } });
}

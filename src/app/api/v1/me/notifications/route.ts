import { db } from "@/lib/db";
import { ok, err, readJson } from "@/lib/api";
import { getSessionUser } from "@/lib/session";

export const runtime = "nodejs";

/** GET /api/v1/me/notifications — اعلان‌های کاربر جاری */
export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return err("UNAUTHORIZED", "ابتدا وارد حساب شوید", 401);
  const url = new URL(req.url);
  const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit") ?? 50)));
  const [items, unread] = await Promise.all([
    db.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: limit }),
    db.notification.count({ where: { userId: user.id, readAt: null } }),
  ]);
  return ok({ notifications: items, unread });
}

/** POST — علامت‌گذاری به‌عنوان خوانده‌شده ({ids?} یا {all:true}) */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return err("UNAUTHORIZED", "ابتدا وارد حساب شوید", 401);
  const body = await readJson<{ ids?: string[]; all?: boolean }>(req);
  if (body?.all) {
    await db.notification.updateMany({ where: { userId: user.id, readAt: null }, data: { readAt: new Date() } });
  } else if (body?.ids?.length) {
    await db.notification.updateMany({ where: { userId: user.id, id: { in: body.ids }, readAt: null }, data: { readAt: new Date() } });
  }
  const unread = await db.notification.count({ where: { userId: user.id, readAt: null } });
  return ok({ unread });
}

import { ok } from "@/lib/api";
import { destroySession, SESSION_COOKIE, sessionCookieOptions } from "@/lib/session";

export const runtime = "nodejs";

/** POST /api/v1/auth/logout — خروج و باطل‌کردن نشست */
export async function POST(req: Request) {
  const token = req.headers.get("cookie")?.split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(SESSION_COOKIE + "="))?.split("=")[1];
  if (token) await destroySession(token);
  const res = ok({ done: true });
  res.cookies.set(SESSION_COOKIE, "", sessionCookieOptions(0));
  return res;
}

import { db } from "@/lib/db";
import { ok, err, readJson, clientIp } from "@/lib/api";
import { digitsToLatin } from "@/lib/money";
import { createSession, SESSION_COOKIE, sessionCookieOptions, CART_COOKIE } from "@/lib/session";
import { logAudit } from "@/lib/audit";

export const runtime = "nodejs";

const MOBILE_RE = /^09\d{9}$/;

function getCookie(req: Request, name: string): string | undefined {
  return req.headers.get("cookie")?.split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(name + "="))?.split("=")[1];
}

/** POST /api/v1/auth/otp/verify — تأیید OTP و ایجاد نشست */
export async function POST(req: Request) {
  const body = await readJson<{ phone?: string; code?: string }>(req);
  const phone = digitsToLatin((body?.phone ?? "").trim());
  const code = digitsToLatin((body?.code ?? "").trim());
  if (!MOBILE_RE.test(phone)) return err("BAD_PHONE", "شماره موبایل معتبر نیست");
  if (!/^\d{6}$/.test(code)) return err("BAD_CODE", "کد ۶ رقمی معتبر نیست");

  const otp = await db.otpCode.findFirst({
    where: { phone, consumedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });
  if (!otp || otp.code !== code) {
    await logAudit({ action: "OTP_VERIFY_FAILED", entity: "user", entityId: phone, ip: clientIp(req) });
    return err("INVALID_OTP", "کد نامعتبر یا منقضی است", 400);
  }
  await db.otpCode.update({ where: { id: otp.id }, data: { consumedAt: new Date() } });

  // ثبت‌نام موبایل: کاربر جدید در صورت نبود ساخته می‌شود
  let user = await db.user.findUnique({ where: { phone } });
  if (!user) user = await db.user.create({ data: { phone, role: "CUSTOMER" } });
  if (!user.isActive) return err("USER_INACTIVE", "حساب شما غیرفعال است", 403);

  // ادغام سبد مهمان با سبد کاربر عضو (بخش ۱۲ سند)
  const guestKey = getCookie(req, CART_COOKIE);
  if (guestKey) {
    const guestCart = await db.cart.findFirst({ where: { sessionKey: guestKey, status: "ACTIVE" } });
    if (guestCart && !guestCart.userId) {
      await db.cart.update({ where: { id: guestCart.id }, data: { userId: user.id } });
    }
  }

  const { token } = await createSession(user.id);
  await logAudit({ action: "LOGIN", entity: "user", entityId: user.id, ip: clientIp(req) });

  const res = ok({ user: { id: user.id, phone: user.phone, name: user.name, role: user.role } });
  res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
  return res;
}

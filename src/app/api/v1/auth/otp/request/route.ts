import { db } from "@/lib/db";
import { ok, err, readJson, clientIp } from "@/lib/api";
import { digitsToLatin } from "@/lib/money";
import { logAudit } from "@/lib/audit";
import { getSetting } from "@/lib/config";

export const runtime = "nodejs";

const MOBILE_RE = /^09\d{9}$/;

/** POST /api/v1/auth/otp/request — درخواست کد یک‌بارمصرف */
export async function POST(req: Request) {
  const body = await readJson<{ phone?: string }>(req);
  const phone = digitsToLatin((body?.phone ?? "").trim());
  if (!MOBILE_RE.test(phone)) return err("BAD_PHONE", "شماره موبایل معتبر نیست (مثال: 09123456789)");

  // محدودیت نرخ ساده: حداکثر یک درخواست در دقیقه
  const recent = await db.otpCode.findFirst({
    where: { phone, createdAt: { gt: new Date(Date.now() - 60_000) } },
  });
  if (recent) return err("RATE_LIMITED", "درخواست قبلی هنوز معتبر است؛ یک دقیقه دیگر تلاش کنید", 429);

  const code = String(Math.floor(100000 + Math.random() * 900000));
  await db.otpCode.create({
    data: { phone, code, expiresAt: new Date(Date.now() + 3 * 60_000) },
  });

  await logAudit({ action: "OTP_REQUEST", entity: "user", entityId: phone, ip: clientIp(req) });

  // شبیه‌سازی پیامک: تا عقد قرارداد سرویس پیامک، کد در پاسخ برگردانده می‌شود
  // (Setting «auth_otp_echo» — پس از اتصال سرویس پیامک روی «0» گذاشته شود)
  const echo = (await getSetting("auth_otp_echo")) !== "0";
  const isDev = process.env.NODE_ENV !== "production";

  return ok({
    sent: true,
    expiresIn: 180,
    devCode: echo || isDev ? code : undefined,
    message: echo || isDev ? "شبیه‌سازی پیامک — کد نمایش داده می‌شود (تا عقد قرارداد سرویس پیامک)" : "کد به شماره شما پیامک شد",
  });
}

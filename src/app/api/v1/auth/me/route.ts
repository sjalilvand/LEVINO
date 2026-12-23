import { ok } from "@/lib/api";
import { getSessionUser } from "@/lib/session";

export const runtime = "nodejs";

/** GET /api/v1/auth/me — اطلاعات کاربر جاری */
export async function GET() {
  const user = await getSessionUser();
  return ok({ user });
}

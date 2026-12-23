import { db } from "@/lib/db";
import { ok, err, readJson, GUARD_UNAUTHORIZED } from "@/lib/api";
import { getSessionUser } from "@/lib/session";

export const runtime = "nodejs";

/** GET /api/v1/addresses — نشانی‌های کاربر جاری */
export async function GET() {
  const user = await getSessionUser();
  if (!user) return GUARD_UNAUTHORIZED();
  const addresses = await db.address.findMany({ where: { userId: user.id }, orderBy: { isDefault: "desc" } });
  return ok({ addresses });
}

/** POST /api/v1/addresses — افزودن نشانی */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return GUARD_UNAUTHORIZED();
  const body = await readJson<{
    title?: string; province?: string; city?: string; line?: string;
    postalCode?: string; receiverName?: string; receiverPhone?: string; isDefault?: boolean;
  }>(req);
  if (!body?.title?.trim() || !body?.city?.trim() || !body?.line?.trim()) {
    return err("BAD_REQUEST", "عنوان، شهر و نشانی الزامی است");
  }
  if (body.isDefault) {
    await db.address.updateMany({ where: { userId: user.id }, data: { isDefault: false } });
  }
  const address = await db.address.create({
    data: {
      userId: user.id,
      title: body.title.trim(), province: body.province?.trim() || body.city.trim(),
      city: body.city.trim(), line: body.line.trim(), postalCode: body.postalCode,
      receiverName: body.receiverName?.trim() || user.name || user.phone,
      receiverPhone: body.receiverPhone?.trim() || user.phone,
      isDefault: body.isDefault ?? false,
    },
  });
  return ok({ address });
}

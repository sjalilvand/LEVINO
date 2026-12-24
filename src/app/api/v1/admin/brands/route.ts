import { db } from "@/lib/db";
import { ok, err, readJson } from "@/lib/api";
import { requireStaff, GUARD_FORBIDDEN } from "@/lib/guard";
import { logAudit } from "@/lib/audit";

export const runtime = "nodejs";

/** GET /api/v1/admin/brands */
export async function GET() {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  const brands = await db.brand.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { products: true } } } });
  return ok({ brands });
}

/** POST /api/v1/admin/brands */
export async function POST(req: Request) {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  const body = await readJson<{ name?: string; nameLatin?: string }>(req);
  if (!body?.name?.trim()) return err("BAD_REQUEST", "نام برند الزامی است");
  const dup = await db.brand.findUnique({ where: { name: body.name.trim() } });
  if (dup) return err("DUPLICATE", "برند تکراری است", 409);
  const brand = await db.brand.create({ data: { name: body.name.trim(), nameLatin: body.nameLatin } });
  await logAudit({ action: "BRAND_CREATE", entity: "brand", entityId: brand.id, after: { name: brand.name } });
  return ok({ brand: { id: brand.id, name: brand.name } });
}

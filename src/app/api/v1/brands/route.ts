import { db } from "@/lib/db";
import { ok } from "@/lib/api";

export const runtime = "nodejs";

/** GET /api/v1/brands — فهرست برندها */
export async function GET() {
  const brands = await db.brand.findMany({ orderBy: { name: "asc" } });
  return ok({ brands });
}

import { db } from "@/lib/db";
import { ok, err, readJson, ERR_NOT_FOUND } from "@/lib/api";
import { requireAdmin, GUARD_FORBIDDEN } from "@/lib/guard";
import { logAudit } from "@/lib/audit";

export const runtime = "nodejs";

/** POST /api/v1/admin/categories — ایجاد دسته */
export async function POST(req: Request) {
  const user = await requireAdmin();
  if (!user) return GUARD_FORBIDDEN();
  const body = await readJson<{ name?: string; slug?: string; parentId?: string; icon?: string; order?: number }>(req);
  if (!body?.name?.trim() || !body?.slug?.trim()) return err("BAD_REQUEST", "نام و اسلاگ الزامی است");
  const dup = await db.category.findUnique({ where: { slug: body.slug.trim() } });
  if (dup) return err("DUPLICATE", "اسلاگ تکراری است", 409);
  const cat = await db.category.create({
    data: { name: body.name.trim(), slug: body.slug.trim(), parentId: body.parentId || null, icon: body.icon, order: body.order ?? 0 },
  });
  await logAudit({ action: "CATEGORY_CREATE", entity: "category", entityId: cat.id, after: { name: cat.name, slug: cat.slug } });
  return ok({ category: { id: cat.id, slug: cat.slug } });
}

/** PATCH /api/v1/admin/categories/{id} — ویرایش دسته */
export async function PATCH(req: Request) {
  const user = await requireAdmin();
  if (!user) return GUARD_FORBIDDEN();
  const sp = new URL(req.url).searchParams;
  const id = sp.get("id");
  if (!id) return err("BAD_REQUEST", "شناسه دسته الزامی است");
  const cat = await db.category.findUnique({ where: { id } });
  if (!cat) return ERR_NOT_FOUND("دسته یافت نشد");
  const body = await readJson<{ name?: string; slug?: string; parentId?: string; icon?: string; order?: number; isActive?: boolean }>(req);
  const updated = await db.category.update({
    where: { id },
    data: {
      name: body?.name, slug: body?.slug, parentId: body?.parentId ?? null,
      icon: body?.icon, order: body?.order, isActive: body?.isActive,
    },
  });
  await logAudit({ action: "CATEGORY_UPDATE", entity: "category", entityId: id, before: { name: cat.name }, after: { name: updated.name } });
  return ok({ category: { id: updated.id, slug: updated.slug } });
}

/** DELETE /api/v1/admin/categories/{id} — حذف دسته بدون محصول/فرزند */
export async function DELETE(req: Request) {
  const user = await requireAdmin();
  if (!user) return GUARD_FORBIDDEN();
  const sp = new URL(req.url).searchParams;
  const id = sp.get("id");
  if (!id) return err("BAD_REQUEST", "شناسه دسته الزامی است");
  const [children, products] = await Promise.all([
    db.category.count({ where: { parentId: id } }),
    db.product.count({ where: { categoryId: id } }),
  ]);
  if (children > 0 || products > 0) return err("NOT_EMPTY", "ابتدا زیر‌دسته‌ها و محصولات را منتقل کنید", 409);
  await db.category.delete({ where: { id } });
  await logAudit({ action: "CATEGORY_DELETE", entity: "category", entityId: id });
  return ok({ done: true });
}

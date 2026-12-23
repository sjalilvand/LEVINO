import { db } from "@/lib/db";
import { ok, err, readJson, ERR_NOT_FOUND } from "@/lib/api";
import { requireAdmin, GUARD_FORBIDDEN } from "@/lib/guard";
import { logAudit } from "@/lib/audit";

export const runtime = "nodejs";

/**
 * POST /api/v1/admin/categories/{id}/attributes — تعریف ویژگی اختصاصی دسته
 * (نوع داده، واحد و اجباری‌بودن — بخش ۵ سند)
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireAdmin();
  if (!user) return GUARD_FORBIDDEN();
  const { id } = await params;
  const cat = await db.category.findUnique({ where: { id } });
  if (!cat) return ERR_NOT_FOUND("دسته یافت نشد");
  const body = await readJson<{
    key?: string; name?: string; type?: string; unit?: string;
    options?: string[]; isRequired?: boolean; isFilterable?: boolean; order?: number;
  }>(req);
  if (!body?.key?.trim() || !body?.name?.trim() || !["STRING", "NUMBER", "BOOLEAN", "ENUM"].includes(body.type ?? "")) {
    return err("BAD_REQUEST", "کلید، نام و نوع ویژگی الزامی است");
  }
  const dup = await db.categoryAttribute.findUnique({ where: { categoryId_key: { categoryId: id, key: body.key.trim() } } });
  if (dup) return err("DUPLICATE", "این کلید قبلاً برای دسته تعریف شده است", 409);
  const attr = await db.categoryAttribute.create({
    data: {
      categoryId: id, key: body.key.trim(), name: body.name.trim(), type: body.type!,
      unit: body.unit, options: body.options?.length ? JSON.stringify(body.options) : null,
      isRequired: !!body.isRequired, isFilterable: !!body.isFilterable, order: body.order ?? 0,
    },
  });
  await logAudit({ action: "ATTRIBUTE_CREATE", entity: "category_attribute", entityId: attr.id, after: { key: attr.key, type: attr.type } });
  return ok({ attribute: { id: attr.id, key: attr.key } });
}

/** PATCH — ویرایش ویژگی با {attributeId, ...} */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireAdmin();
  if (!user) return GUARD_FORBIDDEN();
  const { id } = await params;
  void id;
  const body = await readJson<{ attributeId?: string; name?: string; type?: string; unit?: string; options?: string[]; isRequired?: boolean; isFilterable?: boolean; order?: number }>(req);
  if (!body?.attributeId) return err("BAD_REQUEST", "شناسه ویژگی الزامی است");
  const before = await db.categoryAttribute.findUnique({ where: { id: body.attributeId } });
  if (!before) return ERR_NOT_FOUND("ویژگی یافت نشد");
  const updated = await db.categoryAttribute.update({
    where: { id: body.attributeId },
    data: {
      name: body.name, type: body.type, unit: body.unit,
      options: body.options ? JSON.stringify(body.options) : undefined,
      isRequired: body.isRequired, isFilterable: body.isFilterable, order: body.order,
    },
  });
  await logAudit({ action: "ATTRIBUTE_UPDATE", entity: "category_attribute", entityId: updated.id, before: { name: before.name, type: before.type }, after: { name: updated.name, type: updated.type } });
  return ok({ attribute: { id: updated.id, key: updated.key } });
}

/** DELETE — حذف ویژگی با ?attributeId= */
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireAdmin();
  if (!user) return GUARD_FORBIDDEN();
  const { id } = await params;
  void id;
  const attributeId = new URL(req.url).searchParams.get("attributeId");
  if (!attributeId) return err("BAD_REQUEST", "شناسه ویژگی الزامی است");
  const count = await db.productAttribute.count({ where: { attributeId } });
  if (count > 0) return err("IN_USE", "این ویژگی روی محصولات ثبت شده است؛ ابتدا مقادیر را پاک کنید", 409);
  await db.categoryAttribute.delete({ where: { id: attributeId } });
  await logAudit({ action: "ATTRIBUTE_DELETE", entity: "category_attribute", entityId: attributeId });
  return ok({ done: true });
}

import { db } from "@/lib/db";
import { ok } from "@/lib/api";

export const runtime = "nodejs";

/** GET /api/v1/categories — درخت دسته‌ها با ویژگی‌های پویا (برای فیلترها) */
export async function GET() {
  const cats = await db.category.findMany({
    where: { isActive: true },
    orderBy: { order: "asc" },
    include: {
      attributes: { orderBy: { order: "asc" } },
      _count: { select: { products: { where: { status: "PUBLISHED" } } } },
    },
  });
  const roots = cats.filter((c) => !c.parentId).map((parent) => ({
    id: parent.id,
    slug: parent.slug,
    name: parent.name,
    icon: parent.icon,
    count: parent._count.products,
    children: cats
      .filter((c) => c.parentId === parent.id)
      .map((leaf) => ({
        id: leaf.id,
        slug: leaf.slug,
        name: leaf.name,
        count: leaf._count.products,
        attributes: leaf.attributes.map((a) => ({
          id: a.id, key: a.key, name: a.name, type: a.type, unit: a.unit,
          options: a.options ? (JSON.parse(a.options) as string[]) : null,
          isRequired: a.isRequired, isFilterable: a.isFilterable, order: a.order,
        })),
      })),
  }));
  return ok({ categories: roots });
}

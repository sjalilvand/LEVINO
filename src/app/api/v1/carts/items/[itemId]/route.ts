import { db } from "@/lib/db";
import { ok, err, readJson, ERR_NOT_FOUND } from "@/lib/api";
import { cartPayload } from "@/lib/cart";
import { getSessionUser } from "@/lib/session";

export const runtime = "nodejs";

/** PATCH /api/v1/carts/items/{itemId} — تغییر تعداد (۰ = حذف) */
export async function PATCH(req: Request, { params }: { params: Promise<{ itemId: string }> }) {
  const { itemId } = await params;
  const body = await readJson<{ qty?: number }>(req);
  const qty = Math.floor(Number(body?.qty ?? 1));
  if (qty < 0 || qty > 10) return err("BAD_QTY", "تعداد باید بین ۰ تا ۱۰ باشد");

  const item = await db.cartItem.findUnique({
    where: { id: itemId },
    include: { cart: true, product: { include: { inventory: true } } },
  });
  if (!item) return ERR_NOT_FOUND("قلم سبد یافت نشد");

  const user = await getSessionUser();
  if (user && item.cart.userId && item.cart.userId !== user.id) return err("FORBIDDEN", "دسترسی مجاز نیست", 403);
  if (qty === 0) {
    await db.cartItem.delete({ where: { id: itemId } });
  } else {
    const available = item.product.inventory.reduce((a, b) => a + Math.max(0, b.qty - b.reserved), 0);
    await db.cartItem.update({ where: { id: itemId }, data: { qty: Math.min(qty, Math.max(1, available)) } });
  }
  return ok(await cartPayload(item.cartId));
}

/** DELETE /api/v1/carts/items/{itemId} — حذف از سبد */
export async function DELETE(_req: Request, { params }: { params: Promise<{ itemId: string }> }) {
  const { itemId } = await params;
  const item = await db.cartItem.findUnique({ where: { id: itemId }, include: { cart: true } });
  if (!item) return ERR_NOT_FOUND("قلم سبد یافت نشد");
  const user = await getSessionUser();
  if (user && item.cart.userId && item.cart.userId !== user.id) return err("FORBIDDEN", "دسترسی مجاز نیست", 403);
  await db.cartItem.delete({ where: { id: itemId } });
  return ok(await cartPayload(item.cartId));
}

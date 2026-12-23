import { db } from "@/lib/db";
import { ok, err, readJson } from "@/lib/api";
import { getOrCreateCart, cartPayload } from "@/lib/cart";
import { digitsToLatin } from "@/lib/money";

export const runtime = "nodejs";

/** POST /api/v1/carts/items — افزودن به سبد */
export async function POST(req: Request) {
  const body = await readJson<{ productId?: string; qty?: number }>(req);
  if (!body?.productId) return err("BAD_REQUEST", "شناسه محصول الزامی است");
  const qty = Math.max(1, Math.min(10, Math.floor(Number(body.qty ?? 1))));

  const product = await db.product.findFirst({
    where: { OR: [{ id: body.productId }, { sku: digitsToLatin(body.productId) }] },
    include: { inventory: true },
  });
  if (!product || product.status !== "PUBLISHED") return err("NOT_AVAILABLE", "این کالا در وضعیت قابل فروش نیست", 409);
  const available = product.inventory.reduce((a, b) => a + Math.max(0, b.qty - b.reserved), 0);
  if (available < 1) return err("OUT_OF_STOCK", "موجودی این کالا به پایان رسیده است", 409);

  const { cart, sessionKey } = await getOrCreateCart(req);
  const existing = await db.cartItem.findUnique({
    where: { cartId_productId: { cartId: cart.id, productId: product.id } },
  });
  const newQty = Math.min(available, (existing?.qty ?? 0) + qty);
  if (existing) {
    await db.cartItem.update({ where: { id: existing.id }, data: { qty: newQty } });
  } else {
    await db.cartItem.create({ data: { cartId: cart.id, productId: product.id, qty: Math.min(qty, available) } });
  }

  const payload = await cartPayload(cart.id);
  const res = ok({ ...payload, added: product.nameFa });
  if (sessionKey) {
    res.cookies.set("levino_cart", sessionKey, {
      httpOnly: true, sameSite: "lax", path: "/", maxAge: 30 * 24 * 3600,
    });
  }
  return res;
}

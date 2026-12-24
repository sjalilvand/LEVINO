import { db } from "@/lib/db";
import { CART_COOKIE, SESSION_COOKIE, getSessionUser } from "@/lib/session";
import { randomUUID } from "crypto";

export type CartWithItems = NonNullable<Awaited<ReturnType<typeof getOrCreateCart>>>;

/**
 * یافتن یا ساخت سبد فعال برای کاربر عضو یا مهمان (بخش ۱۲ سند)
 * کلید مهمان از کوکی CART_COOKIE خوانده می‌شود
 */
export async function getOrCreateCart(req: Request) {
  const user = await getSessionUser();
  if (user) {
    let cart = await db.cart.findFirst({ where: { userId: user.id, status: "ACTIVE" } });
    if (!cart) cart = await db.cart.create({ data: { userId: user.id } });
    return { cart, user, sessionKey: null as string | null };
  }
  const key = req.headers.get("cookie")?.split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(CART_COOKIE + "="))?.split("=")[1];
  if (key) {
    let cart = await db.cart.findFirst({ where: { sessionKey: key, status: "ACTIVE" } });
    if (!cart) cart = await db.cart.create({ data: { sessionKey: key } });
    return { cart, user: null, sessionKey: key };
  }
  const newKey = randomUUID();
  const cart = await db.cart.create({ data: { sessionKey: newKey } });
  return { cart, user: null, sessionKey: newKey };
}

/** تنظیم کوکی سبد روی پاسخ (فقط برای مهمان) */
export function setCartCookie(res: Response, sessionKey: string | null): void {
  if (sessionKey) {
    (res as unknown as { cookies: { set: (o: object) => void } }).cookies?.set?.({
      name: CART_COOKIE,
      value: sessionKey,
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 30 * 24 * 3600,
    });
  }
}

export type CartLinePayload = {
  id: string;
  productId: string;
  qty: number;
  sku: string;
  nameFa: string;
  unitPrice: bigint;
  lineTotal: bigint;
  mainImage: string | null;
  isHeavy: boolean;
  requiresInstall: boolean;
  warrantyMonths: number | null;
  available: number;
};

/** خروجی یکنواخت سبد برای UI */
export async function cartPayload(cartId: string) {
  const cart = await db.cart.findUnique({
    where: { id: cartId },
    include: {
      items: {
        include: {
          product: { include: { inventory: true } },
        },
        orderBy: { id: "asc" },
      },
    },
  });
  if (!cart) return { cartId, items: [], subtotal: 0n, count: 0 };
  const items: CartLinePayload[] = cart.items.map((it) => {
    const p = it.product;
    const available = p.inventory.reduce((a, b) => a + Math.max(0, b.qty - b.reserved), 0);
    return {
      id: it.id,
      productId: p.id,
      qty: it.qty,
      sku: p.sku,
      nameFa: p.nameFa,
      unitPrice: p.priceCash,
      lineTotal: p.priceCash * BigInt(it.qty),
      mainImage: p.mainImage,
      isHeavy: p.isHeavy,
      requiresInstall: p.requiresInstall,
      warrantyMonths: p.warrantyMonths,
      available,
    };
  });
  const subtotal = items.reduce((a, b) => a + b.lineTotal, 0n);
  return { cartId: cart.id, items, subtotal, count: items.length };
}

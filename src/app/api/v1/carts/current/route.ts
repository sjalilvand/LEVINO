import { ok } from "@/lib/api";
import { getOrCreateCart, cartPayload } from "@/lib/cart";

export const runtime = "nodejs";

/** GET /api/v1/carts/current — سبد فعال کاربر/مهمان */
export async function GET(req: Request) {
  const { cart, sessionKey } = await getOrCreateCart(req);
  const payload = await cartPayload(cart.id);
  const res = ok(payload);
  if (sessionKey) {
    res.cookies.set("levino_cart", sessionKey, {
      httpOnly: true, sameSite: "lax", path: "/", maxAge: 30 * 24 * 3600,
    });
  }
  return res;
}

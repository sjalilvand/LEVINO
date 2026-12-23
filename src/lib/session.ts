import { cookies } from "next/headers";
import { randomBytes } from "crypto";
import { db } from "./db";
import { STAFF_ROLES } from "./status";

export const SESSION_COOKIE = "levino_session";
export const CART_COOKIE = "levino_cart";
const SESSION_DAYS = 30;

export type SessionUser = {
  id: string;
  phone: string;
  name: string | null;
  role: string;
  supplierId: string | null;
};

/** خواندن کاربر جاری از کوکی نشست */
export async function getSessionUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const s = await db.session.findUnique({
    where: { token },
    include: { user: { include: { supplierLinks: true } } },
  });
  if (!s || s.expiresAt < new Date() || !s.user.isActive) return null;
  return {
    id: s.user.id,
    phone: s.user.phone,
    name: s.user.name,
    role: s.user.role,
    supplierId: s.user.supplierLinks[0]?.supplierId ?? null,
  };
}

export function createSessionToken(): string {
  return randomBytes(32).toString("hex");
}

export async function createSession(userId: string): Promise<{ token: string; expiresAt: Date }> {
  const token = createSessionToken();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 3600 * 1000);
  await db.session.create({ data: { token, userId, expiresAt } });
  return { token, expiresAt };
}

export async function destroySession(token: string): Promise<void> {
  await db.session.deleteMany({ where: { token } });
}

export function sessionCookieOptions(maxAgeSeconds = SESSION_DAYS * 24 * 3600) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    maxAge: maxAgeSeconds,
    secure: false, // در تولید با HTTPS مقدار true قرار گیرد
  };
}

export function isStaff(role: string): boolean {
  return STAFF_ROLES.includes(role);
}

export function isAdmin(role: string): boolean {
  return role === "ADMIN";
}

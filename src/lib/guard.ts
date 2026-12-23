import { getSessionUser, isStaff, SessionUser } from "./session";

/** محافظ دسترسی مبتنی بر نقش (RBAC — بخش ۳ و ۲۱ سند) */
export async function guard(roles?: string[]): Promise<SessionUser | null> {
  const u = await getSessionUser();
  if (!u) return null;
  if (roles && !roles.includes(u.role) && !(roles.includes("STAFF") && isStaff(u.role))) return null;
  return u;
}

export async function requireStaff(): Promise<SessionUser | null> {
  const u = await guard(["STAFF"]);
  return u;
}

export async function requireAdmin(): Promise<SessionUser | null> {
  return guard(["ADMIN"]);
}

// سازگاری واردکننده‌ها
export { GUARD_UNAUTHORIZED, GUARD_FORBIDDEN } from "./api";

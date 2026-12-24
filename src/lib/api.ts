import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { sj } from "./serialize";

/** پاسخ موفق استاندارد (بخش ۲۰ سند): ساختار { ok, data } */
export function ok(data: unknown, init?: ResponseInit): NextResponse {
  return NextResponse.json({ ok: true, data: sj(data) }, init);
}

/** پاسخ خطای استاندارد: { ok:false, error:{code,message,details}, correlationId } */
export function err(code: string, message: string, status = 400, details?: unknown): NextResponse {
  return NextResponse.json(
    { ok: false, error: { code, message, details: details ? sj(details) : undefined }, correlationId: randomUUID() },
    { status }
  );
}

export const ERR_UNAUTHORIZED = () => err("UNAUTHORIZED", "برای این عملیات باید وارد حساب خود شوید", 401);
export const ERR_FORBIDDEN = (msg = "دسترسی مجاز نیست") => err("FORBIDDEN", msg, 403);
export const ERR_NOT_FOUND = (msg = "موردی یافت نشد") => err("NOT_FOUND", msg, 404);
export const GUARD_UNAUTHORIZED = () => err("UNAUTHORIZED", "ابتدا وارد حساب شوید", 401);
export const GUARD_FORBIDDEN = () => err("FORBIDDEN", "نقش شما مجاز به این عملیات نیست", 403);

export async function readJson<T>(req: Request): Promise<T | null> {
  try {
    return (await req.json()) as T;
  } catch {
    return null;
  }
}

/** استخراج IP برای ممیزی */
export function clientIp(req: Request): string | null {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]?.trim() ?? null;
  return req.headers.get("x-real-ip");
}

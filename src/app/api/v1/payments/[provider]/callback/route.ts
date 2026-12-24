import { ok, err, readJson } from "@/lib/api";
import { handleCallbackShared } from "@/lib/payments-flow";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

/**
 * GET /api/v1/payments/zarinpal/callback?Authority=..&Status=OK|NOK
 * مسیر بازگشت مرورگر از درگاه واقعی زرین‌پال پس از پرداخت؛ سپس ریدایرکت به سفارش‌ها.
 */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const authority = sp.get("Authority") ?? sp.get("authority") ?? undefined;
  const rawStatus = (sp.get("Status") ?? sp.get("status") ?? "").toUpperCase();
  const result = rawStatus === "OK" ? "OK" : rawStatus === "NOK" ? "NOK" : "UNKNOWN";

  const res = await handleCallbackShared({ authority, result });
  const out = res.outcome;
  const qs = new URLSearchParams();
  if (out?.orderCode) qs.set("pay", out.orderCode);
  qs.set("payStatus", out?.status === "VERIFIED" || out?.status === "ALREADY_FINAL" ? "VERIFIED" : out?.status ?? "FAILED");
  if (out?.refId) qs.set("refId", out.refId);
  if (out?.message) qs.set("message", out.message);
  if (res.error) qs.set("error", res.error.message);
  return NextResponse.redirect(new URL(`/orders?${qs.toString()}`, req.url), { status: 302 });
}

/**
 * POST /api/v1/payments/zarinpal/callback — Verify سمت سرور
 * body: { intentToken | authority, result: OK | NOK | UNKNOWN }
 * (صفحه درگاه داخلی در حالت شبیه‌سازی و نیز مصرف برنامه‌ای از این مسیر استفاده می‌کنند)
 */
export async function POST(req: Request) {
  const body = await readJson<{ intentToken?: string; authority?: string; result?: "OK" | "NOK" | "UNKNOWN" }>(req);
  if (!body?.intentToken && !body?.authority) return err("BAD_REQUEST", "intentToken یا Authority الزامی است");

  const { outcome, error } = await handleCallbackShared({
    intentToken: body.intentToken,
    authority: body.authority,
    result: body.result ?? "OK",
  });
  if (error) return err(error.code, error.message, error.status);
  return ok(outcome);
}

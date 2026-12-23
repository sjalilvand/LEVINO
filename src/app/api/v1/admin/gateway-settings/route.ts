import { db } from "@/lib/db";
import { ok, err, readJson } from "@/lib/api";
import { requireStaff, requireAdmin, GUARD_FORBIDDEN } from "@/lib/guard";
import { getGatewayConfig } from "@/lib/gateways/zarinpal";
import { parsePartnerConfig } from "@/lib/gateways/credit";

export const runtime = "nodejs";

/**
 * GET /api/v1/admin/gateway-settings — وضعیت درگاه پرداخت و اعتباردهندگان
 * GET برای کارکنان؛ PUT (تغییر تنظیمات) فقط برای ADMIN.
 */
export async function GET() {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();

  const cfg = await getGatewayConfig();
  const siteBaseUrl = await db.setting.findUnique({ where: { key: "site_base_url" } });

  const providers = await db.creditProvider.findMany({
    orderBy: { code: "asc" },
    select: { id: true, code: true, name: true, active: true, webhookSecret: true, settings: true, note: true },
  });

  return ok({
    zarinpal: {
      ...cfg,
      liveReady: cfg.mode === "LIVE" && cfg.merchantId.length >= 8,
      siteBaseUrl: siteBaseUrl?.value ?? "",
      callbackUrl: `${(siteBaseUrl?.value ?? "").replace(/\/+$/, "") || "{site_base_url}"}/api/v1/payments/zarinpal/callback`,
    },
    providers: providers.map((p) => {
      const c = parsePartnerConfig(p);
      return {
        id: p.id, code: p.code, name: p.name, active: p.active, note: p.note,
        mode: c.mode, baseUrl: c.baseUrl, hasApiKey: Boolean(c.apiKey),
        hasWebhookSecret: Boolean(p.webhookSecret),
        webhookUrl: `{site_base_url}/api/v1/credits/webhook/${p.code}`,
      };
    }),
  });
}

/** PUT /api/v1/admin/gateway-settings — ثبت تنظیمات اتصال واقعی (پس از عقد قرارداد) */
export async function PUT(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return GUARD_FORBIDDEN();

  const body = await readJson<{
    zarinpal?: { mode?: string; merchantId?: string; baseUrl?: string; amountUnit?: string; siteBaseUrl?: string };
    providers?: { id: string; mode?: string; baseUrl?: string; apiKey?: string; active?: boolean }[];
  }>(req);

  if (body?.zarinpal) {
    const z = body.zarinpal;
    const upsert = async (key: string, value: string) => {
      await db.setting.upsert({ where: { key }, update: { value }, create: { key, value } });
    };
    if (z.mode === "SIMULATION" || z.mode === "LIVE") await upsert("payment_zarinpal_mode", z.mode);
    if (typeof z.merchantId === "string") await upsert("payment_zarinpal_merchant_id", z.merchantId.trim());
    if (typeof z.baseUrl === "string" && z.baseUrl.trim()) await upsert("payment_zarinpal_base_url", z.baseUrl.trim());
    if (z.amountUnit === "IRR" || z.amountUnit === "IRT") await upsert("payment_zarinpal_amount_unit", z.amountUnit);
    if (typeof z.siteBaseUrl === "string") await upsert("site_base_url", z.siteBaseUrl.trim());
  }

  if (Array.isArray(body?.providers)) {
    for (const p of body.providers) {
      const provider = await db.creditProvider.findUnique({ where: { id: p.id } });
      if (!provider) continue;
      let raw: Record<string, unknown> = {};
      try {
        raw = provider.settings ? JSON.parse(provider.settings) : {};
      } catch {
        raw = {};
      }
      if (p.mode === "SIMULATION" || p.mode === "LIVE") raw.mode = p.mode;
      if (typeof p.baseUrl === "string") raw.baseUrl = p.baseUrl.trim();
      if (typeof p.apiKey === "string" && p.apiKey.trim()) raw.apiKey = p.apiKey.trim();
      await db.creditProvider.update({
        where: { id: provider.id },
        data: { settings: JSON.stringify(raw), ...(typeof p.active === "boolean" ? { active: p.active } : {}) },
      });
    }
  }

  const cfg = await getGatewayConfig();
  return ok({ saved: true, zarinpal: cfg });
}

import { ok, GUARD_FORBIDDEN } from "@/lib/api";
import { requireStaff } from "@/lib/guard";
import { toCsv } from "@/lib/csv";

export const runtime = "nodejs";

/** GET /api/v1/admin/imports/template — دانلود قالب استاندارد CSV (بخش ۷ سند) */
export async function GET() {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  const header = [
    "sku", "name_fa", "name_latin", "model", "brand", "category_slug",
    "price_cash_toman", "price_market_toman", "stock", "warranty_months",
    "is_heavy", "requires_install", "status", "supplier_code", "attributes", "image_url",
  ];
  const sample = [
    ["SKU-1001", "یخچال نمونه دو در ۳۰۰ لیتر", "DEMO-FR-300", "FR-300", "اسنوا", "fridge",
      "25000000", "27500000", "10", "36", "0", "0", "DRAFT", "SUP-PARS",
      "type=دو در|capacity_l=300|energy_rating=A+|doors=2|compressor=اینورتر", ""],
    ["SKU-1002", "جاروبرقی نمونه ۱۸۰۰ وات", "DEMO-VC-1800", "", "بوش", "vacuum",
      "5200000", "5800000", "15", "12", "0", "0", "DRAFT", "SUP-PARS",
      "power_w=1800|tank_type=بدون کیسه|filter=HEPA|noise_db=79|weight_kg=4.2", ""],
  ];
  const csv = toCsv([header, ...sample]);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="levino-products-template.csv"',
    },
  });
}

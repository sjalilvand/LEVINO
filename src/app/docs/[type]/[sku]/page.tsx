import { notFound } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { SUPPORT_PHONE } from "@/lib/site";
import { buildManualSections, buildWarrantySections, DOC_TYPE_FA, type DocSection } from "@/lib/doc-content";
import { PrintButton } from "./print-button";

export const dynamic = "force-dynamic";

type Meta = { code: string; label: string };

const META: Record<string, Meta> = {
  manual: { code: "MANUAL", label: "دفترچه راهنما" },
  warranty: { code: "WARRANTY", label: "ضمانت‌نامه" },
};

export default async function ProductDocumentPage({ params }: { params: Promise<{ type: string; sku: string }> }) {
  const { type, sku } = await params;
  const t = (type ?? "").toLowerCase();
  const meta = META[t];
  if (!meta) notFound();

  const product = await db.product.findFirst({
    where: { OR: [{ sku }, { id: sku }] },
    include: {
      brand: true,
      category: { include: { parent: true } },
      attributes: { include: { attribute: true } },
      documents: true,
    },
  });
  if (!product) notFound();

  const doc = product.documents.find((d) => d.type === meta.code);
  const docTitle = doc?.title ?? `${meta.label} ${product.nameFa}`;
  const docNo = `LV-${meta.code}-${product.sku}`;
  const issueDateFa = new Intl.DateTimeFormat("fa-IR", { year: "numeric", month: "long", day: "numeric" }).format(new Date());

  const input = {
    product: {
      nameFa: product.nameFa,
      sku: product.sku,
      brandName: product.brand.name,
      categoryName: product.category.name,
      shortDesc: product.shortDesc,
      packageContents: product.packageContents,
      warrantyMonths: product.warrantyMonths,
      warrantyProvider: product.warrantyProvider,
      specs: product.attributes
        .sort((a, b) => (a.attribute.order ?? 0) - (b.attribute.order ?? 0))
        .map((a) => ({ name: a.attribute.name, unit: a.attribute.unit, value: a.value })),
    },
    leafSlug: product.category.slug,
    docNo,
    issueDateFa,
  };
  const sections: DocSection[] = meta.code === "MANUAL" ? buildManualSections(input) : buildWarrantySections(input);

  return (
    <div className="min-h-screen bg-slate-100 py-6 print:bg-white print:py-0">
      <style>{`@media print { .no-print { display: none !important; } body { background: #fff; } }`}</style>

      <div className="mx-auto max-w-4xl px-4">
        {/* نوار ابزار */}
        <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-3">
          <Link href={`/products/${product.sku}`} className="btn-outline btn-sm">← بازگشت به صفحهٔ کالا</Link>
          <PrintButton />
        </div>

        {/* سند */}
        <article className="rounded-3xl bg-white p-8 shadow-lg print:rounded-none print:p-0 print:shadow-none sm:p-12">
          {/* سربرگ */}
          <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-indigo-600 pb-6">
            <div className="flex items-center gap-3">
              <span className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-500 text-2xl font-black text-white">L</span>
              <div>
                <div className="text-xl font-black tracking-tight text-slate-900">LEVINO</div>
                <div className="text-xs font-bold text-slate-400">فروشگاه هوشمند لوازم خانگی</div>
              </div>
            </div>
            <div className="text-left">
              <div className="inline-block rounded-xl bg-indigo-50 px-4 py-1.5 text-sm font-black text-indigo-700">{meta.label}</div>
              <div dir="ltr" className="mt-2 text-xs font-bold text-slate-400">{docNo}</div>
              <div className="mt-1 text-xs text-slate-400">تاریخ صدور: {issueDateFa}</div>
            </div>
          </header>

          <h1 className="mt-6 text-2xl font-black leading-relaxed text-slate-900">{docTitle}</h1>
          <p className="mt-1 text-sm text-slate-500">
            کالا: <b className="text-slate-700">{product.nameFa}</b> — برند {product.brand.name}
            {product.category.parent ? ` — دستهٔ ${product.category.parent.name}` : ""}
          </p>

          {/* بدنه سند */}
          <div className="mt-8 space-y-8">
            {sections.map((s, i) => (
              <section key={i}>
                <h2 className="mb-3 flex items-center gap-2 text-base font-black text-slate-800">
                  <span className="grid h-7 w-7 place-items-center rounded-lg bg-indigo-600 text-xs font-black text-white">
                    {new Intl.NumberFormat("fa-IR").format(i + 1)}
                  </span>
                  {s.title}
                </h2>

                {s.kind === "text" && <p className="text-sm leading-8 text-slate-600">{s.text}</p>}

                {s.kind === "bullets" && (
                  <ul className="space-y-2">
                    {s.items.map((it, j) => (
                      <li key={j} className="flex items-start gap-2 text-sm leading-7 text-slate-600">
                        <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
                        {it}
                      </li>
                    ))}
                  </ul>
                )}

                {s.kind === "steps" && (
                  <ol className="space-y-2.5">
                    {s.items.map((it, j) => (
                      <li key={j} className="flex items-start gap-3 text-sm leading-7 text-slate-600">
                        <span className="mt-1 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-indigo-50 text-xs font-black text-indigo-700">
                          {new Intl.NumberFormat("fa-IR").format(j + 1)}
                        </span>
                        {it}
                      </li>
                    ))}
                  </ol>
                )}

                {s.kind === "table" && (
                  <div className="overflow-hidden rounded-2xl border border-slate-200">
                    <table className="w-full text-sm">
                      <thead className="bg-slate-50">
                        <tr>
                          {s.head.map((h, j) => <th key={j} className="px-4 py-2.5 text-right font-black text-slate-600">{h}</th>)}
                        </tr>
                      </thead>
                      <tbody>
                        {s.rows.map((r, j) => (
                          <tr key={j} className={j % 2 === 0 ? "bg-white" : "bg-slate-50/70"}>
                            {r.map((c, k) => (
                              <td key={k} className={`border-t border-slate-100 px-4 py-2.5 leading-7 ${k === 0 ? "font-bold text-slate-700" : "text-slate-600"}`}>{c}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            ))}
          </div>

          {/* امضا و پانویس */}
          <footer className="mt-10 border-t border-slate-200 pt-6">
            <div className="grid gap-6 sm:grid-cols-2">
              <div className="text-sm text-slate-500">
                <div className="mb-6">مهر و امضای فروشگاه:</div>
                <div className="h-px w-56 border-t border-dashed border-slate-300" />
              </div>
              <div className="rounded-2xl bg-slate-50 p-4 text-xs leading-7 text-slate-500">
                پشتیبانی LEVINO: <b dir="ltr" className="text-slate-700">{SUPPORT_PHONE}</b>
                <br />
                این سند به‌صورت خودکار توسط سامانهٔ LEVINO برای کالای <b dir="ltr">{product.sku}</b> تولید شده است؛
                نسخهٔ چاپی آن همراه فاکتور رسمی خرید معتبر است.
              </div>
            </div>
          </footer>
        </article>

        <div className="no-print mt-4 text-center text-xs text-slate-400">
          {DOC_TYPE_FA[meta.code]} — سند دیجیتال LEVINO
        </div>
      </div>
    </div>
  );
}

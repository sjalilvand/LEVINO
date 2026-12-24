"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ProductCard, api, faNum, type ProductCardData } from "@/components/ui";

type Cat = { slug: string; name: string; icon: string | null; count: number; children: { slug: string; name: string; count: number; attributes: AttrDef[] }[] };
type AttrDef = { key: string; name: string; type: string; unit: string | null; options: string[] | null; isFilterable: boolean };
type Brand = { id: string; name: string };
type Resp = { items: ProductCardData[]; total: number; page: number; pageSize: number };

function FiltersContent(props: {
  q: string; setQ: (v: string) => void;
  cats: Cat[]; category: string; setCategory: (v: string) => void;
  activeLeaf: Cat["children"][number] | null;
  attrFilters: Record<string, string>; setAttrFilter: (key: string, v: string) => void;
  brands: Brand[]; selectedBrands: string[]; setSelectedBrands: (v: string[]) => void;
  min: string; setMin: (v: string) => void;
  max: string; setMax: (v: string) => void;
  inStock: boolean; setInStock: (v: boolean) => void;
}) {
  const {
    q, setQ, cats, category, setCategory, activeLeaf, attrFilters, setAttrFilter,
    brands, selectedBrands, setSelectedBrands, min, setMin, max, setMax, inStock, setInStock,
  } = props;
  const reset = () => { setCategory(""); };
  return (
    <div className="space-y-4">
      <div className="card p-4">
        <div className="label">جست‌وجو</div>
        <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="نام محصول…" />
      </div>

      <div className="card p-4">
        <div className="label">دسته‌ها</div>
        <button
          onClick={reset}
          className={`mb-2 block w-full rounded-xl px-3 py-2 text-right text-sm font-bold transition ${!category ? "bg-gradient-to-l from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-600/25" : "text-slate-600 hover:bg-slate-50"}`}
        >
          همه دسته‌ها
        </button>
        {cats.map((g) => (
          <div key={g.slug} className="mb-2">
            <div className="px-3 py-1 text-[11px] font-black text-slate-400">{g.name}</div>
            {g.children.map((leaf) => (
              <button
                key={leaf.slug}
                onClick={() => setCategory(leaf.slug)}
                className={`block w-full rounded-xl px-3 py-2 text-right text-sm transition ${category === leaf.slug ? "bg-indigo-50 font-black text-indigo-700" : "text-slate-600 hover:bg-slate-50"}`}
              >
                {leaf.name} <span className="text-[11px] font-normal text-slate-400">({faNum(leaf.count)})</span>
              </button>
            ))}
          </div>
        ))}
      </div>

      {activeLeaf?.attributes.filter((a) => a.isFilterable).length ? (
        <div className="card p-4">
          <div className="label">فیلتر ویژگی‌های {activeLeaf.name}</div>
          {activeLeaf.attributes.filter((a) => a.isFilterable).map((a) => (
            <div key={a.key} className="mb-3">
              <div className="mb-1 text-xs font-bold text-slate-600">{a.name}{a.unit ? ` (${a.unit})` : ""}</div>
              {a.type === "ENUM" || a.type === "BOOLEAN" ? (
                <select
                  className="input"
                  value={attrFilters[a.key] ?? ""}
                  onChange={(e) => { setAttrFilter(a.key, e.target.value); }}
                >
                  <option value="">همه</option>
                  {(a.type === "BOOLEAN"
                    ? [{ v: "true", l: "دارد" }, { v: "false", l: "ندارد" }]
                    : (a.options ?? []).map((o) => ({ v: o, l: o }))
                  ).map((o) => (
                    <option key={o.v} value={o.v}>{o.l}</option>
                  ))}
                </select>
              ) : (
                <input
                  className="input"
                  type="number"
                  placeholder="مقدار دقیق"
                  value={attrFilters[a.key] ?? ""}
                  onChange={(e) => { setAttrFilter(a.key, e.target.value); }}
                />
              )}
            </div>
          ))}
        </div>
      ) : null}

      <div className="card p-4">
        <div className="label">برند</div>
        <div className="max-h-48 space-y-1 overflow-y-auto">
          {brands.map((b) => (
            <label key={b.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-slate-700 hover:bg-slate-50">
              <input
                type="checkbox"
                className="h-4 w-4 accent-indigo-600"
                checked={selectedBrands.includes(b.id)}
                onChange={(e) => {
                  setSelectedBrands(e.target.checked ? [...selectedBrands, b.id] : selectedBrands.filter((x) => x !== b.id));
                }}
              />
              {b.name}
            </label>
          ))}
        </div>
      </div>

      <div className="card p-4">
        <div className="label">محدوده قیمت (تومان)</div>
        <div className="flex gap-2">
          <input className="input" inputMode="numeric" placeholder="از" value={min} onChange={(e) => setMin(e.target.value)} />
          <input className="input" inputMode="numeric" placeholder="تا" value={max} onChange={(e) => setMax(e.target.value)} />
        </div>
        <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm text-slate-600">
          <input type="checkbox" className="h-4 w-4 accent-indigo-600" checked={inStock} onChange={(e) => setInStock(e.target.checked)} />
          فقط کالاهای موجود
        </label>
      </div>
    </div>
  );
}

function ProductsContent() {
  const sp = useSearchParams();
  const router = useRouter();
  const [cats, setCats] = useState<Cat[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [data, setData] = useState<Resp | null>(null);
  const [loading, setLoading] = useState(true);
  const [filterOpen, setFilterOpen] = useState(false);

  // ── همه فیلترها مستقیم از URL خوانده می‌شوند (منبع واحد حقیقت) ──
  // این کار باعث می‌شود: کلیک دسته از منو وقتی روی همین صفحه‌اییم فوراً اعمال شود،
  // دکمه بازگشت مرورگر و اشتراک‌گذاری لینک درست کار کند و صفحه‌بندی در URL ثبت شود.
  const q = sp.get("q") ?? "";
  const category = sp.get("category") ?? "";
  const min = sp.get("min") ?? "";
  const max = sp.get("max") ?? "";
  const sort = sp.get("sort") ?? "newest";
  const inStock = sp.get("instock") === "1";
  const selectedBrands = useMemo(() => sp.getAll("brand").filter(Boolean), [sp]);
  const attrFilters = useMemo(() => {
    const o: Record<string, string> = {};
    for (const [k, v] of sp.entries()) if (k.startsWith("attr.") && v) o[k.slice(5)] = v;
    return o;
  }, [sp]);
  const page = Math.max(1, Math.floor(Number(sp.get("page") ?? "1") || 1));

  // ── تغییر هر فیلتر = تغییر URL (بدون رفرش کامل و بدون اسکرول) ──
  const applyParams = useCallback((patch: Record<string, string | string[] | null>) => {
    const next = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(patch)) {
      next.delete(k);
      if (v === null || v === undefined || v === "") continue;
      if (Array.isArray(v)) v.forEach((x) => next.append(k, x));
      else next.set(k, String(v));
    }
    router.replace(`/products?${next.toString()}`, { scroll: false });
  }, [sp, router]);

  const clearAttrsPatch = useMemo(() => {
    const p: Record<string, string | string[] | null> = {};
    for (const k of Object.keys(attrFilters)) p[`attr.${k}`] = null;
    return p;
  }, [attrFilters]);

  const setCategory = useCallback((v: string) => {
    applyParams({ category: v || null, page: null, ...clearAttrsPatch });
  }, [applyParams, clearAttrsPatch]);

  const setAttrFilter = useCallback((key: string, v: string) => {
    applyParams({ [`attr.${key}`]: v || null, page: null });
  }, [applyParams]);

  const setSelectedBrands = useCallback((v: string[]) => {
    applyParams({ brand: v.length ? v : null, page: null });
  }, [applyParams]);

  const setMin = useCallback((v: string) => { applyParams({ min: v || null, page: null }); }, [applyParams]);
  const setMax = useCallback((v: string) => { applyParams({ max: v || null, page: null }); }, [applyParams]);
  const setInStock = useCallback((v: boolean) => { applyParams({ instock: v ? "1" : null, page: null }); }, [applyParams]);

  // جست‌وجو: تایپ روان + اعمال با تأخیر کوتاه در URL
  const [qInput, setQInput] = useState(q);
  const qTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => { setQInput(q); }, [q]);
  const setQ = useCallback((v: string) => {
    setQInput(v);
    if (qTimer.current) clearTimeout(qTimer.current);
    qTimer.current = setTimeout(() => applyParams({ q: v.trim() || null, page: null }), 450);
  }, [applyParams]);
  useEffect(() => () => { if (qTimer.current) clearTimeout(qTimer.current); }, []);

  const setSort = useCallback((v: string) => { applyParams({ sort: v === "newest" ? null : v, page: null }); }, [applyParams]);
  const goPage = useCallback((n: number) => {
    applyParams({ page: n > 1 ? String(n) : null });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [applyParams]);

  const clearAll = useCallback(() => {
    const patch: Record<string, string | string[] | null> = { q: null, category: null, brand: null, min: null, max: null, instock: null, sort: null, page: null };
    for (const k of Object.keys(attrFilters)) patch[`attr.${k}`] = null;
    setQInput("");
    applyParams(patch);
  }, [applyParams, attrFilters]);

  useEffect(() => {
    api<{ categories: Cat[] }>("/api/v1/categories").then((d) => setCats(d.categories)).catch(() => {});
    api<{ brands: Brand[] }>("/api/v1/brands").then((d) => setBrands(d.brands)).catch(() => {});
  }, []);

  const activeLeaf = useMemo(() => {
    for (const g of cats) {
      const leaf = g.children.find((c) => c.slug === category);
      if (leaf) return leaf;
    }
    return null;
  }, [cats, category]);

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (category) params.set("category", category);
    selectedBrands.forEach((b) => params.append("brand", b));
    if (min) params.set("min", min);
    if (max) params.set("max", max);
    if (sort) params.set("sort", sort);
    if (inStock) params.set("instock", "1");
    for (const [k, v] of Object.entries(attrFilters)) if (v) params.set(`attr.${k}`, v);
    params.set("page", String(page));
    params.set("pageSize", "12");
    try {
      const d = await api<Resp>(`/api/v1/products?${params.toString()}`);
      setData(d);
    } catch {
      setData({ items: [], total: 0, page: 1, pageSize: 12 });
    }
    setLoading(false);
  }, [q, category, selectedBrands, min, max, sort, inStock, attrFilters, page]);

  useEffect(() => { load(); }, [load]);

  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  // شماره صفحات با پنجره حول صفحه فعلی
  const pageNumbers = useMemo(() => {
    const win = 2;
    const set = new Set<number>([1, totalPages, page - win, page - 1, page, page + 1, page + win]);
    const arr = [...set].filter((n) => n >= 1 && n <= totalPages).sort((a, b) => a - b);
    const out: (number | "…")[] = [];
    let prev = 0;
    for (const n of arr) {
      if (n - prev > 1) out.push("…");
      out.push(n);
      prev = n;
    }
    return out;
  }, [page, totalPages]);

  const filters = {
    q: qInput, setQ,
    cats, category, setCategory,
    activeLeaf, attrFilters, setAttrFilter,
    brands, selectedBrands, setSelectedBrands,
    min, setMin, max, setMax,
    inStock, setInStock,
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
      {/* ستون فیلتر — دسکتاپ */}
      <aside className="hidden lg:block">
        <FiltersContent {...filters} />
      </aside>

      {/* کشوی فیلتر — موبایل */}
      {filterOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <div className="absolute inset-0 bg-slate-950/50 backdrop-blur-sm" onClick={() => setFilterOpen(false)} />
          <div className="fade-up absolute inset-y-0 right-0 w-[320px] max-w-[88vw] overflow-y-auto rounded-l-3xl bg-slate-50 p-4 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <span className="font-black text-slate-900">فیلترها</span>
              <button onClick={() => setFilterOpen(false)} className="rounded-xl bg-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600">بستن</button>
            </div>
            <FiltersContent {...filters} />
            <button onClick={() => setFilterOpen(false)} className="btn-primary mt-4 w-full">مشاهده نتایج</button>
          </div>
        </div>
      )}

      {/* نتایج */}
      <div>
        {/* نوار بالا — شامل دکمه فیلتر موبایل */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <button onClick={() => setFilterOpen(true)} className="btn-outline btn-sm lg:hidden">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="h-4 w-4"><path d="M4 6h16M7 12h10M10 18h4" /></svg>
              فیلترها
            </button>
            <div className="text-sm font-bold text-slate-500">
              {data ? `${faNum(data.total)} محصول یافت شد` : "در حال بارگذاری…"}
            </div>
            {activeLeaf && (
              <button onClick={() => setCategory("")} className="badge bg-indigo-50 text-indigo-700 hover:bg-indigo-100" title="حذف فیلتر دسته">
                {activeLeaf.name} ✕
              </button>
            )}
            {q && <button onClick={() => setQ("")} className="badge bg-slate-100 text-slate-600 hover:bg-slate-200">جست‌وجو: {q} ✕</button>}
          </div>
          <select className="input max-w-48 text-sm" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="newest">جدیدترین</option>
            <option value="price_asc">ارزان‌ترین</option>
            <option value="price_desc">گران‌ترین</option>
          </select>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="skeleton h-80" />
            ))}
          </div>
        ) : data && data.items.length > 0 ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
            {data.items.map((p) => <ProductCard key={p.id} p={p} />)}
          </div>
        ) : (
          <div className="card p-12 text-center">
            <div className="text-3xl">🔍</div>
            <div className="mt-3 font-black text-slate-600">محصولی با این فیلترها یافت نشد</div>
            <button onClick={clearAll} className="btn-soft mt-4">پاک‌سازی فیلترها</button>
          </div>
        )}

        {/* صفحه‌بندی — شماره‌ای و همگام با URL */}
        {totalPages > 1 && (
          <div className="mt-8 flex flex-wrap items-center justify-center gap-1.5">
            <button disabled={page <= 1} onClick={() => goPage(page - 1)} className="btn-outline btn-sm">قبلی</button>
            {pageNumbers.map((n, i) =>
              n === "…" ? (
                <span key={`e${i}`} className="px-1 text-slate-400">…</span>
              ) : (
                <button
                  key={n}
                  onClick={() => goPage(n)}
                  className={`h-9 min-w-9 rounded-xl px-2 text-sm font-bold transition ${n === page ? "bg-gradient-to-l from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-600/25" : "border border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:text-indigo-600"}`}
                >
                  {faNum(n)}
                </button>
              )
            )}
            <button disabled={page >= totalPages} onClick={() => goPage(page + 1)} className="btn-outline btn-sm">بعدی</button>
            <span className="mx-2 text-xs font-bold text-slate-400">صفحه {faNum(page)} از {faNum(totalPages)}</span>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ProductsPage() {
  return (
    <Suspense fallback={<div className="card p-10 text-center text-slate-400">در حال بارگذاری…</div>}>
      <ProductsContent />
    </Suspense>
  );
}

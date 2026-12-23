"use client";

import { useCallback, useEffect, useState } from "react";
import { api, faNum } from "@/components/ui";

type Attr = { id: string; key: string; name: string; type: string; unit: string | null; options: string[] | null; isRequired: boolean; isFilterable: boolean };
type Group = { id: string; slug: string; name: string; count: number; children: { id: string; slug: string; name: string; count: number; attributes: Attr[] }[] };

export default function AdminCategoriesPage() {
  const [groups, setGroups] = useState<Group[]>([]);
  const [selected, setSelected] = useState<{ id: string; slug: string; name: string } | null>(null);
  const [newCat, setNewCat] = useState({ name: "", slug: "", parentId: "" });
  const [newAttr, setNewAttr] = useState({ key: "", name: "", type: "STRING", unit: "", options: "", isRequired: false, isFilterable: false });
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const d = await api<{ categories: Group[] }>("/api/v1/categories");
    setGroups(d.categories);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function createCategory() {
    try {
      await api("/api/v1/admin/categories", { body: { name: newCat.name, slug: newCat.slug, parentId: newCat.parentId || undefined } });
      setMsg("دسته ایجاد شد");
      setNewCat({ name: "", slug: "", parentId: "" });
      await load();
    } catch (e) { setMsg((e as Error).message); }
  }

  async function createAttr() {
    if (!selected) return;
    try {
      await api(`/api/v1/admin/categories/${selected.id}/attributes`, {
        body: {
          key: newAttr.key, name: newAttr.name, type: newAttr.type, unit: newAttr.unit || undefined,
          options: newAttr.type === "ENUM" && newAttr.options ? newAttr.options.split("|").map((s) => s.trim()) : undefined,
          isRequired: newAttr.isRequired, isFilterable: newAttr.isFilterable,
        },
      });
      setMsg("ویژگی تعریف شد");
      setNewAttr({ key: "", name: "", type: "STRING", unit: "", options: "", isRequired: false, isFilterable: false });
      await load();
    } catch (e) { setMsg((e as Error).message); }
  }

  async function deleteAttr(attributeId: string) {
    if (!selected) return;
    try {
      await api(`/api/v1/admin/categories/${selected.id}/attributes?attributeId=${attributeId}`, { method: "DELETE" });
      await load();
    } catch (e) { setMsg((e as Error).message); }
  }

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-black text-slate-800">دسته‌ها و ویژگی‌های پویا</h1>
      {msg && <div className="rounded-xl bg-slate-100 px-4 py-2 text-sm text-slate-700">{msg}</div>}

      <div className="grid gap-5 xl:grid-cols-[1fr_420px]">
        <div className="space-y-3">
          {groups.map((g) => (
            <div key={g.id} className="card p-4">
              <div className="mb-2 flex items-center justify-between">
                <b className="text-slate-800">{g.name}</b>
                <span className="text-xs text-slate-400">{faNum(g.count)} محصول — slug: {g.slug}</span>
              </div>
              <div className="space-y-2">
                {g.children.map((leaf) => (
                  <button
                    key={leaf.id}
                    onClick={() => setSelected({ id: leaf.id, slug: leaf.slug, name: leaf.name })}
                    className={`w-full rounded-xl border p-3 text-right transition ${selected?.id === leaf.id ? "border-emerald-500 bg-emerald-50" : "border-slate-200 hover:bg-slate-50"}`}
                  >
                    <div className="flex items-center justify-between">
                      <b className="text-sm text-slate-700">{leaf.name}</b>
                      <span className="text-xs text-slate-400">{faNum(leaf.count)} محصول</span>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {leaf.attributes.map((a) => (
                        <span key={a.id} className="badge bg-slate-100 text-slate-600">
                          {a.name} ({a.key}){a.isRequired ? " *" : ""}{a.isFilterable ? " ⌕" : ""}
                        </span>
                      ))}
                      {leaf.attributes.length === 0 && <span className="text-xs text-slate-400">بدون ویژگی</span>}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-4">
          <div className="card p-5">
            <h2 className="mb-3 font-black text-slate-800">دسته جدید</h2>
            <div className="space-y-2">
              <input className="input" placeholder="نام دسته" value={newCat.name} onChange={(e) => setNewCat({ ...newCat, name: e.target.value })} />
              <input className="input" dir="ltr" placeholder="slug (مثلاً dishwasher)" value={newCat.slug} onChange={(e) => setNewCat({ ...newCat, slug: e.target.value })} />
              <select className="input" value={newCat.parentId} onChange={(e) => setNewCat({ ...newCat, parentId: e.target.value })}>
                <option value="">گروه ریشه (بدون والد)</option>
                {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
              <button onClick={createCategory} className="btn-primary w-full">ایجاد دسته</button>
            </div>
          </div>

          <div className="card p-5">
            <h2 className="mb-1 font-black text-slate-800">
              ویژگی جدید {selected && <>برای «{selected.name}»</>}
            </h2>
            <p className="mb-3 text-xs text-slate-400">نوع داده، واحد و اجباری‌بودن هر ویژگی اینجا تعریف می‌شود (بخش ۵ سند).</p>
            <div className="space-y-2">
              <input className="input" dir="ltr" placeholder="key (مثلاً capacity_l)" value={newAttr.key} onChange={(e) => setNewAttr({ ...newAttr, key: e.target.value })} disabled={!selected} />
              <input className="input" placeholder="نام نمایشی" value={newAttr.name} onChange={(e) => setNewAttr({ ...newAttr, name: e.target.value })} disabled={!selected} />
              <select className="input" value={newAttr.type} onChange={(e) => setNewAttr({ ...newAttr, type: e.target.value })} disabled={!selected}>
                <option value="STRING">متن</option>
                <option value="NUMBER">عدد</option>
                <option value="BOOLEAN">بولی (دارد/ندارد)</option>
                <option value="ENUM">انتخابی</option>
              </select>
              {newAttr.type === "ENUM" && (
                <input className="input" placeholder="گزینه‌ها با جداکننده |" value={newAttr.options} onChange={(e) => setNewAttr({ ...newAttr, options: e.target.value })} />
              )}
              <input className="input" placeholder="واحد (اختیاری — لیتر، وات، BTU …)" value={newAttr.unit} onChange={(e) => setNewAttr({ ...newAttr, unit: e.target.value })} disabled={!selected} />
              <div className="flex gap-4 text-sm">
                <label className="flex items-center gap-2"><input type="checkbox" checked={newAttr.isRequired} onChange={(e) => setNewAttr({ ...newAttr, isRequired: e.target.checked })} /> اجباری</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={newAttr.isFilterable} onChange={(e) => setNewAttr({ ...newAttr, isFilterable: e.target.checked })} /> قابل فیلتر</label>
              </div>
              <button onClick={createAttr} disabled={!selected} className="btn-primary w-full">تعریف ویژگی</button>
            </div>

            {selected && (
              <div className="mt-4 border-t border-slate-100 pt-4">
                <div className="mb-2 text-sm font-bold text-slate-600">ویژگی‌های «{selected.name}»</div>
                {groups.flatMap((g) => g.children).find((c) => c.id === selected.id)?.attributes.map((a) => (
                  <div key={a.id} className="mb-2 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-sm">
                    <span>
                      <b>{a.name}</b> <span className="text-xs text-slate-400" dir="ltr">({a.key})</span>
                      <span className="text-xs text-slate-400"> — {a.type}{a.unit ? ` — ${a.unit}` : ""}{a.isRequired ? " — اجباری" : ""}{a.isFilterable ? " — فیلتر" : ""}</span>
                    </span>
                    <button onClick={() => deleteAttr(a.id)} className="btn-danger btn-sm">حذف</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

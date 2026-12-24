"use client";

import { useEffect, useRef, useState } from "react";
import { api, faNum, faDateTime, StatusBadge } from "@/components/ui";

type Job = {
  id: string; filename: string; mode: string; status: string;
  totalRows: number; okRows: number; errorRows: number; warnRows: number; createdAt: string;
};
type PreviewRow = { rowNo: number; sku: string | null; status: string; message: string | null };

export default function AdminImportsPage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [mode, setMode] = useState<"DRY_RUN" | "COMMIT">("DRY_RUN");
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<{ job: Job; preview: PreviewRow[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function loadJobs() {
    const d = await api<{ jobs: Job[] }>("/api/v1/admin/imports");
    setJobs(d.jobs);
  }
  useEffect(() => { loadJobs(); }, []);

  async function upload() {
    if (!file) { setMsg("ابتدا فایل CSV را انتخاب کنید"); return; }
    setBusy(true);
    setMsg(null);
    setResult(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("mode", mode);
      const d = await api<{ job: Job; preview: PreviewRow[] }>("/api/v1/admin/imports/products", { formData: fd });
      setResult(d);
      await loadJobs();
    } catch (e) {
      setMsg((e as Error).message);
    }
    setBusy(false);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-black text-slate-800">ورود گروهی محصولات (Excel/CSV)</h1>
        <a href="/api/v1/admin/imports/template" className="btn-outline">دانلود قالب استاندارد CSV</a>
      </div>

      <div className="card p-5">
        <h2 className="mb-2 font-black text-slate-800">بارگذاری فایل</h2>
        <p className="mb-4 text-xs leading-6 text-slate-400">
          ستون‌ها: sku، name_fa، name_latin، model، brand، category_slug، price_cash_toman، price_market_toman،
          stock، warranty_months، is_heavy، requires_install، status، supplier_code، attributes (key=value|…)، image_url
          <br />فایل با UTF-8 و جداکننده کاما ذخیره شود. کلید تطبیق SKU است؛ نام به‌تنهایی کافی نیست (بخش ۷ سند).
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <input ref={fileRef} type="file" accept=".csv,text/csv" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="text-sm" />
          <select className="input max-w-52" value={mode} onChange={(e) => setMode(e.target.value as "DRY_RUN" | "COMMIT")}>
            <option value="DRY_RUN">حالت آزمایشی (Dry Run — بدون تغییر داده)</option>
            <option value="COMMIT">اجرای نهایی (درج/به‌روزرسانی)</option>
          </select>
          <button onClick={upload} disabled={busy || !file} className="btn-primary">بارگذاری و پردازش</button>
        </div>
        {msg && <div className="mt-3 rounded-xl bg-rose-50 px-4 py-2 text-sm text-rose-700">{msg}</div>}
      </div>

      {result && (
        <div className="card p-5">
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <b>نتیجه: {result.job.filename}</b>
            <StatusBadge status={result.job.mode === "COMMIT" ? "COMPLETE" : "PENDING"} label={result.job.mode === "COMMIT" ? "اجرا نهایی" : "آزمایشی"} />
            <span className="badge bg-emerald-100 text-emerald-800">موفق: {faNum(result.job.okRows)}</span>
            <span className="badge bg-amber-100 text-amber-800">هشدار: {faNum(result.job.warnRows)}</span>
            <span className="badge bg-rose-100 text-rose-800">خطا: {faNum(result.job.errorRows)}</span>
            <a href={`/api/v1/admin/imports/${result.job.id}/report`} className="btn-outline btn-sm mr-auto">دانلود گزارش خطا (CSV)</a>
          </div>
          {result.job.mode === "DRY_RUN" && result.job.errorRows === 0 && (
            <div className="rounded-xl bg-emerald-50 px-4 py-2 text-sm text-emerald-800">
              فایل سالم است. برای اعمال تغییرات، دوباره با حالت «اجرای نهایی» بارگذاری کنید.
            </div>
          )}
          <div className="mt-3 max-h-80 overflow-y-auto rounded-xl border border-slate-100">
            <table className="w-full">
              <thead className="sticky top-0 bg-slate-50">
                <tr><th className="th">ردیف</th><th className="th">SKU</th><th className="th">وضعیت</th><th className="th">پیام</th></tr>
              </thead>
              <tbody>
                {result.preview.map((r) => (
                  <tr key={r.rowNo} className="border-t border-slate-100">
                    <td className="td">{faNum(r.rowNo)}</td>
                    <td className="td" dir="ltr">{r.sku ?? "—"}</td>
                    <td className="td"><StatusBadge status={r.status} /></td>
                    <td className="td text-xs text-slate-500">{r.message ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="card overflow-x-auto">
        <h2 className="p-5 pb-3 font-black text-slate-800">تاریخچه کارها</h2>
        <table className="w-full min-w-[720px]">
          <thead className="bg-slate-50">
            <tr><th className="th">فایل</th><th className="th">حالت</th><th className="th">موفق</th><th className="th">خطا</th><th className="th">هشدار</th><th className="th">زمان</th><th className="th">گزارش</th></tr>
          </thead>
          <tbody>
            {jobs.map((j) => (
              <tr key={j.id} className="border-t border-slate-100">
                <td className="td">{j.filename}</td>
                <td className="td">{j.mode === "COMMIT" ? "اجرای نهایی" : "آزمایشی"}</td>
                <td className="td">{faNum(j.okRows)}</td>
                <td className="td">{faNum(j.errorRows)}</td>
                <td className="td">{faNum(j.warnRows)}</td>
                <td className="td text-xs text-slate-400">{faDateTime(j.createdAt)}</td>
                <td className="td"><a href={`/api/v1/admin/imports/${j.id}/report`} className="text-xs font-bold text-emerald-700">CSV</a></td>
              </tr>
            ))}
            {jobs.length === 0 && <tr><td className="td" colSpan={7}>کار ورودی ثبت نشده است</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

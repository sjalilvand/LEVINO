// پارسر CSV سبک (RFC 4180) — برای ورود گروهی محصولات (بخش ۷ سند)

export type CsvTable = string[][];

export function parseCsv(text: string): CsvTable {
  // حذف BOM
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const rows: CsvTable = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i += 2; continue; }
        inQuotes = false; i++; continue;
      }
      field += ch; i++; continue;
    }
    if (ch === '"') { inQuotes = true; i++; continue; }
    if (ch === ",") { row.push(field); field = ""; i++; continue; }
    if (ch === "\r") { i++; continue; }
    if (ch === "\n") { row.push(field); rows.push(row); row = []; field = ""; i++; continue; }
    field += ch; i++;
  }
  if (field.length > 0 || row.length > 0) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim().length > 0));
}

export function tableToObjects(table: CsvTable): Record<string, string>[] {
  if (table.length === 0) return [];
  const headers = table[0].map((h) => h.trim());
  return table.slice(1).map((r) => {
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => { obj[h] = (r[idx] ?? "").trim(); });
    return obj;
  });
}

export function toCsv(rows: (string | number | null | undefined)[][], withBom = true): string {
  const esc = (v: string | number | null | undefined) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const body = rows.map((r) => r.map(esc).join(",")).join("\r\n");
  return (withBom ? "\uFEFF" : "") + body;
}

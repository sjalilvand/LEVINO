"use client";

import { Icon } from "@/components/ui";

export function PrintButton() {
  return (
    <button onClick={() => window.print()} className="btn-primary flex items-center gap-2 print:hidden">
      <Icon d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v8H6z" className="h-4 w-4" />
      چاپ / ذخیره PDF
    </button>
  );
}

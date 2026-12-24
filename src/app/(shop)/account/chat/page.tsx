"use client";

import { useEffect, useRef, useState } from "react";
import { api, faDateTime } from "@/components/ui";

type Msg = { id: string; senderRole: string; senderName: string | null; body: string; createdAt: string };
type ThreadData = { thread: { id: string; status: string; unreadForUser: number }; messages: Msg[] };

export default function ChatPage() {
  const [data, setData] = useState<ThreadData | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  async function load() {
    try {
      const d = await api<ThreadData>("/api/v1/chat");
      setData((prev) => {
        // در polling فقط پیام‌های جدید می‌آیند؛ با پیام‌های قبلی ادغام می‌کنیم
        if (!prev || prev.thread.id !== d.thread.id) return d;
        const seen = new Set(prev.messages.map((m) => m.id));
        return { thread: d.thread, messages: [...prev.messages, ...d.messages.filter((m) => !seen.has(m.id))] };
      });
    } catch (e) {
      setError((e as Error).message);
    }
  }

  useEffect(() => {
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (data?.messages.length) {
      boxRef.current?.scrollTo({ top: boxRef.current.scrollHeight });
      api("/api/v1/chat/read", { method: "POST", body: {} }).catch(() => {});
    }
  }, [data?.messages.length, data?.thread.id]);

  async function send() {
    if (!text.trim()) return;
    setBusy(true);
    try {
      await api("/api/v1/chat", { body: { body: text.trim() } });
      setText("");
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  }

  const msgs = data?.messages ?? [];

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-black text-slate-900">گفتگو با پشتیبانی</h1>
        {data?.thread.status === "CLOSED" && <span className="badge bg-slate-100 text-slate-500">گفتگو بسته شده — ارسال پیام دوباره باز می‌کند</span>}
      </div>

      <p className="rounded-2xl bg-indigo-50 px-4 py-3 text-xs leading-6 text-indigo-800">
        سؤال درباره کالا، وضعیت سفارش یا درخواست شارژ کیف پول را همین‌جا بپرسید؛ کارشناسان پشتیبانی در ساعات اداری پاسخ می‌دهند و پاسخ‌ها با اعلان خبر می‌دهند.
      </p>

      <div ref={boxRef} className="card h-[55vh] space-y-3 overflow-y-auto p-5">
        {msgs.length === 0 && (
          <div className="grid h-full place-items-center text-center text-sm text-slate-400">
            <div>
              <div className="text-4xl">💬</div>
              <div className="mt-2 font-bold text-slate-600">گفتگو را شروع کنید</div>
              <div className="mt-1 text-xs">اولین پیام شما را پشتیبانی LEVINO پاسخ می‌دهد</div>
            </div>
          </div>
        )}
        {msgs.map((m) => {
          const mine = m.senderRole === "CUSTOMER";
          return (
            <div key={m.id} className={`flex ${mine ? "justify-start" : "justify-end"}`}>
              <div className={`max-w-[80%] rounded-3xl px-4 py-2.5 text-sm leading-6 ${mine ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-800"}`}>
                {!mine && m.senderName && <div className="mb-1 text-[10px] font-black text-violet-600">{m.senderName} — پشتیبانی</div>}
                <p className="whitespace-pre-wrap">{m.body}</p>
                <div className={`mt-1 text-[10px] ${mine ? "text-indigo-200" : "text-slate-400"}`}>{faDateTime(m.createdAt)}</div>
              </div>
            </div>
          );
        })}
      </div>

      {error && <div className="rounded-2xl bg-rose-50 px-4 py-2.5 text-sm font-bold text-rose-700">{error}</div>}

      <div className="card flex items-end gap-2 p-3">
        <textarea
          className="input min-h-12 flex-1 resize-none"
          rows={2}
          placeholder="پیام خود را بنویسید…"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); }
          }}
        />
        <button onClick={send} disabled={busy || !text.trim()} className="btn-primary shrink-0 disabled:opacity-40">ارسال</button>
      </div>
    </div>
  );
}

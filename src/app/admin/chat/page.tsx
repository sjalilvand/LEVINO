"use client";

import { useEffect, useRef, useState } from "react";
import { api, faDateTime, faNum } from "@/components/ui";

type Thread = {
  id: string; status: string; unreadForStaff: number; lastMessageAt: string;
  user: { id: string; name: string | null; phone: string };
  lastMessage: { body: string; senderRole: string; createdAt: string } | null;
};
type Msg = { id: string; senderRole: string; senderName: string | null; body: string; createdAt: string };

export default function AdminChatPage() {
  const [threads, setThreads] = useState<Thread[]>([]);
  const [totalUnread, setTotalUnread] = useState(0);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [activeThread, setActiveThread] = useState<Thread | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  async function loadThreads() {
    const d = await api<{ threads: Thread[]; totalUnread: number }>("/api/v1/admin/chat");
    setThreads(d.threads);
    setTotalUnread(d.totalUnread);
    return d.threads;
  }

  async function loadMessages(id: string, incremental = false) {
    const after = incremental && messages.length > 0 ? encodeURIComponent(messages[messages.length - 1].createdAt) : "";
    const d = await api<{ thread: { id: string; status: string; unreadForStaff: number; user: { id: string; name: string | null; phone: string } }; messages: Msg[] }>(
      `/api/v1/admin/chat/${id}${after ? `?after=${after}` : ""}`
    );
    setActiveThread({ id: d.thread.id, status: d.thread.status, unreadForStaff: d.thread.unreadForStaff, lastMessageAt: "", user: d.thread.user, lastMessage: null });
    setMessages((prev) => {
      if (!incremental) return d.messages;
      const seen = new Set(prev.map((m) => m.id));
      return [...prev, ...d.messages.filter((m) => !seen.has(m.id))];
    });
  }

  useEffect(() => { loadThreads(); }, []);

  // polling گفتگوی فعال + فهرست
  useEffect(() => {
    if (!activeId) return;
    const t = setInterval(() => {
      loadMessages(activeId, true).catch(() => {});
      loadThreads().catch(() => {});
    }, 5000);
    return () => clearInterval(t);
  }, [activeId, messages.length]);

  useEffect(() => { boxRef.current?.scrollTo({ top: boxRef.current.scrollHeight }); }, [messages.length]);

  async function openThread(t: Thread) {
    setActiveId(t.id);
    setActiveThread(t);
    await loadMessages(t.id);
  }

  async function reply() {
    if (!activeId || !text.trim()) return;
    setBusy(true);
    try {
      await api(`/api/v1/admin/chat/${activeId}`, { body: { body: text.trim() } });
      setText("");
      await loadMessages(activeId, true);
    } catch { /* پیام خطا */ }
    setBusy(false);
  }

  async function setThreadStatus(status: string) {
    if (!activeId) return;
    await api(`/api/v1/admin/chat/${activeId}`, { method: "PATCH", body: { status } });
    await loadThreads();
    await loadMessages(activeId);
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
      <div className="card flex max-h-[75vh] flex-col overflow-hidden p-0">
        <div className="flex items-center justify-between border-b border-slate-100 p-4">
          <h1 className="font-black text-slate-800">گفتگوهای مشتریان</h1>
          {totalUnread > 0 && <span className="badge bg-rose-100 text-rose-700">{faNum(totalUnread)} پاسخ‌داده‌نشده</span>}
        </div>
        <div className="flex-1 overflow-y-auto">
          {threads.length === 0 && <div className="p-6 text-center text-sm text-slate-400">هنوز گفتگویی شروع نشده است</div>}
          {threads.map((t) => (
            <button
              key={t.id}
              onClick={() => openThread(t)}
              className={`block w-full border-b border-slate-100 p-4 text-right transition ${activeId === t.id ? "bg-emerald-50" : "hover:bg-slate-50"}`}
            >
              <div className="flex items-center justify-between">
                <b className="text-sm text-slate-800">{t.user.name ?? t.user.phone}</b>
                {t.unreadForStaff > 0 && (
                  <span className="grid h-5 min-w-5 place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-black text-white">
                    {faNum(t.unreadForStaff)}
                  </span>
                )}
              </div>
              <div className="mt-1 line-clamp-1 text-xs text-slate-500" dir="auto">{t.lastMessage?.body ?? "—"}</div>
              <div className="mt-1 flex items-center justify-between text-[10px] text-slate-400">
                <span dir="ltr">{t.user.phone}</span>
                <span>{faDateTime(t.lastMessageAt)}</span>
              </div>
            </button>
          ))}
        </div>
      </div>

      <div className="card flex max-h-[75vh] flex-col overflow-hidden p-0">
        {!activeThread ? (
          <div className="grid flex-1 place-items-center text-sm text-slate-400">یک گفتگو را از فهرست انتخاب کنید</div>
        ) : (
          <>
            <div className="flex items-center justify-between border-b border-slate-100 p-4">
              <div>
                <b className="text-slate-800">{activeThread.user.name ?? activeThread.user.phone}</b>
                <span className="text-xs text-slate-400" dir="ltr"> — {activeThread.user.phone}</span>
              </div>
              <button
                onClick={() => setThreadStatus(activeThread.status === "OPEN" ? "CLOSED" : "OPEN")}
                className={`btn-sm rounded-xl px-3 py-1.5 text-xs font-bold ${activeThread.status === "OPEN" ? "bg-slate-100 text-slate-600 hover:bg-slate-200" : "bg-emerald-50 text-emerald-700"}`}
              >
                {activeThread.status === "OPEN" ? "بستن گفتگو" : "باز کردن دوباره"}
              </button>
            </div>
            <div ref={boxRef} className="flex-1 space-y-3 overflow-y-auto p-5">
              {messages.length === 0 && <div className="grid h-full place-items-center text-sm text-slate-400">پیامی نیست</div>}
              {messages.map((m) => {
                const mine = m.senderRole === "STAFF";
                return (
                  <div key={m.id} className={`flex ${mine ? "justify-start" : "justify-end"}`}>
                    <div className={`max-w-[75%] rounded-3xl px-4 py-2.5 text-sm leading-6 ${mine ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-800"}`}>
                      {!mine && m.senderName && <div className="mb-1 text-[10px] font-black text-indigo-600">{m.senderName}</div>}
                      <p className="whitespace-pre-wrap">{m.body}</p>
                      <div className={`mt-1 text-[10px] ${mine ? "text-emerald-200" : "text-slate-400"}`}>{faDateTime(m.createdAt)}</div>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="flex items-end gap-2 border-t border-slate-100 p-3">
              <textarea
                className="input min-h-12 flex-1 resize-none"
                rows={2}
                placeholder="پاسخ به مشتری…"
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); reply(); } }}
              />
              <button onClick={reply} disabled={busy || !text.trim()} className="btn-primary shrink-0 disabled:opacity-40">ارسال</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

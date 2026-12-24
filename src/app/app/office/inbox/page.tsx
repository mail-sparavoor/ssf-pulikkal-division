"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import AppShell from "@/components/app/AppShell";
import { ArrowLeft, Loader2, Send, CheckCircle2, Clock } from "lucide-react";

interface InboxRow {
    id: string;
    category: string;
    message: string;
    status: string;
    adminReply?: string | null;
    member: { name: string | null; mobile: string | null; sector: string | null; unit: string | null };
    meeting?: { name: string } | null;
}

export default function AppOfficeInboxPage() {
    const [items, setItems] = useState<InboxRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [drafts, setDrafts] = useState<Record<string, string>>({});
    const [savingId, setSavingId] = useState<string | null>(null);

    const loadInbox = useCallback(async () => {
        setLoading(true);
        try {
            const res = await fetch("/api/app/office/inbox");
            if (res.ok) {
                const d = await res.json();
                setItems(d.feedbacks || []);
            }
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadInbox();
    }, [loadInbox]);

    const handleReply = async (row: InboxRow) => {
        setSavingId(row.id);
        try {
            const res = await fetch("/api/app/office/inbox", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    id: row.id,
                    adminReply: drafts[row.id] ?? row.adminReply ?? "",
                }),
            });
            if (res.ok) await loadInbox();
        } finally {
            setSavingId(null);
        }
    };

    return (
        <AppShell>
            <Link href="/app" className="inline-flex items-center gap-1 text-xs font-semibold text-gray-500">
                <ArrowLeft size={14} /> Back
            </Link>

            <h1 className="text-lg font-bold text-gray-900">Office Inbox (Leave, Agenda &amp; Feedback)</h1>

            {loading ? (
                <div className="py-12 text-center text-gray-400 text-xs">
                    <Loader2 size={20} className="animate-spin mx-auto mb-2" />
                    Loading...
                </div>
            ) : items.length === 0 ? (
                <div className="bg-white border border-gray-100 rounded-2xl p-8 text-center text-xs text-gray-400">
                    No submissions yet.
                </div>
            ) : (
                <div className="space-y-3">
                    {items.map((f) => (
                        <div key={f.id} className="bg-white border border-gray-100 rounded-2xl p-4 space-y-2.5 text-xs">
                            <div className="flex items-start justify-between gap-2">
                                <div>
                                    <p className="font-bold text-gray-900">{f.member.name || "Member"}</p>
                                    <p className="text-[11px] text-gray-500">
                                        {f.member.mobile} {f.meeting ? `• ${f.meeting.name}` : ""}
                                    </p>
                                </div>
                                <div className="flex items-center gap-1.5">
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-zinc-100">
                                        {f.category}
                                    </span>
                                    <span
                                        className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                            f.status === "resolved"
                                                ? "bg-emerald-100 text-emerald-800"
                                                : "bg-amber-100 text-amber-800"
                                        }`}
                                    >
                                        {f.status === "resolved" ? <CheckCircle2 size={10} /> : <Clock size={10} />}
                                        {f.status}
                                    </span>
                                </div>
                            </div>

                            <p className="bg-gray-50 rounded-xl p-2.5 text-gray-800">{f.message}</p>

                            <div className="flex gap-2">
                                <input
                                    type="text"
                                    value={drafts[f.id] ?? f.adminReply ?? ""}
                                    onChange={(e) => setDrafts((p) => ({ ...p, [f.id]: e.target.value }))}
                                    placeholder="Reply..."
                                    className="flex-1 border border-gray-200 rounded-xl px-3 py-2 text-xs"
                                />
                                <button
                                    type="button"
                                    disabled={savingId === f.id}
                                    onClick={() => handleReply(f)}
                                    className="px-3 py-2 rounded-xl bg-black text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                                >
                                    <Send size={12} />
                                    <span>{savingId === f.id ? "..." : "Reply"}</span>
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </AppShell>
    );
}

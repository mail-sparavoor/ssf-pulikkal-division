"use client";

import { useState, useEffect, useCallback } from "react";
import { MessageSquare, Loader2, CheckCircle2, Clock, Send } from "lucide-react";

interface FeedbackRow {
    id: string;
    category: string;
    message: string;
    status: string;
    adminReply?: string | null;
    createdAt: string;
    member: {
        id: string;
        name: string | null;
        mobile: string | null;
        sector: string | null;
        unit: string | null;
    };
    meeting?: { id: string; name: string } | null;
}

export default function AdminFeedbackPage() {
    const [feedbacks, setFeedbacks] = useState<FeedbackRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [statusFilter, setStatusFilter] = useState("ALL");
    const [categoryFilter, setCategoryFilter] = useState("ALL");
    const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
    const [savingId, setSavingId] = useState<string | null>(null);

    const fetchFeedbacks = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (statusFilter !== "ALL") params.set("status", statusFilter);
            if (categoryFilter !== "ALL") params.set("category", categoryFilter);
            const res = await fetch(`/api/admin/feedback?${params.toString()}`);
            const data = await res.json();
            setFeedbacks(data.feedbacks || []);
        } finally {
            setLoading(false);
        }
    }, [statusFilter, categoryFilter]);

    useEffect(() => {
        fetchFeedbacks();
    }, [fetchFeedbacks]);

    const handleUpdate = async (row: FeedbackRow, status: "pending" | "resolved") => {
        setSavingId(row.id);
        try {
            const replyText = replyDrafts[row.id] ?? row.adminReply ?? "";
            const res = await fetch("/api/admin/feedback", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    id: row.id,
                    status,
                    adminReply: replyText,
                }),
            });
            if (res.ok) {
                await fetchFeedbacks();
            }
        } finally {
            setSavingId(null);
        }
    };

    return (
        <div className="space-y-6">
            <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-2xs">
                <h1 className="text-2xl font-bold text-black flex items-center gap-2.5">
                    <MessageSquare size={24} />
                    <span>Feedback / Inbox</span>
                </h1>
                <p className="text-xs sm:text-sm text-gray-500 mt-1">
                    Review member suggestions, complaints, and reports — replies send a push notification
                </p>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-2xs flex flex-wrap items-center gap-3">
                <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold bg-white cursor-pointer"
                >
                    <option value="ALL">All Status</option>
                    <option value="pending">Pending</option>
                    <option value="resolved">Resolved</option>
                </select>

                <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    className="border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold bg-white cursor-pointer"
                >
                    <option value="ALL">All Categories</option>
                    <option value="leave">Leave Request</option>
                    <option value="agenda">Agenda Suggestion</option>
                    <option value="suggestion">Suggestion</option>
                    <option value="complaint">Complaint</option>
                    <option value="report">Report</option>
                    <option value="general">General</option>
                </select>
            </div>

            {loading ? (
                <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center text-gray-400 text-xs">
                    <Loader2 size={20} className="animate-spin mx-auto mb-2" />
                    Loading feedback...
                </div>
            ) : feedbacks.length === 0 ? (
                <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center text-gray-400 text-xs">
                    No feedback submissions found.
                </div>
            ) : (
                <div className="space-y-4">
                    {feedbacks.map((f) => (
                        <div
                            key={f.id}
                            className="bg-white border border-gray-100 rounded-2xl p-5 shadow-2xs space-y-3 text-xs"
                        >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <span className="font-bold text-sm text-gray-900">
                                        {f.member.name || "Member"}
                                    </span>{" "}
                                    <span className="font-mono text-gray-500">
                                        ({f.member.mobile || "-"})
                                    </span>
                                    <p className="text-[11px] text-gray-500">
                                        {[f.member.sector, f.member.unit].filter(Boolean).join(" • ")}
                                        {f.meeting ? ` • Meeting: ${f.meeting.name}` : ""}
                                    </p>
                                </div>

                                <div className="flex items-center gap-2">
                                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-zinc-100 text-zinc-800">
                                        {f.category}
                                    </span>
                                    <span
                                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                            f.status === "resolved"
                                                ? "bg-emerald-100 text-emerald-800"
                                                : "bg-amber-100 text-amber-800"
                                        }`}
                                    >
                                        {f.status === "resolved" ? (
                                            <CheckCircle2 size={10} />
                                        ) : (
                                            <Clock size={10} />
                                        )}
                                        {f.status}
                                    </span>
                                </div>
                            </div>

                            <p className="text-gray-800 bg-gray-50 rounded-xl p-3 border border-gray-100">
                                {f.message}
                            </p>

                            <div className="flex flex-col sm:flex-row gap-2">
                                <input
                                    type="text"
                                    value={replyDrafts[f.id] ?? f.adminReply ?? ""}
                                    onChange={(e) =>
                                        setReplyDrafts((prev) => ({
                                            ...prev,
                                            [f.id]: e.target.value,
                                        }))
                                    }
                                    placeholder="Write admin reply (triggers push notification)..."
                                    className="flex-1 border border-gray-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-black"
                                />
                                <button
                                    type="button"
                                    disabled={savingId === f.id}
                                    onClick={() => handleUpdate(f, "resolved")}
                                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-black text-white text-xs font-bold hover:bg-zinc-800 disabled:opacity-50 cursor-pointer"
                                >
                                    <Send size={12} />
                                    <span>
                                        {savingId === f.id ? "Sending..." : "Reply & Resolve"}
                                    </span>
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/app/AppShell";
import { Send, Loader2, MessageSquare, CheckCircle2, Clock } from "lucide-react";

interface FeedbackItem {
    id: string;
    category: string;
    message: string;
    status: string;
    adminReply?: string | null;
    createdAt: string;
    meeting?: { id: string; name: string } | null;
}

export default function AppFeedbackPage() {
    const router = useRouter();
    const [feedbacks, setFeedbacks] = useState<FeedbackItem[]>([]);
    const [meetings, setMeetings] = useState<Array<{ id: string; name: string }>>([]);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);

    const [category, setCategory] = useState("suggestion");
    const [meetingId, setMeetingId] = useState("");
    const [message, setMessage] = useState("");

    const loadData = useCallback(async () => {
        setLoading(true);
        try {
            const [fRes, mRes] = await Promise.all([
                fetch("/api/app/feedback"),
                fetch("/api/app/meetings"),
            ]);
            if (fRes.status === 401) {
                router.push("/app/login");
                return;
            }
            const fData = await fRes.json();
            setFeedbacks(fData.feedbacks || []);
            if (mRes.ok) {
                const mData = await mRes.json();
                setMeetings(mData.meetings || []);
            }
        } finally {
            setLoading(false);
        }
    }, [router]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!message.trim()) return;
        setSubmitting(true);
        try {
            const res = await fetch("/api/app/feedback", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ category, meetingId: meetingId || null, message }),
            });
            if (res.ok) {
                setMessage("");
                setMeetingId("");
                await loadData();
            }
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <AppShell>
            <h1 className="text-lg font-bold text-gray-900">Feedback &amp; Reports</h1>

            <form
                onSubmit={handleSubmit}
                className="bg-white border border-gray-100 rounded-2xl p-4 shadow-2xs space-y-3 text-xs"
            >
                <div className="grid grid-cols-2 gap-2">
                    <div>
                        <label className="block font-bold text-gray-700 mb-1">Category</label>
                        <select
                            value={category}
                            onChange={(e) => setCategory(e.target.value)}
                            className="w-full border border-gray-200 rounded-xl px-3 py-2 bg-white focus:outline-none focus:border-black"
                        >
                            <option value="suggestion">Suggestion</option>
                            <option value="leave">Leave Request</option>
                            <option value="agenda">Agenda Suggestion</option>
                            <option value="complaint">Complaint</option>
                            <option value="report">Report</option>
                            <option value="general">General</option>
                        </select>
                    </div>
                    <div>
                        <label className="block font-bold text-gray-700 mb-1">
                            Meeting (Optional)
                        </label>
                        <select
                            value={meetingId}
                            onChange={(e) => setMeetingId(e.target.value)}
                            className="w-full border border-gray-200 rounded-xl px-3 py-2 bg-white focus:outline-none focus:border-black"
                        >
                            <option value="">-- None --</option>
                            {meetings.map((m) => (
                                <option key={m.id} value={m.id}>
                                    {m.name}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                <div>
                    <label className="block font-bold text-gray-700 mb-1">Message *</label>
                    <textarea
                        rows={3}
                        required
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder="Write your suggestion, complaint, or report..."
                        className="w-full border border-gray-200 rounded-xl p-3 text-xs focus:outline-none focus:border-black"
                    />
                </div>

                <button
                    type="submit"
                    disabled={submitting || !message.trim()}
                    className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-black text-white text-xs font-bold hover:bg-zinc-800 disabled:opacity-50 cursor-pointer"
                >
                    {submitting ? (
                        <>
                            <Loader2 size={14} className="animate-spin" />
                            <span>Submitting...</span>
                        </>
                    ) : (
                        <>
                            <Send size={14} />
                            <span>Submit</span>
                        </>
                    )}
                </button>
            </form>

            <div className="space-y-3">
                <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500">
                    Your Submissions
                </h2>

                {loading ? (
                    <div className="py-10 text-center text-gray-400 text-xs">
                        <Loader2 size={18} className="animate-spin mx-auto mb-2" />
                        Loading...
                    </div>
                ) : feedbacks.length === 0 ? (
                    <div className="bg-white border border-gray-100 rounded-2xl p-8 text-center text-xs text-gray-400">
                        <MessageSquare size={22} className="mx-auto mb-2 text-gray-300" />
                        No submissions yet.
                    </div>
                ) : (
                    feedbacks.map((f) => (
                        <div
                            key={f.id}
                            className="bg-white border border-gray-100 rounded-2xl p-4 shadow-2xs space-y-2 text-xs"
                        >
                            <div className="flex items-center justify-between gap-2">
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-zinc-100 text-zinc-800">
                                    {f.category}
                                </span>
                                <span
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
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

                            {f.meeting && (
                                <p className="text-[11px] text-gray-500 font-medium">
                                    Meeting: {f.meeting.name}
                                </p>
                            )}

                            <p className="text-gray-800">{f.message}</p>

                            {f.adminReply && (
                                <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-3 space-y-1">
                                    <p className="text-[10px] font-bold uppercase text-gray-400">
                                        Admin Reply
                                    </p>
                                    <p className="text-gray-800 font-medium">{f.adminReply}</p>
                                </div>
                            )}
                        </div>
                    ))
                )}
            </div>
        </AppShell>
    );
}

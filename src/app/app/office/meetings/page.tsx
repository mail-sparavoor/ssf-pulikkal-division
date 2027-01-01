"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import AppShell from "@/components/app/AppShell";
import { ArrowLeft, Plus, Bell, Calendar, Clock, MapPin, Loader2, X } from "lucide-react";

interface MeetingItem {
    id: string;
    name: string;
    meetingType: string;
    date: string;
    time: string;
    location: string;
}

export default function AppOfficeMeetingsPage() {
    const [meetings, setMeetings] = useState<MeetingItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [showCreate, setShowCreate] = useState(false);
    const [saving, setSaving] = useState(false);
    const [sendingId, setSendingId] = useState<string | null>(null);

    const [form, setForm] = useState({
        name: "",
        meetingType: "Secretariat",
        date: "",
        time: "",
        location: "",
        agendaText: "",
    });

    const loadMeetings = useCallback(async () => {
        setLoading(true);
        try {
            const res = await fetch("/api/app/meetings");
            if (res.ok) {
                const d = await res.json();
                setMeetings(d.meetings || []);
            }
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadMeetings();
    }, [loadMeetings]);

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            const agendas = form.agendaText
                .split("\n")
                .map((l) => l.trim())
                .filter(Boolean)
                .map((title) => ({ title, subItems: [] }));

            const res = await fetch("/api/app/office/meetings", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: form.name,
                    meetingType: form.meetingType,
                    date: form.date,
                    time: form.time,
                    location: form.location,
                    agendas,
                }),
            });
            if (res.ok) {
                setShowCreate(false);
                setForm({
                    name: "",
                    meetingType: "Secretariat",
                    date: "",
                    time: "",
                    location: "",
                    agendaText: "",
                });
                await loadMeetings();
            } else {
                const d = await res.json();
                alert(d.error || "Failed to schedule meeting");
            }
        } finally {
            setSaving(false);
        }
    };

    const handleSendReminder = async (m: MeetingItem) => {
        setSendingId(m.id);
        try {
            const res = await fetch("/api/app/office/meetings", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ meetingId: m.id }),
            });
            const d = await res.json();
            if (res.ok) {
                alert(`Reminder sent (${d.sent || 0} devices).`);
            } else {
                alert(d.error || "Failed to send reminder");
            }
        } finally {
            setSendingId(null);
        }
    };

    return (
        <AppShell>
            <div className="flex items-center justify-between">
                <Link href="/app" className="inline-flex items-center gap-1 text-xs font-semibold text-gray-500">
                    <ArrowLeft size={14} /> Back
                </Link>
                <button
                    type="button"
                    onClick={() => setShowCreate(true)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-black text-white text-xs font-bold cursor-pointer"
                >
                    <Plus size={14} /> Schedule
                </button>
            </div>

            <h1 className="text-lg font-bold text-gray-900">Manage Meetings</h1>

            {loading ? (
                <div className="py-12 text-center text-gray-400 text-xs">
                    <Loader2 size={20} className="animate-spin mx-auto mb-2" />
                    Loading...
                </div>
            ) : meetings.length === 0 ? (
                <div className="bg-white border border-gray-100 rounded-2xl p-8 text-center text-xs text-gray-400">
                    No meetings scheduled.
                </div>
            ) : (
                <div className="space-y-3">
                    {meetings.map((m) => (
                        <div key={m.id} className="bg-white border border-gray-100 rounded-2xl p-4 space-y-2.5">
                            <div className="flex items-start justify-between gap-2">
                                <div>
                                    <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-zinc-100 text-zinc-700 mb-1">
                                        {m.meetingType}
                                    </span>
                                    <h3 className="text-sm font-bold text-gray-900">{m.name}</h3>
                                </div>
                                <button
                                    type="button"
                                    disabled={sendingId === m.id}
                                    onClick={() => handleSendReminder(m)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-black text-white text-[11px] font-bold cursor-pointer disabled:opacity-50 shrink-0"
                                >
                                    <Bell size={12} />
                                    <span>{sendingId === m.id ? "Sending..." : "Remind"}</span>
                                </button>
                            </div>
                            <div className="flex flex-wrap items-center gap-3 text-[11px] text-gray-500">
                                <span className="inline-flex items-center gap-1"><Calendar size={12} /> {m.date}</span>
                                <span className="inline-flex items-center gap-1"><Clock size={12} /> {m.time}</span>
                                <span className="inline-flex items-center gap-1"><MapPin size={12} /> {m.location}</span>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {showCreate && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
                    <div className="bg-white rounded-2xl border border-gray-200 shadow-2xl w-full max-w-sm max-h-[90vh] overflow-y-auto">
                        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
                            <h3 className="text-sm font-bold text-gray-900">Schedule Meeting</h3>
                            <button type="button" onClick={() => setShowCreate(false)} className="p-1 text-gray-400 cursor-pointer">
                                <X size={16} />
                            </button>
                        </div>
                        <form onSubmit={handleCreate} className="p-4 space-y-3 text-xs">
                            <input
                                type="text"
                                required
                                value={form.name}
                                onChange={(e) => setForm({ ...form, name: e.target.value })}
                                placeholder="Meeting Name *"
                                className="w-full border border-gray-200 rounded-xl px-3 py-2.5"
                            />
                            <select
                                value={form.meetingType}
                                onChange={(e) => setForm({ ...form, meetingType: e.target.value })}
                                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 bg-white"
                            >
                                <option value="Secretariat">Secretariat</option>
                                <option value="Executive">Executive</option>
                                <option value="Sec Meet">Sec Meet</option>
                                <option value="SO Meet">SO Meet</option>
                            </select>
                            <div className="grid grid-cols-2 gap-2">
                                <input
                                    type="date"
                                    required
                                    value={form.date}
                                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                                    className="w-full border border-gray-200 rounded-xl px-3 py-2.5"
                                />
                                <input
                                    type="text"
                                    required
                                    value={form.time}
                                    onChange={(e) => setForm({ ...form, time: e.target.value })}
                                    placeholder="Time (e.g. 6:45 PM)"
                                    className="w-full border border-gray-200 rounded-xl px-3 py-2.5"
                                />
                            </div>
                            <input
                                type="text"
                                required
                                value={form.location}
                                onChange={(e) => setForm({ ...form, location: e.target.value })}
                                placeholder="Location *"
                                className="w-full border border-gray-200 rounded-xl px-3 py-2.5"
                            />
                            <textarea
                                rows={3}
                                value={form.agendaText}
                                onChange={(e) => setForm({ ...form, agendaText: e.target.value })}
                                placeholder="Agenda items (one per line)..."
                                className="w-full border border-gray-200 rounded-xl p-3"
                            />
                            <button
                                type="submit"
                                disabled={saving}
                                className="w-full py-2.5 rounded-xl bg-black text-white font-bold cursor-pointer disabled:opacity-50"
                            >
                                {saving ? "Scheduling..." : "Schedule Meeting"}
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </AppShell>
    );
}

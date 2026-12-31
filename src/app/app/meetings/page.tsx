"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import AppShell from "@/components/app/AppShell";
import { Calendar, Clock, MapPin, CheckCircle2, XCircle, Loader2 } from "lucide-react";

interface AppMeeting {
    id: string;
    name: string;
    meetingType: string;
    date: string;
    time: string;
    location: string;
    myStatus: "PRESENT" | "ABSENT" | null;
    attendanceStats?: { total: number; present: number; absent: number };
}

export default function AppMeetingsPage() {
    const router = useRouter();
    const [meetings, setMeetings] = useState<AppMeeting[]>([]);
    const [loading, setLoading] = useState(true);
    const [rsvpLoading, setRsvpLoading] = useState<string | null>(null);

    const loadMeetings = useCallback(async () => {
        setLoading(true);
        try {
            const res = await fetch("/api/app/meetings");
            if (res.status === 401) {
                router.push("/app/login");
                return;
            }
            const data = await res.json();
            setMeetings(data.meetings || []);
        } finally {
            setLoading(false);
        }
    }, [router]);

    useEffect(() => {
        loadMeetings();
    }, [loadMeetings]);

    const handleRsvp = async (meetingId: string, status: "PRESENT" | "ABSENT") => {
        setRsvpLoading(meetingId);
        try {
            const res = await fetch("/api/app/rsvp", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ meetingId, status }),
            });
            if (res.ok) {
                setMeetings((prev) =>
                    prev.map((m) => (m.id === meetingId ? { ...m, myStatus: status } : m))
                );
            }
        } finally {
            setRsvpLoading(null);
        }
    };

    return (
        <AppShell>
            <h1 className="text-lg font-bold text-gray-900">All Meetings</h1>

            {loading ? (
                <div className="py-16 text-center text-gray-400 text-xs">
                    <Loader2 size={20} className="animate-spin mx-auto mb-2" />
                    Loading meetings...
                </div>
            ) : meetings.length === 0 ? (
                <div className="bg-white border border-gray-100 rounded-2xl p-8 text-center text-xs text-gray-400">
                    No meetings found.
                </div>
            ) : (
                <div className="space-y-3">
                    {meetings.map((m) => (
                        <div
                            key={m.id}
                            className="bg-white border border-gray-100 rounded-2xl p-4 shadow-2xs space-y-3"
                        >
                            <div className="flex items-start justify-between gap-2">
                                <div>
                                    <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-zinc-100 text-zinc-700 mb-1">
                                        {m.meetingType}
                                    </span>
                                    <h3 className="text-sm font-bold text-gray-900">{m.name}</h3>
                                </div>
                                <Link
                                    href={`/app/meetings/${m.id}`}
                                    className="px-3 py-1.5 rounded-xl border border-gray-200 text-[11px] font-semibold text-gray-700 hover:bg-gray-50 shrink-0"
                                >
                                    View Agenda
                                </Link>
                            </div>

                            <div className="flex flex-wrap items-center gap-3 text-[11px] text-gray-500">
                                <span className="inline-flex items-center gap-1">
                                    <Calendar size={12} /> {m.date}
                                </span>
                                <span className="inline-flex items-center gap-1">
                                    <Clock size={12} /> {m.time}
                                </span>
                                <span className="inline-flex items-center gap-1">
                                    <MapPin size={12} /> {m.location}
                                </span>
                            </div>

                            {(m.myStatus || (m.attendanceStats && m.attendanceStats.total > 0)) && (
                                <div className="flex flex-wrap items-center gap-1.5">
                                    {m.myStatus && (
                                        <span
                                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                m.myStatus === "PRESENT"
                                                    ? "bg-emerald-100 text-emerald-800"
                                                    : "bg-red-100 text-red-800"
                                            }`}
                                        >
                                            {m.myStatus === "PRESENT" ? "Present" : "Absent"}
                                        </span>
                                    )}
                                    {m.attendanceStats && m.attendanceStats.total > 0 && (
                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-zinc-100 text-zinc-600">
                                            Present: {m.attendanceStats.present} / {m.attendanceStats.total}
                                        </span>
                                    )}
                                </div>
                            )}

                            <div className="grid grid-cols-2 gap-2 pt-1">
                                <Link
                                    href="/app/feedback"
                                    className="flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold bg-amber-50 border border-amber-200 text-amber-800 hover:bg-amber-100"
                                >
                                    <span>Request Leave</span>
                                </Link>
                                <Link
                                    href="/app/feedback"
                                    className="flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold bg-gray-50 border border-gray-200 text-gray-800 hover:bg-gray-100"
                                >
                                    <span>Suggest Agenda</span>
                                </Link>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </AppShell>
    );
}

"use client";

import { useState, useEffect, use } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import AppShell from "@/components/app/AppShell";
import { ArrowLeft, Calendar, Clock, MapPin, Loader2, CalendarPlus } from "lucide-react";

interface AppMeeting {
    id: string;
    name: string;
    meetingType: string;
    date: string;
    time: string;
    location: string;
    agendas: Array<{ title: string; subItems?: string[] }>;
    myStatus: "PRESENT" | "ABSENT" | null;
    attendanceStats?: { total: number; present: number; absent: number };
}

function getGoogleCalendarUrl(m: AppMeeting) {
    const cleanDate = (m.date || "").replace(/-/g, "");
    let hours = 9;
    let minutes = 0;
    const match = (m.time || "").match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
    if (match) {
        hours = parseInt(match[1], 10);
        minutes = parseInt(match[2], 10);
        const meridiem = (match[3] || "").toUpperCase();
        if (meridiem === "PM" && hours < 12) hours += 12;
        if (meridiem === "AM" && hours === 12) hours = 0;
    }
    const pad = (n: number) => String(n).padStart(2, "0");
    const start = `${cleanDate}T${pad(hours)}${pad(minutes)}00`;
    const end = `${cleanDate}T${pad((hours + 1) % 24)}${pad(minutes)}00`;
    const agendaText = (m.agendas || []).map((a, i) => `${i + 1}. ${a.title}`).join("\n");
    const params = new URLSearchParams({
        action: "TEMPLATE",
        text: `${m.name} (${m.meetingType})`,
        dates: `${start}/${end}`,
        location: m.location || "",
        details: agendaText ? `Agenda:\n${agendaText}` : "SSF Pulikkal Division Meeting",
    });
    return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export default function AppMeetingDetailPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = use(params);
    const router = useRouter();
    const [meeting, setMeeting] = useState<AppMeeting | null>(null);
    const [loading, setLoading] = useState(true);
    const [rsvpLoading, setRsvpLoading] = useState(false);

    useEffect(() => {
        fetch("/api/app/meetings")
            .then(async (res) => {
                if (res.status === 401) {
                    router.push("/app/login");
                    return;
                }
                const data = await res.json();
                const found = (data.meetings || []).find((m: AppMeeting) => m.id === id);
                setMeeting(found || null);
            })
            .finally(() => setLoading(false));
    }, [id, router]);

    const handleRsvp = async (status: "PRESENT" | "ABSENT") => {
        if (!meeting) return;
        setRsvpLoading(true);
        try {
            const res = await fetch("/api/app/rsvp", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ meetingId: meeting.id, status }),
            });
            if (res.ok) {
                setMeeting({ ...meeting, myStatus: status });
            }
        } finally {
            setRsvpLoading(false);
        }
    };

    return (
        <AppShell>
            <Link
                href="/app/meetings"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-black"
            >
                <ArrowLeft size={14} /> Back to Meetings
            </Link>

            {loading ? (
                <div className="py-16 text-center text-gray-400 text-xs">
                    <Loader2 size={20} className="animate-spin mx-auto mb-2" />
                    Loading...
                </div>
            ) : !meeting ? (
                <div className="bg-white border border-gray-100 rounded-2xl p-8 text-center text-xs text-gray-400">
                    Meeting not found.
                </div>
            ) : (
                <div className="space-y-4">
                    <div className="bg-white border border-gray-100 rounded-2xl p-5 shadow-2xs space-y-3">
                        <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-zinc-100 text-zinc-700">
                            {meeting.meetingType}
                        </span>
                        <h1 className="text-lg font-bold text-gray-900">{meeting.name}</h1>

                        <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500">
                            <span className="inline-flex items-center gap-1">
                                <Calendar size={13} /> {meeting.date}
                            </span>
                            <span className="inline-flex items-center gap-1">
                                <Clock size={13} /> {meeting.time}
                            </span>
                            <span className="inline-flex items-center gap-1">
                                <MapPin size={13} /> {meeting.location}
                            </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                            {meeting.myStatus && (
                                <span
                                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                                        meeting.myStatus === "PRESENT"
                                            ? "bg-emerald-100 text-emerald-800"
                                            : "bg-red-100 text-red-800"
                                    }`}
                                >
                                    Your Attendance: {meeting.myStatus === "PRESENT" ? "Present" : "Absent"}
                                </span>
                            )}
                            {meeting.attendanceStats && meeting.attendanceStats.total > 0 && (
                                <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-zinc-100 text-zinc-700">
                                    Present: {meeting.attendanceStats.present} • Absent: {meeting.attendanceStats.absent}
                                </span>
                            )}
                        </div>

                        <div className="grid grid-cols-3 gap-2 pt-2">
                            <Link
                                href="/app/feedback"
                                className="flex items-center justify-center gap-1 py-2.5 rounded-xl text-[11px] font-bold bg-amber-50 border border-amber-200 text-amber-800 hover:bg-amber-100"
                            >
                                <span>Leave</span>
                            </Link>
                            <Link
                                href="/app/feedback"
                                className="flex items-center justify-center gap-1 py-2.5 rounded-xl text-[11px] font-bold bg-gray-50 border border-gray-200 text-gray-800 hover:bg-gray-100"
                            >
                                <span>Agenda</span>
                            </Link>
                            <a
                                href={getGoogleCalendarUrl(meeting)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center justify-center gap-1 py-2.5 rounded-xl text-[11px] font-bold bg-blue-50 border border-blue-200 text-blue-700 hover:bg-blue-100"
                            >
                                <CalendarPlus size={13} />
                                <span>Calendar</span>
                            </a>
                        </div>
                    </div>

                    <div className="bg-white border border-gray-100 rounded-2xl p-5 shadow-2xs space-y-3">
                        <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500">
                            Agenda
                        </h2>
                        {meeting.agendas && meeting.agendas.length > 0 ? (
                            <ol className="space-y-2 text-xs text-gray-800">
                                {meeting.agendas.map((a, idx) => (
                                    <li key={idx}>
                                        <p className="font-semibold">
                                            {idx + 1}. {a.title}
                                        </p>
                                        {a.subItems && a.subItems.length > 0 && (
                                            <ul className="pl-5 mt-1 space-y-1 text-gray-600">
                                                {a.subItems.map((sub, sIdx) => (
                                                    <li key={sIdx}>
                                                        {String.fromCharCode(97 + sIdx)}. {sub}
                                                    </li>
                                                ))}
                                            </ul>
                                        )}
                                    </li>
                                ))}
                            </ol>
                        ) : (
                            <p className="text-xs text-gray-400">No agenda items added.</p>
                        )}
                    </div>
                </div>
            )}
        </AppShell>
    );
}

"use client";

import { useState, useEffect, use } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import AppShell from "@/components/app/AppShell";
import { ArrowLeft, Calendar, Clock, MapPin, CheckCircle2, XCircle, Loader2 } from "lucide-react";

interface AppMeeting {
    id: string;
    name: string;
    meetingType: string;
    date: string;
    time: string;
    location: string;
    agendas: Array<{ title: string; subItems?: string[] }>;
    myStatus: "PRESENT" | "ABSENT" | null;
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

                        <div className="grid grid-cols-2 gap-2 pt-2">
                            <button
                                type="button"
                                disabled={rsvpLoading}
                                onClick={() => handleRsvp("PRESENT")}
                                className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold cursor-pointer ${
                                    meeting.myStatus === "PRESENT"
                                        ? "bg-emerald-600 text-white"
                                        : "bg-gray-50 border border-gray-200 text-gray-700"
                                }`}
                            >
                                <CheckCircle2 size={14} />
                                <span>Attending</span>
                            </button>
                            <button
                                type="button"
                                disabled={rsvpLoading}
                                onClick={() => handleRsvp("ABSENT")}
                                className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold cursor-pointer ${
                                    meeting.myStatus === "ABSENT"
                                        ? "bg-red-600 text-white"
                                        : "bg-gray-50 border border-gray-200 text-gray-700"
                                }`}
                            >
                                <XCircle size={14} />
                                <span>Not Attending</span>
                            </button>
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

"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import AppShell from "@/components/app/AppShell";
import {
    Bell,
    Calendar,
    Clock,
    MapPin,
    CheckCircle2,
    XCircle,
    Loader2,
    ChevronRight,
    Info,
} from "lucide-react";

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

function urlBase64ToUint8Array(base64String: string) {
    const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) {
        outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
}

export default function AppHomePage() {
    const router = useRouter();
    const [loading, setLoading] = useState(true);
    const [member, setMember] = useState<{
        name: string;
        sector?: string | null;
        unit?: string | null;
    } | null>(null);
    const [roleLabel, setRoleLabel] = useState("");
    const [vapidKey, setVapidKey] = useState("");
    const [meetings, setMeetings] = useState<AppMeeting[]>([]);
    const [notifStatus, setNotifStatus] = useState<"default" | "granted" | "denied" | "unsupported">("default");
    const [subscribing, setSubscribing] = useState(false);
    const [rsvpLoading, setRsvpLoading] = useState<string | null>(null);

    const loadData = useCallback(async () => {
        setLoading(true);
        try {
            const meRes = await fetch("/api/app/me");
            if (meRes.status === 401) {
                router.push("/app/login");
                return;
            }
            const meData = await meRes.json();
            setMember(meData.member);
            setVapidKey(meData.vapidPublicKey || "");
            if (Array.isArray(meData.committeeRoles) && meData.committeeRoles.length > 0) {
                const r = meData.committeeRoles[0];
                setRoleLabel(`${r.designation} • ${r.sector}`);
            }

            const mRes = await fetch("/api/app/meetings");
            if (mRes.ok) {
                const mData = await mRes.json();
                setMeetings(mData.meetings || []);
            }
        } catch {
            // ignore
        } finally {
            setLoading(false);
        }
    }, [router]);

    useEffect(() => {
        loadData();
        if (typeof window !== "undefined") {
            if (!("Notification" in window) || !("serviceWorker" in navigator)) {
                setNotifStatus("unsupported");
            } else {
                setNotifStatus(Notification.permission as any);
            }
        }
    }, [loadData]);

    const handleEnableNotifications = async () => {
        if (!("Notification" in window) || !("serviceWorker" in navigator)) {
            alert("Push notifications are not supported in this browser.");
            return;
        }
        setSubscribing(true);
        try {
            const permission = await Notification.requestPermission();
            setNotifStatus(permission as any);
            if (permission !== "granted") return;

            const reg = await navigator.serviceWorker.ready;
            if (!vapidKey) {
                alert("VAPID public key is not configured on the server.");
                return;
            }
            const sub = await reg.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: urlBase64ToUint8Array(vapidKey),
            });

            await fetch("/api/push/subscribe", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(sub.toJSON()),
            });
        } catch (err: any) {
            alert(err?.message || "Failed to enable notifications");
        } finally {
            setSubscribing(false);
        }
    };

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

    if (loading) {
        return (
            <AppShell>
                <div className="py-20 text-center text-gray-400 text-xs">
                    <Loader2 size={22} className="animate-spin mx-auto mb-2" />
                    Loading...
                </div>
            </AppShell>
        );
    }

    const todayStr = new Date().toISOString().slice(0, 10);
    const upcomingMeetings = meetings.filter((m) => m.date >= todayStr).slice(0, 5);

    return (
        <AppShell>
            {/* Greeting */}
            <div className="bg-white border border-gray-100 rounded-2xl p-5 shadow-2xs">
                <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                    Welcome Back
                </p>
                <h1 className="text-xl font-bold text-gray-900 mt-0.5">
                    {member?.name || "Member"}
                </h1>
                <p className="text-xs text-gray-500 mt-1">
                    {roleLabel || [member?.sector, member?.unit].filter(Boolean).join(" • ") || "SSF Pulikkal Division"}
                </p>
            </div>

            {/* Enable Notifications Banner */}
            {notifStatus !== "granted" && (
                <div className="bg-black text-white rounded-2xl p-4 space-y-2.5">
                    <div className="flex items-start gap-3">
                        <Bell size={18} className="shrink-0 mt-0.5 text-amber-400" />
                        <div className="space-y-1">
                            <p className="text-xs font-bold">Enable Push Notifications</p>
                            <p className="text-[11px] text-zinc-300">
                                Get instant meeting reminders and admin replies on your phone.
                            </p>
                        </div>
                    </div>
                    {notifStatus === "unsupported" ? (
                        <div className="text-[11px] text-zinc-300 bg-white/10 rounded-xl p-2.5 flex items-start gap-2">
                            <Info size={14} className="shrink-0 mt-0.5" />
                            <span>
                                On iPhone/iPad Safari, tap <strong>Share</strong> →{" "}
                                <strong>Add to Home Screen</strong> first, then open from your Home Screen.
                            </span>
                        </div>
                    ) : (
                        <button
                            type="button"
                            disabled={subscribing}
                            onClick={handleEnableNotifications}
                            className="w-full py-2.5 rounded-xl bg-white text-black text-xs font-bold hover:bg-zinc-200 disabled:opacity-50 cursor-pointer"
                        >
                            {subscribing ? "Enabling..." : "Enable Notifications"}
                        </button>
                    )}
                </div>
            )}

            {/* Upcoming Meetings */}
            <div className="space-y-3">
                <div className="flex items-center justify-between">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500">
                        Upcoming Meetings
                    </h2>
                    <Link
                        href="/app/meetings"
                        className="text-xs font-semibold text-black inline-flex items-center gap-0.5"
                    >
                        View All <ChevronRight size={13} />
                    </Link>
                </div>

                {upcomingMeetings.length === 0 ? (
                    <div className="bg-white border border-gray-100 rounded-2xl p-8 text-center text-xs text-gray-400">
                        No upcoming meetings scheduled.
                    </div>
                ) : (
                    upcomingMeetings.map((m) => (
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

                            <div className="grid grid-cols-2 gap-2 pt-1">
                                <button
                                    type="button"
                                    disabled={rsvpLoading === m.id}
                                    onClick={() => handleRsvp(m.id, "PRESENT")}
                                    className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                                        m.myStatus === "PRESENT"
                                            ? "bg-emerald-600 text-white"
                                            : "bg-gray-50 border border-gray-200 text-gray-700 hover:bg-gray-100"
                                    }`}
                                >
                                    <CheckCircle2 size={14} />
                                    <span>Attending</span>
                                </button>
                                <button
                                    type="button"
                                    disabled={rsvpLoading === m.id}
                                    onClick={() => handleRsvp(m.id, "ABSENT")}
                                    className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                                        m.myStatus === "ABSENT"
                                            ? "bg-red-600 text-white"
                                            : "bg-gray-50 border border-gray-200 text-gray-700 hover:bg-gray-100"
                                    }`}
                                >
                                    <XCircle size={14} />
                                    <span>Not Attending</span>
                                </button>
                            </div>
                        </div>
                    ))
                )}
            </div>
        </AppShell>
    );
}

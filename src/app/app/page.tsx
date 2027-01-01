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
    Loader2,
    ChevronRight,
    Info,
    Shield,
    CalendarOff,
    ListPlus,
    X,
    CalendarPlus,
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
    const endHours = (hours + 1) % 24;
    const end = `${cleanDate}T${pad(endHours)}${pad(minutes)}00`;

    const agendaText = (m.agendas || [])
        .map((a, i) => `${i + 1}. ${a.title}`)
        .join("\n");

    const params = new URLSearchParams({
        action: "TEMPLATE",
        text: `${m.name} (${m.meetingType})`,
        dates: `${start}/${end}`,
        location: m.location || "",
        details: agendaText ? `Agenda:\n${agendaText}` : "SSF Pulikkal Division Meeting",
    });
    return `https://calendar.google.com/calendar/render?${params.toString()}`;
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
    const [hasAdminAccess, setHasAdminAccess] = useState(false);
    const [isExecutiveSecretary, setIsExecutiveSecretary] = useState(false);
    const [isSecretariat, setIsSecretariat] = useState(false);
    const [vapidKey, setVapidKey] = useState("");
    const [meetings, setMeetings] = useState<AppMeeting[]>([]);
    const [notifStatus, setNotifStatus] = useState<"default" | "granted" | "denied" | "unsupported">("default");
    const [subscribing, setSubscribing] = useState(false);

    // Leave / Agenda modal
    const [actionModal, setActionModal] = useState<{
        meeting: AppMeeting;
        category: "leave" | "agenda";
    } | null>(null);
    const [actionMessage, setActionMessage] = useState("");
    const [submittingAction, setSubmittingAction] = useState(false);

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
            setHasAdminAccess(Boolean(meData.hasAdminAccess));
            setIsExecutiveSecretary(Boolean(meData.isExecutiveSecretary));
            setIsSecretariat(Boolean(meData.isSecretariat));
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

    const handleSubmitAction = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!actionModal || !actionMessage.trim()) return;
        setSubmittingAction(true);
        try {
            const res = await fetch("/api/app/feedback", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    category: actionModal.category,
                    meetingId: actionModal.meeting.id,
                    message: actionMessage.trim(),
                }),
            });
            if (res.ok) {
                setActionModal(null);
                setActionMessage("");
                alert(
                    actionModal.category === "leave"
                        ? "Leave request submitted!"
                        : "Agenda suggestion submitted!"
                );
            }
        } finally {
            setSubmittingAction(false);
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

    const today = new Date();
    const todayStr = today.toISOString().slice(0, 10);
    const sevenDaysLater = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
    const sevenDaysStr = sevenDaysLater.toISOString().slice(0, 10);
    const upcomingMeetings = meetings
        .filter((m) => m.date >= todayStr && m.date <= sevenDaysStr)
        .slice(0, 5);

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

            {/* Office Tools for President & General Secretary */}
            {hasAdminAccess && (
                <div className="bg-zinc-900 text-white rounded-2xl p-4 space-y-3">
                    <div className="flex items-center gap-2">
                        <Shield size={16} className="text-amber-400" />
                        <p className="text-xs font-bold uppercase tracking-wider">
                            Division Office Access
                        </p>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                        <Link
                            href="/app/office/members"
                            className="py-2.5 px-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold transition-colors"
                        >
                            Members
                        </Link>
                        <Link
                            href="/app/office/committee"
                            className="py-2.5 px-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold transition-colors"
                        >
                            Committee
                        </Link>
                        <Link
                            href="/app/office/meetings"
                            className="py-2.5 px-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold transition-colors"
                        >
                            Meetings
                        </Link>
                        <Link
                            href="/app/office/inbox"
                            className="py-2.5 px-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold transition-colors"
                        >
                            Inbox
                        </Link>
                    </div>
                </div>
            )}

            {/* Executive Secretary Finance Control */}
            {isExecutiveSecretary && (
                <Link
                    href="/app/office/finance"
                    className="flex items-center justify-between bg-emerald-700 text-white rounded-2xl p-4 shadow-2xs hover:bg-emerald-800 transition-colors"
                >
                    <div>
                        <p className="text-xs font-bold">Manage Division Finance</p>
                        <p className="text-[11px] text-emerald-100">
                            Income, Expense &amp; Monthly Subscriptions
                        </p>
                    </div>
                    <ChevronRight size={16} className="text-emerald-200" />
                </Link>
            )}

            {/* Monthly Chart for Secretariat Members */}
            {isSecretariat && (
                <Link
                    href="/app/monthly-chart"
                    className="flex items-center justify-between bg-white border border-gray-100 rounded-2xl p-4 shadow-2xs hover:border-black transition-colors"
                >
                    <div>
                        <p className="text-xs font-bold text-gray-900">Monthly Chart</p>
                        <p className="text-[11px] text-gray-500">
                            {isExecutiveSecretary
                                ? "View & schedule monthly meetings and programs"
                                : "View monthly schedule & programs"}
                        </p>
                    </div>
                    <ChevronRight size={16} className="text-gray-400" />
                </Link>
            )}

            {/* My Monthly Subscriptions */}
            <Link
                href="/app/finance"
                className="flex items-center justify-between bg-white border border-gray-100 rounded-2xl p-4 shadow-2xs hover:border-black transition-colors"
            >
                <div>
                    <p className="text-xs font-bold text-gray-900">My Monthly Subscriptions</p>
                    <p className="text-[11px] text-gray-500">
                        View your ₹100 / ₹200 monthly subscription status
                    </p>
                </div>
                <ChevronRight size={16} className="text-gray-400" />
            </Link>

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

                            <div className="grid grid-cols-3 gap-2 pt-1">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setActionModal({ meeting: m, category: "leave" });
                                        setActionMessage("");
                                    }}
                                    className="flex items-center justify-center gap-1 py-2 rounded-xl text-[11px] font-bold cursor-pointer bg-amber-50 border border-amber-200 text-amber-800 hover:bg-amber-100 transition-colors"
                                >
                                    <CalendarOff size={13} />
                                    <span>Leave</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setActionModal({ meeting: m, category: "agenda" });
                                        setActionMessage("");
                                    }}
                                    className="flex items-center justify-center gap-1 py-2 rounded-xl text-[11px] font-bold cursor-pointer bg-gray-50 border border-gray-200 text-gray-800 hover:bg-gray-100 transition-colors"
                                >
                                    <ListPlus size={13} />
                                    <span>Agenda</span>
                                </button>
                                <a
                                    href={getGoogleCalendarUrl(m)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex items-center justify-center gap-1 py-2 rounded-xl text-[11px] font-bold bg-blue-50 border border-blue-200 text-blue-700 hover:bg-blue-100 transition-colors"
                                >
                                    <CalendarPlus size={13} />
                                    <span>Calendar</span>
                                </a>
                            </div>
                        </div>
                    ))
                )}
            </div>

            {actionModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
                    <div className="bg-white rounded-2xl border border-gray-200 shadow-2xl w-full max-w-sm overflow-hidden">
                        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
                            <h3 className="text-sm font-bold text-gray-900">
                                {actionModal.category === "leave"
                                    ? "Request Leave"
                                    : "Suggest Agenda Item"}
                            </h3>
                            <button
                                type="button"
                                onClick={() => setActionModal(null)}
                                className="p-1 rounded-lg text-gray-400 hover:text-gray-700 cursor-pointer"
                            >
                                <X size={16} />
                            </button>
                        </div>
                        <form onSubmit={handleSubmitAction} className="p-4 space-y-3 text-xs">
                            <p className="text-gray-500 font-medium">
                                Meeting: <span className="text-gray-900 font-bold">{actionModal.meeting.name}</span>
                            </p>
                            <textarea
                                rows={3}
                                required
                                value={actionMessage}
                                onChange={(e) => setActionMessage(e.target.value)}
                                placeholder={
                                    actionModal.category === "leave"
                                        ? "Reason for leave..."
                                        : "Agenda item to suggest..."
                                }
                                className="w-full border border-gray-200 rounded-xl p-3 text-xs focus:outline-none focus:border-black"
                            />
                            <div className="flex justify-end gap-2">
                                <button
                                    type="button"
                                    onClick={() => setActionModal(null)}
                                    className="px-3 py-2 rounded-xl text-gray-600 font-semibold hover:bg-gray-100 cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={submittingAction || !actionMessage.trim()}
                                    className="px-4 py-2 rounded-xl bg-black text-white font-bold disabled:opacity-50 cursor-pointer"
                                >
                                    {submittingAction ? "Submitting..." : "Submit"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </AppShell>
    );
}

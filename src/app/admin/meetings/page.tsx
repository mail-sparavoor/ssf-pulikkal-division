"use client";

import { useState, useEffect, useCallback } from "react";
import {
    Calendar,
    Plus,
    MapPin,
    Clock,
    Copy,
    Check,
    Share2,
    Users,
    Edit2,
    Trash2,
    Loader2,
    X,
    CheckCircle2,
    XCircle,
    ListChecks,
    Search,
} from "lucide-react";

interface AgendaItem {
    title: string;
    subItems: string[];
}

interface Meeting {
    id: string;
    name: string;
    meetingType: "Secretariat" | "Executive" | "Sec Meet";
    date: string;
    time: string;
    location: string;
    agendas: AgendaItem[];
    attendanceStats: {
        total: number;
        present: number;
        absent: number;
    };
}

interface AttendanceRecord {
    committeeMemberId?: string | null;
    name: string;
    mobile?: string | null;
    designation?: string | null;
    sector?: string | null;
    status: "PRESENT" | "ABSENT";
}

const MEETING_TYPES = ["Secretariat", "Executive", "Sec Meet"] as const;

export default function AdminMeetingsPage() {
    const [meetings, setMeetings] = useState<Meeting[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState("");
    const [typeFilter, setTypeFilter] = useState<"ALL" | "Secretariat" | "Executive" | "Sec Meet">("ALL");
    const [copiedId, setCopiedId] = useState<string | null>(null);
    const [viewMeeting, setViewMeeting] = useState<Meeting | null>(null);
    const [copiedAttendance, setCopiedAttendance] = useState(false);

    // Create / Edit Meeting Modal
    const [showModal, setShowModal] = useState(false);
    const [editing, setEditing] = useState<Meeting | null>(null);
    const [saving, setSaving] = useState(false);
    const [form, setForm] = useState({
        name: "",
        meetingType: "Secretariat" as "Secretariat" | "Executive" | "Sec Meet",
        date: "",
        time: "",
        location: "",
    });
    const [agendas, setAgendas] = useState<AgendaItem[]>([{ title: "", subItems: [] }]);

    // Attendance Modal
    const [attendanceMeeting, setAttendanceMeeting] = useState<Meeting | null>(null);
    const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
    const [loadingAttendance, setLoadingAttendance] = useState(false);
    const [savingAttendance, setSavingAttendance] = useState(false);

    const fetchMeetings = useCallback(async () => {
        setLoading(true);
        try {
            const res = await fetch("/api/admin/meetings");
            const data = await res.json();
            setMeetings(data.meetings || []);
        } catch {
            // ignore
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchMeetings();
    }, [fetchMeetings]);

    const openCreate = () => {
        setEditing(null);
        setForm({
            name: "",
            meetingType: "Secretariat",
            date: "",
            time: "",
            location: "",
        });
        setAgendas([{ title: "", subItems: [] }]);
        setShowModal(true);
    };

    const openEdit = (m: Meeting) => {
        setEditing(m);
        setForm({
            name: m.name,
            meetingType: m.meetingType,
            date: m.date,
            time: m.time,
            location: m.location,
        });
        setAgendas(
            m.agendas && m.agendas.length > 0
                ? m.agendas.map((a) => ({ title: a.title || "", subItems: a.subItems || [] }))
                : [{ title: "", subItems: [] }]
        );
        setShowModal(true);
    };

    const handleSaveMeeting = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            const cleanedAgendas = agendas
                .filter((a) => a.title.trim())
                .map((a) => ({
                    title: a.title.trim(),
                    subItems: a.subItems.map((s) => s.trim()).filter(Boolean),
                }));

            const url = editing ? `/api/admin/meetings/${editing.id}` : "/api/admin/meetings";
            const method = editing ? "PUT" : "POST";

            const res = await fetch(url, {
                method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ ...form, agendas: cleanedAgendas }),
            });
            const data = await res.json();
            if (!res.ok) {
                alert(data.error || "Failed to save meeting");
                return;
            }
            setShowModal(false);
            await fetchMeetings();
        } catch {
            alert("Failed to save meeting");
        } finally {
            setSaving(false);
        }
    };

    const handleDeleteMeeting = async (m: Meeting) => {
        if (!confirm(`Delete meeting "${m.name}"?`)) return;
        try {
            const res = await fetch(`/api/admin/meetings/${m.id}`, { method: "DELETE" });
            if (res.ok) await fetchMeetings();
        } catch {
            alert("Failed to delete meeting");
        }
    };

    const formatMeetingText = (m: Meeting) => {
        const malayalamDays = ["ഞായർ", "തിങ്കൾ", "ചൊവ്വ", "ബുധൻ", "വ്യാഴം", "വെള്ളി", "ശനി"];
        const months = [
            "January", "February", "March", "April", "May", "June",
            "July", "August", "September", "October", "November", "December",
        ];

        let dateLine = `📅 *${m.date}*`;
        let timeLine = `⏰ *${m.time}*`;

        const parsed = new Date(`${m.date}T00:00:00`);
        if (!isNaN(parsed.getTime())) {
            const monthName = months[parsed.getMonth()];
            const dayNum = parsed.getDate();
            const yearNum = parsed.getFullYear();
            const dayName = malayalamDays[parsed.getDay()];
            dateLine = `📅 *${monthName} ${dayNum}*, ${yearNum}`;
            timeLine = `⏰ ${dayName} • *${m.time}*`;
        }

        const lines: string[] = [
            `*${m.name}*`,
            dateLine,
            timeLine,
            `📍 ${m.location}`,
        ];
        if (m.agendas && m.agendas.length > 0) {
            lines.push("", "> അജണ്ട");
            m.agendas.forEach((a, idx) => {
                lines.push(`${idx + 1}. ${a.title}`);
                if (a.subItems && a.subItems.length > 0) {
                    a.subItems.forEach((sub, sIdx) => {
                        const letter = String.fromCharCode(97 + sIdx);
                        lines.push(`        ${letter}. ${sub}`);
                    });
                }
            });
        }
        lines.push("", "_കൃത്യ സമയം പാലിക്കുക_");
        if (typeof window !== "undefined") {
            lines.push("", `${window.location.origin}/app/meetings/${m.id}`);
        } else {
            lines.push("", `https://ssfpulikkaldivision.online/app/meetings/${m.id}`);
        }
        return lines.join("\n");
    };

    const formatAttendanceText = (m: Meeting, records: AttendanceRecord[]) => {
        const present = records.filter((r) => r.status === "PRESENT");
        const absent = records.filter((r) => r.status === "ABSENT");
        const lines: string[] = [
            `*${m.name} - Attendance*`,
            `📅 ${m.date} • ⏰ ${m.time}`,
            `📍 ${m.location}`,
            `✅ Present: ${present.length} | ❌ Absent: ${absent.length} | Total: ${records.length}`,
        ];
        if (present.length > 0) {
            lines.push("", `*Present (${present.length}):*`);
            present.forEach((r, i) => {
                lines.push(`${i + 1}. ${r.name}${r.designation ? ` (${r.designation})` : ""}`);
            });
        }
        if (absent.length > 0) {
            lines.push("", `*Absent (${absent.length}):*`);
            absent.forEach((r, i) => {
                lines.push(`${i + 1}. ${r.name}${r.designation ? ` (${r.designation})` : ""}`);
            });
        }
        return lines.join("\n");
    };

    const printAttendanceReport = (m: Meeting, records: AttendanceRecord[]) => {
        const presentCount = records.filter((r) => r.status === "PRESENT").length;
        const absentCount = records.filter((r) => r.status === "ABSENT").length;
        const rowsHtml = records
            .map(
                (r, idx) => `
            <tr>
                <td>${idx + 1}</td>
                <td><strong>${String(r.name || "").replace(/</g, "&lt;")}</strong></td>
                <td>${String(r.designation || "-").replace(/</g, "&lt;")}</td>
                <td>${String(r.mobile || "-").replace(/</g, "&lt;")}</td>
                <td><span class="badge ${r.status === "PRESENT" ? "present" : "absent"}">${r.status}</span></td>
            </tr>`
            )
            .join("");

        const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>Attendance Report - ${m.name}</title>
<style>
  @page { size: A4 portrait; margin: 0; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 14mm; color: #111; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .header { background: #000; color: #fff; border-radius: 12px; padding: 16px 20px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: center; }
  .header h1 { font-size: 20px; font-weight: 700; }
  .header p { font-size: 12px; color: #ccc; margin-top: 4px; }
  .stats { display: flex; gap: 12px; margin-bottom: 14px; font-size: 12px; font-weight: 700; }
  .stat-box { padding: 8px 14px; border-radius: 8px; border: 1px solid #ddd; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  th, td { border: 1px solid #ddd; padding: 8px 10px; text-align: left; }
  th { background: #f5f5f5; font-size: 11px; text-transform: uppercase; }
  .badge { padding: 2px 8px; border-radius: 999px; font-size: 10px; font-weight: 700; }
  .present { background: #dcfce7; color: #166534; }
  .absent { background: #fee2e2; color: #991b1b; }
</style>
</head>
<body>
  <div class="header">
    <div>
      <h1>${m.name} - Attendance Report</h1>
      <p>${m.meetingType} • ${m.date} • ${m.time} • ${m.location}</p>
    </div>
  </div>
  <div class="stats">
    <div class="stat-box">Total: ${records.length}</div>
    <div class="stat-box" style="background:#dcfce7;color:#166534;border-color:#bbf7d0;">Present: ${presentCount}</div>
    <div class="stat-box" style="background:#fee2e2;color:#991b1b;border-color:#fecaca;">Absent: ${absentCount}</div>
  </div>
  <table>
    <thead>
      <tr><th>#</th><th>Name</th><th>Designation</th><th>Mobile</th><th>Status</th></tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <script>window.onload = function() { setTimeout(function() { window.print(); }, 250); };</script>
</body>
</html>`;
        const win = window.open("", "_blank");
        if (win) {
            win.document.open();
            win.document.write(html);
            win.document.close();
        }
    };

    const openAttendance = async (m: Meeting) => {
        setAttendanceMeeting(m);
        setLoadingAttendance(true);
        try {
            const res = await fetch(`/api/admin/meetings/${m.id}`);
            const data = await res.json();
            const existing = data.meeting?.attendances || [];

            if (existing.length > 0) {
                setAttendanceRecords(
                    existing.map((a: any) => ({
                        committeeMemberId: a.committeeMemberId,
                        name: a.name,
                        mobile: a.mobile,
                        designation: a.designation,
                        sector: a.sector,
                        status: a.status === "ABSENT" ? "ABSENT" : "PRESENT",
                    }))
                );
            } else {
                let committeeMembers: any[] = [];
                if (m.meetingType === "Sec Meet") {
                    const cRes = await fetch(`/api/admin/committee?committeeType=SECTOR`);
                    const cData = await cRes.json();
                    committeeMembers = (cData.members || []).filter((cm: any) => {
                        const d = (cm.designation || "").trim().toLowerCase();
                        return d === "president" || d === "general secretary";
                    });
                } else {
                    const desigParam =
                        m.meetingType === "Secretariat" ? "__SECRETARIAT__" : "__EXECUTIVE__";
                    const cRes = await fetch(
                        `/api/admin/committee?committeeType=DIVISION&designation=${desigParam}`
                    );
                    const cData = await cRes.json();
                    committeeMembers = cData.members || [];
                }
                setAttendanceRecords(
                    committeeMembers.map((cm: any) => ({
                        committeeMemberId: cm.id,
                        name: cm.name,
                        mobile: cm.mobile,
                        designation: cm.designation,
                        sector: cm.sector,
                        status: "PRESENT" as const,
                    }))
                );
            }
        } catch {
            setAttendanceRecords([]);
        } finally {
            setLoadingAttendance(false);
        }
    };

    const handleSaveAttendance = async () => {
        if (!attendanceMeeting) return;
        setSavingAttendance(true);
        try {
            const res = await fetch(`/api/admin/meetings/${attendanceMeeting.id}/attendance`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ records: attendanceRecords }),
            });
            if (!res.ok) {
                alert("Failed to save attendance");
                return;
            }
            setAttendanceMeeting(null);
            await fetchMeetings();
        } catch {
            alert("Failed to save attendance");
        } finally {
            setSavingAttendance(false);
        }
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-100 shadow-2xs">
                <div>
                    <h1 className="text-2xl font-bold text-black flex items-center gap-2.5">
                        <Calendar size={24} />
                        <span>Meetings &amp; Attendance</span>
                    </h1>
                    <p className="text-xs sm:text-sm text-gray-500 mt-1">
                        Create meetings with agendas, share on WhatsApp, and mark attendance
                    </p>
                </div>

                <button
                    type="button"
                    onClick={openCreate}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-black hover:bg-zinc-800 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                    <Plus size={15} />
                    <span>Create Meeting</span>
                </button>
            </div>

            {/* Search & Filter */}
            <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-2xs flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[200px]">
                    <Search
                        size={15}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                    />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search by meeting name, location, date, or agenda..."
                        className="w-full border border-gray-200 rounded-xl pl-9 pr-3 py-2 text-xs focus:outline-none focus:border-black"
                    />
                </div>
                <select
                    value={typeFilter}
                    onChange={(e) => setTypeFilter(e.target.value as any)}
                    className="border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold bg-white focus:outline-none focus:border-black cursor-pointer"
                >
                    <option value="ALL">All Meeting Types</option>
                    {MEETING_TYPES.map((t) => (
                        <option key={t} value={t}>
                            {t}
                        </option>
                    ))}
                </select>
            </div>

            {/* Meetings List */}
            {loading ? (
                <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center text-gray-400">
                    <Loader2 size={22} className="animate-spin mx-auto mb-2" />
                    Loading meetings...
                </div>
            ) : meetings.length === 0 ? (
                <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center text-gray-400">
                    <Calendar size={28} className="mx-auto mb-2 text-gray-300" />
                    No meetings created yet. Click &quot;Create Meeting&quot; to get started.
                </div>
            ) : (
                <div className="grid grid-cols-1 gap-4">
                    {meetings
                        .filter((m) => {
                            if (typeFilter !== "ALL" && m.meetingType !== typeFilter) return false;
                            if (searchQuery.trim()) {
                                const q = searchQuery.trim().toLowerCase();
                                const inName = m.name.toLowerCase().includes(q);
                                const inLoc = m.location.toLowerCase().includes(q);
                                const inDate = m.date.toLowerCase().includes(q);
                                const inAgenda = (m.agendas || []).some(
                                    (a) =>
                                        a.title.toLowerCase().includes(q) ||
                                        (a.subItems || []).some((s) => s.toLowerCase().includes(q))
                                );
                                return inName || inLoc || inDate || inAgenda;
                            }
                            return true;
                        })
                        .map((m) => (
                        <div
                            key={m.id}
                            className="bg-white border border-gray-100 rounded-2xl p-5 shadow-2xs space-y-4"
                        >
                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                                <div className="space-y-1.5">
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <button
                                            type="button"
                                            onClick={() => setViewMeeting(m)}
                                            className="text-base font-bold text-gray-900 hover:underline text-left cursor-pointer"
                                        >
                                            {m.name}
                                        </button>
                                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-zinc-100 text-zinc-800">
                                            {m.meetingType}
                                        </span>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-4 text-xs text-gray-500">
                                        <span className="inline-flex items-center gap-1">
                                            <Calendar size={13} /> {m.date}
                                        </span>
                                        <span className="inline-flex items-center gap-1">
                                            <Clock size={13} /> {m.time}
                                        </span>
                                        <span className="inline-flex items-center gap-1">
                                            <MapPin size={13} /> {m.location}
                                        </span>
                                    </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setViewMeeting(m)}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-xs font-semibold text-gray-800 cursor-pointer"
                                    >
                                        <span>View Agenda</span>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={async () => {
                                            try {
                                                const res = await fetch("/api/push/send", {
                                                    method: "POST",
                                                    headers: { "Content-Type": "application/json" },
                                                    body: JSON.stringify({
                                                        title: `Reminder: ${m.name}`,
                                                        body: `${m.date} • ${m.time} at ${m.location}`,
                                                        url: `/app/meetings/${m.id}`,
                                                    }),
                                                });
                                                const d = await res.json();
                                                if (res.ok) {
                                                    alert(`Reminder sent (${d.sent || 0} devices).`);
                                                } else {
                                                    alert(d.error || "Failed to send reminder");
                                                }
                                            } catch {
                                                alert("Failed to send reminder");
                                            }
                                        }}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-xs font-semibold text-gray-800 cursor-pointer"
                                    >
                                        <span>Send Reminder</span>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => openAttendance(m)}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                                    >
                                        <ListChecks size={13} />
                                        <span>
                                            Attendance{" "}
                                            {m.attendanceStats.total > 0
                                                ? `(${m.attendanceStats.present}/${m.attendanceStats.total})`
                                                : ""}
                                        </span>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={async () => {
                                            try {
                                                await navigator.clipboard.writeText(
                                                    formatMeetingText(m)
                                                );
                                                setCopiedId(m.id);
                                                setTimeout(() => setCopiedId(null), 2000);
                                            } catch {
                                                alert("Failed to copy");
                                            }
                                        }}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-xs font-semibold text-gray-700 cursor-pointer"
                                    >
                                        {copiedId === m.id ? (
                                            <>
                                                <Check size={13} className="text-emerald-600" />
                                                <span className="text-emerald-700">Copied!</span>
                                            </>
                                        ) : (
                                            <>
                                                <Copy size={13} />
                                                <span>Copy</span>
                                            </>
                                        )}
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => {
                                            window.open(
                                                `https://wa.me/?text=${encodeURIComponent(
                                                    formatMeetingText(m)
                                                )}`,
                                                "_blank",
                                                "noopener,noreferrer"
                                            );
                                        }}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                                    >
                                        <Share2 size={13} />
                                        <span>WhatsApp</span>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => openEdit(m)}
                                        className="p-1.5 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-gray-600 cursor-pointer"
                                        title="Edit"
                                    >
                                        <Edit2 size={13} />
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => handleDeleteMeeting(m)}
                                        className="p-1.5 rounded-xl border border-gray-200 bg-white hover:bg-red-50 text-red-600 cursor-pointer"
                                        title="Delete"
                                    >
                                        <Trash2 size={13} />
                                    </button>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Create / Edit Meeting Modal */}
            {showModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
                    <div className="bg-white rounded-2xl border border-gray-200 shadow-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
                        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 sticky top-0 bg-white z-10">
                            <h3 className="text-sm font-bold text-gray-900">
                                {editing ? "Edit Meeting" : "Create New Meeting"}
                            </h3>
                            <button
                                type="button"
                                onClick={() => setShowModal(false)}
                                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
                            >
                                <X size={16} />
                            </button>
                        </div>

                        <form onSubmit={handleSaveMeeting} className="p-5 space-y-4 text-xs">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="sm:col-span-2">
                                    <label className="block font-bold text-gray-700 mb-1">
                                        Meeting Name *
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={form.name}
                                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                                        placeholder="e.g. Monthly Secretariat Meet"
                                        className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-black"
                                    />
                                </div>

                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">
                                        Meeting Type *
                                    </label>
                                    <select
                                        value={form.meetingType}
                                        onChange={(e) =>
                                            setForm({
                                                ...form,
                                                meetingType: e.target.value as
                                                    | "Secretariat"
                                                    | "Executive"
                                                    | "Sec Meet",
                                            })
                                        }
                                        className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm bg-white focus:outline-none focus:border-black cursor-pointer"
                                    >
                                        {MEETING_TYPES.map((t) => (
                                            <option key={t} value={t}>
                                                {t}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">
                                        Date *
                                    </label>
                                    <input
                                        type="date"
                                        required
                                        value={form.date}
                                        onChange={(e) => setForm({ ...form, date: e.target.value })}
                                        className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-black"
                                    />
                                </div>

                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">
                                        Time *
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={form.time}
                                        onChange={(e) => setForm({ ...form, time: e.target.value })}
                                        placeholder="e.g. 4:00 PM"
                                        className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-black"
                                    />
                                </div>

                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">
                                        Location *
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={form.location}
                                        onChange={(e) =>
                                            setForm({ ...form, location: e.target.value })
                                        }
                                        placeholder="e.g. Pulikkal Division Office"
                                        className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-black"
                                    />
                                </div>
                            </div>

                            {/* Agenda Builder */}
                            <div className="space-y-3 pt-2 border-t border-gray-100">
                                <div className="flex items-center justify-between">
                                    <label className="font-bold text-gray-700 uppercase tracking-wider">
                                        Agenda List
                                    </label>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setAgendas([...agendas, { title: "", subItems: [] }])
                                        }
                                        className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:text-emerald-800 cursor-pointer"
                                    >
                                        <Plus size={13} /> Add Agenda
                                    </button>
                                </div>

                                {agendas.map((agenda, idx) => (
                                    <div
                                        key={idx}
                                        className="bg-gray-50 border border-gray-200 rounded-xl p-3 space-y-2"
                                    >
                                        <div className="flex items-center gap-2">
                                            <span className="font-bold text-gray-500 w-5">
                                                {idx + 1}.
                                            </span>
                                            <input
                                                type="text"
                                                value={agenda.title}
                                                onChange={(e) => {
                                                    const next = [...agendas];
                                                    next[idx].title = e.target.value;
                                                    setAgendas(next);
                                                }}
                                                placeholder="Agenda title..."
                                                className="flex-1 border border-gray-200 bg-white rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:border-black"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    const next = [...agendas];
                                                    next[idx].subItems.push("");
                                                    setAgendas(next);
                                                }}
                                                className="px-2 py-1 rounded-lg bg-white border border-gray-200 text-[10px] font-semibold text-gray-700 hover:bg-gray-100 cursor-pointer"
                                            >
                                                + Sub
                                            </button>
                                            {agendas.length > 1 && (
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setAgendas(
                                                            agendas.filter((_, i) => i !== idx)
                                                        )
                                                    }
                                                    className="p-1 text-red-500 hover:bg-red-50 rounded-lg cursor-pointer"
                                                >
                                                    <Trash2 size={13} />
                                                </button>
                                            )}
                                        </div>

                                        {agenda.subItems.map((sub, sIdx) => (
                                            <div
                                                key={sIdx}
                                                className="flex items-center gap-2 pl-6"
                                            >
                                                <span className="text-[11px] text-gray-400 font-mono">
                                                    {idx + 1}.{sIdx + 1}
                                                </span>
                                                <input
                                                    type="text"
                                                    value={sub}
                                                    onChange={(e) => {
                                                        const next = [...agendas];
                                                        next[idx].subItems[sIdx] = e.target.value;
                                                        setAgendas(next);
                                                    }}
                                                    placeholder="Sub-agenda item..."
                                                    className="flex-1 border border-gray-200 bg-white rounded-lg px-2.5 py-1 text-xs focus:outline-none focus:border-black"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        const next = [...agendas];
                                                        next[idx].subItems = next[
                                                            idx
                                                        ].subItems.filter((_, i) => i !== sIdx);
                                                        setAgendas(next);
                                                    }}
                                                    className="p-1 text-red-400 hover:text-red-600 cursor-pointer"
                                                >
                                                    <X size={12} />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                ))}
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setShowModal(false)}
                                    disabled={saving}
                                    className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-600 hover:bg-gray-100 cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-black text-white text-xs font-bold hover:bg-zinc-800 disabled:opacity-50 cursor-pointer"
                                >
                                    {saving ? (
                                        <>
                                            <Loader2 size={13} className="animate-spin" />
                                            Saving...
                                        </>
                                    ) : (
                                        <span>{editing ? "Update Meeting" : "Create Meeting"}</span>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Attendance Modal */}
            {attendanceMeeting && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
                    <div className="bg-white rounded-2xl border border-gray-200 shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
                        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
                            <div>
                                <h3 className="text-sm font-bold text-gray-900">
                                    Attendance: {attendanceMeeting.name}
                                </h3>
                                <p className="text-[11px] text-gray-500">
                                    Present:{" "}
                                    {attendanceRecords.filter((r) => r.status === "PRESENT").length}{" "}
                                    / {attendanceRecords.length} • Absent:{" "}
                                    {attendanceRecords.filter((r) => r.status === "ABSENT").length}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setAttendanceMeeting(null)}
                                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
                            >
                                <X size={16} />
                            </button>
                        </div>

                        <div className="p-5 overflow-y-auto flex-1 space-y-2">
                            {loadingAttendance ? (
                                <div className="py-12 text-center text-gray-400 text-xs">
                                    <Loader2 size={20} className="animate-spin mx-auto mb-2" />
                                    Loading members...
                                </div>
                            ) : attendanceRecords.length === 0 ? (
                                <div className="py-12 text-center text-gray-400 text-xs">
                                    <Users size={24} className="mx-auto mb-2 text-gray-300" />
                                    No Division Committee members found.
                                </div>
                            ) : (
                                attendanceRecords.map((rec, idx) => (
                                    <div
                                        key={idx}
                                        className={`flex items-center justify-between gap-3 p-3 rounded-xl border transition-colors ${
                                            rec.status === "PRESENT"
                                                ? "bg-emerald-50/70 border-emerald-200"
                                                : "bg-red-50/70 border-red-200"
                                        }`}
                                    >
                                        <div>
                                            <div className="text-xs font-bold text-gray-900">
                                                {idx + 1}. {rec.name}
                                            </div>
                                            <div className="text-[11px] text-gray-500">
                                                {[rec.designation, rec.mobile]
                                                    .filter(Boolean)
                                                    .join(" • ")}
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-1.5">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    const next = [...attendanceRecords];
                                                    next[idx].status = "PRESENT";
                                                    setAttendanceRecords(next);
                                                }}
                                                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                                                    rec.status === "PRESENT"
                                                        ? "bg-emerald-600 text-white"
                                                        : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"
                                                }`}
                                            >
                                                <CheckCircle2 size={13} />
                                                Present
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    const next = [...attendanceRecords];
                                                    next[idx].status = "ABSENT";
                                                    setAttendanceRecords(next);
                                                }}
                                                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                                                    rec.status === "ABSENT"
                                                        ? "bg-red-600 text-white"
                                                        : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"
                                                }`}
                                            >
                                                <XCircle size={13} />
                                                Absent
                                            </button>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 border-t border-gray-100 bg-gray-50">
                            <div className="flex flex-wrap items-center gap-2">
                                <button
                                    type="button"
                                    disabled={attendanceRecords.length === 0}
                                    onClick={async () => {
                                        try {
                                            await navigator.clipboard.writeText(
                                                formatAttendanceText(attendanceMeeting, attendanceRecords)
                                            );
                                            setCopiedAttendance(true);
                                            setTimeout(() => setCopiedAttendance(false), 2000);
                                        } catch {
                                            alert("Failed to copy attendance");
                                        }
                                    }}
                                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-100 text-xs font-semibold text-gray-700 disabled:opacity-40 cursor-pointer"
                                >
                                    {copiedAttendance ? (
                                        <>
                                            <Check size={13} className="text-emerald-600" />
                                            <span className="text-emerald-700">Copied!</span>
                                        </>
                                    ) : (
                                        <>
                                            <Copy size={13} />
                                            <span>Copy Attendance</span>
                                        </>
                                    )}
                                </button>
                                <button
                                    type="button"
                                    disabled={attendanceRecords.length === 0}
                                    onClick={() => {
                                        const text = formatAttendanceText(attendanceMeeting, attendanceRecords);
                                        window.open(
                                            `https://wa.me/?text=${encodeURIComponent(text)}`,
                                            "_blank",
                                            "noopener,noreferrer"
                                        );
                                    }}
                                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
                                >
                                    <Share2 size={13} />
                                    <span>WhatsApp</span>
                                </button>
                                <button
                                    type="button"
                                    disabled={attendanceRecords.length === 0}
                                    onClick={() => printAttendanceReport(attendanceMeeting, attendanceRecords)}
                                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-100 text-xs font-semibold text-gray-800 disabled:opacity-40 cursor-pointer"
                                >
                                    <span>Report (PDF)</span>
                                </button>
                            </div>

                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setAttendanceMeeting(null)}
                                    disabled={savingAttendance}
                                    className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-600 hover:bg-gray-200 cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    onClick={handleSaveAttendance}
                                    disabled={savingAttendance || attendanceRecords.length === 0}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-black text-white text-xs font-bold hover:bg-zinc-800 disabled:opacity-50 cursor-pointer"
                                >
                                    {savingAttendance ? (
                                        <>
                                            <Loader2 size={13} className="animate-spin" />
                                            Saving...
                                        </>
                                    ) : (
                                        <span>Save Attendance</span>
                                    )}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* View Meeting Popup Modal */}
            {viewMeeting && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
                    <div className="bg-white rounded-2xl border border-gray-200 shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden">
                        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
                            <div>
                                <div className="flex items-center gap-2">
                                    <h3 className="text-base font-bold text-gray-900">
                                        {viewMeeting.name}
                                    </h3>
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-zinc-100 text-zinc-800">
                                        {viewMeeting.meetingType}
                                    </span>
                                </div>
                                <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500 mt-1">
                                    <span className="inline-flex items-center gap-1">
                                        <Calendar size={12} /> {viewMeeting.date}
                                    </span>
                                    <span className="inline-flex items-center gap-1">
                                        <Clock size={12} /> {viewMeeting.time}
                                    </span>
                                    <span className="inline-flex items-center gap-1">
                                        <MapPin size={12} /> {viewMeeting.location}
                                    </span>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setViewMeeting(null)}
                                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
                            >
                                <X size={16} />
                            </button>
                        </div>

                        <div className="p-5 overflow-y-auto flex-1 space-y-3 text-xs">
                            {viewMeeting.agendas && viewMeeting.agendas.length > 0 ? (
                                <div className="bg-gray-50 rounded-xl p-4 border border-gray-100 space-y-2">
                                    <p className="font-bold text-gray-600 uppercase tracking-wider text-[10px]">
                                        Agenda
                                    </p>
                                    <ol className="space-y-1.5 text-gray-800">
                                        {viewMeeting.agendas.map((a, idx) => (
                                            <li key={idx}>
                                                <span className="font-semibold">
                                                    {idx + 1}. {a.title}
                                                </span>
                                                {a.subItems && a.subItems.length > 0 && (
                                                    <ul className="pl-5 mt-1 space-y-0.5 text-gray-600">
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
                                </div>
                            ) : (
                                <p className="text-gray-400 text-center py-6">No agenda items added.</p>
                            )}
                        </div>

                        <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-gray-100 bg-gray-50">
                            <button
                                type="button"
                                onClick={async () => {
                                    try {
                                        await navigator.clipboard.writeText(formatMeetingText(viewMeeting));
                                        setCopiedId(viewMeeting.id);
                                        setTimeout(() => setCopiedId(null), 2000);
                                    } catch {
                                        alert("Failed to copy");
                                    }
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-100 text-xs font-semibold text-gray-700 cursor-pointer"
                            >
                                {copiedId === viewMeeting.id ? (
                                    <>
                                        <Check size={13} className="text-emerald-600" />
                                        <span className="text-emerald-700">Copied!</span>
                                    </>
                                ) : (
                                    <>
                                        <Copy size={13} />
                                        <span>Copy</span>
                                    </>
                                )}
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    window.open(
                                        `https://wa.me/?text=${encodeURIComponent(
                                            formatMeetingText(viewMeeting)
                                        )}`,
                                        "_blank",
                                        "noopener,noreferrer"
                                    );
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                            >
                                <Share2 size={13} />
                                <span>WhatsApp</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setViewMeeting(null)}
                                className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-600 hover:bg-gray-200 cursor-pointer"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

"use client";

import { useState, useEffect, useCallback } from "react";
import {
    Calendar,
    Plus,
    Trash2,
    Edit2,
    Loader2,
    Check,
    Copy,
    Share2,
    MapPin,
    Clock,
    X,
} from "lucide-react";

interface ChartItem {
    id: string;
    month: string;
    date: string;
    title: string;
    itemType: string;
    portfolio: string | null;
    time: string | null;
    location: string | null;
    notes: string | null;
    status: "Planned" | "Completed";
}

const PORTFOLIOS = [
    "Division",
    "Secretariat",
    "Executive",
    "QD",
    "GD",
    "Smile",
    "Wefi",
    "Smart",
    "HSS",
    "Campus",
    "Da'wa",
    "PR",
    "Health & Fitness",
    "Kalalayam",
];

export default function AdminMonthlyChartPage() {
    const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
    const [viewMode, setViewMode] = useState<"calendar" | "list">("calendar");
    const [items, setItems] = useState<ChartItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [copied, setCopied] = useState(false);

    const [showModal, setShowModal] = useState(false);
    const [editing, setEditing] = useState<ChartItem | null>(null);
    const [saving, setSaving] = useState(false);
    const [form, setForm] = useState({
        date: new Date().toISOString().slice(0, 10),
        title: "",
        itemType: "Program",
        portfolio: "Division",
        time: "",
        location: "",
        notes: "",
    });

    const loadItems = useCallback(async () => {
        setLoading(true);
        try {
            const res = await fetch(`/api/admin/monthly-chart?month=${encodeURIComponent(month)}`);
            if (res.ok) {
                const d = await res.json();
                setItems(d.items || []);
            }
        } finally {
            setLoading(false);
        }
    }, [month]);

    useEffect(() => {
        loadItems();
    }, [loadItems]);

    const openAdd = () => {
        setEditing(null);
        setForm({
            date: `${month}-01`,
            title: "",
            itemType: "Program",
            portfolio: "Division",
            time: "",
            location: "",
            notes: "",
        });
        setShowModal(true);
    };

    const openEdit = (item: ChartItem) => {
        setEditing(item);
        setForm({
            date: item.date,
            title: item.title,
            itemType: item.itemType,
            portfolio: item.portfolio || "Division",
            time: item.time || "",
            location: item.location || "",
            notes: item.notes || "",
        });
        setShowModal(true);
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            const res = await fetch("/api/admin/monthly-chart", {
                method: editing ? "PUT" : "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(editing ? { id: editing.id, ...form } : form),
            });
            if (res.ok) {
                setShowModal(false);
                await loadItems();
            }
        } finally {
            setSaving(false);
        }
    };

    const toggleStatus = async (item: ChartItem) => {
        const nextStatus = item.status === "Completed" ? "Planned" : "Completed";
        setItems((prev) =>
            prev.map((i) => (i.id === item.id ? { ...i, status: nextStatus } : i))
        );
        await fetch("/api/admin/monthly-chart", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: item.id, status: nextStatus }),
        });
    };

    const handleDelete = async (id: string) => {
        if (!confirm("Delete this chart item?")) return;
        const res = await fetch(`/api/admin/monthly-chart?id=${id}`, { method: "DELETE" });
        if (res.ok) await loadItems();
    };

    const formatChartText = () => {
        const months = [
            "January", "February", "March", "April", "May", "June",
            "July", "August", "September", "October", "November", "December",
        ];
        const [yr, mo] = month.split("-");
        const moName = months[(parseInt(mo, 10) || 1) - 1] || mo;
        const header = `*Monthly Chart - ${moName} ${yr}*`;
        const lines = items.map((item, idx) => {
            const [y, m, d] = (item.date || "").split("-");
            const formattedDate = d && m && y ? `${d}-${m}-${y}` : item.date;
            return `${idx + 1}. *${formattedDate}* - ${item.title}`;
        });
        return `${header}\n\n${lines.join("\n")}`;
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-100 shadow-2xs">
                <div>
                    <h1 className="text-2xl font-bold text-black flex items-center gap-2.5">
                        <Calendar size={24} />
                        <span>Monthly Chart</span>
                    </h1>
                    <p className="text-xs sm:text-sm text-gray-500 mt-1">
                        Schedule and track monthly meetings, projects, and programs
                    </p>
                </div>

                <button
                    type="button"
                    onClick={openAdd}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-black hover:bg-zinc-800 text-white text-xs font-semibold cursor-pointer"
                >
                    <Plus size={15} />
                    <span>Schedule Item</span>
                </button>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-2xs flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <input
                        type="month"
                        value={month}
                        onChange={(e) => setMonth(e.target.value)}
                        className="border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold bg-white"
                    />
                    <span className="text-xs font-semibold text-gray-500">
                        Total: <strong className="text-black">{items.length}</strong>
                    </span>
                </div>

                <div className="flex items-center gap-2">
                    <div className="inline-flex rounded-xl border border-gray-200 p-0.5 bg-gray-50">
                        <button
                            type="button"
                            onClick={() => setViewMode("calendar")}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                                viewMode === "calendar" ? "bg-black text-white" : "text-gray-600"
                            }`}
                        >
                            Calendar
                        </button>
                        <button
                            type="button"
                            onClick={() => setViewMode("list")}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                                viewMode === "list" ? "bg-black text-white" : "text-gray-600"
                            }`}
                        >
                            List
                        </button>
                    </div>
                    <button
                        type="button"
                        disabled={items.length === 0}
                        onClick={async () => {
                            await navigator.clipboard.writeText(formatChartText());
                            setCopied(true);
                            setTimeout(() => setCopied(false), 2000);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-xs font-semibold text-gray-700 cursor-pointer disabled:opacity-40"
                    >
                        {copied ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                        <span>{copied ? "Copied!" : "Copy Chart"}</span>
                    </button>
                    <button
                        type="button"
                        disabled={items.length === 0}
                        onClick={() =>
                            window.open(
                                `https://wa.me/?text=${encodeURIComponent(formatChartText())}`,
                                "_blank",
                                "noopener,noreferrer"
                            )
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-40"
                    >
                        <Share2 size={13} />
                        <span>WhatsApp</span>
                    </button>
                </div>
            </div>

            {loading ? (
                <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center text-gray-400 text-xs">
                    <Loader2 size={20} className="animate-spin mx-auto mb-2" />
                    Loading chart...
                </div>
            ) : viewMode === "calendar" ? (
                (() => {
                    const [yrStr, moStr] = month.split("-");
                    const year = parseInt(yrStr, 10);
                    const monthIdx = parseInt(moStr, 10) - 1;
                    const firstDay = new Date(year, monthIdx, 1).getDay();
                    const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
                    const cells: Array<number | null> = [
                        ...Array(firstDay).fill(null),
                        ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
                    ];
                    while (cells.length % 7 !== 0) cells.push(null);

                    return (
                        <div className="bg-white border border-gray-100 rounded-2xl shadow-2xs overflow-hidden">
                            <div className="grid grid-cols-7 bg-gray-50 border-b border-gray-100 text-center text-[11px] font-bold uppercase text-gray-500 py-2.5">
                                <div>Sun</div>
                                <div>Mon</div>
                                <div>Tue</div>
                                <div>Wed</div>
                                <div>Thu</div>
                                <div>Fri</div>
                                <div>Sat</div>
                            </div>
                            <div className="grid grid-cols-7 divide-x divide-y divide-gray-100">
                                {cells.map((day, idx) => {
                                    if (!day) {
                                        return <div key={idx} className="min-h-[84px] sm:min-h-[104px] bg-gray-50/40" />;
                                    }
                                    const dateStr = `${month}-${String(day).padStart(2, "0")}`;
                                    const dayItems = items.filter((i) => i.date === dateStr);
                                    return (
                                        <div
                                            key={idx}
                                            onClick={() => {
                                                setEditing(null);
                                                setForm({
                                                    date: dateStr,
                                                    title: "",
                                                    itemType: "Program",
                                                    portfolio: "Division",
                                                    time: "",
                                                    location: "",
                                                    notes: "",
                                                });
                                                setShowModal(true);
                                            }}
                                            className="min-h-[84px] sm:min-h-[104px] p-1.5 sm:p-2 hover:bg-zinc-50 cursor-pointer transition-colors flex flex-col gap-1"
                                        >
                                            <div className="flex items-center justify-between">
                                                <span className="text-xs font-bold text-gray-700">{day}</span>
                                                <Plus size={11} className="text-gray-300" />
                                            </div>
                                            <div className="space-y-1">
                                                {dayItems.map((it) => (
                                                    <div
                                                        key={it.id}
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            openEdit(it);
                                                        }}
                                                        className={`px-1.5 py-0.5 rounded text-[10px] font-semibold truncate ${
                                                            it.status === "Completed"
                                                                ? "bg-emerald-100 text-emerald-800 line-through"
                                                                : it.itemType === "Meeting"
                                                                  ? "bg-blue-100 text-blue-800"
                                                                  : it.itemType === "Project"
                                                                    ? "bg-purple-100 text-purple-800"
                                                                    : "bg-zinc-100 text-zinc-800"
                                                        }`}
                                                        title={`${it.title} (${it.itemType})`}
                                                    >
                                                        {it.title}
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    );
                })()
            ) : items.length === 0 ? (
                <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center text-gray-400 text-xs">
                    No items scheduled for {month}. Click &quot;Schedule Item&quot; to add.
                </div>
            ) : (
                <div className="bg-white border border-gray-100 rounded-2xl shadow-2xs divide-y divide-gray-100">
                    {items.map((item) => (
                        <div key={item.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                            <div className="space-y-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-mono font-bold text-gray-900 bg-zinc-100 px-2 py-0.5 rounded-lg">
                                        {item.date}
                                    </span>
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700">
                                        {item.itemType}
                                    </span>
                                    {item.portfolio && (
                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-zinc-100 text-zinc-700">
                                            {item.portfolio}
                                        </span>
                                    )}
                                </div>
                                <h3 className="text-sm font-bold text-gray-900">{item.title}</h3>
                                <div className="flex flex-wrap items-center gap-3 text-[11px] text-gray-500">
                                    {item.time && (
                                        <span className="inline-flex items-center gap-1">
                                            <Clock size={11} /> {item.time}
                                        </span>
                                    )}
                                    {item.location && (
                                        <span className="inline-flex items-center gap-1">
                                            <MapPin size={11} /> {item.location}
                                        </span>
                                    )}
                                </div>
                                {item.notes && <p className="text-gray-500">{item.notes}</p>}
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                                <button
                                    type="button"
                                    onClick={() => toggleStatus(item)}
                                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border font-bold cursor-pointer ${
                                        item.status === "Completed"
                                            ? "bg-emerald-600 text-white border-emerald-600"
                                            : "bg-gray-50 text-gray-700 border-gray-200"
                                    }`}
                                >
                                    {item.status === "Completed" && <Check size={12} />}
                                    <span>{item.status}</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => openEdit(item)}
                                    className="p-1.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 text-gray-600 cursor-pointer"
                                >
                                    <Edit2 size={13} />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleDelete(item.id)}
                                    className="p-1.5 rounded-lg border border-gray-200 bg-white hover:bg-red-50 text-red-600 cursor-pointer"
                                >
                                    <Trash2 size={13} />
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {showModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
                    <div className="bg-white rounded-2xl border border-gray-200 shadow-2xl w-full max-w-md overflow-hidden">
                        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
                            <h3 className="text-sm font-bold text-gray-900">
                                {editing ? "Edit Chart Item" : "Schedule Chart Item"}
                            </h3>
                            <button type="button" onClick={() => setShowModal(false)} className="p-1 text-gray-400 cursor-pointer">
                                <X size={16} />
                            </button>
                        </div>
                        <form onSubmit={handleSave} className="p-5 space-y-3 text-xs">
                            <input
                                type="text"
                                required
                                value={form.title}
                                onChange={(e) => setForm({ ...form, title: e.target.value })}
                                placeholder="Program / Meeting / Project Title *"
                                className="w-full border border-gray-200 rounded-xl px-3 py-2.5"
                            />
                            <div className="grid grid-cols-2 gap-2">
                                <input
                                    type="date"
                                    required
                                    value={form.date}
                                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                                    className="border border-gray-200 rounded-xl px-3 py-2.5"
                                />
                                <select
                                    value={form.itemType}
                                    onChange={(e) => setForm({ ...form, itemType: e.target.value })}
                                    className="border border-gray-200 rounded-xl px-3 py-2.5 bg-white font-semibold"
                                >
                                    <option value="Program">Program</option>
                                    <option value="Meeting">Meeting</option>
                                    <option value="Project">Project</option>
                                </select>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                <select
                                    value={form.portfolio}
                                    onChange={(e) => setForm({ ...form, portfolio: e.target.value })}
                                    className="border border-gray-200 rounded-xl px-3 py-2.5 bg-white"
                                >
                                    {PORTFOLIOS.map((p) => (
                                        <option key={p} value={p}>{p}</option>
                                    ))}
                                </select>
                                <input
                                    type="text"
                                    value={form.time}
                                    onChange={(e) => setForm({ ...form, time: e.target.value })}
                                    placeholder="Time (optional)"
                                    className="border border-gray-200 rounded-xl px-3 py-2.5"
                                />
                            </div>
                            <input
                                type="text"
                                value={form.location}
                                onChange={(e) => setForm({ ...form, location: e.target.value })}
                                placeholder="Location (optional)"
                                className="w-full border border-gray-200 rounded-xl px-3 py-2.5"
                            />
                            <textarea
                                rows={2}
                                value={form.notes}
                                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                                placeholder="Notes (optional)"
                                className="w-full border border-gray-200 rounded-xl p-3"
                            />
                            <button
                                type="submit"
                                disabled={saving}
                                className="w-full py-2.5 rounded-xl bg-black text-white font-bold cursor-pointer disabled:opacity-50"
                            >
                                {saving ? "Saving..." : editing ? "Update Item" : "Add to Chart"}
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

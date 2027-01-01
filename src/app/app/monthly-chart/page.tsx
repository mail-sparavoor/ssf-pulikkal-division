"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import AppShell from "@/components/app/AppShell";
import { ArrowLeft, Plus, Loader2, X, Trash2, Check } from "lucide-react";

interface ChartItem {
    id: string;
    date: string;
    title: string;
    itemType: string;
    portfolio: string | null;
    time: string | null;
    location: string | null;
    notes: string | null;
    status: "Planned" | "Completed";
    isFromMeetings?: boolean;
}

export default function AppMonthlyChartPage() {
    const router = useRouter();
    const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
    const [items, setItems] = useState<ChartItem[]>([]);
    const [canEdit, setCanEdit] = useState(false);
    const [loading, setLoading] = useState(true);

    const [showModal, setShowModal] = useState(false);
    const [editing, setEditing] = useState<ChartItem | null>(null);
    const [saving, setSaving] = useState(false);
    const [form, setForm] = useState({
        date: new Date().toISOString().slice(0, 10),
        title: "",
        itemType: "Program",
        time: "",
        location: "",
    });

    const loadChart = useCallback(async () => {
        setLoading(true);
        try {
            const res = await fetch(`/api/app/monthly-chart?month=${encodeURIComponent(month)}`);
            if (res.status === 401 || res.status === 403) {
                router.push("/app");
                return;
            }
            if (res.ok) {
                const d = await res.json();
                setItems(d.items || []);
                setCanEdit(Boolean(d.canEdit));
            }
        } finally {
            setLoading(false);
        }
    }, [month, router]);

    useEffect(() => {
        loadChart();
    }, [loadChart]);

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            const res = await fetch("/api/app/monthly-chart", {
                method: editing ? "PUT" : "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(editing ? { id: editing.id, ...form } : form),
            });
            if (res.ok) {
                setShowModal(false);
                await loadChart();
            }
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (id: string) => {
        if (!confirm("Delete this item?")) return;
        const res = await fetch(`/api/app/monthly-chart?id=${id}`, { method: "DELETE" });
        if (res.ok) await loadChart();
    };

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
        <AppShell>
            <div className="flex items-center justify-between">
                <Link href="/app" className="inline-flex items-center gap-1 text-xs font-semibold text-gray-500">
                    <ArrowLeft size={14} /> Back
                </Link>
                {canEdit && (
                    <button
                        type="button"
                        onClick={() => {
                            setEditing(null);
                            setForm({
                                date: `${month}-01`,
                                title: "",
                                itemType: "Program",
                                time: "",
                                location: "",
                            });
                            setShowModal(true);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-black text-white text-xs font-bold cursor-pointer"
                    >
                        <Plus size={14} /> Add
                    </button>
                )}
            </div>

            <div className="flex items-center justify-between gap-2">
                <h1 className="text-lg font-bold text-gray-900">Monthly Chart</h1>
                <input
                    type="month"
                    value={month}
                    onChange={(e) => setMonth(e.target.value)}
                    className="border border-gray-200 rounded-xl px-2.5 py-1.5 text-xs font-semibold bg-white"
                />
            </div>

            {loading ? (
                <div className="py-12 text-center text-gray-400 text-xs">
                    <Loader2 size={20} className="animate-spin mx-auto mb-2" />
                    Loading...
                </div>
            ) : (
                <>
                    <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden">
                        <div className="grid grid-cols-7 bg-gray-50 border-b border-gray-100 text-center text-[10px] font-bold uppercase text-gray-500 py-2">
                            <div>S</div><div>M</div><div>T</div><div>W</div><div>T</div><div>F</div><div>S</div>
                        </div>
                        <div className="grid grid-cols-7 divide-x divide-y divide-gray-100">
                            {cells.map((day, idx) => {
                                if (!day) return <div key={idx} className="min-h-[54px] bg-gray-50/40" />;
                                const dateStr = `${month}-${String(day).padStart(2, "0")}`;
                                const dayItems = items.filter((i) => i.date === dateStr);
                                return (
                                    <div
                                        key={idx}
                                        onClick={() => {
                                            if (!canEdit) return;
                                            setEditing(null);
                                            setForm({
                                                date: dateStr,
                                                title: "",
                                                itemType: "Program",
                                                time: "",
                                                location: "",
                                            });
                                            setShowModal(true);
                                        }}
                                        className={`min-h-[54px] p-1 flex flex-col gap-0.5 ${canEdit ? "cursor-pointer hover:bg-zinc-50" : ""}`}
                                    >
                                        <span className="text-[10px] font-bold text-gray-700">{day}</span>
                                        {dayItems.map((it) => (
                                            <div
                                                key={it.id}
                                                className={`px-1 py-0.5 rounded text-[8px] font-semibold truncate ${
                                                    it.itemType === "Meeting"
                                                        ? "bg-blue-100 text-blue-800"
                                                        : it.itemType === "Project"
                                                          ? "bg-purple-100 text-purple-800"
                                                          : "bg-zinc-100 text-zinc-800"
                                                }`}
                                            >
                                                {it.title}
                                            </div>
                                        ))}
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    <div className="space-y-2">
                        {items.map((item) => (
                            <div key={item.id} className="bg-white border border-gray-100 rounded-2xl p-3.5 flex items-center justify-between gap-2 text-xs">
                                <div>
                                    <div className="flex items-center gap-1.5">
                                        <span className="font-mono font-bold text-gray-700">{item.date}</span>
                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-zinc-100">
                                            {item.itemType}
                                        </span>
                                    </div>
                                    <p className="font-bold text-gray-900 mt-0.5">{item.title}</p>
                                </div>
                                {canEdit && !item.isFromMeetings && (
                                    <div className="flex items-center gap-1">
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                const next = item.status === "Completed" ? "Planned" : "Completed";
                                                await fetch("/api/app/monthly-chart", {
                                                    method: "PUT",
                                                    headers: { "Content-Type": "application/json" },
                                                    body: JSON.stringify({ id: item.id, status: next }),
                                                });
                                                await loadChart();
                                            }}
                                            className={`p-1.5 rounded-lg border ${
                                                item.status === "Completed"
                                                    ? "bg-emerald-600 text-white border-emerald-600"
                                                    : "bg-gray-50 text-gray-500 border-gray-200"
                                            }`}
                                        >
                                            <Check size={12} />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleDelete(item.id)}
                                            className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg"
                                        >
                                            <Trash2 size={13} />
                                        </button>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                </>
            )}

            {showModal && canEdit && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
                    <div className="bg-white rounded-2xl border border-gray-200 shadow-2xl w-full max-w-sm overflow-hidden">
                        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
                            <h3 className="text-sm font-bold text-gray-900">Schedule Item</h3>
                            <button type="button" onClick={() => setShowModal(false)} className="p-1 text-gray-400">
                                <X size={16} />
                            </button>
                        </div>
                        <form onSubmit={handleSave} className="p-4 space-y-3 text-xs">
                            <input
                                type="text"
                                required
                                value={form.title}
                                onChange={(e) => setForm({ ...form, title: e.target.value })}
                                placeholder="Title *"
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
                                    className="border border-gray-200 rounded-xl px-3 py-2.5 bg-white"
                                >
                                    <option value="Program">Program</option>
                                    <option value="Meeting">Meeting</option>
                                    <option value="Project">Project</option>
                                </select>
                            </div>
                            <button
                                type="submit"
                                disabled={saving}
                                className="w-full py-2.5 rounded-xl bg-black text-white font-bold disabled:opacity-50"
                            >
                                {saving ? "Saving..." : "Save"}
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </AppShell>
    );
}

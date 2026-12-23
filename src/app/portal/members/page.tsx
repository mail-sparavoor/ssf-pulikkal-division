"use client";

import { useState, useEffect, useCallback } from "react";
import {
    Users,
    Search,
    Loader2,
    ChevronLeft,
    ChevronRight,
    FileSpreadsheet,
    X,
} from "lucide-react";

interface MemberRow {
    id: string;
    slNo: string | null;
    name: string | null;
    mobile: string | null;
    dob: string | null;
    age: string | null;
    sector: string | null;
    unit: string | null;
    educationType: string | null;
    course: string | null;
    institution: string | null;
    job: string | null;
    jobLocation: string | null;
    jobPlace: string | null;
}

export default function PortalMembersPage() {
    const [members, setMembers] = useState<MemberRow[]>([]);
    const [total, setTotal] = useState(0);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [loading, setLoading] = useState(true);
    const [viewMember, setViewMember] = useState<MemberRow | null>(null);

    const [search, setSearch] = useState("");
    const [sector, setSector] = useState("");
    const [unit, setUnit] = useState("");
    const [filters, setFilters] = useState<{ sectors: string[]; units: string[] }>({
        sectors: [],
        units: [],
    });

    const fetchMembers = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            params.set("page", String(page));
            params.set("limit", "50");
            if (search.trim()) params.set("search", search.trim());
            if (sector) params.set("sector", sector);
            if (unit) params.set("unit", unit);

            const res = await fetch(`/api/portal/members?${params.toString()}`);
            if (!res.ok) {
                setMembers([]);
                return;
            }
            const data = await res.json();
            setMembers(data.members || []);
            setTotal(data.total || 0);
            setTotalPages(data.totalPages || 1);
            if (data.filters) setFilters(data.filters);
        } catch {
            setMembers([]);
        } finally {
            setLoading(false);
        }
    }, [page, search, sector, unit]);

    useEffect(() => {
        const t = setTimeout(fetchMembers, 200);
        return () => clearTimeout(t);
    }, [fetchMembers]);

    return (
        <div className="space-y-6">
            <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-black flex items-center gap-2.5">
                        <Users size={24} />
                        <span>Members Directory</span>
                    </h1>
                    <p className="text-xs sm:text-sm text-gray-500 mt-1">
                        Total Members: <span className="font-bold text-black">{total.toLocaleString()}</span>
                    </p>
                </div>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-2xs flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[200px]">
                    <Search
                        size={15}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                    />
                    <input
                        type="text"
                        value={search}
                        onChange={(e) => {
                            setSearch(e.target.value);
                            setPage(1);
                        }}
                        placeholder="Search by name, mobile, Sl.No, unit..."
                        className="w-full border border-gray-200 rounded-xl pl-9 pr-3 py-2 text-xs focus:outline-none focus:border-black"
                    />
                </div>

                {filters.sectors.length > 0 && (
                    <select
                        value={sector}
                        onChange={(e) => {
                            setSector(e.target.value);
                            setUnit("");
                            setPage(1);
                        }}
                        className="border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold bg-white focus:outline-none focus:border-black cursor-pointer"
                    >
                        <option value="">All Sectors</option>
                        {filters.sectors.map((s) => (
                            <option key={s} value={s}>
                                {s}
                            </option>
                        ))}
                    </select>
                )}

                <select
                    value={unit}
                    onChange={(e) => {
                        setUnit(e.target.value);
                        setPage(1);
                    }}
                    className="border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold bg-white focus:outline-none focus:border-black cursor-pointer"
                >
                    <option value="">All Units</option>
                    {filters.units.map((u) => (
                        <option key={u} value={u}>
                            {u}
                        </option>
                    ))}
                </select>
            </div>

            <div className="bg-white border border-gray-100 rounded-2xl shadow-2xs overflow-hidden">
                {/* Mobile Card View */}
                <div className="md:hidden divide-y divide-gray-100">
                    {loading ? (
                        <div className="py-12 text-center text-gray-400 text-xs">
                            <Loader2 size={20} className="animate-spin mx-auto mb-2" />
                            Loading members...
                        </div>
                    ) : members.length === 0 ? (
                        <div className="py-12 text-center text-gray-400 text-xs">
                            <FileSpreadsheet size={24} className="mx-auto mb-2 text-gray-300" />
                            No members found.
                        </div>
                    ) : (
                        members.map((m) => (
                            <div
                                key={m.id}
                                onClick={() => setViewMember(m)}
                                className="p-4 space-y-1.5 hover:bg-gray-50 active:bg-gray-100 cursor-pointer"
                            >
                                <p className="text-sm font-bold text-gray-900">{m.name || "-"}</p>
                                <p className="text-xs font-mono text-gray-600">{m.mobile || "-"}</p>
                                <p className="text-[11px] text-gray-500">
                                    {[m.sector, m.unit, m.slNo ? `Sl.No: ${m.slNo}` : null]
                                        .filter(Boolean)
                                        .join(" • ") || "-"}
                                </p>
                            </div>
                        ))
                    )}
                </div>

                {/* Desktop Table View */}
                <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                        <thead>
                            <tr className="bg-gray-50 border-b border-gray-100 text-[11px] font-bold uppercase tracking-wider text-gray-500">
                                <th className="py-3 px-3">Sl.No</th>
                                <th className="py-3 px-3">Name</th>
                                <th className="py-3 px-3">Mobile</th>
                                <th className="py-3 px-3">Sector</th>
                                <th className="py-3 px-3">Unit</th>
                                <th className="py-3 px-3">Education</th>
                                <th className="py-3 px-3">Job</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {loading ? (
                                <tr>
                                    <td colSpan={7} className="py-12 text-center text-gray-400">
                                        <Loader2 size={20} className="animate-spin mx-auto mb-2" />
                                        Loading members...
                                    </td>
                                </tr>
                            ) : members.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="py-12 text-center text-gray-400">
                                        <FileSpreadsheet size={24} className="mx-auto mb-2 text-gray-300" />
                                        No members found.
                                    </td>
                                </tr>
                            ) : (
                                members.map((m) => (
                                    <tr
                                        key={m.id}
                                        onClick={() => setViewMember(m)}
                                        className="hover:bg-gray-50/70 transition-colors cursor-pointer"
                                    >
                                        <td className="py-2.5 px-3 text-gray-500">{m.slNo || "-"}</td>
                                        <td className="py-2.5 px-3 font-semibold text-gray-900 whitespace-nowrap">
                                            {m.name || "-"}
                                        </td>
                                        <td className="py-2.5 px-3 font-mono text-gray-700 whitespace-nowrap">
                                            {m.mobile || "-"}
                                        </td>
                                        <td className="py-2.5 px-3 text-gray-700 whitespace-nowrap">
                                            {m.sector || "-"}
                                        </td>
                                        <td className="py-2.5 px-3 text-gray-700 whitespace-nowrap">
                                            {m.unit || "-"}
                                        </td>
                                        <td className="py-2.5 px-3 text-gray-600 whitespace-nowrap">
                                            {[m.educationType, m.course].filter(Boolean).join(" • ") || "-"}
                                        </td>
                                        <td className="py-2.5 px-3 text-gray-600 whitespace-nowrap">
                                            {m.job || "-"}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                {totalPages > 1 && (
                    <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 text-xs text-gray-500">
                        <span>
                            Page {page} of {totalPages}
                        </span>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                disabled={page <= 1}
                                onClick={() => setPage((p) => Math.max(1, p - 1))}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-40 cursor-pointer"
                            >
                                <ChevronLeft size={14} />
                                <span>Prev</span>
                            </button>
                            <button
                                type="button"
                                disabled={page >= totalPages}
                                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-40 cursor-pointer"
                            >
                                <span>Next</span>
                                <ChevronRight size={14} />
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {viewMember && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
                    <div className="bg-white rounded-2xl border border-gray-200 shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto">
                        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 sticky top-0 bg-white z-10">
                            <div>
                                <h3 className="text-base font-bold text-gray-900">
                                    {viewMember.name || "Member Details"}
                                </h3>
                                <p className="text-[11px] text-gray-500">
                                    {[viewMember.sector, viewMember.unit].filter(Boolean).join(" • ") || "No Sector/Unit"}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setViewMember(null)}
                                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
                            >
                                <X size={16} />
                            </button>
                        </div>
                        <div className="p-5 grid grid-cols-2 gap-3 text-xs">
                            <div><span className="text-gray-400 block text-[10px] uppercase font-bold">Sl.No</span><span className="font-semibold text-gray-800">{viewMember.slNo || "-"}</span></div>
                            <div><span className="text-gray-400 block text-[10px] uppercase font-bold">Mobile</span><a href={viewMember.mobile ? `tel:${viewMember.mobile}` : undefined} className="font-mono font-semibold text-blue-600">{viewMember.mobile || "-"}</a></div>
                            <div><span className="text-gray-400 block text-[10px] uppercase font-bold">DOB</span><span className="font-semibold text-gray-800">{viewMember.dob || "-"}</span></div>
                            <div><span className="text-gray-400 block text-[10px] uppercase font-bold">Age</span><span className="font-semibold text-gray-800">{viewMember.age || "-"}</span></div>
                            <div><span className="text-gray-400 block text-[10px] uppercase font-bold">Education Type</span><span className="font-semibold text-gray-800">{viewMember.educationType || "-"}</span></div>
                            <div><span className="text-gray-400 block text-[10px] uppercase font-bold">Course</span><span className="font-semibold text-gray-800">{viewMember.course || "-"}</span></div>
                            <div className="col-span-2"><span className="text-gray-400 block text-[10px] uppercase font-bold">Institution</span><span className="font-semibold text-gray-800">{viewMember.institution || "-"}</span></div>
                            <div><span className="text-gray-400 block text-[10px] uppercase font-bold">Job</span><span className="font-semibold text-gray-800">{viewMember.job || "-"}</span></div>
                            <div><span className="text-gray-400 block text-[10px] uppercase font-bold">Job Location</span><span className="font-semibold text-gray-800">{viewMember.jobLocation || "-"}</span></div>
                            <div className="col-span-2"><span className="text-gray-400 block text-[10px] uppercase font-bold">Job Place</span><span className="font-semibold text-gray-800">{viewMember.jobPlace || "-"}</span></div>
                        </div>
                        <div className="px-5 py-3 border-t border-gray-100 bg-gray-50 flex justify-end">
                            <button
                                type="button"
                                onClick={() => setViewMember(null)}
                                className="px-4 py-2 rounded-xl bg-black text-white text-xs font-bold cursor-pointer"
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

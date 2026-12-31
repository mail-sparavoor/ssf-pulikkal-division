"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useSession } from "next-auth/react";
import * as XLSX from "xlsx";
import {
    Users,
    Upload,
    Search,
    Trash2,
    Loader2,
    ChevronLeft,
    ChevronRight,
    X,
    FileSpreadsheet,
    ArrowRightLeft,
    Plus,
    Edit2,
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

interface FilterOptions {
    sectors: string[];
    units: string[];
    educationTypes: string[];
    jobs: string[];
}

function normalizeHeader(h: string): string {
    return h.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function mapExcelRow(raw: Record<string, unknown>) {
    const normalized: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(raw)) {
        normalized[normalizeHeader(k)] = v;
    }

    const pick = (...keys: string[]) => {
        for (const k of keys) {
            const val = normalized[k];
            if (val !== undefined && val !== null && String(val).trim() !== "") {
                return String(val).trim();
            }
        }
        return null;
    };

    return {
        slNo: pick("slno", "sl", "sno", "serialno"),
        name: pick("name", "fullname", "membername"),
        mobile: pick("mobilenomber", "mobilenumber", "mobile", "phone", "phoneno"),
        dob: pick("dob", "dateofbirth"),
        age: pick("age"),
        sector: pick("sector"),
        unit: pick("unit"),
        educationType: pick("educationtype", "education"),
        course: pick("course"),
        institution: pick("institution", "school", "college"),
        job: pick("job", "occupation", "profession"),
        jobLocation: pick("joblocation"),
        jobPlace: pick("jobplace", "workplace"),
    };
}

export default function AdminMembersPage() {
    const { data: session } = useSession();
    const isSuperAdmin = ((session?.user as any)?.role || "SUPER_ADMIN") === "SUPER_ADMIN";

    const [members, setMembers] = useState<MemberRow[]>([]);
    const [total, setTotal] = useState(0);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [loading, setLoading] = useState(true);

    const [search, setSearch] = useState("");
    const [sector, setSector] = useState("");
    const [unit, setUnit] = useState("");
    const [educationType, setEducationType] = useState("");
    const [job, setJob] = useState("");
    const [filters, setFilters] = useState<FilterOptions>({
        sectors: [],
        units: [],
        educationTypes: [],
        jobs: [],
    });

    const [importing, setImporting] = useState(false);
    const [importProgress, setImportProgress] = useState<{ done: number; total: number } | null>(null);
    const [clearing, setClearing] = useState(false);

    // Entities for unit transfer
    const [entitiesSectors, setEntitiesSectors] = useState<
        Array<{ id: string; name: string; units: Array<{ id: string; name: string }> }>
    >([]);
    const [transferMember, setTransferMember] = useState<MemberRow | null>(null);
    const [transferSectorId, setTransferSectorId] = useState("");
    const [transferUnitId, setTransferUnitId] = useState("");
    const [transferringMember, setTransferringMember] = useState(false);
    const [viewMember, setViewMember] = useState<MemberRow | null>(null);

    // Add Member modal state
    const [showAddModal, setShowAddModal] = useState(false);
    const [editingMember, setEditingMember] = useState<MemberRow | null>(null);
    const [addingMember, setAddingMember] = useState(false);
    const [addSectorId, setAddSectorId] = useState("");
    const [addForm, setAddForm] = useState({
        slNo: "",
        name: "",
        mobile: "",
        dob: "",
        age: "",
        sector: "",
        unit: "",
        educationType: "",
        course: "",
        institution: "",
        job: "",
        jobLocation: "",
        jobPlace: "",
    });

    useEffect(() => {
        fetch("/api/entities")
            .then((r) => r.json())
            .then((d) => {
                if (d.sectors) setEntitiesSectors(d.sectors);
            })
            .catch(() => {});
    }, []);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const fetchMembers = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams({
                page: String(page),
                limit: "50",
            });
            if (search.trim()) params.set("search", search.trim());
            if (sector) params.set("sector", sector);
            if (unit) params.set("unit", unit);
            if (educationType) params.set("educationType", educationType);
            if (job) params.set("job", job);

            const res = await fetch(`/api/admin/members?${params.toString()}`);
            if (res.ok) {
                const data = await res.json();
                setMembers(data.members || []);
                setTotal(data.total || 0);
                setTotalPages(data.totalPages || 1);
                if (data.filters) {
                    setFilters(data.filters);
                }
            }
        } catch (err) {
            console.error("Failed to fetch members:", err);
        } finally {
            setLoading(false);
        }
    }, [page, search, sector, unit, educationType, job]);

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchMembers();
        }, 250);
        return () => clearTimeout(timer);
    }, [fetchMembers]);

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setImporting(true);
        setImportProgress(null);

        try {
            const buffer = await file.arrayBuffer();
            const workbook = XLSX.read(buffer, { type: "array" });
            const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
            const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, {
                defval: "",
                raw: false,
            });

            const mappedRows = rawRows
                .map(mapExcelRow)
                .filter((r) => Object.values(r).some((v) => v !== null));

            if (mappedRows.length === 0) {
                alert("No valid rows found in the uploaded file.");
                return;
            }

            const BATCH_SIZE = 500;
            setImportProgress({ done: 0, total: mappedRows.length });

            for (let i = 0; i < mappedRows.length; i += BATCH_SIZE) {
                const batch = mappedRows.slice(i, i + BATCH_SIZE);
                const res = await fetch("/api/admin/members/import", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ rows: batch }),
                });

                if (!res.ok) {
                    const err = await res.json().catch(() => ({}));
                    throw new Error(err.error || "Batch import failed");
                }

                setImportProgress({
                    done: Math.min(i + batch.length, mappedRows.length),
                    total: mappedRows.length,
                });
            }

            alert(`Successfully imported ${mappedRows.length} members!`);
            setPage(1);
            fetchMembers();
        } catch (err) {
            console.error("Import error:", err);
            alert(err instanceof Error ? err.message : "Failed to import Excel file.");
        } finally {
            setImporting(false);
            setImportProgress(null);
            if (fileInputRef.current) fileInputRef.current.value = "";
        }
    };

    const handleClearAll = async () => {
        if (!confirm(`Are you sure you want to delete ALL ${total} members? This cannot be undone.`)) {
            return;
        }
        setClearing(true);
        try {
            const res = await fetch("/api/admin/members?all=true", { method: "DELETE" });
            if (res.ok) {
                setPage(1);
                fetchMembers();
            } else {
                alert("Failed to clear members.");
            }
        } catch {
            alert("Error clearing members.");
        } finally {
            setClearing(false);
        }
    };

    const resetFilters = () => {
        setSearch("");
        setSector("");
        setUnit("");
        setEducationType("");
        setJob("");
        setPage(1);
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-100 shadow-2xs">
                <div>
                    <h1 className="text-2xl font-bold text-black flex items-center gap-2.5">
                        <Users size={24} />
                        <span>Members Directory</span>
                    </h1>
                    <p className="text-xs sm:text-sm text-gray-500 mt-1">
                        Total Members: <span className="font-bold text-black">{total.toLocaleString()}</span>
                    </p>
                </div>

                {isSuperAdmin && (
                <div className="flex flex-wrap items-center gap-2.5">
                    <button
                        type="button"
                        onClick={() => {
                            setEditingMember(null);
                            setAddSectorId("");
                            setAddForm({
                                slNo: "",
                                name: "",
                                mobile: "",
                                dob: "",
                                age: "",
                                sector: "",
                                unit: "",
                                educationType: "",
                                course: "",
                                institution: "",
                                job: "",
                                jobLocation: "",
                                jobPlace: "",
                            });
                            setShowAddModal(true);
                        }}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                        <Plus size={15} />
                        <span>Add Member</span>
                    </button>

                    <input
                        ref={fileInputRef}
                        type="file"
                        accept=".xlsx,.xls,.csv"
                        onChange={handleFileUpload}
                        className="hidden"
                    />
                    <button
                        type="button"
                        disabled={importing}
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-black hover:bg-gray-800 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
                    >
                        {importing ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
                        <span>
                            {importing && importProgress
                                ? `Uploading ${importProgress.done} / ${importProgress.total}...`
                                : "Upload Excel / CSV"}
                        </span>
                    </button>

                    {total > 0 && (
                        <button
                            type="button"
                            disabled={clearing || importing}
                            onClick={handleClearAll}
                            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
                        >
                            {clearing ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                            <span>Clear All</span>
                        </button>
                    )}
                </div>
                )}
            </div>

            {/* Filters */}
            <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-2xs space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                    <div className="relative">
                        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => {
                                setSearch(e.target.value);
                                setPage(1);
                            }}
                            placeholder="Search name, mobile, Sl.No..."
                            className="w-full pl-9 pr-3 py-2 text-xs border border-gray-200 rounded-xl focus:outline-none focus:border-black"
                        />
                    </div>

                    <select
                        value={sector}
                        onChange={(e) => {
                            setSector(e.target.value);
                            setUnit("");
                            setPage(1);
                        }}
                        className="px-3 py-2 text-xs border border-gray-200 rounded-xl bg-white focus:outline-none focus:border-black"
                    >
                        <option value="">All Sectors</option>
                        {filters.sectors.map((s) => (
                            <option key={s} value={s}>
                                {s}
                            </option>
                        ))}
                    </select>

                    <select
                        value={unit}
                        onChange={(e) => {
                            setUnit(e.target.value);
                            setPage(1);
                        }}
                        className="px-3 py-2 text-xs border border-gray-200 rounded-xl bg-white focus:outline-none focus:border-black"
                    >
                        <option value="">All Units</option>
                        {filters.units.map((u) => (
                            <option key={u} value={u}>
                                {u}
                            </option>
                        ))}
                    </select>

                    <select
                        value={educationType}
                        onChange={(e) => {
                            setEducationType(e.target.value);
                            setPage(1);
                        }}
                        className="px-3 py-2 text-xs border border-gray-200 rounded-xl bg-white focus:outline-none focus:border-black"
                    >
                        <option value="">All Education Types</option>
                        {filters.educationTypes.map((ed) => (
                            <option key={ed} value={ed}>
                                {ed}
                            </option>
                        ))}
                    </select>

                    <select
                        value={job}
                        onChange={(e) => {
                            setJob(e.target.value);
                            setPage(1);
                        }}
                        className="px-3 py-2 text-xs border border-gray-200 rounded-xl bg-white focus:outline-none focus:border-black"
                    >
                        <option value="">All Jobs</option>
                        {filters.jobs.map((j) => (
                            <option key={j} value={j}>
                                {j}
                            </option>
                        ))}
                    </select>
                </div>

                {(search || sector || unit || educationType || job) && (
                    <div className="flex items-center justify-end">
                        <button
                            type="button"
                            onClick={resetFilters}
                            className="inline-flex items-center gap-1 text-xs font-medium text-gray-500 hover:text-black cursor-pointer"
                        >
                            <X size={13} />
                            <span>Reset Filters</span>
                        </button>
                    </div>
                )}
            </div>

            {/* Table & Mobile Cards */}
            <div className="bg-white rounded-2xl border border-gray-100 shadow-2xs overflow-hidden">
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
                                className="p-4 space-y-2 hover:bg-gray-50 active:bg-gray-100 cursor-pointer"
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <div>
                                        <p className="text-sm font-bold text-gray-900">
                                            {m.name || "-"}
                                        </p>
                                        <p className="text-xs font-mono text-gray-600 mt-0.5">
                                            {m.mobile || "-"}
                                        </p>
                                    </div>
                                    {isSuperAdmin && (
                                        <div className="flex items-center gap-1.5">
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setEditingMember(m);
                                                    const matchedSec = entitiesSectors.find(
                                                        (s) =>
                                                            m.sector &&
                                                            s.name.toLowerCase() === m.sector.trim().toLowerCase()
                                                    );
                                                    setAddSectorId(matchedSec?.id || "");
                                                    setAddForm({
                                                        slNo: m.slNo || "",
                                                        name: m.name || "",
                                                        mobile: m.mobile || "",
                                                        dob: m.dob || "",
                                                        age: m.age || "",
                                                        sector: matchedSec?.name || m.sector || "",
                                                        unit: m.unit || "",
                                                        educationType: m.educationType || "",
                                                        course: m.course || "",
                                                        institution: m.institution || "",
                                                        job: m.job || "",
                                                        jobLocation: m.jobLocation || "",
                                                        jobPlace: m.jobPlace || "",
                                                    });
                                                    setShowAddModal(true);
                                                }}
                                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-gray-200 bg-white text-gray-700 text-[11px] font-semibold"
                                            >
                                                <Edit2 size={12} />
                                                <span>Edit</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setTransferMember(m);
                                                    const matchedSec = entitiesSectors.find(
                                                        (s) =>
                                                            m.sector &&
                                                            s.name.toLowerCase() === m.sector.trim().toLowerCase()
                                                    );
                                                    setTransferSectorId(matchedSec?.id || "");
                                                    setTransferUnitId("");
                                                }}
                                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-gray-200 bg-white text-blue-600 text-[11px] font-semibold"
                                            >
                                                <ArrowRightLeft size={12} />
                                                <span>Transfer</span>
                                            </button>
                                        </div>
                                    )}
                                </div>
                                <div className="flex flex-wrap items-center gap-2 text-[11px] text-gray-500">
                                    <span>{[m.sector, m.unit].filter(Boolean).join(" • ") || "-"}</span>
                                    {m.slNo && <span>• Sl.No: {m.slNo}</span>}
                                </div>
                            </div>
                        ))
                    )}
                </div>

                {/* Desktop Table View */}
                <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                        <thead>
                            <tr className="bg-gray-50 border-b border-gray-100 text-[11px] font-bold uppercase tracking-wider text-gray-500">
                                {isSuperAdmin && <th className="py-3 px-3">Sl.No</th>}
                                <th className="py-3 px-3">Name</th>
                                <th className="py-3 px-3">Mobile</th>
                                {isSuperAdmin && <th className="py-3 px-3">DOB</th>}
                                {isSuperAdmin && <th className="py-3 px-3">Age</th>}
                                <th className="py-3 px-3">Sector</th>
                                <th className="py-3 px-3">Unit</th>
                                {isSuperAdmin && <th className="py-3 px-3">Education Type</th>}
                                {isSuperAdmin && <th className="py-3 px-3">Course</th>}
                                {isSuperAdmin && <th className="py-3 px-3">Institution</th>}
                                {isSuperAdmin && <th className="py-3 px-3">Job</th>}
                                {isSuperAdmin && <th className="py-3 px-3">Job Location</th>}
                                {isSuperAdmin && <th className="py-3 px-3">Job Place</th>}
                                {isSuperAdmin && <th className="py-3 px-3 text-right">Actions</th>}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {loading ? (
                                <tr>
                                    <td colSpan={14} className="py-12 text-center text-gray-400">
                                        <Loader2 size={20} className="animate-spin mx-auto mb-2" />
                                        Loading members...
                                    </td>
                                </tr>
                            ) : members.length === 0 ? (
                                <tr>
                                    <td colSpan={14} className="py-12 text-center text-gray-400">
                                        <FileSpreadsheet size={24} className="mx-auto mb-2 text-gray-300" />
                                        No members found. Upload an Excel/CSV file to get started.
                                    </td>
                                </tr>
                            ) : (
                                members.map((m) => (
                                    <tr
                                        key={m.id}
                                        onClick={() => setViewMember(m)}
                                        className="hover:bg-gray-50/70 transition-colors cursor-pointer"
                                    >
                                        {isSuperAdmin && <td className="py-2.5 px-3 text-gray-500">{m.slNo || "-"}</td>}
                                        <td className="py-2.5 px-3 font-semibold text-gray-900 whitespace-nowrap">
                                            {m.name || "-"}
                                        </td>
                                        <td className="py-2.5 px-3 font-mono text-gray-700 whitespace-nowrap">
                                            {m.mobile || "-"}
                                        </td>
                                        {isSuperAdmin && <td className="py-2.5 px-3 text-gray-600 whitespace-nowrap">{m.dob || "-"}</td>}
                                        {isSuperAdmin && <td className="py-2.5 px-3 text-gray-600">{m.age || "-"}</td>}
                                        <td className="py-2.5 px-3 text-gray-700 whitespace-nowrap">{m.sector || "-"}</td>
                                        <td className="py-2.5 px-3 text-gray-700 whitespace-nowrap">{m.unit || "-"}</td>
                                        {isSuperAdmin && (
                                            <td className="py-2.5 px-3 text-gray-600 whitespace-nowrap">
                                                {m.educationType || "-"}
                                            </td>
                                        )}
                                        {isSuperAdmin && <td className="py-2.5 px-3 text-gray-600 whitespace-nowrap">{m.course || "-"}</td>}
                                        {isSuperAdmin && (
                                            <td className="py-2.5 px-3 text-gray-600 whitespace-nowrap">
                                                {m.institution || "-"}
                                            </td>
                                        )}
                                        {isSuperAdmin && <td className="py-2.5 px-3 text-gray-600 whitespace-nowrap">{m.job || "-"}</td>}
                                        {isSuperAdmin && (
                                            <td className="py-2.5 px-3 text-gray-600 whitespace-nowrap">
                                                {m.jobLocation || "-"}
                                            </td>
                                        )}
                                        {isSuperAdmin && (
                                            <td className="py-2.5 px-3 text-gray-600 whitespace-nowrap">
                                                {m.jobPlace || "-"}
                                            </td>
                                        )}
                                        {isSuperAdmin && (
                                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                            <div className="inline-flex items-center gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        setEditingMember(m);
                                                        const matchedSec = entitiesSectors.find(
                                                            (s) =>
                                                                m.sector &&
                                                                s.name.toLowerCase() === m.sector.trim().toLowerCase()
                                                        );
                                                        setAddSectorId(matchedSec?.id || "");
                                                        setAddForm({
                                                            slNo: m.slNo || "",
                                                            name: m.name || "",
                                                            mobile: m.mobile || "",
                                                            dob: m.dob || "",
                                                            age: m.age || "",
                                                            sector: matchedSec?.name || m.sector || "",
                                                            unit: m.unit || "",
                                                            educationType: m.educationType || "",
                                                            course: m.course || "",
                                                            institution: m.institution || "",
                                                            job: m.job || "",
                                                            jobLocation: m.jobLocation || "",
                                                            jobPlace: m.jobPlace || "",
                                                        });
                                                        setShowAddModal(true);
                                                    }}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 text-[11px] font-semibold transition-colors cursor-pointer"
                                                    title="Edit Member"
                                                >
                                                    <Edit2 size={12} />
                                                    <span>Edit</span>
                                                </button>
                                                <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setTransferMember(m);
                                                    const matchedSec = entitiesSectors.find(
                                                        (s) =>
                                                            m.sector &&
                                                            s.name.toLowerCase() === m.sector.trim().toLowerCase()
                                                    );
                                                    setTransferSectorId(matchedSec?.id || "");
                                                    setTransferUnitId("");
                                                }}
                                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-gray-200 bg-white hover:bg-blue-50 text-blue-600 text-[11px] font-semibold transition-colors cursor-pointer"
                                                title="Transfer Member to Another Unit"
                                            >
                                                <ArrowRightLeft size={12} />
                                                <span>Transfer</span>
                                            </button>
                                            </div>
                                        </td>
                                        )}
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination */}
                {totalPages > 1 && (
                    <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 bg-gray-50/50 text-xs">
                        <span className="text-gray-500">
                            Page <span className="font-bold text-black">{page}</span> of{" "}
                            <span className="font-bold text-black">{totalPages}</span>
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

            {/* Transfer Member Modal */}
            {transferMember && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
                    <div className="bg-white rounded-2xl border border-gray-200 shadow-2xl w-full max-w-md overflow-hidden">
                        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
                            <div className="flex items-center gap-2">
                                <div className="p-2 rounded-xl bg-blue-50 text-blue-600">
                                    <ArrowRightLeft size={16} />
                                </div>
                                <div>
                                    <h3 className="text-sm font-bold text-gray-900">
                                        Transfer Member
                                    </h3>
                                    <p className="text-[11px] text-gray-500">
                                        Move member to another unit
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setTransferMember(null)}
                                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
                            >
                                <X size={16} />
                            </button>
                        </div>

                        <form
                            onSubmit={async (e) => {
                                e.preventDefault();
                                if (!transferMember || !transferUnitId) return;
                                setTransferringMember(true);
                                try {
                                    const res = await fetch(
                                        `/api/admin/members/${transferMember.id}/transfer`,
                                        {
                                            method: "POST",
                                            headers: { "Content-Type": "application/json" },
                                            body: JSON.stringify({ targetUnitId: transferUnitId }),
                                        }
                                    );
                                    const data = await res.json();
                                    if (!res.ok) {
                                        throw new Error(data.error || "Failed to transfer member");
                                    }
                                    setTransferMember(null);
                                    setTransferSectorId("");
                                    setTransferUnitId("");
                                    await fetchMembers();
                                } catch (err: any) {
                                    alert(err.message || "Error transferring member");
                                } finally {
                                    setTransferringMember(false);
                                }
                            }}
                            className="p-5 space-y-4"
                        >
                            <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 text-xs space-y-1">
                                <div className="flex justify-between">
                                    <span className="text-gray-500">Member:</span>
                                    <span className="font-bold text-gray-900">
                                        {transferMember.name || "Unnamed"}
                                    </span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-gray-500">Current Sector:</span>
                                    <span className="font-semibold text-gray-700">
                                        {transferMember.sector || "-"}
                                    </span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-gray-500">Current Unit:</span>
                                    <span className="font-semibold text-gray-700">
                                        {transferMember.unit || "-"}
                                    </span>
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                                    Target Sector *
                                </label>
                                <select
                                    required
                                    value={transferSectorId}
                                    onChange={(e) => {
                                        setTransferSectorId(e.target.value);
                                        setTransferUnitId("");
                                    }}
                                    className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm bg-white focus:outline-none focus:border-black cursor-pointer"
                                >
                                    <option value="">-- Select Sector --</option>
                                    {entitiesSectors.map((s) => (
                                        <option key={s.id} value={s.id}>
                                            {s.name} Sector
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                                    Target Unit *
                                </label>
                                <select
                                    required
                                    disabled={!transferSectorId}
                                    value={transferUnitId}
                                    onChange={(e) => setTransferUnitId(e.target.value)}
                                    className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm bg-white focus:outline-none focus:border-black cursor-pointer disabled:bg-gray-50 disabled:text-gray-400"
                                >
                                    <option value="">-- Select Unit --</option>
                                    {(
                                        entitiesSectors.find((s) => s.id === transferSectorId)?.units ||
                                        []
                                    ).map((u) => (
                                        <option key={u.id} value={u.id}>
                                            {u.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setTransferMember(null)}
                                    disabled={transferringMember}
                                    className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-600 hover:bg-gray-100 cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={transferringMember || !transferUnitId}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-black text-white text-xs font-bold hover:bg-zinc-800 disabled:opacity-50 cursor-pointer"
                                >
                                    {transferringMember ? (
                                        <>
                                            <Loader2 size={13} className="animate-spin" />
                                            Transferring...
                                        </>
                                    ) : (
                                        <>
                                            <ArrowRightLeft size={13} />
                                            Transfer Member
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
            {/* Add Member Modal */}
            {showAddModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
                    <div className="bg-white rounded-2xl border border-gray-200 shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
                        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 sticky top-0 bg-white z-10">
                            <div className="flex items-center gap-2">
                                <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
                                    <Plus size={16} />
                                </div>
                                <div>
                                    <h3 className="text-sm font-bold text-gray-900">
                                        {editingMember ? "Edit Member" : "Add New Member"}
                                    </h3>
                                    <p className="text-[11px] text-gray-500">
                                        {editingMember ? "Update member details" : "Enter member details to add to the directory"}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowAddModal(false)}
                                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
                            >
                                <X size={16} />
                            </button>
                        </div>

                        <form
                            onSubmit={async (e) => {
                                e.preventDefault();
                                if (!addForm.name.trim()) return;
                                setAddingMember(true);
                                try {
                                    const url = editingMember
                                        ? `/api/admin/members/${editingMember.id}`
                                        : "/api/admin/members";
                                    const method = editingMember ? "PUT" : "POST";
                                    const res = await fetch(url, {
                                        method,
                                        headers: { "Content-Type": "application/json" },
                                        body: JSON.stringify(addForm),
                                    });
                                    const data = await res.json();
                                    if (!res.ok) {
                                        throw new Error(data.error || "Failed to save member");
                                    }
                                    setShowAddModal(false);
                                    setEditingMember(null);
                                    setAddSectorId("");
                                    setAddForm({
                                        slNo: "",
                                        name: "",
                                        mobile: "",
                                        dob: "",
                                        age: "",
                                        sector: "",
                                        unit: "",
                                        educationType: "",
                                        course: "",
                                        institution: "",
                                        job: "",
                                        jobLocation: "",
                                        jobPlace: "",
                                    });
                                    await fetchMembers();
                                } catch (err: any) {
                                    alert(err.message || "Error adding member");
                                } finally {
                                    setAddingMember(false);
                                }
                            }}
                            className="p-5 space-y-4 text-xs"
                        >
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">Full Name *</label>
                                    <input
                                        type="text"
                                        required
                                        value={addForm.name}
                                        onChange={(e) => setAddForm({ ...addForm, name: e.target.value })}
                                        placeholder="Enter full name"
                                        className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-black"
                                    />
                                </div>
                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">Mobile Number</label>
                                    <input
                                        type="text"
                                        value={addForm.mobile}
                                        onChange={(e) => setAddForm({ ...addForm, mobile: e.target.value })}
                                        placeholder="10-digit mobile"
                                        className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-black"
                                    />
                                </div>
                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">Sector</label>
                                    <select
                                        value={addSectorId}
                                        onChange={(e) => {
                                            const secId = e.target.value;
                                            setAddSectorId(secId);
                                            const secObj = entitiesSectors.find((s) => s.id === secId);
                                            setAddForm({
                                                ...addForm,
                                                sector: secObj?.name || "",
                                                unit: "",
                                            });
                                        }}
                                        className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:border-black cursor-pointer"
                                    >
                                        <option value="">-- Select Sector --</option>
                                        {entitiesSectors.map((s) => (
                                            <option key={s.id} value={s.id}>
                                                {s.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">Unit</label>
                                    <select
                                        disabled={!addSectorId}
                                        value={addForm.unit}
                                        onChange={(e) => setAddForm({ ...addForm, unit: e.target.value })}
                                        className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:border-black cursor-pointer disabled:bg-gray-50 disabled:text-gray-400"
                                    >
                                        <option value="">-- Select Unit --</option>
                                        {(
                                            entitiesSectors.find((s) => s.id === addSectorId)?.units || []
                                        ).map((u) => (
                                            <option key={u.id} value={u.name}>
                                                {u.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">Sl.No</label>
                                    <input
                                        type="text"
                                        value={addForm.slNo}
                                        onChange={(e) => setAddForm({ ...addForm, slNo: e.target.value })}
                                        placeholder="Optional"
                                        className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-black"
                                    />
                                </div>
                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">DOB</label>
                                    <input
                                        type="text"
                                        value={addForm.dob}
                                        onChange={(e) => setAddForm({ ...addForm, dob: e.target.value })}
                                        placeholder="DD/MM/YYYY"
                                        className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-black"
                                    />
                                </div>
                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">Age</label>
                                    <input
                                        type="text"
                                        value={addForm.age}
                                        onChange={(e) => setAddForm({ ...addForm, age: e.target.value })}
                                        placeholder="Optional"
                                        className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-black"
                                    />
                                </div>
                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">Education Type</label>
                                    <input
                                        type="text"
                                        value={addForm.educationType}
                                        onChange={(e) => setAddForm({ ...addForm, educationType: e.target.value })}
                                        placeholder="Optional"
                                        className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-black"
                                    />
                                </div>
                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">Course</label>
                                    <input
                                        type="text"
                                        value={addForm.course}
                                        onChange={(e) => setAddForm({ ...addForm, course: e.target.value })}
                                        placeholder="Optional"
                                        className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-black"
                                    />
                                </div>
                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">Institution</label>
                                    <input
                                        type="text"
                                        value={addForm.institution}
                                        onChange={(e) => setAddForm({ ...addForm, institution: e.target.value })}
                                        placeholder="Optional"
                                        className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-black"
                                    />
                                </div>
                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">Job</label>
                                    <input
                                        type="text"
                                        value={addForm.job}
                                        onChange={(e) => setAddForm({ ...addForm, job: e.target.value })}
                                        placeholder="Optional"
                                        className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-black"
                                    />
                                </div>
                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">Job Location</label>
                                    <input
                                        type="text"
                                        value={addForm.jobLocation}
                                        onChange={(e) => setAddForm({ ...addForm, jobLocation: e.target.value })}
                                        placeholder="Optional"
                                        className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-black"
                                    />
                                </div>
                                <div className="sm:col-span-2">
                                    <label className="block font-bold text-gray-700 mb-1">Job Place</label>
                                    <input
                                        type="text"
                                        value={addForm.jobPlace}
                                        onChange={(e) => setAddForm({ ...addForm, jobPlace: e.target.value })}
                                        placeholder="Optional"
                                        className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-black"
                                    />
                                </div>
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setShowAddModal(false)}
                                    disabled={addingMember}
                                    className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-600 hover:bg-gray-100 cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={addingMember || !addForm.name.trim()}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-black text-white text-xs font-bold hover:bg-zinc-800 disabled:opacity-50 cursor-pointer"
                                >
                                    {addingMember ? (
                                        <>
                                            <Loader2 size={13} className="animate-spin" />
                                            Adding...
                                        </>
                                    ) : (
                                        <>
                                            <Plus size={13} />
                                            Add Member
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
            {/* View Member Details Popup */}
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
                            <div><span className="text-gray-400 block text-[10px] uppercase font-bold">Name</span><span className="font-semibold text-gray-800">{viewMember.name || "-"}</span></div>
                            <div><span className="text-gray-400 block text-[10px] uppercase font-bold">Mobile</span><a href={viewMember.mobile ? `tel:${viewMember.mobile}` : undefined} className="font-mono font-semibold text-blue-600">{viewMember.mobile || "-"}</a></div>
                            <div><span className="text-gray-400 block text-[10px] uppercase font-bold">Sector</span><span className="font-semibold text-gray-800">{viewMember.sector || "-"}</span></div>
                            <div><span className="text-gray-400 block text-[10px] uppercase font-bold">Unit</span><span className="font-semibold text-gray-800">{viewMember.unit || "-"}</span></div>
                            {isSuperAdmin && (
                                <>
                                    <div><span className="text-gray-400 block text-[10px] uppercase font-bold">Sl.No</span><span className="font-semibold text-gray-800">{viewMember.slNo || "-"}</span></div>
                                    <div><span className="text-gray-400 block text-[10px] uppercase font-bold">DOB</span><span className="font-semibold text-gray-800">{viewMember.dob || "-"}</span></div>
                                    <div><span className="text-gray-400 block text-[10px] uppercase font-bold">Age</span><span className="font-semibold text-gray-800">{viewMember.age || "-"}</span></div>
                                    <div><span className="text-gray-400 block text-[10px] uppercase font-bold">Education Type</span><span className="font-semibold text-gray-800">{viewMember.educationType || "-"}</span></div>
                                    <div><span className="text-gray-400 block text-[10px] uppercase font-bold">Course</span><span className="font-semibold text-gray-800">{viewMember.course || "-"}</span></div>
                                    <div className="col-span-2"><span className="text-gray-400 block text-[10px] uppercase font-bold">Institution</span><span className="font-semibold text-gray-800">{viewMember.institution || "-"}</span></div>
                                    <div><span className="text-gray-400 block text-[10px] uppercase font-bold">Job</span><span className="font-semibold text-gray-800">{viewMember.job || "-"}</span></div>
                                    <div><span className="text-gray-400 block text-[10px] uppercase font-bold">Job Location</span><span className="font-semibold text-gray-800">{viewMember.jobLocation || "-"}</span></div>
                                    <div className="col-span-2"><span className="text-gray-400 block text-[10px] uppercase font-bold">Job Place</span><span className="font-semibold text-gray-800">{viewMember.jobPlace || "-"}</span></div>
                                </>
                            )}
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

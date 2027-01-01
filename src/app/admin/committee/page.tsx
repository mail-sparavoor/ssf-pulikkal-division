"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useSession } from "next-auth/react";
import * as XLSX from "xlsx";
import {
    Users,
    Plus,
    Upload,
    Search,
    Edit2,
    Trash2,
    Loader2,
    X,
    Phone,
    MapPin,
    ShieldCheck,
    Copy,
    Check,
    Share2,
} from "lucide-react";

interface CommitteeMember {
    id: string;
    committeeType: "DIVISION" | "SECTOR" | "UNIT" | "SO";
    name: string;
    mobile: string;
    sector: string;
    unit: string | null;
    designation: string;
    createdAt: string;
}

interface EntitySector {
    id: string;
    name: string;
    units: Array<{ id: string; name: string }>;
}

const PRESET_DESIGNATIONS = [
    "President",
    "General Secretary",
    "Executive Secretary",
    "QD",
    "GD",
    "Smile",
    "Wefi",
    "Smart",
    "HSS",
    "Campus",
    "Da'wa",
    "PR",
    "PR (PR and Kalalayam)",
    "Health & Fitness",
    "Kalalayam",
    "Secretariat Member",
    "Executive Member",
];

export default function AdminCommitteePage() {
    const { data: session } = useSession();
    const isSuperAdmin = ((session?.user as any)?.role || "SUPER_ADMIN") === "SUPER_ADMIN";

    const [activeTab, setActiveTab] = useState<"DIVISION" | "SECTOR" | "UNIT" | "SO">("DIVISION");
    const [divisionMembers, setDivisionMembers] = useState<CommitteeMember[]>([]);
    const [members, setMembers] = useState<CommitteeMember[]>([]);
    const [loading, setLoading] = useState(true);
    const [sectorFilter, setSectorFilter] = useState("ALL");
    const [unitFilter, setUnitFilter] = useState("ALL");
    const [designationFilter, setDesignationFilter] = useState("ALL");
    const [availableDesignations, setAvailableDesignations] = useState<string[]>([]);
    const [search, setSearch] = useState("");
    const [copiedList, setCopiedList] = useState(false);
    const [copyFields, setCopyFields] = useState({
        name: true,
        mobile: true,
        sector: false,
        designation: true,
    });
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [bulkDeleting, setBulkDeleting] = useState(false);

    const [entitiesSectors, setEntitiesSectors] = useState<EntitySector[]>([]);

    // Add / Edit modal
    const [showModal, setShowModal] = useState(false);
    const [editing, setEditing] = useState<CommitteeMember | null>(null);
    const [saving, setSaving] = useState(false);
    const [formError, setFormError] = useState("");
    const [isCustomDesignation, setIsCustomDesignation] = useState(false);

    const [form, setForm] = useState({
        name: "",
        mobile: "",
        sector: "",
        unit: "",
        designation: "Secretariat Member",
    });

    // Member directory search
    const [memberSearch, setMemberSearch] = useState("");
    const [memberResults, setMemberResults] = useState<
        Array<{
            id: string;
            name: string | null;
            mobile: string | null;
            sector: string | null;
            unit: string | null;
            slNo: string | null;
        }>
    >([]);
    const [searchingMembers, setSearchingMembers] = useState(false);

    // Excel import
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const [importing, setImporting] = useState(false);

    useEffect(() => {
        fetch("/api/entities")
            .then((r) => r.json())
            .then((d) => {
                if (d.sectors) setEntitiesSectors(d.sectors);
            })
            .catch(() => {});
        fetch("/api/admin/committee?committeeType=DIVISION")
            .then((r) => r.json())
            .then((d) => {
                if (Array.isArray(d.members)) setDivisionMembers(d.members);
            })
            .catch(() => {});
    }, []);

    const fetchCommittee = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            params.set("committeeType", activeTab);
            if (sectorFilter !== "ALL") params.set("sector", sectorFilter);
            if (activeTab === "UNIT" && unitFilter !== "ALL") params.set("unit", unitFilter);
            if (designationFilter !== "ALL") params.set("designation", designationFilter);
            if (search.trim()) params.set("search", search.trim());

            const res = await fetch(`/api/admin/committee?${params.toString()}`);
            const data = await res.json();
            setMembers(data.members || []);
            if (Array.isArray(data.availableDesignations)) {
                setAvailableDesignations(data.availableDesignations);
            }
            setSelectedIds([]);
        } catch {
            // ignore
        } finally {
            setLoading(false);
        }
    }, [activeTab, sectorFilter, unitFilter, designationFilter, search]);

    useEffect(() => {
        fetchCommittee();
    }, [fetchCommittee]);

    useEffect(() => {
        if (!showModal || memberSearch.trim().length < 2) {
            setMemberResults([]);
            return;
        }
        const t = setTimeout(async () => {
            setSearchingMembers(true);
            try {
                const res = await fetch(
                    `/api/admin/members?search=${encodeURIComponent(memberSearch.trim())}&limit=10`
                );
                const data = await res.json();
                setMemberResults(data.members || []);
            } catch {
                setMemberResults([]);
            } finally {
                setSearchingMembers(false);
            }
        }, 250);
        return () => clearTimeout(t);
    }, [memberSearch, showModal]);

    const openAdd = () => {
        setEditing(null);
        setFormError("");
        setIsCustomDesignation(false);
        setMemberSearch("");
        setMemberResults([]);
        setForm({
            name: "",
            mobile: "",
            sector: sectorFilter !== "ALL" ? sectorFilter : "",
            unit: activeTab === "UNIT" && unitFilter !== "ALL" ? unitFilter : "",
            designation: activeTab === "SO" ? "SO" : "Secretariat Member",
        });
        setShowModal(true);
    };

    const openEdit = (m: CommitteeMember) => {
        setEditing(m);
        setFormError("");
        const isPreset = PRESET_DESIGNATIONS.includes(m.designation);
        setIsCustomDesignation(!isPreset);
        setMemberSearch("");
        setMemberResults([]);
        setForm({
            name: m.name,
            mobile: m.mobile,
            sector: m.sector,
            unit: m.unit || "",
            designation: m.designation,
        });
        setShowModal(true);
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setFormError("");
        setSaving(true);
        try {
            const url = editing
                ? `/api/admin/committee/${editing.id}`
                : "/api/admin/committee";
            const method = editing ? "PUT" : "POST";

            const res = await fetch(url, {
                method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    committeeType: activeTab,
                    name: form.name,
                    mobile: form.mobile,
                    sector: form.sector,
                    unit: activeTab === "UNIT" ? form.unit : null,
                    designation: form.designation,
                }),
            });
            const data = await res.json();
            if (!res.ok) {
                setFormError(data.error || "Failed to save");
                return;
            }
            setShowModal(false);
            await fetchCommittee();
        } catch {
            setFormError("Network error. Please try again.");
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (m: CommitteeMember) => {
        if (!confirm(`Remove ${m.name} (${m.designation}) from committee?`)) return;
        try {
            const res = await fetch(`/api/admin/committee/${m.id}`, {
                method: "DELETE",
            });
            if (res.ok) {
                await fetchCommittee();
            }
        } catch {
            alert("Failed to delete");
        }
    };

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setImporting(true);
        try {
            const buf = await file.arrayBuffer();
            const wb = XLSX.read(buf, { type: "array" });
            const ws = wb.Sheets[wb.SheetNames[0]];
            const jsonRows = XLSX.utils.sheet_to_json<Record<string, any>>(ws, { defval: "" });

            const mapped = jsonRows.map((row) => {
                const pick = (keys: string[]) => {
                    for (const k of Object.keys(row)) {
                        if (keys.includes(k.trim().toLowerCase())) {
                            return String(row[k] ?? "").trim();
                        }
                    }
                    return "";
                };
                return {
                    name: pick(["name", "full name", "member name"]),
                    mobile: pick(["mobile", "mobile number", "phone", "contact"]),
                    sector: pick(["sector"]),
                    unit: pick(["unit"]),
                    designation: pick(["designation", "role", "post", "position"]),
                    committeeType: activeTab,
                };
            });

            const res = await fetch("/api/admin/committee/import", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ rows: mapped, committeeType: activeTab }),
            });
            const data = await res.json();
            if (!res.ok) {
                alert(data.error || "Import failed");
            } else {
                const msg = `Imported ${data.created} members.${
                    data.skipped ? ` Skipped ${data.skipped}.` : ""
                }${data.errors?.length ? `\n\nNotes:\n${data.errors.join("\n")}` : ""}`;
                alert(msg);
                await fetchCommittee();
            }
        } catch {
            alert("Failed to parse Excel/CSV file");
        } finally {
            setImporting(false);
            if (fileInputRef.current) fileInputRef.current.value = "";
        }
    };

    const unitsForFilterSector =
        entitiesSectors.find(
            (s) => s.name.toLowerCase() === sectorFilter.trim().toLowerCase()
        )?.units || [];

    const unitsForFormSector =
        entitiesSectors.find(
            (s) => s.name.toLowerCase() === form.sector.trim().toLowerCase()
        )?.units || [];

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-100 shadow-2xs">
                <div>
                    <h1 className="text-2xl font-bold text-black flex items-center gap-2.5">
                        <ShieldCheck size={24} />
                        <span>Sector &amp; Unit Committee</span>
                    </h1>
                    <p className="text-xs sm:text-sm text-gray-500 mt-1">
                        Manage Sector &amp; Unit Committee members (max 3 Secretariat Members per Sector/Unit)
                    </p>
                </div>

                {isSuperAdmin && (
                    <div className="flex flex-wrap items-center gap-2.5">
                        <button
                            type="button"
                            onClick={openAdd}
                            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors cursor-pointer"
                        >
                            <Plus size={15} />
                            <span>Add Committee Member</span>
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
                            <span>{importing ? "Uploading..." : "Upload Excel / CSV"}</span>
                        </button>
                    </div>
                )}
            </div>

            {/* Tabs */}
            <div className="flex flex-wrap items-center gap-2">
                <button
                    type="button"
                    onClick={() => {
                        setActiveTab("DIVISION");
                        setSectorFilter("ALL");
                        setUnitFilter("ALL");
                    }}
                    className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                        activeTab === "DIVISION"
                            ? "bg-black text-white"
                            : "bg-white text-gray-600 border border-gray-200 hover:border-black"
                    }`}
                >
                    Division Committee
                </button>
                <button
                    type="button"
                    onClick={() => {
                        setActiveTab("SECTOR");
                        setUnitFilter("ALL");
                    }}
                    className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                        activeTab === "SECTOR"
                            ? "bg-black text-white"
                            : "bg-white text-gray-600 border border-gray-200 hover:border-black"
                    }`}
                >
                    Sector Committee
                </button>
                <button
                    type="button"
                    onClick={() => setActiveTab("UNIT")}
                    className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                        activeTab === "UNIT"
                            ? "bg-black text-white"
                            : "bg-white text-gray-600 border border-gray-200 hover:border-black"
                    }`}
                >
                    Unit Committee
                </button>
                <button
                    type="button"
                    onClick={() => {
                        setActiveTab("SO");
                        setUnitFilter("ALL");
                    }}
                    className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                        activeTab === "SO"
                            ? "bg-black text-white"
                            : "bg-white text-gray-600 border border-gray-200 hover:border-black"
                    }`}
                >
                    SO (Sector Observers)
                </button>
            </div>

            {/* Filters */}
            <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-2xs flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[200px]">
                    <Search
                        size={15}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                    />
                    <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search name, mobile, designation..."
                        className="w-full border border-gray-200 rounded-xl pl-9 pr-3 py-2 text-xs focus:outline-none focus:border-black"
                    />
                </div>

                {activeTab !== "DIVISION" && (
                    <select
                        value={sectorFilter}
                        onChange={(e) => {
                            setSectorFilter(e.target.value);
                            setUnitFilter("ALL");
                        }}
                        className="border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold bg-white focus:outline-none focus:border-black cursor-pointer"
                    >
                        <option value="ALL">All Sectors</option>
                        {entitiesSectors.map((s) => (
                            <option key={s.id} value={s.name}>
                                {s.name}
                            </option>
                        ))}
                    </select>
                )}

                {activeTab === "UNIT" && (
                    <select
                        value={unitFilter}
                        onChange={(e) => setUnitFilter(e.target.value)}
                        disabled={sectorFilter === "ALL"}
                        className="border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold bg-white focus:outline-none focus:border-black cursor-pointer disabled:bg-gray-50 disabled:text-gray-400"
                    >
                        <option value="ALL">All Units</option>
                        {unitsForFilterSector.map((u) => (
                            <option key={u.id} value={u.name}>
                                {u.name}
                            </option>
                        ))}
                    </select>
                )}

                <select
                    value={designationFilter}
                    onChange={(e) => setDesignationFilter(e.target.value)}
                    className="border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold bg-white focus:outline-none focus:border-black cursor-pointer"
                >
                    <option value="ALL">All Designations</option>
                    <option value="__SECRETARIAT__">Secretariat (All Secretariat)</option>
                    <option value="__EXECUTIVE__">Executive (All Executive)</option>
                    {Array.from(new Set([...PRESET_DESIGNATIONS, ...availableDesignations])).map((d) => (
                        <option key={d} value={d}>
                            {d}
                        </option>
                    ))}
                </select>

                <button
                    type="button"
                    disabled={members.length === 0}
                    onClick={async () => {
                        const parts = [
                            activeTab === "DIVISION"
                                ? "Division Committee"
                                : activeTab === "UNIT"
                                  ? "Unit Committee"
                                  : "Sector Committee",
                            activeTab !== "DIVISION" && sectorFilter !== "ALL" ? sectorFilter : null,
                            activeTab === "UNIT" && unitFilter !== "ALL" ? unitFilter : null,
                            designationFilter !== "ALL"
                                ? designationFilter === "__SECRETARIAT__"
                                    ? "Secretariat"
                                    : designationFilter === "__EXECUTIVE__"
                                      ? "Executive"
                                      : designationFilter
                                : null,
                        ].filter(Boolean);
                        const header = `*${parts.join(" • ")} (${members.length})*`;
                        const lines = members.map((m, idx) => {
                            const mainParts: string[] = [];
                            if (copyFields.name) mainParts.push(m.name);
                            if (copyFields.designation) mainParts.push(`(${m.designation})`);
                            if (copyFields.sector) mainParts.push(m.sector);
                            if (copyFields.mobile) mainParts.push(m.mobile);
                            return `${idx + 1}. ${mainParts.join(" - ").replace(" - (", " (")}`;
                        });
                        const text = `${header}\n\n${lines.join("\n")}`;
                        try {
                            await navigator.clipboard.writeText(text);
                            setCopiedList(true);
                            setTimeout(() => setCopiedList(false), 2500);
                        } catch {
                            alert("Failed to copy to clipboard");
                        }
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-xs font-semibold text-gray-700 disabled:opacity-40 cursor-pointer transition-colors"
                    title="Copy Name & Mobile list"
                >
                    {copiedList ? (
                        <>
                            <Check size={13} className="text-emerald-600" />
                            <span className="text-emerald-700">Copied!</span>
                        </>
                    ) : (
                        <>
                            <Copy size={13} />
                            <span>Copy List</span>
                        </>
                    )}
                </button>

                <button
                    type="button"
                    disabled={members.length === 0}
                    onClick={() => {
                        const parts = [
                            activeTab === "DIVISION"
                                ? "Division Committee"
                                : activeTab === "UNIT"
                                  ? "Unit Committee"
                                  : "Sector Committee",
                            activeTab !== "DIVISION" && sectorFilter !== "ALL" ? sectorFilter : null,
                            activeTab === "UNIT" && unitFilter !== "ALL" ? unitFilter : null,
                            designationFilter !== "ALL"
                                ? designationFilter === "__SECRETARIAT__"
                                    ? "Secretariat"
                                    : designationFilter === "__EXECUTIVE__"
                                      ? "Executive"
                                      : designationFilter
                                : null,
                        ].filter(Boolean);
                        const header = `*${parts.join(" • ")} (${members.length})*`;
                        const lines = members.map((m, idx) => {
                            const mainParts: string[] = [];
                            if (copyFields.name) mainParts.push(m.name);
                            if (copyFields.designation) mainParts.push(`(${m.designation})`);
                            if (copyFields.sector) mainParts.push(m.sector);
                            if (copyFields.mobile) mainParts.push(m.mobile);
                            return `${idx + 1}. ${mainParts.join(" - ").replace(" - (", " (")}`;
                        });
                        const text = `${header}\n\n${lines.join("\n")}`;
                        window.open(
                            `https://wa.me/?text=${encodeURIComponent(text)}`,
                            "_blank",
                            "noopener,noreferrer"
                        );
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-40 cursor-pointer transition-colors"
                    title="Send list on WhatsApp"
                >
                    <Share2 size={13} />
                    <span>WhatsApp</span>
                </button>

                <div className="flex flex-wrap items-center gap-2.5 px-3 py-1.5 rounded-xl bg-gray-50 border border-gray-200 text-[11px] font-semibold text-gray-700">
                    <span className="text-gray-400 uppercase tracking-wider text-[10px]">Copy Fields:</span>
                    {(["name", "mobile", "sector", "designation"] as const).map((field) => (
                        <label key={field} className="inline-flex items-center gap-1 cursor-pointer capitalize">
                            <input
                                type="checkbox"
                                checked={copyFields[field]}
                                onChange={(e) =>
                                    setCopyFields((prev) => ({ ...prev, [field]: e.target.checked }))
                                }
                                className="rounded border-gray-300 cursor-pointer"
                            />
                            <span>{field === "mobile" ? "Mobile" : field}</span>
                        </label>
                    ))}
                </div>

                {isSuperAdmin && selectedIds.length > 0 && (
                    <button
                        type="button"
                        disabled={bulkDeleting}
                        onClick={async () => {
                            if (!confirm(`Delete ${selectedIds.length} selected committee member(s)?`)) {
                                return;
                            }
                            setBulkDeleting(true);
                            try {
                                const res = await fetch("/api/admin/committee", {
                                    method: "DELETE",
                                    headers: { "Content-Type": "application/json" },
                                    body: JSON.stringify({ ids: selectedIds }),
                                });
                                if (res.ok) {
                                    setSelectedIds([]);
                                    await fetchCommittee();
                                } else {
                                    const d = await res.json();
                                    alert(d.error || "Failed to delete selected");
                                }
                            } catch {
                                alert("Failed to delete selected");
                            } finally {
                                setBulkDeleting(false);
                            }
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer transition-colors"
                    >
                        {bulkDeleting ? (
                            <Loader2 size={13} className="animate-spin" />
                        ) : (
                            <Trash2 size={13} />
                        )}
                        <span>Delete Selected ({selectedIds.length})</span>
                    </button>
                )}
            </div>

            {/* Table & Mobile Cards */}
            <div className="bg-white border border-gray-100 rounded-2xl shadow-2xs overflow-hidden">
                {/* Mobile Card View */}
                <div className="md:hidden divide-y divide-gray-100">
                    {loading ? (
                        <div className="py-12 text-center text-gray-400 text-xs">
                            <Loader2 size={20} className="animate-spin mx-auto mb-2" />
                            Loading committee...
                        </div>
                    ) : members.length === 0 ? (
                        <div className="py-12 text-center text-gray-400 text-xs">
                            <Users size={24} className="mx-auto mb-2 text-gray-300" />
                            No committee members found.
                        </div>
                    ) : (
                        members.map((m, idx) => (
                            <div key={m.id} className="p-4 space-y-2">
                                <div className="flex items-start justify-between gap-2">
                                    <div className="flex items-start gap-2.5">
                                        {isSuperAdmin && (
                                            <input
                                                type="checkbox"
                                                checked={selectedIds.includes(m.id)}
                                                onChange={(e) => {
                                                    if (e.target.checked) {
                                                        setSelectedIds((prev) => [...prev, m.id]);
                                                    } else {
                                                        setSelectedIds((prev) =>
                                                            prev.filter((id) => id !== m.id)
                                                        );
                                                    }
                                                }}
                                                className="mt-1 rounded border-gray-300 cursor-pointer"
                                            />
                                        )}
                                        <div>
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <span className="text-xs text-gray-400 font-mono">
                                                    {idx + 1}.
                                                </span>
                                                <span className="text-sm font-bold text-gray-900">
                                                    {m.name}
                                                </span>
                                            </div>
                                            <span
                                                className={`inline-flex mt-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                                    m.designation.toLowerCase() === "secretariat member"
                                                        ? "bg-amber-100 text-amber-800"
                                                        : "bg-gray-100 text-gray-800"
                                                }`}
                                            >
                                                {m.designation}
                                            </span>
                                        </div>
                                    </div>

                                    {isSuperAdmin && (
                                        <div className="inline-flex items-center gap-1 shrink-0">
                                            <button
                                                type="button"
                                                onClick={() => openEdit(m)}
                                                className="p-1.5 rounded-lg border border-gray-200 bg-white text-gray-600 cursor-pointer"
                                                title="Edit"
                                            >
                                                <Edit2 size={13} />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleDelete(m)}
                                                className="p-1.5 rounded-lg border border-gray-200 bg-white text-red-600 cursor-pointer"
                                                title="Delete"
                                            >
                                                <Trash2 size={13} />
                                            </button>
                                        </div>
                                    )}
                                </div>

                                <div className="flex flex-wrap items-center gap-3 text-xs text-gray-600 pl-0.5">
                                    <a
                                        href={`tel:${m.mobile}`}
                                        className="inline-flex items-center gap-1 font-mono text-blue-600"
                                    >
                                        <Phone size={11} />
                                        {m.mobile}
                                    </a>
                                    <span className="inline-flex items-center gap-1 text-gray-500">
                                        <MapPin size={11} />
                                        {activeTab === "UNIT" && m.unit
                                            ? `${m.unit} (${m.sector})`
                                            : m.sector}
                                    </span>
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
                                <th className="py-3 px-4 w-10">
                                    <input
                                        type="checkbox"
                                        checked={
                                            members.length > 0 &&
                                            selectedIds.length === members.length
                                        }
                                        onChange={(e) => {
                                            if (e.target.checked) {
                                                setSelectedIds(members.map((m) => m.id));
                                            } else {
                                                setSelectedIds([]);
                                            }
                                        }}
                                        className="rounded border-gray-300 cursor-pointer"
                                    />
                                </th>
                                <th className="py-3 px-4">#</th>
                                <th className="py-3 px-4">Name</th>
                                <th className="py-3 px-4">Mobile Number</th>
                                <th className="py-3 px-4">Sector</th>
                                {activeTab === "UNIT" && <th className="py-3 px-4">Unit</th>}
                                <th className="py-3 px-4">Designation</th>
                                {isSuperAdmin && <th className="py-3 px-4 text-right">Actions</th>}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {loading ? (
                                <tr>
                                    <td
                                        colSpan={activeTab === "UNIT" ? 8 : 7}
                                        className="py-12 text-center text-gray-400"
                                    >
                                        <Loader2 size={20} className="animate-spin mx-auto mb-2" />
                                        Loading committee...
                                    </td>
                                </tr>
                            ) : members.length === 0 ? (
                                <tr>
                                    <td
                                        colSpan={activeTab === "UNIT" ? 8 : 7}
                                        className="py-12 text-center text-gray-400"
                                    >
                                        <Users size={24} className="mx-auto mb-2 text-gray-300" />
                                        No committee members found.
                                    </td>
                                </tr>
                            ) : (
                                members.map((m, idx) => (
                                    <tr key={m.id} className="hover:bg-gray-50/70 transition-colors">
                                        <td className="py-3 px-4">
                                            <input
                                                type="checkbox"
                                                checked={selectedIds.includes(m.id)}
                                                onChange={(e) => {
                                                    if (e.target.checked) {
                                                        setSelectedIds((prev) => [...prev, m.id]);
                                                    } else {
                                                        setSelectedIds((prev) =>
                                                            prev.filter((id) => id !== m.id)
                                                        );
                                                    }
                                                }}
                                                className="rounded border-gray-300 cursor-pointer"
                                            />
                                        </td>
                                        <td className="py-3 px-4 text-gray-400 font-mono">
                                            {idx + 1}
                                        </td>
                                        <td className="py-3 px-4 font-semibold text-gray-900">
                                            {m.name}
                                        </td>
                                        <td className="py-3 px-4 font-mono text-gray-700">
                                            <span className="inline-flex items-center gap-1">
                                                <Phone size={11} className="text-gray-400" />
                                                {m.mobile}
                                            </span>
                                        </td>
                                        <td className="py-3 px-4 text-gray-700">
                                            <span className="inline-flex items-center gap-1">
                                                <MapPin size={11} className="text-gray-400" />
                                                {m.sector}
                                            </span>
                                        </td>
                                        {activeTab === "UNIT" && (
                                            <td className="py-3 px-4 text-gray-700">{m.unit || "-"}</td>
                                        )}
                                        <td className="py-3 px-4">
                                            <span
                                                className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                                                    m.designation.toLowerCase() === "secretariat member"
                                                        ? "bg-amber-100 text-amber-800"
                                                        : "bg-gray-100 text-gray-800"
                                                }`}
                                            >
                                                {m.designation}
                                            </span>
                                        </td>
                                        {isSuperAdmin && (
                                            <td className="py-3 px-4 text-right whitespace-nowrap">
                                                <div className="inline-flex items-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => openEdit(m)}
                                                        className="p-1.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 text-gray-600 cursor-pointer"
                                                        title="Edit"
                                                    >
                                                        <Edit2 size={13} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDelete(m)}
                                                        className="p-1.5 rounded-lg border border-gray-200 bg-white hover:bg-red-50 text-red-600 cursor-pointer"
                                                        title="Delete"
                                                    >
                                                        <Trash2 size={13} />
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
            </div>

            {/* Add / Edit Modal */}
            {showModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
                    <div className="bg-white rounded-2xl border border-gray-200 shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
                        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
                            <h3 className="text-sm font-bold text-gray-900">
                                {editing
                                    ? "Edit Committee Member"
                                    : `Add ${
                                          activeTab === "DIVISION"
                                              ? "Division"
                                              : activeTab === "UNIT"
                                                ? "Unit"
                                                : "Sector"
                                      } Committee Member`}
                            </h3>
                            <button
                                type="button"
                                onClick={() => setShowModal(false)}
                                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
                            >
                                <X size={16} />
                            </button>
                        </div>

                        <form onSubmit={handleSave} className="p-5 space-y-4 text-xs">
                            {formError && (
                                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 font-medium">
                                    {formError}
                                </div>
                            )}

                            {/* Search from Members Directory or Division Executive (for SO) */}
                            {!editing && activeTab === "SO" && divisionMembers.length > 0 && (
                                <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 space-y-1.5">
                                    <label className="block font-bold text-blue-800 uppercase tracking-wider text-[10px]">
                                        Select Division Executive Member (SO)
                                    </label>
                                    <select
                                        defaultValue=""
                                        onChange={(e) => {
                                            const sel = divisionMembers.find((dm) => dm.id === e.target.value);
                                            if (sel) {
                                                setForm((prev) => ({
                                                    ...prev,
                                                    name: sel.name,
                                                    mobile: sel.mobile,
                                                    designation: "SO",
                                                }));
                                            }
                                        }}
                                        className="w-full border border-blue-200 bg-white rounded-lg px-3 py-2 text-xs font-semibold cursor-pointer"
                                    >
                                        <option value="">-- Select Division Executive --</option>
                                        {divisionMembers.map((dm) => (
                                            <option key={dm.id} value={dm.id}>
                                                {dm.name} ({dm.designation})
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            {/* Search from Members Directory */}
                            {!editing && (
                                <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 space-y-2">
                                    <label className="block font-bold text-gray-600 uppercase tracking-wider">
                                        Select from Members Directory
                                    </label>
                                    <input
                                        type="text"
                                        placeholder="Search member by name, mobile, or Sl.No..."
                                        value={memberSearch}
                                        onChange={(e) => setMemberSearch(e.target.value)}
                                        className="w-full border border-gray-200 bg-white rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-black"
                                    />
                                    {searchingMembers && (
                                        <p className="text-[11px] text-gray-400">Searching...</p>
                                    )}
                                    {memberResults.length > 0 && (
                                        <div className="max-h-36 overflow-y-auto bg-white border border-gray-200 rounded-lg divide-y divide-gray-100">
                                            {memberResults.map((m) => (
                                                <button
                                                    key={m.id}
                                                    type="button"
                                                    onClick={() => {
                                                        const matchedSec = m.sector
                                                            ? entitiesSectors.find(
                                                                  (s) =>
                                                                      s.name.toLowerCase() ===
                                                                      m.sector!.trim().toLowerCase()
                                                              )
                                                            : undefined;
                                                        const matchedUnit =
                                                            m.unit && matchedSec?.units
                                                                ? matchedSec.units.find(
                                                                      (u) =>
                                                                          u.name.toLowerCase() ===
                                                                          m.unit!.trim().toLowerCase()
                                                                  )?.name || m.unit.trim()
                                                                : m.unit || "";

                                                        setForm({
                                                            ...form,
                                                            name: m.name || form.name,
                                                            mobile: m.mobile || form.mobile,
                                                            sector: matchedSec?.name || m.sector || form.sector,
                                                            unit: matchedUnit,
                                                        });
                                                        setMemberSearch("");
                                                        setMemberResults([]);
                                                    }}
                                                    className="w-full text-left px-3 py-2 hover:bg-gray-50 cursor-pointer"
                                                >
                                                    <div className="font-semibold text-gray-900">
                                                        {m.name || "Unnamed"}{" "}
                                                        {m.mobile && (
                                                            <span className="font-mono text-gray-500">
                                                                ({m.mobile})
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="text-[10px] text-gray-500">
                                                        {[m.sector, m.unit].filter(Boolean).join(" • ")}
                                                    </div>
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            )}

                            <div>
                                <label className="block font-bold text-gray-700 mb-1">Name *</label>
                                <input
                                    type="text"
                                    required
                                    value={form.name}
                                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                                    className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-black"
                                />
                            </div>

                            <div>
                                <label className="block font-bold text-gray-700 mb-1">
                                    Mobile Number *
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={form.mobile}
                                    onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                                    className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-black"
                                />
                            </div>

                            {activeTab !== "DIVISION" && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className="block font-bold text-gray-700 mb-1">
                                            Sector *
                                        </label>
                                        <select
                                            required
                                            value={form.sector}
                                            onChange={(e) =>
                                                setForm({ ...form, sector: e.target.value, unit: "" })
                                            }
                                            className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm bg-white focus:outline-none focus:border-black cursor-pointer"
                                        >
                                            <option value="">-- Select Sector --</option>
                                            {entitiesSectors.map((s) => (
                                                <option key={s.id} value={s.name}>
                                                    {s.name}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    {activeTab === "UNIT" && (
                                        <div>
                                            <label className="block font-bold text-gray-700 mb-1">
                                                Unit *
                                            </label>
                                            <select
                                                required
                                                disabled={!form.sector}
                                                value={form.unit}
                                                onChange={(e) =>
                                                    setForm({ ...form, unit: e.target.value })
                                                }
                                                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm bg-white focus:outline-none focus:border-black cursor-pointer disabled:bg-gray-50 disabled:text-gray-400"
                                            >
                                                <option value="">-- Select Unit --</option>
                                                {unitsForFormSector.map((u) => (
                                                    <option key={u.id} value={u.name}>
                                                        {u.name}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    )}
                                </div>
                            )}

                            <div>
                                <div className="flex items-center justify-between mb-1">
                                    <label className="block font-bold text-gray-700">
                                        Designation *
                                    </label>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setIsCustomDesignation(!isCustomDesignation);
                                            if (!isCustomDesignation) {
                                                setForm({ ...form, designation: "" });
                                            } else {
                                                setForm({ ...form, designation: "Secretariat Member" });
                                            }
                                        }}
                                        className="text-[11px] font-semibold text-gray-500 hover:text-black underline cursor-pointer"
                                    >
                                        {isCustomDesignation ? "← Preset List" : "+ Custom Designation"}
                                    </button>
                                </div>

                                {isCustomDesignation ? (
                                    <input
                                        type="text"
                                        required
                                        value={form.designation}
                                        onChange={(e) =>
                                            setForm({ ...form, designation: e.target.value })
                                        }
                                        placeholder="Enter designation"
                                        className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-black"
                                    />
                                ) : (
                                    <select
                                        required
                                        value={form.designation}
                                        onChange={(e) =>
                                            setForm({ ...form, designation: e.target.value })
                                        }
                                        className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm bg-white focus:outline-none focus:border-black cursor-pointer"
                                    >
                                        {PRESET_DESIGNATIONS.map((d) => (
                                            <option key={d} value={d}>
                                                {d}
                                            </option>
                                        ))}
                                    </select>
                                )}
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
                                        <span>{editing ? "Update" : "Add Member"}</span>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

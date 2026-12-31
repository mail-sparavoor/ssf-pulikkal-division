"use client";

import { useState, useEffect, useCallback } from "react";
import {
    ShieldCheck,
    Search,
    Loader2,
    Users,
    Phone,
    MapPin,
    Copy,
    Check,
    Share2,
} from "lucide-react";

interface CommitteeMember {
    id: string;
    committeeType: "DIVISION" | "SECTOR" | "UNIT";
    name: string;
    mobile: string;
    sector: string;
    unit: string | null;
    designation: string;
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

export default function PortalCommitteePage() {
    const [sessionType, setSessionType] = useState<"DIVISION" | "SECTOR" | "UNIT">("SECTOR");
    const [activeTab, setActiveTab] = useState<"DIVISION" | "SECTOR" | "UNIT">("SECTOR");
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

    const [entitiesSectors, setEntitiesSectors] = useState<
        Array<{ id: string; name: string; units: Array<{ id: string; name: string }> }>
    >([]);

    useEffect(() => {
        fetch("/api/entities")
            .then((r) => r.json())
            .then((d) => {
                if (d.sectors) setEntitiesSectors(d.sectors);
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

            const res = await fetch(`/api/portal/committee?${params.toString()}`);
            if (!res.ok) {
                setMembers([]);
                return;
            }
            const data = await res.json();
            setMembers(data.members || []);
            if (Array.isArray(data.availableDesignations)) {
                setAvailableDesignations(data.availableDesignations);
            }
            if (data.sessionType) {
                setSessionType(data.sessionType);
            }
        } catch {
            setMembers([]);
        } finally {
            setLoading(false);
        }
    }, [activeTab, sectorFilter, unitFilter, designationFilter, search]);

    useEffect(() => {
        fetchCommittee();
    }, [fetchCommittee]);

    const unitsForFilterSector =
        entitiesSectors.find(
            (s) => s.name.toLowerCase() === sectorFilter.trim().toLowerCase()
        )?.units || [];

    return (
        <div className="space-y-6">
            <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-2xs">
                <h1 className="text-2xl font-bold text-black flex items-center gap-2.5">
                    <ShieldCheck size={24} />
                    <span>Committee Directory</span>
                </h1>
                <p className="text-xs sm:text-sm text-gray-500 mt-1">
                    View and share Division, Sector &amp; Unit committee members
                </p>
            </div>

            {/* Tabs */}
            <div className="flex flex-wrap items-center gap-2">
                {sessionType === "DIVISION" && (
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
                )}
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
                    onClick={() => {
                        setActiveTab("UNIT");
                        setUnitFilter("ALL");
                    }}
                    className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                        activeTab === "UNIT"
                            ? "bg-black text-white"
                            : "bg-white text-gray-600 border border-gray-200 hover:border-black"
                    }`}
                >
                    Unit Committee
                </button>
            </div>

            {/* Filters & Share */}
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

                {sessionType === "DIVISION" && activeTab !== "DIVISION" && (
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

                {activeTab === "UNIT" && unitsForFilterSector.length > 0 && (
                    <select
                        value={unitFilter}
                        onChange={(e) => setUnitFilter(e.target.value)}
                        className="border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold bg-white focus:outline-none focus:border-black cursor-pointer"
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
                                <div className="flex items-center gap-2 flex-wrap">
                                    <span className="text-xs text-gray-400 font-mono">
                                        {idx + 1}.
                                    </span>
                                    <span className="text-sm font-bold text-gray-900">
                                        {m.name}
                                    </span>
                                    <span
                                        className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                            m.designation.toLowerCase() === "secretariat member"
                                                ? "bg-amber-100 text-amber-800"
                                                : "bg-gray-100 text-gray-800"
                                        }`}
                                    >
                                        {m.designation}
                                    </span>
                                </div>
                                <div className="flex flex-wrap items-center gap-3 text-xs text-gray-600">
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
                                <th className="py-3 px-4">#</th>
                                <th className="py-3 px-4">Name</th>
                                <th className="py-3 px-4">Mobile Number</th>
                                <th className="py-3 px-4">Sector</th>
                                {activeTab === "UNIT" && <th className="py-3 px-4">Unit</th>}
                                <th className="py-3 px-4">Designation</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {loading ? (
                                <tr>
                                    <td
                                        colSpan={activeTab === "UNIT" ? 6 : 5}
                                        className="py-12 text-center text-gray-400"
                                    >
                                        <Loader2 size={20} className="animate-spin mx-auto mb-2" />
                                        Loading committee...
                                    </td>
                                </tr>
                            ) : members.length === 0 ? (
                                <tr>
                                    <td
                                        colSpan={activeTab === "UNIT" ? 6 : 5}
                                        className="py-12 text-center text-gray-400"
                                    >
                                        <Users size={24} className="mx-auto mb-2 text-gray-300" />
                                        No committee members found.
                                    </td>
                                </tr>
                            ) : (
                                members.map((m, idx) => (
                                    <tr key={m.id} className="hover:bg-gray-50/70 transition-colors">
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
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}

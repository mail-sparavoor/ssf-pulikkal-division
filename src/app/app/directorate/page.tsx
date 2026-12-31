"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/app/AppShell";
import {
    Briefcase,
    Users,
    FolderKanban,
    Plus,
    Trash2,
    Phone,
    Loader2,
    Check,
    X,
    Edit2,
    ExternalLink,
    Copy,
    Share2,
} from "lucide-react";

interface DirectorateMember {
    id: string;
    name: string;
    mobile: string | null;
    role: string;
}

interface SecretaryItem {
    id: string;
    name: string;
    mobile: string;
    sector: string;
    unit: string | null;
    designation: string;
}

interface DirectorateProject {
    id: string;
    title: string;
    description: string | null;
    targetLevel: "SECTOR" | "UNIT";
    progress: Record<string, boolean | number>;
}

interface SectorInfo {
    id: string;
    name: string;
    unitCount: number;
}

export default function AppDirectoratePage() {
    const router = useRouter();
    const [tab, setTab] = useState<"directorate" | "secretaries" | "projects">("directorate");
    const [loading, setLoading] = useState(true);
    const [portfolio, setPortfolio] = useState("");
    const [dirMembers, setDirMembers] = useState<DirectorateMember[]>([]);
    const [sectorSecs, setSectorSecs] = useState<SecretaryItem[]>([]);
    const [unitSecs, setUnitSecs] = useState<SecretaryItem[]>([]);
    const [projects, setProjects] = useState<DirectorateProject[]>([]);
    const [sectors, setSectors] = useState<SectorInfo[]>([]);

    // Add member modal
    const [showAddMember, setShowAddMember] = useState(false);
    const [memberForm, setMemberForm] = useState({ name: "", mobile: "", role: "Member" });
    const [savingMember, setSavingMember] = useState(false);
    const [memberSearch, setMemberSearch] = useState("");
    const [memberResults, setMemberResults] = useState<
        Array<{ id: string; name: string | null; mobile: string | null; sector: string | null; unit: string | null }>
    >([]);
    const [searchingMembers, setSearchingMembers] = useState(false);

    // Add / Edit project modal
    const [showAddProject, setShowAddProject] = useState(false);
    const [editingProject, setEditingProject] = useState<DirectorateProject | null>(null);
    const [activeProject, setActiveProject] = useState<DirectorateProject | null>(null);
    const [projectForm, setProjectForm] = useState({
        title: "",
        description: "",
        targetLevel: "SECTOR" as "SECTOR" | "UNIT",
    });
    const [savingProject, setSavingProject] = useState(false);
    const [copiedProjId, setCopiedProjId] = useState<string | null>(null);

    const formatProjectStatus = (p: DirectorateProject) => {
        const totalUnits = sectors.reduce((sum, s) => sum + s.unitCount, 0);
        const completedCount =
            p.targetLevel === "SECTOR"
                ? sectors.filter((s) => Boolean(p.progress[s.name])).length
                : sectors.reduce((sum, s) => sum + Number(p.progress[s.name] || 0), 0);
        const totalTarget = p.targetLevel === "SECTOR" ? sectors.length : totalUnits;

        const lines: string[] = [
            `*${p.title}* (${portfolio})`,
            `Status: ${completedCount} / ${totalTarget} ${p.targetLevel === "SECTOR" ? "Sectors" : "Units"}`,
            "",
        ];

        sectors.forEach((sec) => {
            if (p.targetLevel === "SECTOR") {
                const done = Boolean(p.progress[sec.name]);
                lines.push(`${done ? "✅" : "⬜"} ${sec.name}`);
            } else {
                const count = Number(p.progress[sec.name] || 0);
                lines.push(`• ${sec.name}: ${count}/${sec.unitCount} units`);
            }
        });

        return lines.join("\n");
    };

    const loadData = useCallback(async () => {
        setLoading(true);
        try {
            const res = await fetch("/api/app/directorate");
            if (res.status === 401) {
                router.push("/app/login");
                return;
            }
            if (res.ok) {
                const d = await res.json();
                setPortfolio(d.portfolio || "");
                setDirMembers(d.directorateMembers || []);
                setSectorSecs(d.sectorSecretaries || []);
                setUnitSecs(d.unitSecretaries || []);
                setProjects(d.projects || []);
                setSectors(d.sectors || []);
            }
        } finally {
            setLoading(false);
        }
    }, [router]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    useEffect(() => {
        if (!showAddMember || memberSearch.trim().length < 2) {
            setMemberResults([]);
            return;
        }
        const t = setTimeout(async () => {
            setSearchingMembers(true);
            try {
                const res = await fetch(
                    `/api/admin/members?search=${encodeURIComponent(memberSearch.trim())}&limit=10`
                );
                const d = await res.json();
                setMemberResults(d.members || []);
            } catch {
                setMemberResults([]);
            } finally {
                setSearchingMembers(false);
            }
        }, 250);
        return () => clearTimeout(t);
    }, [memberSearch, showAddMember]);

    const handleAddMember = async (e: React.FormEvent) => {
        e.preventDefault();
        setSavingMember(true);
        try {
            const res = await fetch("/api/app/directorate", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "add_member", ...memberForm }),
            });
            if (res.ok) {
                setShowAddMember(false);
                setMemberForm({ name: "", mobile: "", role: "Member" });
                await loadData();
            }
        } finally {
            setSavingMember(false);
        }
    };

    const handleSaveProject = async (e: React.FormEvent) => {
        e.preventDefault();
        setSavingProject(true);
        try {
            const res = await fetch("/api/app/directorate", {
                method: editingProject ? "PUT" : "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(
                    editingProject
                        ? { projectId: editingProject.id, ...projectForm }
                        : { action: "add_project", ...projectForm }
                ),
            });
            if (res.ok) {
                setShowAddProject(false);
                setEditingProject(null);
                setProjectForm({ title: "", description: "", targetLevel: "SECTOR" });
                await loadData();
            }
        } finally {
            setSavingProject(false);
        }
    };

    const updateProjectProgress = async (
        project: DirectorateProject,
        sectorName: string,
        value: boolean | number
    ) => {
        const nextProgress = { ...project.progress, [sectorName]: value };
        setProjects((prev) =>
            prev.map((p) => (p.id === project.id ? { ...p, progress: nextProgress } : p))
        );
        if (activeProject?.id === project.id) {
            setActiveProject({ ...project, progress: nextProgress });
        }
        await fetch("/api/app/directorate", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ projectId: project.id, progress: nextProgress }),
        });
    };

    const handleDelete = async (type: "member" | "project", id: string) => {
        if (!confirm(`Delete this ${type}?`)) return;
        const res = await fetch(`/api/app/directorate?type=${type}&id=${id}`, {
            method: "DELETE",
        });
        if (res.ok) await loadData();
    };

    return (
        <AppShell>
            <div className="bg-white border border-gray-100 rounded-2xl p-4 shadow-2xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                    Directorate
                </p>
                <h1 className="text-lg font-bold text-gray-900">
                    {portfolio || "My Directorate"}
                </h1>
            </div>

            {/* Sub-tabs */}
            <div className="grid grid-cols-3 gap-1.5">
                <button
                    type="button"
                    onClick={() => setTab("directorate")}
                    className={`py-2 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1 cursor-pointer ${
                        tab === "directorate"
                            ? "bg-black text-white"
                            : "bg-white border border-gray-200 text-gray-600"
                    }`}
                >
                    <Briefcase size={13} />
                    <span>Members</span>
                </button>
                <button
                    type="button"
                    onClick={() => setTab("secretaries")}
                    className={`py-2 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1 cursor-pointer ${
                        tab === "secretaries"
                            ? "bg-black text-white"
                            : "bg-white border border-gray-200 text-gray-600"
                    }`}
                >
                    <Users size={13} />
                    <span>Secretaries</span>
                </button>
                <button
                    type="button"
                    onClick={() => setTab("projects")}
                    className={`py-2 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1 cursor-pointer ${
                        tab === "projects"
                            ? "bg-black text-white"
                            : "bg-white border border-gray-200 text-gray-600"
                    }`}
                >
                    <FolderKanban size={13} />
                    <span>Projects</span>
                </button>
            </div>

            {loading ? (
                <div className="py-12 text-center text-gray-400 text-xs">
                    <Loader2 size={20} className="animate-spin mx-auto mb-2" />
                    Loading...
                </div>
            ) : tab === "directorate" ? (
                <div className="space-y-3">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-gray-500">
                            Directorate Members ({dirMembers.length})
                        </span>
                        <button
                            type="button"
                            onClick={() => setShowAddMember(true)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-black text-white text-xs font-bold cursor-pointer"
                        >
                            <Plus size={13} /> Add Member
                        </button>
                    </div>

                    <div className="bg-white border border-gray-100 rounded-2xl divide-y divide-gray-100">
                        {dirMembers.map((m) => (
                            <div key={m.id} className="p-3.5 flex items-center justify-between gap-2">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <p className="text-sm font-bold text-gray-900">{m.name}</p>
                                        <span
                                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                m.role === "Chairman"
                                                    ? "bg-black text-white"
                                                    : m.role === "Convener"
                                                      ? "bg-blue-100 text-blue-800"
                                                      : "bg-gray-100 text-gray-700"
                                            }`}
                                        >
                                            {m.role}
                                        </span>
                                    </div>
                                    {m.mobile && (
                                        <a
                                            href={`tel:${m.mobile}`}
                                            className="inline-flex items-center gap-1 text-xs font-mono text-blue-600 mt-0.5"
                                        >
                                            <Phone size={11} /> {m.mobile}
                                        </a>
                                    )}
                                </div>
                                {m.role !== "Chairman" && (
                                    <button
                                        type="button"
                                        onClick={() => handleDelete("member", m.id)}
                                        className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg cursor-pointer"
                                    >
                                        <Trash2 size={14} />
                                    </button>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            ) : tab === "secretaries" ? (
                <div className="space-y-4">
                    <div className="space-y-2">
                        <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500">
                            Sector Secretaries ({sectorSecs.length})
                        </h2>
                        <div className="bg-white border border-gray-100 rounded-2xl divide-y divide-gray-100">
                            {sectorSecs.length === 0 ? (
                                <p className="p-4 text-xs text-gray-400 text-center">No Sector Secretaries found.</p>
                            ) : (
                                sectorSecs.map((s) => (
                                    <div key={s.id} className="p-3.5 flex items-center justify-between gap-2">
                                        <div>
                                            <p className="text-sm font-bold text-gray-900">{s.name}</p>
                                            <p className="text-[11px] text-gray-500">{s.sector} Sector</p>
                                        </div>
                                        <a
                                            href={`tel:${s.mobile}`}
                                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-blue-50 text-blue-700 text-xs font-mono font-semibold"
                                        >
                                            <Phone size={11} /> {s.mobile}
                                        </a>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>

                    <div className="space-y-2">
                        <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500">
                            Unit Secretaries ({unitSecs.length})
                        </h2>
                        <div className="bg-white border border-gray-100 rounded-2xl divide-y divide-gray-100">
                            {unitSecs.length === 0 ? (
                                <p className="p-4 text-xs text-gray-400 text-center">No Unit Secretaries found.</p>
                            ) : (
                                unitSecs.map((u) => (
                                    <div key={u.id} className="p-3.5 flex items-center justify-between gap-2">
                                        <div>
                                            <p className="text-sm font-bold text-gray-900">{u.name}</p>
                                            <p className="text-[11px] text-gray-500">
                                                {u.unit} • {u.sector}
                                            </p>
                                        </div>
                                        <a
                                            href={`tel:${u.mobile}`}
                                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-blue-50 text-blue-700 text-xs font-mono font-semibold"
                                        >
                                            <Phone size={11} /> {u.mobile}
                                        </a>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>
            ) : (
                <div className="space-y-3">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-gray-500">
                            Projects ({projects.length})
                        </span>
                        <button
                            type="button"
                            onClick={() => setShowAddProject(true)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-black text-white text-xs font-bold cursor-pointer"
                        >
                            <Plus size={13} /> Add Project
                        </button>
                    </div>

                    {projects.length === 0 ? (
                        <div className="bg-white border border-gray-100 rounded-2xl p-8 text-center text-xs text-gray-400">
                            No projects added yet.
                        </div>
                    ) : (
                        projects.map((p) => {
                            const totalUnits = sectors.reduce((sum, s) => sum + s.unitCount, 0);
                            const completedCount =
                                p.targetLevel === "SECTOR"
                                    ? sectors.filter((s) => Boolean(p.progress[s.name])).length
                                    : sectors.reduce((sum, s) => sum + Number(p.progress[s.name] || 0), 0);
                            const totalTarget = p.targetLevel === "SECTOR" ? sectors.length : totalUnits;

                            return (
                                <div key={p.id} className="bg-white border border-gray-100 rounded-2xl p-4 space-y-3">
                                    <div className="flex items-start justify-between gap-2">
                                        <div>
                                            <span
                                                className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase mb-1 ${
                                                    p.targetLevel === "SECTOR"
                                                        ? "bg-purple-100 text-purple-800"
                                                        : "bg-emerald-100 text-emerald-800"
                                                }`}
                                            >
                                                {p.targetLevel === "SECTOR" ? "Sector Project" : "Unit Project"}
                                            </span>
                                            <h3 className="text-sm font-bold text-gray-900">{p.title}</h3>
                                            {p.description && (
                                                <p className="text-xs text-gray-500 mt-0.5">{p.description}</p>
                                            )}
                                        </div>
                                        <div className="flex items-center gap-1 shrink-0">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setEditingProject(p);
                                                    setProjectForm({
                                                        title: p.title,
                                                        description: p.description || "",
                                                        targetLevel: p.targetLevel,
                                                    });
                                                    setShowAddProject(true);
                                                }}
                                                className="p-1.5 text-gray-600 hover:bg-gray-100 rounded-lg cursor-pointer"
                                            >
                                                <Edit2 size={14} />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleDelete("project", p.id)}
                                                className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg cursor-pointer"
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        </div>
                                    </div>

                                    <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                                        <span className="text-xs font-semibold text-gray-600">
                                            Completed:{" "}
                                            <strong className="text-black">
                                                {completedCount} / {totalTarget}
                                            </strong>{" "}
                                            {p.targetLevel === "SECTOR" ? "Sectors" : "Units"}
                                        </span>
                                        <div className="flex items-center gap-1.5">
                                            <button
                                                type="button"
                                                onClick={async () => {
                                                    await navigator.clipboard.writeText(formatProjectStatus(p));
                                                    setCopiedProjId(p.id);
                                                    setTimeout(() => setCopiedProjId(null), 2000);
                                                }}
                                                className="p-1.5 rounded-lg border border-gray-200 bg-white text-gray-700 cursor-pointer"
                                                title="Copy Status"
                                            >
                                                {copiedProjId === p.id ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    window.open(
                                                        `https://wa.me/?text=${encodeURIComponent(formatProjectStatus(p))}`,
                                                        "_blank",
                                                        "noopener,noreferrer"
                                                    )
                                                }
                                                className="p-1.5 rounded-lg bg-emerald-600 text-white cursor-pointer"
                                                title="Share on WhatsApp"
                                            >
                                                <Share2 size={13} />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setActiveProject(p)}
                                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-black text-white text-xs font-bold cursor-pointer"
                                            >
                                                <ExternalLink size={12} />
                                                <span>Open</span>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>
            )}

            {/* Add Member Modal */}
            {showAddMember && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
                    <div className="bg-white rounded-2xl border border-gray-200 shadow-2xl w-full max-w-sm overflow-hidden">
                        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
                            <h3 className="text-sm font-bold text-gray-900">Add Directorate Member</h3>
                            <button type="button" onClick={() => setShowAddMember(false)} className="p-1 text-gray-400 cursor-pointer">
                                <X size={16} />
                            </button>
                        </div>
                        <form onSubmit={handleAddMember} className="p-4 space-y-3 text-xs">
                            <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 space-y-1.5">
                                <label className="block font-bold text-gray-600 uppercase tracking-wider text-[10px]">
                                    Select from Members Directory
                                </label>
                                <input
                                    type="text"
                                    value={memberSearch}
                                    onChange={(e) => setMemberSearch(e.target.value)}
                                    placeholder="Search member by name or mobile..."
                                    className="w-full border border-gray-200 bg-white rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-black"
                                />
                                {searchingMembers && <p className="text-[11px] text-gray-400">Searching...</p>}
                                {memberResults.length > 0 && (
                                    <div className="max-h-32 overflow-y-auto bg-white border border-gray-200 rounded-lg divide-y divide-gray-100">
                                        {memberResults.map((m) => (
                                            <button
                                                key={m.id}
                                                type="button"
                                                onClick={() => {
                                                    setMemberForm((prev) => ({
                                                        ...prev,
                                                        name: m.name || prev.name,
                                                        mobile: m.mobile || prev.mobile,
                                                    }));
                                                    setMemberSearch("");
                                                    setMemberResults([]);
                                                }}
                                                className="w-full text-left px-3 py-2 hover:bg-gray-50 cursor-pointer"
                                            >
                                                <div className="font-semibold text-gray-900">
                                                    {m.name || "Unnamed"}{" "}
                                                    {m.mobile && <span className="font-mono text-gray-500">({m.mobile})</span>}
                                                </div>
                                                <div className="text-[10px] text-gray-500">
                                                    {[m.sector, m.unit].filter(Boolean).join(" • ")}
                                                </div>
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                            <input
                                type="text"
                                required
                                value={memberForm.name}
                                onChange={(e) => setMemberForm({ ...memberForm, name: e.target.value })}
                                placeholder="Name *"
                                className="w-full border border-gray-200 rounded-xl px-3 py-2.5"
                            />
                            <input
                                type="tel"
                                value={memberForm.mobile}
                                onChange={(e) => setMemberForm({ ...memberForm, mobile: e.target.value })}
                                placeholder="Mobile Number"
                                className="w-full border border-gray-200 rounded-xl px-3 py-2.5"
                            />
                            <select
                                value={memberForm.role}
                                onChange={(e) => setMemberForm({ ...memberForm, role: e.target.value })}
                                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 bg-white"
                            >
                                <option value="Convener">Convener</option>
                                <option value="Member">Member</option>
                            </select>
                            <button
                                type="submit"
                                disabled={savingMember}
                                className="w-full py-2.5 rounded-xl bg-black text-white font-bold cursor-pointer disabled:opacity-50"
                            >
                                {savingMember ? "Adding..." : "Add Member"}
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Add / Edit Project Modal */}
            {showAddProject && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
                    <div className="bg-white rounded-2xl border border-gray-200 shadow-2xl w-full max-w-sm overflow-hidden">
                        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
                            <h3 className="text-sm font-bold text-gray-900">
                                {editingProject ? "Edit Project" : "Add Project"}
                            </h3>
                            <button type="button" onClick={() => setShowAddProject(false)} className="p-1 text-gray-400 cursor-pointer">
                                <X size={16} />
                            </button>
                        </div>
                        <form onSubmit={handleSaveProject} className="p-4 space-y-3 text-xs">
                            <input
                                type="text"
                                required
                                value={projectForm.title}
                                onChange={(e) => setProjectForm({ ...projectForm, title: e.target.value })}
                                placeholder="Project Title *"
                                className="w-full border border-gray-200 rounded-xl px-3 py-2.5"
                            />
                            <select
                                value={projectForm.targetLevel}
                                onChange={(e) =>
                                    setProjectForm({
                                        ...projectForm,
                                        targetLevel: e.target.value as "SECTOR" | "UNIT",
                                    })
                                }
                                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 bg-white"
                            >
                                <option value="SECTOR">Sector Project</option>
                                <option value="UNIT">Unit Project</option>
                            </select>
                            <textarea
                                rows={2}
                                value={projectForm.description}
                                onChange={(e) => setProjectForm({ ...projectForm, description: e.target.value })}
                                placeholder="Description (optional)"
                                className="w-full border border-gray-200 rounded-xl p-3"
                            />
                            <button
                                type="submit"
                                disabled={savingProject}
                                className="w-full py-2.5 rounded-xl bg-black text-white font-bold cursor-pointer disabled:opacity-50"
                            >
                                {savingProject ? "Saving..." : editingProject ? "Update Project" : "Add Project"}
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Open & Mark Project Progress Modal */}
            {activeProject && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
                    <div className="bg-white rounded-2xl border border-gray-200 shadow-2xl w-full max-w-sm max-h-[85vh] flex flex-col overflow-hidden">
                        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
                            <div>
                                <h3 className="text-sm font-bold text-gray-900">{activeProject.title}</h3>
                                <p className="text-[11px] text-gray-500">
                                    {activeProject.targetLevel === "SECTOR" ? "Sector Project" : "Unit Project"}
                                </p>
                            </div>
                            <button type="button" onClick={() => setActiveProject(null)} className="p-1 text-gray-400 cursor-pointer">
                                <X size={16} />
                            </button>
                        </div>
                        <div className="p-4 overflow-y-auto space-y-2">
                            {sectors.map((sec) => {
                                if (activeProject.targetLevel === "SECTOR") {
                                    const done = Boolean(activeProject.progress[sec.name]);
                                    return (
                                        <button
                                            key={sec.id}
                                            type="button"
                                            onClick={() => updateProjectProgress(activeProject, sec.name, !done)}
                                            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                                                done
                                                    ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                                                    : "bg-gray-50 border-gray-200 text-gray-700"
                                            }`}
                                        >
                                            <span>{sec.name}</span>
                                            <span
                                                className={`w-5 h-5 rounded-md flex items-center justify-center ${
                                                    done ? "bg-emerald-600 text-white" : "bg-white border border-gray-300"
                                                }`}
                                            >
                                                {done && <Check size={12} />}
                                            </span>
                                        </button>
                                    );
                                }
                                const count = Number(activeProject.progress[sec.name] || 0);
                                return (
                                    <div
                                        key={sec.id}
                                        className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-xs"
                                    >
                                        <span>
                                            <strong className="text-gray-800">{sec.name}</strong>
                                            <span className="text-[10px] text-gray-500 ml-1.5">
                                                ({count}/{sec.unitCount} units)
                                            </span>
                                        </span>
                                        <input
                                            type="number"
                                            min={0}
                                            max={sec.unitCount || 99}
                                            value={count}
                                            onChange={(e) =>
                                                updateProjectProgress(
                                                    activeProject,
                                                    sec.name,
                                                    Math.max(0, Number(e.target.value) || 0)
                                                )
                                            }
                                            className="w-16 border border-gray-300 bg-white rounded-lg px-2 py-1 text-center font-bold"
                                        />
                                    </div>
                                );
                            })}
                        </div>
                        <div className="px-4 py-3 border-t border-gray-100 bg-gray-50 flex justify-end">
                            <button
                                type="button"
                                onClick={() => setActiveProject(null)}
                                className="px-4 py-2 rounded-xl bg-black text-white text-xs font-bold cursor-pointer"
                            >
                                Done
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </AppShell>
    );
}

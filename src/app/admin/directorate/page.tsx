"use client";

import { useState, useEffect, useCallback } from "react";
import { Briefcase, Plus, Trash2, Phone, Loader2, Check, X, FolderKanban, Edit2, ExternalLink, Copy, Share2 } from "lucide-react";

const DIRECTORATE_PORTFOLIOS = [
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
];

const PORTFOLIOS = [
    "President",
    "General Secretary",
    ...DIRECTORATE_PORTFOLIOS,
];

interface DirectorateMember {
    id: string;
    portfolio: string;
    name: string;
    mobile: string | null;
    role: string;
}

interface DirectorateProject {
    id: string;
    portfolio: string;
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

export default function AdminDirectoratePage() {
    const [portfolioFilter, setPortfolioFilter] = useState("ALL");
    const [projectSort, setProjectSort] = useState<"newest" | "portfolio" | "most" | "least">("newest");
    const [tab, setTab] = useState<"members" | "projects">("members");
    const [loading, setLoading] = useState(true);
    const [members, setMembers] = useState<DirectorateMember[]>([]);
    const [projects, setProjects] = useState<DirectorateProject[]>([]);
    const [sectors, setSectors] = useState<SectorInfo[]>([]);

    const [showAddMember, setShowAddMember] = useState(false);
    const [memberForm, setMemberForm] = useState({
        portfolio: "QD",
        name: "",
        mobile: "",
        role: "Member",
    });
    const [savingMember, setSavingMember] = useState(false);
    const [memberSearch, setMemberSearch] = useState("");
    const [memberResults, setMemberResults] = useState<
        Array<{ id: string; name: string | null; mobile: string | null; sector: string | null; unit: string | null }>
    >([]);
    const [searchingMembers, setSearchingMembers] = useState(false);

    const [showAddProject, setShowAddProject] = useState(false);
    const [editingProject, setEditingProject] = useState<DirectorateProject | null>(null);
    const [activeProject, setActiveProject] = useState<DirectorateProject | null>(null);
    const [projectForm, setProjectForm] = useState({
        portfolio: "QD",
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
            `*${p.title}* (${p.portfolio})`,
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
            const res = await fetch(
                `/api/admin/directorate?portfolio=${encodeURIComponent(portfolioFilter)}`
            );
            if (res.ok) {
                const d = await res.json();
                setMembers(d.members || []);
                setProjects(d.projects || []);
                setSectors(d.sectors || []);
            }
        } finally {
            setLoading(false);
        }
    }, [portfolioFilter]);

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
            const res = await fetch("/api/admin/directorate", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "add_member", ...memberForm }),
            });
            if (res.ok) {
                setShowAddMember(false);
                setMemberForm({ portfolio: "QD", name: "", mobile: "", role: "Member" });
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
            const res = await fetch("/api/admin/directorate", {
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
                setProjectForm({ portfolio: "QD", title: "", description: "", targetLevel: "SECTOR" });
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
        await fetch("/api/admin/directorate", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ projectId: project.id, progress: nextProgress }),
        });
    };

    const handleDelete = async (type: "member" | "project", id: string) => {
        if (!confirm(`Delete this ${type}?`)) return;
        const res = await fetch(`/api/admin/directorate?type=${type}&id=${id}`, {
            method: "DELETE",
        });
        if (res.ok) await loadData();
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-100 shadow-2xs">
                <div>
                    <h1 className="text-2xl font-bold text-black flex items-center gap-2.5">
                        <Briefcase size={24} />
                        <span>Directorates &amp; Projects</span>
                    </h1>
                    <p className="text-xs sm:text-sm text-gray-500 mt-1">
                        Manage all Division Directorates, Members, and Sector/Unit Projects
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        onClick={() => setShowAddMember(true)}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                    >
                        <Plus size={14} /> Add Member
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setEditingProject(null);
                            setProjectForm({ portfolio: "QD", title: "", description: "", targetLevel: "SECTOR" });
                            setShowAddProject(true);
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-black hover:bg-zinc-800 text-white text-xs font-semibold cursor-pointer"
                    >
                        <Plus size={14} /> Add Project
                    </button>
                </div>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-2xs flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => setTab("members")}
                        className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                            tab === "members" ? "bg-black text-white" : "bg-gray-100 text-gray-600"
                        }`}
                    >
                        Directorate Members ({members.length})
                    </button>
                    <button
                        type="button"
                        onClick={() => setTab("projects")}
                        className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                            tab === "projects" ? "bg-black text-white" : "bg-gray-100 text-gray-600"
                        }`}
                    >
                        Projects ({projects.length})
                    </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {tab === "projects" && (
                        <select
                            value={projectSort}
                            onChange={(e) => setProjectSort(e.target.value as any)}
                            className="border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold bg-white cursor-pointer"
                        >
                            <option value="newest">Sort: Newest</option>
                            <option value="portfolio">Sort: Directorate (A-Z)</option>
                            <option value="most">Sort: Most Completed</option>
                            <option value="least">Sort: Least Completed</option>
                        </select>
                    )}
                    <select
                        value={portfolioFilter}
                        onChange={(e) => setPortfolioFilter(e.target.value)}
                        className="border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold bg-white cursor-pointer"
                    >
                        <option value="ALL">All Directorates</option>
                        {PORTFOLIOS.map((p) => (
                            <option key={p} value={p}>{p}</option>
                        ))}
                    </select>
                </div>
            </div>

            {loading ? (
                <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center text-gray-400 text-xs">
                    <Loader2 size={20} className="animate-spin mx-auto mb-2" />
                    Loading...
                </div>
            ) : tab === "members" ? (
                <div className="bg-white border border-gray-100 rounded-2xl shadow-2xs divide-y divide-gray-100">
                    {members.length === 0 ? (
                        <p className="p-10 text-center text-xs text-gray-400">No directorate members found.</p>
                    ) : (
                        members.map((m) => (
                            <div key={m.id} className="p-4 flex items-center justify-between gap-3 text-xs">
                                <div>
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <span className="font-bold text-sm text-gray-900">{m.name}</span>
                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-zinc-100 text-zinc-800">
                                            {m.portfolio}
                                        </span>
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
                                        <a href={`tel:${m.mobile}`} className="inline-flex items-center gap-1 font-mono text-blue-600 mt-1">
                                            <Phone size={11} /> {m.mobile}
                                        </a>
                                    )}
                                </div>
                                <button
                                    type="button"
                                    onClick={() => handleDelete("member", m.id)}
                                    className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg cursor-pointer"
                                >
                                    <Trash2 size={14} />
                                </button>
                            </div>
                        ))
                    )}
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {projects.length === 0 ? (
                        <div className="md:col-span-2 bg-white rounded-2xl border border-gray-100 p-10 text-center text-xs text-gray-400">
                            <FolderKanban size={24} className="mx-auto mb-2 text-gray-300" />
                            No projects found.
                        </div>
                    ) : (
                        [...projects]
                            .sort((a, b) => {
                                if (projectSort === "portfolio") {
                                    return a.portfolio.localeCompare(b.portfolio);
                                }
                                if (projectSort === "most" || projectSort === "least") {
                                    const getPct = (proj: DirectorateProject) => {
                                        const totalUnits = sectors.reduce((sum, s) => sum + s.unitCount, 0);
                                        const comp =
                                            proj.targetLevel === "SECTOR"
                                                ? sectors.filter((s) => Boolean(proj.progress[s.name])).length
                                                : sectors.reduce((sum, s) => sum + Number(proj.progress[s.name] || 0), 0);
                                        const tot = proj.targetLevel === "SECTOR" ? sectors.length : totalUnits;
                                        return tot > 0 ? comp / tot : 0;
                                    };
                                    return projectSort === "most" ? getPct(b) - getPct(a) : getPct(a) - getPct(b);
                                }
                                return 0;
                            })
                            .map((p) => {
                            const totalUnits = sectors.reduce((sum, s) => sum + s.unitCount, 0);
                            const completedCount =
                                p.targetLevel === "SECTOR"
                                    ? sectors.filter((s) => Boolean(p.progress[s.name])).length
                                    : sectors.reduce((sum, s) => sum + Number(p.progress[s.name] || 0), 0);
                            const totalTarget = p.targetLevel === "SECTOR" ? sectors.length : totalUnits;

                            return (
                                <div key={p.id} className="bg-white border border-gray-100 rounded-2xl p-5 shadow-2xs space-y-3">
                                    <div className="flex items-start justify-between gap-2">
                                        <div>
                                            <div className="flex items-center gap-1.5 mb-1">
                                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-zinc-100 text-zinc-800">
                                                    {p.portfolio}
                                                </span>
                                                <span
                                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                                        p.targetLevel === "SECTOR"
                                                            ? "bg-purple-100 text-purple-800"
                                                            : "bg-emerald-100 text-emerald-800"
                                                    }`}
                                                >
                                                    {p.targetLevel === "SECTOR" ? "Sector Project" : "Unit Project"}
                                                </span>
                                            </div>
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
                                                        portfolio: p.portfolio,
                                                        title: p.title,
                                                        description: p.description || "",
                                                        targetLevel: p.targetLevel,
                                                    });
                                                    setShowAddProject(true);
                                                }}
                                                className="p-1.5 text-gray-600 hover:bg-gray-100 rounded-lg cursor-pointer"
                                                title="Edit Project"
                                            >
                                                <Edit2 size={14} />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleDelete("project", p.id)}
                                                className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg cursor-pointer"
                                                title="Delete Project"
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
                                                className="p-1.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 cursor-pointer"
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
                                                className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                                                title="Share on WhatsApp"
                                            >
                                                <Share2 size={13} />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setActiveProject(p)}
                                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black text-white text-xs font-bold hover:bg-zinc-800 cursor-pointer"
                                            >
                                                <ExternalLink size={12} />
                                                <span>Open &amp; Mark</span>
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
                    <div className="bg-white rounded-2xl border border-gray-200 shadow-2xl w-full max-w-md overflow-hidden">
                        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
                            <h3 className="text-sm font-bold text-gray-900">Add Directorate Member</h3>
                            <button type="button" onClick={() => setShowAddMember(false)} className="p-1 text-gray-400 cursor-pointer">
                                <X size={16} />
                            </button>
                        </div>
                        <form onSubmit={handleAddMember} className="p-5 space-y-3 text-xs">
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
                            <select
                                value={memberForm.portfolio}
                                onChange={(e) => setMemberForm({ ...memberForm, portfolio: e.target.value })}
                                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 bg-white font-semibold"
                            >
                                {PORTFOLIOS.map((p) => (
                                    <option key={p} value={p}>{p}</option>
                                ))}
                            </select>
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
                                <option value="Chairman">Chairman</option>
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
                    <div className="bg-white rounded-2xl border border-gray-200 shadow-2xl w-full max-w-md overflow-hidden">
                        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
                            <h3 className="text-sm font-bold text-gray-900">
                                {editingProject ? "Edit Project" : "Add Directorate Project"}
                            </h3>
                            <button type="button" onClick={() => setShowAddProject(false)} className="p-1 text-gray-400 cursor-pointer">
                                <X size={16} />
                            </button>
                        </div>
                        <form onSubmit={handleSaveProject} className="p-5 space-y-3 text-xs">
                            <select
                                value={projectForm.portfolio}
                                onChange={(e) => setProjectForm({ ...projectForm, portfolio: e.target.value })}
                                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 bg-white font-semibold"
                            >
                                {PORTFOLIOS.map((p) => (
                                    <option key={p} value={p}>{p}</option>
                                ))}
                            </select>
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
                    <div className="bg-white rounded-2xl border border-gray-200 shadow-2xl w-full max-w-md max-h-[85vh] flex flex-col overflow-hidden">
                        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
                            <div>
                                <h3 className="text-sm font-bold text-gray-900">{activeProject.title}</h3>
                                <p className="text-[11px] text-gray-500">
                                    {activeProject.portfolio} • {activeProject.targetLevel === "SECTOR" ? "Sector Project" : "Unit Project"}
                                </p>
                            </div>
                            <button type="button" onClick={() => setActiveProject(null)} className="p-1 text-gray-400 cursor-pointer">
                                <X size={16} />
                            </button>
                        </div>
                        <div className="p-5 overflow-y-auto space-y-2">
                            {sectors.map((sec) => {
                                if (activeProject.targetLevel === "SECTOR") {
                                    const done = Boolean(activeProject.progress[sec.name]);
                                    return (
                                        <button
                                            key={sec.id}
                                            type="button"
                                            onClick={() => updateProjectProgress(activeProject, sec.name, !done)}
                                            className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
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
                                        className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-xs"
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
                        <div className="px-5 py-3 border-t border-gray-100 bg-gray-50 flex justify-end">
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
        </div>
    );
}

"use client";

import { useState, useEffect, useCallback } from "react";
import {
    Shield,
    Plus,
    Edit2,
    Trash2,
    Loader2,
    X,
    Key,
    Check,
} from "lucide-react";

interface AdminUser {
    id: string;
    username: string;
    name: string | null;
    designation: string | null;
    role: string;
    permissions: string[];
}

const AVAILABLE_MODULES = [
    { label: "Members (Office)", href: "/admin/members" },
    { label: "Committee (Office)", href: "/admin/committee" },
    { label: "Meetings (Office)", href: "/admin/meetings" },
    { label: "Finance (Office)", href: "/admin/finance" },
    { label: "Students Council (Office)", href: "/admin/councillors" },
    { label: "Payasam Challenge (Portal)", href: "/admin/payasam-challenge" },
    { label: "Entities / Hierarchy (Portal)", href: "/admin/entities" },
    { label: "Campaigns & Portal (Portal)", href: "/admin/campaigns" },
    { label: "Dashboard (Website)", href: "/admin/dashboard" },
    { label: "Events Manager (Website)", href: "/admin/events" },
    { label: "News (Website)", href: "/admin/news" },
    { label: "Gallery (Website)", href: "/admin/gallery" },
    { label: "Section Editor (Website)", href: "/admin/settings" },
];

export default function AdministrationPage() {
    const [users, setUsers] = useState<AdminUser[]>([]);
    const [secretariatList, setSecretariatList] = useState<
        Array<{ id: string; name: string; designation: string; mobile: string }>
    >([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [editing, setEditing] = useState<AdminUser | null>(null);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    const [form, setForm] = useState({
        name: "",
        designation: "",
        username: "",
        password: "",
        permissions: [] as string[],
    });

    const fetchUsers = useCallback(async () => {
        setLoading(true);
        try {
            const res = await fetch("/api/admin/administration");
            if (res.ok) {
                const data = await res.json();
                setUsers(data.users || []);
            }
        } catch {
            // ignore
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchUsers();
        fetch("/api/admin/committee?committeeType=DIVISION&designation=__SECRETARIAT__")
            .then((r) => r.json())
            .then((d) => {
                if (Array.isArray(d.members)) setSecretariatList(d.members);
            })
            .catch(() => {});
    }, [fetchUsers]);

    const openAdd = () => {
        setEditing(null);
        setError("");
        setForm({
            name: "",
            designation: "",
            username: "",
            password: "",
            permissions: ["/admin/members", "/admin/committee", "/admin/meetings"],
        });
        setShowModal(true);
    };

    const openEdit = (u: AdminUser) => {
        setEditing(u);
        setError("");
        setForm({
            name: u.name || "",
            designation: u.designation || "",
            username: u.username,
            password: "",
            permissions: u.permissions || [],
        });
        setShowModal(true);
    };

    const togglePermission = (href: string) => {
        setForm((prev) => ({
            ...prev,
            permissions: prev.permissions.includes(href)
                ? prev.permissions.filter((p) => p !== href)
                : [...prev.permissions, href],
        }));
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setError("");
        setSaving(true);
        try {
            const method = editing ? "PUT" : "POST";
            const payload = editing
                ? {
                      id: editing.id,
                      name: form.name,
                      designation: form.designation,
                      password: form.password || undefined,
                      permissions: form.permissions,
                  }
                : form;

            const res = await fetch("/api/admin/administration", {
                method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });
            const data = await res.json();
            if (!res.ok) {
                setError(data.error || "Failed to save");
                return;
            }
            setShowModal(false);
            await fetchUsers();
        } catch {
            setError("Network error. Please try again.");
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (u: AdminUser) => {
        if (!confirm(`Delete login for "${u.name || u.username}"?`)) return;
        try {
            const res = await fetch(`/api/admin/administration?id=${encodeURIComponent(u.id)}`, {
                method: "DELETE",
            });
            if (res.ok) await fetchUsers();
        } catch {
            alert("Failed to delete");
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-100 shadow-2xs">
                <div>
                    <h1 className="text-2xl font-bold text-black flex items-center gap-2.5">
                        <Shield size={24} />
                        <span>Administration &amp; Access</span>
                    </h1>
                    <p className="text-xs sm:text-sm text-gray-500 mt-1">
                        Create Division Secretariat logins at <span className="font-mono text-black">/admin/login</span> and control module access
                    </p>
                </div>

                <button
                    type="button"
                    onClick={openAdd}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-black hover:bg-zinc-800 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                    <Plus size={15} />
                    <span>Add Secretariat Login</span>
                </button>
            </div>

            <div className="bg-white border border-gray-100 rounded-2xl shadow-2xs overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                        <thead>
                            <tr className="bg-gray-50 border-b border-gray-100 text-[11px] font-bold uppercase tracking-wider text-gray-500">
                                <th className="py-3 px-4">Name / Designation</th>
                                <th className="py-3 px-4">Username</th>
                                <th className="py-3 px-4">Role</th>
                                <th className="py-3 px-4">Allowed Modules</th>
                                <th className="py-3 px-4 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {loading ? (
                                <tr>
                                    <td colSpan={5} className="py-12 text-center text-gray-400">
                                        <Loader2 size={20} className="animate-spin mx-auto mb-2" />
                                        Loading users...
                                    </td>
                                </tr>
                            ) : users.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="py-12 text-center text-gray-400">
                                        No users found.
                                    </td>
                                </tr>
                            ) : (
                                users.map((u) => (
                                    <tr key={u.id} className="hover:bg-gray-50/70 transition-colors">
                                        <td className="py-3 px-4">
                                            <div className="font-semibold text-gray-900">
                                                {u.name || u.username}
                                            </div>
                                            {u.designation && (
                                                <div className="text-[11px] text-gray-500">
                                                    {u.designation}
                                                </div>
                                            )}
                                        </td>
                                        <td className="py-3 px-4 font-mono text-gray-700">
                                            {u.username}
                                        </td>
                                        <td className="py-3 px-4">
                                            <span
                                                className={`inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                                    u.role === "SUPER_ADMIN"
                                                        ? "bg-black text-white"
                                                        : "bg-blue-100 text-blue-800"
                                                }`}
                                            >
                                                {u.role === "SUPER_ADMIN" ? "Super Admin" : "Secretariat"}
                                            </span>
                                        </td>
                                        <td className="py-3 px-4">
                                            {u.role === "SUPER_ADMIN" ? (
                                                <span className="text-emerald-700 font-semibold">
                                                    All Modules (Full Access)
                                                </span>
                                            ) : u.permissions.length === 0 ? (
                                                <span className="text-gray-400">No modules assigned</span>
                                            ) : (
                                                <div className="flex flex-wrap gap-1">
                                                    {u.permissions.map((p) => {
                                                        const mod = AVAILABLE_MODULES.find((m) => m.href === p);
                                                        return (
                                                            <span
                                                                key={p}
                                                                className="px-2 py-0.5 rounded bg-gray-100 text-gray-700 text-[10px] font-semibold"
                                                            >
                                                                {mod ? mod.label.split(" (")[0] : p}
                                                            </span>
                                                        );
                                                    })}
                                                </div>
                                            )}
                                        </td>
                                        <td className="py-3 px-4 text-right whitespace-nowrap">
                                            {u.role !== "SUPER_ADMIN" && (
                                                <div className="inline-flex items-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => openEdit(u)}
                                                        className="p-1.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 text-gray-600 cursor-pointer"
                                                        title="Edit Access"
                                                    >
                                                        <Edit2 size={13} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDelete(u)}
                                                        className="p-1.5 rounded-lg border border-gray-200 bg-white hover:bg-red-50 text-red-600 cursor-pointer"
                                                        title="Delete"
                                                    >
                                                        <Trash2 size={13} />
                                                    </button>
                                                </div>
                                            )}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {showModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
                    <div className="bg-white rounded-2xl border border-gray-200 shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
                        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 sticky top-0 bg-white z-10">
                            <div className="flex items-center gap-2">
                                <Key size={16} className="text-gray-700" />
                                <h3 className="text-sm font-bold text-gray-900">
                                    {editing ? "Edit Secretariat Access" : "Add Secretariat Login"}
                                </h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowModal(false)}
                                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
                            >
                                <X size={16} />
                            </button>
                        </div>

                        <form onSubmit={handleSave} className="p-5 space-y-4 text-xs">
                            {error && (
                                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 font-medium">
                                    {error}
                                </div>
                            )}

                            {!editing && secretariatList.length > 0 && (
                                <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 space-y-1.5">
                                    <label className="block font-bold text-gray-600 uppercase tracking-wider">
                                        Select Division Secretariat Member
                                    </label>
                                    <select
                                        defaultValue=""
                                        onChange={(e) => {
                                            const selected = secretariatList.find(
                                                (m) => m.id === e.target.value
                                            );
                                            if (selected) {
                                                const suggestedUser = selected.name
                                                    .toLowerCase()
                                                    .replace(/[^a-z0-9]/g, "")
                                                    .slice(0, 12);
                                                setForm((prev) => ({
                                                    ...prev,
                                                    name: selected.name,
                                                    designation: selected.designation,
                                                    username: prev.username || suggestedUser,
                                                }));
                                            }
                                        }}
                                        className="w-full border border-gray-200 bg-white rounded-lg px-3 py-2 text-xs font-semibold focus:outline-none focus:border-black cursor-pointer"
                                    >
                                        <option value="">-- Select from Division Secretariat --</option>
                                        {secretariatList.map((m) => (
                                            <option key={m.id} value={m.id}>
                                                {m.name} ({m.designation})
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">
                                        Name *
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={form.name}
                                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                                        placeholder="e.g. Muhammad Sahad"
                                        className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-black"
                                    />
                                </div>
                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">
                                        Designation
                                    </label>
                                    <input
                                        type="text"
                                        value={form.designation}
                                        onChange={(e) =>
                                            setForm({ ...form, designation: e.target.value })
                                        }
                                        placeholder="e.g. General Secretary"
                                        className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-black"
                                    />
                                </div>
                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">
                                        Username *
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        disabled={!!editing}
                                        value={form.username}
                                        onChange={(e) =>
                                            setForm({ ...form, username: e.target.value })
                                        }
                                        placeholder="e.g. gensec"
                                        className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-black disabled:bg-gray-50 disabled:text-gray-500"
                                    />
                                </div>
                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">
                                        {editing ? "New Password (optional)" : "Password *"}
                                    </label>
                                    <input
                                        type="password"
                                        required={!editing}
                                        value={form.password}
                                        onChange={(e) =>
                                            setForm({ ...form, password: e.target.value })
                                        }
                                        placeholder={editing ? "Leave blank to keep" : "Enter password"}
                                        className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-black"
                                    />
                                </div>
                            </div>

                            <div className="space-y-2 pt-2 border-t border-gray-100">
                                <label className="block font-bold text-gray-700 uppercase tracking-wider">
                                    Allowed Modules
                                </label>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    {AVAILABLE_MODULES.map((mod) => {
                                        const checked = form.permissions.includes(mod.href);
                                        return (
                                            <button
                                                key={mod.href}
                                                type="button"
                                                onClick={() => togglePermission(mod.href)}
                                                className={`flex items-center gap-2 p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                                                    checked
                                                        ? "bg-black text-white border-black"
                                                        : "bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100"
                                                }`}
                                            >
                                                <div
                                                    className={`w-4 h-4 rounded flex items-center justify-center border ${
                                                        checked
                                                            ? "bg-white text-black border-white"
                                                            : "bg-white border-gray-300"
                                                    }`}
                                                >
                                                    {checked && <Check size={11} />}
                                                </div>
                                                <span className="text-xs font-semibold">
                                                    {mod.label}
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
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
                                        <span>{editing ? "Save Changes" : "Create Login"}</span>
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

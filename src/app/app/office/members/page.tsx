"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import AppShell from "@/components/app/AppShell";
import { ArrowLeft, Search, Loader2, Phone, MapPin } from "lucide-react";

interface MemberItem {
    id: string;
    name: string | null;
    mobile: string | null;
    sector: string | null;
    unit: string | null;
}

export default function AppOfficeMembersPage() {
    const [members, setMembers] = useState<MemberItem[]>([]);
    const [sectors, setSectors] = useState<string[]>([]);
    const [total, setTotal] = useState(0);
    const [search, setSearch] = useState("");
    const [sector, setSector] = useState("");
    const [loading, setLoading] = useState(true);

    const fetchMembers = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (search.trim()) params.set("search", search.trim());
            if (sector) params.set("sector", sector);
            const res = await fetch(`/api/app/office/members?${params.toString()}`);
            if (res.ok) {
                const d = await res.json();
                setMembers(d.members || []);
                setTotal(d.total || 0);
                if (Array.isArray(d.sectors)) setSectors(d.sectors);
            }
        } finally {
            setLoading(false);
        }
    }, [search, sector]);

    useEffect(() => {
        const t = setTimeout(fetchMembers, 200);
        return () => clearTimeout(t);
    }, [fetchMembers]);

    return (
        <AppShell>
            <div className="flex items-center justify-between">
                <Link href="/app" className="inline-flex items-center gap-1 text-xs font-semibold text-gray-500">
                    <ArrowLeft size={14} /> Back
                </Link>
                <span className="text-xs font-bold text-gray-500">{total} Members</span>
            </div>

            <h1 className="text-lg font-bold text-gray-900">Members Directory</h1>

            <div className="space-y-2">
                <div className="relative">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search name, mobile, unit..."
                        className="w-full border border-gray-200 bg-white rounded-xl pl-9 pr-3 py-2.5 text-xs focus:outline-none focus:border-black"
                    />
                </div>
                <select
                    value={sector}
                    onChange={(e) => setSector(e.target.value)}
                    className="w-full border border-gray-200 bg-white rounded-xl px-3 py-2.5 text-xs font-semibold"
                >
                    <option value="">All Sectors</option>
                    {sectors.map((s) => (
                        <option key={s} value={s}>{s}</option>
                    ))}
                </select>
            </div>

            {loading ? (
                <div className="py-12 text-center text-gray-400 text-xs">
                    <Loader2 size={20} className="animate-spin mx-auto mb-2" />
                    Loading...
                </div>
            ) : (
                <div className="bg-white border border-gray-100 rounded-2xl divide-y divide-gray-100">
                    {members.map((m) => (
                        <div key={m.id} className="p-3.5 space-y-1">
                            <p className="text-sm font-bold text-gray-900">{m.name || "-"}</p>
                            <div className="flex flex-wrap items-center gap-3 text-xs text-gray-600">
                                {m.mobile && (
                                    <a href={`tel:${m.mobile}`} className="inline-flex items-center gap-1 font-mono text-blue-600">
                                        <Phone size={11} /> {m.mobile}
                                    </a>
                                )}
                                <span className="inline-flex items-center gap-1 text-gray-500">
                                    <MapPin size={11} /> {[m.sector, m.unit].filter(Boolean).join(" • ") || "-"}
                                </span>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </AppShell>
    );
}

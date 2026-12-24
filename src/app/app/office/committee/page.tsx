"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import AppShell from "@/components/app/AppShell";
import { ArrowLeft, Search, Loader2, Phone, MapPin } from "lucide-react";

interface CommitteeItem {
    id: string;
    name: string;
    mobile: string;
    sector: string;
    unit: string | null;
    designation: string;
}

export default function AppOfficeCommitteePage() {
    const [tab, setTab] = useState<"DIVISION" | "SECTOR" | "UNIT">("DIVISION");
    const [members, setMembers] = useState<CommitteeItem[]>([]);
    const [search, setSearch] = useState("");
    const [loading, setLoading] = useState(true);

    const fetchCommittee = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            params.set("committeeType", tab);
            if (search.trim()) params.set("search", search.trim());
            const res = await fetch(`/api/app/office/committee?${params.toString()}`);
            if (res.ok) {
                const d = await res.json();
                setMembers(d.members || []);
            }
        } finally {
            setLoading(false);
        }
    }, [tab, search]);

    useEffect(() => {
        fetchCommittee();
    }, [fetchCommittee]);

    return (
        <AppShell>
            <Link href="/app" className="inline-flex items-center gap-1 text-xs font-semibold text-gray-500">
                <ArrowLeft size={14} /> Back
            </Link>

            <h1 className="text-lg font-bold text-gray-900">Committee Directory</h1>

            <div className="flex gap-1.5">
                {(["DIVISION", "SECTOR", "UNIT"] as const).map((t) => (
                    <button
                        key={t}
                        type="button"
                        onClick={() => setTab(t)}
                        className={`flex-1 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                            tab === t ? "bg-black text-white" : "bg-white border border-gray-200 text-gray-600"
                        }`}
                    >
                        {t === "DIVISION" ? "Division" : t === "SECTOR" ? "Sector" : "Unit"}
                    </button>
                ))}
            </div>

            <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search name, mobile, designation..."
                    className="w-full border border-gray-200 bg-white rounded-xl pl-9 pr-3 py-2.5 text-xs focus:outline-none focus:border-black"
                />
            </div>

            {loading ? (
                <div className="py-12 text-center text-gray-400 text-xs">
                    <Loader2 size={20} className="animate-spin mx-auto mb-2" />
                    Loading...
                </div>
            ) : (
                <div className="bg-white border border-gray-100 rounded-2xl divide-y divide-gray-100">
                    {members.map((m, idx) => (
                        <div key={m.id} className="p-3.5 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                                <p className="text-sm font-bold text-gray-900">
                                    {idx + 1}. {m.name}
                                </p>
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-gray-100 text-gray-800">
                                    {m.designation}
                                </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-3 text-xs text-gray-600">
                                <a href={`tel:${m.mobile}`} className="inline-flex items-center gap-1 font-mono text-blue-600">
                                    <Phone size={11} /> {m.mobile}
                                </a>
                                <span className="inline-flex items-center gap-1 text-gray-500">
                                    <MapPin size={11} /> {tab === "UNIT" && m.unit ? `${m.unit} (${m.sector})` : m.sector}
                                </span>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </AppShell>
    );
}

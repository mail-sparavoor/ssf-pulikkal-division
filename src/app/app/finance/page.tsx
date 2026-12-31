"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import AppShell from "@/components/app/AppShell";
import { ArrowLeft, Loader2, CheckCircle2, Clock, Wallet } from "lucide-react";

interface SubItem {
    id: string;
    month: string;
    isSecretariat: boolean;
    execPaid: boolean;
    secPaid: boolean;
}

export default function AppFinancePage() {
    const router = useRouter();
    const [subs, setSubs] = useState<SubItem[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetch("/api/app/finance")
            .then(async (res) => {
                if (res.status === 401) {
                    router.push("/app/login");
                    return;
                }
                const d = await res.json();
                setSubs(d.subscriptions || []);
            })
            .finally(() => setLoading(false));
    }, [router]);

    return (
        <AppShell>
            <Link href="/app" className="inline-flex items-center gap-1 text-xs font-semibold text-gray-500">
                <ArrowLeft size={14} /> Back
            </Link>

            <div className="bg-white border border-gray-100 rounded-2xl p-4 shadow-2xs flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-zinc-100">
                    <Wallet size={20} />
                </div>
                <div>
                    <h1 className="text-base font-bold text-gray-900">My Monthly Subscriptions</h1>
                    <p className="text-[11px] text-gray-500">
                        Executive ₹100/month • Secretariat +₹100/month
                    </p>
                </div>
            </div>

            {loading ? (
                <div className="py-12 text-center text-gray-400 text-xs">
                    <Loader2 size={20} className="animate-spin mx-auto mb-2" />
                    Loading...
                </div>
            ) : subs.length === 0 ? (
                <div className="bg-white border border-gray-100 rounded-2xl p-8 text-center text-xs text-gray-500">
                    {new Date().toISOString().slice(0, 7) < "2027-01"
                        ? "Monthly subscriptions will start automatically from January 1, 2027."
                        : "No subscription records found yet."}
                </div>
            ) : (
                <div className="space-y-2.5">
                    {subs.map((s) => (
                        <div key={s.id} className="bg-white border border-gray-100 rounded-2xl p-4 space-y-2 text-xs">
                            <div className="flex items-center justify-between">
                                <span className="font-bold text-sm text-gray-900">{s.month}</span>
                                <span className="font-bold text-gray-600">
                                    Total: ₹{s.isSecretariat ? 200 : 100}
                                </span>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                <span
                                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl font-bold ${
                                        s.execPaid
                                            ? "bg-emerald-100 text-emerald-800"
                                            : "bg-amber-100 text-amber-800"
                                    }`}
                                >
                                    {s.execPaid ? <CheckCircle2 size={12} /> : <Clock size={12} />}
                                    Executive ₹100: {s.execPaid ? "Paid" : "Due"}
                                </span>
                                {s.isSecretariat && (
                                    <span
                                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl font-bold ${
                                            s.secPaid
                                                ? "bg-emerald-100 text-emerald-800"
                                                : "bg-red-100 text-red-800"
                                        }`}
                                    >
                                        {s.secPaid ? <CheckCircle2 size={12} /> : <Clock size={12} />}
                                        Secretariat ₹100: {s.secPaid ? "Paid" : "Due"}
                                    </span>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </AppShell>
    );
}

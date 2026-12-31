"use client";

import { useState, useEffect, useCallback } from "react";
import {
    Wallet,
    Plus,
    Trash2,
    Loader2,
    TrendingUp,
    TrendingDown,
    Check,
    X,
    Copy,
    Share2,
} from "lucide-react";

interface TransactionRow {
    id: string;
    date: string;
    type: "INCOME" | "EXPENSE";
    category: string;
    amount: number;
    description: string | null;
    paymentMode: string | null;
}

interface SubscriptionRow {
    id: string;
    month: string;
    memberName: string;
    mobile: string;
    designation: string;
    isSecretariat: boolean;
    execPaid: boolean;
    secPaid: boolean;
}

export default function AdminFinancePage() {
    const [tab, setTab] = useState<"accounts" | "subscriptions">("accounts");
    const [subFilter, setSubFilter] = useState<"ALL" | "PAID" | "DUE">("ALL");
    const [roleFilter, setRoleFilter] = useState<"ALL" | "SECRETARIAT" | "EXECUTIVE">("ALL");
    const [copiedSubs, setCopiedSubs] = useState(false);
    const [month, setMonth] = useState(() => {
        const now = new Date().toISOString().slice(0, 7);
        return now < "2027-01" ? "2027-01" : now;
    });
    const [loading, setLoading] = useState(true);
    const [transactions, setTransactions] = useState<TransactionRow[]>([]);
    const [subscriptions, setSubscriptions] = useState<SubscriptionRow[]>([]);
    const [summary, setSummary] = useState({ totalIncome: 0, totalExpense: 0, balance: 0 });

    const [showAdd, setShowAdd] = useState(false);
    const [saving, setSaving] = useState(false);
    const [form, setForm] = useState({
        date: new Date().toISOString().slice(0, 10),
        type: "INCOME" as "INCOME" | "EXPENSE",
        category: "",
        amount: "",
        paymentMode: "Cash",
        description: "",
    });

    const loadData = useCallback(async () => {
        setLoading(true);
        try {
            const res = await fetch(`/api/admin/finance?month=${encodeURIComponent(month)}`);
            if (res.ok) {
                const d = await res.json();
                setTransactions(d.transactions || []);
                setSubscriptions(d.subscriptions || []);
                if (d.summary) setSummary(d.summary);
            }
        } finally {
            setLoading(false);
        }
    }, [month]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const handleAddTransaction = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            const res = await fetch("/api/admin/finance", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(form),
            });
            if (res.ok) {
                setShowAdd(false);
                setForm({
                    date: new Date().toISOString().slice(0, 10),
                    type: "INCOME",
                    category: "",
                    amount: "",
                    paymentMode: "Cash",
                    description: "",
                });
                await loadData();
            }
        } finally {
            setSaving(false);
        }
    };

    const toggleSub = async (
        sub: SubscriptionRow,
        field: "execPaid" | "secPaid",
        value: boolean
    ) => {
        setSubscriptions((prev) =>
            prev.map((s) => (s.id === sub.id ? { ...s, [field]: value } : s))
        );
        await fetch("/api/admin/finance", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: sub.id, [field]: value }),
        });
        await loadData();
    };

    const handleDeleteTx = async (id: string) => {
        if (!confirm("Delete this transaction?")) return;
        const res = await fetch(`/api/admin/finance?id=${id}`, { method: "DELETE" });
        if (res.ok) await loadData();
    };

    const execCollected = subscriptions.filter((s) => s.execPaid).length * 100;
    const secCollected = subscriptions.filter((s) => s.isSecretariat && s.secPaid).length * 100;

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-100 shadow-2xs">
                <div>
                    <h1 className="text-2xl font-bold text-black flex items-center gap-2.5">
                        <Wallet size={24} />
                        <span>Division Finance</span>
                    </h1>
                    <p className="text-xs sm:text-sm text-gray-500 mt-1">
                        Division Income/Expense accounts &amp; Monthly Subscriptions (₹100 Exec + ₹100 Sec)
                    </p>
                </div>

                <button
                    type="button"
                    onClick={() => setShowAdd(true)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-black hover:bg-zinc-800 text-white text-xs font-semibold cursor-pointer"
                >
                    <Plus size={15} />
                    <span>Add Transaction</span>
                </button>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white border border-gray-100 rounded-2xl p-5 shadow-2xs">
                    <p className="text-[11px] font-bold uppercase text-gray-400 flex items-center gap-1">
                        <TrendingUp size={13} className="text-emerald-600" /> Total Income
                    </p>
                    <p className="text-2xl font-bold text-emerald-700 mt-1">
                        ₹ {summary.totalIncome.toLocaleString()}
                    </p>
                </div>
                <div className="bg-white border border-gray-100 rounded-2xl p-5 shadow-2xs">
                    <p className="text-[11px] font-bold uppercase text-gray-400 flex items-center gap-1">
                        <TrendingDown size={13} className="text-red-600" /> Total Expense
                    </p>
                    <p className="text-2xl font-bold text-red-600 mt-1">
                        ₹ {summary.totalExpense.toLocaleString()}
                    </p>
                </div>
                <div className="bg-white border border-gray-100 rounded-2xl p-5 shadow-2xs">
                    <p className="text-[11px] font-bold uppercase text-gray-400">Net Balance</p>
                    <p className="text-2xl font-bold text-black mt-1">
                        ₹ {summary.balance.toLocaleString()}
                    </p>
                </div>
            </div>

            {/* Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => setTab("accounts")}
                        className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                            tab === "accounts"
                                ? "bg-black text-white"
                                : "bg-white border border-gray-200 text-gray-600"
                        }`}
                    >
                        Income &amp; Expense
                    </button>
                    <button
                        type="button"
                        onClick={() => setTab("subscriptions")}
                        className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                            tab === "subscriptions"
                                ? "bg-black text-white"
                                : "bg-white border border-gray-200 text-gray-600"
                        }`}
                    >
                        Monthly Subscriptions
                    </button>
                </div>

                {tab === "subscriptions" && (
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-gray-600">
                            Collected: <strong className="text-black">₹ {execCollected + secCollected}</strong>
                        </span>
                        <select
                            value={roleFilter}
                            onChange={(e) => setRoleFilter(e.target.value as any)}
                            className="border border-gray-200 rounded-xl px-3 py-1.5 text-xs font-semibold bg-white cursor-pointer"
                        >
                            <option value="ALL">All Members</option>
                            <option value="SECRETARIAT">Secretariat Only</option>
                            <option value="EXECUTIVE">Executive Only</option>
                        </select>
                        <select
                            value={subFilter}
                            onChange={(e) => setSubFilter(e.target.value as any)}
                            className="border border-gray-200 rounded-xl px-3 py-1.5 text-xs font-semibold bg-white cursor-pointer"
                        >
                            <option value="ALL">All Status</option>
                            <option value="PAID">Paid Only</option>
                            <option value="DUE">Due Only</option>
                        </select>
                        <input
                            type="month"
                            min="2027-01"
                            value={month}
                            onChange={(e) => setMonth(e.target.value < "2027-01" ? "2027-01" : e.target.value)}
                            className="border border-gray-200 rounded-xl px-3 py-1.5 text-xs font-semibold bg-white"
                        />
                        {(() => {
                            const filteredSubs = subscriptions.filter((s) => {
                                if (roleFilter === "SECRETARIAT" && !s.isSecretariat) return false;
                                const isPaidForRole =
                                    roleFilter === "SECRETARIAT"
                                        ? s.secPaid
                                        : roleFilter === "EXECUTIVE"
                                          ? s.execPaid
                                          : s.execPaid && (!s.isSecretariat || s.secPaid);
                                if (subFilter === "PAID") return isPaidForRole;
                                if (subFilter === "DUE") return !isPaidForRole;
                                return true;
                            });
                            const formatSubsText = () => {
                                const roleLabel =
                                    roleFilter === "SECRETARIAT"
                                        ? "Secretariat"
                                        : roleFilter === "EXECUTIVE"
                                          ? "Executive"
                                          : "All";
                                const statusLabel =
                                    subFilter === "ALL" ? "All" : subFilter === "PAID" ? "Paid" : "Due";
                                const header = `*Monthly Subscription - ${month} (${roleLabel} • ${statusLabel})*`;
                                const lines = filteredSubs.map((s, idx) => {
                                    if (roleFilter === "SECRETARIAT") {
                                        return `${idx + 1}. ${s.memberName} (Sec: ${s.secPaid ? "✅ Paid" : "❌ Due"})`;
                                    }
                                    if (roleFilter === "EXECUTIVE") {
                                        return `${idx + 1}. ${s.memberName} (Exec: ${s.execPaid ? "✅ Paid" : "❌ Due"})`;
                                    }
                                    const execStr = `Exec: ${s.execPaid ? "✅ Paid" : "❌ Due"}`;
                                    const secStr = s.isSecretariat ? ` | Sec: ${s.secPaid ? "✅ Paid" : "❌ Due"}` : "";
                                    return `${idx + 1}. ${s.memberName} (${execStr}${secStr})`;
                                });
                                return `${header}\n\n${lines.join("\n")}`;
                            };
                            return (
                                <>
                                    <button
                                        type="button"
                                        disabled={filteredSubs.length === 0}
                                        onClick={async () => {
                                            await navigator.clipboard.writeText(formatSubsText());
                                            setCopiedSubs(true);
                                            setTimeout(() => setCopiedSubs(false), 2000);
                                        }}
                                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-xs font-semibold text-gray-700 cursor-pointer disabled:opacity-40"
                                    >
                                        {copiedSubs ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                                        <span>{copiedSubs ? "Copied!" : "Copy"}</span>
                                    </button>
                                    <button
                                        type="button"
                                        disabled={filteredSubs.length === 0}
                                        onClick={() =>
                                            window.open(
                                                `https://wa.me/?text=${encodeURIComponent(formatSubsText())}`,
                                                "_blank",
                                                "noopener,noreferrer"
                                            )
                                        }
                                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-40"
                                    >
                                        <Share2 size={13} />
                                        <span>WhatsApp</span>
                                    </button>
                                </>
                            );
                        })()}
                    </div>
                )}
            </div>

            {loading ? (
                <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center text-gray-400 text-xs">
                    <Loader2 size={20} className="animate-spin mx-auto mb-2" />
                    Loading...
                </div>
            ) : tab === "accounts" ? (
                <div className="bg-white border border-gray-100 rounded-2xl shadow-2xs divide-y divide-gray-100">
                    {transactions.length === 0 ? (
                        <p className="p-10 text-center text-xs text-gray-400">No transactions yet.</p>
                    ) : (
                        transactions.map((t) => (
                            <div key={t.id} className="p-4 flex items-center justify-between gap-3 text-xs">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <span
                                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                t.type === "INCOME"
                                                    ? "bg-emerald-100 text-emerald-800"
                                                    : "bg-red-100 text-red-800"
                                            }`}
                                        >
                                            {t.type}
                                        </span>
                                        <span className="font-bold text-gray-900">{t.category}</span>
                                        <span className="text-gray-400">{t.date}</span>
                                    </div>
                                    {t.description && (
                                        <p className="text-gray-500 mt-0.5">{t.description}</p>
                                    )}
                                </div>
                                <div className="flex items-center gap-3">
                                    <span
                                        className={`font-bold text-sm ${
                                            t.type === "INCOME" ? "text-emerald-700" : "text-red-600"
                                        }`}
                                    >
                                        {t.type === "INCOME" ? "+" : "-"}₹ {t.amount.toLocaleString()}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => handleDeleteTx(t.id)}
                                        className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg cursor-pointer"
                                    >
                                        <Trash2 size={14} />
                                    </button>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            ) : (
                <div className="bg-white border border-gray-100 rounded-2xl shadow-2xs divide-y divide-gray-100">
                    {subscriptions
                        .filter((s) => {
                            if (roleFilter === "SECRETARIAT" && !s.isSecretariat) return false;
                            const isPaidForRole =
                                roleFilter === "SECRETARIAT"
                                    ? s.secPaid
                                    : roleFilter === "EXECUTIVE"
                                      ? s.execPaid
                                      : s.execPaid && (!s.isSecretariat || s.secPaid);
                            if (subFilter === "PAID") return isPaidForRole;
                            if (subFilter === "DUE") return !isPaidForRole;
                            return true;
                        })
                        .map((s) => (
                        <div key={s.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                            <div>
                                <p className="font-bold text-gray-900">{s.memberName}</p>
                                <p className="text-[11px] text-gray-500">
                                    {s.designation} • {s.mobile}
                                </p>
                            </div>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => toggleSub(s, "execPaid", !s.execPaid)}
                                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border font-bold cursor-pointer ${
                                        s.execPaid
                                            ? "bg-emerald-600 text-white border-emerald-600"
                                            : "bg-gray-50 text-gray-700 border-gray-200"
                                    }`}
                                >
                                    {s.execPaid && <Check size={12} />}
                                    <span>Exec ₹100</span>
                                </button>
                                {s.isSecretariat && (
                                    <button
                                        type="button"
                                        onClick={() => toggleSub(s, "secPaid", !s.secPaid)}
                                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border font-bold cursor-pointer ${
                                            s.secPaid
                                                ? "bg-emerald-600 text-white border-emerald-600"
                                                : "bg-gray-50 text-gray-700 border-gray-200"
                                        }`}
                                    >
                                        {s.secPaid && <Check size={12} />}
                                        <span>Sec ₹100</span>
                                    </button>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {showAdd && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
                    <div className="bg-white rounded-2xl border border-gray-200 shadow-2xl w-full max-w-md overflow-hidden">
                        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
                            <h3 className="text-sm font-bold text-gray-900">Add Transaction</h3>
                            <button type="button" onClick={() => setShowAdd(false)} className="p-1 text-gray-400 cursor-pointer">
                                <X size={16} />
                            </button>
                        </div>
                        <form onSubmit={handleAddTransaction} className="p-5 space-y-3 text-xs">
                            <div className="grid grid-cols-2 gap-2">
                                <select
                                    value={form.type}
                                    onChange={(e) => setForm({ ...form, type: e.target.value as any })}
                                    className="border border-gray-200 rounded-xl px-3 py-2.5 bg-white font-semibold"
                                >
                                    <option value="INCOME">Income (+)</option>
                                    <option value="EXPENSE">Expense (-)</option>
                                </select>
                                <input
                                    type="date"
                                    required
                                    value={form.date}
                                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                                    className="border border-gray-200 rounded-xl px-3 py-2.5"
                                />
                            </div>
                            <input
                                type="text"
                                required
                                value={form.category}
                                onChange={(e) => setForm({ ...form, category: e.target.value })}
                                placeholder="Category (e.g. Subscription, Program, Travel) *"
                                className="w-full border border-gray-200 rounded-xl px-3 py-2.5"
                            />
                            <div className="grid grid-cols-2 gap-2">
                                <input
                                    type="number"
                                    required
                                    min={1}
                                    value={form.amount}
                                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
                                    placeholder="Amount (₹) *"
                                    className="border border-gray-200 rounded-xl px-3 py-2.5"
                                />
                                <select
                                    value={form.paymentMode}
                                    onChange={(e) => setForm({ ...form, paymentMode: e.target.value })}
                                    className="border border-gray-200 rounded-xl px-3 py-2.5 bg-white"
                                >
                                    <option value="Cash">Cash</option>
                                    <option value="UPI">UPI</option>
                                    <option value="Bank">Bank</option>
                                </select>
                            </div>
                            <textarea
                                rows={2}
                                value={form.description}
                                onChange={(e) => setForm({ ...form, description: e.target.value })}
                                placeholder="Description / Remarks"
                                className="w-full border border-gray-200 rounded-xl p-3"
                            />
                            <button
                                type="submit"
                                disabled={saving}
                                className="w-full py-2.5 rounded-xl bg-black text-white font-bold cursor-pointer disabled:opacity-50"
                            >
                                {saving ? "Saving..." : "Save Transaction"}
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

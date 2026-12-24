"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Phone, Lock, Loader2, ArrowRight } from "lucide-react";

export default function AppLoginPage() {
    const router = useRouter();
    const [phone, setPhone] = useState("");
    const [pin, setPin] = useState("");
    const [requiresPin, setRequiresPin] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError("");
        setLoading(true);
        try {
            const res = await fetch("/api/app/login", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ phone, pin }),
            });
            const data = await res.json();
            if (!res.ok) {
                if (data.requiresPin) setRequiresPin(true);
                setError(data.error || "Login failed");
                return;
            }
            router.push("/app");
        } catch {
            setError("Network error. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-zinc-50 flex items-center justify-center p-4">
            <div className="w-full max-w-sm bg-white border border-gray-200 rounded-3xl p-6 shadow-sm space-y-6">
                <div className="text-center space-y-2">
                    <div className="w-12 h-12 rounded-2xl bg-black text-white flex items-center justify-center font-bold text-base mx-auto">
                        SSF
                    </div>
                    <h1 className="text-xl font-bold text-gray-900">Office Bearers App</h1>
                    <p className="text-xs text-gray-500">
                        Sign in with your registered mobile number
                    </p>
                </div>

                {error && (
                    <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                        {error}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-xs font-bold text-gray-700 mb-1.5">
                            Mobile Number *
                        </label>
                        <div className="relative">
                            <Phone
                                size={15}
                                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
                            />
                            <input
                                type="tel"
                                required
                                value={phone}
                                onChange={(e) => setPhone(e.target.value)}
                                placeholder="10-digit mobile number"
                                className="w-full border border-gray-200 rounded-xl pl-10 pr-3.5 py-3 text-sm focus:outline-none focus:border-black"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-gray-700 mb-1.5">
                            4-Digit PIN {requiresPin ? "*" : "(Optional on first login)"}
                        </label>
                        <div className="relative">
                            <Lock
                                size={15}
                                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
                            />
                            <input
                                type="password"
                                inputMode="numeric"
                                maxLength={4}
                                required={requiresPin}
                                value={pin}
                                onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
                                placeholder="••••"
                                className="w-full border border-gray-200 rounded-xl pl-10 pr-3.5 py-3 text-sm tracking-widest focus:outline-none focus:border-black"
                            />
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl bg-black hover:bg-zinc-800 text-white text-sm font-bold disabled:opacity-50 cursor-pointer"
                    >
                        {loading ? (
                            <>
                                <Loader2 size={16} className="animate-spin" />
                                <span>Signing in...</span>
                            </>
                        ) : (
                            <>
                                <span>Sign In</span>
                                <ArrowRight size={16} />
                            </>
                        )}
                    </button>
                </form>
            </div>
        </div>
    );
}

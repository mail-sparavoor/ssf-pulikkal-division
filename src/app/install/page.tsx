"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Download, Smartphone, Share, PlusSquare, CheckCircle2, ArrowRight } from "lucide-react";

export default function InstallAppPage() {
    const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
    const [isIOS, setIsIOS] = useState(false);
    const [isStandalone, setIsStandalone] = useState(false);
    const [installed, setInstalled] = useState(false);

    useEffect(() => {
        if ("serviceWorker" in navigator) {
            navigator.serviceWorker.register("/sw.js").catch(() => {});
        }

        const ua = window.navigator.userAgent.toLowerCase();
        setIsIOS(/iphone|ipad|ipod/.test(ua));
        setIsStandalone(
            window.matchMedia("(display-mode: standalone)").matches ||
                (window.navigator as any).standalone === true
        );

        const handler = (e: Event) => {
            e.preventDefault();
            setDeferredPrompt(e);
        };

        window.addEventListener("beforeinstallprompt", handler);
        window.addEventListener("appinstalled", () => {
            setInstalled(true);
            setDeferredPrompt(null);
        });

        return () => window.removeEventListener("beforeinstallprompt", handler);
    }, []);

    const handleInstall = async () => {
        if (!deferredPrompt) return;
        deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice?.outcome === "accepted") {
            setInstalled(true);
        }
        setDeferredPrompt(null);
    };

    return (
        <div className="min-h-screen bg-zinc-50 flex items-center justify-center p-4">
            <div className="w-full max-w-sm bg-white border border-gray-200 rounded-3xl p-6 shadow-sm space-y-6 text-center">
                <div className="w-16 h-16 rounded-2xl bg-black text-white flex items-center justify-center font-bold text-xl mx-auto">
                    SSF
                </div>

                <div className="space-y-1.5">
                    <h1 className="text-xl font-bold text-gray-900">SSF Pulikkal Division</h1>
                    <p className="text-xs text-gray-500">
                        Install the Office Bearers App on your phone&apos;s Home Screen for quick access and notifications.
                    </p>
                </div>

                {isStandalone || installed ? (
                    <div className="space-y-3">
                        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-semibold flex items-center justify-center gap-2">
                            <CheckCircle2 size={16} />
                            <span>App is installed!</span>
                        </div>
                        <Link
                            href="/app"
                            className="w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl bg-black text-white text-sm font-bold hover:bg-zinc-800"
                        >
                            <span>Open App</span>
                            <ArrowRight size={16} />
                        </Link>
                    </div>
                ) : deferredPrompt ? (
                    <button
                        type="button"
                        onClick={handleInstall}
                        className="w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl bg-black hover:bg-zinc-800 text-white text-sm font-bold cursor-pointer"
                    >
                        <Download size={18} />
                        <span>Install App</span>
                    </button>
                ) : isIOS ? (
                    <div className="bg-zinc-50 border border-zinc-200 rounded-2xl p-4 text-left space-y-2.5 text-xs text-gray-700">
                        <p className="font-bold text-gray-900 flex items-center gap-1.5">
                            <Smartphone size={15} /> Install on iPhone / iPad:
                        </p>
                        <p className="flex items-center gap-2">
                            <span className="w-5 h-5 rounded-full bg-black text-white text-[10px] font-bold flex items-center justify-center shrink-0">1</span>
                            <span>Tap the <Share size={13} className="inline mx-0.5" /> <strong>Share</strong> button in Safari.</span>
                        </p>
                        <p className="flex items-center gap-2">
                            <span className="w-5 h-5 rounded-full bg-black text-white text-[10px] font-bold flex items-center justify-center shrink-0">2</span>
                            <span>Tap <PlusSquare size={13} className="inline mx-0.5" /> <strong>Add to Home Screen</strong>.</span>
                        </p>
                    </div>
                ) : (
                    <div className="bg-zinc-50 border border-zinc-200 rounded-2xl p-4 text-left space-y-2 text-xs text-gray-600">
                        <p className="font-bold text-gray-900">How to Install:</p>
                        <p>
                            Open your browser menu (<strong>⋮</strong>) and tap{" "}
                            <strong>Install App</strong> or <strong>Add to Home screen</strong>.
                        </p>
                    </div>
                )}

                <Link
                    href="/app/login"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-gray-500 hover:text-black"
                >
                    <span>Continue in Browser</span>
                    <ArrowRight size={13} />
                </Link>
            </div>
        </div>
    );
}

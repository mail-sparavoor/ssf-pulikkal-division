"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Home, Calendar, MessageSquare, LogOut, Briefcase } from "lucide-react";

export default function AppShell({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    const router = useRouter();

    useEffect(() => {
        if ("serviceWorker" in navigator) {
            navigator.serviceWorker.register("/sw.js").catch(() => {});
        }
    }, []);

    const handleLogout = async () => {
        await fetch("/api/app/logout", { method: "POST" });
        router.push("/app/login");
    };

    const navItems = [
        { label: "Home", href: "/app", icon: Home, exact: true },
        { label: "Meetings", href: "/app/meetings", icon: Calendar, exact: false },
        { label: "Directorate", href: "/app/directorate", icon: Briefcase, exact: false },
        { label: "Feedback", href: "/app/feedback", icon: MessageSquare, exact: false },
    ];

    return (
        <div className="min-h-screen bg-zinc-50 flex flex-col max-w-md mx-auto border-x border-gray-100 shadow-xs">
            {/* Top Bar */}
            <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-gray-100 px-4 py-3 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-black text-white flex items-center justify-center font-bold text-xs">
                        SSF
                    </div>
                    <div>
                        <p className="text-xs font-bold text-gray-900 leading-tight">
                            SSF Pulikkal Division
                        </p>
                        <p className="text-[10px] text-gray-400">Office Bearers App</p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={handleLogout}
                    className="p-2 rounded-xl text-gray-400 hover:text-black hover:bg-gray-100 cursor-pointer"
                    title="Sign Out"
                >
                    <LogOut size={16} />
                </button>
            </header>

            {/* Main Content */}
            <main className="flex-1 p-4 pb-24 space-y-4">{children}</main>

            {/* Bottom Navigation */}
            <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md bg-white border-t border-gray-200 px-4 py-2 flex items-center justify-around z-30">
                {navItems.map((item) => {
                    const active = item.exact
                        ? pathname === item.href
                        : pathname.startsWith(item.href);
                    const Icon = item.icon;
                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            className={`flex flex-col items-center gap-1 px-4 py-1.5 rounded-xl text-[11px] font-semibold transition-colors ${
                                active ? "text-black" : "text-gray-400 hover:text-gray-700"
                            }`}
                        >
                            <Icon size={19} strokeWidth={active ? 2.4 : 1.8} />
                            <span>{item.label}</span>
                        </Link>
                    );
                })}
            </nav>
        </div>
    );
}

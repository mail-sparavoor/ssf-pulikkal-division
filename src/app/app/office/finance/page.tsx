"use client";

import Link from "next/link";
import AppShell from "@/components/app/AppShell";
import AdminFinancePage from "@/app/admin/finance/page";
import { ArrowLeft } from "lucide-react";

export default function AppOfficeFinancePage() {
    return (
        <AppShell>
            <Link href="/app" className="inline-flex items-center gap-1 text-xs font-semibold text-gray-500">
                <ArrowLeft size={14} /> Back
            </Link>
            <AdminFinancePage />
        </AppShell>
    );
}

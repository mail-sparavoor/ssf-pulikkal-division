import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getMemberSession } from "@/lib/memberAuth";

export const dynamic = "force-dynamic";

async function requirePresidentOrGenSec() {
    const session = await getMemberSession();
    if (!session) return null;
    const digits = (session.mobile || "").replace(/\D/g, "").slice(-10);
    if (!digits) return null;
    const role = await prisma.committeeMember.findFirst({
        where: { committeeType: "DIVISION", mobile: { contains: digits } },
    });
    if (!role) return null;
    const d = role.designation.trim().toLowerCase();
    if (d !== "president" && d !== "general secretary") return null;
    return session;
}

export async function GET(request: NextRequest) {
    const session = await requirePresidentOrGenSec();
    if (!session) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const committeeType = (searchParams.get("committeeType") || "DIVISION").toUpperCase();
    const sector = (searchParams.get("sector") || "").trim();
    const search = (searchParams.get("search") || "").trim().toLowerCase();

    const where: any = {};
    if (committeeType === "DIVISION" || committeeType === "SECTOR" || committeeType === "UNIT") {
        where.committeeType = committeeType;
    }
    if (sector && sector !== "ALL") {
        where.sector = sector;
    }

    let members = await prisma.committeeMember.findMany({
        where,
        orderBy: [{ sector: "asc" }, { unit: "asc" }, { name: "asc" }],
    });

    if (search) {
        members = members.filter(
            (m) =>
                m.name.toLowerCase().includes(search) ||
                m.mobile.toLowerCase().includes(search) ||
                m.designation.toLowerCase().includes(search)
        );
    }

    return NextResponse.json({ members });
}

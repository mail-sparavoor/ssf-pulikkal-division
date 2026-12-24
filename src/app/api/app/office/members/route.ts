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
    const search = (searchParams.get("search") || "").trim();
    const sector = (searchParams.get("sector") || "").trim();
    const page = Math.max(1, Number(searchParams.get("page") || "1"));
    const limit = 40;

    const where: any = {};
    if (sector) where.sector = sector;
    if (search) {
        where.OR = [
            { name: { contains: search } },
            { mobile: { contains: search } },
            { unit: { contains: search } },
        ];
    }

    const [members, total, sectorsRaw] = await Promise.all([
        prisma.member.findMany({
            where,
            select: { id: true, name: true, mobile: true, sector: true, unit: true },
            orderBy: { name: "asc" },
            skip: (page - 1) * limit,
            take: limit,
        }),
        prisma.member.count({ where }),
        prisma.member.findMany({
            where: { sector: { not: null } },
            select: { sector: true },
            distinct: ["sector"],
            orderBy: { sector: "asc" },
        }),
    ]);

    return NextResponse.json({
        members,
        total,
        page,
        totalPages: Math.max(1, Math.ceil(total / limit)),
        sectors: sectorsRaw.map((s) => s.sector).filter(Boolean),
    });
}

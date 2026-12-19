import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getPortalSession } from "@/lib/portalAuth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
    try {
        const session = await getPortalSession();
        if (!session || session.type === "UNIT") {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const { searchParams } = new URL(request.url);
        const page = Math.max(1, Number(searchParams.get("page") || "1"));
        const limit = Math.min(100, Math.max(10, Number(searchParams.get("limit") || "50")));
        const search = (searchParams.get("search") || "").trim();
        const requestedSector = (searchParams.get("sector") || "").trim();
        const unit = (searchParams.get("unit") || "").trim();

        const where: any = {};

        // Sector portal users are scoped to their own sector
        const effectiveSector =
            session.type === "SECTOR" ? session.sectorName || "" : requestedSector;

        if (effectiveSector) where.sector = effectiveSector;
        if (unit) where.unit = unit;

        if (search) {
            where.OR = [
                { name: { contains: search } },
                { mobile: { contains: search } },
                { slNo: { contains: search } },
                { unit: { contains: search } },
                { institution: { contains: search } },
                { course: { contains: search } },
                { job: { contains: search } },
            ];
        }

        const [members, total, sectorsRaw, unitsRaw] = await Promise.all([
            prisma.member.findMany({
                where,
                orderBy: { createdAt: "asc" },
                skip: (page - 1) * limit,
                take: limit,
            }),
            prisma.member.count({ where }),
            session.type === "DIVISION"
                ? prisma.member.findMany({
                      where: { sector: { not: null } },
                      select: { sector: true },
                      distinct: ["sector"],
                      orderBy: { sector: "asc" },
                  })
                : Promise.resolve([]),
            prisma.member.findMany({
                where: {
                    unit: { not: null },
                    ...(effectiveSector ? { sector: effectiveSector } : {}),
                },
                select: { unit: true },
                distinct: ["unit"],
                orderBy: { unit: "asc" },
            }),
        ]);

        return NextResponse.json({
            members,
            total,
            page,
            totalPages: Math.max(1, Math.ceil(total / limit)),
            filters: {
                sectors: sectorsRaw.map((r) => r.sector).filter(Boolean),
                units: unitsRaw.map((r) => r.unit).filter(Boolean),
            },
        });
    } catch (error) {
        console.error("Failed to fetch portal members:", error);
        return NextResponse.json({ error: "Failed to fetch members" }, { status: 500 });
    }
}

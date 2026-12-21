import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getPortalSession } from "@/lib/portalAuth";

const DESIGNATION_ORDER = [
    "president",
    "general secretary",
    "executive secretary",
    "qd",
    "gd",
    "smile",
    "wefi",
    "smart",
    "pr (pr and kalalayam)",
    "secretariat member",
    "executive member",
];

function getDesignationRank(designation: string): number {
    const lower = designation.trim().toLowerCase();
    if (lower === "executive member") {
        return DESIGNATION_ORDER.length + 1;
    }
    const idx = DESIGNATION_ORDER.indexOf(lower);
    return idx === -1 ? DESIGNATION_ORDER.length : idx;
}

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
    try {
        const session = await getPortalSession();
        if (!session || session.type === "UNIT") {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const { searchParams } = new URL(request.url);
        const requestedType = (searchParams.get("committeeType") || "SECTOR").toUpperCase();
        const requestedSector = (searchParams.get("sector") || "").trim();
        const unit = (searchParams.get("unit") || "").trim();
        const designation = (searchParams.get("designation") || "").trim();
        const search = (searchParams.get("search") || "").trim().toLowerCase();

        // Sector users can only view SECTOR and UNIT committees for their own sector
        const committeeType =
            session.type === "SECTOR" && requestedType === "DIVISION"
                ? "SECTOR"
                : requestedType;

        const where: any = {};
        if (committeeType === "DIVISION" || committeeType === "SECTOR" || committeeType === "UNIT") {
            where.committeeType = committeeType;
        }

        if (session.type === "SECTOR") {
            where.sector = session.sectorName || "";
        } else if (requestedSector && requestedSector !== "ALL") {
            where.sector = requestedSector;
        }

        if (unit && unit !== "ALL") {
            where.unit = unit;
        }
        if (designation && designation !== "ALL" && designation !== "__EXECUTIVE__" && designation !== "__SECRETARIAT__") {
            where.designation = designation;
        }

        let members = await prisma.committeeMember.findMany({
            where,
            orderBy: [{ sector: "asc" }, { unit: "asc" }, { createdAt: "asc" }],
        });

        if (designation === "__SECRETARIAT__") {
            members = members.filter(
                (m) => m.designation.trim().toLowerCase() !== "executive member"
            );
        }

        if (search) {
            members = members.filter(
                (m) =>
                    m.name.toLowerCase().includes(search) ||
                    m.mobile.toLowerCase().includes(search) ||
                    m.sector.toLowerCase().includes(search) ||
                    (m.unit && m.unit.toLowerCase().includes(search)) ||
                    m.designation.toLowerCase().includes(search)
            );
        }

        members.sort((a, b) => {
            const rankDiff = getDesignationRank(a.designation) - getDesignationRank(b.designation);
            if (rankDiff !== 0) return rankDiff;
            return a.name.localeCompare(b.name);
        });

        const distinctDesigs = await prisma.committeeMember.findMany({
            where: committeeType === "DIVISION" || committeeType === "SECTOR" || committeeType === "UNIT" ? { committeeType } : {},
            select: { designation: true },
            distinct: ["designation"],
            orderBy: { designation: "asc" },
        });

        return NextResponse.json({
            members,
            availableDesignations: distinctDesigs.map((d) => d.designation).filter(Boolean),
            sessionType: session.type,
            sectorName: session.sectorName,
        });
    } catch (error: any) {
        console.error("Failed to fetch portal committee:", error);
        return NextResponse.json(
            { error: error?.message || "Failed to fetch committee" },
            { status: 500 }
        );
    }
}

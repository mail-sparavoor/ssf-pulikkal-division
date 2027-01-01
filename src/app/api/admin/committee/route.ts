import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic";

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

function isSecretariatDesignation(designation: string): boolean {
    return designation.trim().toLowerCase() === "secretariat member";
}

export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const committeeType = (searchParams.get("committeeType") || "ALL").toUpperCase();
        const sector = (searchParams.get("sector") || "").trim();
        const unit = (searchParams.get("unit") || "").trim();
        const designation = (searchParams.get("designation") || "").trim();
        const search = (searchParams.get("search") || "").trim().toLowerCase();

        const where: any = {};
        if (committeeType === "DIVISION" || committeeType === "SECTOR" || committeeType === "UNIT" || committeeType === "SO") {
            where.committeeType = committeeType;
        }
        if (sector && sector !== "ALL") {
            where.sector = sector;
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
        });
    } catch (error: any) {
        console.error("Failed to fetch committee members:", error);
        return NextResponse.json(
            { error: error?.message || "Failed to fetch committee members" },
            { status: 500 }
        );
    }
}

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const rawType = typeof body?.committeeType === "string" ? body.committeeType.toUpperCase() : "SECTOR";
        const committeeType =
            rawType === "DIVISION" ? "DIVISION" : rawType === "UNIT" ? "UNIT" : rawType === "SO" ? "SO" : "SECTOR";
        const name = typeof body?.name === "string" ? body.name.trim() : "";
        const mobile = typeof body?.mobile === "string" ? body.mobile.trim() : "";
        const sector =
            committeeType === "DIVISION"
                ? (typeof body?.sector === "string" && body.sector.trim()) || "Pulikkal Division"
                : typeof body?.sector === "string"
                  ? body.sector.trim()
                  : "";
        const unit =
            committeeType === "UNIT" && typeof body?.unit === "string"
                ? body.unit.trim() || null
                : null;
        const designation =
            typeof body?.designation === "string" ? body.designation.trim() : "";

        if (!name || !mobile || !sector || !designation) {
            return NextResponse.json(
                { error: "Name, Mobile Number, Sector, and Designation are required" },
                { status: 400 }
            );
        }
        if (committeeType === "UNIT" && !unit) {
            return NextResponse.json(
                { error: "Unit is required for Unit Committee" },
                { status: 400 }
            );
        }

        // Enforce max 3 Secretariat Members, unlimited Executive Members, max 1 for all other designations
        const isExec = designation.trim().toLowerCase() === "executive member";
        const normalizedDesig = isSecretariatDesignation(designation)
            ? "Secretariat Member"
            : isExec
              ? "Executive Member"
              : designation;
        const maxAllowed = isExec ? Infinity : isSecretariatDesignation(designation) ? 3 : 1;
        if (Number.isFinite(maxAllowed)) {
            const existingCount = await prisma.committeeMember.count({
                where: {
                    committeeType,
                    sector,
                    ...(committeeType === "UNIT" ? { unit } : {}),
                    designation: normalizedDesig,
                },
            });
            if (existingCount >= maxAllowed) {
                return NextResponse.json(
                    {
                        error: `Maximum ${maxAllowed} ${normalizedDesig}${
                            maxAllowed > 1 ? "s" : ""
                        } allowed for ${
                            committeeType === "UNIT"
                                ? `${unit} (${sector})`
                                : committeeType === "DIVISION"
                                  ? "Division Committee"
                                  : `${sector} Sector`
                        }.`,
                    },
                    { status: 400 }
                );
            }
        }

        const member = await prisma.committeeMember.create({
            data: {
                committeeType,
                name,
                mobile,
                sector,
                unit,
                designation: isSecretariatDesignation(designation)
                    ? "Secretariat Member"
                    : designation,
            },
        });

        return NextResponse.json({ success: true, member }, { status: 201 });
    } catch (error: any) {
        console.error("Failed to create committee member:", error);
        return NextResponse.json(
            { error: error?.message || "Failed to create committee member" },
            { status: 500 }
        );
    }
}

export async function DELETE(request: NextRequest) {
    try {
        const body = await request.json();
        const ids = Array.isArray(body?.ids)
            ? body.ids.filter((id: unknown) => typeof id === "string" && id.trim())
            : [];

        if (ids.length === 0) {
            return NextResponse.json({ error: "No IDs provided" }, { status: 400 });
        }

        const res = await prisma.committeeMember.deleteMany({
            where: { id: { in: ids } },
        });

        return NextResponse.json({ success: true, deleted: res.count });
    } catch (error: any) {
        console.error("Failed to bulk delete committee members:", error);
        return NextResponse.json(
            { error: error?.message || "Failed to delete selected members" },
            { status: 500 }
        );
    }
}

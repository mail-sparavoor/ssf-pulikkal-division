import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic";

function isSecretariatDesignation(designation: string): boolean {
    return designation.trim().toLowerCase() === "secretariat member";
}

export async function PUT(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const body = await request.json();

        const existing = await prisma.committeeMember.findUnique({ where: { id } });
        if (!existing) {
            return NextResponse.json({ error: "Committee member not found" }, { status: 404 });
        }

        const rawType =
            typeof body?.committeeType === "string"
                ? body.committeeType.toUpperCase()
                : existing.committeeType;
        const committeeType =
            rawType === "DIVISION" ? "DIVISION" : rawType === "UNIT" ? "UNIT" : rawType === "SO" ? "SO" : "SECTOR";
        const name = typeof body?.name === "string" ? body.name.trim() : existing.name;
        const mobile = typeof body?.mobile === "string" ? body.mobile.trim() : existing.mobile;
        const sector = typeof body?.sector === "string" ? body.sector.trim() : existing.sector;
        const unit =
            committeeType === "UNIT"
                ? typeof body?.unit === "string"
                    ? body.unit.trim() || null
                    : existing.unit
                : null;
        const designation =
            typeof body?.designation === "string"
                ? body.designation.trim()
                : existing.designation;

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
                    id: { not: id },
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

        const updated = await prisma.committeeMember.update({
            where: { id },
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

        return NextResponse.json({ success: true, member: updated });
    } catch (error: any) {
        console.error("Failed to update committee member:", error);
        return NextResponse.json(
            { error: error?.message || "Failed to update committee member" },
            { status: 500 }
        );
    }
}

export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        await prisma.committeeMember.delete({ where: { id } });
        return NextResponse.json({ success: true });
    } catch (error: any) {
        console.error("Failed to delete committee member:", error);
        return NextResponse.json(
            { error: error?.message || "Failed to delete committee member" },
            { status: 500 }
        );
    }
}

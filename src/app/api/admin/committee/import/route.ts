import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic";

function isSecretariatDesignation(designation: string): boolean {
    return designation.trim().toLowerCase() === "secretariat member";
}

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const rows = Array.isArray(body?.rows) ? body.rows : [];
        const rawDefault =
            typeof body?.committeeType === "string" ? body.committeeType.toUpperCase() : "SECTOR";
        const defaultType =
            rawDefault === "DIVISION" ? "DIVISION" : rawDefault === "UNIT" ? "UNIT" : "SECTOR";

        if (rows.length === 0) {
            return NextResponse.json({ error: "No rows provided" }, { status: 400 });
        }

        let created = 0;
        let skipped = 0;
        const errors: string[] = [];

        for (let i = 0; i < rows.length; i++) {
            const r = rows[i];
            const rawRowType =
                typeof r?.committeeType === "string" ? r.committeeType.toUpperCase() : defaultType;
            const committeeType =
                rawRowType === "DIVISION" ? "DIVISION" : rawRowType === "UNIT" ? "UNIT" : "SECTOR";
            const name = typeof r?.name === "string" ? r.name.trim() : "";
            const mobile = typeof r?.mobile === "string" ? r.mobile.trim() : String(r?.mobile || "").trim();
            const sector =
                committeeType === "DIVISION"
                    ? (typeof r?.sector === "string" && r.sector.trim()) || "Pulikkal Division"
                    : typeof r?.sector === "string"
                      ? r.sector.trim()
                      : "";
            const unit =
                committeeType === "UNIT" && typeof r?.unit === "string"
                    ? r.unit.trim() || null
                    : null;
            const designation = typeof r?.designation === "string" ? r.designation.trim() : "";

            if (!name || !mobile || !sector || !designation) {
                skipped++;
                continue;
            }
            if (committeeType === "UNIT" && !unit) {
                skipped++;
                continue;
            }

            const isExec = designation.trim().toLowerCase() === "executive member";
            const normalizedDesig = isSecretariatDesignation(designation)
                ? "Secretariat Member"
                : isExec
                  ? "Executive Member"
                  : designation;
            const maxAllowed = isExec ? Infinity : isSecretariatDesignation(designation) ? 3 : 1;
            if (Number.isFinite(maxAllowed)) {
                const count = await prisma.committeeMember.count({
                    where: {
                        committeeType,
                        sector,
                        ...(committeeType === "UNIT" ? { unit } : {}),
                        designation: normalizedDesig,
                    },
                });
                if (count >= maxAllowed) {
                    skipped++;
                    errors.push(
                        `Row ${i + 1} (${name}): Max ${maxAllowed} ${normalizedDesig}${
                            maxAllowed > 1 ? "s" : ""
                        } reached for ${
                            committeeType === "UNIT"
                                ? `${unit} (${sector})`
                                : committeeType === "DIVISION"
                                  ? "Division Committee"
                                  : sector
                        }`
                    );
                    continue;
                }
            }

            await prisma.committeeMember.create({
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
            created++;
        }

        return NextResponse.json({
            success: true,
            created,
            skipped,
            errors: errors.slice(0, 10),
        });
    } catch (error: any) {
        console.error("Failed to import committee members:", error);
        return NextResponse.json(
            { error: error?.message || "Failed to import committee members" },
            { status: 500 }
        );
    }
}

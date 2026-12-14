import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const body = await request.json();
        const targetUnitId = typeof body?.targetUnitId === "string" ? body.targetUnitId.trim() : "";

        if (!targetUnitId) {
            return NextResponse.json(
                { error: "Target unit is required" },
                { status: 400 }
            );
        }

        const existingMember = await prisma.member.findUnique({
            where: { id },
        });

        if (!existingMember) {
            return NextResponse.json({ error: "Member not found" }, { status: 404 });
        }

        const targetUnit = await prisma.unit.findUnique({
            where: { id: targetUnitId },
            include: { sector: true },
        });

        if (!targetUnit) {
            return NextResponse.json(
                { error: "Target unit not found" },
                { status: 404 }
            );
        }

        const updatedMember = await prisma.$transaction(async (tx) => {
            const member = await tx.member.update({
                where: { id: existingMember.id },
                data: {
                    unit: targetUnit.name,
                    sector: targetUnit.sector.name,
                },
            });

            // Also update matching Councillor if this member is a councillor
            if (existingMember.mobile) {
                const normMobile = existingMember.mobile.replace(/\D/g, "").slice(-10);
                if (normMobile.length === 10) {
                    await tx.councillor.updateMany({
                        where: { mobile: normMobile },
                        data: {
                            unit: targetUnit.name,
                            sector: targetUnit.sector.name,
                        },
                    });
                }
            }

            return member;
        });

        return NextResponse.json({
            success: true,
            member: updatedMember,
        });
    } catch (error: any) {
        console.error("Failed to transfer member:", error);
        return NextResponse.json(
            { error: error.message || "Failed to transfer member" },
            { status: 500 }
        );
    }
}

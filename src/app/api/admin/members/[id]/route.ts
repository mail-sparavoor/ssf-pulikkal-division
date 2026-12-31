import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function PUT(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const body = await request.json();

        const existing = await prisma.member.findUnique({ where: { id } });
        if (!existing) {
            return NextResponse.json({ error: "Member not found" }, { status: 404 });
        }

        const name = typeof body?.name === "string" ? body.name.trim() : "";
        if (!name) {
            return NextResponse.json({ error: "Name is required" }, { status: 400 });
        }

        const clean = (val: unknown) =>
            typeof val === "string" && val.trim() ? val.trim() : null;

        const newMobile = clean(body?.mobile);
        const newSector = clean(body?.sector);
        const newUnit = clean(body?.unit);
        const oldDigits = (existing.mobile || "").replace(/\D/g, "").slice(-10);
        const newDigits = (newMobile || "").replace(/\D/g, "").slice(-10);

        const updated = await prisma.$transaction(async (tx) => {
            const member = await tx.member.update({
                where: { id },
                data: {
                    name,
                    slNo: clean(body?.slNo),
                    mobile: newMobile,
                    dob: clean(body?.dob),
                    age: clean(body?.age),
                    sector: newSector,
                    unit: newUnit,
                    educationType: clean(body?.educationType),
                    course: clean(body?.course),
                    institution: clean(body?.institution),
                    job: clean(body?.job),
                    jobLocation: clean(body?.jobLocation),
                    jobPlace: clean(body?.jobPlace),
                },
            });

            if (oldDigits.length >= 7) {
                // Propagate to CommitteeMember
                await tx.committeeMember.updateMany({
                    where: { mobile: { contains: oldDigits } },
                    data: {
                        name,
                        ...(newMobile ? { mobile: newMobile } : {}),
                        ...(newSector ? { sector: newSector } : {}),
                        ...(newUnit ? { unit: newUnit } : {}),
                    },
                });

                // Propagate to Councillor
                await tx.councillor.updateMany({
                    where: { mobile: { contains: oldDigits } },
                    data: {
                        name,
                        ...(newDigits ? { mobile: newDigits } : {}),
                        ...(newSector ? { sector: newSector } : {}),
                        ...(newUnit ? { unit: newUnit } : {}),
                    },
                });

                // Propagate to DirectorateMember
                await tx.directorateMember.updateMany({
                    where: { mobile: { contains: oldDigits } },
                    data: {
                        name,
                        ...(newMobile ? { mobile: newMobile } : {}),
                    },
                });

                // Propagate to MeetingAttendance
                await tx.meetingAttendance.updateMany({
                    where: { mobile: { contains: oldDigits } },
                    data: {
                        name,
                        ...(newMobile ? { mobile: newMobile } : {}),
                        ...(newSector ? { sector: newSector } : {}),
                    },
                });
            }

            return member;
        });

        return NextResponse.json({ success: true, member: updated });
    } catch (error: any) {
        console.error("Failed to update member:", error);
        return NextResponse.json(
            { error: error?.message || "Failed to update member" },
            { status: 500 }
        );
    }
}

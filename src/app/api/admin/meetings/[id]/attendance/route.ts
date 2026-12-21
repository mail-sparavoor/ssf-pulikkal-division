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
        const records = Array.isArray(body?.records) ? body.records : [];

        const meeting = await prisma.meeting.findUnique({ where: { id } });
        if (!meeting) {
            return NextResponse.json({ error: "Meeting not found" }, { status: 404 });
        }

        await prisma.$transaction(async (tx) => {
            await tx.meetingAttendance.deleteMany({ where: { meetingId: id } });
            if (records.length > 0) {
                await tx.meetingAttendance.createMany({
                    data: records.map((r: any) => ({
                        meetingId: id,
                        committeeMemberId: r.committeeMemberId || null,
                        name: String(r.name || "").trim(),
                        mobile: r.mobile ? String(r.mobile).trim() : null,
                        designation: r.designation ? String(r.designation).trim() : null,
                        sector: r.sector ? String(r.sector).trim() : null,
                        status: r.status === "ABSENT" ? "ABSENT" : "PRESENT",
                    })),
                });
            }
        });

        return NextResponse.json({ success: true, count: records.length });
    } catch (error: any) {
        console.error("Failed to save attendance:", error);
        return NextResponse.json(
            { error: error?.message || "Failed to save attendance" },
            { status: 500 }
        );
    }
}

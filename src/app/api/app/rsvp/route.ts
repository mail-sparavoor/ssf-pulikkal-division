import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getMemberSession } from "@/lib/memberAuth";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
    const session = await getMemberSession();
    if (!session) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
        const body = await request.json();
        const meetingId = typeof body?.meetingId === "string" ? body.meetingId.trim() : "";
        const status = body?.status === "ABSENT" ? "ABSENT" : "PRESENT";

        if (!meetingId) {
            return NextResponse.json({ error: "Meeting ID is required" }, { status: 400 });
        }

        const meeting = await prisma.meeting.findUnique({ where: { id: meetingId } });
        if (!meeting) {
            return NextResponse.json({ error: "Meeting not found" }, { status: 404 });
        }

        const digits = (session.mobile || "").replace(/\D/g, "").slice(-10);

        const existingList = await prisma.meetingAttendance.findMany({
            where: { meetingId },
        });

        const existing = existingList.find((a) => {
            const aDigits = (a.mobile || "").replace(/\D/g, "").slice(-10);
            if (digits && aDigits && digits === aDigits) return true;
            return a.name.trim().toLowerCase() === session.name.trim().toLowerCase();
        });

        if (existing) {
            await prisma.meetingAttendance.update({
                where: { id: existing.id },
                data: { status },
            });
        } else {
            const committee = digits
                ? await prisma.committeeMember.findFirst({
                      where: { mobile: { contains: digits } },
                  })
                : null;

            await prisma.meetingAttendance.create({
                data: {
                    meetingId,
                    committeeMemberId: committee?.id || null,
                    name: session.name,
                    mobile: session.mobile,
                    designation: committee?.designation || null,
                    sector: committee?.sector || session.sector || null,
                    status,
                },
            });
        }

        return NextResponse.json({ success: true, status });
    } catch (error: any) {
        console.error("RSVP error:", error);
        return NextResponse.json(
            { error: error?.message || "Failed to update RSVP" },
            { status: 500 }
        );
    }
}

import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getMemberSession } from "@/lib/memberAuth";
import { broadcastPush } from "@/lib/webPush";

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

export async function POST(request: NextRequest) {
    const session = await requirePresidentOrGenSec();
    if (!session) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
        const body = await request.json();
        const name = typeof body?.name === "string" ? body.name.trim() : "";
        const meetingType = typeof body?.meetingType === "string" ? body.meetingType.trim() : "Secretariat";
        const date = typeof body?.date === "string" ? body.date.trim() : "";
        const time = typeof body?.time === "string" ? body.time.trim() : "";
        const location = typeof body?.location === "string" ? body.location.trim() : "";
        const agendas = Array.isArray(body?.agendas) ? body.agendas : [];

        if (!name || !date || !time || !location) {
            return NextResponse.json(
                { error: "Name, Date, Time, and Location are required" },
                { status: 400 }
            );
        }

        const meeting = await prisma.meeting.create({
            data: {
                name,
                meetingType,
                date,
                time,
                location,
                agendas: JSON.stringify(agendas),
            },
        });

        return NextResponse.json({ success: true, meeting }, { status: 201 });
    } catch (error: any) {
        return NextResponse.json(
            { error: error?.message || "Failed to schedule meeting" },
            { status: 500 }
        );
    }
}

export async function PUT(request: NextRequest) {
    const session = await requirePresidentOrGenSec();
    if (!session) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
        const body = await request.json();
        const meetingId = typeof body?.meetingId === "string" ? body.meetingId.trim() : "";
        if (!meetingId) {
            return NextResponse.json({ error: "Meeting ID is required" }, { status: 400 });
        }

        const meeting = await prisma.meeting.findUnique({ where: { id: meetingId } });
        if (!meeting) {
            return NextResponse.json({ error: "Meeting not found" }, { status: 404 });
        }

        const result = await broadcastPush({
            title: `Reminder: ${meeting.name}`,
            body: `${meeting.date} • ${meeting.time} at ${meeting.location}`,
            url: `/app/meetings/${meeting.id}`,
        });

        return NextResponse.json({ success: true, ...result });
    } catch (error: any) {
        return NextResponse.json(
            { error: error?.message || "Failed to send reminder" },
            { status: 500 }
        );
    }
}

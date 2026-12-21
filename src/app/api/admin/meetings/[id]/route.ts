import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const meeting = await prisma.meeting.findUnique({
            where: { id },
            include: {
                attendances: {
                    orderBy: { createdAt: "asc" },
                },
            },
        });

        if (!meeting) {
            return NextResponse.json({ error: "Meeting not found" }, { status: 404 });
        }

        let parsedAgendas = [];
        try {
            parsedAgendas = JSON.parse(meeting.agendas || "[]");
        } catch {
            parsedAgendas = [];
        }

        return NextResponse.json({
            meeting: {
                ...meeting,
                agendas: parsedAgendas,
            },
        });
    } catch (error: any) {
        console.error("Failed to fetch meeting:", error);
        return NextResponse.json(
            { error: error?.message || "Failed to fetch meeting" },
            { status: 500 }
        );
    }
}

export async function PUT(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const body = await request.json();
        const name = typeof body?.name === "string" ? body.name.trim() : "";
        const meetingType = typeof body?.meetingType === "string" ? body.meetingType.trim() : "";
        const date = typeof body?.date === "string" ? body.date.trim() : "";
        const time = typeof body?.time === "string" ? body.time.trim() : "";
        const location = typeof body?.location === "string" ? body.location.trim() : "";
        const agendas = Array.isArray(body?.agendas) ? body.agendas : [];

        if (!name || !meetingType || !date || !time || !location) {
            return NextResponse.json(
                { error: "Meeting Name, Type, Date, Time, and Location are required" },
                { status: 400 }
            );
        }

        const updated = await prisma.meeting.update({
            where: { id },
            data: {
                name,
                meetingType,
                date,
                time,
                location,
                agendas: JSON.stringify(agendas),
            },
        });

        return NextResponse.json({ success: true, meeting: updated });
    } catch (error: any) {
        console.error("Failed to update meeting:", error);
        return NextResponse.json(
            { error: error?.message || "Failed to update meeting" },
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
        await prisma.meeting.delete({ where: { id } });
        return NextResponse.json({ success: true });
    } catch (error: any) {
        console.error("Failed to delete meeting:", error);
        return NextResponse.json(
            { error: error?.message || "Failed to delete meeting" },
            { status: 500 }
        );
    }
}

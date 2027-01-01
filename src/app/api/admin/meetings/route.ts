import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
    try {
        const meetings = await prisma.meeting.findMany({
            orderBy: [{ date: "desc" }, { createdAt: "desc" }],
            include: {
                attendances: {
                    select: { status: true },
                },
            },
        });

        const formatted = meetings.map((m) => {
            let parsedAgendas = [];
            try {
                parsedAgendas = JSON.parse(m.agendas || "[]");
            } catch {
                parsedAgendas = [];
            }
            const presentCount = m.attendances.filter((a) => a.status === "PRESENT").length;
            const absentCount = m.attendances.filter((a) => a.status === "ABSENT").length;

            return {
                id: m.id,
                name: m.name,
                meetingType: m.meetingType,
                date: m.date,
                time: m.time,
                location: m.location,
                agendas: parsedAgendas,
                createdAt: m.createdAt,
                attendanceStats: {
                    total: m.attendances.length,
                    present: presentCount,
                    absent: absentCount,
                },
            };
        });

        return NextResponse.json({ meetings: formatted });
    } catch (error: any) {
        console.error("Failed to fetch meetings:", error);
        return NextResponse.json(
            { error: error?.message || "Failed to fetch meetings" },
            { status: 500 }
        );
    }
}

export async function POST(request: NextRequest) {
    try {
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
        console.error("Failed to create meeting:", error);
        return NextResponse.json(
            { error: error?.message || "Failed to create meeting" },
            { status: 500 }
        );
    }
}

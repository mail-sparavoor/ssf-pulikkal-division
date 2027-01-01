import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getMemberSession } from "@/lib/memberAuth";

export const dynamic = "force-dynamic";

async function getSecretariatContext() {
    const session = await getMemberSession();
    if (!session) return null;
    const digits = (session.mobile || "").replace(/\D/g, "").slice(-10);
    if (!digits) return null;

    const divRole = await prisma.committeeMember.findFirst({
        where: { committeeType: "DIVISION", mobile: { contains: digits } },
    });
    if (!divRole) return null;

    const desig = divRole.designation.trim().toLowerCase();
    if (desig === "executive member") return null;

    return {
        session,
        canEdit: desig === "executive secretary",
    };
}

export async function GET(request: NextRequest) {
    const ctx = await getSecretariatContext();
    if (!ctx) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const month = (searchParams.get("month") || new Date().toISOString().slice(0, 7)).trim();

    const [chartItems, meetings] = await Promise.all([
        prisma.monthlyChartItem.findMany({
            where: { month },
            orderBy: [{ date: "asc" }, { createdAt: "asc" }],
        }),
        prisma.meeting.findMany({
            where: { date: { startsWith: month } },
            orderBy: [{ date: "asc" }, { createdAt: "asc" }],
        }),
    ]);

    const meetingItems = meetings.map((m) => ({
        id: `meeting-${m.id}`,
        month,
        date: m.date,
        title: m.name,
        itemType: "Meeting",
        portfolio: m.meetingType,
        time: m.time,
        location: m.location,
        notes: null,
        status: "Planned" as const,
        isFromMeetings: true,
    }));

    const items = [...chartItems, ...meetingItems].sort((a, b) =>
        a.date.localeCompare(b.date)
    );

    return NextResponse.json({ items, canEdit: ctx.canEdit });
}

export async function POST(request: NextRequest) {
    const ctx = await getSecretariatContext();
    if (!ctx || !ctx.canEdit) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const date = typeof body?.date === "string" ? body.date.trim() : "";
    const title = typeof body?.title === "string" ? body.title.trim() : "";
    const itemType = typeof body?.itemType === "string" ? body.itemType.trim() : "Program";
    const portfolio = typeof body?.portfolio === "string" ? body.portfolio.trim() || null : null;
    const time = typeof body?.time === "string" ? body.time.trim() || null : null;
    const location = typeof body?.location === "string" ? body.location.trim() || null : null;
    const notes = typeof body?.notes === "string" ? body.notes.trim() || null : null;

    if (!date || !title) {
        return NextResponse.json({ error: "Date and Title are required" }, { status: 400 });
    }

    const created = await prisma.monthlyChartItem.create({
        data: {
            month: date.slice(0, 7),
            date,
            title,
            itemType,
            portfolio,
            time,
            location,
            notes,
            status: "Planned",
        },
    });

    return NextResponse.json({ success: true, item: created }, { status: 201 });
}

export async function PUT(request: NextRequest) {
    const ctx = await getSecretariatContext();
    if (!ctx || !ctx.canEdit) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const id = typeof body?.id === "string" ? body.id.trim() : "";
    if (!id) {
        return NextResponse.json({ error: "ID is required" }, { status: 400 });
    }

    const data: any = {};
    if (typeof body?.date === "string" && body.date.trim()) {
        data.date = body.date.trim();
        data.month = body.date.trim().slice(0, 7);
    }
    if (typeof body?.title === "string" && body.title.trim()) data.title = body.title.trim();
    if (typeof body?.itemType === "string") data.itemType = body.itemType.trim();
    if (typeof body?.portfolio === "string") data.portfolio = body.portfolio.trim() || null;
    if (typeof body?.time === "string") data.time = body.time.trim() || null;
    if (typeof body?.location === "string") data.location = body.location.trim() || null;
    if (typeof body?.notes === "string") data.notes = body.notes.trim() || null;
    if (body?.status === "Completed" || body?.status === "Planned") data.status = body.status;

    const updated = await prisma.monthlyChartItem.update({ where: { id }, data });
    return NextResponse.json({ success: true, item: updated });
}

export async function DELETE(request: NextRequest) {
    const ctx = await getSecretariatContext();
    if (!ctx || !ctx.canEdit) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id") || "";
    if (!id) {
        return NextResponse.json({ error: "ID is required" }, { status: 400 });
    }

    await prisma.monthlyChartItem.delete({ where: { id } });
    return NextResponse.json({ success: true });
}

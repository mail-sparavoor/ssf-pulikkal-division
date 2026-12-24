import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getMemberSession } from "@/lib/memberAuth";

export const dynamic = "force-dynamic";

export async function GET() {
    const session = await getMemberSession();
    if (!session) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const feedbacks = await prisma.memberFeedback.findMany({
        where: { memberId: session.memberId },
        orderBy: { createdAt: "desc" },
        include: {
            meeting: {
                select: { id: true, name: true },
            },
        },
    });

    return NextResponse.json({ feedbacks });
}

export async function POST(request: NextRequest) {
    const session = await getMemberSession();
    if (!session) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
        const body = await request.json();
        const category = typeof body?.category === "string" ? body.category.trim() : "general";
        const message = typeof body?.message === "string" ? body.message.trim() : "";
        const meetingId =
            typeof body?.meetingId === "string" && body.meetingId.trim()
                ? body.meetingId.trim()
                : null;

        if (!message) {
            return NextResponse.json({ error: "Message is required" }, { status: 400 });
        }

        const created = await prisma.memberFeedback.create({
            data: {
                memberId: session.memberId,
                meetingId,
                category,
                message,
                status: "pending",
            },
            include: {
                meeting: { select: { id: true, name: true } },
            },
        });

        return NextResponse.json({ success: true, feedback: created }, { status: 201 });
    } catch (error: any) {
        console.error("Feedback submit error:", error);
        return NextResponse.json(
            { error: error?.message || "Failed to submit feedback" },
            { status: 500 }
        );
    }
}

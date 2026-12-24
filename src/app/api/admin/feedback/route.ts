import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { sendPushToMember } from "@/lib/webPush";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const status = (searchParams.get("status") || "ALL").toLowerCase();
        const category = (searchParams.get("category") || "ALL").toLowerCase();

        const where: any = {};
        if (status !== "all") where.status = status;
        if (category !== "all") where.category = category;

        const feedbacks = await prisma.memberFeedback.findMany({
            where,
            orderBy: { createdAt: "desc" },
            include: {
                member: {
                    select: { id: true, name: true, mobile: true, sector: true, unit: true },
                },
                meeting: {
                    select: { id: true, name: true },
                },
            },
        });

        return NextResponse.json({ feedbacks });
    } catch (error: any) {
        return NextResponse.json(
            { error: error?.message || "Failed to fetch feedback" },
            { status: 500 }
        );
    }
}

export async function PUT(request: NextRequest) {
    try {
        const body = await request.json();
        const id = typeof body?.id === "string" ? body.id.trim() : "";
        const status = body?.status === "resolved" ? "resolved" : "pending";
        const adminReply =
            typeof body?.adminReply === "string" ? body.adminReply.trim() || null : undefined;

        if (!id) {
            return NextResponse.json({ error: "Feedback ID is required" }, { status: 400 });
        }

        const updated = await prisma.memberFeedback.update({
            where: { id },
            data: {
                status,
                ...(adminReply !== undefined ? { adminReply } : {}),
            },
        });

        if (adminReply) {
            await sendPushToMember(updated.memberId, {
                title: "Reply from Admin",
                body: adminReply,
                url: "/app/feedback",
            });
        }

        return NextResponse.json({ success: true, feedback: updated });
    } catch (error: any) {
        return NextResponse.json(
            { error: error?.message || "Failed to update feedback" },
            { status: 500 }
        );
    }
}

import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getMemberSession } from "@/lib/memberAuth";
import { sendPushToMember } from "@/lib/webPush";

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

export async function GET() {
    const session = await requirePresidentOrGenSec();
    if (!session) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const feedbacks = await prisma.memberFeedback.findMany({
        orderBy: { createdAt: "desc" },
        include: {
            member: { select: { id: true, name: true, mobile: true, sector: true, unit: true } },
            meeting: { select: { id: true, name: true } },
        },
    });

    return NextResponse.json({ feedbacks });
}

export async function PUT(request: NextRequest) {
    const session = await requirePresidentOrGenSec();
    if (!session) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
        const body = await request.json();
        const id = typeof body?.id === "string" ? body.id.trim() : "";
        const adminReply = typeof body?.adminReply === "string" ? body.adminReply.trim() || null : undefined;

        if (!id) {
            return NextResponse.json({ error: "ID is required" }, { status: 400 });
        }

        const updated = await prisma.memberFeedback.update({
            where: { id },
            data: {
                status: "resolved",
                ...(adminReply !== undefined ? { adminReply } : {}),
            },
        });

        if (adminReply) {
            await sendPushToMember(updated.memberId, {
                title: "Reply from Division Office",
                body: adminReply,
                url: "/app/feedback",
            });
        }

        return NextResponse.json({ success: true, feedback: updated });
    } catch (error: any) {
        return NextResponse.json(
            { error: error?.message || "Failed to update" },
            { status: 500 }
        );
    }
}

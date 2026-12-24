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
        const endpoint = typeof body?.endpoint === "string" ? body.endpoint.trim() : "";
        const p256dh = typeof body?.keys?.p256dh === "string" ? body.keys.p256dh.trim() : "";
        const auth = typeof body?.keys?.auth === "string" ? body.keys.auth.trim() : "";
        const userAgent = request.headers.get("user-agent") || null;

        if (!endpoint || !p256dh || !auth) {
            return NextResponse.json(
                { error: "Invalid push subscription object" },
                { status: 400 }
            );
        }

        const existing = await prisma.pushSubscription.findFirst({
            where: { memberId: session.memberId, endpoint },
        });

        if (existing) {
            await prisma.pushSubscription.update({
                where: { id: existing.id },
                data: { p256dh, auth, userAgent },
            });
        } else {
            await prisma.pushSubscription.create({
                data: {
                    memberId: session.memberId,
                    endpoint,
                    p256dh,
                    auth,
                    userAgent,
                },
            });
        }

        return NextResponse.json({ success: true });
    } catch (error: any) {
        console.error("Push subscribe error:", error);
        return NextResponse.json(
            { error: error?.message || "Failed to save subscription" },
            { status: 500 }
        );
    }
}

import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { broadcastPush } from "@/lib/webPush";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
        const body = await request.json();
        const title = typeof body?.title === "string" ? body.title.trim() : "SSF Pulikkal Division";
        const messageBody = typeof body?.body === "string" ? body.body.trim() : "";
        const url = typeof body?.url === "string" ? body.url.trim() : "/app";
        const memberIds = Array.isArray(body?.memberIds) ? body.memberIds : undefined;

        if (!messageBody) {
            return NextResponse.json({ error: "Notification body is required" }, { status: 400 });
        }

        const result = await broadcastPush({ title, body: messageBody, url }, memberIds);
        return NextResponse.json({ success: true, ...result });
    } catch (error: any) {
        console.error("Push send error:", error);
        return NextResponse.json(
            { error: error?.message || "Failed to send push notification" },
            { status: 500 }
        );
    }
}

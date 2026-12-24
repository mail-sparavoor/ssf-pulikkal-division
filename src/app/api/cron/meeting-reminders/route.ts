import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { broadcastPush } from "@/lib/webPush";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
    const secret = process.env.CRON_SECRET;
    const authHeader = request.headers.get("authorization") || "";
    const cronHeader = request.headers.get("x-cron-secret") || "";

    if (secret && authHeader !== `Bearer ${secret}` && cronHeader !== secret) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
        const now = new Date();
        const meetings = await prisma.meeting.findMany({
            include: { remindersLog: true },
        });

        let remindersSent = 0;

        for (const m of meetings) {
            const meetingDate = new Date(`${m.date}T00:00:00`);
            if (isNaN(meetingDate.getTime())) continue;

            const diffHours = (meetingDate.getTime() - now.getTime()) / (1000 * 60 * 60);
            let reminderType: "24h" | "2h" | null = null;

            if (diffHours > 0 && diffHours <= 24 && diffHours > 2) {
                reminderType = "24h";
            } else if (diffHours >= -2 && diffHours <= 2) {
                reminderType = "2h";
            }

            if (!reminderType) continue;

            const alreadySent = m.remindersLog.some((r) => r.reminderType === reminderType);
            if (alreadySent) continue;

            await broadcastPush({
                title: `Meeting Reminder: ${m.name}`,
                body: `${m.date} • ${m.time} at ${m.location}`,
                url: `/app/meetings/${m.id}`,
            });

            await prisma.meetingReminderLog.create({
                data: {
                    meetingId: m.id,
                    reminderType,
                },
            });
            remindersSent++;
        }

        return NextResponse.json({ success: true, remindersSent });
    } catch (error: any) {
        console.error("Cron meeting reminders error:", error);
        return NextResponse.json(
            { error: error?.message || "Cron failed" },
            { status: 500 }
        );
    }
}

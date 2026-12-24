import * as webpush from "web-push";
import prisma from "./prisma";

let configured = false;

function ensureVapidConfigured(): boolean {
    if (configured) return true;
    const publicKey = process.env.VAPID_PUBLIC_KEY;
    const privateKey = process.env.VAPID_PRIVATE_KEY;
    const subject = process.env.VAPID_SUBJECT || "mailto:admin@ssfpulikkaldivision.online";

    if (!publicKey || !privateKey) {
        return false;
    }

    webpush.setVapidDetails(subject, publicKey, privateKey);
    configured = true;
    return true;
}

export async function sendPushToMember(
    memberId: string,
    payload: { title: string; body: string; url?: string }
): Promise<{ sent: number; failed: number }> {
    if (!ensureVapidConfigured()) {
        return { sent: 0, failed: 0 };
    }

    const subs = await prisma.pushSubscription.findMany({
        where: { memberId },
    });

    let sent = 0;
    let failed = 0;
    const message = JSON.stringify({
        title: payload.title,
        body: payload.body,
        url: payload.url || "/app",
    });

    for (const sub of subs) {
        try {
            await webpush.sendNotification(
                {
                    endpoint: sub.endpoint,
                    keys: { p256dh: sub.p256dh, auth: sub.auth },
                },
                message
            );
            sent++;
        } catch (err: any) {
            failed++;
            if (err?.statusCode === 410 || err?.statusCode === 404) {
                await prisma.pushSubscription.delete({ where: { id: sub.id } }).catch(() => {});
            }
        }
    }

    return { sent, failed };
}

export async function broadcastPush(
    payload: { title: string; body: string; url?: string },
    memberIds?: string[]
): Promise<{ sent: number; failed: number }> {
    if (!ensureVapidConfigured()) {
        return { sent: 0, failed: 0 };
    }

    const subs = await prisma.pushSubscription.findMany({
        where: memberIds && memberIds.length > 0 ? { memberId: { in: memberIds } } : {},
    });

    let sent = 0;
    let failed = 0;
    const message = JSON.stringify({
        title: payload.title,
        body: payload.body,
        url: payload.url || "/app",
    });

    for (const sub of subs) {
        try {
            await webpush.sendNotification(
                {
                    endpoint: sub.endpoint,
                    keys: { p256dh: sub.p256dh, auth: sub.auth },
                },
                message
            );
            sent++;
        } catch (err: any) {
            failed++;
            if (err?.statusCode === 410 || err?.statusCode === 404) {
                await prisma.pushSubscription.delete({ where: { id: sub.id } }).catch(() => {});
            }
        }
    }

    return { sent, failed };
}

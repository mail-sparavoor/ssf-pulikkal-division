import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getMemberSession } from "@/lib/memberAuth";

export const dynamic = "force-dynamic";

export async function GET() {
    const session = await getMemberSession();
    if (!session) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const member = await prisma.member.findUnique({
        where: { id: session.memberId },
        select: {
            id: true,
            name: true,
            mobile: true,
            sector: true,
            unit: true,
        },
    });

    if (!member) {
        return NextResponse.json({ error: "Member not found" }, { status: 404 });
    }

    const digits = (member.mobile || "").replace(/\D/g, "").slice(-10);
    const committeeRoles = digits
        ? await prisma.committeeMember.findMany({
              where: { mobile: { contains: digits } },
              select: { committeeType: true, designation: true, sector: true, unit: true },
          })
        : [];

    const isPresidentOrGenSec = committeeRoles.some((r) => {
        const d = r.designation.trim().toLowerCase();
        return d === "president" || d === "general secretary";
    });
    const isExecutiveSecretary = committeeRoles.some(
        (r) => r.designation.trim().toLowerCase() === "executive secretary"
    );
    const isSecretariat = committeeRoles.some(
        (r) => r.designation.trim().toLowerCase() !== "executive member"
    );

    return NextResponse.json({
        member,
        committeeRoles,
        hasAdminAccess: isPresidentOrGenSec,
        isExecutiveSecretary,
        isSecretariat,
        vapidPublicKey: process.env.VAPID_PUBLIC_KEY || "",
    });
}

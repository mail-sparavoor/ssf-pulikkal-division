import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getMemberSession } from "@/lib/memberAuth";

export const dynamic = "force-dynamic";

export async function GET() {
    const session = await getMemberSession();
    if (!session) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const digits = (session.mobile || "").replace(/\D/g, "").slice(-10);
    const subscriptions = digits
        ? await prisma.monthlySubscription.findMany({
              where: {
                  mobile: { contains: digits },
                  month: { gte: "2027-01" },
              },
              orderBy: { month: "desc" },
          })
        : [];

    const divRole = digits
        ? await prisma.committeeMember.findFirst({
              where: { committeeType: "DIVISION", mobile: { contains: digits } },
          })
        : null;

    const isExecSecretary =
        divRole?.designation.trim().toLowerCase() === "executive secretary";

    return NextResponse.json({
        subscriptions,
        isExecutiveSecretary: isExecSecretary,
    });
}

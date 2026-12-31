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

    const divisionRole = digits
        ? await prisma.committeeMember.findFirst({
              where: {
                  committeeType: "DIVISION",
                  mobile: { contains: digits },
              },
          })
        : null;

    if (!divisionRole) {
        return NextResponse.json({ meetings: [] });
    }

    const isSecretariat =
        divisionRole.designation.trim().toLowerCase() !== "executive member";

    const allowedMeetingTypes = isSecretariat
        ? ["Secretariat", "Executive"]
        : ["Executive"];

    const meetings = await prisma.meeting.findMany({
        where: {
            meetingType: { in: allowedMeetingTypes },
        },
        orderBy: { date: "desc" },
        include: {
            attendances: true,
        },
    });

    const formatted = meetings.map((m) => {
        let parsedAgendas = [];
        try {
            parsedAgendas = JSON.parse(m.agendas || "[]");
        } catch {
            parsedAgendas = [];
        }

        const myAtt = m.attendances.find((a) => {
            const aDigits = (a.mobile || "").replace(/\D/g, "").slice(-10);
            if (digits && aDigits && digits === aDigits) return true;
            return a.name.trim().toLowerCase() === session.name.trim().toLowerCase();
        });

        const presentCount = m.attendances.filter((a) => a.status === "PRESENT").length;
        const absentCount = m.attendances.filter((a) => a.status === "ABSENT").length;

        return {
            id: m.id,
            name: m.name,
            meetingType: m.meetingType,
            date: m.date,
            time: m.time,
            location: m.location,
            agendas: parsedAgendas,
            myStatus: myAtt ? (myAtt.status as "PRESENT" | "ABSENT") : null,
            attendanceStats: {
                total: m.attendances.length,
                present: presentCount,
                absent: absentCount,
            },
        };
    });

    return NextResponse.json({ meetings: formatted });
}

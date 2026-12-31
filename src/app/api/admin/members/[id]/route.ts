import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function PUT(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const body = await request.json();

        const existing = await prisma.member.findUnique({ where: { id } });
        if (!existing) {
            return NextResponse.json({ error: "Member not found" }, { status: 404 });
        }

        const name = typeof body?.name === "string" ? body.name.trim() : "";
        if (!name) {
            return NextResponse.json({ error: "Name is required" }, { status: 400 });
        }

        const clean = (val: unknown) =>
            typeof val === "string" && val.trim() ? val.trim() : null;

        const updated = await prisma.member.update({
            where: { id },
            data: {
                name,
                slNo: clean(body?.slNo),
                mobile: clean(body?.mobile),
                dob: clean(body?.dob),
                age: clean(body?.age),
                sector: clean(body?.sector),
                unit: clean(body?.unit),
                educationType: clean(body?.educationType),
                course: clean(body?.course),
                institution: clean(body?.institution),
                job: clean(body?.job),
                jobLocation: clean(body?.jobLocation),
                jobPlace: clean(body?.jobPlace),
            },
        });

        return NextResponse.json({ success: true, member: updated });
    } catch (error: any) {
        console.error("Failed to update member:", error);
        return NextResponse.json(
            { error: error?.message || "Failed to update member" },
            { status: 500 }
        );
    }
}

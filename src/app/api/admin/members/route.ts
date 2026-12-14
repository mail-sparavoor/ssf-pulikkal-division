import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const page = Math.max(1, Number(searchParams.get("page") || "1"));
        const limit = Math.min(100, Math.max(10, Number(searchParams.get("limit") || "50")));
        const search = (searchParams.get("search") || "").trim();
        const sector = (searchParams.get("sector") || "").trim();
        const unit = (searchParams.get("unit") || "").trim();
        const educationType = (searchParams.get("educationType") || "").trim();
        const job = (searchParams.get("job") || "").trim();

        const where: any = {};

        if (sector) where.sector = sector;
        if (unit) where.unit = unit;
        if (educationType) where.educationType = educationType;
        if (job) where.job = job;

        if (search) {
            where.OR = [
                { name: { contains: search } },
                { mobile: { contains: search } },
                { slNo: { contains: search } },
                { sector: { contains: search } },
                { unit: { contains: search } },
                { institution: { contains: search } },
                { course: { contains: search } },
                { job: { contains: search } },
            ];
        }

        const [members, total, sectorsRaw, unitsRaw, eduRaw, jobRaw] = await Promise.all([
            prisma.member.findMany({
                where,
                orderBy: { createdAt: "asc" },
                skip: (page - 1) * limit,
                take: limit,
            }),
            prisma.member.count({ where }),
            prisma.member.findMany({
                where: { sector: { not: null } },
                select: { sector: true },
                distinct: ["sector"],
                orderBy: { sector: "asc" },
            }),
            prisma.member.findMany({
                where: {
                    unit: { not: null },
                    ...(sector ? { sector } : {}),
                },
                select: { unit: true },
                distinct: ["unit"],
                orderBy: { unit: "asc" },
            }),
            prisma.member.findMany({
                where: { educationType: { not: null } },
                select: { educationType: true },
                distinct: ["educationType"],
                orderBy: { educationType: "asc" },
            }),
            prisma.member.findMany({
                where: { job: { not: null } },
                select: { job: true },
                distinct: ["job"],
                orderBy: { job: "asc" },
            }),
        ]);

        return NextResponse.json({
            members,
            total,
            page,
            totalPages: Math.max(1, Math.ceil(total / limit)),
            filters: {
                sectors: sectorsRaw.map((r) => r.sector).filter(Boolean),
                units: unitsRaw.map((r) => r.unit).filter(Boolean),
                educationTypes: eduRaw.map((r) => r.educationType).filter(Boolean),
                jobs: jobRaw.map((r) => r.job).filter(Boolean),
            },
        });
    } catch (error) {
        console.error("Failed to fetch members:", error);
        return NextResponse.json({ error: "Failed to fetch members" }, { status: 500 });
    }
}

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const name = typeof body?.name === "string" ? body.name.trim() : "";

        if (!name) {
            return NextResponse.json({ error: "Name is required" }, { status: 400 });
        }

        const clean = (val: unknown) =>
            typeof val === "string" && val.trim() ? val.trim() : null;

        const member = await prisma.member.create({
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

        return NextResponse.json({ success: true, member }, { status: 201 });
    } catch (error: any) {
        console.error("Failed to create member:", error);
        return NextResponse.json(
            { error: error?.message || "Failed to create member" },
            { status: 500 }
        );
    }
}

export async function DELETE(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const id = searchParams.get("id");
        const clearAll = searchParams.get("all") === "true";

        if (clearAll) {
            const res = await prisma.member.deleteMany({});
            return NextResponse.json({ success: true, deletedCount: res.count });
        }

        if (id) {
            await prisma.member.delete({ where: { id } });
            return NextResponse.json({ success: true });
        }

        return NextResponse.json({ error: "Missing id or all=true" }, { status: 400 });
    } catch (error) {
        console.error("Failed to delete member(s):", error);
        return NextResponse.json({ error: "Failed to delete member(s)" }, { status: 500 });
    }
}

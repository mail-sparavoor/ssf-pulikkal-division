import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const portfolio = (searchParams.get("portfolio") || "ALL").trim();

        const where = portfolio && portfolio !== "ALL" ? { portfolio } : {};

        const [members, projectsRaw, sectors] = await Promise.all([
            prisma.directorateMember.findMany({
                where,
                orderBy: [{ portfolio: "asc" }, { createdAt: "asc" }],
            }),
            prisma.directorateProject.findMany({
                where,
                orderBy: [{ portfolio: "asc" }, { createdAt: "desc" }],
            }),
            prisma.sector.findMany({
                include: { units: { select: { id: true } } },
                orderBy: { name: "asc" },
            }),
        ]);

        const projects = projectsRaw.map((p) => {
            let progress: Record<string, boolean | number> = {};
            try {
                progress = JSON.parse(p.progressData || "{}");
            } catch {
                progress = {};
            }
            return {
                id: p.id,
                portfolio: p.portfolio,
                title: p.title,
                description: p.description,
                targetLevel: p.targetLevel as "SECTOR" | "UNIT",
                progress,
                createdAt: p.createdAt,
            };
        });

        return NextResponse.json({
            members,
            projects,
            sectors: sectors.map((s) => ({
                id: s.id,
                name: s.name,
                unitCount: s.units.length,
            })),
        });
    } catch (error: any) {
        return NextResponse.json(
            { error: error?.message || "Failed to fetch directorate data" },
            { status: 500 }
        );
    }
}

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const action = body?.action;
        const portfolio = typeof body?.portfolio === "string" ? body.portfolio.trim() : "";

        if (!portfolio) {
            return NextResponse.json({ error: "Portfolio is required" }, { status: 400 });
        }

        if (action === "add_member") {
            const name = typeof body?.name === "string" ? body.name.trim() : "";
            const mobile = typeof body?.mobile === "string" ? body.mobile.trim() || null : null;
            const role =
                body?.role === "Chairman" || body?.role === "Convener" ? body.role : "Member";

            if (!name) {
                return NextResponse.json({ error: "Name is required" }, { status: 400 });
            }

            const created = await prisma.directorateMember.create({
                data: { portfolio, name, mobile, role },
            });
            return NextResponse.json({ success: true, member: created }, { status: 201 });
        }

        if (action === "add_project") {
            const title = typeof body?.title === "string" ? body.title.trim() : "";
            const description =
                typeof body?.description === "string" ? body.description.trim() || null : null;
            const targetLevel = body?.targetLevel === "UNIT" ? "UNIT" : "SECTOR";

            if (!title) {
                return NextResponse.json({ error: "Project title is required" }, { status: 400 });
            }

            const created = await prisma.directorateProject.create({
                data: {
                    portfolio,
                    title,
                    description,
                    targetLevel,
                    progressData: JSON.stringify({}),
                },
            });
            return NextResponse.json({ success: true, project: created }, { status: 201 });
        }

        return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    } catch (error: any) {
        return NextResponse.json(
            { error: error?.message || "Failed to create" },
            { status: 500 }
        );
    }
}

export async function PUT(request: NextRequest) {
    try {
        const body = await request.json();
        const projectId = typeof body?.projectId === "string" ? body.projectId.trim() : "";

        if (!projectId) {
            return NextResponse.json({ error: "Project ID is required" }, { status: 400 });
        }

        const data: any = {};
        if (body?.progress && typeof body.progress === "object") {
            data.progressData = JSON.stringify(body.progress);
        }
        if (typeof body?.title === "string" && body.title.trim()) {
            data.title = body.title.trim();
        }
        if (typeof body?.description === "string") {
            data.description = body.description.trim() || null;
        }
        if (body?.targetLevel === "SECTOR" || body?.targetLevel === "UNIT") {
            data.targetLevel = body.targetLevel;
        }
        if (typeof body?.portfolio === "string" && body.portfolio.trim()) {
            data.portfolio = body.portfolio.trim();
        }

        const updated = await prisma.directorateProject.update({
            where: { id: projectId },
            data,
        });
        return NextResponse.json({ success: true, project: updated });
    } catch (error: any) {
        return NextResponse.json(
            { error: error?.message || "Failed to update project" },
            { status: 500 }
        );
    }
}

export async function DELETE(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const type = searchParams.get("type");
        const id = searchParams.get("id") || "";

        if (!id) {
            return NextResponse.json({ error: "ID is required" }, { status: 400 });
        }

        if (type === "member") {
            await prisma.directorateMember.delete({ where: { id } });
        } else if (type === "project") {
            await prisma.directorateProject.delete({ where: { id } });
        } else {
            return NextResponse.json({ error: "Invalid type" }, { status: 400 });
        }

        return NextResponse.json({ success: true });
    } catch (error: any) {
        return NextResponse.json(
            { error: error?.message || "Failed to delete" },
            { status: 500 }
        );
    }
}

import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getMemberSession } from "@/lib/memberAuth";

export const dynamic = "force-dynamic";

async function getMemberPortfolio() {
    const session = await getMemberSession();
    if (!session) return null;
    const digits = (session.mobile || "").replace(/\D/g, "").slice(-10);
    if (!digits) return null;

    const [divRole, convenerRole] = await Promise.all([
        prisma.committeeMember.findFirst({
            where: { committeeType: "DIVISION", mobile: { contains: digits } },
        }),
        prisma.directorateMember.findFirst({
            where: { role: "Convener", mobile: { contains: digits } },
        }),
    ]);

    if (divRole) {
        const isExecOnly = divRole.designation.trim().toLowerCase() === "executive member";
        if (isExecOnly && convenerRole) {
            return {
                session,
                portfolio: convenerRole.portfolio.trim(),
                memberName: convenerRole.name,
                memberMobile: convenerRole.mobile || session.mobile,
            };
        }
        return {
            session,
            portfolio: divRole.designation.trim(),
            memberName: divRole.name,
            memberMobile: divRole.mobile,
        };
    }

    if (!convenerRole) return null;

    return {
        session,
        portfolio: convenerRole.portfolio.trim(),
        memberName: convenerRole.name,
        memberMobile: convenerRole.mobile || session.mobile,
    };
}

export async function GET(request: NextRequest) {
    const ctx = await getMemberPortfolio();
    if (!ctx) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const d = ctx.portfolio.trim().toLowerCase();
    const isTopLeader = d === "president" || d === "general secretary";
    const { searchParams } = new URL(request.url);
    const requestedPortfolio = (searchParams.get("portfolio") || "").trim();

    const portfolio =
        isTopLeader && requestedPortfolio
            ? requestedPortfolio
            : isTopLeader
              ? "ALL"
              : ctx.portfolio;
    const { memberName, memberMobile } = ctx;

    const memberWhere = portfolio === "ALL" ? {} : { portfolio };

    // Auto-ensure Chairman (the Secretary) exists in directorateMembers if none yet (for non-ALL)
    const existingMembers = await prisma.directorateMember.findMany({
        where: memberWhere,
        orderBy: [{ portfolio: "asc" }, { createdAt: "asc" }],
    });

    if (portfolio !== "ALL" && !isTopLeader && existingMembers.length === 0) {
        const chairman = await prisma.directorateMember.create({
            data: {
                portfolio,
                name: memberName,
                mobile: memberMobile,
                role: "Chairman",
            },
        });
        existingMembers.push(chairman);
    }

    const [sectorSecretaries, unitSecretaries, projectsRaw, sectors] = await Promise.all([
        prisma.committeeMember.findMany({
            where: {
                committeeType: "SECTOR",
                ...(portfolio !== "ALL" ? { designation: portfolio } : {}),
            },
            orderBy: [{ sector: "asc" }, { name: "asc" }],
        }),
        prisma.committeeMember.findMany({
            where: {
                committeeType: "UNIT",
                ...(portfolio !== "ALL" ? { designation: portfolio } : {}),
            },
            orderBy: [{ sector: "asc" }, { unit: "asc" }, { name: "asc" }],
        }),
        prisma.directorateProject.findMany({
            where: memberWhere,
            orderBy: { createdAt: "desc" },
        }),
        prisma.sector.findMany({
            include: { units: { select: { id: true, name: true } } },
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
            title: p.title,
            description: p.description,
            targetLevel: p.targetLevel as "SECTOR" | "UNIT",
            progress,
            createdAt: p.createdAt,
        };
    });

    return NextResponse.json({
        portfolio,
        directorateMembers: existingMembers,
        sectorSecretaries,
        unitSecretaries,
        projects,
        sectors: sectors.map((s) => ({
            id: s.id,
            name: s.name,
            unitCount: s.units.length,
        })),
    });
}

export async function POST(request: NextRequest) {
    const ctx = await getMemberPortfolio();
    if (!ctx) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
        const body = await request.json();
        const action = body?.action;

        if (action === "add_member") {
            const name = typeof body?.name === "string" ? body.name.trim() : "";
            const mobile = typeof body?.mobile === "string" ? body.mobile.trim() || null : null;
            const role =
                body?.role === "Chairman" || body?.role === "Convener" ? body.role : "Member";

            if (!name) {
                return NextResponse.json({ error: "Name is required" }, { status: 400 });
            }

            const created = await prisma.directorateMember.create({
                data: {
                    portfolio: ctx.portfolio,
                    name,
                    mobile,
                    role,
                },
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
                    portfolio: ctx.portfolio,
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
    const ctx = await getMemberPortfolio();
    if (!ctx) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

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
    const ctx = await getMemberPortfolio();
    if (!ctx) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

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

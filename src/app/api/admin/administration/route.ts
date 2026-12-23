import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import bcrypt from "bcryptjs";

export const dynamic = "force-dynamic";

async function requireSuperAdmin() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) return null;
    const role = (session.user as any).role || "SUPER_ADMIN";
    if (role !== "SUPER_ADMIN") return null;
    return session;
}

export async function GET() {
    const session = await requireSuperAdmin();
    if (!session) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const admins = await prisma.admin.findMany({
        orderBy: { username: "asc" },
        select: {
            id: true,
            username: true,
            name: true,
            designation: true,
            role: true,
            permissions: true,
        },
    });

    const formatted = admins.map((a) => {
        let perms: string[] = [];
        if (a.permissions) {
            try {
                perms = JSON.parse(a.permissions);
            } catch {
                perms = [];
            }
        }
        return { ...a, permissions: perms };
    });

    return NextResponse.json({ users: formatted });
}

export async function POST(request: NextRequest) {
    const session = await requireSuperAdmin();
    if (!session) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
        const body = await request.json();
        const username = typeof body?.username === "string" ? body.username.trim().toLowerCase() : "";
        const password = typeof body?.password === "string" ? body.password.trim() : "";
        const name = typeof body?.name === "string" ? body.name.trim() : "";
        const designation = typeof body?.designation === "string" ? body.designation.trim() : "";
        const permissions = Array.isArray(body?.permissions) ? body.permissions : [];

        if (!username || !password) {
            return NextResponse.json(
                { error: "Username and Password are required" },
                { status: 400 }
            );
        }

        const existing = await prisma.admin.findUnique({ where: { username } });
        if (existing) {
            return NextResponse.json(
                { error: "Username already exists" },
                { status: 409 }
            );
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const created = await prisma.admin.create({
            data: {
                username,
                password: hashedPassword,
                name: name || username,
                designation: designation || null,
                role: "SECRETARIAT",
                permissions: JSON.stringify(permissions),
            },
            select: {
                id: true,
                username: true,
                name: true,
                designation: true,
                role: true,
            },
        });

        return NextResponse.json({ success: true, user: created }, { status: 201 });
    } catch (error: any) {
        return NextResponse.json(
            { error: error?.message || "Failed to create user" },
            { status: 500 }
        );
    }
}

export async function PUT(request: NextRequest) {
    const session = await requireSuperAdmin();
    if (!session) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
        const body = await request.json();
        const id = typeof body?.id === "string" ? body.id.trim() : "";
        if (!id) {
            return NextResponse.json({ error: "User ID is required" }, { status: 400 });
        }

        const data: any = {};
        if (typeof body?.name === "string") data.name = body.name.trim() || null;
        if (typeof body?.designation === "string") data.designation = body.designation.trim() || null;
        if (Array.isArray(body?.permissions)) data.permissions = JSON.stringify(body.permissions);
        if (typeof body?.password === "string" && body.password.trim()) {
            data.password = await bcrypt.hash(body.password.trim(), 10);
        }

        const updated = await prisma.admin.update({
            where: { id },
            data,
            select: {
                id: true,
                username: true,
                name: true,
                designation: true,
                role: true,
            },
        });

        return NextResponse.json({ success: true, user: updated });
    } catch (error: any) {
        return NextResponse.json(
            { error: error?.message || "Failed to update user" },
            { status: 500 }
        );
    }
}

export async function DELETE(request: NextRequest) {
    const session = await requireSuperAdmin();
    if (!session) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
        const { searchParams } = new URL(request.url);
        const id = searchParams.get("id") || "";
        if (!id) {
            return NextResponse.json({ error: "User ID is required" }, { status: 400 });
        }

        const target = await prisma.admin.findUnique({ where: { id } });
        if (!target) {
            return NextResponse.json({ error: "User not found" }, { status: 404 });
        }
        if (target.role === "SUPER_ADMIN") {
            return NextResponse.json(
                { error: "Cannot delete Super Admin" },
                { status: 400 }
            );
        }

        await prisma.admin.delete({ where: { id } });
        return NextResponse.json({ success: true });
    } catch (error: any) {
        return NextResponse.json(
            { error: error?.message || "Failed to delete user" },
            { status: 500 }
        );
    }
}

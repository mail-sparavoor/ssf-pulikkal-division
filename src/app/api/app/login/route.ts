import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { MEMBER_COOKIE_NAME, signMemberToken } from "@/lib/memberAuth";

export const dynamic = "force-dynamic";

function last10(phone: string): string {
    return phone.replace(/\D/g, "").slice(-10);
}

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const rawPhone = typeof body?.phone === "string" ? body.phone.trim() : "";
        const pin = typeof body?.pin === "string" ? body.pin.trim() : "";

        const digits = last10(rawPhone);
        if (digits.length < 10) {
            return NextResponse.json(
                { error: "Please enter a valid 10-digit mobile number" },
                { status: 400 }
            );
        }

        const candidates = await prisma.member.findMany({
            where: {
                mobile: { contains: digits },
            },
        });

        const member = candidates.find((m) => m.mobile && last10(m.mobile) === digits);
        if (!member) {
            return NextResponse.json(
                { error: "No member found with this mobile number" },
                { status: 404 }
            );
        }

        // Restrict login to Division Executive, Secretariat, or Directorate Conveners
        const [divisionCommittee, directorateConvener] = await Promise.all([
            prisma.committeeMember.findFirst({
                where: {
                    committeeType: "DIVISION",
                    mobile: { contains: digits },
                },
            }),
            prisma.directorateMember.findFirst({
                where: {
                    role: "Convener",
                    mobile: { contains: digits },
                },
            }),
        ]);

        if (!divisionCommittee && !directorateConvener) {
            return NextResponse.json(
                { error: "Access restricted to Division Secretariat, Executive, and Directorate Conveners only." },
                { status: 403 }
            );
        }

        if (member.pinHash) {
            if (!pin) {
                return NextResponse.json(
                    { error: "Please enter your 4-digit PIN", requiresPin: true },
                    { status: 401 }
                );
            }
            const valid = await bcrypt.compare(pin, member.pinHash);
            if (!valid) {
                return NextResponse.json({ error: "Incorrect PIN" }, { status: 401 });
            }
        } else if (pin) {
            if (!/^\d{4}$/.test(pin)) {
                return NextResponse.json(
                    { error: "PIN must be 4 digits" },
                    { status: 400 }
                );
            }
            const hash = await bcrypt.hash(pin, 10);
            await prisma.member.update({
                where: { id: member.id },
                data: { pinHash: hash },
            });
        }

        const token = await signMemberToken({
            memberId: member.id,
            name: member.name || "Member",
            mobile: member.mobile || digits,
            sector: member.sector,
            unit: member.unit,
        });

        const res = NextResponse.json({
            success: true,
            member: {
                id: member.id,
                name: member.name,
                mobile: member.mobile,
                sector: member.sector,
                unit: member.unit,
            },
        });

        res.cookies.set(MEMBER_COOKIE_NAME, token, {
            httpOnly: true,
            sameSite: "lax",
            secure: process.env.NODE_ENV === "production",
            path: "/",
            maxAge: 60 * 60 * 24 * 90,
        });

        return res;
    } catch (error: any) {
        console.error("App login error:", error);
        return NextResponse.json(
            { error: error?.message || "Login failed" },
            { status: 500 }
        );
    }
}

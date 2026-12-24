import { NextResponse } from "next/server";
import { MEMBER_COOKIE_NAME } from "@/lib/memberAuth";

export async function POST() {
    const res = NextResponse.json({ success: true });
    res.cookies.set(MEMBER_COOKIE_NAME, "", {
        httpOnly: true,
        path: "/",
        maxAge: 0,
    });
    return res;
}

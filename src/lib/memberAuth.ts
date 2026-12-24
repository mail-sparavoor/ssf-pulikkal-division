import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

export const MEMBER_COOKIE_NAME = "member_session";

export interface MemberSession {
    memberId: string;
    name: string;
    mobile: string;
    sector?: string | null;
    unit?: string | null;
}

const getSecret = () =>
    new TextEncoder().encode(
        process.env.NEXTAUTH_SECRET || "ssf-pulikkal-division-member-secret-2026"
    );

export async function signMemberToken(
    payload: MemberSession,
    expiresInSeconds = 60 * 60 * 24 * 90
): Promise<string> {
    return new SignJWT({ ...payload })
        .setProtectedHeader({ alg: "HS256" })
        .setIssuedAt()
        .setExpirationTime(`${expiresInSeconds}s`)
        .sign(getSecret());
}

export async function verifyMemberToken(token: string): Promise<MemberSession | null> {
    try {
        const { payload } = await jwtVerify(token, getSecret());
        if (!payload || typeof payload.memberId !== "string") return null;
        return {
            memberId: payload.memberId,
            name: String(payload.name || ""),
            mobile: String(payload.mobile || ""),
            sector: (payload.sector as string | null) ?? null,
            unit: (payload.unit as string | null) ?? null,
        };
    } catch {
        return null;
    }
}

export async function getMemberSession(): Promise<MemberSession | null> {
    const cookieStore = await cookies();
    const token = cookieStore.get(MEMBER_COOKIE_NAME)?.value;
    if (!token) return null;
    return verifyMemberToken(token);
}

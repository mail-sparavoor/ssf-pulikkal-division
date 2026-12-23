import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import prisma from "./prisma";
import bcrypt from "bcryptjs";

export const authOptions: NextAuthOptions = {
    session: {
        strategy: "jwt",
    },
    providers: [
        CredentialsProvider({
            name: "Credentials",
            credentials: {
                username: { label: "Username", type: "text" },
                password: { label: "Password", type: "password" },
            },
            async authorize(credentials) {
                if (!credentials?.username || !credentials?.password) return null;

                const admin = await prisma.admin.findFirst({
                    where: {
                        OR: [
                            { username: credentials.username },
                            { username: credentials.username.toLowerCase() },
                        ],
                    },
                });

                if (!admin) return null;

                const isValid = await bcrypt.compare(credentials.password, admin.password);

                if (!isValid) return null;

                let parsedPermissions: string[] = [];
                if (admin.permissions) {
                    try {
                        parsedPermissions = JSON.parse(admin.permissions);
                    } catch {
                        parsedPermissions = [];
                    }
                }

                return {
                    id: admin.id,
                    name: admin.name || admin.username,
                    role: admin.role || "SUPER_ADMIN",
                    permissions: parsedPermissions,
                };
            },
        }),
    ],
    pages: {
        signIn: "/admin/login",
        error: "/admin/login",
    },
    callbacks: {
        async jwt({ token, user }) {
            if (user) {
                token.role = (user as any).role || "SUPER_ADMIN";
                token.permissions = (user as any).permissions || [];
            }
            return token;
        },
        async session({ session, token }) {
            if (token && session.user) {
                (session.user as any).id = token.sub;
                (session.user as any).role = token.role || "SUPER_ADMIN";
                (session.user as any).permissions = token.permissions || [];
            }
            return session;
        },
    },
    secret: process.env.NEXTAUTH_SECRET || "ssf-pulikkal-division-nextauth-secret-2026",
};

import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const rawMonth = (searchParams.get("month") || new Date().toISOString().slice(0, 7)).trim();
        const month = rawMonth < "2027-01" ? "2027-01" : rawMonth;

        const [transactions, divMembers] = await Promise.all([
            prisma.financeTransaction.findMany({
                orderBy: [{ date: "desc" }, { createdAt: "desc" }],
            }),
            prisma.committeeMember.findMany({
                where: { committeeType: "DIVISION" },
                orderBy: [{ name: "asc" }],
            }),
        ]);

        // Ensure MonthlySubscription rows exist for all Division Committee members for this month
        const existingSubs = await prisma.monthlySubscription.findMany({
            where: { month },
            orderBy: { memberName: "asc" },
        });

        const existingMobiles = new Set(existingSubs.map((s) => s.mobile));
        const toCreate = divMembers
            .filter((m) => m.mobile && !existingMobiles.has(m.mobile))
            .map((m) => ({
                month,
                memberName: m.name,
                mobile: m.mobile,
                designation: m.designation,
                isSecretariat: m.designation.trim().toLowerCase() !== "executive member",
                execPaid: false,
                secPaid: false,
            }));

        if (toCreate.length > 0) {
            await prisma.monthlySubscription.createMany({
                data: toCreate,
                skipDuplicates: true,
            });
        }

        const subscriptions =
            toCreate.length > 0
                ? await prisma.monthlySubscription.findMany({
                      where: { month },
                      orderBy: { memberName: "asc" },
                  })
                : existingSubs;

        const totalIncome = transactions
            .filter((t) => t.type === "INCOME")
            .reduce((sum, t) => sum + t.amount, 0);
        const totalExpense = transactions
            .filter((t) => t.type === "EXPENSE")
            .reduce((sum, t) => sum + t.amount, 0);

        return NextResponse.json({
            transactions,
            subscriptions,
            summary: {
                totalIncome,
                totalExpense,
                balance: totalIncome - totalExpense,
            },
        });
    } catch (error: any) {
        return NextResponse.json(
            { error: error?.message || "Failed to fetch finance data" },
            { status: 500 }
        );
    }
}

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const date = typeof body?.date === "string" ? body.date.trim() : "";
        const type = body?.type === "EXPENSE" ? "EXPENSE" : "INCOME";
        const category = typeof body?.category === "string" ? body.category.trim() : "";
        const amount = Number(body?.amount);
        const description =
            typeof body?.description === "string" ? body.description.trim() || null : null;
        const paymentMode =
            typeof body?.paymentMode === "string" ? body.paymentMode.trim() || "Cash" : "Cash";

        if (!date || !category || isNaN(amount) || amount <= 0) {
            return NextResponse.json(
                { error: "Date, Category, and valid Amount are required" },
                { status: 400 }
            );
        }

        const created = await prisma.financeTransaction.create({
            data: { date, type, category, amount, description, paymentMode },
        });

        return NextResponse.json({ success: true, transaction: created }, { status: 201 });
    } catch (error: any) {
        return NextResponse.json(
            { error: error?.message || "Failed to add transaction" },
            { status: 500 }
        );
    }
}

export async function PUT(request: NextRequest) {
    try {
        const body = await request.json();
        const id = typeof body?.id === "string" ? body.id.trim() : "";
        if (!id) {
            return NextResponse.json({ error: "Subscription ID is required" }, { status: 400 });
        }

        const data: any = {};
        if (typeof body?.execPaid === "boolean") data.execPaid = body.execPaid;
        if (typeof body?.secPaid === "boolean") data.secPaid = body.secPaid;

        const updated = await prisma.monthlySubscription.update({
            where: { id },
            data,
        });

        // Sync with FinanceTransaction (INCOME, category: "വരിസംഖ്യ (Subscription)")
        const syncTx = async (label: string, isPaid: boolean) => {
            const desc = `${updated.memberName} (${updated.month}) - ${label}`;
            if (isPaid) {
                const exists = await prisma.financeTransaction.findFirst({
                    where: { type: "INCOME", category: "വരിസംഖ്യ (Subscription)", description: desc },
                });
                if (!exists) {
                    await prisma.financeTransaction.create({
                        data: {
                            date: new Date().toISOString().slice(0, 10),
                            type: "INCOME",
                            category: "വരിസംഖ്യ (Subscription)",
                            amount: 100,
                            description: desc,
                            paymentMode: "Cash",
                        },
                    });
                }
            } else {
                await prisma.financeTransaction.deleteMany({
                    where: { type: "INCOME", category: "വരിസംഖ്യ (Subscription)", description: desc },
                });
            }
        };

        if (typeof body?.execPaid === "boolean") {
            await syncTx("Executive ₹100", body.execPaid);
        }
        if (typeof body?.secPaid === "boolean") {
            await syncTx("Secretariat ₹100", body.secPaid);
        }

        return NextResponse.json({ success: true, subscription: updated });
    } catch (error: any) {
        return NextResponse.json(
            { error: error?.message || "Failed to update subscription" },
            { status: 500 }
        );
    }
}

export async function DELETE(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const id = searchParams.get("id") || "";
        if (!id) {
            return NextResponse.json({ error: "ID is required" }, { status: 400 });
        }
        await prisma.financeTransaction.delete({ where: { id } });
        return NextResponse.json({ success: true });
    } catch (error: any) {
        return NextResponse.json(
            { error: error?.message || "Failed to delete transaction" },
            { status: 500 }
        );
    }
}

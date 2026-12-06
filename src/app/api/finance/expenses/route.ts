import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/auth/session";
import { expenseSchema } from "@/lib/validations/finance";
import { recordExpense } from "@/services/finance.service";
import { toNumber } from "@/lib/utils/format";

export async function GET() {
  try {
    const user = await requireApiUser();
    const [expenses, categories] = await Promise.all([
      prisma.expense.findMany({
        where: { businessId: user.businessId },
        include: {
          category: true,
          paidByPartner: { select: { id: true, name: true } },
          supplier: { select: { id: true, name: true } },
          order: { select: { id: true, orderNumber: true } },
          recordedBy: { select: { name: true } },
        },
        orderBy: { expenseDate: "desc" },
      }),
      prisma.expenseCategory.findMany({
        where: { businessId: user.businessId },
        orderBy: { name: "asc" },
      }),
    ]);

    return NextResponse.json({
      expenses: expenses.map((e) => ({ ...e, amount: toNumber(e.amount) })),
      categories,
    });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Failed to load expenses" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireApiUser();
    const body = await req.json();
    const parsed = expenseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid expense input" },
        { status: 400 }
      );
    }

    const expense = await recordExpense(user.businessId, user.id, {
      ...parsed.data,
      receiptPath: typeof body.receiptPath === "string" ? body.receiptPath : undefined,
    });
    return NextResponse.json({ expense }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to record expense" },
      { status: 400 }
    );
  }
}

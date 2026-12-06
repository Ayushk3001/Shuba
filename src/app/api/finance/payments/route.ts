import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/auth/session";
import { paymentSchema, refundSchema } from "@/lib/validations/finance";
import { recordPayment, recordRefund } from "@/services/finance.service";
import { toNumber } from "@/lib/utils/format";

export async function GET() {
  try {
    const user = await requireApiUser();
    const [payments, refunds] = await Promise.all([
      prisma.payment.findMany({
        where: { businessId: user.businessId },
        include: {
          order: { select: { id: true, orderNumber: true } },
          customer: { select: { id: true, name: true } },
          recordedBy: { select: { name: true } },
        },
        orderBy: { paymentDate: "desc" },
      }),
      prisma.refund.findMany({
        where: { businessId: user.businessId },
        include: {
          order: { select: { id: true, orderNumber: true } },
          customer: { select: { id: true, name: true } },
          recordedBy: { select: { name: true } },
        },
        orderBy: { refundDate: "desc" },
      }),
    ]);

    return NextResponse.json({
      payments: payments.map((p) => ({ ...p, amount: toNumber(p.amount) })),
      refunds: refunds.map((r) => ({ ...r, amount: toNumber(r.amount) })),
    });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Failed to load payments" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireApiUser();
    const body = await req.json();

    if (body.kind === "REFUND") {
      const parsed = refundSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "Invalid refund input" },
          { status: 400 }
        );
      }
      const refund = await recordRefund(user.businessId, user.id, parsed.data);
      return NextResponse.json({ refund }, { status: 201 });
    }

    const parsed = paymentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid payment input" },
        { status: 400 }
      );
    }

    const payment = await recordPayment(user.businessId, user.id, parsed.data);
    return NextResponse.json({ payment }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to record transaction" },
      { status: 400 }
    );
  }
}

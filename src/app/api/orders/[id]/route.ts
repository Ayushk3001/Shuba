import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/auth/session";
import { orderSchema, orderStatusUpdateSchema } from "@/lib/validations/order";
import {
  duplicateOrder,
  updateOrder,
  updateOrderStatus,
} from "@/services/order.service";
import {
  calculateOrderFinancials,
  calculateOutstandingBalance,
} from "@/lib/calculations/finance";
import { toNumber } from "@/lib/utils/format";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireApiUser();
    const { id } = await context.params;
    const order = await prisma.order.findFirst({
      where: { id, businessId: user.businessId },
      include: {
        customer: true,
        assignedPartner: { select: { id: true, name: true } },
        createdBy: { select: { id: true, name: true } },
        items: { include: { product: true } },
        statusHistory: {
          include: { changedBy: { select: { name: true } } },
          orderBy: { changedAt: "desc" },
        },
        payments: {
          include: { recordedBy: { select: { name: true } } },
          orderBy: { paymentDate: "desc" },
        },
        refunds: {
          include: { recordedBy: { select: { name: true } } },
          orderBy: { refundDate: "desc" },
        },
      },
    });

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const financials = calculateOrderFinancials({
      items: order.items.map((i) => ({
        quantity: toNumber(i.quantity),
        unitSellingPrice: toNumber(i.unitSellingPrice),
        unitCostSnapshot: toNumber(i.unitCostSnapshot),
        discount: toNumber(i.discount),
      })),
      orderDiscount: toNumber(order.discount),
      deliveryCharge: toNumber(order.deliveryCharge),
      otherCharges: toNumber(order.otherCharges),
      directPackagingCost: toNumber(order.directPackagingCost),
      directDeliveryCost: toNumber(order.directDeliveryCost),
      otherDirectCost: toNumber(order.otherDirectCost),
    });

    const balance = calculateOutstandingBalance({
      finalAmount: toNumber(order.finalAmount),
      isCancelled: order.status === "CANCELLED",
      payments: order.payments.map((p) => ({
        amount: toNumber(p.amount),
        isReversed: p.isReversed,
      })),
      refunds: order.refunds.map((r) => ({ amount: toNumber(r.amount) })),
    });

    return NextResponse.json({ order, financials, balance });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to load order" }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireApiUser();
    const { id } = await context.params;
    const body = await req.json();
    const parsed = orderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid order data" },
        { status: 400 }
      );
    }

    const updated = await updateOrder(
      user.businessId,
      user.id,
      id,
      parsed.data
    );
    return NextResponse.json({ order: updated });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update order" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireApiUser();
    const { id } = await context.params;
    const body = await req.json();
    const parsed = orderStatusUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid status" },
        { status: 400 }
      );
    }

    const updated = await updateOrderStatus(
      user.businessId,
      user.id,
      id,
      parsed.data.status,
      parsed.data.notes
    );
    return NextResponse.json({ order: updated });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update status" },
      { status: 500 }
    );
  }
}

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireApiUser();
    const { id } = await context.params;
    const duplicated = await duplicateOrder(user.businessId, user.id, id);
    return NextResponse.json({ order: duplicated }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to duplicate order" },
      { status: 500 }
    );
  }
}

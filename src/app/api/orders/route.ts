import { NextRequest, NextResponse } from "next/server";
import { OrderStatus, OrderType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/auth/session";
import { orderSchema } from "@/lib/validations/order";
import { createOrder } from "@/services/order.service";
import { buildCsv } from "@/lib/utils/csv";
import { formatDate, toNumber } from "@/lib/utils/format";
import { calculateOutstandingBalance } from "@/lib/calculations/finance";

export async function GET(req: NextRequest) {
  try {
    const user = await requireApiUser();
    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search")?.trim() || "";
    const status = searchParams.get("status") || "";
    const orderType = searchParams.get("orderType") || "";
    const expectedDate = searchParams.get("expectedDate") || "";
    const format = searchParams.get("format");

    const orders = await prisma.order.findMany({
      where: {
        businessId: user.businessId,
        ...(status ? { status: status as OrderStatus } : {}),
        ...(orderType ? { orderType: orderType as OrderType } : {}),
        ...(expectedDate
          ? {
              expectedDeliveryDate: {
                gte: new Date(`${expectedDate}T00:00:00.000Z`),
                lte: new Date(`${expectedDate}T23:59:59.999Z`),
              },
            }
          : {}),
        ...(search
          ? {
              OR: [
                { orderNumber: { contains: search, mode: "insensitive" } },
                {
                  customer: {
                    name: { contains: search, mode: "insensitive" },
                  },
                },
              ],
            }
          : {}),
      },
      include: {
        customer: { select: { id: true, name: true, phone: true } },
        assignedPartner: { select: { id: true, name: true } },
        items: { include: { product: { select: { name: true } } } },
        payments: true,
        refunds: true,
      },
      orderBy: { orderDate: "desc" },
    });

    const enriched = orders.map((o) => {
      const bal = calculateOutstandingBalance({
        finalAmount: toNumber(o.finalAmount),
        isCancelled: o.status === "CANCELLED",
        payments: o.payments.map((p) => ({
          amount: toNumber(p.amount),
          isReversed: p.isReversed,
        })),
        refunds: o.refunds.map((r) => ({ amount: toNumber(r.amount) })),
      });
      return {
        ...o,
        finalAmount: toNumber(o.finalAmount),
        subtotal: toNumber(o.subtotal),
        discount: toNumber(o.discount),
        deliveryCharge: toNumber(o.deliveryCharge),
        otherCharges: toNumber(o.otherCharges),
        directPackagingCost: toNumber(o.directPackagingCost),
        directDeliveryCost: toNumber(o.directDeliveryCost),
        otherDirectCost: toNumber(o.otherDirectCost),
        ...bal,
      };
    });

    if (format === "csv") {
      const csv = buildCsv(
        [
          "Order Number",
          "Customer",
          "Order Date",
          "Expected Delivery",
          "Type",
          "Priority",
          "Status",
          "Final Amount (INR)",
          "Net Paid (INR)",
          "Outstanding (INR)",
        ],
        enriched.map((o) => [
          o.orderNumber,
          o.customer.name,
          formatDate(o.orderDate),
          formatDate(o.expectedDeliveryDate),
          o.orderType,
          o.priority,
          o.status,
          o.finalAmount,
          o.netPaid,
          o.outstandingBalance,
        ])
      );
      return new NextResponse(csv, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="orders.csv"',
        },
      });
    }

    return NextResponse.json({ orders: enriched });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Failed to load orders" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireApiUser();
    const body = await req.json();
    const parsed = orderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid order data" },
        { status: 400 }
      );
    }

    const order = await createOrder(user.businessId, user.id, parsed.data);
    return NextResponse.json({ order }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create order" },
      { status: 500 }
    );
  }
}

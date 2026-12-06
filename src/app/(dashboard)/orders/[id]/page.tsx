import React from "react";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { toNumber } from "@/lib/utils/format";
import {
  calculateOrderFinancials,
  calculateOutstandingBalance,
} from "@/lib/calculations/finance";
import { OrderDetailClient } from "@/components/orders/OrderDetailClient";

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;

  const order = await prisma.order.findFirst({
    where: { id, businessId: user.businessId },
    include: {
      customer: true,
      assignedPartner: { select: { name: true } },
      createdBy: { select: { name: true } },
      items: { include: { product: { select: { name: true, sku: true } } } },
      statusHistory: {
        include: { changedBy: { select: { name: true } } },
        orderBy: { changedAt: "desc" },
      },
      payments: {
        include: { recordedBy: { select: { name: true } } },
        orderBy: { paymentDate: "desc" },
      },
      refunds: {
        orderBy: { refundDate: "desc" },
      },
    },
  });

  if (!order) notFound();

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

  return (
    <OrderDetailClient
      order={{
        ...order,
        subtotal: toNumber(order.subtotal),
        discount: toNumber(order.discount),
        deliveryCharge: toNumber(order.deliveryCharge),
        otherCharges: toNumber(order.otherCharges),
        finalAmount: toNumber(order.finalAmount),
        directPackagingCost: toNumber(order.directPackagingCost),
        directDeliveryCost: toNumber(order.directDeliveryCost),
        otherDirectCost: toNumber(order.otherDirectCost),
        items: order.items.map((i) => ({
          ...i,
          quantity: toNumber(i.quantity),
          unitSellingPrice: toNumber(i.unitSellingPrice),
          unitCostSnapshot: toNumber(i.unitCostSnapshot),
          discount: toNumber(i.discount),
          lineTotal: toNumber(i.lineTotal),
        })),
        payments: order.payments.map((p) => ({
          ...p,
          amount: toNumber(p.amount),
        })),
        refunds: order.refunds.map((r) => ({
          ...r,
          amount: toNumber(r.amount),
        })),
      }}
      financials={financials}
      balance={balance}
    />
  );
}

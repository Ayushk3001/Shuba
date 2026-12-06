import React from "react";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { toNumber } from "@/lib/utils/format";
import { calculateOutstandingBalance } from "@/lib/calculations/finance";
import { OrdersClient } from "@/components/orders/OrdersClient";

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  const user = await requireUser();
  const sp = await searchParams;

  const [orders, customers, products, partners] = await Promise.all([
    prisma.order.findMany({
      where: { businessId: user.businessId },
      include: {
        customer: { select: { id: true, name: true, phone: true } },
        assignedPartner: { select: { id: true, name: true } },
        items: { include: { product: { select: { name: true } } } },
        payments: true,
        refunds: true,
      },
      orderBy: { orderDate: "desc" },
    }),
    prisma.customer.findMany({
      where: { businessId: user.businessId, isArchived: false },
      select: { id: true, name: true, phone: true, deliveryAddress: true },
      orderBy: { name: "asc" },
    }),
    prisma.product.findMany({
      where: { businessId: user.businessId, isActive: true },
      select: {
        id: true,
        name: true,
        sku: true,
        sellingPrice: true,
        currentUnitCost: true,
      },
      orderBy: { name: "asc" },
    }),
    prisma.user.findMany({
      where: { businessId: user.businessId, isActive: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const serializedOrders = orders.map((o) => {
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
      subtotal: toNumber(o.subtotal),
      discount: toNumber(o.discount),
      deliveryCharge: toNumber(o.deliveryCharge),
      otherCharges: toNumber(o.otherCharges),
      finalAmount: toNumber(o.finalAmount),
      directPackagingCost: toNumber(o.directPackagingCost),
      directDeliveryCost: toNumber(o.directDeliveryCost),
      otherDirectCost: toNumber(o.otherDirectCost),
      items: o.items.map((i) => ({
        ...i,
        quantity: toNumber(i.quantity),
        unitSellingPrice: toNumber(i.unitSellingPrice),
        unitCostSnapshot: toNumber(i.unitCostSnapshot),
        discount: toNumber(i.discount),
        lineTotal: toNumber(i.lineTotal),
      })),
      ...bal,
    };
  });

  return (
    <OrdersClient
      initialOrders={serializedOrders}
      customers={customers}
      products={products.map((p) => ({
        ...p,
        sellingPrice: toNumber(p.sellingPrice),
        currentUnitCost: toNumber(p.currentUnitCost),
      }))}
      partners={partners}
      openNewModal={sp.new === "1"}
    />
  );
}

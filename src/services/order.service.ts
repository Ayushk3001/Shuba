import { OrderStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { calculateOrderFinancials } from "@/lib/calculations/finance";
import { toNumber, roundMoney } from "@/lib/utils/format";
import { recordAuditLog } from "@/lib/auth/audit";
import {
  adjustOrderInventoryDelta,
  syncOrderInventoryOnStatusChange,
} from "@/services/inventory.service";

export async function generateOrderNumber(
  businessId: string,
  tx: Prisma.TransactionClient = prisma
): Promise<string> {
  const year = new Date().getFullYear();
  const count = await tx.order.count({ where: { businessId } });
  return `SHB-${year}-${String(count + 1).padStart(4, "0")}`;
}

export interface OrderInputData {
  customerId: string;
  assignedPartnerId?: string;
  orderDate: string;
  expectedDeliveryDate?: string;
  orderType: "CORPORATE_GIFTING" | "RETURN_GIFTS" | "INDIVIDUAL_GIFTING" | "CUSTOMIZED_HAMPERS" | "OTHER";
  priority: "LOW" | "NORMAL" | "HIGH" | "URGENT";
  description?: string;
  deliveryAddress?: string;
  discount: number;
  deliveryCharge: number;
  otherCharges: number;
  directPackagingCost: number;
  directDeliveryCost: number;
  otherDirectCost: number;
  customizationNotes?: string;
  packagingNotes?: string;
  customerNotes?: string;
  internalNotes?: string;
  items: Array<{
    productId: string;
    description?: string;
    quantity: number;
    unitSellingPrice: number;
    discount: number;
  }>;
}

export async function createOrder(
  businessId: string,
  userId: string,
  input: OrderInputData
) {
  return prisma.$transaction(async (tx) => {
    const productIds = [...new Set(input.items.map((i) => i.productId))];
    const products = await tx.product.findMany({
      where: { id: { in: productIds }, businessId },
    });
    const productMap = new Map(products.map((p) => [p.id, p]));

    const resolvedItems = input.items.map((item) => {
      const product = productMap.get(item.productId);
      if (!product) {
        throw new Error(`Product ${item.productId} not found`);
      }
      const unitCostSnapshot = toNumber(product.currentUnitCost);
      const gross = item.quantity * item.unitSellingPrice;
      const lineDisc = Math.max(0, Math.min(gross, item.discount || 0));
      const lineTotal = roundMoney(gross - lineDisc);

      return {
        productId: item.productId,
        description: item.description || null,
        quantity: item.quantity,
        unitSellingPrice: item.unitSellingPrice,
        unitCostSnapshot,
        discount: lineDisc,
        lineTotal,
      };
    });

    const financials = calculateOrderFinancials({
      items: resolvedItems,
      orderDiscount: input.discount,
      deliveryCharge: input.deliveryCharge,
      otherCharges: input.otherCharges,
      directPackagingCost: input.directPackagingCost,
      directDeliveryCost: input.directDeliveryCost,
      otherDirectCost: input.otherDirectCost,
    });

    const orderNumber = await generateOrderNumber(businessId, tx);

    const order = await tx.order.create({
      data: {
        businessId,
        orderNumber,
        customerId: input.customerId,
        assignedPartnerId: input.assignedPartnerId || null,
        createdById: userId,
        orderDate: new Date(input.orderDate),
        expectedDeliveryDate: input.expectedDeliveryDate
          ? new Date(input.expectedDeliveryDate)
          : null,
        orderType: input.orderType,
        priority: input.priority,
        status: "NEW",
        stockState: "NONE",
        description: input.description || null,
        deliveryAddress: input.deliveryAddress || null,
        subtotal: financials.subtotal,
        discount: input.discount,
        deliveryCharge: input.deliveryCharge,
        otherCharges: input.otherCharges,
        finalAmount: financials.finalAmount,
        directPackagingCost: input.directPackagingCost,
        directDeliveryCost: input.directDeliveryCost,
        otherDirectCost: input.otherDirectCost,
        customizationNotes: input.customizationNotes || null,
        packagingNotes: input.packagingNotes || null,
        customerNotes: input.customerNotes || null,
        internalNotes: input.internalNotes || null,
        items: {
          create: resolvedItems,
        },
        statusHistory: {
          create: {
            fromStatus: null,
            toStatus: "NEW",
            changedById: userId,
            notes: "Order created",
          },
        },
      },
      include: { items: true },
    });

    await recordAuditLog(
      {
        businessId,
        userId,
        action: "CREATE_ORDER",
        entityType: "ORDER",
        entityId: order.id,
        details: { orderNumber, finalAmount: financials.finalAmount },
      },
      tx
    );

    return order;
  });
}

export async function updateOrder(
  businessId: string,
  userId: string,
  orderId: string,
  input: OrderInputData
) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.order.findFirst({
      where: { id: orderId, businessId },
      include: { items: true },
    });
    if (!existing) throw new Error("Order not found");
    if (existing.status === "CANCELLED") {
      throw new Error("Cancelled orders cannot be edited.");
    }

    const existingCostByProduct = new Map(
      existing.items.map((i) => [i.productId, toNumber(i.unitCostSnapshot)])
    );

    const productIds = [...new Set(input.items.map((i) => i.productId))];
    const products = await tx.product.findMany({
      where: { id: { in: productIds }, businessId },
    });
    const productMap = new Map(products.map((p) => [p.id, p]));

    const resolvedItems = input.items.map((item) => {
      const product = productMap.get(item.productId);
      if (!product) throw new Error(`Product ${item.productId} not found`);

      // Preserve historical cost snapshot if product was already on this order
      const unitCostSnapshot =
        existingCostByProduct.get(item.productId) ?? toNumber(product.currentUnitCost);
      const gross = item.quantity * item.unitSellingPrice;
      const lineDisc = Math.max(0, Math.min(gross, item.discount || 0));
      const lineTotal = roundMoney(gross - lineDisc);

      return {
        productId: item.productId,
        description: item.description || null,
        quantity: item.quantity,
        unitSellingPrice: item.unitSellingPrice,
        unitCostSnapshot,
        discount: lineDisc,
        lineTotal,
      };
    });

    const financials = calculateOrderFinancials({
      items: resolvedItems,
      orderDiscount: input.discount,
      deliveryCharge: input.deliveryCharge,
      otherCharges: input.otherCharges,
      directPackagingCost: input.directPackagingCost,
      directDeliveryCost: input.directDeliveryCost,
      otherDirectCost: input.otherDirectCost,
    });

    // Adjust inventory by delta if already confirmed/reserved/deducted
    await adjustOrderInventoryDelta(tx, {
      businessId,
      orderId: existing.id,
      orderNumber: existing.orderNumber,
      stockState: existing.stockState,
      oldItems: existing.items.map((i) => ({
        productId: i.productId,
        quantity: toNumber(i.quantity),
      })),
      newItems: resolvedItems.map((i) => ({
        productId: i.productId,
        quantity: i.quantity,
      })),
      userId,
    });

    await tx.orderItem.deleteMany({ where: { orderId: existing.id } });

    const updated = await tx.order.update({
      where: { id: existing.id },
      data: {
        customerId: input.customerId,
        assignedPartnerId: input.assignedPartnerId || null,
        orderDate: new Date(input.orderDate),
        expectedDeliveryDate: input.expectedDeliveryDate
          ? new Date(input.expectedDeliveryDate)
          : null,
        orderType: input.orderType,
        priority: input.priority,
        description: input.description || null,
        deliveryAddress: input.deliveryAddress || null,
        subtotal: financials.subtotal,
        discount: input.discount,
        deliveryCharge: input.deliveryCharge,
        otherCharges: input.otherCharges,
        finalAmount: financials.finalAmount,
        directPackagingCost: input.directPackagingCost,
        directDeliveryCost: input.directDeliveryCost,
        otherDirectCost: input.otherDirectCost,
        customizationNotes: input.customizationNotes || null,
        packagingNotes: input.packagingNotes || null,
        customerNotes: input.customerNotes || null,
        internalNotes: input.internalNotes || null,
        items: {
          create: resolvedItems,
        },
      },
      include: { items: true },
    });

    await recordAuditLog(
      {
        businessId,
        userId,
        action: "UPDATE_ORDER",
        entityType: "ORDER",
        entityId: updated.id,
        details: { orderNumber: updated.orderNumber, finalAmount: financials.finalAmount },
      },
      tx
    );

    return updated;
  });
}

export async function updateOrderStatus(
  businessId: string,
  userId: string,
  orderId: string,
  newStatus: OrderStatus,
  notes?: string
) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: { id: orderId, businessId },
    });
    if (!order) throw new Error("Order not found");
    if (order.status === newStatus) {
      return order;
    }
    if (order.status === "CANCELLED") {
      throw new Error("Cannot change status of a cancelled order.");
    }

    const nextStockState = await syncOrderInventoryOnStatusChange(tx, {
      orderId: order.id,
      newStatus,
      userId,
    });

    const updated = await tx.order.update({
      where: { id: order.id },
      data: {
        status: newStatus,
        stockState: nextStockState,
        statusHistory: {
          create: {
            fromStatus: order.status,
            toStatus: newStatus,
            changedById: userId,
            notes: notes || null,
          },
        },
      },
    });

    await recordAuditLog(
      {
        businessId,
        userId,
        action: "UPDATE_ORDER_STATUS",
        entityType: "ORDER",
        entityId: order.id,
        details: {
          orderNumber: order.orderNumber,
          fromStatus: order.status,
          toStatus: newStatus,
        },
      },
      tx
    );

    return updated;
  });
}

export async function duplicateOrder(
  businessId: string,
  userId: string,
  orderId: string
) {
  const source = await prisma.order.findFirst({
    where: { id: orderId, businessId },
    include: { items: true },
  });
  if (!source) throw new Error("Source order not found");

  return createOrder(businessId, userId, {
    customerId: source.customerId,
    assignedPartnerId: source.assignedPartnerId ?? undefined,
    orderDate: new Date().toISOString().slice(0, 10),
    expectedDeliveryDate: undefined,
    orderType: source.orderType,
    priority: source.priority,
    description: source.description ?? undefined,
    deliveryAddress: source.deliveryAddress ?? undefined,
    discount: toNumber(source.discount),
    deliveryCharge: toNumber(source.deliveryCharge),
    otherCharges: toNumber(source.otherCharges),
    directPackagingCost: toNumber(source.directPackagingCost),
    directDeliveryCost: toNumber(source.directDeliveryCost),
    otherDirectCost: toNumber(source.otherDirectCost),
    customizationNotes: source.customizationNotes ?? undefined,
    packagingNotes: source.packagingNotes ?? undefined,
    customerNotes: source.customerNotes ?? undefined,
    internalNotes: source.internalNotes
      ? `${source.internalNotes} (Duplicated from ${source.orderNumber})`
      : `Duplicated from ${source.orderNumber}`,
    items: source.items.map((item) => ({
      productId: item.productId,
      description: item.description ?? undefined,
      quantity: toNumber(item.quantity),
      unitSellingPrice: toNumber(item.unitSellingPrice),
      discount: toNumber(item.discount),
    })),
  });
}

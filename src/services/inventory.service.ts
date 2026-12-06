import { MovementType, OrderStatus, OrderStockState, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { toNumber } from "@/lib/utils/format";
import { recordAuditLog } from "@/lib/auth/audit";

export interface StockMovementInput {
  businessId: string;
  inventoryItemId: string;
  movementType: MovementType;
  quantity: number;
  unitCost?: number;
  reason: string;
  referenceType?: string;
  referenceId?: string;
  operationKey?: string;
  recordedById: string;
  movementDate?: Date;
}

export async function recordStockMovement(
  input: StockMovementInput,
  tx?: Prisma.TransactionClient
) {
  const execute = async (db: Prisma.TransactionClient) => {
    if (input.operationKey) {
      const existing = await db.inventoryMovement.findUnique({
        where: { operationKey: input.operationKey },
      });
      if (existing) {
        return existing;
      }
    }

    const item = await db.inventoryItem.findUnique({
      where: { id: input.inventoryItemId },
    });
    if (!item || item.businessId !== input.businessId) {
      throw new Error("Inventory item not found");
    }

    const currentAvail = toNumber(item.availableQty);
    const currentReserved = toNumber(item.reservedQty);
    const qty = Math.abs(input.quantity);

    let nextAvail = currentAvail;
    let nextReserved = currentReserved;

    switch (input.movementType) {
      case "STOCK_IN":
      case "PURCHASE_ENTRY":
      case "RETURN":
      case "ORDER_RESTORE":
        nextAvail = currentAvail + qty;
        break;

      case "STOCK_OUT":
      case "DAMAGED":
      case "ORDER_DEDUCT":
        nextAvail = currentAvail - qty;
        if (nextAvail < 0) {
          throw new Error(`Insufficient stock for "${item.name}". Available: ${currentAvail}, Requested: ${qty}`);
        }
        break;

      case "ADJUSTMENT":
        // Adjustment sets quantity delta directly or positive/negative; here input.quantity is signed if passed directly, or we handle positive addition
        nextAvail = currentAvail + input.quantity;
        if (nextAvail < 0) {
          throw new Error(`Stock adjustment cannot make "${item.name}" negative.`);
        }
        break;

      case "RESERVE":
        nextAvail = currentAvail - qty;
        if (nextAvail < 0) {
          throw new Error(`Insufficient available stock to reserve "${item.name}". Available: ${currentAvail}, Requested: ${qty}`);
        }
        nextReserved = currentReserved + qty;
        break;

      case "RELEASE":
        nextReserved = Math.max(0, currentReserved - qty);
        nextAvail = currentAvail + Math.min(currentReserved, qty);
        break;
    }

    await db.inventoryItem.update({
      where: { id: item.id },
      data: {
        availableQty: nextAvail,
        reservedQty: nextReserved,
        ...(input.movementType === "PURCHASE_ENTRY" && input.unitCost !== undefined
          ? { purchaseCost: input.unitCost }
          : {}),
      },
    });

    const movement = await db.inventoryMovement.create({
      data: {
        businessId: input.businessId,
        inventoryItemId: item.id,
        movementType: input.movementType,
        quantity: input.movementType === "ADJUSTMENT" ? input.quantity : qty,
        previousQty: currentAvail,
        newQty: nextAvail,
        unitCost: input.unitCost,
        reason: input.reason,
        referenceType: input.referenceType,
        referenceId: input.referenceId,
        operationKey: input.operationKey,
        recordedById: input.recordedById,
        movementDate: input.movementDate ?? new Date(),
      },
    });

    return movement;
  };

  if (tx) {
    return execute(tx);
  }
  return prisma.$transaction(execute);
}

/**
 * Finalizes a reservation when an order is dispatched/delivered under RESERVE_ON_CONFIRM.
 */
async function finalizeReservedItem(
  db: Prisma.TransactionClient,
  params: {
    businessId: string;
    inventoryItemId: string;
    quantity: number;
    orderId: string;
    orderNumber: string;
    userId: string;
  }
) {
  const opKey = `ORDER_FINALIZE:${params.orderId}:${params.inventoryItemId}`;
  const existing = await db.inventoryMovement.findUnique({
    where: { operationKey: opKey },
  });
  if (existing) return;

  const item = await db.inventoryItem.findUnique({
    where: { id: params.inventoryItemId },
  });
  if (!item) return;

  const currentReserved = toNumber(item.reservedQty);
  const currentAvail = toNumber(item.availableQty);
  const releaseFromReserved = Math.min(currentReserved, params.quantity);
  const remainderFromAvail = params.quantity - releaseFromReserved;

  if (remainderFromAvail > currentAvail) {
    throw new Error(`Insufficient stock for "${item.name}" to dispatch order ${params.orderNumber}.`);
  }

  await db.inventoryItem.update({
    where: { id: item.id },
    data: {
      reservedQty: currentReserved - releaseFromReserved,
      availableQty: currentAvail - remainderFromAvail,
    },
  });

  await db.inventoryMovement.create({
    data: {
      businessId: params.businessId,
      inventoryItemId: item.id,
      movementType: "ORDER_DEDUCT",
      quantity: params.quantity,
      previousQty: currentAvail,
      newQty: currentAvail - remainderFromAvail,
      reason: `Dispatched order ${params.orderNumber} (finalized reservation)`,
      referenceType: "ORDER",
      referenceId: params.orderId,
      operationKey: opKey,
      recordedById: params.userId,
    },
  });
}

/**
 * Applies inventory reservation, deduction, or release rules on order status transition.
 */
export async function syncOrderInventoryOnStatusChange(
  db: Prisma.TransactionClient,
  params: {
    orderId: string;
    newStatus: OrderStatus;
    userId: string;
  }
): Promise<OrderStockState> {
  const order = await db.order.findUnique({
    where: { id: params.orderId },
    include: {
      business: true,
      items: {
        include: {
          product: {
            include: { inventoryItem: true },
          },
        },
      },
    },
  });

  if (!order) throw new Error("Order not found");

  const policy = order.business.inventoryPolicy;
  let nextStockState = order.stockState;

  // 1. Cancellation releases or restores stock exactly once
  if (params.newStatus === "CANCELLED") {
    if (order.stockState === "RESERVED") {
      for (const item of order.items) {
        if (!item.product.inventoryItem) continue;
        await recordStockMovement(
          {
            businessId: order.businessId,
            inventoryItemId: item.product.inventoryItem.id,
            movementType: "RELEASE",
            quantity: toNumber(item.quantity),
            reason: `Released reservation on order ${order.orderNumber} cancellation`,
            referenceType: "ORDER",
            referenceId: order.id,
            operationKey: `ORDER_CANCEL_RELEASE:${order.id}:${item.product.inventoryItem.id}`,
            recordedById: params.userId,
          },
          db
        );
      }
      nextStockState = "RELEASED";
    } else if (order.stockState === "DEDUCTED") {
      for (const item of order.items) {
        if (!item.product.inventoryItem) continue;
        await recordStockMovement(
          {
            businessId: order.businessId,
            inventoryItemId: item.product.inventoryItem.id,
            movementType: "ORDER_RESTORE",
            quantity: toNumber(item.quantity),
            reason: `Restored stock on order ${order.orderNumber} cancellation`,
            referenceType: "ORDER",
            referenceId: order.id,
            operationKey: `ORDER_CANCEL_RESTORE:${order.id}:${item.product.inventoryItem.id}`,
            recordedById: params.userId,
          },
          db
        );
      }
      nextStockState = "RELEASED";
    }
    return nextStockState;
  }

  // 2. Active statuses past NEW
  const isConfirmedOrLater = params.newStatus !== "NEW";
  const isDispatchedOrDelivered =
    params.newStatus === "DISPATCHED" || params.newStatus === "DELIVERED";

  if (isConfirmedOrLater && (order.stockState === "NONE" || order.stockState === "RELEASED")) {
    const useReserve = policy === "RESERVE_ON_CONFIRM" && !isDispatchedOrDelivered;
    const movementType: MovementType = useReserve ? "RESERVE" : "ORDER_DEDUCT";
    const keyPrefix = useReserve ? "ORDER_RESERVE" : "ORDER_DEDUCT";

    for (const item of order.items) {
      if (!item.product.inventoryItem) continue;
      await recordStockMovement(
        {
          businessId: order.businessId,
          inventoryItemId: item.product.inventoryItem.id,
          movementType,
          quantity: toNumber(item.quantity),
          reason: `${useReserve ? "Reserved" : "Deducted"} stock for order ${order.orderNumber}`,
          referenceType: "ORDER",
          referenceId: order.id,
          operationKey: `${keyPrefix}:${order.id}:${item.id}`,
          recordedById: params.userId,
        },
        db
      );
    }

    nextStockState = useReserve ? "RESERVED" : "DEDUCTED";
  } else if (isDispatchedOrDelivered && order.stockState === "RESERVED") {
    for (const item of order.items) {
      if (!item.product.inventoryItem) continue;
      await finalizeReservedItem(db, {
        businessId: order.businessId,
        inventoryItemId: item.product.inventoryItem.id,
        quantity: toNumber(item.quantity),
        orderId: order.id,
        orderNumber: order.orderNumber,
        userId: params.userId,
      });
    }
    nextStockState = "DEDUCTED";
  }

  return nextStockState;
}

/**
 * Adjusts stock/reservations by delta when an already-confirmed order's items are edited.
 */
export async function adjustOrderInventoryDelta(
  db: Prisma.TransactionClient,
  params: {
    businessId: string;
    orderId: string;
    orderNumber: string;
    stockState: OrderStockState;
    oldItems: Array<{ productId: string; quantity: number }>;
    newItems: Array<{ productId: string; quantity: number }>;
    userId: string;
  }
) {
  if (params.stockState !== "RESERVED" && params.stockState !== "DEDUCTED") {
    return;
  }

  const productDelta = new Map<string, number>();
  for (const item of params.oldItems) {
    productDelta.set(item.productId, (productDelta.get(item.productId) ?? 0) - item.quantity);
  }
  for (const item of params.newItems) {
    productDelta.set(item.productId, (productDelta.get(item.productId) ?? 0) + item.quantity);
  }

  for (const [productId, delta] of productDelta.entries()) {
    if (Math.abs(delta) < 0.0001) continue;

    const inv = await db.inventoryItem.findUnique({
      where: { productId },
    });
    if (!inv) continue;

    if (delta > 0) {
      await recordStockMovement(
        {
          businessId: params.businessId,
          inventoryItemId: inv.id,
          movementType: params.stockState === "RESERVED" ? "RESERVE" : "ORDER_DEDUCT",
          quantity: delta,
          reason: `Order ${params.orderNumber} edited (+${delta})`,
          referenceType: "ORDER_EDIT",
          referenceId: params.orderId,
          recordedById: params.userId,
        },
        db
      );
    } else {
      await recordStockMovement(
        {
          businessId: params.businessId,
          inventoryItemId: inv.id,
          movementType: params.stockState === "RESERVED" ? "RELEASE" : "ORDER_RESTORE",
          quantity: Math.abs(delta),
          reason: `Order ${params.orderNumber} edited (${delta})`,
          referenceType: "ORDER_EDIT",
          referenceId: params.orderId,
          recordedById: params.userId,
        },
        db
      );
    }
  }
}

export async function getLowStockItems(businessId: string) {
  const items = await prisma.inventoryItem.findMany({
    where: {
      businessId,
      isArchived: false,
    },
    include: {
      supplier: true,
      product: true,
    },
    orderBy: { availableQty: "asc" },
  });

  return items.filter(
    (item) => toNumber(item.availableQty) <= toNumber(item.minStockLevel)
  );
}

export async function logInventoryAudit(
  businessId: string,
  userId: string,
  action: string,
  entityId: string,
  details: Record<string, unknown>
) {
  await recordAuditLog({
    businessId,
    userId,
    action,
    entityType: "INVENTORY_ITEM",
    entityId,
    details,
  });
}

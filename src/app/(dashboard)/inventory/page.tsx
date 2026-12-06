import React from "react";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { toNumber } from "@/lib/utils/format";
import { InventoryClient } from "@/components/inventory/InventoryClient";

export default async function InventoryPage() {
  const user = await requireUser();
  const [items, movements, suppliers, supplierCategories] = await Promise.all([
    prisma.inventoryItem.findMany({
      where: { businessId: user.businessId, isArchived: false },
      include: { supplier: true },
      orderBy: { name: "asc" },
    }),
    prisma.inventoryMovement.findMany({
      where: { businessId: user.businessId },
      include: {
        inventoryItem: { select: { name: true, sku: true, unitOfMeasure: true } },
        recordedBy: { select: { name: true } },
      },
      orderBy: { movementDate: "desc" },
      take: 100,
    }),
    prisma.supplier.findMany({
      where: { businessId: user.businessId, isArchived: false },
      include: { category: true },
      orderBy: { name: "asc" },
    }),
    prisma.supplierCategory.findMany({
      where: { businessId: user.businessId },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <InventoryClient
      initialItems={items.map((i) => ({
        ...i,
        availableQty: toNumber(i.availableQty),
        reservedQty: toNumber(i.reservedQty),
        minStockLevel: toNumber(i.minStockLevel),
        purchaseCost: toNumber(i.purchaseCost),
      }))}
      initialMovements={movements.map((m) => ({
        ...m,
        quantity: toNumber(m.quantity),
        previousQty: toNumber(m.previousQty),
        newQty: toNumber(m.newQty),
        unitCost: m.unitCost !== null ? toNumber(m.unitCost) : null,
      }))}
      initialSuppliers={suppliers}
      initialSupplierCategories={supplierCategories}
    />
  );
}

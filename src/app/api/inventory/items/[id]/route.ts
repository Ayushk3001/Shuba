import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/auth/session";
import { inventoryItemSchema } from "@/lib/validations/product";
import { recordAuditLog } from "@/lib/auth/audit";
import { toNumber } from "@/lib/utils/format";

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireApiUser();
    const { id } = await context.params;
    const body = await req.json();
    const parsed = inventoryItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid inventory item" },
        { status: 400 }
      );
    }

    const existing = await prisma.inventoryItem.findFirst({
      where: { id, businessId: user.businessId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Inventory item not found" }, { status: 404 });
    }

    const d = parsed.data;
    const updated = await prisma.$transaction(async (tx) => {
      const prevQty = toNumber(existing.availableQty);
      const nextQty = d.initialQty !== undefined ? d.initialQty : prevQty;
      const delta = nextQty - prevQty;

      const item = await tx.inventoryItem.update({
        where: { id },
        data: {
          name: d.name,
          sku: d.sku,
          itemType: d.itemType,
          unitOfMeasure: d.unitOfMeasure,
          minStockLevel: d.minStockLevel,
          purchaseCost: d.purchaseCost,
          supplierId: d.supplierId || null,
          availableQty: nextQty,
        },
      });

      if (Math.abs(delta) > 0.0001) {
        await tx.inventoryMovement.create({
          data: {
            businessId: user.businessId,
            inventoryItemId: item.id,
            movementType: "ADJUSTMENT",
            quantity: delta,
            previousQty: prevQty,
            newQty: nextQty,
            unitCost: d.purchaseCost,
            reason: "Stock updated via inventory item edit",
            recordedById: user.id,
          },
        });
      }

      await recordAuditLog(
        {
          businessId: user.businessId,
          userId: user.id,
          action: "UPDATE_INVENTORY_ITEM",
          entityType: "INVENTORY_ITEM",
          entityId: item.id,
          details: { name: item.name, sku: item.sku },
        },
        tx
      );

      return item;
    });

    return NextResponse.json({ item: updated });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update inventory item" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireApiUser();
    const { id } = await context.params;

    const existing = await prisma.inventoryItem.findFirst({
      where: { id, businessId: user.businessId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Inventory item not found" }, { status: 404 });
    }

    await prisma.$transaction(async (tx) => {
      await tx.inventoryItem.delete({ where: { id } });

      await recordAuditLog(
        {
          businessId: user.businessId,
          userId: user.id,
          action: "DELETE_INVENTORY_ITEM",
          entityType: "INVENTORY_ITEM",
          entityId: id,
          details: { name: existing.name, sku: existing.sku },
        },
        tx
      );
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete inventory item" },
      { status: 500 }
    );
  }
}

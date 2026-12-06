import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/auth/session";
import { productSchema } from "@/lib/validations/product";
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
    const parsed = productSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid product data" },
        { status: 400 }
      );
    }

    const existing = await prisma.product.findFirst({
      where: { id, businessId: user.businessId },
      include: { inventoryItem: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    const d = parsed.data;
    const updated = await prisma.$transaction(async (tx) => {
      const prod = await tx.product.update({
        where: { id },
        data: {
          categoryId: d.categoryId || null,
          name: d.name,
          sku: d.sku,
          description: d.description || null,
          sellingPrice: d.sellingPrice,
          currentUnitCost: d.currentUnitCost,
          imageUrl: d.imageUrl || null,
          isActive: d.isActive,
        },
      });

      if (existing.inventoryItem) {
        const prevQty = toNumber(existing.inventoryItem.availableQty);
        const nextQty =
          d.initialStock !== undefined ? d.initialStock : prevQty;
        const delta = nextQty - prevQty;

        await tx.inventoryItem.update({
          where: { id: existing.inventoryItem.id },
          data: {
            name: d.name,
            sku: d.sku,
            unitOfMeasure:
              d.unitOfMeasure || existing.inventoryItem.unitOfMeasure,
            minStockLevel:
              d.minStockLevel !== undefined
                ? d.minStockLevel
                : existing.inventoryItem.minStockLevel,
            purchaseCost: d.currentUnitCost,
            availableQty: nextQty,
          },
        });

        if (Math.abs(delta) > 0.0001) {
          await tx.inventoryMovement.create({
            data: {
              businessId: user.businessId,
              inventoryItemId: existing.inventoryItem.id,
              movementType: "ADJUSTMENT",
              quantity: delta,
              previousQty: prevQty,
              newQty: nextQty,
              unitCost: d.currentUnitCost,
              reason: "Stock updated via product edit",
              recordedById: user.id,
            },
          });
        }
      } else if (d.createInventoryItem) {
        const initialStock = d.initialStock ?? 0;
        const inv = await tx.inventoryItem.create({
          data: {
            businessId: user.businessId,
            productId: prod.id,
            name: d.name,
            sku: d.sku,
            itemType: "FINISHED_PRODUCT",
            availableQty: initialStock,
            unitOfMeasure: d.unitOfMeasure || "pcs",
            minStockLevel: d.minStockLevel ?? 5,
            purchaseCost: d.currentUnitCost,
          },
        });

        if (initialStock > 0) {
          await tx.inventoryMovement.create({
            data: {
              businessId: user.businessId,
              inventoryItemId: inv.id,
              movementType: "STOCK_IN",
              quantity: initialStock,
              previousQty: 0,
              newQty: initialStock,
              unitCost: d.currentUnitCost,
              reason: "Initial stock enabled on product edit",
              recordedById: user.id,
            },
          });
        }
      }

      await recordAuditLog(
        {
          businessId: user.businessId,
          userId: user.id,
          action: "UPDATE_PRODUCT",
          entityType: "PRODUCT",
          entityId: prod.id,
          details: { name: prod.name, sku: prod.sku, currentUnitCost: d.currentUnitCost },
        },
        tx
      );

      return prod;
    });

    return NextResponse.json({ product: updated });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update product" },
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

    const existing = await prisma.product.findFirst({
      where: { id, businessId: user.businessId },
      include: {
        inventoryItem: true,
        _count: { select: { orderItems: true } },
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    if (existing._count.orderItems > 0) {
      return NextResponse.json(
        {
          error: `Cannot delete "${existing.name}" because it is linked to ${existing._count.orderItems} order item(s). Mark it as Inactive instead to preserve order history.`,
        },
        { status: 400 }
      );
    }

    await prisma.$transaction(async (tx) => {
      if (existing.inventoryItem) {
        await tx.inventoryItem.delete({
          where: { id: existing.inventoryItem.id },
        });
      }
      await tx.product.delete({ where: { id } });

      await recordAuditLog(
        {
          businessId: user.businessId,
          userId: user.id,
          action: "DELETE_PRODUCT",
          entityType: "PRODUCT",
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
      { error: err instanceof Error ? err.message : "Failed to delete product" },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/auth/session";
import { inventoryItemSchema, supplierSchema } from "@/lib/validations/product";
import { recordAuditLog } from "@/lib/auth/audit";

export async function GET() {
  try {
    const user = await requireApiUser();
    const [items, movements, suppliers, supplierCategories] = await Promise.all([
      prisma.inventoryItem.findMany({
        where: { businessId: user.businessId, isArchived: false },
        include: { supplier: true, product: true },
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

    return NextResponse.json({ items, movements, suppliers, supplierCategories });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Failed to load inventory" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireApiUser();
    const body = await req.json();

    if (body.kind === "SUPPLIER") {
      const parsed = supplierSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "Invalid supplier data" },
          { status: 400 }
        );
      }
      const supplier = await prisma.supplier.create({
        data: {
          businessId: user.businessId,
          name: parsed.data.name,
          categoryId: parsed.data.categoryId || null,
          phone: parsed.data.phone || null,
          email: parsed.data.email || null,
          address: parsed.data.address || null,
          notes: parsed.data.notes || null,
        },
        include: { category: true },
      });
      await recordAuditLog({
        businessId: user.businessId,
        userId: user.id,
        action: "CREATE_SUPPLIER",
        entityType: "SUPPLIER",
        entityId: supplier.id,
        details: { name: supplier.name },
      });
      return NextResponse.json({ supplier }, { status: 201 });
    }

    const parsed = inventoryItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid inventory item" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const item = await prisma.$transaction(async (tx) => {
      const initialQty = d.initialQty ?? 0;
      const created = await tx.inventoryItem.create({
        data: {
          businessId: user.businessId,
          name: d.name,
          sku: d.sku,
          itemType: d.itemType,
          unitOfMeasure: d.unitOfMeasure,
          minStockLevel: d.minStockLevel,
          purchaseCost: d.purchaseCost,
          supplierId: d.supplierId || null,
          availableQty: initialQty,
        },
      });

      if (initialQty > 0) {
        await tx.inventoryMovement.create({
          data: {
            businessId: user.businessId,
            inventoryItemId: created.id,
            movementType: "STOCK_IN",
            quantity: initialQty,
            previousQty: 0,
            newQty: initialQty,
            unitCost: d.purchaseCost,
            reason: "Opening stock",
            recordedById: user.id,
          },
        });
      }

      await recordAuditLog(
        {
          businessId: user.businessId,
          userId: user.id,
          action: "CREATE_INVENTORY_ITEM",
          entityType: "INVENTORY_ITEM",
          entityId: created.id,
          details: { name: created.name, sku: created.sku },
        },
        tx
      );

      return created;
    });

    return NextResponse.json({ item }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save" },
      { status: 500 }
    );
  }
}

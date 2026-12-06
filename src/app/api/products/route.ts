import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/auth/session";
import { productSchema } from "@/lib/validations/product";
import { recordAuditLog } from "@/lib/auth/audit";

export async function GET() {
  try {
    const user = await requireApiUser();
    const [products, categories] = await Promise.all([
      prisma.product.findMany({
        where: { businessId: user.businessId },
        include: { category: true, inventoryItem: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.productCategory.findMany({
        where: { businessId: user.businessId },
        orderBy: { name: "asc" },
      }),
    ]);

    return NextResponse.json({ products, categories });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Failed to load products" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireApiUser();
    const body = await req.json();
    const parsed = productSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid product data" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const product = await prisma.$transaction(async (tx) => {
      const created = await tx.product.create({
        data: {
          businessId: user.businessId,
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

      if (d.createInventoryItem) {
        const initialStock = d.initialStock ?? 0;
        const inv = await tx.inventoryItem.create({
          data: {
            businessId: user.businessId,
            productId: created.id,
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
              reason: "Initial stock on product creation",
              recordedById: user.id,
            },
          });
        }
      }

      await recordAuditLog(
        {
          businessId: user.businessId,
          userId: user.id,
          action: "CREATE_PRODUCT",
          entityType: "PRODUCT",
          entityId: created.id,
          details: { name: created.name, sku: created.sku },
        },
        tx
      );

      return created;
    });

    return NextResponse.json({ product }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create product" },
      { status: 500 }
    );
  }
}

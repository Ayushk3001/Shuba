import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/auth/session";
import { productSchema } from "@/lib/validations/product";
import { recordAuditLog } from "@/lib/auth/audit";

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
    });
    if (!existing) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    const d = parsed.data;
    const updated = await prisma.product.update({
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

    await recordAuditLog({
      businessId: user.businessId,
      userId: user.id,
      action: "UPDATE_PRODUCT",
      entityType: "PRODUCT",
      entityId: updated.id,
      details: { name: updated.name, currentUnitCost: d.currentUnitCost },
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

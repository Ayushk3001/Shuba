import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/auth/session";
import { supplierSchema } from "@/lib/validations/product";
import { recordAuditLog } from "@/lib/auth/audit";

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireApiUser();
    const { id } = await context.params;
    const body = await req.json();
    const parsed = supplierSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid supplier data" },
        { status: 400 }
      );
    }

    const existing = await prisma.supplier.findFirst({
      where: { id, businessId: user.businessId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Supplier not found" }, { status: 404 });
    }

    const d = parsed.data;
    const supplier = await prisma.supplier.update({
      where: { id },
      data: {
        name: d.name,
        categoryId: d.categoryId || null,
        phone: d.phone || null,
        email: d.email || null,
        address: d.address || null,
        notes: d.notes || null,
      },
      include: { category: true },
    });

    await recordAuditLog({
      businessId: user.businessId,
      userId: user.id,
      action: "UPDATE_SUPPLIER",
      entityType: "SUPPLIER",
      entityId: supplier.id,
      details: { name: supplier.name },
    });

    return NextResponse.json({ supplier });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update supplier" },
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

    const existing = await prisma.supplier.findFirst({
      where: { id, businessId: user.businessId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Supplier not found" }, { status: 404 });
    }

    await prisma.$transaction(async (tx) => {
      // Unlink supplier from inventory items and expenses before deleting
      await tx.inventoryItem.updateMany({
        where: { supplierId: id },
        data: { supplierId: null },
      });
      await tx.expense.updateMany({
        where: { supplierId: id },
        data: { supplierId: null },
      });
      await tx.supplier.delete({ where: { id } });

      await recordAuditLog(
        {
          businessId: user.businessId,
          userId: user.id,
          action: "DELETE_SUPPLIER",
          entityType: "SUPPLIER",
          entityId: id,
          details: { name: existing.name },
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
      { error: err instanceof Error ? err.message : "Failed to delete supplier" },
      { status: 500 }
    );
  }
}

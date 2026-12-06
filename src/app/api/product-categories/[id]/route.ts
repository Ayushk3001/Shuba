import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/auth/audit";

const categorySchema = z.object({
  name: z.string().trim().min(1, "Category name is required").max(80),
  description: z.string().trim().max(300).optional().or(z.literal("")),
});

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireApiUser();
    const { id } = await context.params;
    const body = await req.json();
    const parsed = categorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid category name" },
        { status: 400 }
      );
    }

    const existing = await prisma.productCategory.findFirst({
      where: { id, businessId: user.businessId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Category not found" }, { status: 404 });
    }

    const duplicate = await prisma.productCategory.findFirst({
      where: {
        businessId: user.businessId,
        id: { not: id },
        name: { equals: parsed.data.name, mode: "insensitive" },
      },
    });
    if (duplicate) {
      return NextResponse.json(
        { error: `Category "${duplicate.name}" already exists.` },
        { status: 409 }
      );
    }

    const category = await prisma.productCategory.update({
      where: { id },
      data: {
        name: parsed.data.name,
        description: parsed.data.description || null,
      },
    });

    await recordAuditLog({
      businessId: user.businessId,
      userId: user.id,
      action: "UPDATE_PRODUCT_CATEGORY",
      entityType: "PRODUCT_CATEGORY",
      entityId: category.id,
      details: { oldName: existing.name, newName: category.name },
    });

    return NextResponse.json({ category });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Failed to update category" },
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

    const existing = await prisma.productCategory.findFirst({
      where: { id, businessId: user.businessId },
      include: { _count: { select: { products: true } } },
    });
    if (!existing) {
      return NextResponse.json({ error: "Category not found" }, { status: 404 });
    }

    if (existing._count.products > 0) {
      return NextResponse.json(
        {
          error: `Cannot delete "${existing.name}" because ${existing._count.products} product(s) use it. Reassign those products first.`,
        },
        { status: 400 }
      );
    }

    await prisma.productCategory.delete({ where: { id } });

    await recordAuditLog({
      businessId: user.businessId,
      userId: user.id,
      action: "DELETE_PRODUCT_CATEGORY",
      entityType: "PRODUCT_CATEGORY",
      entityId: id,
      details: { name: existing.name },
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Failed to delete category" },
      { status: 500 }
    );
  }
}

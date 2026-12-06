import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/auth/audit";

const supplierCategorySchema = z.object({
  name: z.string().trim().min(1, "Category name is required").max(80),
});

export async function GET() {
  try {
    const user = await requireApiUser();
    const categories = await prisma.supplierCategory.findMany({
      where: { businessId: user.businessId },
      orderBy: { name: "asc" },
    });
    return NextResponse.json({ categories });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Failed to load supplier categories" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireApiUser();
    const body = await req.json();
    const parsed = supplierCategorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid category name" },
        { status: 400 }
      );
    }

    const existing = await prisma.supplierCategory.findFirst({
      where: {
        businessId: user.businessId,
        name: { equals: parsed.data.name, mode: "insensitive" },
      },
    });
    if (existing) {
      return NextResponse.json(
        { error: `Category "${existing.name}" already exists.` },
        { status: 409 }
      );
    }

    const category = await prisma.supplierCategory.create({
      data: {
        businessId: user.businessId,
        name: parsed.data.name,
      },
    });

    await recordAuditLog({
      businessId: user.businessId,
      userId: user.id,
      action: "CREATE_SUPPLIER_CATEGORY",
      entityType: "SUPPLIER_CATEGORY",
      entityId: category.id,
      details: { name: category.name },
    });

    return NextResponse.json({ category }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Failed to create supplier category" },
      { status: 500 }
    );
  }
}

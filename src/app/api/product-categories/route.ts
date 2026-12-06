import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/auth/audit";

const categorySchema = z.object({
  name: z.string().trim().min(1, "Category name is required").max(80),
  description: z.string().trim().max(300).optional().or(z.literal("")),
});

export async function GET() {
  try {
    const user = await requireApiUser();
    const categories = await prisma.productCategory.findMany({
      where: { businessId: user.businessId },
      include: { _count: { select: { products: true } } },
      orderBy: { name: "asc" },
    });
    return NextResponse.json({ categories });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Failed to load categories" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireApiUser();
    const body = await req.json();
    const parsed = categorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid category name" },
        { status: 400 }
      );
    }

    const existing = await prisma.productCategory.findFirst({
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

    const category = await prisma.productCategory.create({
      data: {
        businessId: user.businessId,
        name: parsed.data.name,
        description: parsed.data.description || null,
      },
    });

    await recordAuditLog({
      businessId: user.businessId,
      userId: user.id,
      action: "CREATE_PRODUCT_CATEGORY",
      entityType: "PRODUCT_CATEGORY",
      entityId: category.id,
      details: { name: category.name },
    });

    return NextResponse.json({ category }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Failed to create category" },
      { status: 500 }
    );
  }
}

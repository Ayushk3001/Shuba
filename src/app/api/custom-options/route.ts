import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/auth/audit";

const customOptionSchema = z.object({
  fieldKey: z.string().trim().min(1).max(60),
  label: z.string().trim().min(1, "Option name is required").max(80),
});

export async function GET(req: NextRequest) {
  try {
    const user = await requireApiUser();
    const { searchParams } = new URL(req.url);
    const fieldKey = searchParams.get("fieldKey")?.trim();

    const options = await prisma.customOption.findMany({
      where: {
        businessId: user.businessId,
        ...(fieldKey ? { fieldKey } : {}),
      },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json({ options });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Failed to load custom options" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireApiUser();
    const body = await req.json();
    const parsed = customOptionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid option" },
        { status: 400 }
      );
    }

    const existing = await prisma.customOption.findFirst({
      where: {
        businessId: user.businessId,
        fieldKey: parsed.data.fieldKey,
        label: { equals: parsed.data.label, mode: "insensitive" },
      },
    });
    if (existing) {
      return NextResponse.json({ option: existing }, { status: 200 });
    }

    const option = await prisma.customOption.create({
      data: {
        businessId: user.businessId,
        fieldKey: parsed.data.fieldKey,
        label: parsed.data.label,
      },
    });

    await recordAuditLog({
      businessId: user.businessId,
      userId: user.id,
      action: "CREATE_CUSTOM_OPTION",
      entityType: "CUSTOM_OPTION",
      entityId: option.id,
      details: { fieldKey: option.fieldKey, label: option.label },
    });

    return NextResponse.json({ option }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Failed to save custom option" },
      { status: 500 }
    );
  }
}

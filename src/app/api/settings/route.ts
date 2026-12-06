import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/auth/audit";

export async function PUT(req: NextRequest) {
  try {
    const user = await requireApiUser();
    const body = await req.json();

    const inventoryPolicy =
      body.inventoryPolicy === "RESERVE_ON_CONFIRM"
        ? "RESERVE_ON_CONFIRM"
        : "DEDUCT_ON_CONFIRM";
    const name =
      typeof body.name === "string" && body.name.trim()
        ? body.name.trim()
        : "Shubharambham";

    const updated = await prisma.business.update({
      where: { id: user.businessId },
      data: { name, inventoryPolicy },
    });

    await recordAuditLog({
      businessId: user.businessId,
      userId: user.id,
      action: "UPDATE_BUSINESS_SETTINGS",
      entityType: "BUSINESS",
      entityId: updated.id,
      details: { name, inventoryPolicy },
    });

    return NextResponse.json({ business: updated });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Failed to update settings" },
      { status: 500 }
    );
  }
}

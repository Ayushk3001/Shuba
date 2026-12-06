import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/session";
import { inventoryMovementSchema } from "@/lib/validations/product";
import { recordStockMovement } from "@/services/inventory.service";

export async function POST(req: NextRequest) {
  try {
    const user = await requireApiUser();
    const body = await req.json();
    const parsed = inventoryMovementSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid stock movement" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const adjustedQty =
      d.movementType === "ADJUSTMENT" && body.direction === "DECREASE"
        ? -Math.abs(d.quantity)
        : d.quantity;

    const movement = await recordStockMovement({
      businessId: user.businessId,
      inventoryItemId: d.inventoryItemId,
      movementType: d.movementType,
      quantity: adjustedQty,
      unitCost: d.unitCost,
      reason: d.reason,
      referenceType: d.referenceType || undefined,
      referenceId: d.referenceId || undefined,
      operationKey: d.operationKey,
      recordedById: user.id,
    });

    return NextResponse.json({ movement }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to record movement" },
      { status: 500 }
    );
  }
}

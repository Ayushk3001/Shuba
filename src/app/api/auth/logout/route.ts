import { NextResponse } from "next/server";
import { destroySession, getCurrentUser } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/auth/audit";

export async function POST() {
  try {
    const user = await getCurrentUser();
    if (user) {
      await recordAuditLog({
        businessId: user.businessId,
        userId: user.id,
        action: "LOGOUT",
        entityType: "USER",
        entityId: user.id,
      }).catch(() => {});
    }
    await destroySession();
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Logout failed" }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  createSession,
  invalidateAllUserSessions,
  requireApiUser,
} from "@/lib/auth/session";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { changePasswordSchema } from "@/lib/validations/auth";
import { recordAuditLog } from "@/lib/auth/audit";

export async function POST(req: NextRequest) {
  try {
    const authUser = await requireApiUser();
    const body = await req.json();
    const parsed = changePasswordSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: authUser.id },
    });
    if (!dbUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const valid = await verifyPassword(
      parsed.data.currentPassword,
      dbUser.passwordHash
    );
    if (!valid) {
      return NextResponse.json(
        { error: "Current password is incorrect." },
        { status: 400 }
      );
    }

    const newHash = await hashPassword(parsed.data.newPassword);

    await prisma.user.update({
      where: { id: dbUser.id },
      data: { passwordHash: newHash },
    });

    await invalidateAllUserSessions(dbUser.id);
    await createSession(dbUser.id);
    await recordAuditLog({
      businessId: dbUser.businessId,
      userId: dbUser.id,
      action: "CHANGE_PASSWORD",
      entityType: "USER",
      entityId: dbUser.id,
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Failed to change password" },
      { status: 500 }
    );
  }
}

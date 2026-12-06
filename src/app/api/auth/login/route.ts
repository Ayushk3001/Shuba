import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { loginSchema } from "@/lib/validations/auth";
import { verifyPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import {
  checkLoginThrottle,
  clearLoginThrottle,
  recordFailedLogin,
} from "@/lib/auth/throttle";
import { recordAuditLog } from "@/lib/auth/audit";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid username or password." },
        { status: 400 }
      );
    }

    const username = parsed.data.username.trim();
    const password = parsed.data.password;
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";

    const userKey = `user:${username.toLowerCase()}`;
    const ipKey = `ip:${ip}`;

    const [userThrottle, ipThrottle] = await Promise.all([
      checkLoginThrottle(userKey),
      checkLoginThrottle(ipKey),
    ]);

    if (!userThrottle.allowed || !ipThrottle.allowed) {
      const waitMins = Math.max(
        userThrottle.retryAfterMinutes ?? 0,
        ipThrottle.retryAfterMinutes ?? 0
      );
      return NextResponse.json(
        {
          error: `Too many failed login attempts. Please try again in ${waitMins} minute(s).`,
        },
        { status: 429 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { username },
    });

    if (!user || !user.isActive) {
      await Promise.all([
        recordFailedLogin(userKey),
        recordFailedLogin(ipKey),
      ]);
      return NextResponse.json(
        { error: "Invalid username or password." },
        { status: 401 }
      );
    }

    const passwordValid = await verifyPassword(password, user.passwordHash);
    if (!passwordValid) {
      await Promise.all([
        recordFailedLogin(userKey),
        recordFailedLogin(ipKey),
      ]);
      return NextResponse.json(
        { error: "Invalid username or password." },
        { status: 401 }
      );
    }

    await Promise.all([
      clearLoginThrottle(userKey),
      clearLoginThrottle(ipKey),
      createSession(user.id),
      recordAuditLog({
        businessId: user.businessId,
        userId: user.id,
        action: "LOGIN",
        entityType: "USER",
        entityId: user.id,
        details: { ip },
      }),
    ]);

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        username: user.username,
        name: user.name,
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: "Unable to process login. Please check database configuration." },
      { status: 500 }
    );
  }
}

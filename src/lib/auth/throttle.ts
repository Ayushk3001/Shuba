import { prisma } from "@/lib/prisma";

const MAX_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 minutes

export async function checkLoginThrottle(key: string): Promise<{ allowed: boolean; retryAfterMinutes?: number }> {
  const record = await prisma.loginAttempt.findUnique({ where: { key } });
  if (!record || !record.lockedUntil) {
    return { allowed: true };
  }

  const now = new Date();
  if (record.lockedUntil > now) {
    const remainingMs = record.lockedUntil.getTime() - now.getTime();
    return {
      allowed: false,
      retryAfterMinutes: Math.ceil(remainingMs / 60000),
    };
  }

  // Lockout expired; reset
  await prisma.loginAttempt.delete({ where: { key } }).catch(() => {});
  return { allowed: true };
}

export async function recordFailedLogin(key: string): Promise<void> {
  const existing = await prisma.loginAttempt.findUnique({ where: { key } });
  const now = new Date();

  if (!existing) {
    await prisma.loginAttempt.create({
      data: { key, attempts: 1 },
    });
    return;
  }

  const nextAttempts = existing.attempts + 1;
  const lockedUntil = nextAttempts >= MAX_ATTEMPTS ? new Date(now.getTime() + LOCKOUT_DURATION_MS) : null;

  await prisma.loginAttempt.update({
    where: { key },
    data: {
      attempts: nextAttempts,
      lockedUntil,
    },
  });
}

export async function clearLoginThrottle(key: string): Promise<void> {
  await prisma.loginAttempt.deleteMany({ where: { key } }).catch(() => {});
}

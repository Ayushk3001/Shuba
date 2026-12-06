import React from "react";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { SettingsClient } from "@/components/settings/SettingsClient";

export default async function SettingsPage() {
  const user = await requireUser();
  const business = await prisma.business.findUnique({
    where: { id: user.businessId },
  });

  if (!business) {
    throw new Error("Business record not found");
  }

  return <SettingsClient business={business} user={user} />;
}

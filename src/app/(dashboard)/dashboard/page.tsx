import React from "react";
import { requireUser } from "@/lib/auth/session";
import { getDashboardData } from "@/services/report.service";
import { DashboardClient } from "@/components/dashboard/DashboardClient";

export default async function DashboardPage() {
  const user = await requireUser();
  const initialData = await getDashboardData(user.businessId, "month");
  return <DashboardClient initialData={initialData} />;
}

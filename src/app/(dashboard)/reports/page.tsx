import React from "react";
import { requireUser } from "@/lib/auth/session";
import { getReportsData } from "@/services/report.service";
import { ReportsClient } from "@/components/reports/ReportsClient";

export default async function ReportsPage() {
  const user = await requireUser();
  const initialData = await getReportsData(user.businessId, "month");
  return <ReportsClient initialData={initialData} />;
}

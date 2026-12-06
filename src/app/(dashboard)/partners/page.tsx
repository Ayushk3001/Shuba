import React from "react";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { toNumber } from "@/lib/utils/format";
import { getPartnerSummaries } from "@/services/partner.service";
import { PartnersClient } from "@/components/partners/PartnersClient";

export default async function PartnersPage() {
  const user = await requireUser();
  const [summaries, contributions, settlements] = await Promise.all([
    getPartnerSummaries(user.businessId),
    prisma.partnerContribution.findMany({
      where: { businessId: user.businessId },
      include: {
        partner: { select: { name: true } },
        recordedBy: { select: { name: true } },
      },
      orderBy: { contributionDate: "desc" },
    }),
    prisma.partnerSettlement.findMany({
      where: { businessId: user.businessId },
      include: {
        partner: { select: { name: true } },
        recordedBy: { select: { name: true } },
      },
      orderBy: { settlementDate: "desc" },
    }),
  ]);

  return (
    <PartnersClient
      initialSummaries={summaries}
      initialContributions={contributions.map((c) => ({
        ...c,
        amount: toNumber(c.amount),
      }))}
      initialSettlements={settlements.map((s) => ({
        ...s,
        amount: toNumber(s.amount),
      }))}
    />
  );
}

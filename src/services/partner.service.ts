import { ContributionType, PaymentMethod, SettlementType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { toNumber, roundMoney } from "@/lib/utils/format";
import { recordAuditLog } from "@/lib/auth/audit";

export async function getPartnerSummaries(businessId: string) {
  const partners = await prisma.user.findMany({
    where: { businessId },
    orderBy: { joinedAt: "asc" },
    select: {
      id: true,
      username: true,
      name: true,
      phone: true,
      isActive: true,
      ownershipPercent: true,
      profitSharePercent: true,
      joinedAt: true,
      contributions: true,
      paidExpenses: {
        where: { fundingSource: "PARTNER_FUNDS" },
      },
      settlements: true,
    },
  });

  return partners.map((p) => {
    const totalContributions = roundMoney(
      p.contributions.reduce((sum, c) => sum + toNumber(c.amount), 0)
    );
    const partnerFundedExpenses = roundMoney(
      p.paidExpenses.reduce((sum, e) => sum + toNumber(e.amount), 0)
    );
    const reimbursementsReceived = roundMoney(
      p.settlements
        .filter((s) => s.settlementType === "REIMBURSEMENT")
        .reduce((sum, s) => sum + toNumber(s.amount), 0)
    );
    const amountWithdrawn = roundMoney(
      p.settlements
        .filter((s) => s.settlementType === "WITHDRAWAL")
        .reduce((sum, s) => sum + toNumber(s.amount), 0)
    );
    const profitDistributions = roundMoney(
      p.settlements
        .filter((s) => s.settlementType === "PROFIT_DISTRIBUTION")
        .reduce((sum, s) => sum + toNumber(s.amount), 0)
    );
    const otherSettlements = roundMoney(
      p.settlements
        .filter((s) => s.settlementType === "OTHER")
        .reduce((sum, s) => sum + toNumber(s.amount), 0)
    );

    const totalSettlementsReceived = roundMoney(
      reimbursementsReceived + amountWithdrawn + profitDistributions + otherSettlements
    );
    const reimbursementsPending = roundMoney(
      Math.max(0, partnerFundedExpenses - reimbursementsReceived)
    );
    const netCapitalRecord = roundMoney(
      totalContributions - amountWithdrawn
    );

    return {
      id: p.id,
      username: p.username,
      name: p.name,
      phone: p.phone,
      isActive: p.isActive,
      ownershipPercent: p.ownershipPercent !== null ? toNumber(p.ownershipPercent) : null,
      profitSharePercent: p.profitSharePercent !== null ? toNumber(p.profitSharePercent) : null,
      joinedAt: p.joinedAt,
      totalContributions,
      partnerFundedExpenses,
      reimbursementsReceived,
      reimbursementsPending,
      amountWithdrawn,
      profitDistributions,
      totalSettlementsReceived,
      netCapitalRecord,
    };
  });
}

export async function recordPartnerContribution(
  businessId: string,
  userId: string,
  input: {
    partnerId: string;
    contributionDate: string;
    amount: number;
    contributionType: ContributionType;
    paymentMethod: PaymentMethod;
    referenceNumber?: string;
    notes?: string;
  }
) {
  return prisma.$transaction(async (tx) => {
    const contribution = await tx.partnerContribution.create({
      data: {
        businessId,
        partnerId: input.partnerId,
        contributionDate: new Date(input.contributionDate),
        amount: roundMoney(input.amount),
        contributionType: input.contributionType,
        paymentMethod: input.paymentMethod,
        referenceNumber: input.referenceNumber || null,
        notes: input.notes || null,
        recordedById: userId,
      },
    });

    await recordAuditLog(
      {
        businessId,
        userId,
        action: "RECORD_PARTNER_CONTRIBUTION",
        entityType: "PARTNER_CONTRIBUTION",
        entityId: contribution.id,
        details: {
          partnerId: input.partnerId,
          amount: input.amount,
          contributionType: input.contributionType,
        },
      },
      tx
    );

    return contribution;
  });
}

export async function recordPartnerSettlement(
  businessId: string,
  userId: string,
  input: {
    partnerId: string;
    settlementDate: string;
    amount: number;
    settlementType: SettlementType;
    paymentMethod: PaymentMethod;
    referenceNumber?: string;
    notes?: string;
  }
) {
  return prisma.$transaction(async (tx) => {
    const settlement = await tx.partnerSettlement.create({
      data: {
        businessId,
        partnerId: input.partnerId,
        settlementDate: new Date(input.settlementDate),
        amount: roundMoney(input.amount),
        settlementType: input.settlementType,
        paymentMethod: input.paymentMethod,
        referenceNumber: input.referenceNumber || null,
        notes: input.notes || null,
        recordedById: userId,
      },
    });

    // If this is a reimbursement, update pending partner-funded expenses up to the reimbursed amount
    if (input.settlementType === "REIMBURSEMENT") {
      const pendingExpenses = await tx.expense.findMany({
        where: {
          businessId,
          paidByPartnerId: input.partnerId,
          fundingSource: "PARTNER_FUNDS",
          reimbursementStatus: "PENDING",
        },
        orderBy: { expenseDate: "asc" },
      });

      let remaining = roundMoney(input.amount);
      for (const exp of pendingExpenses) {
        const expAmt = toNumber(exp.amount);
        if (remaining >= expAmt - 0.01) {
          await tx.expense.update({
            where: { id: exp.id },
            data: { reimbursementStatus: "REIMBURSED" },
          });
          remaining = roundMoney(remaining - expAmt);
        } else {
          break;
        }
      }
    }

    await recordAuditLog(
      {
        businessId,
        userId,
        action: "RECORD_PARTNER_SETTLEMENT",
        entityType: "PARTNER_SETTLEMENT",
        entityId: settlement.id,
        details: {
          partnerId: input.partnerId,
          amount: input.amount,
          settlementType: input.settlementType,
        },
      },
      tx
    );

    return settlement;
  });
}

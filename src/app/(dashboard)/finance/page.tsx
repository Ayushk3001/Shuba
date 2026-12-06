import React from "react";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { toNumber } from "@/lib/utils/format";
import { calculateOutstandingBalance } from "@/lib/calculations/finance";
import { FinanceClient } from "@/components/finance/FinanceClient";

export default async function FinancePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; new?: string; orderId?: string }>;
}) {
  const user = await requireUser();
  const sp = await searchParams;

  // Batch queries (max 4 concurrent) for serverless connection pool safety
  const [payments, refunds, expenses, orders] = await Promise.all([
    prisma.payment.findMany({
      where: { businessId: user.businessId },
      include: {
        order: { select: { id: true, orderNumber: true } },
        customer: { select: { id: true, name: true } },
        recordedBy: { select: { name: true } },
      },
      orderBy: { paymentDate: "desc" },
    }),
    prisma.refund.findMany({
      where: { businessId: user.businessId },
      include: {
        order: { select: { id: true, orderNumber: true } },
        customer: { select: { id: true, name: true } },
        recordedBy: { select: { name: true } },
      },
      orderBy: { refundDate: "desc" },
    }),
    prisma.expense.findMany({
      where: { businessId: user.businessId },
      include: {
        category: true,
        paidByPartner: { select: { id: true, name: true } },
        supplier: { select: { id: true, name: true } },
        order: { select: { id: true, orderNumber: true } },
      },
      orderBy: { expenseDate: "desc" },
    }),
    prisma.order.findMany({
      where: { businessId: user.businessId, status: { not: "CANCELLED" } },
      include: {
        customer: { select: { name: true } },
        payments: true,
        refunds: true,
      },
      orderBy: { orderDate: "desc" },
    }),
  ]);

  const [customers, categories, partners, suppliers] = await Promise.all([
    prisma.customer.findMany({
      where: { businessId: user.businessId, isArchived: false },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.expenseCategory.findMany({
      where: { businessId: user.businessId },
      orderBy: { name: "asc" },
    }),
    prisma.user.findMany({
      where: { businessId: user.businessId, isActive: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.supplier.findMany({
      where: { businessId: user.businessId, isArchived: false },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const [investments, partnerContributions, partnerSettlements] =
    await Promise.all([
      prisma.businessInvestment.findMany({
        where: { businessId: user.businessId },
        include: { recordedBy: { select: { name: true } } },
        orderBy: { investmentDate: "desc" },
      }),
      prisma.partnerContribution.findMany({
        where: { businessId: user.businessId },
        include: { partner: { select: { name: true } } },
        orderBy: { contributionDate: "desc" },
      }),
      prisma.partnerSettlement.findMany({
        where: { businessId: user.businessId },
        include: { partner: { select: { name: true } } },
        orderBy: { settlementDate: "desc" },
      }),
    ]);

  const orderOptions = orders.map((o) => {
    const bal = calculateOutstandingBalance({
      finalAmount: toNumber(o.finalAmount),
      isCancelled: false,
      payments: o.payments.map((p) => ({
        amount: toNumber(p.amount),
        isReversed: p.isReversed,
      })),
      refunds: o.refunds.map((r) => ({ amount: toNumber(r.amount) })),
    });
    return {
      id: o.id,
      orderNumber: o.orderNumber,
      customerName: o.customer.name,
      outstandingBalance: bal.outstandingBalance,
    };
  });

  const defaultTab =
    sp.tab === "expenses"
      ? "expenses"
      : sp.tab === "refunds"
      ? "refunds"
      : sp.tab === "funds"
      ? "funds"
      : "payments";

  return (
    <FinanceClient
      initialPayments={payments.map((p) => ({ ...p, amount: toNumber(p.amount) }))}
      initialRefunds={refunds.map((r) => ({ ...r, amount: toNumber(r.amount) }))}
      initialExpenses={expenses.map((e) => ({ ...e, amount: toNumber(e.amount) }))}
      initialInvestments={investments.map((i) => ({
        ...i,
        amount: toNumber(i.amount),
      }))}
      initialPartnerContributions={partnerContributions.map((c) => ({
        ...c,
        amount: toNumber(c.amount),
      }))}
      initialPartnerSettlements={partnerSettlements.map((s) => ({
        ...s,
        amount: toNumber(s.amount),
      }))}
      orders={orderOptions}
      customers={customers}
      categories={categories}
      partners={partners}
      suppliers={suppliers}
      defaultTab={defaultTab}
      openNewModal={sp.new === "1"}
      preselectedOrderId={sp.orderId || ""}
    />
  );
}

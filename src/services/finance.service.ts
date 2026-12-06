import { FundingSource, PaymentType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { toNumber, roundMoney } from "@/lib/utils/format";
import { calculateOutstandingBalance } from "@/lib/calculations/finance";
import { recordAuditLog } from "@/lib/auth/audit";

async function generateCode(prefix: string, countFn: () => Promise<number>) {
  const count = await countFn();
  return `${prefix}-${String(count + 1).padStart(5, "0")}`;
}

export async function recordPayment(
  businessId: string,
  userId: string,
  input: {
    orderId?: string;
    customerId?: string;
    paymentType: PaymentType;
    amount: number;
    paymentMethod: string;
    referenceNumber?: string;
    paymentDate: string;
    notes?: string;
    idempotencyKey?: string;
    allowAdvanceOverpayment?: boolean;
  }
) {
  return prisma.$transaction(async (tx) => {
    if (input.idempotencyKey) {
      const existing = await tx.payment.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
      });
      if (existing) return existing;
    }

    let resolvedCustomerId = input.customerId || null;

    if (input.orderId) {
      const order = await tx.order.findFirst({
        where: { id: input.orderId, businessId },
        include: { payments: true, refunds: true },
      });
      if (!order) throw new Error("Order not found");
      if (order.status === "CANCELLED") {
        throw new Error("Cannot record payment against a cancelled order.");
      }

      resolvedCustomerId = order.customerId;

      const bal = calculateOutstandingBalance({
        finalAmount: toNumber(order.finalAmount),
        isCancelled: false,
        payments: order.payments.map((p) => ({
          amount: toNumber(p.amount),
          isReversed: p.isReversed,
        })),
        refunds: order.refunds.map((r) => ({ amount: toNumber(r.amount) })),
      });

      if (
        !input.allowAdvanceOverpayment &&
        roundMoney(input.amount) > roundMoney(bal.outstandingBalance + 0.01)
      ) {
        throw new Error(
          `Payment of ₹${input.amount} exceeds outstanding balance of ₹${bal.outstandingBalance.toFixed(2)}.`
        );
      }
    }

    const transactionCode = await generateCode("PAY", () =>
      tx.payment.count({ where: { businessId } })
    );

    const payment = await tx.payment.create({
      data: {
        businessId,
        transactionCode,
        orderId: input.orderId || null,
        customerId: resolvedCustomerId,
        paymentType: input.paymentType,
        amount: roundMoney(input.amount),
        paymentMethod: input.paymentMethod,
        referenceNumber: input.referenceNumber || null,
        idempotencyKey: input.idempotencyKey || null,
        paymentDate: new Date(input.paymentDate),
        recordedById: userId,
        notes: input.notes || null,
      },
    });

    await recordAuditLog(
      {
        businessId,
        userId,
        action: "RECORD_PAYMENT",
        entityType: "PAYMENT",
        entityId: payment.id,
        details: {
          transactionCode,
          amount: input.amount,
          orderId: input.orderId || null,
          paymentType: input.paymentType,
        },
      },
      tx
    );

    return payment;
  });
}

export async function recordRefund(
  businessId: string,
  userId: string,
  input: {
    orderId: string;
    paymentId?: string;
    amount: number;
    paymentMethod: string;
    referenceNumber?: string;
    reason: string;
    refundDate: string;
  }
) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: { id: input.orderId, businessId },
      include: { payments: true, refunds: true },
    });
    if (!order) throw new Error("Order not found");

    const bal = calculateOutstandingBalance({
      finalAmount: toNumber(order.finalAmount),
      isCancelled: order.status === "CANCELLED",
      payments: order.payments.map((p) => ({
        amount: toNumber(p.amount),
        isReversed: p.isReversed,
      })),
      refunds: order.refunds.map((r) => ({ amount: toNumber(r.amount) })),
    });

    if (roundMoney(input.amount) > roundMoney(bal.netPaid + 0.01)) {
      throw new Error(
        `Refund of ₹${input.amount} exceeds net payments received (₹${bal.netPaid.toFixed(2)}).`
      );
    }

    const refundCode = await generateCode("REF", () =>
      tx.refund.count({ where: { businessId } })
    );

    const refund = await tx.refund.create({
      data: {
        businessId,
        refundCode,
        orderId: order.id,
        customerId: order.customerId,
        paymentId: input.paymentId || null,
        amount: roundMoney(input.amount),
        paymentMethod: input.paymentMethod,
        referenceNumber: input.referenceNumber || null,
        reason: input.reason,
        refundDate: new Date(input.refundDate),
        recordedById: userId,
      },
    });

    await recordAuditLog(
      {
        businessId,
        userId,
        action: "RECORD_REFUND",
        entityType: "REFUND",
        entityId: refund.id,
        details: {
          refundCode,
          orderId: order.id,
          amount: input.amount,
          reason: input.reason,
        },
      },
      tx
    );

    return refund;
  });
}

export async function recordExpense(
  businessId: string,
  userId: string,
  input: {
    expenseDate: string;
    categoryId: string;
    description: string;
    amount: number;
    fundingSource: FundingSource;
    paidByPartnerId?: string;
    paymentMethod: string;
    supplierId?: string;
    orderId?: string;
    isDirectOrderCost: boolean;
    receiptPath?: string;
    notes?: string;
  }
) {
  if (input.fundingSource === "PARTNER_FUNDS" && !input.paidByPartnerId) {
    throw new Error("Select the partner who paid for this partner-funded expense.");
  }

  return prisma.$transaction(async (tx) => {
    const expenseCode = await generateCode("EXP", () =>
      tx.expense.count({ where: { businessId } })
    );

    const expense = await tx.expense.create({
      data: {
        businessId,
        expenseCode,
        expenseDate: new Date(input.expenseDate),
        categoryId: input.categoryId,
        description: input.description,
        amount: roundMoney(input.amount),
        fundingSource: input.fundingSource,
        paidByPartnerId:
          input.fundingSource === "PARTNER_FUNDS" ? input.paidByPartnerId! : null,
        reimbursementStatus:
          input.fundingSource === "PARTNER_FUNDS" ? "PENDING" : "NOT_APPLICABLE",
        paymentMethod: input.paymentMethod,
        supplierId: input.supplierId || null,
        orderId: input.orderId || null,
        isDirectOrderCost: input.isDirectOrderCost,
        receiptPath: input.receiptPath || null,
        notes: input.notes || null,
        recordedById: userId,
      },
    });

    await recordAuditLog(
      {
        businessId,
        userId,
        action: "RECORD_EXPENSE",
        entityType: "EXPENSE",
        entityId: expense.id,
        details: {
          expenseCode,
          amount: input.amount,
          fundingSource: input.fundingSource,
          isDirectOrderCost: input.isDirectOrderCost,
        },
      },
      tx
    );

    return expense;
  });
}

export async function recordBusinessInvestment(
  businessId: string,
  userId: string,
  input: {
    investmentDate: string;
    investmentType: string;
    investorName: string;
    amount: number;
    paymentMethod: string;
    referenceNumber?: string;
    notes?: string;
  }
) {
  return prisma.$transaction(async (tx) => {
    const investmentCode = await generateCode("INV", () =>
      tx.businessInvestment.count({ where: { businessId } })
    );

    const investment = await tx.businessInvestment.create({
      data: {
        businessId,
        investmentCode,
        investmentDate: new Date(input.investmentDate),
        investmentType: input.investmentType,
        investorName: input.investorName,
        amount: roundMoney(input.amount),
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
        action: "RECORD_BUSINESS_INVESTMENT",
        entityType: "BUSINESS_INVESTMENT",
        entityId: investment.id,
        details: {
          investmentCode,
          investmentType: input.investmentType,
          investorName: input.investorName,
          amount: input.amount,
        },
      },
      tx
    );

    return investment;
  });
}

export async function reverseBusinessInvestment(
  businessId: string,
  userId: string,
  investmentId: string
) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.businessInvestment.findFirst({
      where: { id: investmentId, businessId },
    });
    if (!existing) throw new Error("Investment record not found");
    if (existing.isReversed) throw new Error("Investment is already reversed");

    const updated = await tx.businessInvestment.update({
      where: { id: investmentId },
      data: { isReversed: true },
    });

    await recordAuditLog(
      {
        businessId,
        userId,
        action: "REVERSE_BUSINESS_INVESTMENT",
        entityType: "BUSINESS_INVESTMENT",
        entityId: investmentId,
        details: { investmentCode: existing.investmentCode, amount: toNumber(existing.amount) },
      },
      tx
    );

    return updated;
  });
}

export async function getDateRangeFilter(
  rangeKey: string,
  customStart?: string,
  customEnd?: string
): Promise<{ start?: Date; end?: Date }> {
  const now = new Date();
  const startOfDay = (d: Date) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
  const endOfDay = (d: Date) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);

  switch (rangeKey) {
    case "today":
      return { start: startOfDay(now), end: endOfDay(now) };
    case "week": {
      const day = now.getDay();
      const diff = now.getDate() - day + (day === 0 ? -6 : 1);
      const monday = new Date(now.getFullYear(), now.getMonth(), diff);
      return { start: startOfDay(monday), end: endOfDay(now) };
    }
    case "month":
      return {
        start: new Date(now.getFullYear(), now.getMonth(), 1),
        end: endOfDay(now),
      };
    case "last_month":
      return {
        start: new Date(now.getFullYear(), now.getMonth() - 1, 1),
        end: new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999),
      };
    case "quarter": {
      const q = Math.floor(now.getMonth() / 3);
      return {
        start: new Date(now.getFullYear(), q * 3, 1),
        end: endOfDay(now),
      };
    }
    case "year":
      return {
        start: new Date(now.getFullYear(), 0, 1),
        end: endOfDay(now),
      };
    case "custom":
      return {
        start: customStart ? startOfDay(new Date(customStart)) : undefined,
        end: customEnd ? endOfDay(new Date(customEnd)) : undefined,
      };
    default:
      return {};
  }
}

export function buildDateWhere(
  field: string,
  range: { start?: Date; end?: Date }
): Prisma.DateTimeFilter | undefined {
  if (!range.start && !range.end) return undefined;
  return {
    ...(range.start ? { gte: range.start } : {}),
    ...(range.end ? { lte: range.end } : {}),
  };
}

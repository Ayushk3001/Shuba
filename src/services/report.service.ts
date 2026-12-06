import { prisma } from "@/lib/prisma";
import { toNumber, roundMoney } from "@/lib/utils/format";
import {
  calculateBusinessPnL,
  calculateOrderFinancials,
  calculateOutstandingBalance,
} from "@/lib/calculations/finance";
import { buildDateWhere, getDateRangeFilter } from "@/services/finance.service";
import { getLowStockItems } from "@/services/inventory.service";

export async function getDashboardData(
  businessId: string,
  rangeKey: string = "month",
  customStart?: string,
  customEnd?: string
) {
  const range = await getDateRangeFilter(rangeKey, customStart, customEnd);
  const orderDateWhere = buildDateWhere("orderDate", range);
  const paymentDateWhere = buildDateWhere("paymentDate", range);
  const refundDateWhere = buildDateWhere("refundDate", range);
  const expenseDateWhere = buildDateWhere("expenseDate", range);

  // Batch queries (max 4 concurrent) to stay within serverless connection_limit=5
  const [
    orders,
    allActiveOrdersForReceivables,
    refunds,
    otherIncomePayments,
  ] = await Promise.all([
    prisma.order.findMany({
      where: {
        businessId,
        ...(orderDateWhere ? { orderDate: orderDateWhere } : {}),
      },
      include: {
        items: { include: { product: true } },
        customer: { select: { name: true } },
      },
      orderBy: { orderDate: "desc" },
    }),
    prisma.order.findMany({
      where: {
        businessId,
        status: { not: "CANCELLED" },
      },
      include: {
        payments: true,
        refunds: true,
      },
    }),
    prisma.refund.findMany({
      where: {
        businessId,
        ...(refundDateWhere ? { refundDate: refundDateWhere } : {}),
      },
    }),
    prisma.payment.findMany({
      where: {
        businessId,
        paymentType: "OTHER_INCOME",
        isReversed: false,
        ...(paymentDateWhere ? { paymentDate: paymentDateWhere } : {}),
      },
    }),
  ]);

  const [expenses, lowStockItems, recentOrders] = await Promise.all([
    prisma.expense.findMany({
      where: {
        businessId,
        ...(expenseDateWhere ? { expenseDate: expenseDateWhere } : {}),
      },
      include: { category: true },
    }),
    getLowStockItems(businessId),
    prisma.order.findMany({
      where: { businessId },
      orderBy: { updatedAt: "desc" },
      take: 5,
      include: { customer: { select: { name: true } } },
    }),
  ]);

  const [recentPayments, recentExpenses, recentMovements] = await Promise.all([
    prisma.payment.findMany({
      where: { businessId },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: { order: { select: { orderNumber: true } } },
    }),
    prisma.expense.findMany({
      where: { businessId },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: { category: { select: { name: true } } },
    }),
    prisma.inventoryMovement.findMany({
      where: { businessId },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: { inventoryItem: { select: { name: true, unitOfMeasure: true } } },
    }),
  ]);

  const pnl = calculateBusinessPnL({
    orders: orders.map((o) => ({
      status: o.status,
      subtotal: toNumber(o.subtotal),
      discount: toNumber(o.discount),
      deliveryCharge: toNumber(o.deliveryCharge),
      otherCharges: toNumber(o.otherCharges),
      directPackagingCost: toNumber(o.directPackagingCost),
      directDeliveryCost: toNumber(o.directDeliveryCost),
      otherDirectCost: toNumber(o.otherDirectCost),
      items: o.items.map((i) => ({
        quantity: toNumber(i.quantity),
        unitCostSnapshot: toNumber(i.unitCostSnapshot),
      })),
    })),
    refunds: refunds.map((r) => ({ amount: toNumber(r.amount) })),
    otherIncomePayments: otherIncomePayments.map((p) => ({
      amount: toNumber(p.amount),
      isReversed: p.isReversed,
    })),
    expenses: expenses.map((e) => ({
      amount: toNumber(e.amount),
      isDirectOrderCost: e.isDirectOrderCost,
    })),
  });

  const totalOrders = orders.length;
  const ordersInProgress = orders.filter(
    (o) =>
      o.status !== "DELIVERED" &&
      o.status !== "CANCELLED"
  ).length;
  const completedOrders = orders.filter((o) => o.status === "DELIVERED").length;

  let pendingCustomerPayments = 0;
  for (const ord of allActiveOrdersForReceivables) {
    const bal = calculateOutstandingBalance({
      finalAmount: toNumber(ord.finalAmount),
      isCancelled: false,
      payments: ord.payments.map((p) => ({
        amount: toNumber(p.amount),
        isReversed: p.isReversed,
      })),
      refunds: ord.refunds.map((r) => ({ amount: toNumber(r.amount) })),
    });
    pendingCustomerPayments += bal.outstandingBalance;
  }

  // Monthly Revenue, Expenses, Profit series (for last 6 months or range)
  const monthlyMap = new Map<
    string,
    { month: string; sortKey: string; revenue: number; expenses: number; profit: number }
  >();

  const ensureMonth = (d: Date) => {
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    if (!monthlyMap.has(key)) {
      const label = d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
      monthlyMap.set(key, { month: label, sortKey: key, revenue: 0, expenses: 0, profit: 0 });
    }
    return monthlyMap.get(key)!;
  };

  for (const o of orders) {
    if (o.status === "CANCELLED") continue;
    const entry = ensureMonth(o.orderDate);
    const rev = toNumber(o.finalAmount);
    const cogs =
      o.items.reduce(
        (s, i) => s + toNumber(i.quantity) * toNumber(i.unitCostSnapshot),
        0
      ) +
      toNumber(o.directPackagingCost) +
      toNumber(o.directDeliveryCost) +
      toNumber(o.otherDirectCost);
    entry.revenue = roundMoney(entry.revenue + rev);
    entry.expenses = roundMoney(entry.expenses + cogs);
  }

  for (const r of refunds) {
    const entry = ensureMonth(r.refundDate);
    entry.revenue = roundMoney(entry.revenue - toNumber(r.amount));
  }

  for (const p of otherIncomePayments) {
    const entry = ensureMonth(p.paymentDate);
    entry.revenue = roundMoney(entry.revenue + toNumber(p.amount));
  }

  for (const e of expenses) {
    if (e.isDirectOrderCost) continue;
    const entry = ensureMonth(e.expenseDate);
    entry.expenses = roundMoney(entry.expenses + toNumber(e.amount));
  }

  const monthlyChart = Array.from(monthlyMap.values())
    .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
    .map((m) => ({
      ...m,
      profit: roundMoney(m.revenue - m.expenses),
    }));

  // Order status distribution
  const statusCounts = new Map<string, number>();
  for (const o of orders) {
    statusCounts.set(o.status, (statusCounts.get(o.status) ?? 0) + 1);
  }
  const orderStatusDistribution = Array.from(statusCounts.entries()).map(
    ([status, count]) => ({ status, count })
  );

  // Top-selling products
  const productSalesMap = new Map<
    string,
    { name: string; quantity: number; revenue: number }
  >();
  for (const o of orders) {
    if (o.status === "CANCELLED") continue;
    for (const item of o.items) {
      const existing = productSalesMap.get(item.productId) ?? {
        name: item.product.name,
        quantity: 0,
        revenue: 0,
      };
      existing.quantity += toNumber(item.quantity);
      existing.revenue = roundMoney(existing.revenue + toNumber(item.lineTotal));
      productSalesMap.set(item.productId, existing);
    }
  }
  const topProducts = Array.from(productSalesMap.values())
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 6);

  return {
    kpis: {
      totalOrders,
      ordersInProgress,
      completedOrders,
      netRevenue: pnl.netRevenue,
      totalExpenses: roundMoney(pnl.costOfGoodsSold + pnl.operatingExpenses),
      operatingExpenses: pnl.operatingExpenses,
      cogs: pnl.costOfGoodsSold,
      netBusinessProfit: pnl.operatingProfit,
      pendingCustomerPayments: roundMoney(pendingCustomerPayments),
      lowStockCount: lowStockItems.length,
    },
    charts: {
      monthlyChart,
      orderStatusDistribution,
      topProducts,
    },
    lowStockAlerts: lowStockItems.slice(0, 5).map((item) => ({
      id: item.id,
      name: item.name,
      sku: item.sku,
      availableQty: toNumber(item.availableQty),
      minStockLevel: toNumber(item.minStockLevel),
      unitOfMeasure: item.unitOfMeasure,
    })),
    recentActivity: {
      orders: recentOrders.map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        customerName: o.customer.name,
        status: o.status,
        finalAmount: toNumber(o.finalAmount),
        updatedAt: o.updatedAt,
      })),
      payments: recentPayments.map((p) => ({
        id: p.id,
        transactionCode: p.transactionCode,
        amount: toNumber(p.amount),
        paymentType: p.paymentType,
        orderNumber: p.order?.orderNumber ?? null,
        paymentDate: p.paymentDate,
      })),
      expenses: recentExpenses.map((e) => ({
        id: e.id,
        expenseCode: e.expenseCode,
        description: e.description,
        categoryName: e.category.name,
        amount: toNumber(e.amount),
        expenseDate: e.expenseDate,
      })),
      movements: recentMovements.map((m) => ({
        id: m.id,
        itemName: m.inventoryItem.name,
        unitOfMeasure: m.inventoryItem.unitOfMeasure,
        movementType: m.movementType,
        quantity: toNumber(m.quantity),
        movementDate: m.movementDate,
      })),
    },
  };
}

export async function getReportsData(
  businessId: string,
  rangeKey: string = "month",
  customStart?: string,
  customEnd?: string
) {
  const range = await getDateRangeFilter(rangeKey, customStart, customEnd);
  const orderDateWhere = buildDateWhere("orderDate", range);
  const paymentDateWhere = buildDateWhere("paymentDate", range);
  const refundDateWhere = buildDateWhere("refundDate", range);
  const expenseDateWhere = buildDateWhere("expenseDate", range);
  const customerDateWhere = buildDateWhere("createdAt", range);
  const movementDateWhere = buildDateWhere("movementDate", range);

  const [
    orders,
    refunds,
    payments,
    expenses,
    customers,
    inventoryItems,
    movements,
  ] = await Promise.all([
    prisma.order.findMany({
      where: {
        businessId,
        ...(orderDateWhere ? { orderDate: orderDateWhere } : {}),
      },
      include: {
        customer: true,
        items: { include: { product: true } },
        payments: true,
        refunds: true,
      },
      orderBy: { orderDate: "desc" },
    }),
    prisma.refund.findMany({
      where: {
        businessId,
        ...(refundDateWhere ? { refundDate: refundDateWhere } : {}),
      },
    }),
    prisma.payment.findMany({
      where: {
        businessId,
        isReversed: false,
        ...(paymentDateWhere ? { paymentDate: paymentDateWhere } : {}),
      },
      include: { customer: true, order: true },
      orderBy: { paymentDate: "desc" },
    }),
    prisma.expense.findMany({
      where: {
        businessId,
        ...(expenseDateWhere ? { expenseDate: expenseDateWhere } : {}),
      },
      include: { category: true, paidByPartner: true },
      orderBy: { expenseDate: "desc" },
    }),
    prisma.customer.findMany({
      where: { businessId, isArchived: false },
      include: {
        orders: {
          where: { status: { not: "CANCELLED" } },
          select: { finalAmount: true, orderDate: true },
        },
      },
    }),
    prisma.inventoryItem.findMany({
      where: { businessId, isArchived: false },
    }),
    prisma.inventoryMovement.findMany({
      where: {
        businessId,
        ...(movementDateWhere ? { movementDate: movementDateWhere } : {}),
      },
      include: { inventoryItem: true, recordedBy: { select: { name: true } } },
      orderBy: { movementDate: "desc" },
    }),
  ]);

  const activeOrders = orders.filter((o) => o.status !== "CANCELLED");

  const pnl = calculateBusinessPnL({
    orders: orders.map((o) => ({
      status: o.status,
      subtotal: toNumber(o.subtotal),
      discount: toNumber(o.discount),
      deliveryCharge: toNumber(o.deliveryCharge),
      otherCharges: toNumber(o.otherCharges),
      directPackagingCost: toNumber(o.directPackagingCost),
      directDeliveryCost: toNumber(o.directDeliveryCost),
      otherDirectCost: toNumber(o.otherDirectCost),
      items: o.items.map((i) => ({
        quantity: toNumber(i.quantity),
        unitCostSnapshot: toNumber(i.unitCostSnapshot),
      })),
    })),
    refunds: refunds.map((r) => ({ amount: toNumber(r.amount) })),
    otherIncomePayments: payments
      .filter((p) => p.paymentType === "OTHER_INCOME")
      .map((p) => ({ amount: toNumber(p.amount), isReversed: p.isReversed })),
    expenses: expenses.map((e) => ({
      amount: toNumber(e.amount),
      isDirectOrderCost: e.isDirectOrderCost,
    })),
  });

  // Sales by order type
  const byTypeMap = new Map<string, { orderType: string; count: number; total: number }>();
  for (const o of activeOrders) {
    const curr = byTypeMap.get(o.orderType) ?? { orderType: o.orderType, count: 0, total: 0 };
    curr.count += 1;
    curr.total = roundMoney(curr.total + toNumber(o.finalAmount));
    byTypeMap.set(o.orderType, curr);
  }

  // Order-wise contribution
  const orderWiseContribution = activeOrders.map((o) => {
    const calc = calculateOrderFinancials({
      items: o.items.map((i) => ({
        quantity: toNumber(i.quantity),
        unitSellingPrice: toNumber(i.unitSellingPrice),
        unitCostSnapshot: toNumber(i.unitCostSnapshot),
        discount: toNumber(i.discount),
      })),
      orderDiscount: toNumber(o.discount),
      deliveryCharge: toNumber(o.deliveryCharge),
      otherCharges: toNumber(o.otherCharges),
      directPackagingCost: toNumber(o.directPackagingCost),
      directDeliveryCost: toNumber(o.directDeliveryCost),
      otherDirectCost: toNumber(o.otherDirectCost),
    });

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
      orderDate: o.orderDate,
      customerName: o.customer.name,
      status: o.status,
      netRevenue: calc.finalAmount,
      directCost: calc.totalDirectCost,
      contribution: calc.orderContribution,
      marginPercent: calc.orderMarginPercent,
      outstandingBalance: bal.outstandingBalance,
    };
  });

  // Expense breakdown by category
  const expenseByCategoryMap = new Map<string, number>();
  for (const e of expenses) {
    const cat = e.category.name;
    expenseByCategoryMap.set(cat, roundMoney((expenseByCategoryMap.get(cat) ?? 0) + toNumber(e.amount)));
  }

  // Inventory valuation (Current Purchase Cost * (availableQty + reservedQty))
  const totalStockValue = roundMoney(
    inventoryItems.reduce(
      (sum, item) =>
        sum +
        (toNumber(item.availableQty) + toNumber(item.reservedQty)) *
          toNumber(item.purchaseCost),
      0
    )
  );

  // Customer analytics
  const customerRanking = customers
    .map((c) => ({
      id: c.id,
      name: c.name,
      customerCode: c.customerCode,
      orderCount: c.orders.length,
      totalValue: roundMoney(
        c.orders.reduce((s, o) => s + toNumber(o.finalAmount), 0)
      ),
    }))
    .sort((a, b) => b.totalValue - a.totalValue);

  const newCustomersCount = await prisma.customer.count({
    where: {
      businessId,
      ...(customerDateWhere ? { createdAt: customerDateWhere } : {}),
    },
  });

  const totalSales = roundMoney(
    activeOrders.reduce((s, o) => s + toNumber(o.finalAmount), 0)
  );
  const averageOrderValue =
    activeOrders.length > 0 ? roundMoney(totalSales / activeOrders.length) : 0;

  return {
    pnl,
    salesAnalytics: {
      totalSales,
      orderCount: activeOrders.length,
      averageOrderValue,
      salesByOrderType: Array.from(byTypeMap.values()),
      orderWiseContribution,
    },
    financeAnalytics: {
      totalCashReceived: roundMoney(
        payments.reduce((s, p) => s + toNumber(p.amount), 0)
      ),
      expenseByCategory: Array.from(expenseByCategoryMap.entries()).map(
        ([category, amount]) => ({ category, amount })
      ),
      partnerFundedExpenses: expenses
        .filter((e) => e.fundingSource === "PARTNER_FUNDS")
        .map((e) => ({
          id: e.id,
          expenseCode: e.expenseCode,
          expenseDate: e.expenseDate,
          partnerName: e.paidByPartner?.name ?? "—",
          description: e.description,
          amount: toNumber(e.amount),
          reimbursementStatus: e.reimbursementStatus,
        })),
      outstandingOrders: orderWiseContribution.filter(
        (o) => o.outstandingBalance > 0
      ),
    },
    inventoryAnalytics: {
      totalItems: inventoryItems.length,
      lowStockCount: inventoryItems.filter(
        (i) => toNumber(i.availableQty) <= toNumber(i.minStockLevel)
      ).length,
      totalStockValue,
      valuationMethod: "Current Purchase Cost (Available + Reserved Qty × Latest Purchase Cost)",
      movementsCount: movements.length,
      purchaseEntries: movements
        .filter((m) => m.movementType === "PURCHASE_ENTRY")
        .map((m) => ({
          id: m.id,
          itemName: m.inventoryItem.name,
          quantity: toNumber(m.quantity),
          unitCost: m.unitCost ? toNumber(m.unitCost) : null,
          movementDate: m.movementDate,
          recordedBy: m.recordedBy.name,
        })),
    },
    customerAnalytics: {
      totalCustomers: customers.length,
      repeatCustomers: customerRanking.filter((c) => c.orderCount > 1).length,
      newCustomersInPeriod: newCustomersCount,
      topCustomers: customerRanking.slice(0, 10),
    },
  };
}

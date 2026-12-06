import { roundMoney } from "@/lib/utils/format";

export interface OrderLineCalcInput {
  quantity: number;
  unitSellingPrice: number;
  unitCostSnapshot: number;
  discount: number;
}

export interface OrderTotalsResult {
  subtotal: number;
  lineDiscounts: number;
  finalAmount: number;
  productCostTotal: number;
  totalDirectCost: number;
  orderContribution: number;
  orderMarginPercent: number;
}

/**
 * Policy:
 * - Each line total = (quantity * unitSellingPrice) - lineDiscount (clamped >= 0).
 * - Order Subtotal = sum of line totals before order-level discount.
 * - Net Order Revenue (finalAmount) = Subtotal - orderDiscount + deliveryCharge + otherCharges.
 * - Direct Order Costs = sum(quantity * unitCostSnapshot) + directPackagingCost + directDeliveryCost + otherDirectCost.
 * - Order Contribution = Net Order Revenue - Direct Order Costs.
 */
export function calculateOrderFinancials(params: {
  items: OrderLineCalcInput[];
  orderDiscount: number;
  deliveryCharge: number;
  otherCharges: number;
  directPackagingCost: number;
  directDeliveryCost: number;
  otherDirectCost: number;
}): OrderTotalsResult {
  let subtotal = 0;
  let lineDiscounts = 0;
  let productCostTotal = 0;

  for (const item of params.items) {
    const grossLine = item.quantity * item.unitSellingPrice;
    const itemDiscount = Math.max(0, Math.min(grossLine, item.discount || 0));
    const lineTotal = roundMoney(grossLine - itemDiscount);
    subtotal += lineTotal;
    lineDiscounts += itemDiscount;
    productCostTotal += item.quantity * item.unitCostSnapshot;
  }

  subtotal = roundMoney(subtotal);
  productCostTotal = roundMoney(productCostTotal);

  const finalAmount = roundMoney(
    Math.max(0, subtotal - (params.orderDiscount || 0) + (params.deliveryCharge || 0) + (params.otherCharges || 0))
  );

  const totalDirectCost = roundMoney(
    productCostTotal +
      (params.directPackagingCost || 0) +
      (params.directDeliveryCost || 0) +
      (params.otherDirectCost || 0)
  );

  const orderContribution = roundMoney(finalAmount - totalDirectCost);
  const orderMarginPercent =
    finalAmount > 0 ? roundMoney((orderContribution / finalAmount) * 100) : 0;

  return {
    subtotal,
    lineDiscounts: roundMoney(lineDiscounts),
    finalAmount,
    productCostTotal,
    totalDirectCost,
    orderContribution,
    orderMarginPercent,
  };
}

/**
 * Outstanding Balance = Amount Due - Valid Payments Applied + Refunds Issued (if refunded back to customer,
 * or if order is cancelled amount due is 0 and net balance shows refund status).
 * For active (non-cancelled) orders:
 *   Valid Net Paid = sum(non-reversed payments) - sum(refunds)
 *   Outstanding = max(0, finalAmount - Valid Net Paid)
 */
export function calculateOutstandingBalance(params: {
  finalAmount: number;
  isCancelled: boolean;
  payments: Array<{ amount: number; isReversed?: boolean }>;
  refunds: Array<{ amount: number }>;
}): {
  totalPaid: number;
  totalRefunded: number;
  netPaid: number;
  outstandingBalance: number;
} {
  const totalPaid = roundMoney(
    params.payments
      .filter((p) => !p.isReversed)
      .reduce((acc, p) => acc + p.amount, 0)
  );
  const totalRefunded = roundMoney(
    params.refunds.reduce((acc, r) => acc + r.amount, 0)
  );
  const netPaid = roundMoney(totalPaid - totalRefunded);

  if (params.isCancelled) {
    return {
      totalPaid,
      totalRefunded,
      netPaid,
      outstandingBalance: 0,
    };
  }

  const outstandingBalance = roundMoney(Math.max(0, params.finalAmount - netPaid));
  return {
    totalPaid,
    totalRefunded,
    netPaid,
    outstandingBalance,
  };
}

export interface PnLSummary {
  grossSalesRevenue: number;
  discounts: number;
  refunds: number;
  otherIncome: number;
  netRevenue: number;
  costOfGoodsSold: number;
  grossProfit: number;
  operatingExpenses: number;
  operatingProfit: number;
  netMarginPercent: number;
}

/**
 * Management P&L:
 * - Excludes partner capital contributions and settlements.
 * - Excludes cancelled orders from sales revenue and COGS.
 * - Excludes expenses marked `isDirectOrderCost = true` from operating expenses to prevent double counting with COGS.
 */
export function calculateBusinessPnL(params: {
  orders: Array<{
    status: string;
    subtotal: number;
    discount: number;
    deliveryCharge: number;
    otherCharges: number;
    directPackagingCost: number;
    directDeliveryCost: number;
    otherDirectCost: number;
    items: Array<{ quantity: number; unitCostSnapshot: number }>;
  }>;
  refunds: Array<{ amount: number }>;
  otherIncomePayments: Array<{ amount: number; isReversed?: boolean }>;
  expenses: Array<{ amount: number; isDirectOrderCost: boolean }>;
}): PnLSummary {
  let grossSalesRevenue = 0;
  let discounts = 0;
  let costOfGoodsSold = 0;

  for (const order of params.orders) {
    if (order.status === "CANCELLED") continue;
    grossSalesRevenue += order.subtotal + order.deliveryCharge + order.otherCharges;
    discounts += order.discount;

    const itemCost = order.items.reduce(
      (sum, item) => sum + item.quantity * item.unitCostSnapshot,
      0
    );
    costOfGoodsSold +=
      itemCost +
      order.directPackagingCost +
      order.directDeliveryCost +
      order.otherDirectCost;
  }

  const refundsTotal = params.refunds.reduce((sum, r) => sum + r.amount, 0);
  const otherIncome = params.otherIncomePayments
    .filter((p) => !p.isReversed)
    .reduce((sum, p) => sum + p.amount, 0);

  const operatingExpenses = params.expenses
    .filter((e) => !e.isDirectOrderCost)
    .reduce((sum, e) => sum + e.amount, 0);

  const netRevenue = roundMoney(grossSalesRevenue - discounts - refundsTotal + otherIncome);
  const roundedCogs = roundMoney(costOfGoodsSold);
  const grossProfit = roundMoney(netRevenue - roundedCogs);
  const roundedOpEx = roundMoney(operatingExpenses);
  const operatingProfit = roundMoney(grossProfit - roundedOpEx);
  const netMarginPercent =
    netRevenue > 0 ? roundMoney((operatingProfit / netRevenue) * 100) : 0;

  return {
    grossSalesRevenue: roundMoney(grossSalesRevenue),
    discounts: roundMoney(discounts),
    refunds: roundMoney(refundsTotal),
    otherIncome: roundMoney(otherIncome),
    netRevenue,
    costOfGoodsSold: roundedCogs,
    grossProfit,
    operatingExpenses: roundedOpEx,
    operatingProfit,
    netMarginPercent,
  };
}

export interface BusinessFundsSummary {
  customerPaymentsIn: number;
  partnerContributionsIn: number;
  companyInvestmentsIn: number;
  totalInflows: number;
  businessExpensesOut: number;
  refundsOut: number;
  partnerSettlementsOut: number;
  totalOutflows: number;
  availableBusinessFunds: number;
}

/**
 * Computes the actual Business Funds (Cash & Bank Pool) balance:
 * - Inflows: Valid Customer Payments + Partner Capital Contributions + Company Investments/Loans
 * - Outflows: Business-Funded Expenses + Customer Refunds + Partner Settlements
 * Partner-funded personal expenses do NOT reduce Business Funds until reimbursed via Partner Settlements.
 */
export function calculateBusinessFundsBalance(params: {
  payments: Array<{ amount: number; isReversed?: boolean }>;
  partnerContributions: Array<{ amount: number }>;
  businessInvestments: Array<{ amount: number; isReversed?: boolean }>;
  expenses: Array<{ amount: number; fundingSource: string }>;
  refunds: Array<{ amount: number }>;
  partnerSettlements: Array<{ amount: number }>;
}): BusinessFundsSummary {
  const customerPaymentsIn = roundMoney(
    params.payments
      .filter((p) => !p.isReversed)
      .reduce((s, p) => s + p.amount, 0)
  );
  const partnerContributionsIn = roundMoney(
    params.partnerContributions.reduce((s, c) => s + c.amount, 0)
  );
  const companyInvestmentsIn = roundMoney(
    params.businessInvestments
      .filter((i) => !i.isReversed)
      .reduce((s, i) => s + i.amount, 0)
  );
  const totalInflows = roundMoney(
    customerPaymentsIn + partnerContributionsIn + companyInvestmentsIn
  );

  const businessExpensesOut = roundMoney(
    params.expenses
      .filter((e) => e.fundingSource === "BUSINESS_FUNDS")
      .reduce((s, e) => s + e.amount, 0)
  );
  const refundsOut = roundMoney(
    params.refunds.reduce((s, r) => s + r.amount, 0)
  );
  const partnerSettlementsOut = roundMoney(
    params.partnerSettlements.reduce((s, st) => s + st.amount, 0)
  );
  const totalOutflows = roundMoney(
    businessExpensesOut + refundsOut + partnerSettlementsOut
  );

  const availableBusinessFunds = roundMoney(totalInflows - totalOutflows);

  return {
    customerPaymentsIn,
    partnerContributionsIn,
    companyInvestmentsIn,
    totalInflows,
    businessExpensesOut,
    refundsOut,
    partnerSettlementsOut,
    totalOutflows,
    availableBusinessFunds,
  };
}

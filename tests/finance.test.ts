import { describe, it, expect } from "vitest";
import {
  calculateOrderFinancials,
  calculateOutstandingBalance,
  calculateBusinessPnL,
  calculateBusinessFundsBalance,
} from "../src/lib/calculations/finance";

describe("Order & Financial Calculations", () => {
  it("calculates order totals, direct costs, contribution and margin accurately (PRD 7.5 example)", () => {
    const result = calculateOrderFinancials({
      items: [
        {
          quantity: 2,
          unitSellingPrice: 2500,
          unitCostSnapshot: 1400,
          discount: 0,
        },
      ],
      orderDiscount: 0,
      deliveryCharge: 0,
      otherCharges: 0,
      directPackagingCost: 0,
      directDeliveryCost: 200,
      otherDirectCost: 100,
    });

    expect(result.subtotal).toBe(5000);
    expect(result.finalAmount).toBe(5000);
    expect(result.productCostTotal).toBe(2800);
    expect(result.totalDirectCost).toBe(3100);
    expect(result.orderContribution).toBe(1900);
    expect(result.orderMarginPercent).toBe(38);
  });

  it("handles line discounts, order discounts, and extra charges", () => {
    const result = calculateOrderFinancials({
      items: [
        { quantity: 3, unitSellingPrice: 1000, unitCostSnapshot: 500, discount: 150 },
        { quantity: 1, unitSellingPrice: 500, unitCostSnapshot: 200, discount: 0 },
      ],
      orderDiscount: 100,
      deliveryCharge: 250,
      otherCharges: 50,
      directPackagingCost: 100,
      directDeliveryCost: 200,
      otherDirectCost: 0,
    });

    // Line 1: 3000 - 150 = 2850, Line 2: 500 -> subtotal 3350
    // Final: 3350 - 100 + 250 + 50 = 3550
    // Direct cost: (1500 + 200) + 100 + 200 = 2000
    expect(result.subtotal).toBe(3350);
    expect(result.finalAmount).toBe(3550);
    expect(result.totalDirectCost).toBe(2000);
    expect(result.orderContribution).toBe(1550);
  });

  it("calculates partial, multiple payments, refunds and outstanding balance", () => {
    const bal = calculateOutstandingBalance({
      finalAmount: 5000,
      isCancelled: false,
      payments: [
        { amount: 1500, isReversed: false },
        { amount: 2000, isReversed: false },
        { amount: 500, isReversed: true }, // reversed payment ignored
      ],
      refunds: [{ amount: 500 }],
    });

    expect(bal.totalPaid).toBe(3500);
    expect(bal.totalRefunded).toBe(500);
    expect(bal.netPaid).toBe(3000);
    expect(bal.outstandingBalance).toBe(2000);
  });

  it("sets outstanding balance to 0 on cancelled orders", () => {
    const bal = calculateOutstandingBalance({
      finalAmount: 5000,
      isCancelled: true,
      payments: [{ amount: 1000 }],
      refunds: [{ amount: 1000 }],
    });

    expect(bal.netPaid).toBe(0);
    expect(bal.outstandingBalance).toBe(0);
  });

  it("computes Business P&L without double-counting direct order costs or cancelled orders", () => {
    const pnl = calculateBusinessPnL({
      orders: [
        {
          status: "DELIVERED",
          subtotal: 10000,
          discount: 500,
          deliveryCharge: 300,
          otherCharges: 0,
          directPackagingCost: 200,
          directDeliveryCost: 300,
          otherDirectCost: 0,
          items: [{ quantity: 2, unitCostSnapshot: 2500 }],
        },
        {
          status: "CANCELLED",
          subtotal: 5000,
          discount: 0,
          deliveryCharge: 0,
          otherCharges: 0,
          directPackagingCost: 0,
          directDeliveryCost: 0,
          otherDirectCost: 0,
          items: [{ quantity: 1, unitCostSnapshot: 2000 }],
        },
      ],
      refunds: [{ amount: 300 }],
      otherIncomePayments: [{ amount: 500 }],
      expenses: [
        { amount: 1200, isDirectOrderCost: false }, // OpEx (e.g. marketing)
        { amount: 500, isDirectOrderCost: true }, // Direct order cost — must NOT be double counted!
      ],
    });

    // Gross Sales = 10000 + 300 = 10300 (cancelled order excluded)
    // Discounts = 500, Refunds = 300, Other Income = 500 => Net Revenue = 10000
    // COGS = (2 * 2500) + 200 + 300 = 5500
    // Gross Profit = 10000 - 5500 = 4500
    // OpEx = 1200 (the 500 direct cost is excluded)
    // Operating Profit = 4500 - 1200 = 3300
    expect(pnl.netRevenue).toBe(10000);
    expect(pnl.costOfGoodsSold).toBe(5500);
    expect(pnl.grossProfit).toBe(4500);
    expect(pnl.operatingExpenses).toBe(1200);
    expect(pnl.operatingProfit).toBe(3300);
  });

  it("computes Available Business Funds accurately from inflows and outflows", () => {
    const funds = calculateBusinessFundsBalance({
      payments: [
        { amount: 15000, isReversed: false },
        { amount: 2000, isReversed: true },
      ],
      partnerContributions: [{ amount: 50000 }],
      businessInvestments: [
        { amount: 25000, isReversed: false },
        { amount: 10000, isReversed: true },
      ],
      expenses: [
        { amount: 8000, fundingSource: "BUSINESS_FUNDS" },
        { amount: 3000, fundingSource: "PARTNER_FUNDS" }, // does NOT reduce business funds until reimbursed
      ],
      refunds: [{ amount: 1000 }],
      partnerSettlements: [{ amount: 3000 }],
    });

    // Inflows: 15000 + 50000 + 25000 = 90000
    // Outflows: 8000 + 1000 + 3000 = 12000
    // Available Business Funds: 78000
    expect(funds.totalInflows).toBe(90000);
    expect(funds.totalOutflows).toBe(12000);
    expect(funds.availableBusinessFunds).toBe(78000);
  });
});

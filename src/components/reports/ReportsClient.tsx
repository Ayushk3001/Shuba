"use client";

import React, { useState } from "react";
import { Download, Printer } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatDate, formatINR, formatPercent } from "@/lib/utils/format";

interface ReportsPayload {
  pnl: {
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
  };
  salesAnalytics: {
    totalSales: number;
    orderCount: number;
    averageOrderValue: number;
    salesByOrderType: Array<{ orderType: string; count: number; total: number }>;
    orderWiseContribution: Array<{
      id: string;
      orderNumber: string;
      orderDate: string | Date;
      customerName: string;
      status: string;
      netRevenue: number;
      directCost: number;
      contribution: number;
      marginPercent: number;
      outstandingBalance: number;
    }>;
  };
  financeAnalytics: {
    totalCashReceived: number;
    expenseByCategory: Array<{ category: string; amount: number }>;
    partnerFundedExpenses: Array<{
      id: string;
      expenseCode: string;
      expenseDate: string | Date;
      partnerName: string;
      description: string;
      amount: number;
      reimbursementStatus: string;
    }>;
    outstandingOrders: Array<{
      id: string;
      orderNumber: string;
      customerName: string;
      outstandingBalance: number;
    }>;
  };
  inventoryAnalytics: {
    totalItems: number;
    lowStockCount: number;
    totalStockValue: number;
    valuationMethod: string;
    movementsCount: number;
  };
  customerAnalytics: {
    totalCustomers: number;
    repeatCustomers: number;
    newCustomersInPeriod: number;
    topCustomers: Array<{
      id: string;
      name: string;
      customerCode: string;
      orderCount: number;
      totalValue: number;
    }>;
  };
}

const DATE_RANGES = [
  { key: "today", label: "Today" },
  { key: "week", label: "This Week" },
  { key: "month", label: "This Month" },
  { key: "last_month", label: "Last Month" },
  { key: "quarter", label: "This Quarter" },
  { key: "year", label: "This Year" },
  { key: "all", label: "All Time" },
];

export function ReportsClient({
  initialData,
}: {
  initialData: ReportsPayload;
}) {
  const [data, setData] = useState<ReportsPayload>(initialData);
  const [range, setRange] = useState("month");
  const [loading, setLoading] = useState(false);

  async function handleRangeChange(nextRange: string) {
    setRange(nextRange);
    setLoading(true);
    try {
      const res = await fetch(`/api/reports?range=${nextRange}`);
      if (res.ok) {
        setData(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#252525] tracking-tight">
            Reports &amp; Analytics
          </h1>
          <p className="text-sm text-[#777777] mt-0.5">
            Management P&amp;L, order-wise contribution, sales, inventory valuation, and customer analytics.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          <a
            href={`/api/reports?range=${range}&export=pnl`}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-[#E7E7E7] text-xs font-medium hover:bg-[#F3F2EF]"
          >
            <Download className="w-3.5 h-3.5" />
            Export P&amp;L CSV
          </a>
          <a
            href={`/api/reports?range=${range}&export=order-contribution`}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-[#E7E7E7] text-xs font-medium hover:bg-[#F3F2EF]"
          >
            <Download className="w-3.5 h-3.5" />
            Export Order Contribution
          </a>
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="w-3.5 h-3.5" />
            Print Report
          </Button>
        </div>
      </div>

      {/* Date filter */}
      <div className="flex flex-wrap gap-1.5 no-print">
        {DATE_RANGES.map((r) => (
          <button
            key={r.key}
            type="button"
            onClick={() => handleRangeChange(r.key)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
              range === r.key
                ? "bg-[#35182F] text-white border-[#35182F]"
                : "bg-white text-[#252525] border-[#E7E7E7] hover:bg-[#F3F2EF]"
            }`}
          >
            {r.label}
          </button>
        ))}
      </div>

      <div className={`space-y-6 ${loading ? "opacity-60" : ""}`}>
        {/* Management P&L */}
        <Card>
          <CardHeader>
            <CardTitle>Management Profit &amp; Loss Statement</CardTitle>
            <Badge variant="plum">Excludes Partner Contributions</Badge>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between py-1">
              <span>Gross Sales Revenue (Non-Cancelled Orders)</span>
              <span className="font-medium">
                {formatINR(data.pnl.grossSalesRevenue)}
              </span>
            </div>
            <div className="flex justify-between py-1 text-[#777777]">
              <span>Less: Order Discounts</span>
              <span>-{formatINR(data.pnl.discounts)}</span>
            </div>
            <div className="flex justify-between py-1 text-[#777777]">
              <span>Less: Customer Refunds</span>
              <span>-{formatINR(data.pnl.refunds)}</span>
            </div>
            <div className="flex justify-between py-1 text-[#777777]">
              <span>Plus: Other Business Income</span>
              <span>+{formatINR(data.pnl.otherIncome)}</span>
            </div>
            <div className="flex justify-between py-2 border-t border-[#E7E7E7] font-semibold">
              <span>Net Revenue</span>
              <span className="text-[#35182F]">
                {formatINR(data.pnl.netRevenue)}
              </span>
            </div>
            <div className="flex justify-between py-1 text-[#777777]">
              <span>Less: Cost of Goods Sold &amp; Direct Order Costs</span>
              <span>-{formatINR(data.pnl.costOfGoodsSold)}</span>
            </div>
            <div className="flex justify-between py-2 border-t border-[#E7E7E7] font-semibold">
              <span>Gross Profit</span>
              <span>{formatINR(data.pnl.grossProfit)}</span>
            </div>
            <div className="flex justify-between py-1 text-[#777777]">
              <span>Less: Operating Expenses (Non-Direct)</span>
              <span>-{formatINR(data.pnl.operatingExpenses)}</span>
            </div>
            <div className="flex justify-between py-2 border-t border-[#E7E7E7] text-base font-semibold">
              <span>Operating Profit ({formatPercent(data.pnl.netMarginPercent)} margin)</span>
              <span
                className={
                  data.pnl.operatingProfit >= 0
                    ? "text-emerald-700"
                    : "text-red-700"
                }
              >
                {formatINR(data.pnl.operatingProfit)}
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Sales, Inventory & Customer Snapshots */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <Card>
            <CardHeader>
              <CardTitle>Sales Analytics</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-[#777777]">Total Sales</span>
                <span className="font-semibold">
                  {formatINR(data.salesAnalytics.totalSales)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#777777]">Active Orders</span>
                <span className="font-semibold">
                  {data.salesAnalytics.orderCount}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#777777]">Average Order Value</span>
                <span className="font-semibold">
                  {formatINR(data.salesAnalytics.averageOrderValue)}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#E7E7E7]">
                <span className="text-[#777777]">Cash Received</span>
                <span className="font-semibold text-emerald-700">
                  {formatINR(data.financeAnalytics.totalCashReceived)}
                </span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Inventory Valuation</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-[#777777]">Total Stock Value</span>
                <span className="font-semibold text-[#35182F]">
                  {formatINR(data.inventoryAnalytics.totalStockValue)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#777777]">Tracked Items</span>
                <span>{data.inventoryAnalytics.totalItems}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#777777]">Low-Stock Items</span>
                <span className="text-red-700 font-medium">
                  {data.inventoryAnalytics.lowStockCount}
                </span>
              </div>
              <p className="text-[11px] text-[#777777] pt-2 border-t border-[#E7E7E7]">
                Method: {data.inventoryAnalytics.valuationMethod}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Customer Analytics</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-[#777777]">Total Customers</span>
                <span className="font-semibold">
                  {data.customerAnalytics.totalCustomers}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#777777]">Repeat Customers</span>
                <span className="font-semibold">
                  {data.customerAnalytics.repeatCustomers}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#777777]">New in Period</span>
                <span className="font-semibold">
                  {data.customerAnalytics.newCustomersInPeriod}
                </span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Order-wise Contribution Report */}
        <Card>
          <CardHeader>
            <CardTitle>Order-Wise Contribution Report</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {data.salesAnalytics.orderWiseContribution.length === 0 ? (
              <p className="text-sm text-[#777777] p-6 text-center">
                No active orders in this period.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#FAFAF9] border-b border-[#E7E7E7] text-xs text-[#777777] uppercase">
                    <tr>
                      <th className="px-4 py-3 font-medium">Order #</th>
                      <th className="px-4 py-3 font-medium">Date</th>
                      <th className="px-4 py-3 font-medium">Customer</th>
                      <th className="px-4 py-3 font-medium">Net Revenue</th>
                      <th className="px-4 py-3 font-medium">Direct Cost</th>
                      <th className="px-4 py-3 font-medium">Contribution</th>
                      <th className="px-4 py-3 font-medium">Margin %</th>
                      <th className="px-4 py-3 font-medium">Outstanding</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7E7E7]">
                    {data.salesAnalytics.orderWiseContribution.map((o) => (
                      <tr key={o.id}>
                        <td className="px-4 py-2.5 font-medium">
                          {o.orderNumber}
                        </td>
                        <td className="px-4 py-2.5 text-xs text-[#777777]">
                          {formatDate(o.orderDate)}
                        </td>
                        <td className="px-4 py-2.5">{o.customerName}</td>
                        <td className="px-4 py-2.5">
                          {formatINR(o.netRevenue)}
                        </td>
                        <td className="px-4 py-2.5 text-[#777777]">
                          {formatINR(o.directCost)}
                        </td>
                        <td className="px-4 py-2.5 font-semibold text-emerald-700">
                          {formatINR(o.contribution)}
                        </td>
                        <td className="px-4 py-2.5">
                          {formatPercent(o.marginPercent)}
                        </td>
                        <td className="px-4 py-2.5 text-amber-700">
                          {formatINR(o.outstandingBalance)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

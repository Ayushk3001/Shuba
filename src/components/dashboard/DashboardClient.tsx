"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ShoppingBag,
  Clock,
  CheckCircle2,
  IndianRupee,
  TrendingDown,
  TrendingUp,
  AlertCircle,
  PackageX,
  Plus,
  UserPlus,
  PackagePlus,
  Receipt,
  CreditCard,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge, getOrderStatusBadgeVariant } from "@/components/ui/badge";
import { formatINR, formatDate } from "@/lib/utils/format";

export interface DashboardPayload {
  kpis: {
    totalOrders: number;
    ordersInProgress: number;
    completedOrders: number;
    netRevenue: number;
    totalExpenses: number;
    operatingExpenses: number;
    cogs: number;
    netBusinessProfit: number;
    pendingCustomerPayments: number;
    lowStockCount: number;
  };
  charts: {
    monthlyChart: Array<{
      month: string;
      revenue: number;
      expenses: number;
      profit: number;
    }>;
    orderStatusDistribution: Array<{ status: string; count: number }>;
    topProducts: Array<{ name: string; quantity: number; revenue: number }>;
  };
  lowStockAlerts: Array<{
    id: string;
    name: string;
    sku: string;
    availableQty: number;
    minStockLevel: number;
    unitOfMeasure: string;
  }>;
  recentActivity: {
    orders: Array<{
      id: string;
      orderNumber: string;
      customerName: string;
      status: string;
      finalAmount: number;
      updatedAt: string | Date;
    }>;
    payments: Array<{
      id: string;
      transactionCode: string;
      amount: number;
      paymentType: string;
      orderNumber: string | null;
      paymentDate: string | Date;
    }>;
    expenses: Array<{
      id: string;
      expenseCode: string;
      description: string;
      categoryName: string;
      amount: number;
      expenseDate: string | Date;
    }>;
    movements: Array<{
      id: string;
      itemName: string;
      unitOfMeasure: string;
      movementType: string;
      quantity: number;
      movementDate: string | Date;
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
  { key: "custom", label: "Custom" },
];

const PIE_COLORS = [
  "#35182F",
  "#C6A15B",
  "#6B3B5E",
  "#8C6D32",
  "#0EA5E9",
  "#15803D",
  "#B91C1C",
];

export function DashboardClient({
  initialData,
}: {
  initialData: DashboardPayload;
}) {
  const [data, setData] = useState<DashboardPayload>(initialData);
  const [range, setRange] = useState("month");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [loading, setLoading] = useState(false);

  async function fetchRange(nextRange: string, start?: string, end?: string) {
    setLoading(true);
    try {
      const params = new URLSearchParams({ range: nextRange });
      if (nextRange === "custom" && start) params.set("start", start);
      if (nextRange === "custom" && end) params.set("end", end);
      const res = await fetch(`/api/dashboard?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  }

  function handleRangeChange(nextRange: string) {
    setRange(nextRange);
    if (nextRange !== "custom") {
      fetchRange(nextRange);
    }
  }

  const kpiCards = [
    {
      label: "Total Orders",
      value: String(data.kpis.totalOrders),
      icon: ShoppingBag,
      tone: "text-[#35182F]",
    },
    {
      label: "Orders in Progress",
      value: String(data.kpis.ordersInProgress),
      icon: Clock,
      tone: "text-[#C6A15B]",
    },
    {
      label: "Completed Orders",
      value: String(data.kpis.completedOrders),
      icon: CheckCircle2,
      tone: "text-emerald-700",
    },
    {
      label: "Net Revenue",
      value: formatINR(data.kpis.netRevenue),
      icon: IndianRupee,
      tone: "text-[#35182F]",
    },
    {
      label: "Total Expenses",
      value: formatINR(data.kpis.totalExpenses),
      sub: `COGS ${formatINR(data.kpis.cogs)} • OpEx ${formatINR(data.kpis.operatingExpenses)}`,
      icon: TrendingDown,
      tone: "text-amber-700",
    },
    {
      label: "Net Business Profit",
      value: formatINR(data.kpis.netBusinessProfit),
      icon: TrendingUp,
      tone:
        data.kpis.netBusinessProfit >= 0
          ? "text-emerald-700"
          : "text-red-700",
    },
    {
      label: "Pending Customer Payments",
      value: formatINR(data.kpis.pendingCustomerPayments),
      icon: AlertCircle,
      tone: "text-amber-700",
    },
    {
      label: "Low-Stock Items",
      value: String(data.kpis.lowStockCount),
      icon: PackageX,
      tone: data.kpis.lowStockCount > 0 ? "text-red-700" : "text-emerald-700",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header + Date Filters */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#252525] tracking-tight">
            Dashboard
          </h1>
          <p className="text-sm text-[#777777] mt-0.5">
            Live business overview derived from recorded orders, payments, expenses and inventory.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {DATE_RANGES.map((r) => (
            <button
              key={r.key}
              type="button"
              onClick={() => handleRangeChange(r.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                range === r.key
                  ? "bg-[#35182F] text-white border-[#35182F]"
                  : "bg-white text-[#252525] border-[#E7E7E7] hover:bg-[#F3F2EF]"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {range === "custom" && (
        <div className="flex flex-wrap items-end gap-3 bg-white border border-[#E7E7E7] rounded-xl p-4">
          <div>
            <label className="block text-xs text-[#777777] mb-1">From</label>
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="px-3 py-1.5 text-sm border border-[#E7E7E7] rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs text-[#777777] mb-1">To</label>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="px-3 py-1.5 text-sm border border-[#E7E7E7] rounded-lg"
            />
          </div>
          <button
            type="button"
            onClick={() => fetchRange("custom", customStart, customEnd)}
            className="px-4 py-1.5 rounded-lg bg-[#35182F] text-white text-sm font-medium cursor-pointer"
          >
            Apply Range
          </button>
        </div>
      )}

      {/* Quick Actions */}
      <div className="flex flex-wrap items-center gap-2">
        <Link
          href="/orders?new=1"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#35182F] text-white text-xs font-medium hover:bg-[#492241]"
        >
          <Plus className="w-3.5 h-3.5 text-[#C6A15B]" />
          Create Order
        </Link>
        <Link
          href="/customers?new=1"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#E7E7E7] text-[#252525] text-xs font-medium hover:bg-[#F3F2EF]"
        >
          <UserPlus className="w-3.5 h-3.5 text-[#35182F]" />
          Add Customer
        </Link>
        <Link
          href="/products?new=1"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#E7E7E7] text-[#252525] text-xs font-medium hover:bg-[#F3F2EF]"
        >
          <PackagePlus className="w-3.5 h-3.5 text-[#35182F]" />
          Add Product
        </Link>
        <Link
          href="/finance?tab=expenses&new=1"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#E7E7E7] text-[#252525] text-xs font-medium hover:bg-[#F3F2EF]"
        >
          <Receipt className="w-3.5 h-3.5 text-[#35182F]" />
          Record Expense
        </Link>
        <Link
          href="/finance?tab=payments&new=1"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#E7E7E7] text-[#252525] text-xs font-medium hover:bg-[#F3F2EF]"
        >
          <CreditCard className="w-3.5 h-3.5 text-[#35182F]" />
          Record Payment
        </Link>
      </div>

      {/* KPI Grid */}
      <div
        className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 ${
          loading ? "opacity-60 pointer-events-none" : ""
        }`}
      >
        {kpiCards.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Card key={kpi.label}>
              <CardContent className="p-4 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#777777]">
                    {kpi.label}
                  </p>
                  <p className={`text-xl font-semibold mt-1 truncate ${kpi.tone}`}>
                    {kpi.value}
                  </p>
                  {kpi.sub && (
                    <p className="text-[11px] text-[#777777] mt-1 truncate">
                      {kpi.sub}
                    </p>
                  )}
                </div>
                <div className="w-9 h-9 rounded-lg bg-[#FAFAF9] border border-[#E7E7E7] flex items-center justify-center shrink-0">
                  <Icon className={`w-4 h-4 ${kpi.tone}`} />
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Monthly Revenue, Expenses &amp; Profit</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            {data.charts.monthlyChart.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-[#777777]">
                No financial records in the selected period yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.charts.monthlyChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E7E7E7" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip
                    formatter={(value: unknown) => formatINR(value)}
                  />
                  <Legend />
                  <Bar dataKey="revenue" name="Revenue" fill="#35182F" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="expenses" name="Expenses" fill="#C6A15B" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="profit" name="Profit" fill="#15803D" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Order Status Distribution</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            {data.charts.orderStatusDistribution.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-[#777777]">
                No orders in the selected period.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.charts.orderStatusDistribution}
                    dataKey="count"
                    nameKey="status"
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={80}
                    paddingAngle={2}
                  >
                    {data.charts.orderStatusDistribution.map((_, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={PIE_COLORS[index % PIE_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Top Products & Low Stock Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Top-Selling Products</CardTitle>
          </CardHeader>
          <CardContent>
            {data.charts.topProducts.length === 0 ? (
              <p className="text-sm text-[#777777] py-6 text-center">
                No product sales recorded in this period.
              </p>
            ) : (
              <div className="space-y-3">
                {data.charts.topProducts.map((p, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between text-sm border-b border-[#E7E7E7] pb-2 last:border-0 last:pb-0"
                  >
                    <div>
                      <p className="font-medium text-[#252525]">{p.name}</p>
                      <p className="text-xs text-[#777777]">
                        Qty sold: {p.quantity}
                      </p>
                    </div>
                    <span className="font-semibold text-[#35182F]">
                      {formatINR(p.revenue)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Low-Stock Alerts</CardTitle>
            <Link
              href="/inventory"
              className="text-xs text-[#35182F] hover:underline font-medium"
            >
              View Inventory
            </Link>
          </CardHeader>
          <CardContent>
            {data.lowStockAlerts.length === 0 ? (
              <p className="text-sm text-[#777777] py-6 text-center">
                All inventory items are above minimum stock levels.
              </p>
            ) : (
              <div className="space-y-3">
                {data.lowStockAlerts.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between text-sm border-b border-[#E7E7E7] pb-2 last:border-0 last:pb-0"
                  >
                    <div>
                      <p className="font-medium text-[#252525]">{item.name}</p>
                      <p className="text-xs text-[#777777]">
                        SKU: {item.sku} • Min: {item.minStockLevel} {item.unitOfMeasure}
                      </p>
                    </div>
                    <Badge variant="danger">
                      {item.availableQty} {item.unitOfMeasure} left
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Recent Orders</CardTitle>
            <Link href="/orders" className="text-xs text-[#35182F] hover:underline font-medium">
              All Orders
            </Link>
          </CardHeader>
          <CardContent>
            {data.recentActivity.orders.length === 0 ? (
              <p className="text-sm text-[#777777] py-4 text-center">
                No orders created yet.
              </p>
            ) : (
              <div className="space-y-3">
                {data.recentActivity.orders.map((o) => (
                  <Link
                    key={o.id}
                    href={`/orders/${o.id}`}
                    className="flex items-center justify-between text-sm hover:bg-[#FAFAF9] p-1.5 rounded-lg transition-colors"
                  >
                    <div>
                      <p className="font-medium text-[#252525]">
                        {o.orderNumber} — {o.customerName}
                      </p>
                      <p className="text-xs text-[#777777]">
                        Updated {formatDate(o.updatedAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{formatINR(o.finalAmount)}</span>
                      <Badge variant={getOrderStatusBadgeVariant(o.status)}>
                        {o.status.replace(/_/g, " ")}
                      </Badge>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Payments &amp; Expenses</CardTitle>
            <Link href="/finance" className="text-xs text-[#35182F] hover:underline font-medium">
              Finance
            </Link>
          </CardHeader>
          <CardContent>
            {data.recentActivity.payments.length === 0 &&
            data.recentActivity.expenses.length === 0 ? (
              <p className="text-sm text-[#777777] py-4 text-center">
                No payments or expenses recorded yet.
              </p>
            ) : (
              <div className="space-y-3">
                {data.recentActivity.payments.slice(0, 3).map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between text-sm border-b border-[#E7E7E7] pb-2"
                  >
                    <div>
                      <p className="font-medium text-emerald-700">
                        +{formatINR(p.amount)} ({p.paymentType.replace(/_/g, " ")})
                      </p>
                      <p className="text-xs text-[#777777]">
                        {p.transactionCode} {p.orderNumber ? `• ${p.orderNumber}` : ""} • {formatDate(p.paymentDate)}
                      </p>
                    </div>
                    <Badge variant="success">Payment</Badge>
                  </div>
                ))}
                {data.recentActivity.expenses.slice(0, 3).map((e) => (
                  <div
                    key={e.id}
                    className="flex items-center justify-between text-sm border-b border-[#E7E7E7] pb-2 last:border-0 last:pb-0"
                  >
                    <div>
                      <p className="font-medium text-red-700">
                        -{formatINR(e.amount)} ({e.description})
                      </p>
                      <p className="text-xs text-[#777777]">
                        {e.expenseCode} • {e.categoryName} • {formatDate(e.expenseDate)}
                      </p>
                    </div>
                    <Badge variant="warning">Expense</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

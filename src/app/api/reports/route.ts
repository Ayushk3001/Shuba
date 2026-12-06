import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/session";
import { getReportsData } from "@/services/report.service";
import { buildCsv } from "@/lib/utils/csv";
import { formatDate } from "@/lib/utils/format";

export async function GET(req: NextRequest) {
  try {
    const user = await requireApiUser();
    const { searchParams } = new URL(req.url);
    const range = searchParams.get("range") || "month";
    const start = searchParams.get("start") || undefined;
    const end = searchParams.get("end") || undefined;
    const exportType = searchParams.get("export");

    const data = await getReportsData(user.businessId, range, start, end);

    if (exportType === "order-contribution") {
      const csv = buildCsv(
        [
          "Order Number",
          "Order Date",
          "Customer",
          "Status",
          "Net Revenue (INR)",
          "Direct Cost (INR)",
          "Order Contribution (INR)",
          "Margin %",
          "Outstanding Balance (INR)",
        ],
        data.salesAnalytics.orderWiseContribution.map((o) => [
          o.orderNumber,
          formatDate(o.orderDate),
          o.customerName,
          o.status,
          o.netRevenue,
          o.directCost,
          o.contribution,
          o.marginPercent,
          o.outstandingBalance,
        ])
      );
      return new NextResponse(csv, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="order-contribution-report.csv"',
        },
      });
    }

    if (exportType === "pnl") {
      const csv = buildCsv(
        ["Metric", "Amount (INR)"],
        [
          ["Gross Sales Revenue", data.pnl.grossSalesRevenue],
          ["Discounts", -data.pnl.discounts],
          ["Refunds", -data.pnl.refunds],
          ["Other Business Income", data.pnl.otherIncome],
          ["Net Revenue", data.pnl.netRevenue],
          ["Cost of Goods Sold (COGS & Direct Costs)", -data.pnl.costOfGoodsSold],
          ["Gross Profit", data.pnl.grossProfit],
          ["Operating Expenses", -data.pnl.operatingExpenses],
          ["Operating Profit", data.pnl.operatingProfit],
          ["Net Margin (%)", data.pnl.netMarginPercent],
        ]
      );
      return new NextResponse(csv, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="management-pnl-report.csv"',
        },
      });
    }

    return NextResponse.json(data);
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Failed to load reports" },
      { status: 500 }
    );
  }
}

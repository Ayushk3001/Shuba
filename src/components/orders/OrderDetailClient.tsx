"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowLeft, Printer, Copy } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge, getOrderStatusBadgeVariant } from "@/components/ui/badge";
import { formatDate, formatDateTime, formatINR, formatPercent } from "@/lib/utils/format";

const STATUS_FLOW = [
  "NEW",
  "CONFIRMED",
  "PREPARING",
  "READY_FOR_DISPATCH",
  "DISPATCHED",
  "DELIVERED",
  "CANCELLED",
] as const;

interface OrderDetailProps {
  order: {
    id: string;
    orderNumber: string;
    orderDate: string | Date;
    expectedDeliveryDate: string | Date | null;
    orderType: string;
    priority: string;
    status: string;
    stockState: string;
    description: string | null;
    deliveryAddress: string | null;
    subtotal: number;
    discount: number;
    deliveryCharge: number;
    otherCharges: number;
    finalAmount: number;
    directPackagingCost: number;
    directDeliveryCost: number;
    otherDirectCost: number;
    customizationNotes: string | null;
    packagingNotes: string | null;
    customerNotes: string | null;
    internalNotes: string | null;
    customer: {
      id: string;
      name: string;
      phone: string;
      email: string | null;
      customerCode: string;
    };
    assignedPartner: { name: string } | null;
    createdBy: { name: string };
    items: Array<{
      id: string;
      description: string | null;
      quantity: number;
      unitSellingPrice: number;
      unitCostSnapshot: number;
      discount: number;
      lineTotal: number;
      product: { name: string; sku: string };
    }>;
    statusHistory: Array<{
      id: string;
      fromStatus: string | null;
      toStatus: string;
      notes: string | null;
      changedAt: string | Date;
      changedBy: { name: string };
    }>;
    payments: Array<{
      id: string;
      transactionCode: string;
      paymentType: string;
      paymentMethod: string;
      amount: number;
      paymentDate: string | Date;
      referenceNumber: string | null;
      recordedBy: { name: string };
    }>;
    refunds: Array<{
      id: string;
      refundCode: string;
      amount: number;
      reason: string | null;
      refundDate: string | Date;
    }>;
  };
  financials: {
    subtotal: number;
    finalAmount: number;
    productCostTotal: number;
    totalDirectCost: number;
    orderContribution: number;
    orderMarginPercent: number;
  };
  balance: {
    totalPaid: number;
    totalRefunded: number;
    netPaid: number;
    outstandingBalance: number;
  };
}

export function OrderDetailClient({
  order,
  financials,
  balance,
}: OrderDetailProps) {
  const router = useRouter();
  const [updatingStatus, setUpdatingStatus] = useState(false);

  async function handleStatusChange(nextStatus: string) {
    if (
      nextStatus === "CANCELLED" &&
      !confirm(
        "Cancel this order? Reserved or deducted inventory will be released/restored."
      )
    ) {
      return;
    }

    setUpdatingStatus(true);
    try {
      const res = await fetch(`/api/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to update status");
        return;
      }
      toast.success(`Order moved to ${nextStatus.replace(/_/g, " ")}`);
      router.refresh();
    } finally {
      setUpdatingStatus(false);
    }
  }

  async function handleDuplicate() {
    const res = await fetch(`/api/orders/${order.id}`, { method: "POST" });
    const data = await res.json();
    if (res.ok) {
      toast.success(`Created duplicate order ${data.order.orderNumber}`);
      router.push(`/orders/${data.order.id}`);
    } else {
      toast.error(data.error || "Failed to duplicate order");
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/orders"
            className="p-2 rounded-lg border border-[#E7E7E7] bg-white hover:bg-[#F3F2EF] no-print"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-2xl font-semibold text-[#252525]">
                {order.orderNumber}
              </h1>
              <Badge variant={getOrderStatusBadgeVariant(order.status)}>
                {order.status.replace(/_/g, " ")}
              </Badge>
              <Badge variant="default">
                Stock: {order.stockState}
              </Badge>
            </div>
            <p className="text-xs text-[#777777] mt-0.5">
              Ordered {formatDate(order.orderDate)} • Expected Delivery:{" "}
              {formatDate(order.expectedDeliveryDate)} • Created by{" "}
              {order.createdBy.name}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 no-print">
          <Button variant="outline" onClick={handleDuplicate}>
            <Copy className="w-4 h-4" />
            Duplicate
          </Button>
          <Button variant="outline" onClick={() => window.print()}>
            <Printer className="w-4 h-4" />
            Print
          </Button>
          <Link
            href={`/finance?tab=payments&new=1&orderId=${order.id}`}
            className="inline-flex items-center px-3.5 py-2 rounded-lg bg-[#35182F] text-white text-sm font-medium hover:bg-[#4a2242]"
          >
            Record Payment
          </Link>
        </div>
      </div>

      {/* Status Workflow */}
      {order.status !== "CANCELLED" && (
        <Card className="p-4 no-print">
          <p className="text-xs font-medium text-[#777777] mb-2.5">
            Update Order Status
          </p>
          <div className="flex flex-wrap gap-2">
            {STATUS_FLOW.map((st) => (
              <button
                key={st}
                type="button"
                disabled={updatingStatus || order.status === st}
                onClick={() => handleStatusChange(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer disabled:opacity-50 ${
                  order.status === st
                    ? "bg-[#35182F] text-white border-[#35182F]"
                    : st === "CANCELLED"
                    ? "bg-white text-red-700 border-red-200 hover:bg-red-50"
                    : "bg-white text-[#252525] border-[#E7E7E7] hover:bg-[#F3F2EF]"
                }`}
              >
                {st.replace(/_/g, " ")}
              </button>
            ))}
          </div>
        </Card>
      )}

      {/* Profitability & Payment KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[#777777]">Final Order Amount</p>
            <p className="text-xl font-semibold mt-1 text-[#35182F]">
              {formatINR(financials.finalAmount)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[#777777]">Direct Order Costs</p>
            <p className="text-xl font-semibold mt-1">
              {formatINR(financials.totalDirectCost)}
            </p>
            <p className="text-[11px] text-[#777777] mt-0.5">
              Items {formatINR(financials.productCostTotal)} + Direct Charges
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[#777777]">
              Order Contribution (Before OpEx)
            </p>
            <p className="text-xl font-semibold mt-1 text-emerald-700">
              {formatINR(financials.orderContribution)} (
              {formatPercent(financials.orderMarginPercent)})
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[#777777]">Outstanding Balance</p>
            <p className="text-xl font-semibold mt-1 text-amber-700">
              {formatINR(balance.outstandingBalance)}
            </p>
            <p className="text-[11px] text-[#777777] mt-0.5">
              Net Paid: {formatINR(balance.netPaid)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Customer & Items */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Customer &amp; Delivery</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <Link
              href={`/customers/${order.customer.id}`}
              className="font-semibold text-[#35182F] hover:underline"
            >
              {order.customer.name}
            </Link>
            <p className="text-xs text-[#777777]">
              {order.customer.customerCode} • {order.customer.phone}
            </p>
            {order.deliveryAddress && (
              <div className="pt-2">
                <p className="text-xs text-[#777777]">Delivery Address</p>
                <p className="whitespace-pre-line">{order.deliveryAddress}</p>
              </div>
            )}
            {order.assignedPartner && (
              <div className="pt-2">
                <p className="text-xs text-[#777777]">Assigned Partner</p>
                <p>{order.assignedPartner.name}</p>
              </div>
            )}
            {(order.customizationNotes || order.packagingNotes || order.internalNotes) && (
              <div className="pt-2 border-t border-[#E7E7E7] space-y-1 text-xs">
                {order.customizationNotes && (
                  <p>
                    <strong>Customization:</strong> {order.customizationNotes}
                  </p>
                )}
                {order.packagingNotes && (
                  <p>
                    <strong>Packaging:</strong> {order.packagingNotes}
                  </p>
                )}
                {order.internalNotes && (
                  <p>
                    <strong>Internal Notes:</strong> {order.internalNotes}
                  </p>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Order Items &amp; Cost Snapshots</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#FAFAF9] border-b border-[#E7E7E7] text-xs text-[#777777] uppercase">
                  <tr>
                    <th className="px-4 py-3 font-medium">Product</th>
                    <th className="px-4 py-3 font-medium">Qty</th>
                    <th className="px-4 py-3 font-medium">Unit Price</th>
                    <th className="px-4 py-3 font-medium">Cost Snapshot</th>
                    <th className="px-4 py-3 font-medium">Discount</th>
                    <th className="px-4 py-3 font-medium text-right">Line Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E7E7]">
                  {order.items.map((item) => (
                    <tr key={item.id}>
                      <td className="px-4 py-3">
                        <p className="font-medium">{item.product.name}</p>
                        <p className="text-xs text-[#777777]">{item.product.sku}</p>
                      </td>
                      <td className="px-4 py-3">{item.quantity}</td>
                      <td className="px-4 py-3">
                        {formatINR(item.unitSellingPrice)}
                      </td>
                      <td className="px-4 py-3 text-[#777777]">
                        {formatINR(item.unitCostSnapshot)}
                      </td>
                      <td className="px-4 py-3">{formatINR(item.discount)}</td>
                      <td className="px-4 py-3 text-right font-medium">
                        {formatINR(item.lineTotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="p-4 border-t border-[#E7E7E7] bg-[#FAFAF9] text-xs space-y-1 text-right">
              <p>Subtotal: {formatINR(order.subtotal)}</p>
              <p>Order Discount: -{formatINR(order.discount)}</p>
              <p>Delivery Charge: +{formatINR(order.deliveryCharge)}</p>
              <p>Other Charges: +{formatINR(order.otherCharges)}</p>
              <p className="text-sm font-semibold text-[#35182F] pt-1">
                Final Amount: {formatINR(order.finalAmount)}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Payments & Status Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Payment &amp; Refund History</CardTitle>
          </CardHeader>
          <CardContent>
            {order.payments.length === 0 && order.refunds.length === 0 ? (
              <p className="text-sm text-[#777777] py-4 text-center">
                No payments recorded for this order yet.
              </p>
            ) : (
              <div className="space-y-3 text-sm">
                {order.payments.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between border-b border-[#E7E7E7] pb-2"
                  >
                    <div>
                      <p className="font-medium text-emerald-700">
                        +{formatINR(p.amount)} ({p.paymentType})
                      </p>
                      <p className="text-xs text-[#777777]">
                        {p.transactionCode} • {p.paymentMethod} •{" "}
                        {formatDate(p.paymentDate)} • by {p.recordedBy.name}
                      </p>
                    </div>
                    <Badge variant="success">Paid</Badge>
                  </div>
                ))}
                {order.refunds.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between border-b border-[#E7E7E7] pb-2"
                  >
                    <div>
                      <p className="font-medium text-red-700">
                        -{formatINR(r.amount)} (Refund)
                      </p>
                      <p className="text-xs text-[#777777]">
                        {r.refundCode} • {r.reason} • {formatDate(r.refundDate)}
                      </p>
                    </div>
                    <Badge variant="danger">Refunded</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Status Timeline</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3 text-sm">
              {order.statusHistory.map((h) => (
                <div
                  key={h.id}
                  className="flex items-start justify-between border-b border-[#E7E7E7] pb-2 last:border-0"
                >
                  <div>
                    <p className="font-medium">
                      {h.fromStatus
                        ? `${h.fromStatus.replace(/_/g, " ")} → ${h.toStatus.replace(/_/g, " ")}`
                        : h.toStatus.replace(/_/g, " ")}
                    </p>
                    {h.notes && (
                      <p className="text-xs text-[#777777]">{h.notes}</p>
                    )}
                  </div>
                  <div className="text-right text-xs text-[#777777]">
                    <p>{formatDateTime(h.changedAt)}</p>
                    <p>{h.changedBy.name}</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

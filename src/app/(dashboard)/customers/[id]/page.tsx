import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { getCustomerDetails } from "@/services/customer.service";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge, getOrderStatusBadgeVariant } from "@/components/ui/badge";
import { formatDate, formatINR, toNumber } from "@/lib/utils/format";

export default async function CustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const details = await getCustomerDetails(user.businessId, id);
  if (!details) notFound();

  const { customer, orders, stats } = details;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href="/customers"
          className="p-2 rounded-lg border border-[#E7E7E7] bg-white hover:bg-[#F3F2EF]"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold text-[#252525]">
              {customer.name}
            </h1>
            <Badge variant="plum">{customer.customerType.replace(/_/g, " ")}</Badge>
            {stats.isRepeatCustomer && <Badge variant="gold">Repeat Customer</Badge>}
            {customer.isArchived && <Badge variant="danger">Archived</Badge>}
          </div>
          <p className="text-xs text-[#777777] mt-0.5">
            {customer.customerCode} • Added {formatDate(customer.createdAt)}
          </p>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[#777777]">Total Orders</p>
            <p className="text-xl font-semibold mt-1">{stats.totalOrders}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[#777777]">Completed Orders</p>
            <p className="text-xl font-semibold mt-1 text-emerald-700">
              {stats.completedOrdersCount}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[#777777]">Completed Purchase Value</p>
            <p className="text-xl font-semibold mt-1 text-[#35182F]">
              {formatINR(stats.totalCompletedPurchaseValue)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[#777777]">Outstanding Payments</p>
            <p className="text-xl font-semibold mt-1 text-amber-700">
              {formatINR(stats.outstandingPayments)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[#777777]">Last Order Date</p>
            <p className="text-xl font-semibold mt-1">
              {formatDate(stats.lastOrderDate)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Contact & Addresses */}
      <Card>
        <CardHeader>
          <CardTitle>Contact &amp; Address Details</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
          <div>
            <p className="text-xs text-[#777777]">Phone</p>
            <p className="font-medium mt-0.5">{customer.phone}</p>
            <p className="text-xs text-[#777777] mt-3">Email</p>
            <p className="font-medium mt-0.5">{customer.email || "—"}</p>
          </div>
          <div>
            <p className="text-xs text-[#777777]">Billing Address</p>
            <p className="mt-0.5 whitespace-pre-line">
              {customer.billingAddress || "—"}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#777777]">Delivery Address</p>
            <p className="mt-0.5 whitespace-pre-line">
              {customer.deliveryAddress || "—"}
            </p>
            <p className="text-xs text-[#777777] mt-2">
              {[customer.city, customer.state, customer.pinCode]
                .filter(Boolean)
                .join(", ") || ""}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Order History */}
      <Card>
        <CardHeader>
          <CardTitle>Order History</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {orders.length === 0 ? (
            <p className="text-sm text-[#777777] p-6 text-center">
              No orders placed by this customer yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#FAFAF9] border-b border-[#E7E7E7] text-xs text-[#777777] uppercase">
                  <tr>
                    <th className="px-4 py-3 font-medium">Order #</th>
                    <th className="px-4 py-3 font-medium">Date</th>
                    <th className="px-4 py-3 font-medium">Type</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">Order Amount</th>
                    <th className="px-4 py-3 font-medium">Net Paid</th>
                    <th className="px-4 py-3 font-medium">Outstanding</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E7E7]">
                  {orders.map((o) => (
                    <tr key={o.id} className="hover:bg-[#FAFAF9]">
                      <td className="px-4 py-3 font-medium">
                        <Link
                          href={`/orders/${o.id}`}
                          className="text-[#35182F] hover:underline"
                        >
                          {o.orderNumber}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#777777]">
                        {formatDate(o.orderDate)}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {o.orderType.replace(/_/g, " ")}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={getOrderStatusBadgeVariant(o.status)}>
                          {o.status.replace(/_/g, " ")}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 font-medium">
                        {formatINR(toNumber(o.finalAmount))}
                      </td>
                      <td className="px-4 py-3 text-emerald-700">
                        {formatINR(o.netPaid)}
                      </td>
                      <td className="px-4 py-3 text-amber-700 font-medium">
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
  );
}

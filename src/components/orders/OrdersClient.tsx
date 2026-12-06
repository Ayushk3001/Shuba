"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Plus,
  Search,
  Download,
  ShoppingBag,
  Eye,
  Copy,
  Edit2,
  Trash2,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge, getOrderStatusBadgeVariant } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { EmptyState } from "@/components/ui/empty-state";
import { CreatableSelect } from "@/components/ui/creatable-select";
import { formatDate, formatINR } from "@/lib/utils/format";
import { calculateOrderFinancials } from "@/lib/calculations/finance";

interface CustomerOption {
  id: string;
  name: string;
  phone: string;
  deliveryAddress: string | null;
}

interface ProductOption {
  id: string;
  name: string;
  sku: string;
  sellingPrice: number;
  currentUnitCost: number;
}

interface PartnerOption {
  id: string;
  name: string;
}

export interface OrderRow {
  id: string;
  orderNumber: string;
  customerId: string;
  assignedPartnerId: string | null;
  orderDate: string | Date;
  expectedDeliveryDate: string | Date | null;
  orderType: string;
  priority: "LOW" | "NORMAL" | "HIGH" | "URGENT";
  status: string;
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
  netPaid: number;
  outstandingBalance: number;
  customer: { id: string; name: string; phone: string };
  assignedPartner: { id: string; name: string } | null;
  items: Array<{
    id: string;
    productId: string;
    description: string | null;
    quantity: number;
    unitSellingPrice: number;
    unitCostSnapshot: number;
    discount: number;
    lineTotal: number;
    product: { name: string };
  }>;
}

const ORDER_STATUSES = [
  "NEW",
  "CONFIRMED",
  "PREPARING",
  "READY_FOR_DISPATCH",
  "DISPATCHED",
  "DELIVERED",
  "CANCELLED",
];

const ORDER_TYPES = [
  { value: "CUSTOMIZED_HAMPERS", label: "Customized Hampers" },
  { value: "CORPORATE_GIFTING", label: "Corporate Gifting" },
  { value: "RETURN_GIFTS", label: "Return Gifts" },
  { value: "INDIVIDUAL_GIFTING", label: "Individual Gifting" },
  { value: "OTHER", label: "Other" },
];

export function OrdersClient({
  initialOrders,
  customers,
  products,
  partners,
  openNewModal = false,
}: {
  initialOrders: OrderRow[];
  customers: CustomerOption[];
  products: ProductOption[];
  partners: PartnerOption[];
  openNewModal?: boolean;
}) {
  const router = useRouter();
  const [orders, setOrders] = useState<OrderRow[]>(initialOrders);
  const [customerList, setCustomerList] = useState<CustomerOption[]>(customers);
  const [productList, setProductList] = useState<ProductOption[]>(products);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [expectedDateFilter, setExpectedDateFilter] = useState("");

  const [modalOpen, setModalOpen] = useState(openNewModal);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Quick add customer / product inside Order modal
  const [quickCustOpen, setQuickCustOpen] = useState(false);
  const [quickCustName, setQuickCustName] = useState("");
  const [quickCustPhone, setQuickCustPhone] = useState("");
  const [savingQuickCust, setSavingQuickCust] = useState(false);

  const [quickProdIdx, setQuickProdIdx] = useState<number | null>(null);
  const [quickProdName, setQuickProdName] = useState("");
  const [quickProdSku, setQuickProdSku] = useState("");
  const [quickProdPrice, setQuickProdPrice] = useState("");
  const [quickProdCost, setQuickProdCost] = useState("");
  const [savingQuickProd, setSavingQuickProd] = useState(false);

  const todayStr = new Date().toISOString().slice(0, 10);

  const [form, setForm] = useState({
    customerId: customers[0]?.id || "",
    assignedPartnerId: "",
    orderDate: todayStr,
    expectedDeliveryDate: "",
    orderType: "CUSTOMIZED_HAMPERS" as OrderRow["orderType"],
    priority: "NORMAL" as OrderRow["priority"],
    description: "",
    deliveryAddress: customers[0]?.deliveryAddress || "",
    discount: 0,
    deliveryCharge: 0,
    otherCharges: 0,
    directPackagingCost: 0,
    directDeliveryCost: 0,
    otherDirectCost: 0,
    customizationNotes: "",
    packagingNotes: "",
    customerNotes: "",
    internalNotes: "",
    items: [
      {
        productId: products[0]?.id || "",
        description: "",
        quantity: 1,
        unitSellingPrice: products[0]?.sellingPrice ?? 0,
        discount: 0,
      },
    ],
  });

  async function reload() {
    const res = await fetch("/api/orders");
    if (res.ok) {
      const data = await res.json();
      setOrders(data.orders);
    }
  }

  function openCreate() {
    setEditingId(null);
    setForm({
      customerId: customers[0]?.id || "",
      assignedPartnerId: "",
      orderDate: todayStr,
      expectedDeliveryDate: "",
      orderType: "CUSTOMIZED_HAMPERS",
      priority: "NORMAL",
      description: "",
      deliveryAddress: customers[0]?.deliveryAddress || "",
      discount: 0,
      deliveryCharge: 0,
      otherCharges: 0,
      directPackagingCost: 0,
      directDeliveryCost: 0,
      otherDirectCost: 0,
      customizationNotes: "",
      packagingNotes: "",
      customerNotes: "",
      internalNotes: "",
      items: [
        {
          productId: products[0]?.id || "",
          description: "",
          quantity: 1,
          unitSellingPrice: products[0]?.sellingPrice ?? 0,
          discount: 0,
        },
      ],
    });
    setModalOpen(true);
  }

  function openEdit(o: OrderRow) {
    setEditingId(o.id);
    setForm({
      customerId: o.customerId,
      assignedPartnerId: o.assignedPartnerId || "",
      orderDate: new Date(o.orderDate).toISOString().slice(0, 10),
      expectedDeliveryDate: o.expectedDeliveryDate
        ? new Date(o.expectedDeliveryDate).toISOString().slice(0, 10)
        : "",
      orderType: o.orderType,
      priority: o.priority,
      description: o.description || "",
      deliveryAddress: o.deliveryAddress || "",
      discount: o.discount,
      deliveryCharge: o.deliveryCharge,
      otherCharges: o.otherCharges,
      directPackagingCost: o.directPackagingCost,
      directDeliveryCost: o.directDeliveryCost,
      otherDirectCost: o.otherDirectCost,
      customizationNotes: o.customizationNotes || "",
      packagingNotes: o.packagingNotes || "",
      customerNotes: o.customerNotes || "",
      internalNotes: o.internalNotes || "",
      items: o.items.map((i) => ({
        productId: i.productId,
        description: i.description || "",
        quantity: Number(i.quantity),
        unitSellingPrice: Number(i.unitSellingPrice),
        discount: Number(i.discount),
      })),
    });
    setModalOpen(true);
  }

  function addItemRow() {
    const first = products[0];
    setForm({
      ...form,
      items: [
        ...form.items,
        {
          productId: first?.id || "",
          description: "",
          quantity: 1,
          unitSellingPrice: first?.sellingPrice ?? 0,
          discount: 0,
        },
      ],
    });
  }

  function removeItemRow(idx: number) {
    if (form.items.length <= 1) return;
    setForm({
      ...form,
      items: form.items.filter((_, i) => i !== idx),
    });
  }

  function updateItemRow(
    idx: number,
    patch: Partial<(typeof form.items)[number]>
  ) {
    const next = [...form.items];
    next[idx] = { ...next[idx], ...patch };
    setForm({ ...form, items: next });
  }

  const productMap = new Map(productList.map((p) => [p.id, p]));
  const preview = calculateOrderFinancials({
    items: form.items.map((i) => ({
      quantity: Number(i.quantity) || 0,
      unitSellingPrice: Number(i.unitSellingPrice) || 0,
      unitCostSnapshot: productMap.get(i.productId)?.currentUnitCost ?? 0,
      discount: Number(i.discount) || 0,
    })),
    orderDiscount: Number(form.discount) || 0,
    deliveryCharge: Number(form.deliveryCharge) || 0,
    otherCharges: Number(form.otherCharges) || 0,
    directPackagingCost: Number(form.directPackagingCost) || 0,
    directDeliveryCost: Number(form.directDeliveryCost) || 0,
    otherDirectCost: Number(form.otherDirectCost) || 0,
  });

  async function handleQuickAddCustomer() {
    if (!quickCustName.trim() || !quickCustPhone.trim()) return;
    setSavingQuickCust(true);
    try {
      const res = await fetch("/api/customers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: quickCustName.trim(),
          phone: quickCustPhone.trim(),
          customerType: "INDIVIDUAL",
          ignoreDuplicateWarning: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to add customer");
        return;
      }
      const created: CustomerOption = {
        id: data.customer.id,
        name: data.customer.name,
        phone: data.customer.phone,
        deliveryAddress: data.customer.deliveryAddress ?? null,
      };
      setCustomerList((prev) =>
        [...prev, created].sort((a, b) => a.name.localeCompare(b.name))
      );
      setForm((prev) => ({
        ...prev,
        customerId: created.id,
        deliveryAddress: created.deliveryAddress || prev.deliveryAddress,
      }));
      setQuickCustName("");
      setQuickCustPhone("");
      setQuickCustOpen(false);
      toast.success(`Customer "${created.name}" added`);
      router.refresh();
    } finally {
      setSavingQuickCust(false);
    }
  }

  async function handleQuickAddProduct(idx: number) {
    if (!quickProdName.trim() || !quickProdSku.trim()) return;
    setSavingQuickProd(true);
    try {
      const sellingPrice = Number(quickProdPrice) || 0;
      const currentUnitCost = Number(quickProdCost) || 0;
      const res = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: quickProdName.trim(),
          sku: quickProdSku.trim(),
          sellingPrice,
          currentUnitCost,
          isActive: true,
          createInventoryItem: false,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to add product");
        return;
      }
      const created: ProductOption = {
        id: data.product.id,
        name: data.product.name,
        sku: data.product.sku,
        sellingPrice: Number(data.product.sellingPrice),
        currentUnitCost: Number(data.product.currentUnitCost),
      };
      setProductList((prev) =>
        [...prev, created].sort((a, b) => a.name.localeCompare(b.name))
      );
      updateItemRow(idx, {
        productId: created.id,
        unitSellingPrice: created.sellingPrice,
      });
      setQuickProdIdx(null);
      setQuickProdName("");
      setQuickProdSku("");
      setQuickProdPrice("");
      setQuickProdCost("");
      toast.success(`Product "${created.name}" added`);
      router.refresh();
    } finally {
      setSavingQuickProd(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editingId ? `/api/orders/${editingId}` : "/api/orders";
      const method = editingId ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to save order");
        return;
      }
      toast.success(editingId ? "Order updated" : "Order created");
      setModalOpen(false);
      await reload();
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleDuplicate(o: OrderRow) {
    const res = await fetch(`/api/orders/${o.id}`, { method: "POST" });
    if (res.ok) {
      toast.success(`Duplicated ${o.orderNumber}`);
      await reload();
      router.refresh();
    } else {
      toast.error("Failed to duplicate order");
    }
  }

  const filtered = orders.filter((o) => {
    const q = search.toLowerCase();
    const matchSearch =
      !q ||
      o.orderNumber.toLowerCase().includes(q) ||
      o.customer.name.toLowerCase().includes(q);
    const matchStatus = !statusFilter || o.status === statusFilter;
    const matchType = !typeFilter || o.orderType === typeFilter;
    const matchDate =
      !expectedDateFilter ||
      (o.expectedDeliveryDate &&
        new Date(o.expectedDeliveryDate).toISOString().slice(0, 10) ===
          expectedDateFilter);
    return matchSearch && matchStatus && matchType && matchDate;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#252525] tracking-tight">
            Orders
          </h1>
          <p className="text-sm text-[#777777] mt-0.5">
            Create, track, and manage gifting orders, delivery progress, and order-level contribution.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/api/orders?format=csv"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#E7E7E7] text-sm font-medium text-[#252525] hover:bg-[#F3F2EF]"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </a>
          <Button
            onClick={openCreate}
            disabled={customers.length === 0 || products.length === 0}
          >
            <Plus className="w-4 h-4 text-[#C6A15B]" />
            Create Order
          </Button>
        </div>
      </div>

      {(customers.length === 0 || products.length === 0) && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
          Add at least one{" "}
          <Link href="/customers?new=1" className="underline font-medium">
            Customer
          </Link>{" "}
          and one{" "}
          <Link href="/products?new=1" className="underline font-medium">
            Product
          </Link>{" "}
          before creating an order.
        </div>
      )}

      {/* Filters */}
      <Card className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#777777] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search order # or customer..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg bg-white"
          >
            <option value="">All Statuses</option>
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s.replace(/_/g, " ")}
              </option>
            ))}
          </select>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg bg-white"
          >
            <option value="">All Order Types</option>
            {ORDER_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={expectedDateFilter}
            onChange={(e) => setExpectedDateFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
            title="Filter by expected delivery date"
          />
        </div>
      </Card>

      {/* Orders List */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={ShoppingBag}
          title="No orders found"
          description="Create your first order or adjust your search filters."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#FAFAF9] border-b border-[#E7E7E7] text-xs text-[#777777] uppercase">
                <tr>
                  <th className="px-4 py-3 font-medium">Order #</th>
                  <th className="px-4 py-3 font-medium">Customer</th>
                  <th className="px-4 py-3 font-medium">Dates</th>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Amount</th>
                  <th className="px-4 py-3 font-medium">Balance</th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E7E7]">
                {filtered.map((o) => (
                  <tr key={o.id} className="hover:bg-[#FAFAF9]">
                    <td className="px-4 py-3">
                      <Link
                        href={`/orders/${o.id}`}
                        className="font-semibold text-[#35182F] hover:underline"
                      >
                        {o.orderNumber}
                      </Link>
                      <p className="text-[11px] text-[#777777]">
                        {o.items.length} item(s) • {o.priority}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/customers/${o.customerId}`}
                        className="font-medium text-[#252525] hover:underline"
                      >
                        {o.customer.name}
                      </Link>
                      <p className="text-xs text-[#777777]">{o.customer.phone}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#777777]">
                      <p>Ordered: {formatDate(o.orderDate)}</p>
                      <p>Due: {formatDate(o.expectedDeliveryDate)}</p>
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
                      {formatINR(o.finalAmount)}
                    </td>
                    <td className="px-4 py-3">
                      {o.status === "CANCELLED" ? (
                        <span className="text-xs text-[#777777]">Cancelled</span>
                      ) : o.outstandingBalance > 0 ? (
                        <span className="text-amber-700 font-medium">
                          {formatINR(o.outstandingBalance)} due
                        </span>
                      ) : (
                        <Badge variant="success">Paid</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Link
                          href={`/orders/${o.id}`}
                          className="p-1.5 rounded-md hover:bg-[#F3F2EF] text-[#252525]"
                          title="View Order"
                        >
                          <Eye className="w-4 h-4" />
                        </Link>
                        {o.status !== "CANCELLED" && (
                          <button
                            type="button"
                            onClick={() => openEdit(o)}
                            className="p-1.5 rounded-md hover:bg-[#F3F2EF] text-[#252525] cursor-pointer"
                            title="Edit Order"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDuplicate(o)}
                          className="p-1.5 rounded-md hover:bg-[#F3F2EF] text-[#777777] cursor-pointer"
                          title="Duplicate Order"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Create / Edit Order Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Edit Order" : "Create New Order"}
        maxWidthClass="max-w-4xl"
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Basic info */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Customer *</label>
              {quickCustOpen ? (
                <div className="space-y-1.5 p-2 border border-[#E7E7E7] rounded-lg bg-[#FAFAF9]">
                  <input
                    autoFocus
                    value={quickCustName}
                    onChange={(e) => setQuickCustName(e.target.value)}
                    placeholder="Customer name *"
                    className="w-full px-2.5 py-1 text-xs border border-[#E7E7E7] rounded bg-white"
                  />
                  <input
                    value={quickCustPhone}
                    onChange={(e) => setQuickCustPhone(e.target.value)}
                    placeholder="Phone number *"
                    className="w-full px-2.5 py-1 text-xs border border-[#E7E7E7] rounded bg-white"
                  />
                  <div className="flex gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      disabled={
                        savingQuickCust ||
                        !quickCustName.trim() ||
                        !quickCustPhone.trim()
                      }
                      onClick={handleQuickAddCustomer}
                    >
                      Add
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setQuickCustOpen(false)}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <select
                  required
                  value={form.customerId}
                  onChange={(e) => {
                    if (e.target.value === "__ADD_NEW__") {
                      setQuickCustOpen(true);
                      return;
                    }
                    const cust = customerList.find((c) => c.id === e.target.value);
                    setForm({
                      ...form,
                      customerId: e.target.value,
                      deliveryAddress: cust?.deliveryAddress || form.deliveryAddress,
                    });
                  }}
                  className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg bg-white"
                >
                  {customerList.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.phone})
                    </option>
                  ))}
                  <option value="__ADD_NEW__">+ Add New Customer...</option>
                </select>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Order Type *</label>
              <CreatableSelect
                fieldKey="orderType"
                required
                value={form.orderType}
                onChange={(val) => setForm({ ...form, orderType: val })}
                defaultOptions={ORDER_TYPES}
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Priority</label>
              <select
                value={form.priority}
                onChange={(e) =>
                  setForm({
                    ...form,
                    priority: e.target.value as OrderRow["priority"],
                  })
                }
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg bg-white"
              >
                <option value="LOW">Low</option>
                <option value="NORMAL">Normal</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Order Date *</label>
              <input
                type="date"
                required
                value={form.orderDate}
                onChange={(e) => setForm({ ...form, orderDate: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                Expected Delivery Date
              </label>
              <input
                type="date"
                value={form.expectedDeliveryDate}
                onChange={(e) =>
                  setForm({ ...form, expectedDeliveryDate: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                Assigned Partner
              </label>
              <select
                value={form.assignedPartnerId}
                onChange={(e) =>
                  setForm({ ...form, assignedPartnerId: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg bg-white"
              >
                <option value="">Unassigned</option>
                {partners.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Line Items */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase text-[#777777]">
                Order Line Items
              </label>
              <Button type="button" size="sm" variant="outline" onClick={addItemRow}>
                <Plus className="w-3.5 h-3.5" />
                Add Product
              </Button>
            </div>

            <div className="space-y-2">
              {form.items.map((item, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-12 gap-2 items-center p-2.5 rounded-lg bg-[#FAFAF9] border border-[#E7E7E7]"
                >
                  <div className="col-span-12 sm:col-span-5">
                    {quickProdIdx === idx ? (
                      <div className="space-y-1.5 p-2 border border-[#E7E7E7] rounded bg-white">
                        <div className="grid grid-cols-2 gap-1.5">
                          <input
                            autoFocus
                            value={quickProdName}
                            onChange={(e) => setQuickProdName(e.target.value)}
                            placeholder="Product name *"
                            className="px-2 py-1 text-xs border border-[#E7E7E7] rounded"
                          />
                          <input
                            value={quickProdSku}
                            onChange={(e) => setQuickProdSku(e.target.value)}
                            placeholder="SKU *"
                            className="px-2 py-1 text-xs border border-[#E7E7E7] rounded"
                          />
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={quickProdPrice}
                            onChange={(e) => setQuickProdPrice(e.target.value)}
                            placeholder="Selling ₹"
                            className="px-2 py-1 text-xs border border-[#E7E7E7] rounded"
                          />
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={quickProdCost}
                            onChange={(e) => setQuickProdCost(e.target.value)}
                            placeholder="Cost ₹"
                            className="px-2 py-1 text-xs border border-[#E7E7E7] rounded"
                          />
                        </div>
                        <div className="flex gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            disabled={
                              savingQuickProd ||
                              !quickProdName.trim() ||
                              !quickProdSku.trim()
                            }
                            onClick={() => handleQuickAddProduct(idx)}
                          >
                            Add
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setQuickProdIdx(null)}
                          >
                            Cancel
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <select
                        value={item.productId}
                        onChange={(e) => {
                          if (e.target.value === "__ADD_NEW__") {
                            setQuickProdIdx(idx);
                            return;
                          }
                          const prod = productMap.get(e.target.value);
                          updateItemRow(idx, {
                            productId: e.target.value,
                            unitSellingPrice: prod?.sellingPrice ?? 0,
                          });
                        }}
                        className="w-full px-2.5 py-1.5 text-sm border border-[#E7E7E7] rounded-lg bg-white"
                      >
                        {productList.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({formatINR(p.sellingPrice)})
                          </option>
                        ))}
                        <option value="__ADD_NEW__">+ Add New Product...</option>
                      </select>
                    )}
                  </div>
                  <div className="col-span-4 sm:col-span-2">
                    <input
                      type="number"
                      min="1"
                      step="1"
                      placeholder="Qty"
                      value={item.quantity}
                      onChange={(e) =>
                        updateItemRow(idx, { quantity: Number(e.target.value) })
                      }
                      className="w-full px-2.5 py-1.5 text-sm border border-[#E7E7E7] rounded-lg bg-white"
                    />
                  </div>
                  <div className="col-span-4 sm:col-span-2">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="Price"
                      value={item.unitSellingPrice}
                      onChange={(e) =>
                        updateItemRow(idx, {
                          unitSellingPrice: Number(e.target.value),
                        })
                      }
                      className="w-full px-2.5 py-1.5 text-sm border border-[#E7E7E7] rounded-lg bg-white"
                    />
                  </div>
                  <div className="col-span-3 sm:col-span-2">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="Disc ₹"
                      value={item.discount}
                      onChange={(e) =>
                        updateItemRow(idx, { discount: Number(e.target.value) })
                      }
                      className="w-full px-2.5 py-1.5 text-sm border border-[#E7E7E7] rounded-lg bg-white"
                    />
                  </div>
                  <div className="col-span-1 text-right">
                    <button
                      type="button"
                      onClick={() => removeItemRow(idx)}
                      disabled={form.items.length <= 1}
                      className="p-1.5 text-red-600 hover:bg-red-50 rounded disabled:opacity-30 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Charges & Direct Costs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-3 rounded-lg border border-[#E7E7E7] space-y-3">
              <p className="text-xs font-semibold text-[#252525]">
                Customer Pricing &amp; Charges
              </p>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] text-[#777777] mb-1">
                    Order Discount
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.discount}
                    onChange={(e) =>
                      setForm({ ...form, discount: Number(e.target.value) })
                    }
                    className="w-full px-2.5 py-1.5 text-sm border border-[#E7E7E7] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#777777] mb-1">
                    Delivery Charge
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.deliveryCharge}
                    onChange={(e) =>
                      setForm({ ...form, deliveryCharge: Number(e.target.value) })
                    }
                    className="w-full px-2.5 py-1.5 text-sm border border-[#E7E7E7] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#777777] mb-1">
                    Other Charges
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.otherCharges}
                    onChange={(e) =>
                      setForm({ ...form, otherCharges: Number(e.target.value) })
                    }
                    className="w-full px-2.5 py-1.5 text-sm border border-[#E7E7E7] rounded-lg"
                  />
                </div>
              </div>
            </div>

            <div className="p-3 rounded-lg border border-[#E7E7E7] space-y-3">
              <p className="text-xs font-semibold text-[#252525]">
                Direct Order Costs (for Contribution)
              </p>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] text-[#777777] mb-1">
                    Packaging Cost
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.directPackagingCost}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        directPackagingCost: Number(e.target.value),
                      })
                    }
                    className="w-full px-2.5 py-1.5 text-sm border border-[#E7E7E7] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#777777] mb-1">
                    Delivery Cost
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.directDeliveryCost}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        directDeliveryCost: Number(e.target.value),
                      })
                    }
                    className="w-full px-2.5 py-1.5 text-sm border border-[#E7E7E7] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#777777] mb-1">
                    Other Direct
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.otherDirectCost}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        otherDirectCost: Number(e.target.value),
                      })
                    }
                    className="w-full px-2.5 py-1.5 text-sm border border-[#E7E7E7] rounded-lg"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Live Summary Bar */}
          <div className="p-3.5 rounded-xl bg-[#35182F]/5 border border-[#35182F]/15 grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
            <div>
              <p className="text-[11px] text-[#777777]">Subtotal</p>
              <p className="font-semibold">{formatINR(preview.subtotal)}</p>
            </div>
            <div>
              <p className="text-[11px] text-[#777777]">Final Order Amount</p>
              <p className="font-semibold text-[#35182F]">
                {formatINR(preview.finalAmount)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#777777]">Total Direct Cost</p>
              <p className="font-semibold">{formatINR(preview.totalDirectCost)}</p>
            </div>
            <div>
              <p className="text-[11px] text-[#777777]">
                Est. Order Contribution
              </p>
              <p className="font-semibold text-emerald-700">
                {formatINR(preview.orderContribution)} ({preview.orderMarginPercent}%)
              </p>
            </div>
          </div>

          {/* Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">
                Delivery Address
              </label>
              <input
                value={form.deliveryAddress}
                onChange={(e) =>
                  setForm({ ...form, deliveryAddress: e.target.value })
                }
                className="w-full px-3 py-1.5 text-sm border border-[#E7E7E7] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                Customization / Packaging Notes
              </label>
              <input
                value={form.customizationNotes}
                onChange={(e) =>
                  setForm({ ...form, customizationNotes: e.target.value })
                }
                className="w-full px-3 py-1.5 text-sm border border-[#E7E7E7] rounded-lg"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : editingId ? "Update Order" : "Create Order"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

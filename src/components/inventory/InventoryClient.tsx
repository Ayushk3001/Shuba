"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Plus,
  ArrowUpDown,
  Package,
  Truck,
  Search,
  AlertTriangle,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { EmptyState } from "@/components/ui/empty-state";
import { formatDateTime, formatINR } from "@/lib/utils/format";

interface SupplierRow {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  notes: string | null;
}

interface InventoryRow {
  id: string;
  name: string;
  sku: string;
  itemType: "FINISHED_PRODUCT" | "RAW_MATERIAL" | "PACKAGING_SUPPLY";
  availableQty: number;
  reservedQty: number;
  unitOfMeasure: string;
  minStockLevel: number;
  purchaseCost: number;
  supplier: SupplierRow | null;
  updatedAt: string | Date;
}

interface MovementRow {
  id: string;
  movementType: string;
  quantity: number;
  previousQty: number;
  newQty: number;
  unitCost: number | null;
  reason: string | null;
  movementDate: string | Date;
  inventoryItem: { name: string; sku: string; unitOfMeasure: string };
  recordedBy: { name: string };
}

export function InventoryClient({
  initialItems,
  initialMovements,
  initialSuppliers,
}: {
  initialItems: InventoryRow[];
  initialMovements: MovementRow[];
  initialSuppliers: SupplierRow[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"stock" | "movements" | "suppliers">("stock");
  const [items, setItems] = useState<InventoryRow[]>(initialItems);
  const [movements, setMovements] = useState<MovementRow[]>(initialMovements);
  const [suppliers, setSuppliers] = useState<SupplierRow[]>(initialSuppliers);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");

  // Modals
  const [itemModal, setItemModal] = useState(false);
  const [movementModal, setMovementModal] = useState(false);
  const [supplierModal, setSupplierModal] = useState(false);

  const [itemForm, setItemForm] = useState({
    name: "",
    sku: "",
    itemType: "RAW_MATERIAL" as "FINISHED_PRODUCT" | "RAW_MATERIAL" | "PACKAGING_SUPPLY",
    unitOfMeasure: "pcs",
    minStockLevel: "5",
    purchaseCost: "0",
    supplierId: "",
    initialQty: "0",
  });

  const [moveForm, setMoveForm] = useState({
    inventoryItemId: "",
    movementType: "STOCK_IN" as
      | "STOCK_IN"
      | "STOCK_OUT"
      | "ADJUSTMENT"
      | "PURCHASE_ENTRY"
      | "DAMAGED"
      | "RETURN",
    direction: "INCREASE" as "INCREASE" | "DECREASE",
    quantity: "",
    unitCost: "",
    reason: "",
  });

  const [supplierForm, setSupplierForm] = useState({
    name: "",
    phone: "",
    email: "",
    address: "",
    notes: "",
  });

  const [saving, setSaving] = useState(false);

  async function reload() {
    const res = await fetch("/api/inventory");
    if (res.ok) {
      const data = await res.json();
      setItems(
        data.items.map((i: InventoryRow & { availableQty: unknown; reservedQty: unknown; minStockLevel: unknown; purchaseCost: unknown }) => ({
          ...i,
          availableQty: Number(i.availableQty),
          reservedQty: Number(i.reservedQty),
          minStockLevel: Number(i.minStockLevel),
          purchaseCost: Number(i.purchaseCost),
        }))
      );
      setMovements(
        data.movements.map((m: MovementRow & { quantity: unknown; previousQty: unknown; newQty: unknown; unitCost: unknown }) => ({
          ...m,
          quantity: Number(m.quantity),
          previousQty: Number(m.previousQty),
          newQty: Number(m.newQty),
          unitCost: m.unitCost !== null ? Number(m.unitCost) : null,
        }))
      );
      setSuppliers(data.suppliers);
    }
  }

  async function handleCreateItem(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(itemForm),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to add inventory item");
        return;
      }
      toast.success("Inventory item added");
      setItemModal(false);
      await reload();
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleRecordMovement(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/inventory/movements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...moveForm,
          unitCost: moveForm.unitCost ? Number(moveForm.unitCost) : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to record stock movement");
        return;
      }
      toast.success("Stock movement recorded");
      setMovementModal(false);
      await reload();
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateSupplier(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...supplierForm, kind: "SUPPLIER" }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to add supplier");
        return;
      }
      toast.success("Supplier added");
      setSupplierModal(false);
      setSupplierForm({ name: "", phone: "", email: "", address: "", notes: "" });
      await reload();
    } finally {
      setSaving(false);
    }
  }

  const filteredItems = items.filter((i) => {
    const q = search.toLowerCase();
    const matchSearch =
      !q || i.name.toLowerCase().includes(q) || i.sku.toLowerCase().includes(q);
    const matchType = !typeFilter || i.itemType === typeFilter;
    return matchSearch && matchType;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#252525] tracking-tight">
            Products &amp; Inventory
          </h1>
          <p className="text-sm text-[#777777] mt-0.5">
            Track finished products, raw materials, packaging supplies, stock movements and suppliers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/products"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#E7E7E7] text-sm font-medium text-[#252525] hover:bg-[#F3F2EF]"
          >
            <Package className="w-4 h-4 text-[#35182F]" />
            Product Catalogue
          </Link>
          <Button
            variant="outline"
            onClick={() => {
              setMoveForm({
                inventoryItemId: items[0]?.id || "",
                movementType: "STOCK_IN",
                direction: "INCREASE",
                quantity: "",
                unitCost: "",
                reason: "",
              });
              setMovementModal(true);
            }}
            disabled={items.length === 0}
          >
            <ArrowUpDown className="w-4 h-4" />
            Stock Movement
          </Button>
          <Button onClick={() => setItemModal(true)}>
            <Plus className="w-4 h-4 text-[#C6A15B]" />
            Add Inventory Item
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-[#E7E7E7] pb-2">
        {(
          [
            { key: "stock", label: `Stock Items (${items.length})` },
            { key: "movements", label: `Movement History (${movements.length})` },
            { key: "suppliers", label: `Suppliers (${suppliers.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`px-3.5 py-1.5 rounded-lg text-sm font-medium cursor-pointer transition-colors ${
              tab === t.key
                ? "bg-[#35182F] text-white"
                : "text-[#777777] hover:bg-[#F3F2EF] hover:text-[#252525]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "stock" && (
        <>
          <Card className="p-4">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#777777] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by item name or SKU..."
                  className="w-full pl-9 pr-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
                />
              </div>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg bg-white"
              >
                <option value="">All Item Types</option>
                <option value="FINISHED_PRODUCT">Finished Product</option>
                <option value="RAW_MATERIAL">Raw Material</option>
                <option value="PACKAGING_SUPPLY">Packaging Supply</option>
              </select>
            </div>
          </Card>

          {filteredItems.length === 0 ? (
            <EmptyState
              icon={Package}
              title="No inventory items"
              description="Add raw materials, packaging supplies, or finished products."
              action={
                <Button onClick={() => setItemModal(true)}>
                  <Plus className="w-4 h-4" />
                  Add Inventory Item
                </Button>
              }
            />
          ) : (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#FAFAF9] border-b border-[#E7E7E7] text-xs text-[#777777] uppercase">
                    <tr>
                      <th className="px-4 py-3 font-medium">Item</th>
                      <th className="px-4 py-3 font-medium">Type</th>
                      <th className="px-4 py-3 font-medium">Available</th>
                      <th className="px-4 py-3 font-medium">Reserved</th>
                      <th className="px-4 py-3 font-medium">Min Level</th>
                      <th className="px-4 py-3 font-medium">Purchase Cost</th>
                      <th className="px-4 py-3 font-medium">Supplier</th>
                      <th className="px-4 py-3 font-medium text-right">Quick Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7E7E7]">
                    {filteredItems.map((item) => {
                      const isLow = item.availableQty <= item.minStockLevel;
                      return (
                        <tr key={item.id} className="hover:bg-[#FAFAF9]">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-[#252525]">
                                {item.name}
                              </span>
                              {isLow && (
                                <Badge variant="danger">
                                  <AlertTriangle className="w-3 h-3 mr-1" />
                                  Low Stock
                                </Badge>
                              )}
                            </div>
                            <p className="text-xs text-[#777777]">SKU: {item.sku}</p>
                          </td>
                          <td className="px-4 py-3">
                            <Badge variant="plum">
                              {item.itemType.replace(/_/g, " ")}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 font-semibold">
                            {item.availableQty} {item.unitOfMeasure}
                          </td>
                          <td className="px-4 py-3 text-[#777777]">
                            {item.reservedQty} {item.unitOfMeasure}
                          </td>
                          <td className="px-4 py-3 text-[#777777]">
                            {item.minStockLevel} {item.unitOfMeasure}
                          </td>
                          <td className="px-4 py-3">
                            {formatINR(item.purchaseCost)}
                          </td>
                          <td className="px-4 py-3 text-xs text-[#777777]">
                            {item.supplier?.name || "—"}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setMoveForm({
                                  inventoryItemId: item.id,
                                  movementType: "STOCK_IN",
                                  direction: "INCREASE",
                                  quantity: "",
                                  unitCost: String(item.purchaseCost),
                                  reason: "",
                                });
                                setMovementModal(true);
                              }}
                            >
                              Update Stock
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </>
      )}

      {tab === "movements" && (
        <Card className="overflow-hidden">
          {movements.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#777777]">
              No stock movements recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#FAFAF9] border-b border-[#E7E7E7] text-xs text-[#777777] uppercase">
                  <tr>
                    <th className="px-4 py-3 font-medium">Date</th>
                    <th className="px-4 py-3 font-medium">Item</th>
                    <th className="px-4 py-3 font-medium">Type</th>
                    <th className="px-4 py-3 font-medium">Qty</th>
                    <th className="px-4 py-3 font-medium">Before → After</th>
                    <th className="px-4 py-3 font-medium">Reason</th>
                    <th className="px-4 py-3 font-medium">User</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E7E7]">
                  {movements.map((m) => (
                    <tr key={m.id} className="hover:bg-[#FAFAF9]">
                      <td className="px-4 py-3 text-xs text-[#777777]">
                        {formatDateTime(m.movementDate)}
                      </td>
                      <td className="px-4 py-3 font-medium">
                        {m.inventoryItem.name}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="default">
                          {m.movementType.replace(/_/g, " ")}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 font-medium">
                        {m.quantity} {m.inventoryItem.unitOfMeasure}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#777777]">
                        {m.previousQty} → {m.newQty}
                      </td>
                      <td className="px-4 py-3 text-xs">{m.reason || "—"}</td>
                      <td className="px-4 py-3 text-xs text-[#777777]">
                        {m.recordedBy.name}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {tab === "suppliers" && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button onClick={() => setSupplierModal(true)}>
              <Truck className="w-4 h-4 text-[#C6A15B]" />
              Add Supplier
            </Button>
          </div>
          {suppliers.length === 0 ? (
            <EmptyState
              icon={Truck}
              title="No suppliers added"
              description="Keep track of vendors for hampers, boxes, chocolates, and raw materials."
              action={
                <Button onClick={() => setSupplierModal(true)}>
                  Add Supplier
                </Button>
              }
            />
          ) : (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#FAFAF9] border-b border-[#E7E7E7] text-xs text-[#777777] uppercase">
                    <tr>
                      <th className="px-4 py-3 font-medium">Supplier</th>
                      <th className="px-4 py-3 font-medium">Phone</th>
                      <th className="px-4 py-3 font-medium">Email</th>
                      <th className="px-4 py-3 font-medium">Address</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7E7E7]">
                    {suppliers.map((s) => (
                      <tr key={s.id}>
                        <td className="px-4 py-3 font-medium">{s.name}</td>
                        <td className="px-4 py-3">{s.phone || "—"}</td>
                        <td className="px-4 py-3 text-xs text-[#777777]">
                          {s.email || "—"}
                        </td>
                        <td className="px-4 py-3 text-xs text-[#777777]">
                          {s.address || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* Add Inventory Item Modal */}
      <Modal
        open={itemModal}
        onClose={() => setItemModal(false)}
        title="Add Inventory Item"
      >
        <form onSubmit={handleCreateItem} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Item Name *</label>
              <input
                required
                value={itemForm.name}
                onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">SKU *</label>
              <input
                required
                value={itemForm.sku}
                onChange={(e) => setItemForm({ ...itemForm, sku: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Item Type *</label>
              <select
                value={itemForm.itemType}
                onChange={(e) =>
                  setItemForm({
                    ...itemForm,
                    itemType: e.target.value as typeof itemForm.itemType,
                  })
                }
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg bg-white"
              >
                <option value="FINISHED_PRODUCT">Finished Product</option>
                <option value="RAW_MATERIAL">Raw Material</option>
                <option value="PACKAGING_SUPPLY">Packaging Supply</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Unit of Measure *</label>
              <input
                required
                value={itemForm.unitOfMeasure}
                onChange={(e) =>
                  setItemForm({ ...itemForm, unitOfMeasure: e.target.value })
                }
                placeholder="pcs, kg, boxes, rolls..."
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Opening Qty</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={itemForm.initialQty}
                onChange={(e) =>
                  setItemForm({ ...itemForm, initialQty: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Min Stock Level *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={itemForm.minStockLevel}
                onChange={(e) =>
                  setItemForm({ ...itemForm, minStockLevel: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Purchase Cost (₹)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={itemForm.purchaseCost}
                onChange={(e) =>
                  setFormCost(e.target.value)
                }
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Supplier</label>
              <select
                value={itemForm.supplierId}
                onChange={(e) =>
                  setItemForm({ ...itemForm, supplierId: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg bg-white"
              >
                <option value="">None</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setItemModal(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Create Item"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Stock Movement Modal */}
      <Modal
        open={movementModal}
        onClose={() => setMovementModal(false)}
        title="Record Stock Movement"
      >
        <form onSubmit={handleRecordMovement} className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1">Inventory Item *</label>
            <select
              required
              value={moveForm.inventoryItemId}
              onChange={(e) =>
                setMoveForm({ ...moveForm, inventoryItemId: e.target.value })
              }
              className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg bg-white"
            >
              {items.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} (Available: {i.availableQty} {i.unitOfMeasure})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Movement Type *</label>
              <select
                value={moveForm.movementType}
                onChange={(e) =>
                  setMoveForm({
                    ...moveForm,
                    movementType: e.target.value as typeof moveForm.movementType,
                  })
                }
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg bg-white"
              >
                <option value="STOCK_IN">Stock In</option>
                <option value="PURCHASE_ENTRY">Purchase Entry</option>
                <option value="STOCK_OUT">Stock Out</option>
                <option value="ADJUSTMENT">Stock Adjustment</option>
                <option value="DAMAGED">Damaged Stock</option>
                <option value="RETURN">Return Entry</option>
              </select>
            </div>

            {moveForm.movementType === "ADJUSTMENT" && (
              <div>
                <label className="block text-xs font-medium mb-1">Direction</label>
                <select
                  value={moveForm.direction}
                  onChange={(e) =>
                    setMoveForm({
                      ...moveForm,
                      direction: e.target.value as "INCREASE" | "DECREASE",
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg bg-white"
                >
                  <option value="INCREASE">Increase (+)</option>
                  <option value="DECREASE">Decrease (-)</option>
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium mb-1">Quantity *</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={moveForm.quantity}
                onChange={(e) =>
                  setMoveForm({ ...moveForm, quantity: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
              />
            </div>

            {moveForm.movementType === "PURCHASE_ENTRY" && (
              <div>
                <label className="block text-xs font-medium mb-1">
                  Unit Purchase Cost (₹)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={moveForm.unitCost}
                  onChange={(e) =>
                    setMoveForm({ ...moveForm, unitCost: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
                />
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Reason / Notes *</label>
            <input
              required
              value={moveForm.reason}
              onChange={(e) => setMoveForm({ ...moveForm, reason: e.target.value })}
              placeholder="e.g., Restocked from supplier, damaged in transit..."
              className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setMovementModal(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Recording..." : "Record Movement"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Supplier Modal */}
      <Modal
        open={supplierModal}
        onClose={() => setSupplierModal(false)}
        title="Add Supplier"
      >
        <form onSubmit={handleCreateSupplier} className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1">Supplier Name *</label>
            <input
              required
              value={supplierForm.name}
              onChange={(e) =>
                setSupplierForm({ ...supplierForm, name: e.target.value })
              }
              className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Phone</label>
              <input
                value={supplierForm.phone}
                onChange={(e) =>
                  setSupplierForm({ ...supplierForm, phone: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Email</label>
              <input
                type="email"
                value={supplierForm.email}
                onChange={(e) =>
                  setSupplierForm({ ...supplierForm, email: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Address</label>
            <textarea
              rows={2}
              value={supplierForm.address}
              onChange={(e) =>
                setSupplierForm({ ...supplierForm, address: e.target.value })
              }
              className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setSupplierModal(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Add Supplier"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );

  function setFormCost(val: string) {
    setItemForm({ ...itemForm, purchaseCost: val });
  }
}

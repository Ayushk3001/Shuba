"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Search, Edit2, Package, Boxes } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { EmptyState } from "@/components/ui/empty-state";
import { formatINR } from "@/lib/utils/format";

interface CategoryRow {
  id: string;
  name: string;
}

interface ProductRow {
  id: string;
  name: string;
  sku: string;
  categoryId: string | null;
  category: CategoryRow | null;
  description: string | null;
  sellingPrice: number;
  currentUnitCost: number;
  imageUrl: string | null;
  isActive: boolean;
  inventoryItem: { availableQty: number; unitOfMeasure: string } | null;
}

const emptyForm = {
  name: "",
  sku: "",
  categoryId: "",
  description: "",
  sellingPrice: "",
  currentUnitCost: "",
  imageUrl: "",
  isActive: true,
  createInventoryItem: true,
  initialStock: "0",
  minStockLevel: "5",
  unitOfMeasure: "pcs",
};

export function ProductsClient({
  initialProducts,
  categories,
  openNewModal = false,
}: {
  initialProducts: ProductRow[];
  categories: CategoryRow[];
  openNewModal?: boolean;
}) {
  const router = useRouter();
  const [products, setProducts] = useState<ProductRow[]>(initialProducts);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [modalOpen, setModalOpen] = useState(openNewModal);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  async function reload() {
    const res = await fetch("/api/products");
    if (res.ok) {
      const data = await res.json();
      setProducts(
        data.products.map((p: ProductRow & { sellingPrice: unknown; currentUnitCost: unknown }) => ({
          ...p,
          sellingPrice: Number(p.sellingPrice),
          currentUnitCost: Number(p.currentUnitCost),
          inventoryItem: p.inventoryItem
            ? {
                availableQty: Number(p.inventoryItem.availableQty),
                unitOfMeasure: p.inventoryItem.unitOfMeasure,
              }
            : null,
        }))
      );
    }
  }

  function openCreate() {
    setEditingId(null);
    setForm(emptyForm);
    setModalOpen(true);
  }

  function openEdit(p: ProductRow) {
    setEditingId(p.id);
    setForm({
      name: p.name,
      sku: p.sku,
      categoryId: p.categoryId || "",
      description: p.description || "",
      sellingPrice: String(p.sellingPrice),
      currentUnitCost: String(p.currentUnitCost),
      imageUrl: p.imageUrl || "",
      isActive: p.isActive,
      createInventoryItem: false,
      initialStock: "0",
      minStockLevel: "5",
      unitOfMeasure: "pcs",
    });
    setModalOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editingId ? `/api/products/${editingId}` : "/api/products";
      const method = editingId ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to save product");
        return;
      }
      toast.success(editingId ? "Product updated" : "Product created");
      setModalOpen(false);
      await reload();
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  const filtered = products.filter((p) => {
    const q = search.toLowerCase();
    const matchesSearch =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q);
    const matchesCat = !categoryFilter || p.categoryId === categoryFilter;
    return matchesSearch && matchesCat;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#252525] tracking-tight">
            Product Catalogue
          </h1>
          <p className="text-sm text-[#777777] mt-0.5">
            Manage gift hampers, return gifts, selling prices, and unit cost snapshots.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/inventory"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#E7E7E7] text-sm font-medium text-[#252525] hover:bg-[#F3F2EF]"
          >
            <Boxes className="w-4 h-4 text-[#35182F]" />
            Inventory Stock
          </Link>
          <Button onClick={openCreate}>
            <Plus className="w-4 h-4 text-[#C6A15B]" />
            Add Product
          </Button>
        </div>
      </div>

      <Card className="p-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#777777] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by product name or SKU..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg bg-white"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No products found"
          description="Add your first gifting product or hamper to the catalogue."
          action={
            <Button onClick={openCreate}>
              <Plus className="w-4 h-4" />
              Add Product
            </Button>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#FAFAF9] border-b border-[#E7E7E7] text-xs text-[#777777] uppercase">
                <tr>
                  <th className="px-4 py-3 font-medium">Product</th>
                  <th className="px-4 py-3 font-medium">Category</th>
                  <th className="px-4 py-3 font-medium">Selling Price</th>
                  <th className="px-4 py-3 font-medium">Unit Cost</th>
                  <th className="px-4 py-3 font-medium">Stock</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E7E7]">
                {filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-[#FAFAF9]">
                    <td className="px-4 py-3">
                      <p className="font-medium text-[#252525]">{p.name}</p>
                      <p className="text-xs text-[#777777]">SKU: {p.sku}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#777777]">
                      {p.category?.name || "—"}
                    </td>
                    <td className="px-4 py-3 font-medium">
                      {formatINR(p.sellingPrice)}
                    </td>
                    <td className="px-4 py-3 text-[#777777]">
                      {formatINR(p.currentUnitCost)}
                    </td>
                    <td className="px-4 py-3">
                      {p.inventoryItem ? (
                        <span>
                          {p.inventoryItem.availableQty} {p.inventoryItem.unitOfMeasure}
                        </span>
                      ) : (
                        <span className="text-xs text-[#777777]">Not tracked</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={p.isActive ? "success" : "default"}>
                        {p.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        className="p-1.5 rounded-md hover:bg-[#F3F2EF] text-[#252525] cursor-pointer"
                        title="Edit product"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Edit Product" : "Add Product"}
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Product Name *</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">SKU *</label>
              <input
                required
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Category</label>
              <select
                value={form.categoryId}
                onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg bg-white"
              >
                <option value="">Select category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Status</label>
              <select
                value={form.isActive ? "active" : "inactive"}
                onChange={(e) =>
                  setForm({ ...form, isActive: e.target.value === "active" })
                }
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg bg-white"
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Selling Price (₹) *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={form.sellingPrice}
                onChange={(e) => setForm({ ...form, sellingPrice: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Current Unit Cost (₹) *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={form.currentUnitCost}
                onChange={(e) =>
                  setForm({ ...form, currentUnitCost: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
            />
          </div>

          {!editingId && (
            <div className="p-3 rounded-lg bg-[#FAFAF9] border border-[#E7E7E7] space-y-3">
              <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.createInventoryItem}
                  onChange={(e) =>
                    setForm({ ...form, createInventoryItem: e.target.checked })
                  }
                />
                Track inventory stock for this finished product
              </label>
              {form.createInventoryItem && (
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] text-[#777777] mb-1">
                      Opening Stock
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.initialStock}
                      onChange={(e) =>
                        setForm({ ...form, initialStock: e.target.value })
                      }
                      className="w-full px-2.5 py-1.5 text-sm border border-[#E7E7E7] rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#777777] mb-1">
                      Min Level
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.minStockLevel}
                      onChange={(e) =>
                        setForm({ ...form, minStockLevel: e.target.value })
                      }
                      className="w-full px-2.5 py-1.5 text-sm border border-[#E7E7E7] rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#777777] mb-1">
                      Unit
                    </label>
                    <input
                      value={form.unitOfMeasure}
                      onChange={(e) =>
                        setForm({ ...form, unitOfMeasure: e.target.value })
                      }
                      className="w-full px-2.5 py-1.5 text-sm border border-[#E7E7E7] rounded-lg bg-white"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : editingId ? "Save Changes" : "Create Product"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

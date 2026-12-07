"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  Package,
  Boxes,
  Tags,
  Check,
  X,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { EmptyState } from "@/components/ui/empty-state";
import { CreatableSelect } from "@/components/ui/creatable-select";
import { formatINR } from "@/lib/utils/format";

interface CategoryRow {
  id: string;
  name: string;
  description?: string | null;
  _count?: { products: number };
}

interface ProductRow {
  id: string;
  name: string;
  sku: string;
  categoryId: string | null;
  category: { id: string; name: string } | null;
  description: string | null;
  sellingPrice: number;
  currentUnitCost: number;
  imageUrl: string | null;
  isActive: boolean;
  inventoryItem: {
    availableQty: number;
    minStockLevel: number;
    unitOfMeasure: string;
  } | null;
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
  initialCategories,
  openNewModal = false,
}: {
  initialProducts: ProductRow[];
  initialCategories: CategoryRow[];
  openNewModal?: boolean;
}) {
  const router = useRouter();
  const [products, setProducts] = useState<ProductRow[]>(initialProducts);
  const [categories, setCategories] = useState<CategoryRow[]>(initialCategories);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");

  // Product modal
  const [modalOpen, setModalOpen] = useState(openNewModal);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  // Quick inline category add inside product modal
  const [quickCatOpen, setQuickCatOpen] = useState(false);
  const [quickCatName, setQuickCatName] = useState("");
  const [savingQuickCat, setSavingQuickCat] = useState(false);

  // Manage Categories modal
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editingCatName, setEditingCatName] = useState("");
  const [savingCat, setSavingCat] = useState(false);

  async function reload() {
    const [pRes, cRes] = await Promise.all([
      fetch("/api/products"),
      fetch("/api/product-categories"),
    ]);
    if (pRes.ok) {
      const data = await pRes.json();
      setProducts(
        data.products.map(
          (
            p: ProductRow & {
              sellingPrice: unknown;
              currentUnitCost: unknown;
            }
          ) => ({
            ...p,
            sellingPrice: Number(p.sellingPrice),
            currentUnitCost: Number(p.currentUnitCost),
            inventoryItem: p.inventoryItem
              ? {
                  availableQty: Number(p.inventoryItem.availableQty),
                  minStockLevel: Number(p.inventoryItem.minStockLevel),
                  unitOfMeasure: p.inventoryItem.unitOfMeasure,
                }
              : null,
          })
        )
      );
    }
    if (cRes.ok) {
      const cData = await cRes.json();
      setCategories(cData.categories);
    }
  }

  function openCreate() {
    setEditingId(null);
    setForm(emptyForm);
    setQuickCatOpen(false);
    setQuickCatName("");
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
      createInventoryItem: Boolean(p.inventoryItem),
      initialStock: p.inventoryItem ? String(p.inventoryItem.availableQty) : "0",
      minStockLevel: p.inventoryItem
        ? String(p.inventoryItem.minStockLevel)
        : "5",
      unitOfMeasure: p.inventoryItem ? p.inventoryItem.unitOfMeasure : "pcs",
    });
    setQuickCatOpen(false);
    setQuickCatName("");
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

  async function handleDeleteProduct(p: ProductRow) {
    if (
      !confirm(
        `Are you sure you want to permanently delete "${p.name}" (${p.sku})?`
      )
    ) {
      return;
    }

    const res = await fetch(`/api/products/${p.id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Failed to delete product");
      return;
    }
    toast.success(`Deleted "${p.name}"`);
    await reload();
    router.refresh();
  }

  async function handleQuickAddCategory() {
    const trimmed = quickCatName.trim();
    if (!trimmed) return;
    setSavingQuickCat(true);
    try {
      const res = await fetch("/api/product-categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to add category");
        return;
      }
      await reload();
      setForm((prev) => ({ ...prev, categoryId: data.category.id }));
      setQuickCatName("");
      setQuickCatOpen(false);
      toast.success(`Category "${data.category.name}" added`);
      router.refresh();
    } finally {
      setSavingQuickCat(false);
    }
  }

  async function handleAddCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!newCatName.trim()) return;
    setSavingCat(true);
    try {
      const res = await fetch("/api/product-categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newCatName.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to add category");
        return;
      }
      setNewCatName("");
      await reload();
      toast.success(`Category "${data.category.name}" added`);
      router.refresh();
    } finally {
      setSavingCat(false);
    }
  }

  async function handleSaveCategoryEdit(id: string) {
    if (!editingCatName.trim()) return;
    setSavingCat(true);
    try {
      const res = await fetch(`/api/product-categories/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: editingCatName.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to update category");
        return;
      }
      setEditingCatId(null);
      setEditingCatName("");
      await reload();
      toast.success("Category updated");
      router.refresh();
    } finally {
      setSavingCat(false);
    }
  }

  async function handleDeleteCategory(c: CategoryRow) {
    if (!confirm(`Delete category "${c.name}"?`)) return;
    const res = await fetch(`/api/product-categories/${c.id}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Failed to delete category");
      return;
    }
    await reload();
    toast.success(`Deleted category "${c.name}"`);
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
            Manage gift hampers, bags, return gifts, selling prices, and unit cost snapshots.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/inventory"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#E7E7E7] text-sm font-medium text-[#252525] hover:bg-[#F3F2EF]"
          >
            <Boxes className="w-4 h-4 text-[#35182F]" />
            Inventory Stock
          </Link>
          <Button variant="outline" onClick={() => setCatModalOpen(true)}>
            <Tags className="w-4 h-4 text-[#35182F]" />
            Manage Categories
          </Button>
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
            onChange={(e) => {
              if (e.target.value === "__ADD_NEW__") {
                setCatModalOpen(true);
                return;
              }
              setCategoryFilter(e.target.value);
            }}
            className="px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg bg-white"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
            <option value="__ADD_NEW__">+ Add New Category...</option>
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
                          {p.inventoryItem.availableQty}{" "}
                          {p.inventoryItem.unitOfMeasure}
                        </span>
                      ) : (
                        <span className="text-xs text-[#777777]">
                          Not tracked
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={p.isActive ? "success" : "default"}>
                        {p.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          className="p-1.5 rounded-md hover:bg-[#F3F2EF] text-[#252525] cursor-pointer"
                          title="Edit product"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(p)}
                          className="p-1.5 rounded-md hover:bg-red-50 text-red-600 cursor-pointer"
                          title="Delete product"
                        >
                          <Trash2 className="w-4 h-4" />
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

      {/* Add / Edit Product Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Edit Product" : "Add Product"}
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">
                Product Name *
              </label>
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
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-medium">Category</label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setQuickCatOpen(!quickCatOpen)}
                    className="text-[11px] font-medium text-[#35182F] hover:underline cursor-pointer"
                  >
                    {quickCatOpen ? "Cancel" : "+ Add New"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCatModalOpen(true)}
                    className="text-[11px] text-[#777777] hover:underline cursor-pointer"
                  >
                    Edit
                  </button>
                </div>
              </div>
              {quickCatOpen ? (
                <div className="flex gap-1.5">
                  <input
                    value={quickCatName}
                    onChange={(e) => setQuickCatName(e.target.value)}
                    placeholder="New category name..."
                    className="flex-1 px-2.5 py-1.5 text-sm border border-[#E7E7E7] rounded-lg"
                  />
                  <Button
                    type="button"
                    size="sm"
                    disabled={savingQuickCat || !quickCatName.trim()}
                    onClick={handleQuickAddCategory}
                  >
                    Add
                  </Button>
                </div>
              ) : (
                <select
                  value={form.categoryId}
                  onChange={(e) => {
                    if (e.target.value === "__ADD_NEW__") {
                      setQuickCatOpen(true);
                      return;
                    }
                    setForm({ ...form, categoryId: e.target.value });
                  }}
                  className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg bg-white"
                >
                  <option value="">Select category</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                  <option value="__ADD_NEW__">+ Add New Category...</option>
                </select>
              )}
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
              <label className="block text-xs font-medium mb-1">
                Selling Price (₹) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={form.sellingPrice}
                onChange={(e) =>
                  setForm({ ...form, sellingPrice: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                Per-Piece / Unit Cost (₹) *
              </label>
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
              <p className="text-[11px] text-[#777777] mt-1">
                Enter cost per piece/unit (not for a bunch).
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">
              Image URL (Optional)
            </label>
            <input
              value={form.imageUrl}
              onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
              placeholder="https://..."
              className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
            />
          </div>

          <div className="p-3 rounded-lg bg-[#FAFAF9] border border-[#E7E7E7] space-y-3">
            <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={form.createInventoryItem}
                disabled={
                  Boolean(editingId) &&
                  Boolean(
                    products.find((p) => p.id === editingId)?.inventoryItem
                  )
                }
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
                    {editingId ? "Available Stock" : "Opening Stock"} ({form.unitOfMeasure || "pcs"})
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
                    Min Level ({form.unitOfMeasure || "pcs"})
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
                  <CreatableSelect
                    fieldKey="unitOfMeasure"
                    required
                    value={form.unitOfMeasure}
                    onChange={(val) =>
                      setForm({ ...form, unitOfMeasure: val })
                    }
                    className="w-full px-2.5 py-1.5 text-sm border border-[#E7E7E7] rounded-lg bg-white"
                    defaultOptions={[
                      { value: "pcs", label: "pcs" },
                      { value: "mtr", label: "mtr" },
                      { value: "kg", label: "kg" },
                      { value: "g", label: "g" },
                      { value: "boxes", label: "boxes" },
                      { value: "rolls", label: "rolls" },
                      { value: "packs", label: "packs" },
                      { value: "sets", label: "sets" },
                    ]}
                  />
                </div>
              </div>
            )}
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
              {saving
                ? "Saving..."
                : editingId
                ? "Save Changes"
                : "Create Product"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Manage Categories Modal */}
      <Modal
        open={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        title="Manage Product Categories"
        description="Add, rename, or remove product categories."
      >
        <div className="space-y-4">
          <form onSubmit={handleAddCategory} className="flex gap-2">
            <input
              required
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="New category name (e.g., BAGS, Hampers)..."
              className="flex-1 px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
            />
            <Button type="submit" disabled={savingCat || !newCatName.trim()}>
              <Plus className="w-4 h-4" />
              Add
            </Button>
          </form>

          <div className="divide-y divide-[#E7E7E7] border border-[#E7E7E7] rounded-lg max-h-72 overflow-y-auto">
            {categories.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between px-3 py-2.5 gap-2 text-sm"
              >
                {editingCatId === c.id ? (
                  <div className="flex items-center gap-2 flex-1">
                    <input
                      value={editingCatName}
                      onChange={(e) => setEditingCatName(e.target.value)}
                      className="flex-1 px-2.5 py-1 text-sm border border-[#E7E7E7] rounded-md"
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveCategoryEdit(c.id)}
                      disabled={savingCat}
                      className="p-1.5 rounded-md bg-emerald-50 text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                      title="Save"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingCatId(null)}
                      className="p-1.5 rounded-md hover:bg-[#F3F2EF] text-[#777777] cursor-pointer"
                      title="Cancel"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <>
                    <div>
                      <span className="font-medium text-[#252525]">
                        {c.name}
                      </span>
                      {c._count && (
                        <span className="ml-2 text-xs text-[#777777]">
                          ({c._count.products} products)
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCatId(c.id);
                          setEditingCatName(c.name);
                        }}
                        className="p-1.5 rounded-md hover:bg-[#F3F2EF] text-[#252525] cursor-pointer"
                        title="Edit category"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCategory(c)}
                        className="p-1.5 rounded-md hover:bg-red-50 text-red-600 cursor-pointer"
                        title="Delete category"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        </div>
      </Modal>
    </div>
  );
}

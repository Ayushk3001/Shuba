"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Plus,
  Search,
  Download,
  Archive,
  RotateCcw,
  Users,
  Eye,
  Edit2,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { EmptyState } from "@/components/ui/empty-state";
import { formatDate } from "@/lib/utils/format";

interface CustomerRow {
  id: string;
  customerCode: string;
  name: string;
  phone: string;
  email: string | null;
  customerType: "INDIVIDUAL" | "CORPORATE" | "EVENT_ORGANIZER" | "OTHER";
  billingAddress: string | null;
  deliveryAddress: string | null;
  city: string | null;
  state: string | null;
  pinCode: string | null;
  notes: string | null;
  isArchived: boolean;
  createdAt: string | Date;
  _count: { orders: number };
}

const emptyForm = {
  name: "",
  phone: "",
  email: "",
  customerType: "INDIVIDUAL" as "INDIVIDUAL" | "CORPORATE" | "EVENT_ORGANIZER" | "OTHER",
  billingAddress: "",
  deliveryAddress: "",
  city: "",
  state: "",
  pinCode: "",
  notes: "",
};

export function CustomersClient({
  initialCustomers,
  openNewModal = false,
}: {
  initialCustomers: CustomerRow[];
  openNewModal?: boolean;
}) {
  const router = useRouter();
  const [customers, setCustomers] = useState<CustomerRow[]>(initialCustomers);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [showArchived, setShowArchived] = useState(false);

  const [modalOpen, setModalOpen] = useState(openNewModal);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function reload(nextArchived = showArchived) {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (typeFilter) params.set("type", typeFilter);
    if (nextArchived) params.set("archived", "true");
    const res = await fetch(`/api/customers?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setCustomers(data.customers);
    }
  }

  function openCreate() {
    setEditingId(null);
    setForm(emptyForm);
    setDuplicateWarning(null);
    setModalOpen(true);
  }

  function openEdit(c: CustomerRow) {
    setEditingId(c.id);
    setForm({
      name: c.name,
      phone: c.phone,
      email: c.email || "",
      customerType: c.customerType,
      billingAddress: c.billingAddress || "",
      deliveryAddress: c.deliveryAddress || "",
      city: c.city || "",
      state: c.state || "",
      pinCode: c.pinCode || "",
      notes: c.notes || "",
    });
    setDuplicateWarning(null);
    setModalOpen(true);
  }

  async function handleSubmit(e: React.FormEvent, ignoreDuplicateWarning = false) {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editingId ? `/api/customers/${editingId}` : "/api/customers";
      const method = editingId ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, ignoreDuplicateWarning }),
      });
      const data = await res.json();

      if (res.status === 409 && data.warning === "POSSIBLE_DUPLICATE") {
        setDuplicateWarning(data.message);
        setSaving(false);
        return;
      }

      if (!res.ok) {
        toast.error(data.error || "Failed to save customer");
        setSaving(false);
        return;
      }

      toast.success(editingId ? "Customer updated" : "Customer added");
      setModalOpen(false);
      await reload();
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleArchive(c: CustomerRow) {
    const action = c.isArchived ? "restore" : "archive";
    if (!confirm(`Are you sure you want to ${action} ${c.name}?`)) return;
    const res = await fetch(`/api/customers/${c.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isArchived: !c.isArchived }),
    });
    if (res.ok) {
      toast.success(`Customer ${c.isArchived ? "restored" : "archived"}`);
      await reload();
    } else {
      toast.error("Failed to update customer");
    }
  }

  const filtered = customers.filter((c) => {
    const q = search.toLowerCase();
    const matchesSearch =
      !q ||
      c.name.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      (c.email && c.email.toLowerCase().includes(q)) ||
      c.customerCode.toLowerCase().includes(q);
    const matchesType = !typeFilter || c.customerType === typeFilter;
    return matchesSearch && matchesType;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#252525] tracking-tight">
            Customers
          </h1>
          <p className="text-sm text-[#777777] mt-0.5">
            Manage customer profiles, repeat buyers, and order history.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`/api/customers?format=csv${showArchived ? "&archived=true" : ""}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#E7E7E7] text-sm font-medium text-[#252525] hover:bg-[#F3F2EF]"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </a>
          <Button onClick={openCreate}>
            <Plus className="w-4 h-4 text-[#C6A15B]" />
            Add Customer
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#777777] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, phone, email or ID..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg bg-white"
          >
            <option value="">All Types</option>
            <option value="INDIVIDUAL">Individual</option>
            <option value="CORPORATE">Corporate</option>
            <option value="EVENT_ORGANIZER">Event Organizer</option>
            <option value="OTHER">Other</option>
          </select>
          <Button
            variant={showArchived ? "secondary" : "outline"}
            onClick={() => {
              const next = !showArchived;
              setShowArchived(next);
              reload(next);
            }}
          >
            {showArchived ? "Showing Archived" : "Show Archived"}
          </Button>
        </div>
      </Card>

      {/* Table */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No customers found"
          description="Add your first customer or adjust your search filters."
          action={
            !showArchived && (
              <Button onClick={openCreate}>
                <Plus className="w-4 h-4" />
                Add Customer
              </Button>
            )
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#FAFAF9] border-b border-[#E7E7E7] text-xs text-[#777777] uppercase">
                <tr>
                  <th className="px-4 py-3 font-medium">Customer</th>
                  <th className="px-4 py-3 font-medium">Contact</th>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium">City</th>
                  <th className="px-4 py-3 font-medium">Orders</th>
                  <th className="px-4 py-3 font-medium">Added</th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E7E7]">
                {filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-[#FAFAF9]">
                    <td className="px-4 py-3">
                      <Link
                        href={`/customers/${c.id}`}
                        className="font-medium text-[#35182F] hover:underline"
                      >
                        {c.name}
                      </Link>
                      <p className="text-xs text-[#777777]">{c.customerCode}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-[#252525]">{c.phone}</p>
                      {c.email && (
                        <p className="text-xs text-[#777777]">{c.email}</p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="plum">
                        {c.customerType.replace(/_/g, " ")}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-[#777777]">
                      {c.city || "—"}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <span className="font-medium">{c._count.orders}</span>
                        {c._count.orders > 1 && (
                          <Badge variant="gold">Repeat</Badge>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#777777]">
                      {formatDate(c.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Link
                          href={`/customers/${c.id}`}
                          className="p-1.5 rounded-md hover:bg-[#F3F2EF] text-[#252525]"
                          title="View details"
                        >
                          <Eye className="w-4 h-4" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => openEdit(c)}
                          className="p-1.5 rounded-md hover:bg-[#F3F2EF] text-[#252525] cursor-pointer"
                          title="Edit"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleArchive(c)}
                          className="p-1.5 rounded-md hover:bg-[#F3F2EF] text-[#777777] cursor-pointer"
                          title={c.isArchived ? "Restore" : "Archive"}
                        >
                          {c.isArchived ? (
                            <RotateCcw className="w-4 h-4" />
                          ) : (
                            <Archive className="w-4 h-4" />
                          )}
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

      {/* Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Edit Customer" : "Add Customer"}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={(e) => handleSubmit(e, false)} className="space-y-4">
          {duplicateWarning && (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-2">
              <p className="font-medium">{duplicateWarning}</p>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={(e) => handleSubmit(e, true)}
              >
                Save Anyway (Create Duplicate)
              </Button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#252525] mb-1">
                Customer Name *
              </label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#252525] mb-1">
                Phone Number *
              </label>
              <input
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#252525] mb-1">
                Email Address
              </label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#252525] mb-1">
                Customer Type *
              </label>
              <select
                value={form.customerType}
                onChange={(e) =>
                  setForm({
                    ...form,
                    customerType: e.target.value as typeof form.customerType,
                  })
                }
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg bg-white"
              >
                <option value="INDIVIDUAL">Individual</option>
                <option value="CORPORATE">Corporate</option>
                <option value="EVENT_ORGANIZER">Event Organizer</option>
                <option value="OTHER">Other</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#252525] mb-1">
                Billing Address
              </label>
              <textarea
                rows={2}
                value={form.billingAddress}
                onChange={(e) =>
                  setForm({ ...form, billingAddress: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#252525] mb-1">
                Delivery Address
              </label>
              <textarea
                rows={2}
                value={form.deliveryAddress}
                onChange={(e) =>
                  setForm({ ...form, deliveryAddress: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#252525] mb-1">
                City
              </label>
              <input
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#252525] mb-1">
                State
              </label>
              <input
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#252525] mb-1">
                PIN Code
              </label>
              <input
                value={form.pinCode}
                onChange={(e) => setForm({ ...form, pinCode: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#252525] mb-1">
              Notes
            </label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
            />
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
              {saving ? "Saving..." : editingId ? "Save Changes" : "Create Customer"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

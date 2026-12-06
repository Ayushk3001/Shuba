"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Handshake, Edit2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { formatDate, formatINR } from "@/lib/utils/format";

interface PartnerSummary {
  id: string;
  username: string;
  name: string;
  phone: string | null;
  isActive: boolean;
  ownershipPercent: number | null;
  profitSharePercent: number | null;
  joinedAt: string | Date;
  totalContributions: number;
  partnerFundedExpenses: number;
  reimbursementsReceived: number;
  reimbursementsPending: number;
  amountWithdrawn: number;
  profitDistributions: number;
  totalSettlementsReceived: number;
  netCapitalRecord: number;
}

interface ContributionRow {
  id: string;
  contributionDate: string | Date;
  amount: number;
  contributionType: string;
  paymentMethod: string;
  referenceNumber: string | null;
  notes: string | null;
  partner: { name: string };
  recordedBy: { name: string };
}

interface SettlementRow {
  id: string;
  settlementDate: string | Date;
  amount: number;
  settlementType: string;
  paymentMethod: string;
  referenceNumber: string | null;
  notes: string | null;
  partner: { name: string };
  recordedBy: { name: string };
}

export function PartnersClient({
  initialSummaries,
  initialContributions,
  initialSettlements,
}: {
  initialSummaries: PartnerSummary[];
  initialContributions: ContributionRow[];
  initialSettlements: SettlementRow[];
}) {
  const router = useRouter();
  const [summaries, setSummaries] = useState(initialSummaries);
  const [contributions, setContributions] = useState(initialContributions);
  const [settlements, setSettlements] = useState(initialSettlements);

  const todayStr = new Date().toISOString().slice(0, 10);

  const [contribModal, setContribModal] = useState(false);
  const [settleModal, setSettleModal] = useState(false);
  const [profileModal, setProfileModal] = useState(false);

  const [contribForm, setContribForm] = useState({
    partnerId: summaries[0]?.id || "",
    contributionDate: todayStr,
    amount: "",
    contributionType: "ADDITIONAL_CAPITAL" as
      | "INITIAL_CAPITAL"
      | "ADDITIONAL_CAPITAL"
      | "OTHER_APPROVED",
    paymentMethod: "BANK_TRANSFER" as "UPI" | "BANK_TRANSFER" | "CASH" | "OTHER",
    referenceNumber: "",
    notes: "",
  });

  const [settleForm, setSettleForm] = useState({
    partnerId: summaries[0]?.id || "",
    settlementDate: todayStr,
    amount: "",
    settlementType: "REIMBURSEMENT" as
      | "WITHDRAWAL"
      | "REIMBURSEMENT"
      | "PROFIT_DISTRIBUTION"
      | "OTHER",
    paymentMethod: "BANK_TRANSFER" as "UPI" | "BANK_TRANSFER" | "CASH" | "OTHER",
    referenceNumber: "",
    notes: "",
  });

  const [profileForm, setProfileForm] = useState({
    partnerId: "",
    name: "",
    phone: "",
    ownershipPercent: "",
    profitSharePercent: "",
  });

  const [saving, setSaving] = useState(false);

  async function reload() {
    const res = await fetch("/api/partners");
    if (res.ok) {
      const data = await res.json();
      setSummaries(data.summaries);
      setContributions(data.contributions);
      setSettlements(data.settlements);
    }
  }

  async function handleContribution(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/partners", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...contribForm, kind: "CONTRIBUTION" }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to record contribution");
        return;
      }
      toast.success("Partner contribution recorded (kept separate from revenue)");
      setContribModal(false);
      await reload();
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleSettlement(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/partners", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...settleForm, kind: "SETTLEMENT" }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to record settlement");
        return;
      }
      toast.success("Partner settlement recorded");
      setSettleModal(false);
      await reload();
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleProfileUpdate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/partners", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profileForm),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to update partner profile");
        return;
      }
      toast.success("Partner profile updated");
      setProfileModal(false);
      await reload();
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#252525] tracking-tight">
            Partners &amp; Settlements
          </h1>
          <p className="text-sm text-[#777777] mt-0.5">
            Track partner capital contributions, partner-funded expenses, reimbursements, and manual settlements.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={() => setSettleModal(true)}>
            <Handshake className="w-4 h-4" />
            Record Settlement
          </Button>
          <Button onClick={() => setContribModal(true)}>
            <Plus className="w-4 h-4 text-[#C6A15B]" />
            Record Contribution
          </Button>
        </div>
      </div>

      {/* Partner Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {summaries.map((p) => (
          <Card key={p.id}>
            <CardHeader>
              <div>
                <CardTitle>{p.name}</CardTitle>
                <p className="text-xs text-[#777777]">
                  @{p.username} • Joined {formatDate(p.joinedAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setProfileForm({
                    partnerId: p.id,
                    name: p.name,
                    phone: p.phone || "",
                    ownershipPercent:
                      p.ownershipPercent !== null ? String(p.ownershipPercent) : "",
                    profitSharePercent:
                      p.profitSharePercent !== null
                        ? String(p.profitSharePercent)
                        : "",
                  });
                  setProfileModal(true);
                }}
                className="p-1.5 rounded-md hover:bg-[#F3F2EF] text-[#777777] cursor-pointer"
                title="Edit partner profile"
              >
                <Edit2 className="w-4 h-4" />
              </button>
            </CardHeader>
            <CardContent className="space-y-2.5 text-sm">
              <div className="flex justify-between text-xs text-[#777777]">
                <span>
                  Ownership:{" "}
                  {p.ownershipPercent !== null ? `${p.ownershipPercent}%` : "Not set"}
                </span>
                <span>
                  Profit Share:{" "}
                  {p.profitSharePercent !== null
                    ? `${p.profitSharePercent}%`
                    : "Not set"}
                </span>
              </div>
              <div className="border-t border-[#E7E7E7] pt-2.5 space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-[#777777]">Capital Contributions</span>
                  <span className="font-medium">
                    {formatINR(p.totalContributions)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#777777]">Partner-Funded Expenses</span>
                  <span className="font-medium">
                    {formatINR(p.partnerFundedExpenses)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#777777]">Reimbursements Pending</span>
                  <span className="font-semibold text-amber-700">
                    {formatINR(p.reimbursementsPending)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#777777]">Amount Withdrawn</span>
                  <span>{formatINR(p.amountWithdrawn)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#777777]">Total Settlements Received</span>
                  <span>{formatINR(p.totalSettlementsReceived)}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-[#E7E7E7]">
                  <span className="font-medium text-[#252525]">
                    Net Recorded Capital (Non-Bank)
                  </span>
                  <span className="font-semibold text-[#35182F]">
                    {formatINR(p.netCapitalRecord)}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Contributions & Settlements Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Capital Contributions</CardTitle>
            <Badge variant="gold">Excluded from Revenue</Badge>
          </CardHeader>
          <CardContent className="p-0">
            {contributions.length === 0 ? (
              <p className="text-sm text-[#777777] p-6 text-center">
                No capital contributions recorded yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#FAFAF9] border-b border-[#E7E7E7] text-xs text-[#777777] uppercase">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">Date</th>
                      <th className="px-4 py-2.5 font-medium">Partner</th>
                      <th className="px-4 py-2.5 font-medium">Type</th>
                      <th className="px-4 py-2.5 font-medium text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7E7E7]">
                    {contributions.map((c) => (
                      <tr key={c.id}>
                        <td className="px-4 py-2.5 text-xs text-[#777777]">
                          {formatDate(c.contributionDate)}
                        </td>
                        <td className="px-4 py-2.5 font-medium">{c.partner.name}</td>
                        <td className="px-4 py-2.5 text-xs">
                          {c.contributionType.replace(/_/g, " ")}
                        </td>
                        <td className="px-4 py-2.5 text-right font-semibold text-[#35182F]">
                          {formatINR(c.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Settlements &amp; Reimbursements</CardTitle>
            <Badge variant="default">Manual Ledger</Badge>
          </CardHeader>
          <CardContent className="p-0">
            {settlements.length === 0 ? (
              <p className="text-sm text-[#777777] p-6 text-center">
                No settlements or reimbursements recorded yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#FAFAF9] border-b border-[#E7E7E7] text-xs text-[#777777] uppercase">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">Date</th>
                      <th className="px-4 py-2.5 font-medium">Partner</th>
                      <th className="px-4 py-2.5 font-medium">Type</th>
                      <th className="px-4 py-2.5 font-medium text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7E7E7]">
                    {settlements.map((s) => (
                      <tr key={s.id}>
                        <td className="px-4 py-2.5 text-xs text-[#777777]">
                          {formatDate(s.settlementDate)}
                        </td>
                        <td className="px-4 py-2.5 font-medium">{s.partner.name}</td>
                        <td className="px-4 py-2.5 text-xs">
                          {s.settlementType.replace(/_/g, " ")}
                        </td>
                        <td className="px-4 py-2.5 text-right font-semibold">
                          {formatINR(s.amount)}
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

      {/* Modals */}
      <Modal
        open={contribModal}
        onClose={() => setContribModal(false)}
        title="Record Partner Contribution"
      >
        <form onSubmit={handleContribution} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Partner *</label>
              <select
                required
                value={contribForm.partnerId}
                onChange={(e) =>
                  setContribForm({ ...contribForm, partnerId: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg bg-white"
              >
                {summaries.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Date *</label>
              <input
                type="date"
                required
                value={contribForm.contributionDate}
                onChange={(e) =>
                  setContribForm({
                    ...contribForm,
                    contributionDate: e.target.value,
                  })
                }
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Type *</label>
              <select
                value={contribForm.contributionType}
                onChange={(e) =>
                  setContribForm({
                    ...contribForm,
                    contributionType: e.target.value as typeof contribForm.contributionType,
                  })
                }
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg bg-white"
              >
                <option value="INITIAL_CAPITAL">Initial Capital</option>
                <option value="ADDITIONAL_CAPITAL">Additional Capital</option>
                <option value="OTHER_APPROVED">Other Approved</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Amount (₹) *</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={contribForm.amount}
                onChange={(e) =>
                  setContribForm({ ...contribForm, amount: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Notes</label>
            <input
              value={contribForm.notes}
              onChange={(e) =>
                setContribForm({ ...contribForm, notes: e.target.value })
              }
              className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setContribModal(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Record Contribution"}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={settleModal}
        onClose={() => setSettleModal(false)}
        title="Record Partner Settlement"
      >
        <form onSubmit={handleSettlement} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Partner *</label>
              <select
                required
                value={settleForm.partnerId}
                onChange={(e) =>
                  setSettleForm({ ...settleForm, partnerId: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg bg-white"
              >
                {summaries.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Date *</label>
              <input
                type="date"
                required
                value={settleForm.settlementDate}
                onChange={(e) =>
                  setSettleForm({ ...settleForm, settlementDate: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Type *</label>
              <select
                value={settleForm.settlementType}
                onChange={(e) =>
                  setSettleForm({
                    ...settleForm,
                    settlementType: e.target.value as typeof settleForm.settlementType,
                  })
                }
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg bg-white"
              >
                <option value="REIMBURSEMENT">Reimbursement</option>
                <option value="WITHDRAWAL">Withdrawal</option>
                <option value="PROFIT_DISTRIBUTION">Profit Distribution</option>
                <option value="OTHER">Other Settlement</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Amount (₹) *</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={settleForm.amount}
                onChange={(e) =>
                  setSettleForm({ ...settleForm, amount: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Notes</label>
            <input
              value={settleForm.notes}
              onChange={(e) =>
                setSettleForm({ ...settleForm, notes: e.target.value })
              }
              className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setSettleModal(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Record Settlement"}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={profileModal}
        onClose={() => setProfileModal(false)}
        title="Edit Partner Profile"
      >
        <form onSubmit={handleProfileUpdate} className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1">Display Name *</label>
            <input
              required
              value={profileForm.name}
              onChange={(e) =>
                setProfileForm({ ...profileForm, name: e.target.value })
              }
              className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Phone</label>
            <input
              value={profileForm.phone}
              onChange={(e) =>
                setProfileForm({ ...profileForm, phone: e.target.value })
              }
              className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">
                Ownership % (Optional)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="100"
                value={profileForm.ownershipPercent}
                onChange={(e) =>
                  setProfileForm({
                    ...profileForm,
                    ownershipPercent: e.target.value,
                  })
                }
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                Profit Share % (Optional)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="100"
                value={profileForm.profitSharePercent}
                onChange={(e) =>
                  setProfileForm({
                    ...profileForm,
                    profitSharePercent: e.target.value,
                  })
                }
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setProfileModal(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save Profile"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

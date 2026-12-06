"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, CreditCard, Receipt, RotateCcw, Upload, Landmark } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { CreatableSelect } from "@/components/ui/creatable-select";
import { formatDate, formatINR } from "@/lib/utils/format";
import { calculateBusinessFundsBalance } from "@/lib/calculations/finance";

interface PaymentRow {
  id: string;
  transactionCode: string;
  paymentType: string;
  amount: number;
  paymentMethod: string;
  referenceNumber: string | null;
  paymentDate: string | Date;
  notes: string | null;
  order: { id: string; orderNumber: string } | null;
  customer: { id: string; name: string } | null;
  recordedBy: { name: string };
}

interface RefundRow {
  id: string;
  refundCode: string;
  amount: number;
  paymentMethod: string;
  reason: string | null;
  refundDate: string | Date;
  order: { id: string; orderNumber: string };
  customer: { id: string; name: string };
  recordedBy: { name: string };
}

interface ExpenseRow {
  id: string;
  expenseCode: string;
  expenseDate: string | Date;
  description: string;
  amount: number;
  fundingSource: "BUSINESS_FUNDS" | "PARTNER_FUNDS";
  reimbursementStatus: string;
  paymentMethod: string;
  isDirectOrderCost: boolean;
  receiptPath: string | null;
  category: { id: string; name: string };
  paidByPartner: { id: string; name: string } | null;
  supplier: { id: string; name: string } | null;
  order: { id: string; orderNumber: string } | null;
}

interface InvestmentRow {
  id: string;
  investmentCode: string;
  investmentDate: string | Date;
  investmentType: string;
  investorName: string;
  amount: number;
  paymentMethod: string;
  referenceNumber: string | null;
  notes: string | null;
  isReversed: boolean;
  recordedBy: { name: string };
}

interface PartnerContribRow {
  id: string;
  contributionDate: string | Date;
  amount: number;
  contributionType: string;
  paymentMethod: string;
  referenceNumber: string | null;
  notes: string | null;
  partner: { name: string };
}

interface PartnerSettleRow {
  id: string;
  amount: number;
}

export function FinanceClient({
  initialPayments,
  initialRefunds,
  initialExpenses,
  initialInvestments,
  initialPartnerContributions,
  initialPartnerSettlements,
  orders,
  customers,
  categories,
  partners,
  suppliers,
  defaultTab = "payments",
  openNewModal = false,
  preselectedOrderId = "",
}: {
  initialPayments: PaymentRow[];
  initialRefunds: RefundRow[];
  initialExpenses: ExpenseRow[];
  initialInvestments: InvestmentRow[];
  initialPartnerContributions: PartnerContribRow[];
  initialPartnerSettlements: PartnerSettleRow[];
  orders: Array<{ id: string; orderNumber: string; customerName: string; outstandingBalance: number }>;
  customers: Array<{ id: string; name: string }>;
  categories: Array<{ id: string; name: string; isDirectCost: boolean }>;
  partners: Array<{ id: string; name: string }>;
  suppliers: Array<{ id: string; name: string }>;
  defaultTab?: "payments" | "expenses" | "refunds" | "funds";
  openNewModal?: boolean;
  preselectedOrderId?: string;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"payments" | "expenses" | "refunds" | "funds">(defaultTab);
  const [payments, setPayments] = useState(initialPayments);
  const [refunds, setRefunds] = useState(initialRefunds);
  const [expenses, setExpenses] = useState(initialExpenses);
  const [investments, setInvestments] = useState(initialInvestments);
  const [partnerContributions, setPartnerContributions] = useState(initialPartnerContributions);
  const [partnerSettlements, setPartnerSettlements] = useState(initialPartnerSettlements);
  const [expenseCategories, setExpenseCategories] = useState(categories);
  const [supplierList, setSupplierList] = useState(suppliers);
  const [customerList, setCustomerList] = useState(customers);
  const [quickExpCatOpen, setQuickExpCatOpen] = useState(false);
  const [quickExpCatName, setQuickExpCatName] = useState("");
  const [savingExpCat, setSavingExpCat] = useState(false);

  const [quickSupOpen, setQuickSupOpen] = useState(false);
  const [quickSupName, setQuickSupName] = useState("");
  const [savingSup, setSavingSup] = useState(false);

  const [quickCustOpen, setQuickCustOpen] = useState(false);
  const [quickCustName, setQuickCustName] = useState("");
  const [quickCustPhone, setQuickCustPhone] = useState("");
  const [savingCust, setSavingCust] = useState(false);

  const todayStr = new Date().toISOString().slice(0, 10);

  const [paymentModal, setPaymentModal] = useState(
    openNewModal && defaultTab === "payments"
  );
  const [expenseModal, setExpenseModal] = useState(
    openNewModal && defaultTab === "expenses"
  );
  const [refundModal, setRefundModal] = useState(false);
  const [investModal, setInvestModal] = useState(false);

  const [investForm, setInvestForm] = useState({
    fundingParty: "PARTNER" as "PARTNER" | "EXTERNAL",
    partnerId: partners[0]?.id || "",
    contributionType: "ADDITIONAL_CAPITAL",
    investmentDate: todayStr,
    investmentType: "COMPANY_FUNDS",
    investorName: "",
    amount: "",
    paymentMethod: "BANK_TRANSFER",
    referenceNumber: "",
    notes: "",
  });

  const [payForm, setPayForm] = useState({
    orderId: preselectedOrderId || orders[0]?.id || "",
    customerId: "",
    paymentType: "PARTIAL" as "ADVANCE" | "PARTIAL" | "FINAL" | "OTHER_INCOME",
    amount: "",
    paymentMethod: "UPI" as string,
    referenceNumber: "",
    paymentDate: todayStr,
    notes: "",
    allowAdvanceOverpayment: false,
  });

  const [expForm, setExpForm] = useState({
    expenseDate: todayStr,
    categoryId: categories[0]?.id || "",
    description: "",
    amount: "",
    fundingSource: "BUSINESS_FUNDS" as "BUSINESS_FUNDS" | "PARTNER_FUNDS",
    paidByPartnerId: partners[0]?.id || "",
    paymentMethod: "UPI" as string,
    supplierId: "",
    orderId: "",
    isDirectOrderCost: false,
    receiptPath: "",
    notes: "",
  });

  const [refForm, setRefForm] = useState({
    orderId: orders[0]?.id || "",
    amount: "",
    paymentMethod: "UPI" as string,
    referenceNumber: "",
    reason: "",
    refundDate: todayStr,
  });

  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  async function reloadAll() {
    const [pRes, eRes, iRes] = await Promise.all([
      fetch("/api/finance/payments"),
      fetch("/api/finance/expenses"),
      fetch("/api/finance/investments"),
    ]);
    if (pRes.ok) {
      const pData = await pRes.json();
      setPayments(pData.payments);
      setRefunds(pData.refunds);
    }
    if (eRes.ok) {
      const eData = await eRes.json();
      setExpenses(eData.expenses);
      if (eData.categories) {
        setExpenseCategories(eData.categories);
      }
    }
    if (iRes.ok) {
      const iData = await iRes.json();
      setInvestments(iData.investments);
      setPartnerContributions(iData.partnerContributions);
      setPartnerSettlements(iData.partnerSettlements);
    }
  }

  async function handleRecordInvestment(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const isPartner = investForm.fundingParty === "PARTNER";
      const res = await fetch(
        isPartner ? "/api/partners" : "/api/finance/investments",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            isPartner
              ? {
                  kind: "CONTRIBUTION",
                  partnerId: investForm.partnerId,
                  contributionDate: investForm.investmentDate,
                  amount: investForm.amount,
                  contributionType: investForm.contributionType,
                  paymentMethod: investForm.paymentMethod,
                  referenceNumber: investForm.referenceNumber,
                  notes: investForm.notes,
                }
              : {
                  investmentDate: investForm.investmentDate,
                  investmentType: investForm.investmentType,
                  investorName: investForm.investorName,
                  amount: investForm.amount,
                  paymentMethod: investForm.paymentMethod,
                  referenceNumber: investForm.referenceNumber,
                  notes: investForm.notes,
                }
          ),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to record investment");
        return;
      }
      toast.success(
        isPartner
          ? "Partner investment recorded in Partner Capital & Business Funds"
          : "External / company funds recorded in Business Funds (excluded from revenue)"
      );
      setInvestModal(false);
      setInvestForm({
        fundingParty: "PARTNER",
        partnerId: partners[0]?.id || "",
        contributionType: "ADDITIONAL_CAPITAL",
        investmentDate: todayStr,
        investmentType: "COMPANY_FUNDS",
        investorName: "",
        amount: "",
        paymentMethod: "BANK_TRANSFER",
        referenceNumber: "",
        notes: "",
      });
      await reloadAll();
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleReverseInvestment(id: string) {
    if (!confirm("Reverse this investment entry? Financial history is preserved.")) return;
    const res = await fetch("/api/finance/investments", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Failed to reverse entry");
      return;
    }
    toast.success("Investment entry reversed");
    await reloadAll();
    router.refresh();
  }

  async function handleQuickAddExpenseCategory() {
    const trimmed = quickExpCatName.trim();
    if (!trimmed) return;
    setSavingExpCat(true);
    try {
      const res = await fetch("/api/expense-categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to add category");
        return;
      }
      setExpenseCategories((prev) =>
        [...prev, data.category].sort((a, b) => a.name.localeCompare(b.name))
      );
      setExpForm((prev) => ({
        ...prev,
        categoryId: data.category.id,
        isDirectOrderCost: data.category.isDirectCost ?? false,
      }));
      setQuickExpCatName("");
      setQuickExpCatOpen(false);
      toast.success(`Category "${data.category.name}" added`);
      router.refresh();
    } finally {
      setSavingExpCat(false);
    }
  }

  async function handleQuickAddSupplier() {
    const trimmed = quickSupName.trim();
    if (!trimmed) return;
    setSavingSup(true);
    try {
      const res = await fetch("/api/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "SUPPLIER", name: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to add supplier");
        return;
      }
      setSupplierList((prev) =>
        [...prev, data.supplier].sort((a, b) => a.name.localeCompare(b.name))
      );
      setExpForm((prev) => ({ ...prev, supplierId: data.supplier.id }));
      setQuickSupName("");
      setQuickSupOpen(false);
      toast.success(`Supplier "${data.supplier.name}" added`);
      router.refresh();
    } finally {
      setSavingSup(false);
    }
  }

  async function handleQuickAddCustomer() {
    if (!quickCustName.trim() || !quickCustPhone.trim()) return;
    setSavingCust(true);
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
      setCustomerList((prev) =>
        [...prev, { id: data.customer.id, name: data.customer.name }].sort((a, b) =>
          a.name.localeCompare(b.name)
        )
      );
      setPayForm((prev) => ({ ...prev, customerId: data.customer.id }));
      setQuickCustName("");
      setQuickCustPhone("");
      setQuickCustOpen(false);
      toast.success(`Customer "${data.customer.name}" added`);
      router.refresh();
    } finally {
      setSavingCust(false);
    }
  }

  async function handleRecordPayment(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/finance/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...payForm,
          orderId: payForm.paymentType === "OTHER_INCOME" ? "" : payForm.orderId,
          idempotencyKey: `${payForm.orderId || "other"}-${payForm.paymentDate}-${payForm.amount}-${Date.now()}`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to record payment");
        return;
      }
      toast.success("Payment recorded");
      setPaymentModal(false);
      await reloadAll();
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleRecordRefund(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/finance/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...refForm, kind: "REFUND" }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to record refund");
        return;
      }
      toast.success("Refund recorded");
      setRefundModal(false);
      await reloadAll();
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleUploadReceipt(file: File) {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/uploads", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Upload failed");
        return;
      }
      setExpForm({ ...expForm, receiptPath: data.storagePath });
      toast.success("Receipt uploaded");
    } finally {
      setUploading(false);
    }
  }

  async function handleRecordExpense(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/finance/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(expForm),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to record expense");
        return;
      }
      toast.success("Expense recorded");
      setExpenseModal(false);
      await reloadAll();
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  const fundsSummary = calculateBusinessFundsBalance({
    payments,
    partnerContributions,
    businessInvestments: investments,
    expenses,
    refunds,
    partnerSettlements,
  });

  const totalPayments = fundsSummary.customerPaymentsIn;
  const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);
  const pendingPartnerReimbursements = expenses
    .filter(
      (e) =>
        e.fundingSource === "PARTNER_FUNDS" &&
        e.reimbursementStatus === "PENDING"
    )
    .reduce((s, e) => s + e.amount, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#252525] tracking-tight">
            Finance &amp; Expenses
          </h1>
          <p className="text-sm text-[#777777] mt-0.5">
            Track business funds, investments, customer payments, refunds, and expenses.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={() => setInvestModal(true)}>
            <Landmark className="w-4 h-4 text-[#35182F]" />
            Add Investment / Funds
          </Button>
          <Button variant="outline" onClick={() => setRefundModal(true)} disabled={orders.length === 0}>
            <RotateCcw className="w-4 h-4" />
            Record Refund
          </Button>
          <Button variant="outline" onClick={() => setExpenseModal(true)}>
            <Receipt className="w-4 h-4" />
            Record Expense
          </Button>
          <Button onClick={() => setPaymentModal(true)}>
            <Plus className="w-4 h-4 text-[#C6A15B]" />
            Record Payment
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[#777777]">Available Business Funds</p>
            <p
              className={`text-xl font-semibold mt-1 ${
                fundsSummary.availableBusinessFunds >= 0
                  ? "text-[#35182F]"
                  : "text-red-700"
              }`}
            >
              {formatINR(fundsSummary.availableBusinessFunds)}
            </p>
            <p className="text-[11px] text-[#777777] mt-1">
              In {formatINR(fundsSummary.totalInflows)} • Out{" "}
              {formatINR(fundsSummary.totalOutflows)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[#777777]">Capital &amp; Investments</p>
            <p className="text-xl font-semibold mt-1 text-[#35182F]">
              {formatINR(
                fundsSummary.partnerContributionsIn +
                  fundsSummary.companyInvestmentsIn
              )}
            </p>
            <p className="text-[11px] text-[#777777] mt-1">
              Partners {formatINR(fundsSummary.partnerContributionsIn)} • Company{" "}
              {formatINR(fundsSummary.companyInvestmentsIn)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[#777777]">Customer Payments Received</p>
            <p className="text-xl font-semibold mt-1 text-emerald-700">
              {formatINR(totalPayments)}
            </p>
            <p className="text-[11px] text-[#777777] mt-1">
              Refunds issued: {formatINR(fundsSummary.refundsOut)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[#777777]">Expenses &amp; Reimbursements</p>
            <p className="text-xl font-semibold mt-1 text-amber-700">
              {formatINR(totalExpenses)}
            </p>
            <p className="text-[11px] text-[#777777] mt-1">
              Pending partner reimb.: {formatINR(pendingPartnerReimbursements)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#E7E7E7] pb-2">
        {(
          [
            { key: "payments", label: `Payments & Income (${payments.length})` },
            { key: "expenses", label: `Expenses (${expenses.length})` },
            { key: "funds", label: `Business Funds & Investments (${investments.length + partnerContributions.length})` },
            { key: "refunds", label: `Refunds (${refunds.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`px-3.5 py-1.5 rounded-lg text-sm font-medium cursor-pointer ${
              tab === t.key
                ? "bg-[#35182F] text-white"
                : "text-[#777777] hover:bg-[#F3F2EF]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "payments" && (
        <Card className="overflow-hidden">
          {payments.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#777777]">
              No customer payments or other income recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#FAFAF9] border-b border-[#E7E7E7] text-xs text-[#777777] uppercase">
                  <tr>
                    <th className="px-4 py-3 font-medium">Transaction ID</th>
                    <th className="px-4 py-3 font-medium">Date</th>
                    <th className="px-4 py-3 font-medium">Order / Customer</th>
                    <th className="px-4 py-3 font-medium">Type</th>
                    <th className="px-4 py-3 font-medium">Method</th>
                    <th className="px-4 py-3 font-medium">Amount</th>
                    <th className="px-4 py-3 font-medium">Recorded By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E7E7]">
                  {payments.map((p) => (
                    <tr key={p.id} className="hover:bg-[#FAFAF9]">
                      <td className="px-4 py-3 font-medium">
                        {p.transactionCode}
                        {p.referenceNumber && (
                          <p className="text-xs text-[#777777]">
                            Ref: {p.referenceNumber}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#777777]">
                        {formatDate(p.paymentDate)}
                      </td>
                      <td className="px-4 py-3">
                        <p>{p.order?.orderNumber || "Other Business Income"}</p>
                        {p.customer && (
                          <p className="text-xs text-[#777777]">
                            {p.customer.name}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="success">
                          {p.paymentType.replace(/_/g, " ")}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-xs">{p.paymentMethod}</td>
                      <td className="px-4 py-3 font-semibold text-emerald-700">
                        {formatINR(p.amount)}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#777777]">
                        {p.recordedBy.name}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {tab === "expenses" && (
        <Card className="overflow-hidden">
          {expenses.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#777777]">
              No expenses recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#FAFAF9] border-b border-[#E7E7E7] text-xs text-[#777777] uppercase">
                  <tr>
                    <th className="px-4 py-3 font-medium">Expense</th>
                    <th className="px-4 py-3 font-medium">Date</th>
                    <th className="px-4 py-3 font-medium">Category</th>
                    <th className="px-4 py-3 font-medium">Funded By</th>
                    <th className="px-4 py-3 font-medium">Amount</th>
                    <th className="px-4 py-3 font-medium">Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E7E7]">
                  {expenses.map((e) => (
                    <tr key={e.id} className="hover:bg-[#FAFAF9]">
                      <td className="px-4 py-3">
                        <p className="font-medium">{e.description}</p>
                        <p className="text-xs text-[#777777]">
                          {e.expenseCode}
                          {e.order ? ` • Order ${e.order.orderNumber}` : ""}
                          {e.isDirectOrderCost ? " • Direct Cost" : ""}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#777777]">
                        {formatDate(e.expenseDate)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="plum">{e.category.name}</Badge>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {e.fundingSource === "PARTNER_FUNDS" ? (
                          <div>
                            <p className="font-medium">
                              Partner: {e.paidByPartner?.name}
                            </p>
                            <Badge
                              variant={
                                e.reimbursementStatus === "REIMBURSED"
                                  ? "success"
                                  : "warning"
                              }
                            >
                              {e.reimbursementStatus}
                            </Badge>
                          </div>
                        ) : (
                          <span>Business Funds ({e.paymentMethod})</span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-semibold text-red-700">
                        {formatINR(e.amount)}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {e.receiptPath ? (
                          <a
                            href={e.receiptPath}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[#35182F] underline"
                          >
                            View Bill
                          </a>
                        ) : (
                          "—"
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {tab === "funds" && (
        <div className="space-y-6">
          <Card className="overflow-hidden">
            <div className="px-4 py-3 border-b border-[#E7E7E7] flex items-center justify-between bg-[#FAFAF9]">
              <div>
                <h3 className="text-sm font-semibold text-[#252525]">
                  Company Investments &amp; Business Funds
                </h3>
                <p className="text-xs text-[#777777]">
                  Capital injections, business loans, grants, and owner deposits (excluded from Sales Revenue).
                </p>
              </div>
              <Badge variant="gold">Not Revenue</Badge>
            </div>
            {investments.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#777777]">
                No company investments or external fund deposits recorded yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#FAFAF9] border-b border-[#E7E7E7] text-xs text-[#777777] uppercase">
                    <tr>
                      <th className="px-4 py-3 font-medium">Code</th>
                      <th className="px-4 py-3 font-medium">Date</th>
                      <th className="px-4 py-3 font-medium">Source / Investor</th>
                      <th className="px-4 py-3 font-medium">Type</th>
                      <th className="px-4 py-3 font-medium">Method</th>
                      <th className="px-4 py-3 font-medium">Amount</th>
                      <th className="px-4 py-3 font-medium text-right">Status / Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7E7E7]">
                    {investments.map((inv) => (
                      <tr key={inv.id} className="hover:bg-[#FAFAF9]">
                        <td className="px-4 py-3 font-medium">
                          {inv.investmentCode}
                          {inv.referenceNumber && (
                            <p className="text-xs text-[#777777]">
                              Ref: {inv.referenceNumber}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-[#777777]">
                          {formatDate(inv.investmentDate)}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium">{inv.investorName}</p>
                          {inv.notes && (
                            <p className="text-xs text-[#777777]">{inv.notes}</p>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant="plum">
                            {inv.investmentType.replace(/_/g, " ")}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-xs">{inv.paymentMethod}</td>
                        <td
                          className={`px-4 py-3 font-semibold ${
                            inv.isReversed
                              ? "line-through text-[#777777]"
                              : "text-emerald-700"
                          }`}
                        >
                          {formatINR(inv.amount)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {inv.isReversed ? (
                            <Badge variant="danger">Reversed</Badge>
                          ) : (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleReverseInvestment(inv.id)}
                            >
                              Reverse
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <Card className="overflow-hidden">
            <div className="px-4 py-3 border-b border-[#E7E7E7] bg-[#FAFAF9]">
              <h3 className="text-sm font-semibold text-[#252525]">
                Partner Capital Contributions (Included in Business Funds)
              </h3>
            </div>
            {partnerContributions.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#777777]">
                No partner capital contributions recorded yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#FAFAF9] border-b border-[#E7E7E7] text-xs text-[#777777] uppercase">
                    <tr>
                      <th className="px-4 py-3 font-medium">Date</th>
                      <th className="px-4 py-3 font-medium">Partner</th>
                      <th className="px-4 py-3 font-medium">Type</th>
                      <th className="px-4 py-3 font-medium">Method</th>
                      <th className="px-4 py-3 font-medium text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7E7E7]">
                    {partnerContributions.map((c) => (
                      <tr key={c.id}>
                        <td className="px-4 py-3 text-xs text-[#777777]">
                          {formatDate(c.contributionDate)}
                        </td>
                        <td className="px-4 py-3 font-medium">{c.partner.name}</td>
                        <td className="px-4 py-3 text-xs">
                          {c.contributionType.replace(/_/g, " ")}
                        </td>
                        <td className="px-4 py-3 text-xs">{c.paymentMethod}</td>
                        <td className="px-4 py-3 text-right font-semibold text-[#35182F]">
                          {formatINR(c.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}

      {tab === "refunds" && (
        <Card className="overflow-hidden">
          {refunds.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#777777]">
              No refunds recorded.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#FAFAF9] border-b border-[#E7E7E7] text-xs text-[#777777] uppercase">
                  <tr>
                    <th className="px-4 py-3 font-medium">Refund ID</th>
                    <th className="px-4 py-3 font-medium">Date</th>
                    <th className="px-4 py-3 font-medium">Order</th>
                    <th className="px-4 py-3 font-medium">Customer</th>
                    <th className="px-4 py-3 font-medium">Reason</th>
                    <th className="px-4 py-3 font-medium">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E7E7]">
                  {refunds.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-3 font-medium">{r.refundCode}</td>
                      <td className="px-4 py-3 text-xs text-[#777777]">
                        {formatDate(r.refundDate)}
                      </td>
                      <td className="px-4 py-3">{r.order.orderNumber}</td>
                      <td className="px-4 py-3">{r.customer.name}</td>
                      <td className="px-4 py-3 text-xs">{r.reason || "—"}</td>
                      <td className="px-4 py-3 font-semibold text-red-700">
                        {formatINR(r.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* Payment Modal */}
      <Modal
        open={paymentModal}
        onClose={() => setPaymentModal(false)}
        title="Record Customer Payment / Income"
      >
        <form onSubmit={handleRecordPayment} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Payment Type *</label>
              <select
                value={payForm.paymentType}
                onChange={(e) =>
                  setPayForm({
                    ...payForm,
                    paymentType: e.target.value as typeof payForm.paymentType,
                  })
                }
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg bg-white"
              >
                <option value="ADVANCE">Advance</option>
                <option value="PARTIAL">Partial Payment</option>
                <option value="FINAL">Final Payment</option>
                <option value="OTHER_INCOME">Other Business Income</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Date *</label>
              <input
                type="date"
                required
                value={payForm.paymentDate}
                onChange={(e) =>
                  setPayForm({ ...payForm, paymentDate: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
              />
            </div>
          </div>

          {payForm.paymentType !== "OTHER_INCOME" ? (
            <div>
              <label className="block text-xs font-medium mb-1">Related Order *</label>
              <select
                required
                value={payForm.orderId}
                onChange={(e) =>
                  setPayForm({ ...payForm, orderId: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg bg-white"
              >
                {orders.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.orderNumber} — {o.customerName} (Due: {formatINR(o.outstandingBalance)})
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-medium mb-1">
                Customer (Optional)
              </label>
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
                        savingCust ||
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
                  value={payForm.customerId}
                  onChange={(e) => {
                    if (e.target.value === "__ADD_NEW__") {
                      setQuickCustOpen(true);
                      return;
                    }
                    setPayForm({ ...payForm, customerId: e.target.value });
                  }}
                  className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg bg-white"
                >
                  <option value="">None</option>
                  {customerList.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                  <option value="__ADD_NEW__">+ Add New Customer...</option>
                </select>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Amount (₹) *</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={payForm.amount}
                onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Method *</label>
              <CreatableSelect
                fieldKey="paymentMethod"
                required
                value={payForm.paymentMethod}
                onChange={(val) => setPayForm({ ...payForm, paymentMethod: val })}
                defaultOptions={[
                  { value: "UPI", label: "UPI" },
                  { value: "BANK_TRANSFER", label: "Bank Transfer" },
                  { value: "CASH", label: "Cash" },
                  { value: "OTHER", label: "Other" },
                ]}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">
              Reference / UTR Number
            </label>
            <input
              value={payForm.referenceNumber}
              onChange={(e) =>
                setPayForm({ ...payForm, referenceNumber: e.target.value })
              }
              className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-[#777777]">
            <input
              type="checkbox"
              checked={payForm.allowAdvanceOverpayment}
              onChange={(e) =>
                setPayForm({
                  ...payForm,
                  allowAdvanceOverpayment: e.target.checked,
                })
              }
            />
            Allow overpayment as customer advance/credit
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPaymentModal(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              <CreditCard className="w-4 h-4" />
              {saving ? "Saving..." : "Record Payment"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Expense Modal */}
      <Modal
        open={expenseModal}
        onClose={() => setExpenseModal(false)}
        title="Record Expense"
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleRecordExpense} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Date *</label>
              <input
                type="date"
                required
                value={expForm.expenseDate}
                onChange={(e) =>
                  setExpForm({ ...expForm, expenseDate: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-medium">Category *</label>
                <button
                  type="button"
                  onClick={() => setQuickExpCatOpen(!quickExpCatOpen)}
                  className="text-[11px] font-medium text-[#35182F] hover:underline cursor-pointer"
                >
                  {quickExpCatOpen ? "Cancel" : "+ Add New"}
                </button>
              </div>
              {quickExpCatOpen ? (
                <div className="flex gap-1.5">
                  <input
                    value={quickExpCatName}
                    onChange={(e) => setQuickExpCatName(e.target.value)}
                    placeholder="New category name..."
                    className="flex-1 px-2.5 py-1.5 text-sm border border-[#E7E7E7] rounded-lg"
                  />
                  <Button
                    type="button"
                    size="sm"
                    disabled={savingExpCat || !quickExpCatName.trim()}
                    onClick={handleQuickAddExpenseCategory}
                  >
                    Add
                  </Button>
                </div>
              ) : (
                <select
                  required
                  value={expForm.categoryId}
                  onChange={(e) => {
                    if (e.target.value === "__ADD_NEW__") {
                      setQuickExpCatOpen(true);
                      return;
                    }
                    const cat = expenseCategories.find((c) => c.id === e.target.value);
                    setExpForm({
                      ...expForm,
                      categoryId: e.target.value,
                      isDirectOrderCost: cat?.isDirectCost ?? false,
                    });
                  }}
                  className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg bg-white"
                >
                  {expenseCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                  <option value="__ADD_NEW__">+ Add New Category...</option>
                </select>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Description *</label>
            <input
              required
              value={expForm.description}
              onChange={(e) =>
                setExpForm({ ...expForm, description: e.target.value })
              }
              className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Amount (₹) *</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={expForm.amount}
                onChange={(e) =>
                  setExpForm({ ...expForm, amount: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Payment Method *</label>
              <CreatableSelect
                fieldKey="paymentMethod"
                required
                value={expForm.paymentMethod}
                onChange={(val) => setExpForm({ ...expForm, paymentMethod: val })}
                defaultOptions={[
                  { value: "UPI", label: "UPI" },
                  { value: "BANK_TRANSFER", label: "Bank Transfer" },
                  { value: "CASH", label: "Cash" },
                  { value: "OTHER", label: "Other" },
                ]}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Paid From *</label>
              <select
                value={expForm.fundingSource}
                onChange={(e) =>
                  setExpForm({
                    ...expForm,
                    fundingSource: e.target.value as typeof expForm.fundingSource,
                  })
                }
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg bg-white"
              >
                <option value="BUSINESS_FUNDS">Business Funds</option>
                <option value="PARTNER_FUNDS">Partner Personal Funds</option>
              </select>
            </div>
            {expForm.fundingSource === "PARTNER_FUNDS" && (
              <div>
                <label className="block text-xs font-medium mb-1">
                  Paid By Partner *
                </label>
                <select
                  required
                  value={expForm.paidByPartnerId}
                  onChange={(e) =>
                    setExpForm({ ...expForm, paidByPartnerId: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg bg-white"
                >
                  {partners.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">
                Supplier (Optional)
              </label>
              {quickSupOpen ? (
                <div className="flex gap-1.5">
                  <input
                    autoFocus
                    value={quickSupName}
                    onChange={(e) => setQuickSupName(e.target.value)}
                    placeholder="Supplier name..."
                    className="flex-1 px-2.5 py-1.5 text-sm border border-[#E7E7E7] rounded-lg"
                  />
                  <Button
                    type="button"
                    size="sm"
                    disabled={savingSup || !quickSupName.trim()}
                    onClick={handleQuickAddSupplier}
                  >
                    Add
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setQuickSupOpen(false)}
                  >
                    Cancel
                  </Button>
                </div>
              ) : (
                <select
                  value={expForm.supplierId}
                  onChange={(e) => {
                    if (e.target.value === "__ADD_NEW__") {
                      setQuickSupOpen(true);
                      return;
                    }
                    setExpForm({ ...expForm, supplierId: e.target.value });
                  }}
                  className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg bg-white"
                >
                  <option value="">None</option>
                  {supplierList.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                  <option value="__ADD_NEW__">+ Add New Supplier...</option>
                </select>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                Related Order (Optional)
              </label>
              <select
                value={expForm.orderId}
                onChange={(e) =>
                  setExpForm({ ...expForm, orderId: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg bg-white"
              >
                <option value="">None</option>
                {orders.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.orderNumber}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-[#252525]">
            <input
              type="checkbox"
              checked={expForm.isDirectOrderCost}
              onChange={(e) =>
                setExpForm({ ...expForm, isDirectOrderCost: e.target.checked })
              }
            />
            Already accounted as Direct Order Cost / COGS (exclude from Operating Expenses in P&amp;L to prevent double-counting)
          </label>

          <div>
            <label className="block text-xs font-medium mb-1">
              Receipt / Bill Attachment (JPG, PNG, PDF max 5MB)
            </label>
            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E7E7E7] text-xs cursor-pointer hover:bg-[#F3F2EF]">
                <Upload className="w-3.5 h-3.5" />
                {uploading ? "Uploading..." : "Upload File"}
                <input
                  type="file"
                  className="hidden"
                  accept="image/*,.pdf"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleUploadReceipt(f);
                  }}
                />
              </label>
              {expForm.receiptPath && (
                <span className="text-xs text-emerald-700">Attached</span>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setExpenseModal(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving || uploading}>
              {saving ? "Saving..." : "Record Expense"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Refund Modal */}
      <Modal
        open={refundModal}
        onClose={() => setRefundModal(false)}
        title="Record Customer Refund"
      >
        <form onSubmit={handleRecordRefund} className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1">Order *</label>
            <select
              required
              value={refForm.orderId}
              onChange={(e) =>
                setRefForm({ ...refForm, orderId: e.target.value })
              }
              className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg bg-white"
            >
              {orders.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.orderNumber} — {o.customerName}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Amount (₹) *</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={refForm.amount}
                onChange={(e) =>
                  setRefForm({ ...refForm, amount: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Date *</label>
              <input
                type="date"
                required
                value={refForm.refundDate}
                onChange={(e) =>
                  setRefForm({ ...refForm, refundDate: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Payment Method *</label>
            <CreatableSelect
              fieldKey="paymentMethod"
              required
              value={refForm.paymentMethod}
              onChange={(val) =>
                setRefForm({ ...refForm, paymentMethod: val })
              }
              defaultOptions={[
                { value: "UPI", label: "UPI" },
                { value: "BANK_TRANSFER", label: "Bank Transfer" },
                { value: "CASH", label: "Cash" },
                { value: "OTHER", label: "Other" },
              ]}
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Reason *</label>
            <input
              required
              value={refForm.reason}
              onChange={(e) =>
                setRefForm({ ...refForm, reason: e.target.value })
              }
              className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setRefundModal(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Record Refund"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add Investment / Business Funds Modal */}
      <Modal
        open={investModal}
        onClose={() => setInvestModal(false)}
        title="Add Investment / Business Funds"
        description="Record capital, loans, or funds added to the business (separate from sales revenue)."
      >
        <form onSubmit={handleRecordInvestment} className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1">
              Who is Investing / Adding Funds? *
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  setInvestForm({ ...investForm, fundingParty: "PARTNER" })
                }
                className={`px-3 py-2 rounded-lg text-xs font-medium border cursor-pointer ${
                  investForm.fundingParty === "PARTNER"
                    ? "bg-[#35182F] text-white border-[#35182F]"
                    : "bg-white text-[#252525] border-[#E7E7E7] hover:bg-[#F3F2EF]"
                }`}
              >
                Partner Investment (Capital)
              </button>
              <button
                type="button"
                onClick={() =>
                  setInvestForm({ ...investForm, fundingParty: "EXTERNAL" })
                }
                className={`px-3 py-2 rounded-lg text-xs font-medium border cursor-pointer ${
                  investForm.fundingParty === "EXTERNAL"
                    ? "bg-[#35182F] text-white border-[#35182F]"
                    : "bg-white text-[#252525] border-[#E7E7E7] hover:bg-[#F3F2EF]"
                }`}
              >
                External / Company Funds
              </button>
            </div>
          </div>

          {investForm.fundingParty === "PARTNER" ? (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1">
                  Partner *
                </label>
                <select
                  required
                  value={investForm.partnerId}
                  onChange={(e) =>
                    setInvestForm({ ...investForm, partnerId: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg bg-white"
                >
                  {partners.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  Contribution Type *
                </label>
                <CreatableSelect
                  fieldKey="contributionType"
                  required
                  value={investForm.contributionType}
                  onChange={(val) =>
                    setInvestForm({ ...investForm, contributionType: val })
                  }
                  defaultOptions={[
                    { value: "INITIAL_CAPITAL", label: "Initial Capital" },
                    { value: "ADDITIONAL_CAPITAL", label: "Additional Capital" },
                    { value: "OTHER_APPROVED", label: "Partner Loan / Other" },
                  ]}
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Date *</label>
                <input
                  type="date"
                  required
                  value={investForm.investmentDate}
                  onChange={(e) =>
                    setInvestForm({ ...investForm, investmentDate: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
                />
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">Date *</label>
                  <input
                    type="date"
                    required
                    value={investForm.investmentDate}
                    onChange={(e) =>
                      setInvestForm({ ...investForm, investmentDate: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Investment / Fund Type *
                  </label>
                  <CreatableSelect
                    fieldKey="investmentType"
                    required
                    value={investForm.investmentType}
                    onChange={(val) =>
                      setInvestForm({ ...investForm, investmentType: val })
                    }
                    defaultOptions={[
                      { value: "COMPANY_FUNDS", label: "Company Funds Deposit" },
                      { value: "EXTERNAL_INVESTMENT", label: "External / Angel Investment" },
                      { value: "BUSINESS_LOAN", label: "Business Loan" },
                      { value: "GRANT", label: "Grant / Subsidy" },
                      { value: "OTHER", label: "Other" },
                    ]}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">
                  Investor / Source Name *
                </label>
                <input
                  required
                  value={investForm.investorName}
                  onChange={(e) =>
                    setInvestForm({ ...investForm, investorName: e.target.value })
                  }
                  placeholder="e.g., Company Reserve, HDFC Business Loan, Angel Investor..."
                  className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
                />
              </div>
            </>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Amount (₹) *</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={investForm.amount}
                onChange={(e) =>
                  setInvestForm({ ...investForm, amount: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Method *</label>
              <CreatableSelect
                fieldKey="paymentMethod"
                required
                value={investForm.paymentMethod}
                onChange={(val) =>
                  setInvestForm({ ...investForm, paymentMethod: val })
                }
                defaultOptions={[
                  { value: "BANK_TRANSFER", label: "Bank Transfer" },
                  { value: "UPI", label: "UPI" },
                  { value: "CASH", label: "Cash" },
                  { value: "OTHER", label: "Other" },
                ]}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">
              Reference / Transaction ID
            </label>
            <input
              value={investForm.referenceNumber}
              onChange={(e) =>
                setInvestForm({ ...investForm, referenceNumber: e.target.value })
              }
              className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Notes</label>
            <input
              value={investForm.notes}
              onChange={(e) =>
                setInvestForm({ ...investForm, notes: e.target.value })
              }
              className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setInvestModal(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Add Investment / Funds"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

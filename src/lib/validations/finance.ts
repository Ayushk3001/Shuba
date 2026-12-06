import { z } from "zod";

export const paymentSchema = z.object({
  orderId: z.string().uuid().optional().or(z.literal("")),
  customerId: z.string().uuid().optional().or(z.literal("")),
  paymentType: z.enum(["ADVANCE", "PARTIAL", "FINAL", "OTHER_INCOME"]),
  amount: z.coerce.number().positive("Payment amount must be greater than zero"),
  paymentMethod: z.string().trim().min(1, "Payment method is required").max(80),
  referenceNumber: z.string().trim().max(100).optional().or(z.literal("")),
  paymentDate: z.string().min(1, "Payment date is required"),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
  idempotencyKey: z.string().trim().max(120).optional(),
  allowAdvanceOverpayment: z.boolean().optional(),
});

export const refundSchema = z.object({
  orderId: z.string().uuid("Order is required"),
  paymentId: z.string().uuid().optional().or(z.literal("")),
  amount: z.coerce.number().positive("Refund amount must be greater than zero"),
  paymentMethod: z.string().trim().min(1, "Payment method is required").max(80),
  referenceNumber: z.string().trim().max(100).optional().or(z.literal("")),
  reason: z.string().trim().min(2, "Reason is required").max(500),
  refundDate: z.string().min(1, "Refund date is required"),
});

export const expenseSchema = z.object({
  expenseDate: z.string().min(1, "Expense date is required"),
  categoryId: z.string().uuid("Expense category is required"),
  description: z.string().trim().min(2, "Description is required").max(300),
  amount: z.coerce.number().positive("Amount must be greater than zero"),
  fundingSource: z.enum(["BUSINESS_FUNDS", "PARTNER_FUNDS"]),
  paidByPartnerId: z.string().uuid().optional().or(z.literal("")),
  paymentMethod: z.string().trim().min(1, "Payment method is required").max(80),
  supplierId: z.string().uuid().optional().or(z.literal("")),
  orderId: z.string().uuid().optional().or(z.literal("")),
  isDirectOrderCost: z.boolean().default(false),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});

export const businessInvestmentSchema = z.object({
  investmentDate: z.string().min(1, "Investment date is required"),
  investmentType: z.string().trim().min(1, "Investment type is required").max(80),
  investorName: z.string().trim().min(1, "Investor / Source name is required").max(120),
  amount: z.coerce.number().positive("Amount must be greater than zero"),
  paymentMethod: z.string().trim().min(1, "Payment method is required").max(80),
  referenceNumber: z.string().trim().max(100).optional().or(z.literal("")),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});

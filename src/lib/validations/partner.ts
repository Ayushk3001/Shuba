import { z } from "zod";

export const partnerProfileUpdateSchema = z.object({
  partnerId: z.string().uuid(),
  name: z.string().trim().min(2, "Name is required").max(100),
  phone: z.string().trim().max(20).optional().or(z.literal("")),
  ownershipPercent: z.union([z.coerce.number().min(0).max(100), z.literal(""), z.null()]).optional(),
  profitSharePercent: z.union([z.coerce.number().min(0).max(100), z.literal(""), z.null()]).optional(),
});

export const partnerContributionSchema = z.object({
  partnerId: z.string().uuid("Partner is required"),
  contributionDate: z.string().min(1, "Contribution date is required"),
  amount: z.coerce.number().positive("Amount must be greater than zero"),
  contributionType: z.enum(["INITIAL_CAPITAL", "ADDITIONAL_CAPITAL", "OTHER_APPROVED"]),
  paymentMethod: z.enum(["UPI", "BANK_TRANSFER", "CASH", "OTHER"]),
  referenceNumber: z.string().trim().max(100).optional().or(z.literal("")),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});

export const partnerSettlementSchema = z.object({
  partnerId: z.string().uuid("Partner is required"),
  settlementDate: z.string().min(1, "Settlement date is required"),
  amount: z.coerce.number().positive("Amount must be greater than zero"),
  settlementType: z.enum(["WITHDRAWAL", "REIMBURSEMENT", "PROFIT_DISTRIBUTION", "OTHER"]),
  paymentMethod: z.enum(["UPI", "BANK_TRANSFER", "CASH", "OTHER"]),
  referenceNumber: z.string().trim().max(100).optional().or(z.literal("")),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});

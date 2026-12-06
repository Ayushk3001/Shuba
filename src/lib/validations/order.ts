import { z } from "zod";

export const orderItemInputSchema = z.object({
  productId: z.string().uuid("Select a valid product"),
  description: z.string().trim().max(300).optional().or(z.literal("")),
  quantity: z.coerce.number().positive("Quantity must be greater than 0"),
  unitSellingPrice: z.coerce.number().min(0, "Selling price cannot be negative"),
  discount: z.coerce.number().min(0, "Discount cannot be negative").default(0),
});

export const orderSchema = z.object({
  customerId: z.string().uuid("Customer is required"),
  assignedPartnerId: z.string().uuid().optional().or(z.literal("")),
  orderDate: z.string().min(1, "Order date is required"),
  expectedDeliveryDate: z.string().optional().or(z.literal("")),
  orderType: z.enum([
    "CORPORATE_GIFTING",
    "RETURN_GIFTS",
    "INDIVIDUAL_GIFTING",
    "CUSTOMIZED_HAMPERS",
    "OTHER",
  ]),
  priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).default("NORMAL"),
  description: z.string().trim().max(1000).optional().or(z.literal("")),
  deliveryAddress: z.string().trim().max(500).optional().or(z.literal("")),
  discount: z.coerce.number().min(0).default(0),
  deliveryCharge: z.coerce.number().min(0).default(0),
  otherCharges: z.coerce.number().min(0).default(0),
  directPackagingCost: z.coerce.number().min(0).default(0),
  directDeliveryCost: z.coerce.number().min(0).default(0),
  otherDirectCost: z.coerce.number().min(0).default(0),
  customizationNotes: z.string().trim().max(1000).optional().or(z.literal("")),
  packagingNotes: z.string().trim().max(1000).optional().or(z.literal("")),
  customerNotes: z.string().trim().max(1000).optional().or(z.literal("")),
  internalNotes: z.string().trim().max(1000).optional().or(z.literal("")),
  items: z.array(orderItemInputSchema).min(1, "At least one product item is required"),
});

export const orderStatusUpdateSchema = z.object({
  status: z.enum([
    "NEW",
    "CONFIRMED",
    "PREPARING",
    "READY_FOR_DISPATCH",
    "DISPATCHED",
    "DELIVERED",
    "CANCELLED",
  ]),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});

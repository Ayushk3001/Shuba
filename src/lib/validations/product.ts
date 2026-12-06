import { z } from "zod";

export const productSchema = z.object({
  name: z.string().trim().min(2, "Product name is required").max(150),
  sku: z.string().trim().min(2, "SKU is required").max(60),
  categoryId: z.string().uuid().optional().or(z.literal("")),
  description: z.string().trim().max(1000).optional().or(z.literal("")),
  sellingPrice: z.coerce.number().min(0, "Selling price cannot be negative"),
  currentUnitCost: z.coerce.number().min(0, "Unit cost cannot be negative"),
  imageUrl: z.string().trim().max(500).optional().or(z.literal("")),
  isActive: z.boolean().default(true),
  createInventoryItem: z.boolean().optional(),
  initialStock: z.coerce.number().min(0).optional(),
  minStockLevel: z.coerce.number().min(0).optional(),
  unitOfMeasure: z.string().trim().max(20).optional(),
});

export const inventoryItemSchema = z.object({
  name: z.string().trim().min(2, "Item name is required").max(150),
  sku: z.string().trim().min(2, "SKU is required").max(60),
  itemType: z.enum(["FINISHED_PRODUCT", "RAW_MATERIAL", "PACKAGING_SUPPLY"]),
  unitOfMeasure: z.string().trim().min(1, "Unit is required").max(20),
  minStockLevel: z.coerce.number().min(0, "Minimum stock cannot be negative"),
  purchaseCost: z.coerce.number().min(0, "Purchase cost cannot be negative"),
  supplierId: z.string().uuid().optional().or(z.literal("")),
  initialQty: z.coerce.number().min(0).optional(),
});

export const inventoryMovementSchema = z.object({
  inventoryItemId: z.string().uuid("Inventory item is required"),
  movementType: z.enum([
    "STOCK_IN",
    "STOCK_OUT",
    "ADJUSTMENT",
    "PURCHASE_ENTRY",
    "DAMAGED",
    "RETURN",
  ]),
  quantity: z.coerce.number().positive("Quantity must be greater than zero"),
  unitCost: z.coerce.number().min(0).optional(),
  reason: z.string().trim().min(2, "Reason is required").max(300),
  referenceType: z.string().trim().max(50).optional().or(z.literal("")),
  referenceId: z.string().trim().max(100).optional().or(z.literal("")),
  operationKey: z.string().trim().max(120).optional(),
});

export const supplierSchema = z.object({
  name: z.string().trim().min(2, "Supplier name is required").max(120),
  categoryId: z.string().uuid().optional().or(z.literal("")),
  phone: z.string().trim().max(20).optional().or(z.literal("")),
  email: z.string().trim().email("Invalid email").optional().or(z.literal("")),
  address: z.string().trim().max(400).optional().or(z.literal("")),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});

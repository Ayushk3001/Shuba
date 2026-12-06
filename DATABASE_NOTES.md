# Database Notes — Shubharambham Business Manager

## Schema Overview

All tables use UUID primary keys, `createdAt` / `updatedAt` timestamps, and `Decimal(12, 2)` (or `Decimal(12, 3)` for quantities) for precision. All business records are scoped to `businessId`.

### Core Entities
- `businesses` — Business settings (`currency`, `inventoryPolicy`).
- `users`, `sessions`, `login_attempts` — Three partner accounts, server-side session hashes, and login throttling state.
- `customers` — Customer profiles and archive flag (`isArchived`).
- `product_categories`, `products` — Product catalogue with `sellingPrice` and `currentUnitCost`.
- `suppliers`, `inventory_items`, `inventory_movements` — Finished products, raw materials, packaging supplies, and full movement audit trail with `operationKey` idempotency.
- `orders`, `order_items`, `order_status_history` — Orders with `unitCostSnapshot` on each `OrderItem` so future cost edits never alter historical profitability.
- `payments`, `refunds` — Customer payments and refunds with `idempotencyKey`.
- `expense_categories`, `expenses` — Business and partner-funded expenses with `isDirectOrderCost` flag.
- `partner_contributions`, `partner_settlements` — Capital and settlement ledgers.
- `attachments`, `audit_logs` — Document references and sensitive action audit trail.

## Financial Data Definitions

- **Net Order Revenue:** `Subtotal - Order Discount + Delivery Charge + Other Charges`
- **Direct Order Costs:** `Sum(Qty × Unit Cost Snapshot) + Direct Packaging Cost + Direct Delivery Cost + Other Direct Cost`
- **Order Contribution:** `Net Order Revenue - Direct Order Costs` (before allocated operating expenses)
- **Management P&L:**
  - `Net Revenue = Gross Sales (non-cancelled orders) - Discounts - Refunds + Other Business Income`
  - `Gross Profit = Net Revenue - Cost of Goods Sold (COGS & Direct Order Costs)`
  - `Operating Profit = Gross Profit - Operating Expenses` (excludes expenses where `isDirectOrderCost = true` to prevent double-counting)
  - Partner capital contributions and settlements are strictly excluded from Revenue and Expenses.

## Inventory Movement Rules

- `NEW` orders do not deduct stock.
- Moving past `NEW` applies the configured `inventoryPolicy`:
  - `DEDUCT_ON_CONFIRM`: deducts `availableQty` (`ORDER_DEDUCT`) and sets `stockState = DEDUCTED`.
  - `RESERVE_ON_CONFIRM`: moves `availableQty` to `reservedQty` (`RESERVE`) and finalizes on `DISPATCHED` / `DELIVERED`.
- `CANCELLED` releases reservations (`RELEASE`) or restores stock (`ORDER_RESTORE`) exactly once via unique `operationKey`.
- Editing a confirmed order adjusts stock/reservations by the quantity delta only.

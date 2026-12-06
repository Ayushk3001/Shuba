# Development Status — Shubharambham Business Manager

## Phase Summary

- **Phase 1 — Project Setup & Foundation:** Completed
  - Initialized Next.js 16 + TypeScript + Tailwind CSS v4 + Lucide + Recharts + Sonner + Prisma 6.
  - Configured brand palette (Deep Plum `#35182F`, Antique Gold `#C6A15B`, Off-white `#FAFAF9`).
  - Built responsive `AppShell` with desktop sidebar and mobile drawer.
- **Phase 2 — Database, Simple Authentication & Partner Accounts:** Completed
  - Designed and validated complete Prisma schema (`prisma/schema.prisma`) with UUID primary keys and `Decimal` monetary types.
  - Implemented username/password authentication (`bcryptjs` cost 12, HTTP-only session cookies, session rotation, DB-backed login throttling, generic error messages, password change, audit logging).
  - Created idempotent `scripts/provision-partners.ts` (no hardcoded production passwords).
- **Phase 3 — Core Business Modules:** Completed
  - Customers CRUD, duplicate detection, archive/restore, detail summary, CSV export.
  - Products catalogue + Inventory items, Suppliers, Stock movements, Low-stock alerts, transactional order stock deduction/reservation/release.
  - Orders CRUD, multi-item orders, historical cost snapshots, status workflow, duplicate, print, CSV export.
- **Phase 4 — Finance & Partner Management:** Completed
  - Customer payments (Advance/Partial/Final/Other Income), refunds, overpayment guard, idempotency keys.
  - Expenses with categories, receipt file upload (`/api/uploads`), partner-funded expense tracking, and `isDirectOrderCost` double-counting prevention.
  - Partner profiles (no assumed equal ownership/profit-sharing), capital contributions (separate from revenue), and manual settlements/reimbursements.
- **Phase 5 — Dashboard, Reports & Analytics:** Completed
  - Live database-backed Dashboard with 8 KPI cards, date range filters, Recharts visualizations, low-stock alerts, recent activity, and quick actions.
  - Reports & Analytics with Management P&L, order-wise contribution, inventory valuation, customer analytics, CSV exports, and print support.
- **Phase 6 — Testing, Hardening & Documentation:** Completed
  - Unit tests (`vitest`) for financial calculations, P&L, balances, password hashing, session hashing, CSV escaping, and INR formatting.
  - Production Next.js build verification.
  - Documented `README.md`, `DATABASE_NOTES.md`, and `DEVELOPMENT_STATUS.md`.

## Decisions & Deviations

- Used `bcryptjs` (work factor 12) instead of native `argon2` to ensure zero native C++ build friction on Windows while meeting Section 5.2 ("Argon2id preferably, or bcrypt with a suitably strong work factor").
- Used Prisma 6 (`^6.16.2`) for standard `DATABASE_URL` / `DIRECT_URL` migration ergonomics.

## Pending Operational Steps (Environment-Specific)

- Provision a PostgreSQL instance, set `DATABASE_URL` and `SESSION_SECRET` in `.env`, run `npx prisma migrate dev --name init`, and run `npm run provision` to create the 3 partner accounts.

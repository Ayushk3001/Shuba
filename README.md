# Shubharambham Business Manager

Internal business management web application for **Shubharambham** — a gifting, hampers, and return-gifts business operated by three partners.

## Technology Stack

- **Framework:** Next.js 16 (App Router, TypeScript)
- **UI & Styling:** React 19, Tailwind CSS v4, Lucide Icons, Recharts, Sonner
- **Backend & ORM:** Next.js Route Handlers & Server Components, Prisma ORM (`@prisma/client`)
- **Database:** PostgreSQL
- **Authentication:** Application-managed username/password with `bcryptjs` (cost 12), HTTP-only HMAC-SHA256 session cookies stored in PostgreSQL, and database-backed login throttling. No external auth providers or API keys.
- **Validation & Testing:** Zod, Vitest

## Modules Implemented

1. **Dashboard** (`/dashboard`) — Live KPI cards, date filters, monthly revenue/expense/profit charts, order status distribution, top-selling products, low-stock alerts, recent activity, and quick actions.
2. **Orders** (`/orders`, `/orders/[id]`) — Auto-generated order numbers (`SHB-YYYY-XXXX`), multi-item orders, historical unit cost snapshots, direct order costs, order contribution & margin, 7-stage status workflow with audit timeline, duplicate, print, and CSV export.
3. **Customers** (`/customers`, `/customers/[id]`) — Customer profiles, duplicate phone/email warning, repeat customer detection, archive/restore, purchase & outstanding payment summary, CSV export.
4. **Products & Inventory** (`/products`, `/inventory`) — Finished products, raw materials, packaging supplies, suppliers, stock movements (In, Out, Adjustment, Purchase Entry, Damaged, Return), low-stock alerts, and transactional order stock deduction/reservation/release.
5. **Finance & Expenses** (`/finance`) — Customer payments (Advance, Partial, Final, Other Income), refunds, categorized expenses, partner-funded expense tracking, receipt uploads, and double-counting prevention.
6. **Partners** (`/partners`) — Partner profiles (configurable ownership % and profit-share % without assuming equality), capital contributions (excluded from revenue), partner-funded expenses, and manual settlements/reimbursements.
7. **Reports & Analytics** (`/reports`) — Management P&L, order-wise contribution report, sales analytics, inventory valuation, customer analytics, CSV exports, and print-friendly layout.
8. **Settings & My Account** (`/settings`) — Business configuration, inventory policy (`DEDUCT_ON_CONFIRM` vs `RESERVE_ON_CONFIRM`), and self-service password change.

## Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env` and fill in your PostgreSQL connection string (`DATABASE_URL`, `DIRECT_URL`) and a strong random `SESSION_SECRET`:
   ```bash
   cp .env.example .env
   ```

3. **Run database migrations:**
   ```bash
   npx prisma migrate dev --name init
   ```

4. **Provision the three partner accounts:**
   Set `PARTNER_1_USERNAME`, `PARTNER_1_NAME`, `PARTNER_1_PASSWORD` (and `2`, `3`) in your environment or enter them interactively when prompted:
   ```bash
   npm run provision
   ```

5. **Run the application:**
   ```bash
   npm run dev
   ```

## Running Tests & Production Build

```bash
npm test
npm run build
```

## Deployment & Backups

- Deploy to Vercel or any Node.js host with a managed PostgreSQL database.
- Set `DATABASE_URL`, `DIRECT_URL`, `SESSION_SECRET` (64+ random hex chars), and `NODE_ENV=production` in production environment variables.
- Never commit `.env` or use `prisma migrate reset` on production; always apply migrations using `npx prisma migrate deploy`.
- Enable automated daily `pg_dump` / provider snapshots and test restoration periodically.

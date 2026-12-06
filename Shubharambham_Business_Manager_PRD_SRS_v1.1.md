# SHUBHARAMBHAM BUSINESS MANAGER
## Product Requirements Document (PRD) & Software Requirements Specification (SRS)

**Document version:** 1.1  
**Project:** Shubharambham Business Manager  
**Application type:** Internal business management web application  
**Business:** Shubharambham – gifting, hampers and return gifts  
**Users:** Three business partners  
**Platform:** Responsive web application (desktop, tablet and mobile)  
**Currency:** Indian Rupee (INR ₹)  
**Development environment:** Google Antigravity  
**Status:** Development specification

---

# 1. Project overview

## 1.1 Business context

Shubharambham is a small gifting and hamper business operated by three partners. Its activities include:

- Customized gift hampers.
- Corporate gifting.
- Return gifts for events and celebrations.
- Individual gifting orders.
- Customized gift products and packaging.

Business activities are currently managed through channels such as WhatsApp, Instagram and separate records. The objective is to bring day-to-day operations into one central application.

## 1.2 Product objective

Build a centralized internal system that enables all three partners to:

1. Manage customer orders and delivery progress.
2. Maintain customer information and order history.
3. Manage products, raw materials and inventory.
4. Record customer payments, income and expenses.
5. Calculate order-level and overall business profitability.
6. Track partner contributions, partner-funded expenses and settlements.
7. Review business performance through reports and analytics.

## 1.3 Product principles

- Build a real working application, not a static dashboard prototype.
- Keep the application simple and practical for a small business.
- All three partners have equal access initially.
- Avoid unnecessary integrations, subscriptions and external services.
- Do not introduce external API keys for core application functionality.
- Prioritize accurate financial records, data integrity and ease of use.
- Build incrementally and test each phase before proceeding.

---

# 2. Scope and modules

The first release includes these modules:

1. Dashboard
2. Orders
3. Customers
4. Products and Inventory
5. Finance and Expenses
6. Partner Management
7. Reports and Analytics
8. Basic Settings and User Account Management

Features such as WhatsApp API integration, payment gateway integration, customer portals and AI insights are explicitly outside the initial release.

---

# 3. Technology and architecture

Use the following stack unless the existing development environment provides a strong reason to make a documented change.

| Layer | Technology |
|---|---|
| Frontend | Next.js App Router |
| Language | TypeScript |
| UI | React |
| Styling | Tailwind CSS |
| Components | Shadcn UI |
| Icons | Lucide React |
| Backend | Next.js Server Actions / Route Handlers |
| Database | PostgreSQL |
| ORM | Prisma |
| Authentication | Simple application-managed username/password authentication |
| Charts | Recharts |
| Forms | React Hook Form + Zod |
| Notifications | Sonner |
| Deployment | Vercel or another suitable host |
| Version control | Git + GitHub |

## 3.1 Important architecture decision: no external authentication provider

Do not use Supabase Auth, Clerk, Firebase Authentication, Auth0 or another external identity provider.

Implement authentication directly in the application backend using PostgreSQL for the three predefined user accounts.

A hosted PostgreSQL provider such as Supabase may still be used as a database host, but do not use its authentication product.

## 3.2 API keys and external services

The core application must not depend on third-party API keys.

Do not add integrations that require API keys unless the user explicitly requests them later.

The application may require a database connection string and deployment environment variables. These are infrastructure credentials, not third-party authentication API keys. Keep them server-side in environment variables and never expose them in browser code or commit them to Git.

## 3.3 General technical requirements

- Use TypeScript throughout.
- Use modular, reusable components and services.
- Validate inputs on the server, not only in the browser.
- Use Prisma migrations for schema changes.
- Use database transactions for multi-step financial and inventory operations.
- Use fixed-precision decimal types for monetary values.
- Provide loading, empty, success and error states.
- Do not hardcode production dashboard figures.
- Avoid unnecessary packages and services.
- Document any deviation from this specification.

---

# 4. UI/UX and visual identity

## 4.1 Design direction

Create a clean, minimal, professional business dashboard. Avoid excessive gradients, decorative animations, crowded screens and unnecessary visual effects.

### Brand palette

| Purpose | Colour |
|---|---|
| Primary | Deep Plum `#35182F` |
| Accent | Antique Gold `#C6A15B` |
| Main background | Off-white `#FAFAF9` |
| Cards | White `#FFFFFF` |
| Main text | Charcoal `#252525` |
| Secondary text | Grey `#777777` |
| Borders | Light Grey `#E7E7E7` |

Use a predominantly white interface with subtle plum accents. Use gold sparingly for branding and important highlights.

## 4.2 Navigation

Desktop sidebar:

**Brand:** Shubharambham

**Main navigation**
1. Dashboard
2. Orders
3. Customers
4. Products & Inventory
5. Finance & Expenses
6. Partners
7. Reports & Analytics

**Other**
- Settings
- My Account
- Logout

On mobile, use a collapsible drawer or suitable compact navigation.

## 4.3 Shared interface requirements

- Search, filtering and sorting on record lists.
- Pagination where lists become large.
- Clear add, edit, view and archive actions.
- Confirmation before destructive actions.
- Status indicators.
- Responsive tables or mobile-friendly alternatives.
- INR formatting.
- Accessible labels and sensible keyboard navigation.
- Consistent date and number formatting.

---

# 5. Authentication and user management — simplified

## 5.1 Required login experience

Implement a basic login screen with only:

- Username
- Password
- Login button

There will be exactly three predefined partner accounts for the initial release.

Example usernames (illustrative only):
- `partner1`
- `partner2`
- `partner3`

The actual usernames and passwords must be configured by the business before production use. Do not invent or silently assign real partner identities or passwords.

## 5.2 Authentication requirements

1. Use username and password only.
2. No public registration.
3. No OTP.
4. No email verification.
5. No social login.
6. No forgot-password email workflow in the first release.
7. No external authentication provider.
8. No authentication API keys.
9. Provide logout.
10. Allow a logged-in partner to change their own password.
11. Store password hashes only; never store plaintext passwords.
12. Use Argon2id preferably, or bcrypt with a suitably strong work factor.
13. Use secure server-side sessions.
14. Store session identifiers in HTTP-only, Secure (in production), SameSite cookies.
15. Rotate session identifiers on login and invalidate sessions on logout.
16. Add basic login throttling/rate limiting to reduce password guessing.
17. Use generic login error messages that do not reveal whether a username exists.
18. Protect all application routes and all server-side data operations.

## 5.3 Initial account provisioning

Create a safe one-time setup method to provision the three partner accounts.

Preferred approach:
- Provide a documented server-side setup script or one-time command.
- Read initial usernames and passwords from secure environment variables or prompt for them securely.
- Hash passwords before saving them.
- Make the setup process idempotent or prevent accidental duplicate account creation.
- Do not include default production passwords in source code, seed files or documentation.
- Remove or disable any temporary setup endpoint after provisioning.

A development-only seed may create clearly labelled test accounts using non-production credentials. Never use those credentials in production.

## 5.4 Partner permissions

For the initial version, all three partners have equal access to business modules.

All three can:
- View and manage orders.
- View and manage customers.
- View and manage products and inventory.
- Record and view payments and expenses.
- View partner information and financial records.
- View reports and analytics.
- Change their own password.

Keep the permission model simple. Do not build a complex role hierarchy or approval workflow in the first release.

For sensitive financial corrections or settlement entries, maintain an audit trail showing who performed the action. Do not silently overwrite historical financial records.

---

# 6. Module 1 — Dashboard

The dashboard is the main landing page after login.

## 6.1 KPI cards

Display:
1. Total Orders.
2. Orders in Progress.
3. Completed Orders.
4. Net Revenue.
5. Total Expenses.
6. Net Business Profit.
7. Pending Customer Payments.
8. Low-stock Items.

## 6.2 Charts

Include:
- Monthly revenue.
- Monthly expenses.
- Monthly profit.
- Order status distribution.
- Top-selling products.

## 6.3 Date filters

Support:
- Today.
- This Week.
- This Month.
- Last Month.
- This Quarter.
- This Year.
- Custom Date Range.

## 6.4 Recent activity

Display recent:
- Orders created or updated.
- Payments recorded.
- Expenses recorded.
- Inventory movements.
- Low-stock alerts.

## 6.5 Quick actions

Provide shortcuts to:
- Create Order.
- Add Customer.
- Add Product.
- Record Expense.
- Record Payment.

All dashboard figures and charts must be calculated from real database records. If there is no data, show a useful empty state rather than fabricated figures.

---

# 7. Module 2 — Order Management

## 7.1 Order creation

Automatically generate a human-readable order number, while using a UUID as the database primary key.

### Basic information
- Order number.
- Customer.
- Order date.
- Expected delivery date.
- Order type.
- Priority.
- Order description.
- Assigned partner (optional).
- Delivery address.

### Order types
- Corporate Gifting.
- Return Gifts.
- Individual Gifting.
- Customized Hampers.
- Other.

### Order items

Allow multiple products per order. Each line item should include:
- Product.
- Description/customization, if needed.
- Quantity.
- Unit selling price.
- Unit cost snapshot at the time of order.
- Discount, if applicable.
- Line total.

### Additional costs and pricing
- Subtotal.
- Discount.
- Delivery charge.
- Other charges.
- Final order amount.
- Advance received.
- Remaining balance.

### Notes
- Customization instructions.
- Packaging requirements.
- Customer notes.
- Internal notes.

## 7.2 Order status workflow

Use these statuses:
1. New.
2. Confirmed.
3. Preparing.
4. Ready for Dispatch.
5. Dispatched.
6. Delivered.
7. Cancelled.

Record every status change with timestamp and user.

## 7.3 Order details page

Display:
- Order and customer information.
- Items and quantities.
- Selling prices and cost snapshots.
- Order amount.
- Direct costs.
- Profit estimate/actual profit, clearly labelled.
- Payment history.
- Outstanding balance.
- Status timeline.
- Notes.

## 7.4 Order list features

- Search by order number.
- Search by customer.
- Filter by status.
- Filter by order type.
- Filter by expected delivery date.
- Edit order.
- Cancel order.
- Duplicate order.
- Print order details.
- Export CSV.

## 7.5 Order calculations

Example:

- Selling price: ₹5,000
- Product and packaging cost: ₹2,800
- Delivery cost: ₹200
- Other direct costs: ₹100
- Total direct cost: ₹3,100
- Order profit before allocated operating expenses: ₹1,900
- Profit margin: 38%

Formulas:

`Net Order Revenue = Subtotal - Discounts + Applicable Charges`

Define whether delivery and other charges are revenue or pass-through amounts consistently and document that policy.

`Order Contribution = Net Order Revenue - Direct Order Costs`

`Order Margin = (Order Contribution / Net Order Revenue) × 100`

Use clear labels so that order contribution is not confused with final net business profit.

Store historical unit cost snapshots so that later product-cost changes do not rewrite historical order profitability.

Cancelled orders must not count as completed sales. Handle any payments received and refunds explicitly.

---

# 8. Module 3 — Customer Management

## 8.1 Customer fields

- Customer ID.
- Customer name.
- Phone number.
- Email address.
- Customer type.
- Billing address.
- Delivery address.
- City.
- State.
- PIN code.
- Notes.
- Date added.

Customer types:
- Individual.
- Corporate.
- Event Organizer.
- Other.

## 8.2 Customer details page

Display:
- Contact information.
- Total orders.
- Total completed purchase value.
- Outstanding payments.
- Completed orders.
- Order history.
- Last order date.

## 8.3 Features

- Add, view and edit customers.
- Search customers.
- Archive customers.
- View order history.
- Identify repeat customers.
- Export customer data.
- Warn about possible duplicates using phone number/email where available.

Do not permanently delete customers with linked financial or order history.

---

# 9. Module 4 — Products and Inventory

The system must support both finished products and raw materials.

## 9.1 Product catalogue

Fields:
- Product ID.
- Product name.
- Category.
- Description.
- SKU.
- Selling price.
- Current unit cost.
- Product image (optional).
- Active/inactive status.

Suggested categories:
- Gift Hampers.
- Packaging Materials.
- Chocolates.
- Decorative Items.
- Return Gifts.
- Customized Products.
- Other.

## 9.2 Inventory records

Track:
- Item name.
- SKU.
- Item type.
- Available quantity.
- Unit of measurement.
- Minimum stock level.
- Purchase cost.
- Supplier (optional).
- Last updated.

Support:
- Finished products.
- Raw materials.
- Packaging supplies.

## 9.3 Inventory operations

Provide:
- Stock In.
- Stock Out.
- Stock Adjustment.
- Purchase Entry.
- Damaged Stock.
- Return Entry.
- Stock Reservation/Release where needed.

Every stock movement must record:
- Item.
- Quantity.
- Movement type.
- Date.
- User.
- Reason.
- Related order or purchase reference, if applicable.

## 9.4 Order and inventory integration

Define a consistent inventory policy. Recommended initial behaviour:

- Creating a draft/new order does not deduct stock.
- Confirming an order reserves or deducts the required stock according to the configured policy.
- Dispatching an order finalizes the stock movement if using reservation.
- Cancelling an order releases reservations or restores stock exactly once.
- Editing a confirmed order adjusts the reservation/deduction by the difference only.
- Prevent duplicate stock movements on repeated requests.

Use database transactions and unique operation references to prevent double deductions.

For custom hampers or bundles, support manual component consumption initially. A full bill-of-materials/recipe system can be a later enhancement.

---

# 10. Module 5 — Finance and Expenses

This module must maintain accurate financial records.

## 10.1 Customer payments and income

Record:
- Customer payments.
- Advance payments.
- Final payments.
- Other business income.
- Refunds.

Fields:
- Transaction ID.
- Date.
- Amount.
- Payment method.
- Related order (optional for other income).
- Customer (where applicable).
- Reference number.
- Recorded by.
- Notes.

Payment methods:
- UPI.
- Bank Transfer.
- Cash.
- Other.

Support partial payments and multiple payments against one order.

Outstanding balance:

`Outstanding Balance = Amount Due - Valid Payments Applied`

Prevent overpayment unless explicitly recorded as an advance/credit with clear handling.

## 10.2 Expense management

Fields:
- Expense ID.
- Expense date.
- Category.
- Description.
- Amount.
- Paid by.
- Payment method.
- Supplier (optional).
- Related order (optional).
- Receipt/bill attachment (optional).
- Notes.

Suggested categories:
- Product Purchases.
- Packaging.
- Transportation.
- Delivery.
- Marketing.
- Software/Subscriptions.
- Miscellaneous.

Track whether the expense was paid from business funds or personally funded by a partner.

## 10.3 Financial reports

Provide:
- Daily income report.
- Monthly income report.
- Daily expense report.
- Monthly expense report.
- Order-wise contribution report.
- Monthly Profit & Loss.
- Outstanding payment report.
- Partner-funded expense report.

## 10.4 Profit and loss definitions

Use consistent accounting categories and avoid double-counting.

Suggested management-report structure:

`Net Revenue = Sales Revenue - Discounts - Refunds`

`Gross Profit = Net Revenue - Cost of Goods Sold`

`Operating Profit = Gross Profit - Operating Expenses`

If direct delivery or packaging costs are included in Cost of Goods Sold/direct costs, do not subtract the same expense again as an operating expense.

Clearly distinguish:
- Revenue earned.
- Cash received.
- Customer advances.
- Direct order costs.
- Cost of goods sold.
- Operating expenses.
- Partner capital contributions.
- Partner reimbursements.
- Partner withdrawals.
- Profit distributions.

A partner's capital contribution is not revenue. A customer advance is a cash receipt and should not automatically be treated as earned revenue. For the initial release, provide a clear management P&L and document the recognition assumptions; do not claim statutory accounting compliance.

---

# 11. Module 6 — Partner Management

## 11.1 Partner profiles

Maintain:
- Partner ID.
- Name.
- Username/account reference.
- Phone number (optional).
- Account status.
- Ownership percentage (optional/configurable).
- Date joined.

Do not assume ownership percentages are equal.

Do not assume ownership percentage and profit-sharing percentage are necessarily identical.

## 11.2 Partner contributions

Track:
- Partner.
- Contribution date.
- Amount.
- Payment method.
- Transaction reference.
- Notes.
- Contribution type: Initial Capital, Additional Capital, Other Approved Contribution.

Contributions must be separate from revenue.

## 11.3 Partner-funded expenses

When a partner pays a business expense using personal funds, record:
- Partner.
- Expense.
- Amount.
- Date.
- Related order.
- Reimbursement status.

Do not count the same cost twice when calculating business expenses.

## 11.4 Settlements

Allow the partners to record:
- Withdrawals.
- Reimbursements.
- Profit distributions.
- Other settlements.

Maintain transaction history and the partner who recorded the entry.

Do not automatically distribute profits or move money. Settlements are manual records in the first release.

## 11.5 Partner summary

Display:
- Total contributions.
- Partner-funded business expenses.
- Reimbursements pending.
- Amount withdrawn.
- Settlements received.
- Relevant balance/summary.

Label balances clearly and do not present them as bank balances.

---

# 12. Module 7 — Reports and Analytics

## 12.1 Sales analytics

- Total sales.
- Monthly sales.
- Sales by order type.
- Sales by customer.
- Sales by product.
- Average order value.

## 12.2 Financial analytics

- Net revenue.
- Direct costs.
- Operating expenses.
- Gross profit.
- Operating profit.
- Profit margin.
- Outstanding customer payments.

## 12.3 Inventory analytics

- Total items.
- Low-stock items.
- Inventory movements.
- Purchase history.
- Stock valuation using a documented valuation method.

## 12.4 Customer analytics

- Total customers.
- Repeat customers.
- Highest-value customers.
- New customers per month.

## 12.5 Export

Provide CSV export and print-friendly reports. PDF generation may be added if it can be implemented without introducing unnecessary paid services or API keys.

All reports must support date-range filtering and must reconcile with the underlying records.

---

# 13. Database architecture

Use PostgreSQL and Prisma.

Suggested entities/tables:

| Table | Purpose |
|---|---|
| businesses | Workspace/business record |
| users | Three application user accounts and password hashes |
| customers | Customer records |
| products | Product catalogue |
| product_categories | Product categories |
| inventory_items | Stock records |
| inventory_movements | Stock movement history |
| suppliers | Supplier records |
| orders | Main order records |
| order_items | Products within orders |
| order_status_history | Order status changes |
| payments | Customer payment records |
| refunds | Refund records |
| expenses | Business expenses |
| expense_categories | Expense categories |
| partner_contributions | Partner capital contributions |
| partner_settlements | Partner settlements |
| attachments | Receipt/document references |
| audit_logs | Important activity history |

## 13.1 Data design requirements

- Use UUID primary keys.
- Use foreign keys and appropriate indexes.
- Add `createdAt` and `updatedAt` timestamps.
- Use `Decimal`/fixed precision for monetary values, never floating point.
- Use database transactions for financial and inventory operations.
- Preserve historical order item cost snapshots.
- Use archive/soft-delete behaviour where records have linked history.
- Keep audit history for important financial and operational actions.
- Associate business records with a business/workspace ID for future extensibility, even though the first release manages one business.

## 13.2 Data integrity

- Prevent duplicate payment application.
- Prevent duplicate stock deductions.
- Do not silently overwrite or delete financial history.
- Use reversal/refund/adjustment records for corrections where appropriate.
- Ensure dashboard and reports derive from the same underlying business records.
- Validate all totals on the server.

---

# 14. Security and privacy

Even with simple login, the application must be secure.

Implement:
- Secure password hashing with Argon2id or bcrypt.
- Server-side authentication and authorization.
- HTTP-only session cookies.
- Secure cookie settings in production.
- CSRF protection appropriate to the chosen session/action architecture.
- Login throttling.
- Input validation and output escaping.
- Secure file upload validation and access controls.
- Environment variable protection.
- Database backups.
- Audit logging.
- No public access to business records.

Do not expose database credentials, password hashes, session secrets or private configuration to the browser.

Do not commit `.env` files.

Do not use a hardcoded universal password or a default production password.

---

# 15. Testing requirements

Create automated tests for critical business logic and workflows.

## 15.1 Order tests

- Create an order.
- Add multiple products.
- Change quantities.
- Edit an order.
- Change order status.
- Cancel an order.
- Calculate order totals and contribution.
- Verify historical cost snapshots.

## 15.2 Payment tests

- Record full payment.
- Record partial payment.
- Record multiple payments.
- Calculate outstanding balance.
- Record refund.
- Reject invalid or duplicate payment operations.

## 15.3 Inventory tests

- Add stock.
- Deduct stock.
- Adjust stock.
- Reserve stock.
- Release stock after cancellation.
- Edit a confirmed order.
- Prevent duplicate stock movements.
- Trigger low-stock alerts.

## 15.4 Financial tests

- Record an expense.
- Record a partner-funded expense.
- Record capital contribution.
- Record reimbursement.
- Calculate monthly P&L.
- Verify no expense double-counting.
- Verify partner contributions are not revenue.

## 15.5 Authentication tests

- Valid login.
- Invalid login.
- Logout.
- Session expiry.
- Password change.
- Unauthorized route access.
- Login throttling.
- Session invalidation.

## 15.6 UI tests

- Desktop layout.
- Mobile layout.
- Forms and validation.
- Search and filters.
- Empty states.
- Error states.
- CSV exports.

---

# 16. Development phases

Complete the following phases sequentially. Do not skip testing or move on while critical defects remain.

## Phase 1 — Project setup and foundation

Tasks:
1. Inspect the workspace and available tools.
2. Initialize Next.js with TypeScript.
3. Configure Tailwind CSS and Shadcn UI.
4. Install Lucide icons and required libraries.
5. Establish folder structure.
6. Configure environment variables.
7. Set up PostgreSQL.
8. Configure Prisma.
9. Create the initial database connection.
10. Build the application shell.
11. Build sidebar and top navigation.
12. Create responsive layout.
13. Build dashboard structure with empty states.
14. Configure Git and README.

Deliverables:
- Running Next.js application.
- Connected PostgreSQL database.
- Prisma setup.
- Responsive navigation and layout.
- Initial dashboard shell.

Acceptance criteria:
- Application runs locally.
- Database connection succeeds.
- Navigation works.
- Desktop and mobile layouts render correctly.
- No critical console or build errors.

## Phase 2 — Database, simple authentication and partner accounts

Tasks:
1. Finalize Prisma schema.
2. Create and run migrations.
3. Implement application-managed username/password authentication.
4. Implement secure password hashing.
5. Implement secure server-side sessions.
6. Create one-time account provisioning script.
7. Provision three partner accounts using business-provided credentials.
8. Implement login and logout.
9. Implement password change.
10. Protect all application routes and server operations.
11. Add login throttling.
12. Implement basic audit logging.

Deliverables:
- Database schema.
- Three working partner accounts.
- Simple login screen.
- Secure sessions.
- Protected application.

Acceptance criteria:
- Only provisioned partners can log in.
- No public registration exists.
- No external authentication provider or auth API key is used.
- Passwords are stored as hashes.
- All three partners have equal access initially.
- Logout invalidates the session.

## Phase 3 — Core business modules

Tasks:
1. Customer management.
2. Product catalogue.
3. Inventory management.
4. Supplier records (basic).
5. Order creation.
6. Multiple items per order.
7. Order editing.
8. Order status workflow.
9. Order history.
10. Customer order history.
11. Inventory movement history.
12. Low-stock alerts.
13. Inventory reservation/deduction and release rules.

Deliverables:
- Functional customers module.
- Functional products and inventory module.
- Functional order management.

Acceptance criteria:
- Users can create, view and edit records.
- Multiple products can be added to an order.
- Totals are calculated correctly.
- Inventory movements are traceable.
- Cancellation and order edits do not cause incorrect stock changes.

## Phase 4 — Finance and partner management

Tasks:
1. Customer payment management.
2. Partial payments.
3. Refund records.
4. Expense management.
5. Receipt attachments.
6. Direct order cost tracking.
7. Order-level profit/contribution calculation.
8. Income and expense reports.
9. Partner contributions.
10. Partner-funded expenses.
11. Reimbursements and settlements.
12. Business-level management P&L.

Deliverables:
- Functional finance module.
- Order profitability.
- Partner financial records.
- Reconciled management reports.

Acceptance criteria:
- Partial payments and outstanding balances work.
- Expenses are categorized.
- No double-counting occurs.
- Contributions are excluded from revenue.
- Financial corrections preserve transaction history.
- Calculations pass automated tests.

## Phase 5 — Dashboard, reports and analytics

Tasks:
1. Connect dashboard KPI cards to database queries.
2. Implement revenue charts.
3. Implement expense charts.
4. Implement profit charts.
5. Implement order analytics.
6. Implement customer analytics.
7. Implement inventory analytics.
8. Implement partner summaries.
9. Add date filters.
10. Add CSV export.
11. Add print-friendly reports.

Deliverables:
- Live dashboard.
- Reports and analytics.
- Export functionality.

Acceptance criteria:
- Dashboard uses real records.
- Filters work correctly.
- Reports reconcile with underlying data.
- Charts update when records change.
- Exported data matches the selected filters.

## Phase 6 — Testing, hardening and deployment

Tasks:
1. Run unit tests.
2. Run integration tests.
3. Test all CRUD workflows.
4. Test authentication and sessions.
5. Test financial calculations.
6. Test inventory workflows.
7. Test partner records.
8. Test reports and exports.
9. Test mobile responsiveness.
10. Review security configuration.
11. Fix critical and high-priority bugs.
12. Configure production environment.
13. Apply production database migrations.
14. Provision the three partner accounts securely.
15. Deploy the application.
16. Document backup and recovery procedures.
17. Prepare a short partner user guide.

Deliverables:
- Tested production application.
- Deployment documentation.
- Database migration history.
- Three working partner accounts.
- User guide.

Acceptance criteria:
- All critical workflows pass.
- No critical security issues remain.
- Financial calculations are verified.
- Data persists in production.
- All three partners can use the application.
- Application works on desktop and mobile.

---

# 17. Suggested project structure

Adapt as necessary while preserving modularity.

```text
shubharambham-business-manager/
├── prisma/
│   ├── schema.prisma
│   └── migrations/
├── public/
│   ├── logo/
│   └── images/
├── src/
│   ├── app/
│   │   ├── (auth)/
│   │   │   └── login/
│   │   ├── (dashboard)/
│   │   │   ├── dashboard/
│   │   │   ├── orders/
│   │   │   ├── customers/
│   │   │   ├── products/
│   │   │   ├── inventory/
│   │   │   ├── finance/
│   │   │   ├── partners/
│   │   │   ├── reports/
│   │   │   └── settings/
│   │   └── api/
│   ├── components/
│   │   ├── ui/
│   │   ├── layout/
│   │   ├── dashboard/
│   │   ├── orders/
│   │   ├── customers/
│   │   ├── inventory/
│   │   ├── finance/
│   │   └── reports/
│   ├── lib/
│   │   ├── prisma.ts
│   │   ├── auth/
│   │   ├── validations/
│   │   └── utils/
│   ├── services/
│   │   ├── order.service.ts
│   │   ├── inventory.service.ts
│   │   ├── finance.service.ts
│   │   ├── customer.service.ts
│   │   └── partner.service.ts
│   └── types/
├── scripts/
│   └── provision-partners.ts
├── tests/
├── .env.example
├── DEVELOPMENT_STATUS.md
├── README.md
├── package.json
└── tsconfig.json
```

---

# 18. Future enhancements — not part of the first release

Keep the architecture extensible, but do not spend time implementing these until the core application is stable:

1. WhatsApp Business API integration.
2. Automatic order notifications.
3. Invoice and quotation generation.
4. GST-ready invoice support.
5. Supplier purchase orders.
6. QR-based inventory management.
7. Customer order tracking portal.
8. Payment gateway integration.
9. Automated payment reminders.
10. AI-powered business insights.
11. Sales forecasting.
12. Multi-branch management.
13. Advanced inventory recipes/bill of materials.

These enhancements may require external services or API keys. Ask for explicit approval before introducing them.

---

# 19. Environment and deployment requirements

Create `.env.example` with placeholder names only. The exact variables depend on the chosen database and session implementation.

Possible variables:

```env
DATABASE_URL=
DIRECT_URL=
SESSION_SECRET=
NODE_ENV=
```

Requirements:
- Never put actual credentials in `.env.example`.
- Never commit `.env`.
- Keep all secrets server-side.
- Use a strong, randomly generated session secret in production.
- Use secure production database credentials.
- Use HTTPS in production.
- Configure database backups and test recovery.
- Apply migrations deliberately; do not reset a production database.
- Do not expose database ports publicly unless required and properly secured.

No external authentication API keys are required. The database connection and session secret are still required infrastructure secrets.

---

# 20. Required documentation

Maintain these files during development:

## README.md
Include:
- Project overview.
- Technology stack.
- Local setup instructions.
- Environment configuration.
- Database setup and migrations.
- How to run the application.
- How to run tests.
- Deployment instructions.

## DEVELOPMENT_STATUS.md
Update after every phase with:
- Completed tasks.
- Pending tasks.
- Tests run and results.
- Known issues.
- Important decisions.
- Next steps.

## DATABASE_NOTES.md
Document:
- Schema overview.
- Relationships.
- Financial data definitions.
- Inventory movement rules.
- Migration notes.

---

# 21. Definition of done

The project is complete only when:

1. All six development phases are implemented.
2. All seven main business modules are functional.
3. Three partner accounts can log in securely.
4. Authentication uses only simple username/password credentials managed by the application.
5. No external authentication provider or authentication API key is required.
6. Business records persist in PostgreSQL.
7. Orders and customer records work correctly.
8. Inventory updates and reversals work correctly.
9. Payments, expenses and balances are accurate.
10. Order-level profitability and business P&L pass tests.
11. Partner contributions and settlements are tracked separately from revenue.
12. Reports reflect actual business records.
13. CSV exports work.
14. The application is responsive.
15. Production deployment and backup procedures are documented.

---

# 22. Master instruction for Google Antigravity

Act as the lead software architect and full-stack developer responsible for building the Shubharambham Business Manager.

Read this entire document before making changes.

Build a complete, functional, maintainable internal business management application for three partners.

**Start with Phase 1 and proceed sequentially.**

At the beginning:
1. Inspect the current workspace and development environment.
2. Check whether an existing project must be preserved.
3. Summarize the implementation plan.
4. Identify any missing business decisions that genuinely block implementation.
5. Start Phase 1.

For every phase:
1. Plan the work.
2. Implement the required features.
3. Run the application and relevant tests.
4. Fix errors before declaring the phase complete.
5. Update `DEVELOPMENT_STATUS.md`.
6. Summarize what works and what remains.

Important constraints:

- Do not build only a static UI.
- Do not use fake production metrics.
- Do not introduce external authentication providers.
- Keep authentication to three predefined username/password accounts.
- Do not add OTP, email verification, social login or public registration.
- Do not require external API keys for core functionality.
- Do not store plaintext passwords.
- Do not expose secrets in frontend code.
- Do not invent partner names, passwords, ownership percentages or profit-sharing rules.
- All three partners have equal application access initially.
- Do not assume equal ownership or equal profit sharing.
- Do not silently delete or overwrite financial history.
- Do not double-count costs.
- Use database transactions for financial and inventory operations.
- Ask the user when a business or accounting rule is genuinely unclear.
- Do not deploy with test credentials or fake configuration.

The finished application must be a real, secure and usable business management system—not a design prototype.

**Begin with Phase 1.**

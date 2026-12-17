# RestroFlow - Smart Restaurant Management & Billing System

A full-stack restaurant POS and management platform: take orders on a visual POS, track tables, manage the menu and inventory, generate GST invoices with PDF export, collect payments, and analyse sales - all backed by a real MySQL database.

Built as a complete, working product (not a mock): every page is wired to the REST API, every number on the dashboard comes from database records, and the whole stack runs locally with seeded demo data.

---

## Table of contents

1. [Demo credentials](#demo-credentials)
2. [Feature highlights](#feature-highlights)
3. [Tech stack](#tech-stack)
4. [Architecture](#architecture)
5. [Database design](#database-design)
6. [Billing rules](#billing-rules)
7. [Screenshots](#screenshots)
8. [Getting started](#getting-started)
9. [Environment configuration](#environment-configuration)
10. [API reference](#api-reference)
11. [Testing & QA](#testing--qa)
12. [Deployment](#deployment)
13. [Project structure](#project-structure)
14. [Design decisions (interview notes)](#design-decisions-interview-notes)
15. [Known limitations](#known-limitations)

---

## Demo credentials

Seeded automatically on an empty database:

| Role  | Email                   | Password   |
| ----- | ----------------------- | ---------- |
| Admin | `admin@restroflow.com`  | `Admin@123` |
| Staff | `staff@restroflow.com`  | `Staff@123` |

- **ADMIN** has full access: dashboard, POS, orders, tables, menu, invoices, payments, customers, inventory, reports, employees, settings.
- **STAFF** runs the floor: dashboard, POS, orders, tables, menu (read-only), invoices, payments, customers. Admin-only pages are hidden in the navigation *and* protected on the server (403).

---

## Feature highlights

**Operations**

- POS order taking: pick a table, browse dishes, adjust quantities, add per-item instructions, apply a discount, live quote, confirm.
- Order lifecycle: `PENDING -> CONFIRMED -> PREPARING -> READY -> COMPLETED` (or `CANCELLED`), with backend-enforced rules (a table cannot hold two active orders; an order cannot be completed before it is paid).
- Table management with `AVAILABLE / OCCUPIED / RESERVED / CLEANING` states, auto-occupied when an order starts and released when it is paid.

**Billing & payments**

- GST invoice generated from the order, numbered `RF-INV-yyyyMMdd-0001` (prefix configurable).
- Tax applied exactly once on the discounted amount, `BigDecimal` everywhere, half-up rounding to paise.
- Professional invoice preview, print stylesheet, PDF download (OpenPDF), amount in words.
- Payments in Cash / UPI / Credit Card / Debit Card with reference and notes; duplicate payment blocked (409).

**Back office**

- Menu & categories CRUD, availability flags, veg/non-veg, image upload, recipe mapping.
- Inventory: ingredients with minimum stock, low-stock alerts, purchase/wastage/adjustment transactions, negative stock prevented, automatic deduction when an order is confirmed.
- Customers with order history and spend totals.
- Reports: daily/weekly/monthly revenue, tax, discounts, best sellers, category revenue, payment mix, order status; CSV export and print view.
- Dashboard KPIs and 7 charts, all computed from database records.
- Employees & roles, restaurant settings (name, contact, GST %, currency, invoice prefix, logo).

**Quality**

- JWT auth (jjwt), BCrypt hashing, role-based route guards, DTO-only API surface, Bean Validation, global exception handler with a stable error shape.
- 14 JUnit tests + 4 browser end-to-end suites (~235 assertions) + an 85-check API verification script.
- Responsive layout down to 390 px; seen in the screenshots.

---

## Tech stack

| Layer    | Technology |
| -------- | ---------- |
| Frontend | React 18, Vite 6, JavaScript, Tailwind CSS 3, Lucide React, React Router 6, Axios, Recharts |
| Backend  | Java 21, Spring Boot 3.5, Spring Web, Spring Data JPA, Spring Security, Spring Validation, Lombok, jjwt, OpenPDF, springdoc-openapi |
| Database | MySQL 8 |
| Tooling  | Maven 3.9, npm, Playwright (QA scripts), Git |

---

## Architecture

```
React (Vite)  --Axios/JWT-->  Spring Boot REST API  --JPA/Hibernate-->  MySQL 8
    |                              |
 Tailwind UI                   Service layer (billing, inventory, orders...)
 Contexts: Auth, Toast,        Security: JWT filter, BCrypt, role rules
 Confirm, Restaurant
```

```mermaid
flowchart LR
    A[React SPA<br/>Vercel-ready] -->|HTTPS JSON + JWT| B[Spring Boot API<br/>Dockerfile / Render]
    B -->|JPA / HikariCP| C[(MySQL 8)]
    B --> D[Local uploads<br/>menu images / logo]
```

Backend layering: `controller -> service -> repository -> entity`, with `dto` records at the boundary, `mapper` for entity-to-DTO conversion, `exception` for the global handler, `security` for JWT, `config` for CORS/OpenAPI/seeding.

---

## Database design

14 JPA entities (`BaseEntity` supplies `id`, `created_at`, `updated_at`):

| Entity | Purpose |
| ------ | ------- |
| `User` | Admin/staff accounts, BCrypt passwords, roles |
| `RestaurantTable` | Table number, seats, status, active order link |
| `Category` | Menu sections |
| `MenuItem` | Dishes with price, availability, image, diet flag |
| `Customer` | Name, phone, email, notes |
| `RestaurantOrder` | Order header: table, customer, status, totals, creator |
| `OrderItem` | Order lines: menu item, qty, unit price, line total |
| `Invoice` | One per order, immutable totals snapshot, GST rate, payment status |
| `Payment` | One per paid invoice: method, amount, reference, payer |
| `Ingredient` | Stock item with unit, minimum, price, supplier |
| `InventoryTransaction` | PURCHASE / USAGE / WASTAGE / ADJUSTMENT audit trail |
| `Recipe` | Links a menu item to a set of ingredients |
| `RecipeIngredient` | Quantity of one ingredient in a recipe |
| `RestaurantSettings` | Single row: name, address, contact, GST %, currency, prefix, logo |

```mermaid
erDiagram
    USERS ||--o{ ORDERS : "created_by"
    USERS ||--o{ PAYMENTS : "recorded_by"
    USERS ||--o{ INVENTORY_TRANSACTIONS : "created_by"
    CUSTOMERS ||--o{ ORDERS : places
    RESTAURANT_TABLES ||--o{ ORDERS : hosts
    CATEGORIES ||--o{ MENU_ITEMS : groups
    ORDERS ||--|{ ORDER_ITEMS : contains
    MENU_ITEMS ||--o{ ORDER_ITEMS : sold_as
    ORDERS ||--o| INVOICES : billed_as
    INVOICES ||--o| PAYMENTS : settled_by
    MENU_ITEMS ||--o| RECIPES : uses
    RECIPES ||--|{ RECIPE_INGREDIENTS : needs
    INGREDIENTS ||--o{ RECIPE_INGREDIENTS : part_of
    INGREDIENTS ||--o{ INVENTORY_TRANSACTIONS : moves
```

Indexes and unique constraints include unique invoice-per-order, unique payment-per-invoice, unique table numbers, order/invoice number uniqueness and indexes on payment date/method, order status/date and ingredient names.

---

## Billing rules

```
subtotal        = sum(unitPrice * quantity)
discount        = flat amount (percentage presets or custom, capped at subtotal)
taxable         = subtotal - discount
GST             = taxable * rate / 100          (one pass, half-up to 2 dp)
grand total     = taxable + GST
```

The GST rate comes from `RestaurantSettings` (seeded at 5%, editable in Settings) and is snapshotted onto each invoice, so changing the rate never rewrites historical bills. The same pure calculator (`BillingCalculator`) is used for the POS quote, order totals and invoice totals - one source of truth, no double taxation.

---

## Screenshots

| | |
| --- | --- |
| ![Login](screenshots/01-login.png) **Login** | ![Dashboard](screenshots/02-dashboard.png) **Dashboard** |
| ![POS](screenshots/03-pos.png) **POS order taking** | ![Orders](screenshots/04-orders.png) **Orders** |
| ![Order detail](screenshots/05-order-detail.png) **Order detail** | ![Tables](screenshots/06-tables.png) **Tables** |
| ![Menu](screenshots/07-menu.png) **Menu** | ![Billing](screenshots/08-billing.png) **Invoices** |
| ![Invoice](screenshots/09-invoice-detail.png) **Invoice preview** | ![Payments](screenshots/10-payments.png) **Payments** |
| ![Customers](screenshots/11-customers.png) **Customers** | ![Inventory](screenshots/12-inventory.png) **Inventory** |
| ![Reports](screenshots/13-reports.png) **Reports** | ![Employees](screenshots/14-employees.png) **Employees** |
| ![Settings](screenshots/15-settings.png) **Settings** | ![Mobile](screenshots/16-mobile-dashboard.png) **Mobile dashboard** |

Also included: [`screenshots/17-mobile-pos.png`](screenshots/17-mobile-pos.png) (mobile POS).

---

## Getting started

### Prerequisites

- Java 21+ and Maven 3.9+
- Node.js 20+ and npm
- MySQL 8 (local service, Docker, or managed)

### 1. Database

```sql
CREATE DATABASE restroflow CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'restroflow'@'%' IDENTIFIED BY 'restroflow';
GRANT ALL PRIVILEGES ON restroflow.* TO 'restroflow'@'%';
FLUSH PRIVILEGES;
```

### 2. Backend

```bash
cd backend
# defaults to jdbc:mysql://localhost:3306/restroflow, root/restroflow
mvn spring-boot:run
```

The first start creates the schema (`ddl-auto=update`) and seeds demo data when the database is empty: 12 tables, 6 categories, 25 dishes, 10 customers, 8 ingredients, 270 historical orders with invoices and payments. API on `http://localhost:8080`, Swagger UI at `http://localhost:8080/swagger-ui.html`, health at `http://localhost:8080/api/health`.

### 3. Frontend

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173
```

The client defaults to `http://localhost:8080/api`; set `VITE_API_URL` to override (see `frontend/.env.example`).

### 4. Sign in

Open `http://localhost:5173` and use the [demo credentials](#demo-credentials).

---

## Environment configuration

**Backend** (copy `backend/.env.example`; all have safe defaults):

| Variable | Default | Purpose |
| -------- | ------- | ------- |
| `DB_URL` | `jdbc:mysql://localhost:3307/restroflow?...` | JDBC URL. **Note:** the default points at port 3307 because this machine runs an isolated MySQL there; use `3306` for a standard install. |
| `DB_USERNAME` / `DB_PASSWORD` | `root` / `restroflow` | Database credentials |
| `DDL_AUTO` | `update` | Hibernate schema mode (`validate` in production once stable) |
| `JWT_SECRET` | dev-only default | HS256 key, **>= 32 bytes**; must be set in production |
| `JWT_EXPIRATION_MS` | `28800000` (8 h) | Token lifetime |
| `CORS_ALLOWED_ORIGINS` | localhost origins | Comma-separated frontend origins |
| `UPLOAD_DIR` | `uploads` | Where menu images / logo are stored |
| `SEED_DEMO_DATA` | `true` | Seed demo data on an empty DB |
| `ADMIN_NAME` / `ADMIN_EMAIL` / `ADMIN_PASSWORD` | demo admin | Bootstrap admin account |
| `PORT` | `8080` | HTTP port |

**Frontend:**

| Variable | Default | Purpose |
| -------- | ------- | ------- |
| `VITE_API_URL` | `http://localhost:8080/api` | API base URL (must end with `/api`) |

Secrets never reach the browser: only `VITE_API_URL` is embedded in the bundle.

---

## API reference

Base path `/api`. All endpoints except `health`, `public/settings` and `auth/login` require `Authorization: Bearer <JWT>`.

| Area | Endpoints |
| ---- | --------- |
| Auth | `POST /auth/login`, `GET /auth/me`, `POST /auth/logout` |
| Public | `GET /health`, `GET /public/settings` |
| Dashboard | `GET /dashboard?from&to` |
| Tables | `GET /tables`, `POST /tables`, `PUT /tables/{id}`, `PATCH /tables/{id}/status`, `DELETE /tables/{id}` |
| Categories | `GET /categories`, `POST /categories`, `PUT /categories/{id}`, `DELETE /categories/{id}` |
| Menu items | `GET /menu-items`, `POST /menu-items`, `GET/PUT/DELETE /menu-items/{id}`, `POST /menu-items/upload-image`, `GET/PUT /menu-items/{id}/recipe` |
| Customers | `GET /customers?search`, `POST /customers`, `GET/PUT/DELETE /customers/{id}` |
| Orders | `POST /orders/quote`, `POST /orders`, `GET /orders?search&status&page&size`, `GET /orders/{id}`, `PATCH /orders/{id}/status` |
| Invoices | `POST /invoices`, `GET /invoices?search&status&page&size`, `GET /invoices/{id}`, `GET /invoices/{id}/pdf`, `POST /invoices/{id}/payment` |
| Payments | `GET /payments?method&from&to&search&page&size`, `GET /payments/summary?from&to` |
| Inventory (admin) | `GET/POST /inventory/ingredients`, `PUT/DELETE /inventory/ingredients/{id}`, `POST /inventory/ingredients/{id}/adjust`, `GET /inventory/ingredients/{id}/transactions`, `GET /inventory/transactions` |
| Reports (admin) | `GET /reports?from&to` |
| Users (admin) | `GET /users`, `POST /users`, `PUT /users/{id}` |
| Settings | `GET /settings`, `PUT /settings` (admin), `POST /settings/logo` (admin) |

Error shape (all failures):

```json
{
  "timestamp": "...", "status": 409, "error": "Conflict",
  "message": "This invoice has already been paid",
  "path": "/api/invoices/12/payment",
  "fieldErrors": [{ "field": "amount", "message": "must be greater than 0" }]
}
```

List endpoints return `{ content, page, size, totalElements, totalPages }`.

---

## Testing & QA

**Backend unit tests** (`mvn test`) - 14 tests, all passing:

- `BillingCalculatorTest` (7): line totals, discount + single-pass GST, no double tax, half-up rounding, null handling, invalid input rejection.
- `JwtServiceTest` (3): token subject/validity, rejection of tampered/foreign tokens, weak-secret guard.
- `AnalyticsSupportTest` (4): daily/monthly bucketing, payment aggregation, cancelled-order exclusion, rounding.

**Browser end-to-end suites** (Playwright against the running stack; scripts in [`qa/e2e`](qa/e2e)):

| Suite | Coverage | Result |
| ----- | -------- | ------ |
| `smoke.mjs` | 27 routes as admin + staff, RBAC walls, 404, mobile overflow | clean |
| `flow-pos.mjs` | POS -> order -> kitchen -> invoice -> UPI payment -> PDF -> billing/payments lists | 66 passed |
| `flow-admin.mjs` | Customers, inventory, recipes/stock movement, reports + CSV + print, employees, settings (GST/currency/logo) | 95 passed |
| `flow-staff-mobile.mjs` | Staff RBAC, read-only menu, staff cash sale, deactivated-login lockout, 390 px layout, cart & nav drawers | 47 passed |

API-level verification (auth, validation, pagination, business rules) was also exercised with an 85-check script during development.

---

## Deployment

Deployment configuration is included, but **no public deployment has been performed yet** - no hosting accounts or database were available in this environment. The project is ready for it:

1. **Database** - create a managed MySQL 8 instance (Railway, Aiven, PlanetScale, Render MySQL...). Run the `CREATE DATABASE` snippet above.
2. **Backend** - deploy `backend/` to Render (Docker, see [`backend/Dockerfile`](backend/Dockerfile) and [`backend/render.yaml`](backend/render.yaml)) or any Java host. Set the env vars from `backend/.env.example`, especially `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET` (32+ bytes), `CORS_ALLOWED_ORIGINS` and `DDL_AUTO`.
3. **Frontend** - import `frontend/` into Vercel (`vercel.json` handles SPA rewrites). Set `VITE_API_URL=https://<backend-host>/api`, then deploy.
4. **Verify** - open the production URL, sign in with the demo credentials, place an order and confirm the invoice PDF downloads.
5. Update this README with the live URLs once they exist.

> Ephemeral backends (free tiers) lose uploaded images on redeploy because files live on local disk; point `UPLOAD_DIR` at a persistent volume or swap in object storage for production.

---

## Project structure

```
RestroFlow/
├── backend/
│   ├── src/main/java/com/restroflow/
│   │   ├── config/        # CORS, security, OpenAPI, data seeding
│   │   ├── controller/    # thin REST controllers
│   │   ├── dto/           # request/response records per feature
│   │   ├── entity/        # 14 JPA entities
│   │   ├── enums/         # roles, statuses, payment methods...
│   │   ├── exception/     # ApiException + global handler
│   │   ├── mapper/        # entity -> DTO conversion
│   │   ├── repository/    # Spring Data JPA repositories
│   │   ├── security/      # JWT service/filter, principals
│   │   ├── service/       # business logic (billing, orders, inventory...)
│   │   └── utils/         # analytics aggregation helpers
│   ├── src/main/resources/application.yml
│   ├── src/test/java/...  # JUnit suites
│   ├── Dockerfile
│   ├── render.yaml
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── api/          # axios client + interceptors
│   │   ├── components/   # ui primitives, charts, feature modals
│   │   ├── context/      # auth, toast, confirm, restaurant
│   │   ├── hooks/
│   │   ├── layouts/      # responsive app shell
│   │   ├── pages/        # one per module
│   │   ├── routes/       # protected route wrapper
│   │   └── utils/        # formatting, constants, CSV
│   ├── public/food/      # seeded dish artwork
│   ├── vercel.json
│   └── .env.example
├── screenshots/          # 17 committed screenshots
├── qa/e2e/               # Playwright QA suites used during development
└── README.md
```

---

## Design decisions (interview notes)

- **Backend is the source of truth for money.** The POS shows a live quote from `POST /orders/quote`, but the order creation re-validates and recomputes totals server-side; clients can never post their own prices.
- **One calculator for billing.** `BillingCalculator` is a pure component used by quote, order and invoice flows, so the three can never disagree and GST is applied exactly once. It is also the easiest thing to unit test.
- **Invoice-per-order, payment-per-invoice.** Unique constraints make duplicate invoicing or double payment impossible even under concurrent requests; the service also returns a friendly 409.
- **Table state is derived, not guessed.** Creating an order marks the table OCCUPIED with an `activeOrderId`; paying the invoice releases it. Cancelling the order releases it too. The backend rejects starting a second active order on the same table.
- **Inventory is transactional.** Every stock change writes an `InventoryTransaction` row (PURCHASE/USAGE/WASTAGE/ADJUSTMENT), and confirms check stock before deducting, so stock can never go negative and every gram is auditable.
- **Stateless security.** JWT bearer tokens, BCrypt hashes, method-level role rules, and a frontend route guard that mirrors them. Staff hitting an admin URL get a clean "Admin access required" page, and the API returns 403 regardless.
- **DTO boundary.** Entities never leak out of controllers; records keep the API explicit and the mapper keeps it consistent.
- **Settings drive documents.** GST rate, currency, invoice prefix, restaurant identity and logo all come from the settings row, and invoices snapshot what they used.

---

## Known limitations

- Payments are simulated (as the assessment allowed); no real gateway is integrated.
- Uploaded images are stored on local disk (`UPLOAD_DIR`), so production needs a persistent volume or object storage.
- No refresh-token rotation - the JWT simply expires after 8 hours.
- Deployment URLs are not yet available in this README because no hosting credentials were provided.

---

Built with care for the GURU AI TECHNOLOGIES technical assessment - and, hopefully, for real kitchens.

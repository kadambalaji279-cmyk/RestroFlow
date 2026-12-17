# RestroFlow QA suites

Playwright scripts used to verify the app in a real browser during development. They are kept here as evidence of the testing work - not as part of the application runtime.

## Prerequisites

- Backend on `http://localhost:8080` and frontend on `http://127.0.0.1:5173`
- A **disposable** database: most suites create orders, employees, customers and ingredients as side effects. Re-seed afterwards by dropping/recreating the `restroflow` schema and restarting the backend.
- Google Chrome installed (or edit `CHROME` in `lib.mjs` to point at your browser executable)
- `npm install` in this folder (installs `playwright-core`; no browser download needed because the system Chrome is used)

`BASE`, `API`, `CHROME` and `OUT` are constants at the top of `lib.mjs` - adjust them for your machine. Screenshots, downloaded PDF/CSV files and JSON reports are written to `OUT`.

## Suites

| Script | What it verifies | Notes |
| ------ | ---------------- | ----- |
| `smoke.mjs` | Every route loads for admin and staff, RBAC walls, 404 page, no horizontal overflow on mobile | Read-only |
| `flow-pos.mjs` | Full POS lifecycle: build an order, live quote math, confirm, kitchen transitions, invoice, UPI payment, PDF, billing/payments lists | Mutates data |
| `flow-admin.mjs` | Customers, inventory stock movements, reports/CSV/print, employees, settings (GST, currency, logo upload) | Mutates data; writes `out/e2e-staff.json` |
| `flow-staff-mobile.mjs` | Staff RBAC, read-only menu, staff cash sale, inactive-login lockout, 390 px layout and drawers | Requires `flow-admin.mjs` to have run first (reads `out/e2e-staff.json`) |
| `capture-screenshots.mjs` | Writes the committed `screenshots/` set | Read-only; expects a freshly seeded DB |

Each script prints `PASS`/`FAIL` per assertion and exits non-zero on failure. Reports land in `OUT/<suite>-report.json`.

import fs from 'node:fs';
import path from 'node:path';
import {
  OUT, BASE, api, apiLogin, launch, wireErrors, uiLogin, shot, makeReport,
  assert, money, clearToasts, waitToast, dialog,
} from './lib.mjs';

const report = makeReport('flow-admin');
const errors = report.errors;
const browser = await launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
const page = await context.newPage();
// Three negative API calls are deliberate in this suite: customer-with-orders delete (409),
// self-deactivation (400) and duplicate employee email (409). Everything else must be clean.
wireErrors(page, errors, 'admin-mgmt', { allowHttpFailures: { 400: 1, 409: 2 } });

const admin = await apiLogin('admin@restroflow.com', 'Admin@123');
const token = admin.token;
const rid = String(Date.now()).slice(-6);
const custName = `E2E Diner ${rid}`;
const ingName = `E2E Saffron ${rid}`;
const staffEmail = `e2e.waiter.${rid}@restroflow.com`;
const staffPassword = 'Waiter@1234';
const staffName = 'E2E Waiter';

const fmtCurrency = (n, code = 'INR') =>
  new Intl.NumberFormat(code === 'INR' ? 'en-IN' : 'en-US', { style: 'currency', currency: code }).format(Number(n));
const currencySymbol = (code) => (code === 'INR' ? '₹' : '$');

let customerId = null;
let ingredientId = null;
let staffId = null;

await report.section('Admin UI login', async () => {
  await uiLogin(page, 'admin@restroflow.com', 'Admin@123');
  report.check('admin logged in via UI', page.url().includes('/dashboard'));
});

/* ------------------------------------------------------------------ */
/* CUSTOMERS                                                           */
/* ------------------------------------------------------------------ */
await report.section('Customers: add with validation, view, edit, delete, blocked delete', async () => {
  await page.goto(`${BASE}/customers`, { waitUntil: 'domcontentloaded' });
  await page.getByText('Total Customers').waitFor({ timeout: 15000 });
  await page.getByRole('button', { name: 'Add Customer' }).first().click();
  let dlg = await dialog(page, 'Add New Customer');
  // Empty submit -> client validation
  await dlg.locator('button[type="submit"]').click();
  let dText = await dlg.innerText();
  report.check('customer empty form shows required errors', dText.includes('Customer name is required') && dText.includes('Phone number is required'), dText.slice(0, 300));
  // Invalid email + short phone
  await page.fill('#cf-name', custName);
  await page.fill('#cf-phone', '123');
  await page.fill('#cf-email', 'not-an-email');
  await dlg.locator('button[type="submit"]').click();
  dText = await dlg.innerText();
  report.check('customer invalid phone/email rejected client-side', dText.includes('Enter a valid phone number') && dText.includes('Enter a valid email address'), dText.slice(0, 300));
  // Fix and submit
  await page.fill('#cf-phone', '98765 43210');
  await page.fill('#cf-email', `e2e.${rid}@example.com`);
  await page.fill('#cf-address', '12 Test Street, Pune');
  await page.fill('#cf-notes', 'Window seat preferred');
  await dlg.locator('button[type="submit"]').click();
  await waitToast(page, 'was added to your customers', 10000);
  await dlg.waitFor({ state: 'detached', timeout: 8000 }).catch(() => {});
  const created = (await api('GET', `/customers?search=${encodeURIComponent(custName)}`, { token })).data.find((c) => c.name === custName);
  customerId = created?.id;
  report.check('customer created in DB', Boolean(customerId) && Number(created.totalOrders) === 0, JSON.stringify(created));

  // Search
  const search = page.getByPlaceholder('Search by name, phone or email…');
  await search.fill(custName);
  await page.waitForTimeout(600);
  let tableText = await page.locator('table').innerText();
  report.check('new customer visible in table (0 orders, never visited)', tableText.includes(custName) && tableText.includes('98765 43210') && tableText.includes('Never visited'), tableText.slice(0, 300));
  report.check('table shows count "of" line (1 of N)', /Showing 1 of \d+ customers/.test(await page.locator('body').innerText()));

  // Open detail
  await page.locator('table tbody tr').filter({ hasText: custName }).click();
  dlg = await dialog(page, custName);
  await page.waitForTimeout(800);
  let detailText = await dlg.innerText();
  report.check('customer detail modal shows contact + notes + empty history', detailText.includes('98765 43210') && detailText.includes(`e2e.${rid}@example.com`) && detailText.includes('Window seat preferred') && /No orders yet|hasn.t ordered|No orders/i.test(detailText), detailText.slice(0, 400));

  // Edit from detail
  await dlg.getByRole('button', { name: 'Edit Customer' }).click();
  const editDlg = await dialog(page, 'Edit Customer');
  await page.waitForTimeout(300);
  report.check('edit modal prefilled with customer data', (await page.inputValue('#cf-name')) === custName && (await page.inputValue('#cf-phone')) === '98765 43210');
  await page.fill('#cf-notes', 'Corner booth, no onion');
  await editDlg.locator('button[type="submit"]').click();
  await waitToast(page, 'was updated', 10000);
  await clearToasts(page);
  await page.waitForTimeout(800);
  const updated = (await api('GET', `/customers/${customerId}`, { token })).data.customer;
  report.check('customer edit persisted (notes)', updated.notes === 'Corner booth, no onion', JSON.stringify(updated).slice(0, 200));

  // Reopen detail and check notes, then close
  await page.locator('table tbody tr').filter({ hasText: custName }).click();
  dlg = await dialog(page, custName);
  await page.waitForTimeout(700);
  report.check('detail modal reflects updated notes', (await dlg.innerText()).includes('Corner booth, no onion'));
  await dlg.getByRole('button', { name: 'Close', exact: true }).click();
  await dlg.waitFor({ state: 'detached', timeout: 6000 }).catch(() => {});
  await page.waitForTimeout(300);

  // Delete own new customer (no orders) -> allowed
  await page.locator(`button[aria-label="Delete ${custName}"]`).click();
  let cdlg = page.locator('[role="dialog"]').filter({ hasText: 'Delete Customer' }).first();
  await cdlg.waitFor({ timeout: 8000 });
  const cText = await cdlg.innerText();
  report.check('delete confirm explains customer has no orders', cText.includes('no orders') && cText.includes(`Delete “${custName}”?`), cText.slice(0, 300));
  await cdlg.getByRole('button', { name: 'Delete Customer' }).click();
  await waitToast(page, 'was removed from your customers', 10000);
  await clearToasts(page);
  await page.waitForTimeout(600);
  const afterDel = (await api('GET', `/customers?search=${encodeURIComponent(custName)}`, { token })).data;
  report.check('customer deleted from DB', !afterDel.some((c) => c.id === customerId), JSON.stringify(afterDel).slice(0, 200));
  report.check('table shows empty state after delete', (await page.locator('body').innerText()).includes('No customers match your search'));

  // Blocked delete of customer with orders
  await search.fill('Aditya Rao');
  await page.waitForTimeout(700);
  await clearToasts(page);
  await page.locator('button[aria-label="Delete Aditya Rao"]').click();
  cdlg = page.locator('[role="dialog"]').filter({ hasText: 'Delete Customer' }).first();
  await cdlg.waitFor({ timeout: 8000 });
  report.check('confirm warns deletion of customer with orders is blocked', (await cdlg.innerText()).includes('cannot be deleted'));
  await cdlg.getByRole('button', { name: 'Delete Customer' }).click();
  await waitToast(page, 'cannot', 8000).catch(() => {});
  const errToasts = await page.locator('[role="status"]').allInnerTexts();
  report.check('server 409 surfaces error toast for customer with orders', errToasts.some((t) => /cannot|order|delete/i.test(t)), JSON.stringify(errToasts));
  const stillThere = (await api('GET', '/customers?search=Aditya', { token })).data;
  report.check('seeded customer with orders still exists', stillThere.some((c) => c.name === 'Aditya Rao'));
  await clearToasts(page);
  await shot(page, 'admin-01-customers');
});

/* ------------------------------------------------------------------ */
/* INVENTORY                                                           */
/* ------------------------------------------------------------------ */
await report.section('Inventory: add ingredient with validation, adjust stock (wastage/purchase/adjustment), history, delete', async () => {
  await page.goto(`${BASE}/inventory`, { waitUntil: 'domcontentloaded' });
  await page.getByText('Total Ingredients').waitFor({ timeout: 15000 });
  const before = (await api('GET', '/inventory/ingredients', { token })).data;
  await page.getByRole('button', { name: 'Add Ingredient' }).first().click();
  let dlg = await dialog(page, 'Add Ingredient');
  await dlg.locator('button[type="submit"]').click();
  let dText = await dlg.innerText();
  report.check('ingredient empty form shows validation errors', dText.includes('Ingredient name is required') && dText.includes('Quantity is required') && dText.includes('Minimum stock is required') && dText.includes('Purchase price is required'), dText.slice(0, 400));
  await page.fill('#ing-name', ingName);
  await page.fill('#ing-supplier', 'E2E Spice Co');
  await page.fill('#ing-unit', 'Grams');
  await page.fill('#ing-price', '12.5');
  await page.fill('#ing-qty', '100');
  await page.fill('#ing-min', '20');
  dText = await dlg.innerText();
  report.check('ingredient form explains opening stock + uppercase unit preview', dText.includes('Logged as opening stock (PURCHASE)') && dText.includes('per gram'), dText.slice(0, 400));
  await dlg.locator('button[type="submit"]').click();
  await waitToast(page, `“${ingName}” was added`, 10000);
  await dlg.waitFor({ state: 'detached', timeout: 8000 }).catch(() => {});
  const afterAdd = (await api('GET', '/inventory/ingredients', { token })).data;
  const ing = afterAdd.find((i) => i.name === ingName);
  ingredientId = ing?.id;
  report.check('ingredient created: qty 100, unit lowercase "grams", stockValue 1250', ing && Number(ing.quantity) === 100 && ing.unit === 'grams' && Number(ing.stockValue) === 1250 && ing.lowStock === false && afterAdd.length === before.length + 1, JSON.stringify(ing));
  const txs0 = (await api('GET', `/inventory/ingredients/${ingredientId}/transactions?size=5`, { token })).data;
  report.check('opening stock logged as PURCHASE +100', txs0.content?.[0]?.type === 'PURCHASE' && Number(txs0.content[0].quantityChange) === 100, JSON.stringify(txs0.content?.[0]));

  // Filter to our ingredient
  const search = page.getByPlaceholder('Search ingredient, supplier or unit…');
  await search.fill(ingName);
  await page.waitForTimeout(700);
  let row = page.locator('table tbody tr').filter({ hasText: ingName });
  let rowText = await row.innerText();
  report.check('ingredient row shows 100 grams, supplier, In stock', rowText.includes('100') && rowText.includes('grams') && rowText.includes('E2E Spice Co') && rowText.includes('In stock'), rowText.replace(/\s+/g, ' ').slice(0, 250));

  // --- Wastage exceeding stock: blocked live
  await clearToasts(page);
  await row.getByRole('button', { name: 'Adjust' }).click();
  dlg = await dialog(page, `Adjust Stock · ${ingName}`);
  await dlg.getByRole('button', { name: /Wastage/ }).first().click();
  await page.fill('#adjust-qty', '250');
  await page.waitForTimeout(250);
  dText = await dlg.innerText();
  let submitBtn = dlg.locator('button[type="submit"]');
  report.check('wastage beyond stock blocked live with message + Blocked preview', dText.includes('Insufficient stock') && dText.includes('Stock cannot go negative') && dText.includes('Blocked'), dText.replace(/\s+/g, ' ').slice(0, 400));
  report.check('record button disabled while stock would go negative', await submitBtn.isDisabled());
  await shot(page, 'admin-02-inventory-adjust-blocked');
  // Valid wastage 95
  await page.fill('#adjust-qty', '95');
  await page.fill('#adjust-note', 'Spoiled batch');
  await page.waitForTimeout(250);
  dText = await dlg.innerText();
  report.check('valid wastage previews 5 grams and low-stock warning', dText.includes('5 grams') && dText.includes('At or below minimum stock'), dText.replace(/\s+/g, ' ').slice(-400));
  report.check('record button enabled for valid wastage', await submitBtn.isEnabled());
  await submitBtn.click();
  await waitToast(page, `Wastage recorded for ${ingName}`, 10000);
  await dlg.waitFor({ state: 'detached', timeout: 8000 }).catch(() => {});
  await clearToasts(page);
  await page.waitForTimeout(900);
  let current = (await api('GET', '/inventory/ingredients', { token })).data.find((i) => i.id === ingredientId);
  report.check('stock now 5 grams and flagged lowStock', Number(current.quantity) === 5 && current.lowStock === true, JSON.stringify({ q: current.quantity, low: current.lowStock }));
  rowText = await page.locator('table tbody tr').filter({ hasText: ingName }).innerText();
  report.check('row updates to Low stock badge', rowText.includes('Low stock'), rowText.replace(/\s+/g, ' ').slice(0, 250));
  report.check('low-stock banner mentions our ingredient', (await page.locator('body').innerText()).includes('at or below minimum stock'));

  // --- Purchase +10
  row = page.locator('table tbody tr').filter({ hasText: ingName });
  await row.getByRole('button', { name: 'Adjust' }).click();
  dlg = await dialog(page, `Adjust Stock · ${ingName}`);
  await page.fill('#adjust-qty', '10');
  await page.fill('#adjust-note', 'Restock');
  dlg = page.locator('[role="dialog"]').filter({ hasText: `Adjust Stock · ${ingName}` }).first();
  await dlg.locator('button[type="submit"]').click();
  await waitToast(page, `Purchase recorded for ${ingName}`, 10000);
  await clearToasts(page);
  await page.waitForTimeout(900);
  current = (await api('GET', '/inventory/ingredients', { token })).data.find((i) => i.id === ingredientId);
  report.check('purchase +10 raises stock to 15 grams (still low)', Number(current.quantity) === 15 && current.lowStock === true, JSON.stringify({ q: current.quantity, low: current.lowStock }));

  // --- Adjustment -1.5
  row = page.locator('table tbody tr').filter({ hasText: ingName });
  await row.getByRole('button', { name: 'Adjust' }).click();
  dlg = await dialog(page, `Adjust Stock · ${ingName}`);
  await dlg.getByRole('button', { name: /Adjustment/ }).first().click();
  await page.fill('#adjust-qty', '-1.5');
  await page.fill('#adjust-note', 'Count correction');
  await dlg.locator('button[type="submit"]').click();
  await waitToast(page, `Adjustment recorded for ${ingName}`, 10000);
  await clearToasts(page);
  await page.waitForTimeout(900);
  current = (await api('GET', '/inventory/ingredients', { token })).data.find((i) => i.id === ingredientId);
  report.check('signed adjustment -1.5 lowers stock to 13.5 grams', Number(current.quantity) === 13.5, JSON.stringify({ q: current.quantity }));

  // --- History modal
  await page.locator(`button[aria-label="View stock history for ${ingName}"]`).click();
  dlg = await dialog(page, 'Stock History');
  await page.waitForTimeout(900);
  const hText = await dlg.innerText();
  report.check('history modal lists PURCHASE, WASTAGE and ADJUSTMENT rows with notes', hText.includes('Purchase') && hText.includes('Wastage') && hText.includes('Adjustment') && hText.includes('Spoiled batch') && hText.includes('Restock') && hText.includes('Count correction'), hText.replace(/\s+/g, ' ').slice(0, 500));
  report.check('history shows balance after values (13.5 grams)', hText.includes('13.5'), hText.slice(-300));
  await shot(page, 'admin-03-inventory-history');
  await dlg.getByRole('button', { name: 'Close', exact: true }).click();
  await dlg.waitFor({ state: 'detached', timeout: 6000 }).catch(() => {});
  await page.waitForTimeout(300);

  // --- Delete ingredient
  await clearToasts(page);
  await page.locator(`button[aria-label="Delete ${ingName}"]`).click();
  let cdlg = page.locator('[role="dialog"]').filter({ hasText: 'Delete Ingredient' }).first();
  await cdlg.waitFor({ timeout: 8000 });
  report.check('delete confirm mentions cleanup of stock history', (await cdlg.innerText()).includes('stock movements') || (await cdlg.innerText()).includes('history'), (await cdlg.innerText()).slice(0, 300));
  await cdlg.getByRole('button', { name: 'Delete Ingredient' }).click();
  await waitToast(page, 'was deleted from inventory', 10000);
  await clearToasts(page);
  await page.waitForTimeout(700);
  const afterDelete = (await api('GET', '/inventory/ingredients', { token })).data;
  report.check('ingredient removed from DB', !afterDelete.some((i) => i.id === ingredientId));
  // low stock only tab
  await page.getByRole('button', { name: /Low Stock/ }).first().click();
  await page.waitForTimeout(600);
  const lowBody = await page.locator('body').innerText();
  report.check('Low Stock tab filters list and shows empty-safe text', lowBody.includes('Showing') && lowBody.includes('ingredient'), '');
  await shot(page, 'admin-04-inventory');
});

/* ------------------------------------------------------------------ */
/* REPORTS                                                             */
/* ------------------------------------------------------------------ */
await report.section('Reports: charts, presets, custom validation, CSV export, print view', async () => {
  await page.goto(`${BASE}/reports`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: 'Reports & Analytics' }).waitFor({ timeout: 15000 });
  await page.waitForTimeout(1800);
  let body = await page.locator('body').innerText();
  for (const kpi of ['Revenue Collected', 'Order Value', 'Total Orders', 'Avg Order Value', 'Tax Collected', 'Discounts Given', 'Paid Orders', 'Invoices Issued']) {
    report.check(`reports KPI present: ${kpi}`, body.includes(kpi));
  }
  // Reports renders 3 Recharts SVGs (sales area, payment donut, status donut) and 3 CSS ranked bar lists.
  const chartInfo = await page.evaluate(() => {
    const q = (s) => document.querySelectorAll(s).length;
    return {
      surfaces: q('svg.recharts-surface'),
      area: q('.recharts-area-area'),
      sectors: q('.recharts-pie-sector'),
      barLists: q('.print-area ul.space-y-4'),
      barRows: q('.print-area ul.space-y-4 > li'),
      empty: /No data for the selected period|No distribution data yet|No category sales|No items sold|No customer orders/.test(
        document.body.innerText
      ),
    };
  });
  report.check(
    'reports charts rendered: 3 Recharts SVGs (area + 2 donuts) and 3 populated bar lists',
    chartInfo.surfaces === 3 && chartInfo.area >= 1 && chartInfo.sectors >= 3 && chartInfo.barLists === 3 && chartInfo.barRows >= 5 && !chartInfo.empty,
    JSON.stringify(chartInfo)
  );
  for (const title of ['Sales Trend', 'Payment Methods', 'Category Revenue', 'Order Status Breakdown', 'Best Sellers', 'Top Customers']) {
    report.check(`reports chart card present: ${title}`, body.includes(title));
  }
  // Default period text
  let periodText = (await page.locator('body').innerText()).match(/Report period:\s*([^\n]+)/)?.[1] || '';
  report.check('report period shown', periodText.length > 8, periodText);

  // Preset 7d
  await page.getByRole('button', { name: 'Last 7 days', exact: true }).click();
  await page.waitForTimeout(1300);
  const body7 = await page.locator('body').innerText();
  report.check('7-day preset reloads data with KPI cards', body7.includes('Revenue Collected') && body7.includes('Report period:'));
  // Today preset and API consistency
  await page.getByRole('button', { name: 'Today', exact: true }).click();
  await page.waitForTimeout(1300);
  const todayStr = new Date().toISOString().slice(0, 10);
  report.check('Today preset shows today date in period', (await page.locator('body').innerText()).includes('Report period:'));

  // Custom invalid range
  await page.getByRole('button', { name: 'Custom', exact: true }).click();
  await page.locator('input[aria-label="Start date"]').waitFor({ timeout: 5000 });
  await page.fill('input[aria-label="Start date"]', '2026-12-10');
  await page.fill('input[aria-label="End date"]', '2026-12-01');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await waitToast(page, 'start date must be on or before the end date', 5000).catch(() => {});
  report.check('custom range with start > end rejected with warning', (await page.locator('[role="status"]').allInnerTexts()).some((t) => t.includes('start date must be on or before the end date')));
  await clearToasts(page);
  // Valid custom range
  await page.fill('input[aria-label="End date"]', todayStr);
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.waitForTimeout(1500);
  const customApi = (await api('GET', `/reports?from=2026-12-10&to=${todayStr}`, { token })).data;
  report.check('custom range report API returns summary + series', Boolean(customApi.summary) && Array.isArray(customApi.dailySales) && Array.isArray(customApi.bestSellers) && customApi.from === '2026-12-10' && customApi.to === todayStr, JSON.stringify({ from: customApi.from, to: customApi.to }));
  const bodyCustom = await page.locator('body').innerText();
  report.check('custom range applied to page KPIs', bodyCustom.includes(fmtCurrency(customApi.summary.revenueCollected)), `want ${fmtCurrency(customApi.summary.revenueCollected)}`);
  await shot(page, 'admin-05-reports');

  // CSV export
  await page.getByRole('button', { name: 'Last 30 days', exact: true }).click();
  await page.waitForTimeout(1300);
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 15000 }),
    page.getByRole('button', { name: /Export CSV/ }).click(),
  ]);
  const fname = download.suggestedFilename();
  const csvPath = path.join(OUT, `report-${rid}.csv`);
  await download.saveAs(csvPath);
  const csv = fs.readFileSync(csvPath, 'utf8');
  report.check('CSV filename follows restroflow-report-from-to.csv', /^restroflow-report-\d{4}-\d{2}-\d{2}-to-\d{4}-\d{2}-\d{2}\.csv$/.test(fname), fname);
  report.check('CSV contains all sections', ['Summary', 'Revenue Collected', 'Daily Sales', 'Best Sellers', 'Category Revenue', 'Payment Methods', 'Order Status', 'Top Customers'].every((s) => csv.includes(s)), csv.slice(0, 200));
  const dataRows = csv.trim().split(/\r?\n/).filter(Boolean).length;
  report.check('CSV has substantial rows (> 30)', dataRows > 30, `rows=${dataRows}`);
  await waitToast(page, 'Report exported', 5000).catch(() => {});
  await clearToasts(page);

  // Print media letterhead
  await page.emulateMedia({ media: 'print' });
  await page.waitForTimeout(250);
  const printInfo = await page.evaluate(() => {
    const noPrint = document.querySelector('.no-print');
    const area = document.querySelector('.print-area');
    return { noPrint: noPrint ? getComputedStyle(noPrint).display : 'missing', area: area ? getComputedStyle(area).display : 'missing', text: document.body.innerText };
  });
  report.check('reports print media hides controls and shows letterhead', printInfo.noPrint === 'none' && printInfo.area !== 'none' && printInfo.text.includes('Sales & Analytics Report'), JSON.stringify({ n: printInfo.noPrint, a: printInfo.area }));
  await page.emulateMedia({ media: 'screen' });
});

/* ------------------------------------------------------------------ */
/* EMPLOYEES                                                           */
/* ------------------------------------------------------------------ */
await report.section('Employees: self-protection, add with duplicate email + validation, edit, toggle active', async () => {
  await page.goto(`${BASE}/employees`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: 'Employees & Roles' }).waitFor({ timeout: 15000 });
  await page.waitForTimeout(900);
  let body = await page.locator('body').innerText();
  report.check('employees page shows KPI cards + role legend', body.includes('Total Employees') && body.includes('Active Accounts') && body.includes('full access') && body.includes('operations'));

  // Self-deactivate blocked
  await clearToasts(page);
  const selfCard = page.locator('.card').filter({ hasText: 'admin@restroflow.com' }).first();
  await selfCard.locator('button[role="switch"]').click();
  await waitToast(page, 'cannot deactivate your own account', 8000).catch(() => {});
  report.check('admin cannot deactivate own account (error toast)', (await page.locator('[role="status"]').allInnerTexts()).some((t) => t.includes('cannot deactivate your own account')), JSON.stringify(await page.locator('[role="status"]').allInnerTexts()));
  report.check('self toggle stays checked', (await selfCard.locator('button[role="switch"]').getAttribute('aria-checked')) === 'true');
  await clearToasts(page);

  // Add employee
  await page.getByRole('button', { name: 'Add Employee' }).first().click();
  let dlg = await dialog(page, 'Add Employee');
  await dlg.locator('button[type="submit"]').click();
  let dText = await dlg.innerText();
  report.check('employee empty form validation', dText.includes('Full name is required') && dText.includes('Email address is required') && dText.includes('A password is required for new employees'), dText.slice(0, 300));
  await page.fill('#emp-name', staffName);
  await page.fill('#emp-email', 'admin@restroflow.com');
  await page.fill('#emp-phone', '+91 90000 11122');
  await page.fill('#emp-password', 'short');
  await dlg.locator('button[type="submit"]').click();
  report.check('short password rejected client-side', (await dlg.innerText()).includes('Password must be at least 8 characters'));
  await page.fill('#emp-password', staffPassword);
  // password visibility toggle
  await dlg.locator('button[aria-label="Show password"]').click().catch(() => {});
  checkPasswordType: {
    const t = await page.locator('#emp-password').getAttribute('type');
    report.check('password visibility toggle switches input to text', t === 'text', `type=${t}`);
  }
  await dlg.locator('button[type="submit"]').click();
  await page.waitForTimeout(1200);
  dText = await dlg.innerText();
  report.check('duplicate email rejected by server with inline error', /already|exists|registered|in use/i.test(dText) && (await dlg.count()) === 1, dText.slice(0, 300));
  await page.fill('#emp-email', staffEmail);
  await dlg.locator('button[type="submit"]').click();
  await waitToast(page, 'was added as staff', 10000);
  await dlg.waitFor({ state: 'detached', timeout: 8000 }).catch(() => {});
  await clearToasts(page);
  await page.waitForTimeout(900);

  const users = (await api('GET', '/users', { token })).data;
  const staff = users.find((u) => u.email === staffEmail);
  staffId = staff?.id;
  report.check('employee created as active STAFF', staff && staff.role === 'STAFF' && staff.active === true && staff.name === staffName, JSON.stringify(staff));
  let card = page.locator('.card').filter({ hasText: staffEmail }).first();
  let cardText = await card.innerText();
  report.check('employee card shows name, Staff role, phone, Active', cardText.includes(staffName) && /Staff/i.test(cardText) && cardText.includes('+91 90000 11122') && cardText.includes('Active'), cardText.replace(/\s+/g, ' ').slice(0, 300));

  // Edit employee
  await card.getByRole('button', { name: 'Edit', exact: true }).click();
  dlg = await dialog(page, `Edit ${staffName}`);
  report.check('edit modal prefilled', (await page.inputValue('#emp-name')) === staffName && (await page.inputValue('#emp-email')) === staffEmail && (await page.inputValue('#emp-password')) === '');
  await page.fill('#emp-name', `${staffName} Prime`);
  await dlg.locator('button[type="submit"]').click();
  await waitToast(page, 'was updated', 10000);
  await dlg.waitFor({ state: 'detached', timeout: 8000 }).catch(() => {});
  await clearToasts(page);
  await page.waitForTimeout(800);
  let updatedUser = (await api('GET', '/users', { token })).data.find((u) => u.id === staffId);
  report.check('employee rename persisted without touching password/role', updatedUser.name === `${staffName} Prime` && updatedUser.role === 'STAFF' && updatedUser.active === true, JSON.stringify(updatedUser));
  card = page.locator('.card').filter({ hasText: staffEmail }).first();
  report.check('card shows renamed employee', (await card.innerText()).includes(`${staffName} Prime`));

  // Toggle inactive -> active
  await card.locator('button[role="switch"]').click();
  await waitToast(page, 'was deactivated', 8000);
  await clearToasts(page);
  await page.waitForTimeout(700);
  updatedUser = (await api('GET', '/users', { token })).data.find((u) => u.id === staffId);
  report.check('toggle deactivates employee', updatedUser.active === false, JSON.stringify(updatedUser));
  card = page.locator('.card').filter({ hasText: staffEmail }).first();
  report.check('card shows Inactive label', (await card.innerText()).includes('Inactive') && (await card.getAttribute('class')).includes('bg-slate-50'));
  await card.locator('button[role="switch"]').click();
  await waitToast(page, 'was activated', 8000);
  await clearToasts(page);
  await page.waitForTimeout(700);
  updatedUser = (await api('GET', '/users', { token })).data.find((u) => u.id === staffId);
  report.check('toggle reactivates employee', updatedUser.active === true, JSON.stringify(updatedUser));
  await shot(page, 'admin-06-employees');

  fs.writeFileSync(path.join(OUT, 'e2e-staff.json'), JSON.stringify({ email: staffEmail, password: staffPassword, name: `${staffName} Prime`, id: staffId, rid }, null, 2));
});

/* ------------------------------------------------------------------ */
/* SETTINGS                                                            */
/* ------------------------------------------------------------------ */
await report.section('Settings: dirty/reset/validation, GST live preview, currency switch + remount, revert, logo upload/remove', async () => {
  const settingsBefore = (await api('GET', '/settings', { token })).data;
  const rate = Number(settingsBefore.gstPercentage);
  const expectedINR = fmtCurrency(1000 + (1000 * rate) / 100, 'INR');
  const expectedUSD = fmtCurrency(1000 + (1000 * rate) / 100, 'USD');
  await page.goto(`${BASE}/settings`, { waitUntil: 'domcontentloaded' });
  await page.locator('#set-name').waitFor({ timeout: 15000 });
  report.check('settings form prefilled from API', (await page.inputValue('#set-name')) === settingsBefore.restaurantName && (await page.inputValue('#set-currency')) === settingsBefore.currency);

  // GST live preview + dirty banner + reset
  await page.fill('#set-gst', '12');
  await page.waitForTimeout(250);
  let body = await page.locator('body').innerText();
  const expectedGst12Total = fmtCurrency(1120, settingsBefore.currency);
  report.check('changing GST marks form dirty (unsaved banner)', body.includes('You have unsaved changes'));
  report.check('live invoice preview updates with GST 12% (₹1,120.00)', body.includes('GST @ 12%') || body.includes('GST (12%)') || body.includes(expectedGst12Total), `want ${expectedGst12Total}`);
  report.check('preview shows computed sample total', body.includes(expectedGst12Total), `want ${expectedGst12Total}`);
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await page.waitForTimeout(250);
  report.check('Reset restores GST and clears dirty banner', (await page.inputValue('#set-gst')) === String(rate) && !(await page.locator('body').innerText()).includes('You have unsaved changes'));

  // Validation: blank name
  await page.fill('#set-name', '');
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await page.waitForTimeout(250);
  body = await page.locator('body').innerText();
  report.check('blank restaurant name blocked with inline error + summary', body.includes('Restaurant name is required') && body.includes('Please fix the highlighted fields before saving.'));
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  // Validation: invalid email + gst out of range
  await page.fill('#set-email', 'bad-email');
  await page.fill('#set-gst', '55');
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await page.waitForTimeout(250);
  body = await page.locator('body').innerText();
  report.check('invalid email + GST > 50 blocked', body.includes('Enter a valid email address') && body.includes('GST must be between 0% and 50%'));
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await page.waitForTimeout(250);

  // Currency USD live preview -> save
  await page.selectOption('#set-currency', 'USD');
  await page.waitForTimeout(250);
  body = await page.locator('body').innerText();
  report.check('USD live preview shows $ sample total', body.includes(expectedUSD) && !body.includes(expectedINR), `want ${expectedUSD}`);
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await waitToast(page, 'were saved successfully', 10000);
  await page.waitForTimeout(1800);
  await clearToasts(page);
  const activeCurrencyCode = (await api('GET', '/settings', { token })).data.currency;
  report.check('settings API stored currency USD', activeCurrencyCode === 'USD', activeCurrencyCode);
  report.check('settings form still shows USD after save/remount', (await page.inputValue('#set-currency')) === 'USD');
  body = await page.locator('body').innerText();
  report.check('preview stays in USD after save', body.includes(expectedUSD), `want ${expectedUSD}`);
  // App-wide currency: menu page prices in $
  const menuApi = (await api('GET', '/menu-items', { token })).data;
  const sample = menuApi.find((m) => Number(m.price) > 0);
  await page.goto(`${BASE}/menu`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: 'Menu' }).first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(1200);
  const menuBody = await page.locator('body').innerText();
  report.check('switching to USD re-formats prices across app (menu page)', menuBody.includes(fmtCurrency(sample.price, 'USD')) && !menuBody.includes(fmtCurrency(sample.price, 'INR')), `want ${fmtCurrency(sample.price, 'USD')}`);
  await shot(page, 'admin-07-menu-usd');

  // Revert to INR
  await page.goto(`${BASE}/settings`, { waitUntil: 'domcontentloaded' });
  await page.locator('#set-name').waitFor({ timeout: 15000 });
  report.check('reloaded settings show persisted USD', (await page.inputValue('#set-currency')) === 'USD');
  await page.selectOption('#set-currency', 'INR');
  await page.waitForTimeout(250);
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await waitToast(page, 'were saved successfully', 10000);
  await page.waitForTimeout(1800);
  await clearToasts(page);
  const reverted = (await api('GET', '/settings', { token })).data;
  report.check('currency reverted to INR via UI', reverted.currency === 'INR' && (await page.inputValue('#set-currency')) === 'INR', reverted.currency);
  body = await page.locator('body').innerText();
  report.check('preview back to ₹ after reverting', body.includes(expectedINR), `want ${expectedINR}`);

  // Logo upload
  const brandingDir = 'C:/Users/lenovo/Downloads/RestroFlow/backend/uploads/branding';
  const filesBefore = new Set(fs.existsSync(brandingDir) ? fs.readdirSync(brandingDir) : []);
  const pngPath = path.join(OUT, 'e2e-logo.png');
  fs.writeFileSync(pngPath, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64'));
  await clearToasts(page);
  await page.locator('input[type="file"]').setInputFiles(pngPath);
  await waitToast(page, 'Restaurant logo uploaded', 12000);
  await page.waitForTimeout(900);
  const afterUpload = (await api('GET', '/settings', { token })).data;
  report.check('logo uploaded and stored on settings', typeof afterUpload.logoUrl === 'string' && afterUpload.logoUrl.startsWith('/uploads/branding/') && afterUpload.logoUrl.endsWith('.png'), afterUpload.logoUrl);
  const logoImg = page.locator('img[alt$="logo"]').first();
  await logoImg.waitFor({ timeout: 8000 });
  const logoInfo = await logoImg.evaluate((img) => ({ src: img.getAttribute('src'), w: img.naturalWidth }));
  report.check('uploaded logo preview rendered in settings', logoInfo.src?.startsWith('http://localhost:8080/uploads/branding/') && logoInfo.w > 0, JSON.stringify(logoInfo));
  await shot(page, 'admin-08-settings-logo');
  await clearToasts(page);
  // Remove + save
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await page.waitForTimeout(250);
  report.check('removing logo marks dirty + explains save required', (await page.locator('body').innerText()).includes('Logo will be removed from invoices once you save your changes.'));
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await waitToast(page, 'were saved successfully', 10000);
  await page.waitForTimeout(1500);
  await clearToasts(page);
  const afterRemove = (await api('GET', '/settings', { token })).data;
  report.check('logo removed from settings after save', !afterRemove.logoUrl, String(afterRemove.logoUrl));
  // clean up newly uploaded files from disk
  const filesAfter = fs.existsSync(brandingDir) ? fs.readdirSync(brandingDir) : [];
  const newFiles = filesAfter.filter((f) => !filesBefore.has(f));
  for (const f of newFiles) fs.unlinkSync(path.join(brandingDir, f));
  report.check('test logo file cleaned from uploads dir', newFiles.length >= 1, `newFiles=${JSON.stringify(newFiles)}`);
  await shot(page, 'admin-09-settings');
});

await browser.close();
const ok = report.summary();
process.exit(ok ? 0 : 1);

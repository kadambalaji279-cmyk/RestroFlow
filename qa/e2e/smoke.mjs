import { chromium } from 'playwright-core';

const BASE_URL = 'http://127.0.0.1:5173';
const API = 'http://localhost:8080/api';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';

const report = { errors: [], routes: [] };

async function apiLogin(email, password) {
  const res = await fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  return res.json();
}

const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });

function wire(page, label) {
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const text = msg.text();
      report.errors.push({ label, kind: 'console', text });
    }
  });
  page.on('pageerror', (err) => {
    report.errors.push({ label, kind: 'pageerror', text: String(err?.stack || err).slice(0, 600) });
  });
}

async function login(page, email, password) {
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
  await page.fill('#email', email);
  await page.fill('#password', password);
  await page.click('button[type="submit"]');
  await page.waitForURL('**/dashboard', { timeout: 20000 });
  await page.waitForTimeout(1200);
}

async function visit(page, label, path, { expectText, shot } = {}) {
  const errorsBefore = report.errors.length;
  await page.goto(`${BASE_URL}${path}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1400);
  const h1 = (await page.locator('h1').first().textContent().catch(() => '')) || '';
  const body = await page.locator('body').innerText();
  const hasErrorState = body.includes('Couldn’t load this data');
  const okText = expectText ? body.includes(expectText) : true;
  if (shot) await page.screenshot({ path: shot, fullPage: false });
  report.routes.push({
    label,
    path,
    h1: h1.trim(),
    hasErrorState,
    okText,
    newErrors: report.errors.length - errorsBefore,
  });
}

/* -------------------------- ADMIN SESSION -------------------------- */
const adminCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await adminCtx.newPage();
wire(page, 'admin');

await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(700);
await page.screenshot({ path: 'C:/Users/lenovo/AppData/Local/Temp/opencode/e2e/smoke-login.png' });
await login(page, 'admin@restroflow.com', 'Admin@123');

const adminRoutes = [
  ['dashboard', '/dashboard', { expectText: 'Revenue Collected' }],
  ['pos', '/pos', { expectText: 'New Order' }],
  ['orders', '/orders', { expectText: 'Order' }],
  ['tables', '/tables', { expectText: 'Table' }],
  ['menu', '/menu', { expectText: 'Menu' }],
  ['billing', '/billing', { expectText: 'Invoice' }],
  ['payments', '/payments', { expectText: 'Total Collected' }],
  ['customers', '/customers', { expectText: 'Total Customers' }],
  ['inventory', '/inventory', { expectText: 'Inventory' }],
  ['reports', '/reports', { expectText: 'Revenue Collected' }],
  ['employees', '/employees', { expectText: 'Employees' }],
  ['settings', '/settings', { expectText: 'Restaurant Profile' }],
  ['not-found', '/this-page-does-not-exist', { expectText: '404' }],
];
for (const [label, path, opts] of adminRoutes) await visit(page, `admin:${label}`, path, opts);

// Detail pages via API ids
const adminAuth = await apiLogin('admin@restroflow.com', 'Admin@123');
const authHeaders = { Authorization: `Bearer ${adminAuth.token}` };
const ordersRes = await (await fetch(`${API}/orders?page=0&size=1`, { headers: authHeaders })).json();
const invoicesRes = await (await fetch(`${API}/invoices?page=0&size=1`, { headers: authHeaders })).json();
const orderId = ordersRes.content[0].id;
const invoiceId = invoicesRes.content[0].id;
await visit(page, 'admin:order-detail', `/orders/${orderId}`, { expectText: 'Order' });
await page.screenshot({ path: 'C:/Users/lenovo/AppData/Local/Temp/opencode/e2e/smoke-order-detail.png' });
await visit(page, 'admin:invoice-detail', `/billing/${invoiceId}`, { expectText: 'Invoice' });
await page.screenshot({ path: 'C:/Users/lenovo/AppData/Local/Temp/opencode/e2e/smoke-invoice-detail.png' });

// Sidebar nav labels for admin
const adminNav = await page.locator('aside nav a, nav a').allInnerTexts();

/* -------------------------- STAFF SESSION -------------------------- */
const staffCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const staffPage = await staffCtx.newPage();
wire(staffPage, 'staff');
await login(staffPage, 'staff@restroflow.com', 'Staff@123');
const staffNav = await staffPage.locator('aside nav a, nav a').allInnerTexts();
for (const [label, path, opts] of [
  ['dashboard', '/dashboard', { expectText: 'Revenue Collected' }],
  ['pos', '/pos', { expectText: 'New Order' }],
  ['orders', '/orders', { expectText: 'Order' }],
  ['tables', '/tables', { expectText: 'Table' }],
  ['menu', '/menu', { expectText: 'Menu' }],
  ['billing', '/billing', { expectText: 'Invoice' }],
  ['payments', '/payments', { expectText: 'Total Collected' }],
  ['customers', '/customers', { expectText: 'Total Customers' }],
]) {
  await visit(staffPage, `staff:${label}`, path, opts);
}
for (const [label, path] of [
  ['inventory', '/inventory'],
  ['reports', '/reports'],
  ['employees', '/employees'],
  ['settings', '/settings'],
]) {
  await visit(staffPage, `staff-blocked:${label}`, path, { expectText: 'administrator' });
}
await staffPage.screenshot({ path: 'C:/Users/lenovo/AppData/Local/Temp/opencode/e2e/smoke-staff-blocked.png' });

// Mobile viewport check (staff dashboard)
const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const mobilePage = await mobileCtx.newPage();
wire(mobilePage, 'mobile');
await login(mobilePage, 'staff@restroflow.com', 'Staff@123');
await mobilePage.waitForTimeout(1000);
await mobilePage.screenshot({ path: 'C:/Users/lenovo/AppData/Local/Temp/opencode/e2e/smoke-mobile-dashboard.png' });
const mobileOverflow = await mobilePage.evaluate(() => ({
  scrollWidth: document.documentElement.scrollWidth,
  clientWidth: document.documentElement.clientWidth,
}));
report.mobileOverflow = mobileOverflow;

await browser.close();

report.adminNav = adminNav.map((t) => t.replace(/\s+/g, ' ').trim());
report.staffNav = staffNav.map((t) => t.replace(/\s+/g, ' ').trim());
console.log(JSON.stringify(report, null, 2));
const badRoutes = report.routes.filter((r) => r.hasErrorState || !r.okText || r.newErrors > 0);
console.log(`Routes: ${report.routes.length}, problematic: ${badRoutes.length}, console/page errors: ${report.errors.length}`);
process.exit(badRoutes.length > 0 || report.errors.length > 0 ? 1 : 0);

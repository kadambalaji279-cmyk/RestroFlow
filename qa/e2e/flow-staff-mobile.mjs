import fs from 'node:fs';
import path from 'node:path';
import {
  OUT, BASE, api, apiLogin, launch, wireErrors, uiLogin, logoutUi, shot, makeReport,
  clearToasts, waitToast, dialog,
} from './lib.mjs';

const report = makeReport('flow-staff-mobile');
const errors = report.errors;
const staff = JSON.parse(fs.readFileSync(path.join(OUT, 'e2e-staff.json'), 'utf8'));
const browser = await launch();

const admin = await apiLogin('admin@restroflow.com', 'Admin@123');
const adminToken = admin.token;

/* ------------------------------------------------------------------ */
/* DESKTOP STAFF SESSION                                              */
/* ------------------------------------------------------------------ */
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
wireErrors(page, errors, 'staff-desktop');

await report.section('Staff login & role-filtered navigation', async () => {
  await uiLogin(page, staff.email, staff.password);
  report.check('staff logged in via UI', page.url().includes('/dashboard'));
  const navText = await page.locator('aside nav').first().innerText();
  const allowed = ['Dashboard', 'New Order (POS)', 'Orders', 'Tables', 'Menu', 'Invoices', 'Payments', 'Customers'];
  const blocked = ['Inventory', 'Reports', 'Employees', 'Settings'];
  report.check('staff nav shows all operation links', allowed.every((l) => navText.includes(l)), navText.replace(/\s+/g, ' '));
  report.check('staff nav hides admin-only links', blocked.every((l) => !navText.includes(l)), navText.replace(/\s+/g, ' '));
  const body = await page.locator('body').innerText();
  report.check('staff identity shown as Staff', body.includes(staff.name) && body.includes('Staff'), staff.name);
  await shot(page, 'staff-01-dashboard');
});

await report.section('Admin-only routes are blocked in the staff UI', async () => {
  for (const route of ['/inventory', '/reports', '/employees', '/settings']) {
    await page.goto(`${BASE}${route}`, { waitUntil: 'domcontentloaded' });
    const heading = page.getByRole('heading', { name: 'Admin access required' });
    await heading.waitFor({ timeout: 15000 });
    const back = page.getByRole('link', { name: /Back to Dashboard/ });
    report.check(`${route} shows Admin access required + Back to Dashboard for staff`, (await back.count()) === 1, '');
  }
  await shot(page, 'staff-02-blocked');
});

await report.section('Menu & customers: staff sees read-only controls', async () => {
  await page.goto(`${BASE}/menu`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: 'Menu' }).first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(900);
  report.check('staff menu has no Add Item / Manage Categories', (await page.getByRole('button', { name: /Add Item/ }).count()) === 0 && (await page.getByRole('button', { name: /Manage Categories/ }).count()) === 0);
  report.check('staff menu has no Edit/Delete dish buttons', (await page.locator('button[aria-label^="Edit "]').count()) === 0 && (await page.locator('button[aria-label^="Delete "]').count()) === 0);
  const menuBody = await page.locator('body').innerText();
  report.check('staff menu shows "Order from the POS" hint instead', menuBody.includes('Order from the POS'), menuBody.slice(0, 200));
  report.check('staff menu keeps search/filter controls', (await page.locator('select[aria-label="Filter by availability"]').count()) === 1);
  await shot(page, 'staff-03-menu');

  await page.goto(`${BASE}/customers`, { waitUntil: 'domcontentloaded' });
  await page.getByText('Total Customers').waitFor({ timeout: 15000 });
  await page.waitForTimeout(900);
  report.check('staff can still add customers', (await page.getByRole('button', { name: /Add Customer/ }).count()) >= 1);
  report.check('staff customers table has View but no Edit/Delete', (await page.getByRole('button', { name: /View/ }).count()) >= 1 && (await page.locator('button[aria-label^="Edit "]').count()) === 0 && (await page.locator('button[aria-label^="Delete "]').count()) === 0);
});

await report.section('Staff POS: order -> prepare -> ready -> invoice -> cash payment', async () => {
  const staffAuth = await apiLogin(staff.email, staff.password);
  const staffToken = staffAuth.token;
  report.check('staff login returns STAFF role', staffAuth.user?.role === 'STAFF', staffAuth.user?.role);

  // Backend RBAC spot checks with the staff token
  for (const [label, url] of [['inventory', '/inventory/ingredients'], ['reports', '/reports'], ['employees', '/users']]) {
    const res = await api('GET', url, { token: staffToken });
    report.check(`staff API is forbidden from ${label} (403)`, res.status === 403, `got ${res.status}`);
  }

  const tables = (await api('GET', '/tables', { token: staffToken })).data;
  const menu = (await api('GET', '/menu-items', { token: staffToken })).data;
  const table = tables.filter((t) => t.status === 'AVAILABLE').sort((a, b) => a.number.localeCompare(b.number))[0];
  const item = menu.find((m) => m.available && m.name === 'Masala Dosa') || menu.find((m) => m.available);
  report.check('staff POS baseline: available table + dish', Boolean(table && item), JSON.stringify({ table: table?.number, item: item?.name }));

  await page.goto(`${BASE}/pos`, { waitUntil: 'domcontentloaded' });
  await page.getByText('1 · Select Table').waitFor({ timeout: 15000 });
  await page.getByRole('button', { name: new RegExp(`^${table.number}\\b`) }).first().click();
  const card = page.locator('article').filter({ has: page.locator('h3', { hasText: new RegExp(`^${item.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) }) }).first();
  await card.getByRole('button', { name: 'Add', exact: true }).click();
  const aside = page.locator('aside').filter({ hasText: 'Current Order' }).first();
  await page.waitForFunction(() => {
    const a = [...document.querySelectorAll('aside')].find((el) => el.innerText.includes('Current Order'));
    return a && !a.innerText.includes('Calculating') && a.innerText.includes('Total Payable');
  }, null, { timeout: 12000 });
  await aside.getByRole('button', { name: /Place Order/ }).click();
  const dlg = await dialog(page, 'Confirm Order');
  await dlg.getByRole('button', { name: /Confirm & Send to Kitchen/ }).click();
  const success = page.locator('[role="dialog"]').filter({ hasText: 'Order sent to the kitchen!' }).first();
  await success.waitFor({ timeout: 15000 });
  const orderNumber = (await success.innerText()).match(/ORD-\d{8}-\d{4}/)?.[0];
  report.check('staff placed an order from the POS UI', Boolean(orderNumber), String(orderNumber));

  const list = await api('GET', `/orders?search=${encodeURIComponent(orderNumber)}`, { token: staffToken });
  const orderId = list.data?.content?.find((o) => o.orderNumber === orderNumber)?.id;
  report.check('order persisted and visible through staff API', Boolean(orderId), JSON.stringify(list.data).slice(0, 160));

  // Prepare the kitchen workflow
  await success.getByRole('button', { name: 'View Order' }).click();
  await page.waitForURL(`**/orders/${orderId}`, { timeout: 10000 });
  await page.getByText('Next Steps').waitFor({ timeout: 20000 });
  await page.getByRole('button', { name: /Start Preparing/ }).click();
  await page.getByRole('button', { name: /Mark Ready/ }).waitFor({ timeout: 10000 });
  await clearToasts(page);
  await page.getByRole('button', { name: /Mark Ready/ }).click();
  const collect = page.locator('[data-testid="collect-payment"]');
  await collect.waitFor({ timeout: 15000 });
  report.check('staff can drive READY state and sees Generate Invoice & Collect', (await collect.innerText()).includes('Generate Invoice & Collect'), await collect.innerText());
  await shot(page, 'staff-04-order-ready');

  await collect.click();
  const payDlg = await dialog(page, 'Record Payment');
  await payDlg.getByRole('button', { name: /^Cash/ }).click();
  await page.fill('#pay-notes', 'Staff cash sale');
  await payDlg.locator('button[type="submit"]').click();
  await waitToast(page, 'Payment recorded', 12000);
  await page.getByText('This order is completed and fully settled.').waitFor({ timeout: 12000 });
  await clearToasts(page);

  const order = (await api('GET', `/orders/${orderId}`, { token: staffToken })).data;
  report.check('order COMPLETED + PAID after staff cash payment', order.status === 'COMPLETED' && order.paymentStatus === 'PAID', `${order.status}/${order.paymentStatus}`);
  const invoice = (await api('GET', `/invoices/${order.invoice?.id}`, { token: staffToken })).data;
  report.check('invoice PAID with CASH and receipt reference', invoice.status === 'PAID' && invoice.paymentMethod === 'CASH' && (!invoice.paymentReference || /^CASH-/.test(invoice.paymentReference)), JSON.stringify({ s: invoice.status, m: invoice.paymentMethod, r: invoice.paymentReference }));
  report.check('invoice total matches order total', Number(invoice.totalAmount) === Number(order.totalAmount), `${invoice.totalAmount} vs ${order.totalAmount}`);
  const released = (await api('GET', '/tables', { token: staffToken })).data.find((t) => t.id === table.id);
  report.check('table released back to AVAILABLE', released.status === 'AVAILABLE' && !released.activeOrderId, JSON.stringify({ s: released.status, a: released.activeOrderId }));

  // Billing list reflects the paid invoice for staff too
  await page.goto(`${BASE}/billing`, { waitUntil: 'domcontentloaded' });
  await page.getByPlaceholder('Search invoice #, order, customer…').waitFor({ timeout: 12000 });
  await page.getByPlaceholder('Search invoice #, order, customer…').fill(invoice.invoiceNumber);
  await page.waitForTimeout(900);
  const rowText = await page.locator('table').innerText();
  report.check('staff billing search shows our paid CASH invoice', rowText.includes(invoice.invoiceNumber) && rowText.includes('Paid') && rowText.includes('Cash'), rowText.slice(0, 200));
  await page.getByPlaceholder('Search invoice #, order, customer…').fill('');
  await page.waitForTimeout(500);
});

/* ------------------------------------------------------------------ */
/* DEACTIVATED STAFF CANNOT SIGN IN                                   */
/* ------------------------------------------------------------------ */
await report.section('Deactivated employee is locked out', async () => {
  const users = (await api('GET', '/users', { token: adminToken })).data;
  const target = users.find((u) => u.email === staff.email);
  report.check('staff account exists for lockout test', Boolean(target?.id), JSON.stringify(target));
  const deactivate = await api('PUT', `/users/${target.id}`, {
    token: adminToken,
    body: { name: target.name, email: target.email, password: null, role: target.role, phone: target.phone || null, active: false },
  });
  report.check('admin deactivates staff account', deactivate.status === 200 && deactivate.data.active === false, `got ${deactivate.status}`);

  const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page2 = await ctx2.newPage();
  wireErrors(page2, errors, 'staff-lockout', { allowHttpFailures: { 401: 1, 403: 1 } });
  await page2.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
  await page2.waitForSelector('#email');
  await page2.fill('#email', staff.email);
  await page2.fill('#password', staff.password);
  await page2.click('button[type="submit"]');
  const alert = page2.locator('[role="alert"]').first();
  await alert.waitFor({ timeout: 12000 });
  const alertText = await alert.innerText();
  report.check('inactive staff sees an error alert on login', alertText.trim().length > 5, alertText.replace(/\s+/g, ' ').slice(0, 200));
  report.check('inactive staff stays on the login page', page2.url().includes('/login'), page2.url());
  await shot(page2, 'staff-05-lockout');
  await ctx2.close();

  const reactivate = await api('PUT', `/users/${target.id}`, {
    token: adminToken,
    body: { name: target.name, email: target.email, password: null, role: target.role, phone: target.phone || null, active: true },
  });
  report.check('admin reactivates staff account', reactivate.status === 200 && reactivate.data.active === true, `got ${reactivate.status}`);
  const relogin = await api('POST', '/auth/login', { body: { email: staff.email, password: staff.password } });
  report.check('reactivated staff can log in again', relogin.status === 200 && Boolean(relogin.data?.token), `got ${relogin.status}`);
});

await context.close();

/* ------------------------------------------------------------------ */
/* MOBILE 390x844                                                     */
/* ------------------------------------------------------------------ */
const mobileCtx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 2,
});
const mpage = await mobileCtx.newPage();
wireErrors(mpage, errors, 'staff-mobile');

async function assertNoOverflow(label) {
  const info = await mpage.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  report.check(`${label}: no horizontal overflow`, info.sw <= info.iw + 1, JSON.stringify(info));
}

await report.section('Mobile: login, routes, cart drawer & nav drawer', async () => {
  await mpage.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
  await mpage.waitForSelector('#email');
  await assertNoOverflow('mobile login');
  await shot(mpage, 'staff-06-mobile-login');

  await uiLogin(mpage, staff.email, staff.password);
  await assertNoOverflow('mobile dashboard');
  await shot(mpage, 'staff-07-mobile-dashboard');

  for (const route of ['/orders', '/tables', '/menu', '/billing', '/payments', '/customers']) {
    await mpage.goto(`${BASE}${route}`, { waitUntil: 'domcontentloaded' });
    await mpage.waitForTimeout(1200);
    await assertNoOverflow(`mobile ${route}`);
  }

  // POS on mobile: add an item, open the cart drawer, bump the qty, close it
  await mpage.goto(`${BASE}/pos`, { waitUntil: 'domcontentloaded' });
  await mpage.getByText('1 · Select Table').waitFor({ timeout: 15000 });
  await assertNoOverflow('mobile /pos');
  const tables = (await api('GET', '/tables', { token: adminToken })).data;
  const table = tables.filter((t) => t.status === 'AVAILABLE')[0];
  await mpage.getByRole('button', { name: new RegExp(`^${table.number}\\b`) }).first().click();
  const menu = (await api('GET', '/menu-items', { token: adminToken })).data;
  const item = menu.find((m) => m.available);
  const card = mpage.locator('article').filter({ has: mpage.locator('h3', { hasText: new RegExp(`^${item.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) }) }).first();
  await card.getByRole('button', { name: 'Add', exact: true }).click();
  await mpage.getByRole('button', { name: /View Cart/ }).click();
  const drawerClose = mpage.locator('button[aria-label="Close cart"]');
  await drawerClose.waitFor({ timeout: 8000 });
  const drawer = drawerClose.locator('xpath=../..');
  const drawerText = await drawer.innerText();
  report.check('mobile cart drawer opens with Your Order', drawerText.includes('Your Order') && drawerText.includes(item.name), drawerText.replace(/\s+/g, ' ').slice(0, 200));
  await drawer.locator(`button[aria-label="Increase ${item.name}"]`).click();
  await mpage.waitForTimeout(300);
  report.check('mobile cart qty increments to 2', (await drawer.innerText()).includes('× 2'), (await drawer.innerText()).replace(/\s+/g, ' ').slice(0, 200));
  await shot(mpage, 'staff-08-mobile-cart');
  await drawerClose.click();
  await drawerClose.waitFor({ state: 'detached', timeout: 6000 });
  report.check('mobile cart drawer closes', (await mpage.locator('button[aria-label="Close cart"]').count()) === 0);

  // Mobile navigation drawer
  await mpage.getByRole('button', { name: 'Open navigation' }).click();
  const closeNav = mpage.getByRole('button', { name: 'Close navigation' });
  await closeNav.waitFor({ timeout: 6000 });
  report.check('mobile nav drawer lists links and hides admin links', (await mpage.locator('aside nav').first().innerText()).includes('New Order (POS)') && !(await mpage.locator('aside nav').first().innerText()).includes('Inventory'));
  await closeNav.click();
  await closeNav.waitFor({ state: 'detached', timeout: 6000 });
  report.check('mobile nav drawer closes', (await mpage.getByRole('button', { name: 'Close navigation' }).count()) === 0);
});

await mobileCtx.close();
await browser.close();
const ok = report.summary();
process.exit(ok ? 0 : 1);

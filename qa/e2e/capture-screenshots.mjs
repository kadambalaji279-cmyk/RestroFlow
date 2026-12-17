import fs from 'node:fs';
import path from 'node:path';
import { BASE, api, apiLogin, launch, uiLogin } from './lib.mjs';

// Read-only capture pass: navigate and screenshot only, no mutations.
const OUT_DIR = 'C:/Users/lenovo/Downloads/RestroFlow/screenshots';
fs.mkdirSync(OUT_DIR, { recursive: true });

const browser = await launch();
const admin = await apiLogin('admin@restroflow.com', 'Admin@123');
const token = admin.token;
const invoice = (await api('GET', '/invoices?size=1', { token })).data.content[0];
const order = (await api('GET', '/orders?size=1', { token })).data.content[0];

async function capture(page, name, url, readyText) {
  await page.goto(`${BASE}${url}`, { waitUntil: 'domcontentloaded' });
  if (readyText) {
    await page.getByText(readyText, { exact: false }).first().waitFor({ timeout: 20000 }).catch(() => {});
  }
  await page.waitForTimeout(1500);
  const file = path.join(OUT_DIR, `${name}.png`);
  await page.screenshot({ path: file });
  console.log('captured', name, '->', url);
}

// Desktop
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#email');
await page.waitForTimeout(800);
await page.screenshot({ path: path.join(OUT_DIR, '01-login.png') });
console.log('captured 01-login');

await uiLogin(page, 'admin@restroflow.com', 'Admin@123');
await page.waitForTimeout(1500);
await page.screenshot({ path: path.join(OUT_DIR, '02-dashboard.png') });
console.log('captured 02-dashboard');

const pages = [
  ['03-pos', '/pos', 'Select Table'],
  ['04-orders', '/orders', 'Orders'],
  ['05-order-detail', `/orders/${order.id}`, 'Next Steps'],
  ['06-tables', '/tables', 'Tables'],
  ['07-menu', '/menu', 'Menu'],
  ['08-billing', '/billing', 'Invoices'],
  ['09-invoice-detail', `/billing/${invoice.id}`, invoice.invoiceNumber],
  ['10-payments', '/payments', 'Payments'],
  ['11-customers', '/customers', 'Customers'],
  ['12-inventory', '/inventory', 'Ingredients'],
  ['13-reports', '/reports', 'Reports & Analytics'],
  ['14-employees', '/employees', 'Employees & Roles'],
  ['15-settings', '/settings', 'Settings'],
];
for (const [name, url, ready] of pages) await capture(page, name, url, ready);
await ctx.close();

// Mobile
const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
const mpage = await mctx.newPage();
await uiLogin(mpage, 'admin@restroflow.com', 'Admin@123');
await mpage.waitForTimeout(1200);
await mpage.screenshot({ path: path.join(OUT_DIR, '16-mobile-dashboard.png') });
console.log('captured 16-mobile-dashboard');
await mpage.goto(`${BASE}/pos`, { waitUntil: 'domcontentloaded' });
await mpage.getByText('1 · Select Table').waitFor({ timeout: 20000 });
await mpage.waitForTimeout(1200);
await mpage.screenshot({ path: path.join(OUT_DIR, '17-mobile-pos.png') });
console.log('captured 17-mobile-pos');
await mctx.close();

await browser.close();
console.log('done');

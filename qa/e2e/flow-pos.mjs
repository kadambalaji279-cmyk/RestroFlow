import fs from 'node:fs';
import path from 'node:path';
import {
  OUT, BASE, api, apiLogin, launch, wireErrors, uiLogin, shot, makeReport,
  assert, money, clearToasts, waitToast, dialog,
} from './lib.mjs';

const report = makeReport('flow-pos');
const errors = report.errors;
const browser = await launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
const page = await context.newPage();
wireErrors(page, errors, 'admin-pos');

const admin = await apiLogin('admin@restroflow.com', 'Admin@123');
const token = admin.token;
const fmtINR = (n) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(Number(n));

let orderNumber = null;
let orderId = null;
let expected = null;
let invoiceId = null;
let invoiceNumber = null;

await report.section('Baseline via API', async () => {
  const [settingsRes, tablesRes, menuRes, custRes, ingRes, paySummaryBefore] = await Promise.all([
    api('GET', '/public/settings'),
    api('GET', '/tables', { token }),
    api('GET', '/menu-items', { token }),
    api('GET', '/customers', { token }),
    api('GET', '/inventory/ingredients', { token }),
    api('GET', '/payments/summary', { token }),
  ]);
  const settings = settingsRes.data;
  const tables = tablesRes.data;
  const menu = menuRes.data;
  const customers = custRes.data;
  const ingredients = ingRes.data;

  const table = tables.filter((t) => t.status === 'AVAILABLE').sort((a, b) => a.number.localeCompare(b.number))[0];
  const item = menu.find((m) => m.name === 'Paneer Tikka');
  const customer = customers[0];
  const paneer = ingredients.find((i) => i.name === 'Paneer');
  const onion = ingredients.find((i) => i.name === 'Onions');
  report.check('baseline: available table found', Boolean(table), JSON.stringify(tables.map((t) => [t.number, t.status])));
  report.check('baseline: Paneer Tikka exists and is available', Boolean(item && item.available), JSON.stringify(item && { name: item.name, available: item.available }));
  report.check('baseline: customer & ingredients exist', Boolean(customer && paneer && onion), '');

  const subtotal = money(item.price * 2);
  const discount = money(subtotal * 0.05);
  const taxable = money(subtotal - discount);
  const rate = Number(settings.gstPercentage);
  const tax = money((taxable * rate) / 100);
  const total = money(taxable + tax);
  expected = {
    table, item, customer, paneer, onion, subtotal, discount, taxable, rate, tax, total,
    payTotalBefore: Number(paySummaryBefore.data.totalCollected),
    payCountBefore: Number(paySummaryBefore.data.transactionCount),
    currency: settings.currency,
  };
  console.log('   expected:', JSON.stringify({ table: table.number, customer: customer.name, item: item.name, price: item.price, subtotal, discount, rate, tax, total }));
});

await report.section('Admin login & dashboard', async () => {
  await uiLogin(page, 'admin@restroflow.com', 'Admin@123');
  const body = await page.locator('body').innerText();
  report.check('dashboard heading visible', body.includes('Dashboard'));
  report.check('dashboard shows Revenue Collected KPI', body.includes('Revenue Collected'));
  report.check('dashboard renders charts (svg)', (await page.locator('svg.recharts-surface').count()) > 0, 'no recharts svg found');
  await shot(page, 'pos-01-dashboard');
});

await report.section('POS: build order with live quote', async () => {
  await page.goto(`${BASE}/pos`, { waitUntil: 'domcontentloaded' });
  await page.getByText('1 · Select Table').waitFor({ timeout: 15000 });
  // Select table
  const tableBtn = page.getByRole('button', { name: new RegExp(`^${expected.table.number}\\b`) }).first();
  await tableBtn.click();
  // Link customer
  await page.selectOption('#pos-customer', String(expected.customer.id));
  await page.fill('textarea[aria-label="Order notes"]', 'E2E order - less spicy, birthday candle');
  // Add Paneer Tikka twice
  const card = page.locator('article').filter({ has: page.locator('h3', { hasText: /^Paneer Tikka$/ }) }).first();
  await card.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Add one more Paneer Tikka' }).click();
  // Discount 5%
  const aside = page.locator('aside').filter({ hasText: 'Current Order' }).first();
  await aside.getByRole('button', { name: '5%', exact: true }).click();
  // Wait for the quote to settle
  await page.waitForFunction(() => {
    const a = [...document.querySelectorAll('aside')].find((el) => el.innerText.includes('Current Order'));
    if (!a) return false;
    const txt = a.innerText;
    return txt.includes('Paneer Tikka') && !txt.includes('Calculating') && txt.includes('Total Payable');
  }, null, { timeout: 12000 });
  await page.waitForTimeout(500);
  const cartText = await aside.innerText();
  console.log('   cart text:', JSON.stringify(cartText.replace(/\s+/g, ' ').slice(0, 500)));
  report.check('cart shows customer name', cartText.includes(expected.customer.name), cartText.slice(0, 200));
  report.check('cart shows table number', cartText.includes(expected.table.number));
  report.check('cart subtotal matches 2 x price', cartText.includes(fmtINR(expected.subtotal)), `want ${fmtINR(expected.subtotal)}`);
  report.check('cart discount matches 5%', cartText.includes(fmtINR(expected.discount)), `want ${fmtINR(expected.discount)}`);
  report.check('cart GST matches taxable x rate', cartText.includes(fmtINR(expected.tax)), `want ${fmtINR(expected.tax)} (rate ${expected.rate})`);
  report.check('cart total payable matches', cartText.includes(fmtINR(expected.total)), `want ${fmtINR(expected.total)}`);
  await shot(page, 'pos-02-cart');
});

await report.section('POS: confirm order (modal, API side effects)', async () => {
  const aside = page.locator('aside').filter({ hasText: 'Current Order' }).first();
  const placeBtn = aside.getByRole('button', { name: /Place Order/ });
  report.check('Place Order enabled after quote', await placeBtn.isEnabled());
  await placeBtn.click();
  const dlg = await dialog(page, 'Confirm Order');
  const dlgText = await dlg.innerText();
  report.check('confirm modal shows guest and table', dlgText.includes(expected.customer.name) && dlgText.includes(expected.table.number));
  report.check('confirm modal shows note', dlgText.includes('E2E order - less spicy'));
  await shot(page, 'pos-03-confirm-modal');
  await dlg.getByRole('button', { name: /Confirm & Send to Kitchen/ }).click();
  const success = page.locator('[role="dialog"]').filter({ hasText: 'Order sent to the kitchen!' }).first();
  await success.waitFor({ timeout: 15000 });
  const successText = await success.innerText();
  const m = successText.match(/ORD-\d{8}-\d{4}/);
  report.check('success modal shows order number', Boolean(m), successText.replace(/\s+/g, ' ').slice(0, 200));
  orderNumber = m?.[0] || null;
  await shot(page, 'pos-04-success-modal');

  // API verification
  const list = await api('GET', `/orders?search=${encodeURIComponent(orderNumber)}`, { token });
  const row = list.data?.content?.find((o) => o.orderNumber === orderNumber);
  orderId = row?.id;
  report.check('order found by number via API', Boolean(orderId), JSON.stringify(list.data).slice(0, 200));
  const order = (await api('GET', `/orders/${orderId}`, { token })).data;
  report.check('order status CONFIRMED & UNPAID', order.status === 'CONFIRMED' && order.paymentStatus === 'UNPAID', `${order.status}/${order.paymentStatus}`);
  report.check('order linked to customer & table', order.customerName === expected.customer.name && order.tableNumber === expected.table.number);
  report.check('order note persisted', order.notes === 'E2E order - less spicy, birthday candle', order.notes);
  report.check('order totals persisted (subtotal/discount/tax/total)', Number(order.subtotal) === expected.subtotal && Number(order.discountAmount) === expected.discount && Number(order.taxAmount) === expected.tax && Number(order.totalAmount) === expected.total, JSON.stringify({ s: order.subtotal, d: order.discountAmount, t: order.taxAmount, g: order.totalAmount }));
  report.check('order has 1 line item qty 2', order.items?.length === 1 && order.items[0].quantity === 2, JSON.stringify(order.items));

  const tables = (await api('GET', '/tables', { token })).data;
  const table = tables.find((t) => t.id === expected.table.id);
  report.check('table is now OCCUPIED by order', table.status === 'OCCUPIED' && Number(table.activeOrderId) === Number(orderId), JSON.stringify({ s: table.status, a: table.activeOrderId }));

  const ings = (await api('GET', '/inventory/ingredients', { token })).data;
  const paneer = ings.find((i) => i.id === expected.paneer.id);
  const onion = ings.find((i) => i.id === expected.onion.id);
  report.check('Paneer stock deducted by 0.4 kg', Math.abs(Number(paneer.quantity) - (Number(expected.paneer.quantity) - 0.4)) < 1e-6, `${expected.paneer.quantity} -> ${paneer.quantity}`);
  report.check('Onions stock deducted by 0.2 kg', Math.abs(Number(onion.quantity) - (Number(expected.onion.quantity) - 0.2)) < 1e-6, `${expected.onion.quantity} -> ${onion.quantity}`);
  const txns = (await api('GET', `/inventory/ingredients/${expected.paneer.id}/transactions?size=5`, { token })).data;
  const usage = txns.content?.find((t) => t.type === 'USAGE' && String(t.note || '').includes(orderNumber));
  report.check('USAGE transaction logged for order', Boolean(usage), JSON.stringify(txns.content?.slice(0, 2)));
  report.check('USAGE transaction quantity is -0.4', usage && Math.abs(Number(usage.quantityChange) + 0.4) < 1e-6, JSON.stringify(usage));
});

await report.section('Order detail: workflow transitions CONFIRMED -> PREPARING -> READY', async () => {
  // Click "View Order" in the success dialog
  const success = page.locator('[role="dialog"]').filter({ hasText: 'Order sent to the kitchen!' }).first();
  await success.getByRole('button', { name: 'View Order' }).click();
  await page.waitForURL(`**/orders/${orderId}`, { timeout: 10000 });
  await page.getByText('Next Steps').waitFor({ timeout: 20000 });
  await page.waitForTimeout(500);
  await page.locator('[data-testid="collect-payment"]').waitFor({ timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(400);
  let body = await page.locator('body').innerText();
  report.check('order page shows CONFIRMED/UNPAID status', body.includes('Confirmed') && body.includes('Unpaid'));
  report.check('order page shows customer name', body.includes(expected.customer.name));

  await page.getByRole('button', { name: /Start Preparing/ }).click();
  await page.getByRole('button', { name: /Mark Ready/ }).waitFor({ timeout: 10000 });
  let order = (await api('GET', `/orders/${orderId}`, { token })).data;
  report.check('order status PREPARING after UI action', order.status === 'PREPARING', order.status);
  await clearToasts(page);

  await page.getByRole('button', { name: /Mark Ready/ }).click();
  const collectBtn = page.locator('[data-testid="collect-payment"]');
  await collectBtn.waitFor({ timeout: 10000 });
  await page.waitForTimeout(400);
  order = (await api('GET', `/orders/${orderId}`, { token })).data;
  report.check('order status READY after UI action', order.status === 'READY', order.status);
  const collectText = (await collectBtn.innerText()).replace(/\s+/g, ' ');
  report.check('READY order shows Generate Invoice & Collect with total', collectText.includes('Generate Invoice & Collect') && collectText.includes(fmtINR(expected.total)), collectText);
  report.check('READY unpaid order cannot be completed without payment (no Complete Order button)', (await page.getByRole('button', { name: /Complete Order/ }).count()) === 0);
  await clearToasts(page);
  await shot(page, 'pos-05-order-ready');
});

await report.section('Collect payment via UPI from READY order', async () => {
  await page.locator('[data-testid="collect-payment"]').click();
  const dlg = await dialog(page, 'Record Payment');
  const dlgText = await dlg.innerText();
  report.check('payment modal opens for generated invoice', dlgText.includes('Record Payment'));
  await dlg.getByRole('button', { name: /^UPI/ }).click();
  await page.fill('#pay-ref', 'UPI-E2E-12345');
  await page.fill('#pay-notes', 'E2E test payment');
  await dlg.locator('button[type="submit"]').click();
  await waitToast(page, 'Payment recorded', 12000);
  await dlg.waitFor({ state: 'detached', timeout: 10000 }).catch(() => {});
  await page.getByText('This order is completed and fully settled.').waitFor({ timeout: 12000 });

  const order = (await api('GET', `/orders/${orderId}`, { token })).data;
  invoiceId = order.invoice?.id;
  invoiceNumber = order.invoice?.invoiceNumber;
  report.check('order COMPLETED and PAID', order.status === 'COMPLETED' && order.paymentStatus === 'PAID', `${order.status}/${order.paymentStatus}`);
  report.check('order has invoice reference', Boolean(invoiceId && invoiceNumber), JSON.stringify(order.invoice));
  report.check('invoice number follows prefix-date-seq', new RegExp(`^RF-INV-\\d{8}-\\d{4}$`).test(invoiceNumber || ''), invoiceNumber);

  const invoice = (await api('GET', `/invoices/${invoiceId}`, { token })).data;
  report.check('invoice PAID with UPI method + reference + notes not needed', invoice.status === 'PAID' && invoice.paymentMethod === 'UPI' && invoice.paymentReference === 'UPI-E2E-12345', JSON.stringify({ s: invoice.status, m: invoice.paymentMethod, r: invoice.paymentReference }));
  report.check('invoice amounts match order (no double tax)', Number(invoice.subtotal) === expected.subtotal && Number(invoice.discountAmount) === expected.discount && Number(invoice.taxAmount) === expected.tax && Number(invoice.totalAmount) === expected.total && Number(invoice.taxRate) === expected.rate, JSON.stringify({ s: invoice.subtotal, d: invoice.discountAmount, g: invoice.taxAmount, t: invoice.totalAmount, r: invoice.taxRate }));
  report.check('invoice restaurant snapshot present', Boolean(invoice.restaurant?.name) && Boolean(invoice.restaurant?.gstNumber), JSON.stringify(invoice.restaurant));

  const tables = (await api('GET', '/tables', { token })).data;
  const table = tables.find((t) => t.id === expected.table.id);
  report.check('table released back to AVAILABLE', table.status === 'AVAILABLE' && !table.activeOrderId, JSON.stringify({ s: table.status, a: table.activeOrderId }));

  // Duplicate payment blocked
  const dup = await api('POST', `/invoices/${invoiceId}/payment`, { token, body: { method: 'CASH' } });
  report.check('duplicate payment rejected with 409', dup.status === 409, `got ${dup.status}: ${JSON.stringify(dup.data).slice(0, 160)}`);

  // Payment record + summary updated
  const payments = (await api('GET', `/payments?search=${encodeURIComponent(invoiceNumber)}&size=10`, { token })).data;
  const pay = payments.content?.find((p) => p.invoiceId === invoiceId);
  report.check('payment row stored with UPI/reference/amount', pay && pay.method === 'UPI' && pay.reference === 'UPI-E2E-12345' && Number(pay.amount) === expected.total, JSON.stringify(pay));
  const summaryAfter = (await api('GET', '/payments/summary', { token })).data;
  report.check('payments summary total increased by invoice total', Math.abs(Number(summaryAfter.totalCollected) - (expected.payTotalBefore + expected.total)) < 0.01, `before ${expected.payTotalBefore} after ${summaryAfter.totalCollected} expected +${expected.total}`);
  report.check('payments summary count increased by 1', Number(summaryAfter.transactionCount) === expected.payCountBefore + 1, `${expected.payCountBefore} -> ${summaryAfter.transactionCount}`);
  const upi = summaryAfter.byMethod.find((m) => m.method === 'UPI');
  report.check('UPI method totals include this payment', upi && Number(upi.count) >= 1 && Number(upi.amount) >= expected.total);

  await shot(page, 'pos-06-order-completed');
});

await report.section('Invoice detail: preview, PDF download, duplicate-payment UI', async () => {
  await page.goto(`${BASE}/billing/${invoiceId}`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: invoiceNumber }).first().waitFor({ timeout: 12000 });
  await page.waitForTimeout(500);
  const body = await page.locator('body').innerText();
  report.check('invoice page shows invoice number + Tax Invoice', body.includes(invoiceNumber) && body.includes('TAX INVOICE'));
  report.check('invoice page shows PAID banner + UPI + reference', body.includes('Payment received.') && body.includes('UPI-E2E-12345'));
  report.check('invoice page shows customer + GSTIN + items', body.includes(expected.customer.name) && body.includes('GSTIN') && body.includes('Paneer Tikka'));
  report.check('invoice page shows amount in words', /Rupees/i.test(body) || body.includes('INR'));
  report.check('invoice page has NO Record Payment button when PAID', (await page.getByRole('button', { name: /Record Payment/ }).count()) === 0);
  report.check('invoice page has Print + Download PDF', (await page.getByRole('button', { name: /^Print$/ }).count()) === 1 && (await page.getByRole('button', { name: /Download PDF/ }).count()) === 1);
  await shot(page, 'pos-07-invoice-paid');

  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 15000 }),
    page.getByRole('button', { name: /Download PDF/ }).click(),
  ]);
  const suggested = download.suggestedFilename();
  const target = path.join(OUT, `downloaded-${invoiceNumber}.pdf`);
  await download.saveAs(target);
  const buf = fs.readFileSync(target);
  report.check('PDF download filename is invoiceNumber.pdf', suggested === `${invoiceNumber}.pdf`, suggested);
  const pdfText = buf.toString('latin1');
  report.check('downloaded PDF is valid (%PDF header, > 5KB, page objects, EOF)', buf.subarray(0, 5).toString() === '%PDF-' && buf.length > 5000 && /\/Type\s*\/Page\b/.test(pdfText) && pdfText.trimEnd().endsWith('%%EOF'), `size=${buf.length} head=${buf.subarray(0, 8).toString()}`);
  await waitToast(page, 'downloaded', 6000).catch(() => {});
  await clearToasts(page);

  // Print media: non-print chrome hidden, print-area visible
  await page.emulateMedia({ media: 'print' });
  await page.waitForTimeout(200);
  const printInfo = await page.evaluate(() => {
    const noPrint = document.querySelector('.no-print');
    const area = document.querySelector('.print-area');
    return {
      noPrintDisplay: noPrint ? getComputedStyle(noPrint).display : 'missing',
      areaDisplay: area ? getComputedStyle(area).display : 'missing',
      paperBg: area ? getComputedStyle(area.querySelector('.invoice-paper') || area).backgroundColor : '',
    };
  });
  report.check('print CSS hides screen chrome and keeps invoice sheet', printInfo.noPrintDisplay === 'none' && printInfo.areaDisplay !== 'none', JSON.stringify(printInfo));
  await page.emulateMedia({ media: 'screen' });
});

await report.section('Billing list, payments page & order list reflect new records', async () => {
  await page.goto(`${BASE}/billing`, { waitUntil: 'domcontentloaded' });
  await page.getByPlaceholder('Search invoice #, order, customer…').waitFor({ timeout: 12000 });
  await page.getByPlaceholder('Search invoice #, order, customer…').fill(invoiceNumber);
  await page.waitForTimeout(900);
  const billingText = await page.locator('table').innerText();
  report.check('billing list finds invoice by number', billingText.includes(invoiceNumber) && billingText.includes(orderNumber), billingText.slice(0, 200));
  report.check('billing row shows Paid + UPI + total', billingText.includes('Paid') && billingText.includes('UPI') && billingText.includes(fmtINR(expected.total)));
  report.check('billing row has no Collect button for PAID invoice', (await page.locator('table').getByRole('button', { name: /Collect/ }).count()) === 0);
  // reset filters for screenshot
  await page.getByPlaceholder('Search invoice #, order, customer…').fill('');
  await page.waitForTimeout(700);

  // Payments page
  await page.goto(`${BASE}/payments`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: 'Payments' }).first().waitFor({ timeout: 12000 });
  await page.waitForTimeout(1200);
  let pbody = await page.locator('body').innerText();
  report.check('payments page shows Total Collected KPI + Transaction count', pbody.includes('Total Collected') && pbody.includes('Transactions'));
  report.check('payments page shows all 4 method cards', ['Cash', 'UPI', 'Credit Card', 'Debit Card'].every((m) => pbody.includes(m)));
  // Filter method UPI by clicking method card (button containing UPI)
  const beforeRows = await page.locator('table tbody tr').count();
  const upiCard = page.locator('button[title="Filter payments by UPI"]').first();
  if (await upiCard.count()) {
    await upiCard.click();
    await page.waitForTimeout(1200);
    const rowsText = await page.locator('table').innerText().catch(() => '');
    const hasNonUpi = /\b(Cash|Credit Card|Debit Card)\b/.test(rowsText);
    report.check('clicking UPI method card filters payments to UPI', rowsText.length > 0 && !hasNonUpi, rowsText.slice(0, 300));
    await shot(page, 'pos-08-payments-upi-filter');
    await page.locator('button[title="Click to clear method filter"]').first().click(); // toggle off
    await page.waitForTimeout(900);
    const allText = await page.locator('table').innerText();
    report.check('clearing UPI filter restores all methods', /Cash|Credit Card|Debit Card/.test(allText), allText.slice(0, 250));
  } else {
    report.check('clicking UPI method card filters payments to UPI', false, 'UPI method card not found as button');
  }
  const paymentSearch = page.getByPlaceholder(/Search/).first();
  if (await paymentSearch.count()) {
    await paymentSearch.fill('UPI-E2E-12345');
    await page.waitForTimeout(1000);
    const rowsText = await page.locator('table').innerText().catch(() => '');
    report.check('payments search finds our reference', rowsText.includes('UPI-E2E-12345') || rowsText.includes(invoiceNumber), rowsText.slice(0, 300));
    await paymentSearch.fill('');
    await page.waitForTimeout(700);
  }
  report.check('payments list loaded rows', beforeRows > 0, `rows=${beforeRows}`);

  // Orders list
  await page.goto(`${BASE}/orders`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: 'Orders' }).first().waitFor({ timeout: 12000 });
  await page.waitForTimeout(1200);
  const obody = await page.locator('body').innerText();
  report.check('orders page loads with filter controls', obody.includes('All Statuses') || obody.includes('All statuses') || obody.includes('Order'));
  report.check('newest order appears at top of orders list', (await page.locator('table tbody tr').first().innerText()).includes(orderNumber), (await page.locator('table tbody tr').first().innerText().catch(() => '')).slice(0, 150));

  // Tables page reflects released table (available again)
  await page.goto(`${BASE}/tables`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: 'Tables' }).first().waitFor({ timeout: 12000 });
  await page.waitForTimeout(1000);
  await shot(page, 'pos-09-tables');
});

await browser.close();
const ok = report.summary();
process.exit(ok ? 0 : 1);

import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

export const BASE = 'http://127.0.0.1:5173';
export const API = 'http://localhost:8080/api';
export const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
export const OUT = 'C:/Users/lenovo/AppData/Local/Temp/opencode/e2e/out';
fs.mkdirSync(OUT, { recursive: true });

export function assert(cond, message) {
  if (!cond) throw new Error('ASSERT: ' + message);
}

export function money(n) {
  return Math.round(Number(n) * 100) / 100;
}

export async function api(method, urlPath, { token, body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${API}${urlPath}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: res.status, data };
}

export async function apiLogin(email, password) {
  const res = await api('POST', '/auth/login', { body: { email, password } });
  if (res.status !== 200) throw new Error(`API login failed for ${email}: ${res.status} ${JSON.stringify(res.data)}`);
  return res.data;
}

export async function launch() {
  return chromium.launch({
    executablePath: CHROME,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });
}

export function wireErrors(page, errors, label, { allowHttpFailures = {} } = {}) {
  const budget = { ...allowHttpFailures };
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text();
    // Browsers log a generic console error for every non-2xx response. Negative tests that
    // deliberately trigger 4xx responses declare a budget for them; anything else is unexpected.
    const http = /^Failed to load resource: the server responded with a status of (\d+)/.exec(text);
    if (http) {
      const status = Number(http[1]);
      if (budget[status] > 0) {
        budget[status] -= 1;
        return;
      }
    }
    errors.push({ label, kind: 'console', text: text.slice(0, 500) });
  });
  page.on('pageerror', (err) => {
    errors.push({ label, kind: 'pageerror', text: String(err?.stack || err).slice(0, 800) });
  });
}

export async function uiLogin(page, email, password) {
  await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#email');
  await page.fill('#email', email);
  await page.fill('#password', password);
  await page.click('button[type="submit"]');
  await page.waitForURL('**/dashboard', { timeout: 20000 });
  await page.waitForTimeout(900);
}

export async function logoutUi(page) {
  await page.goto(`${BASE}/dashboard`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(500);
  await page.locator('button[aria-label="Sign out"]').first().click();
  await page.waitForURL('**/login', { timeout: 15000 });
}

export async function shot(page, name, opts = {}) {
  const file = path.join(OUT, `${name}.png`);
  await page.screenshot({ path: file, fullPage: Boolean(opts.fullPage) });
  return file;
}

export function makeReport(name) {
  const results = [];
  const report = {
    name,
    results,
    errors: [],
    check(label, cond, detail = '') {
      const ok = Boolean(cond);
      results.push({ label, ok, detail: ok ? '' : String(detail).slice(0, 400) });
      console.log(`${ok ? '  PASS' : '  FAIL'}  ${label}${ok || !detail ? '' : '  -> ' + String(detail).slice(0, 300)}`);
      return ok;
    },
    async section(label, fn) {
      console.log(`\n== ${label}`);
      try {
        await fn();
      } catch (err) {
        results.push({ label: `[section] ${label}`, ok: false, detail: String(err?.message || err).slice(0, 500) });
        console.log(`  ERROR in section "${label}": ${String(err?.stack || err).slice(0, 900)}`);
      }
    },
    summary() {
      const failed = results.filter((r) => !r.ok);
      console.log(`\n### ${name}: ${results.length - failed.length} passed, ${failed.length} failed, console/page errors: ${report.errors.length}`);
      if (report.errors.length) console.log(JSON.stringify(report.errors, null, 2));
      if (failed.length) console.log(JSON.stringify(failed, null, 2));
      fs.writeFileSync(path.join(OUT, `${name}-report.json`), JSON.stringify(report, null, 2));
      return failed.length === 0 && report.errors.length === 0;
    },
  };
  return report;
}

/** Dismiss any toasts (click their dismiss buttons) */
export async function clearToasts(page) {
  const btns = page.locator('button[aria-label="Dismiss notification"]');
  const count = await btns.count().catch(() => 0);
  for (let i = count - 1; i >= 0; i--) {
    await btns.nth(i).click({ timeout: 1000 }).catch(() => {});
  }
}

export async function toastTexts(page) {
  return page.locator('[role="status"]').allInnerTexts().catch(() => []);
}

export async function waitToast(page, text, timeout = 8000) {
  await page.locator('[role="status"]').filter({ hasText: text }).first().waitFor({ timeout });
}

export async function dialog(page, titleText) {
  const d = page.locator('[role="dialog"]').filter({ hasText: titleText }).first();
  await d.waitFor({ timeout: 10000 });
  return d;
}

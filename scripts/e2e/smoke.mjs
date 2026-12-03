import { chromium } from '@playwright/test';

export async function browserSmoke(password, verifyOwners) {
  let browser;
  try {
    verifyOwners();
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await page.goto('http://127.0.0.1:5173/', { waitUntil: 'domcontentloaded', timeout: 15000 });
    await page.getByRole('heading', { name: 'Sign in' }).waitFor();
    const before = await page.evaluate(async () => (await fetch('/api/v1/auth/me')).status);
    if (before !== 401) throw new Error(`Anonymous session check returned ${before}`);
    await page.getByLabel('Email').fill('borrower@example.test');
    await page.getByLabel('Password').fill(password);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.getByRole('heading', { name: 'Welcome, Demo Borrower' }).waitFor();
    const session = await page.evaluate(async () => { const r = await fetch('/api/v1/auth/me'); const body = await r.json(); return { status: r.status, role: body?.data?.user?.role }; });
    if (session.status !== 200 || session.role !== 'BORROWER') throw new Error('Authenticated session did not round-trip through the proxy');
    const catalog = await page.evaluate(async () => { const r = await fetch('/api/v1/assets'); const body = await r.json(); return { status: r.status, items: body?.data?.items?.map(item => item.assetCode) }; });
    if (catalog.status !== 200 || !catalog.items?.includes('E2E-PENDING')) throw new Error('Database-backed catalog fixture was not returned through the proxy');
    await page.reload();
    await page.getByRole('heading', { name: 'Welcome, Demo Borrower' }).waitFor();
    await page.getByRole('button', { name: 'Sign out' }).click();
    await page.getByRole('heading', { name: 'Sign in' }).waitFor();
    if (await page.evaluate(async () => (await fetch('/api/v1/auth/me')).status) !== 401) throw new Error('Logged-out session remained active');
    console.log('Browser smoke PASS: Vite, API proxy, login/session/reload/logout and database-backed catalog');
  } finally { if (browser) await browser.close(); }
}

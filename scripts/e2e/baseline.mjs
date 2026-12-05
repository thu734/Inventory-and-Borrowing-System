import { chromium, expect } from '@playwright/test';
import { createHash, randomUUID } from 'node:crypto';
import { hash } from 'argon2';
import { mkdir } from 'node:fs/promises';
import { assertReport, assertReportLayout, longModelName, longAssetCode, longReportCategory } from './reports.assertions.mjs';

const origin = 'http://127.0.0.1:5173';
// Shared navigation works at desktop and collapsed-menu widths.
export async function selectTask(page, name) {
  const link = page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name, exact: true });
  if (!await link.isVisible()) await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await link.click();
  await expect(page.getByRole('heading', { name, level: 1, exact: true })).toBeVisible();
}

async function verifyCustodianDialog(page, trigger, name) {
  await trigger.click();
  const dialog = page.getByRole('dialog', { name });
  const cancel = dialog.getByRole('button', { name: 'Cancel', exact: true });
  const confirm = dialog.getByRole('button', { name: /Confirm (checkout|return)/ });
  await expect(dialog).toHaveAttribute('aria-modal', 'true');
  await expect(cancel, 'safe action has initial focus').toBeFocused();
  await page.keyboard.press('Tab');
  await expect(confirm).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(cancel, 'safe action regains focus with Shift+Tab').toBeFocused();
  await page.mouse.click(5, 5);
  await expect(dialog).toBeVisible();
  await expect(cancel, 'outside pointer interaction retains safe focus').toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await trigger.click();
}

const route = async (page, path) => page.evaluate(async path => {
  const response = await fetch(`/api/v1${path}`);
  return { status: response.status, body: await response.json() };
}, path);

async function reportOracle(db) {
  const byCategory = await db.$queryRaw`SELECT m.category, count(*)::int AS count FROM "Asset" a JOIN "EquipmentModel" m ON m.id=a."equipmentModelId" GROUP BY m.category ORDER BY m.category COLLATE "C"`;
  const byServiceability = { SERVICEABLE: 0, MAINTENANCE: 0, RETIRED: 0 };
  for (const row of await db.asset.groupBy({ by: ['serviceability'], _count: true })) byServiceability[row.serviceability] = row._count;
  return { totalAssets: await db.asset.count(), byCategory, byServiceability,
    availableAssets: await db.asset.count({ where: { serviceability: 'SERVICEABLE', loans: { none: { returnedAt: null } } } }),
    activeLoans: await db.loan.count({ where: { returnedAt: null } }),
    overdueLoans: await db.loan.count({ where: { returnedAt: null, dueAt: { lt: new Date() } } }) };
}

export async function runBaseline(password, db, verifyOwners, { artifacts = true } = {}) {
  const results = [];
  const browser = await chromium.launch({ headless: true });
  let currentCase = 'setup', contextNumber = 0;
  if (artifacts) await mkdir('.playwright-private/baseline-evidence', { recursive: true });
  const newContext = async viewport => {
    const context = await browser.newContext({ viewport });
    if (artifacts) await context.tracing.start({ screenshots: true, snapshots: true });
    const close = context.close.bind(context);
    const evidence = `.playwright-private/baseline-evidence/${currentCase}-${++contextNumber}`;
    context.close = async () => {
      try {
        const page = context.pages()[0];
        if (artifacts && page && !page.isClosed()) await page.screenshot({ path: `${evidence}.png` });
        if (artifacts) await context.tracing.stop({ path: `${evidence}.zip` });
      } finally { await close(); }
    };
    return context;
  };
  const newPage = async () => {
    const context = await newContext({ width: 1280, height: 720 });
    const page = await context.newPage();
    await page.goto(origin, { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
    return { context, page };
  };
  const login = async (page, email, name) => {
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill(password);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.locator('.bb-user-name')).toContainText(name);
  };
  const test = async (id, fn) => {
    currentCase = id.replace(/[^A-Za-z0-9_-]/g, '_');
    await verifyOwners();
    try { await fn(); results.push({ id, status: 'PASS' }); console.log(`${id} PASS`); }
    catch (error) {
      results.push({ id, status: 'FAIL' });
      console.error(`${id} FAIL: ${String(error.message).replaceAll(password, '[redacted]').slice(0, 1800)}`);
    }
  };
  try {
    await test('B-01', async () => {
      const inactiveEmail = `e2e-inactive-${randomUUID()}@example.test`;
      await db.user.create({ data: { normalizedEmail: inactiveEmail, displayName: 'Inactive fixture', role: 'BORROWER', isActive: false, passwordHash: await hash(password) } });
      const { context, page } = await newPage();
      try {
        let loginPosts = 0;
        page.on('request', request => { if (request.method() === 'POST' && new URL(request.url()).pathname === '/api/v1/auth/login') loginPosts++; });
        await page.getByRole('button', { name: 'Sign in' }).click();
        expect(loginPosts).toBe(0);
        await page.getByLabel('Email').fill('borrower@example.test');
        await page.getByLabel('Password').fill('incorrect-test-password');
        await page.getByRole('button', { name: 'Sign in' }).click();
        await expect(page.getByRole('alert')).toBeVisible();
        expect((await route(page, '/auth/me')).status).toBe(401);
        await page.getByLabel('Email').fill(inactiveEmail);
        await page.getByLabel('Password').fill(password);
        await page.getByRole('button', { name: 'Sign in' }).click();
        await expect(page.getByRole('alert')).toBeVisible();
        expect((await route(page, '/auth/me')).status).toBe(401);
        await login(page, 'borrower@example.test', 'Demo Borrower');
        const cookies = await context.cookies();
        await page.reload();
        await expect(page.locator('.bb-user-name')).toContainText('Demo Borrower');
        await page.getByRole('button', { name: 'Sign out' }).click();
        await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
        await context.addCookies(cookies);
        expect((await route(page, '/auth/me')).status).toBe(401);
        await context.clearCookies();
        await login(page, 'borrower@example.test', 'Demo Borrower');
        const cookie = (await context.cookies()).find(item => item.name === 'cpe_session');
        if (!cookie) throw new Error('Missing session cookie');
        const tokenHash = createHash('sha256').update(cookie.value).digest('hex');
        await verifyOwners();
        await db.session.update({ where: { tokenHash }, data: { createdAt: new Date('1999-01-01T00:00:00Z'), expiresAt: new Date('2000-01-01T00:00:00Z') } });
        await page.reload();
        await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
      } finally { await context.close(); }
    });

    await test('B-02', async () => {
      const borrower = await db.user.findUniqueOrThrow({ where: { normalizedEmail: 'borrower@example.test' } });
      const other = await db.user.findUniqueOrThrow({ where: { normalizedEmail: 'e2e-borrower-b@example.test' } });
      const own = await db.borrowRequest.findFirstOrThrow({ where: { borrowerId: borrower.id, asset: { assetCode: 'E2E-PENDING' } } });
      const foreign = await db.borrowRequest.findFirstOrThrow({ where: { borrowerId: other.id, asset: { assetCode: 'E2E-PENDING' } } });
      const a = await newPage(), custodian = await newPage();
      try {
        await login(a.page, 'borrower@example.test', 'Demo Borrower');
        await login(custodian.page, 'custodian@example.test', 'Demo Custodian');
        expect((await route(a.page, '/custodian/borrow-requests')).status).toBe(403);
        expect((await route(custodian.page, '/custodian/borrow-requests')).status).toBe(200);
        const concealed = await route(a.page, `/me/borrow-requests/${foreign.id}`);
        const missing = await route(a.page, `/me/borrow-requests/${randomUUID()}`);
        expect(concealed.status).toBe(404); expect(missing.status).toBe(404);
        expect(concealed.body.error.code).toBe(missing.body.error.code);
        expect(concealed.body.error.message).toBe(missing.body.error.message);
        expect(concealed.body.data).toBeUndefined();
        await selectTask(a.page, 'My Requests');
        await expect(a.page.getByRole('heading', { name: 'My Requests' })).toBeVisible();
        const ownRow = a.page.getByRole('table', { name: 'My Requests' }).getByRole('row').filter({ hasText: 'E2E-PENDING' });
        await expect(ownRow).toHaveCount(1);
        await expect(ownRow).toContainText('E2E Fixture Model');
        await ownRow.getByRole('button', { name: /E2E-PENDING.*View details/ }).click();
        await expect(a.page.getByRole('heading', { name: 'Request detail' })).toBeVisible();
        expect(new URL(a.page.url()).hash).toBe(`#/my-requests/${own.id}`);
        await a.page.reload();
        await expect(a.page.getByRole('heading', { name: 'Request detail' })).toBeVisible();
        await a.page.goBack();
        await expect(a.page.getByRole('heading', { name: 'My Requests' })).toBeVisible();
        await a.page.goForward();
        await expect(a.page.getByRole('heading', { name: 'Request detail' })).toBeVisible();
        await expect(custodian.page.getByRole('heading', { name: 'Equipment', level: 1 })).toBeVisible();
        await expect(custodian.page.getByRole('link', { name: 'My Requests' })).toHaveCount(0);
        await expect(a.page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link')).toHaveText(['Equipment', 'My Requests', 'My Loans', 'History']);
        await selectTask(a.page, 'My Loans');
        await expect(a.page.getByRole('searchbox')).toHaveCount(0);
        await a.page.getByRole('link', { name: 'Skip to content' }).focus();
        const before = new URL(a.page.url()).hash;
        await a.page.keyboard.press('Enter');
        expect(new URL(a.page.url()).hash).toBe(before);
        await expect(a.page.getByRole('main')).toBeFocused();
        await selectTask(custodian.page, 'Requests');
        await expect(custodian.page.getByRole('heading', { name: 'Active Loans' })).toHaveCount(0);
        await selectTask(custodian.page, 'Loans');
        await expect(custodian.page.getByRole('heading', { name: 'Borrowing Requests' })).toHaveCount(0);
        await custodian.page.evaluate(() => { window.location.hash = 'requests'; });
        await expect(custodian.page.getByRole('heading', { name: 'Forbidden' })).toBeVisible();
        expect(new URL(custodian.page.url()).hash).toBe('#/my-requests');
        await a.page.evaluate(() => { window.location.hash = '/not-a-page'; });
        await expect(a.page.getByRole('heading', { name: 'Not found' })).toBeVisible();
        console.log('L-01 assertions passed within B-02; B-04/B-10 cover pending and uncertain navigation.');
      } finally { await a.context.close(); await custodian.context.close(); }
    });

    await test('B-03', async () => {
      const a = await newPage(), custodian = await newPage();
      try {
        await login(a.page, 'borrower@example.test', 'Demo Borrower');
        await login(custodian.page, 'custodian@example.test', 'Demo Custodian');
        const catalog = a.page.getByRole('region', { name: 'Equipment Catalog' });
        await a.page.getByLabel('Search equipment').fill('e2e-pending');
        await a.page.getByLabel('Category', { exact: true }).fill('E2E');
        await a.page.getByLabel('Availability').selectOption('true');
        await a.page.getByRole('button', { name: 'Search', exact: true }).click();
        const row = catalog.locator('li').filter({ hasText: 'E2E-PENDING' });
        await expect(row).toHaveCount(1);
        await expect(catalog.locator('li')).toHaveCount(1);
        await expect(row.getByRole('button', { name: 'Request E2E-PENDING' })).toBeVisible();
        const asset = await db.asset.findUniqueOrThrow({ where: { assetCode: 'E2E-PENDING' } });
        const detail = a.page.waitForResponse(response => new URL(response.url()).pathname === `/api/v1/assets/${asset.id}` && response.request().method() === 'GET');
        await row.getByRole('link', { name: 'View Details' }).click();
        expect((await detail).status()).toBe(200);
        await expect(a.page.getByRole('region', { name: 'Equipment details' })).toContainText('E2E-PENDING');
        await expect(a.page.getByRole('link', { name: 'Request equipment' })).toBeVisible();
        expect(new URL(a.page.url()).hash).toBe(`#/equipment/${asset.id}`);
        await expect(a.page.getByRole('searchbox')).toHaveCount(0);
        await a.page.getByRole('link', { name: 'Back to equipment' }).click();
        await expect(a.page.getByLabel('Search equipment')).toHaveValue('e2e-pending');
        await expect(a.page.getByLabel('Category', { exact: true })).toHaveValue('E2E');
        await a.page.getByLabel('Category', { exact: true }).fill('Not E2E');
        await a.page.getByRole('button', { name: 'Search', exact: true }).click();
        await expect(a.page.getByText('No equipment matches your filters.')).toBeVisible();
        await a.page.getByRole('button', { name: 'Clear filters' }).click();
        await expect(a.page.getByLabel('Search equipment')).toHaveValue('');
        const ordered = await route(a.page, '/assets');
        expect(ordered.status).toBe(200);
        const persistedOrder = await db.asset.findMany({ orderBy: [{ assetCode: 'asc' }, { id: 'asc' }], select: { id: true } });
        expect(ordered.body.data.items.map(item => item.id)).toEqual(persistedOrder.map(item => item.id));
        const detailLinks = catalog.getByRole('link', { name: 'View Details' });
        await expect(detailLinks).toHaveCount(ordered.body.data.items.length);
        expect(await detailLinks.evaluateAll(links => links.map(link => link.hash.split('/').pop()))).toEqual(ordered.body.data.items.map(item => item.id));
        await expect(catalog.getByRole('button', { name: 'Request E2E-RETIRED' })).toHaveCount(0);
        await expect(custodian.page.getByRole('button', { name: 'Request E2E-PENDING' })).toHaveCount(0);
        await a.page.getByLabel('Search equipment').fill('e2e fixture model');
        await a.page.getByRole('button', { name: 'Search', exact: true }).click();
        await expect(catalog.locator('li')).toHaveCount(4);
      } finally { await a.context.close(); await custodian.context.close(); }
    });

    await test('B-04', async () => {
      await verifyOwners();
      const model = await db.equipmentModel.findFirstOrThrow({ where: { name: 'E2E Fixture Model', category: 'E2E' } });
      const asset = await db.asset.create({ data: { equipmentModelId: model.id, assetCode: 'E2E-B04' } });
      const a = await newPage(), b = await newPage();
      try {
        await login(a.page, 'borrower@example.test', 'Demo Borrower');
        await login(b.page, 'e2e-borrower-b@example.test', 'E2E Borrower B');
        let writes = 0;
        a.page.on('request', request => { if (request.method() === 'POST' && new URL(request.url()).pathname === '/api/v1/borrow-requests') writes++; });
        await a.page.getByRole('button', { name: 'Request E2E-B04' }).click();
        await expect(a.page.getByRole('heading', { name: 'Request selected Asset', level: 1, exact: true })).toBeVisible();
        let releaseWrite, markStarted;
        const gate = new Promise(resolve => { releaseWrite = resolve; });
        const started = new Promise(resolve => { markStarted = resolve; });
        await a.page.route('**/api/v1/borrow-requests', async route => {
          if (route.request().method() !== 'POST') return route.continue();
          markStarted(); await gate; await route.continue();
        });
        await a.page.getByRole('button', { name: 'Submit request' }).click();
        await started;
        const submit = a.page.getByRole('button', { name: 'Submitting…' });
        await expect(submit).toBeDisabled();
        const box = await submit.boundingBox();
        if (!box) throw new Error('Pending request button has no bounding box');
        await a.page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
        await selectTask(a.page, 'My Loans');
        await expect(a.page.getByRole('status', { name: 'Change in progress' })).toBeVisible();
        await expect(a.page.getByRole('button', { name: 'Sign out' })).toBeDisabled();
        await a.page.evaluate(id => { window.location.hash = `/equipment/${id}/request`; }, asset.id);
        await expect(a.page.getByRole('button', { name: 'Submitting…' })).toBeDisabled();
        releaseWrite();
        await expect(a.page.getByText('Request saved — PENDING')).toBeVisible();
        await a.page.unroute('**/api/v1/borrow-requests');
        expect(writes).toBe(1);
        await a.page.getByRole('button', { name: 'View saved request' }).click();
        await expect(a.page.getByRole('heading', { name: 'Request detail' })).toBeVisible();
        const record = await db.borrowRequest.findFirstOrThrow({ where: { assetId: asset.id, borrower: { normalizedEmail: 'borrower@example.test' } } });
        await a.page.reload();
        await expect(a.page.getByRole('heading', { name: 'Request detail' })).toBeVisible();
        expect((await route(b.page, `/me/borrow-requests/${record.id}`)).status).toBe(404);
        const create = page => page.evaluate(async assetId => {
          const me = await (await fetch('/api/v1/auth/me')).json();
          return (await fetch('/api/v1/borrow-requests', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': me.data.csrfToken }, body: JSON.stringify({ assetId }) })).status;
        }, asset.id);
        expect(await create(a.page)).toBe(409);
        expect(await create(b.page)).toBe(201);
        const cancel = (page, requestId) => page.evaluate(async requestId => {
          const me = await (await fetch('/api/v1/auth/me')).json();
          return (await fetch(`/api/v1/me/borrow-requests/${requestId}/cancel`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': me.data.csrfToken }, body: '{}' })).status;
        }, requestId);
        expect(await cancel(b.page, record.id)).toBe(404);
        expect((await db.borrowRequest.findUniqueOrThrow({ where: { id: record.id } })).status).toBe('PENDING');
        const fulfilled = await db.borrowRequest.findFirstOrThrow({ where: { status: 'FULFILLED', borrower: { normalizedEmail: 'borrower@example.test' }, asset: { assetCode: 'E2E-ACTIVE' } } });
        expect(await cancel(a.page, fulfilled.id)).toBe(409);
        expect((await db.borrowRequest.findUniqueOrThrow({ where: { id: fulfilled.id } })).status).toBe('FULFILLED');
        await a.page.getByRole('button', { name: 'Cancel request', exact: true }).click();
        await a.page.getByRole('button', { name: 'Confirm cancellation' }).click();
        await expect(a.page.getByText(/has been cancelled/)).toBeVisible();
        expect((await db.borrowRequest.findUniqueOrThrow({ where: { id: record.id } })).status).toBe('CANCELLED');
        const repeat = await cancel(a.page, record.id);
        expect(repeat).toBe(409);
      } finally { await a.context.close(); await b.context.close(); }
    });

    await test('B-05', async () => {
      await verifyOwners();
      const aUser = await db.user.findUniqueOrThrow({ where: { normalizedEmail: 'borrower@example.test' } });
      const bUser = await db.user.findUniqueOrThrow({ where: { normalizedEmail: 'e2e-borrower-b@example.test' } });
      const model = await db.equipmentModel.findFirstOrThrow({ where: { name: 'E2E Fixture Model', category: 'E2E' } });
      const asset = await db.asset.create({ data: { equipmentModelId: model.id, assetCode: 'E2E-B05' } });
      const selected = await db.borrowRequest.create({ data: { assetId: asset.id, borrowerId: aUser.id } });
      const competitor = await db.borrowRequest.create({ data: { assetId: asset.id, borrowerId: bUser.id } });
      const c = await newPage();
      try {
        await login(c.page, 'custodian@example.test', 'Demo Custodian');
        await selectTask(c.page, 'Requests');
        const card = c.page.locator('article').filter({ hasText: selected.id });
        await expect(card).toContainText('Demo Borrower');
        await verifyCustodianDialog(c.page, card.getByRole('button', { name: 'Checkout', exact: true }), 'Confirm checkout of E2E-B05');
        const response = c.page.waitForResponse(r => new URL(r.url()).pathname === `/api/v1/custodian/borrow-requests/${selected.id}/checkout` && r.request().method() === 'POST');
        await card.getByRole('button', { name: 'Confirm checkout' }).click();
        expect((await response).status()).toBe(201);
        const loan = await db.loan.findUniqueOrThrow({ where: { borrowRequestId: selected.id } });
        expect(loan.borrowerId).toBe(aUser.id); expect(loan.assetId).toBe(asset.id);
        expect(loan.dueAt.getTime() - loan.checkedOutAt.getTime()).toBe(168 * 60 * 60 * 1000);
        expect((await db.borrowRequest.findUniqueOrThrow({ where: { id: competitor.id } })).status).toBe('PENDING');
        const assetResponse = await route(c.page, `/assets/${asset.id}`);
        expect(assetResponse.body.data.available).toBe(false);
        await expect(c.page.locator('article').filter({ hasText: competitor.id }).getByRole('button', { name: 'Checkout unavailable' })).toBeDisabled();
        const repeat = await c.page.evaluate(async id => {
          const me = await (await fetch('/api/v1/auth/me')).json();
          return (await fetch(`/api/v1/custodian/borrow-requests/${id}/checkout`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': me.data.csrfToken }, body: '{}' })).status;
        }, selected.id);
        expect(repeat).toBe(409);
        expect(await db.loan.count({ where: { assetId: asset.id } })).toBe(1);
      } finally { await c.context.close(); }
    });

    await test('B-06', async () => {
      await verifyOwners();
      const borrower = await db.user.findUniqueOrThrow({ where: { normalizedEmail: 'borrower@example.test' } });
      const other = await db.user.findUniqueOrThrow({ where: { normalizedEmail: 'e2e-borrower-b@example.test' } });
      const custodian = await db.user.findUniqueOrThrow({ where: { normalizedEmail: 'custodian@example.test' } });
      const model = await db.equipmentModel.findFirstOrThrow({ where: { name: 'E2E Fixture Model', category: 'E2E' } });
      const fixtures = [];
      for (const [code, owner] of [['E2E-FUTURE', borrower], ['E2E-FOREIGN-ACTIVE', other]]) {
        const asset = await db.asset.create({ data: { equipmentModelId: model.id, assetCode: code } });
        const checkedOutAt = new Date('2099-01-01T00:00:00Z');
        const request = await db.borrowRequest.create({ data: { borrowerId: owner.id, assetId: asset.id, status: 'FULFILLED', fulfilledAt: checkedOutAt } });
        fixtures.push(await db.loan.create({ data: { borrowRequestId: request.id, borrowerId: owner.id, assetId: asset.id, checkedOutById: custodian.id, checkedOutAt, dueAt: new Date('2099-01-08T00:00:00Z') } }));
      }
      const a = await newPage(), b = await newPage();
      try {
        await login(a.page, 'borrower@example.test', 'Demo Borrower');
        await login(b.page, 'e2e-borrower-b@example.test', 'E2E Borrower B');
        const response = await route(a.page, '/me/loans');
        expect(response.status).toBe(200);
        const active = response.body.data.items;
        expect(active.some(item => item.asset.assetCode === 'E2E-ACTIVE' && item.overdue)).toBe(true);
        expect(active.some(item => item.asset.assetCode === 'E2E-FUTURE' && !item.overdue)).toBe(true);
        expect(active.some(item => item.id === fixtures[1].id)).toBe(false);
        const otherLoans = await route(b.page, '/me/loans');
        expect(otherLoans.status).toBe(200);
        expect(otherLoans.body.data.items.some(item => item.id === fixtures[1].id)).toBe(true);
        expect(otherLoans.body.data.items.some(item => item.id === fixtures[0].id)).toBe(false);
        expect((await route(a.page, `/me/loans/${fixtures[1].id}`)).status).toBe(404);
        const denied = await a.page.evaluate(async loanId => {
          const me = await (await fetch('/api/v1/auth/me')).json();
          return (await fetch(`/api/v1/custodian/loans/${loanId}/return`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': me.data.csrfToken }, body: '{}' })).status;
        }, fixtures[0].id);
        expect(denied).toBe(403);
        await selectTask(a.page, 'My Loans');
        await expect(a.page.getByRole('heading', { name: 'My Loans' })).toBeVisible();
        await expect(a.page.getByRole('button', { name: /E2E-ACTIVE/ })).toBeVisible();
        await expect(a.page.getByRole('button', { name: /E2E-FUTURE/ })).toBeVisible();
        await expect(a.page.getByRole('button', { name: /E2E-FOREIGN-ACTIVE/ })).toHaveCount(0);
        await expect(a.page.getByRole('button', { name: /^Return$/ })).toHaveCount(0);
        await a.page.getByRole('button', { name: /E2E-FUTURE/ }).click();
        await expect(a.page.getByRole('heading', { name: 'Active Loan detail' })).toBeVisible();
        await expect(a.page.locator('time[datetime="2099-01-08T00:00:00.000Z"]')).toContainText('08/01/2099');
        await a.page.reload();
        await expect(a.page.getByRole('heading', { name: 'Active Loan detail' })).toBeVisible();
      } finally { await a.context.close(); await b.context.close(); }
    });

    await test('B-07', async () => {
      await verifyOwners();
      const borrower = await db.user.findUniqueOrThrow({ where: { normalizedEmail: 'borrower@example.test' } });
      const custodian = await db.user.findUniqueOrThrow({ where: { normalizedEmail: 'custodian@example.test' } });
      const model = await db.equipmentModel.findFirstOrThrow({ where: { name: 'E2E Fixture Model', category: 'E2E' } });
      const records = [];
      for (const [code, state] of [['E2E-B07-OK', 'SERVICEABLE'], ['E2E-B07-MAINT', 'MAINTENANCE']]) {
        const asset = await db.asset.create({ data: { equipmentModelId: model.id, assetCode: code, serviceability: state } });
        const time = new Date('2026-03-01T00:00:00Z');
        const request = await db.borrowRequest.create({ data: { assetId: asset.id, borrowerId: borrower.id, status: 'FULFILLED', fulfilledAt: time } });
        const loan = await db.loan.create({ data: { borrowRequestId: request.id, assetId: asset.id, borrowerId: borrower.id, checkedOutById: custodian.id, checkedOutAt: time, dueAt: new Date('2026-03-08T00:00:00Z') } });
        records.push({ asset, loan });
      }
      const other = await db.user.findUniqueOrThrow({ where: { normalizedEmail: 'e2e-borrower-b@example.test' } });
      const competitor = await db.borrowRequest.create({ data: { borrowerId: other.id, assetId: records[0].asset.id } });
      const c = await newPage(), a = await newPage();
      try {
        await login(c.page, 'custodian@example.test', 'Demo Custodian');
        await login(a.page, 'borrower@example.test', 'Demo Borrower');
        const catalog = c.page.locator('.equipment-catalog');
        await expect(catalog.locator('li').filter({ hasText: 'E2E-B07-OK' })).toContainText(/Availability:\s*Unavailable/);
        await selectTask(c.page, 'Loans');
        for (const { asset, loan } of records) {
          const row = c.page.locator('li').filter({ hasText: loan.id });
          await verifyCustodianDialog(c.page, row.getByRole('button', { name: 'Return', exact: true }), `Confirm return of ${asset.assetCode}`);
          const response = c.page.waitForResponse(r => new URL(r.url()).pathname === `/api/v1/custodian/loans/${loan.id}/return` && r.request().method() === 'POST');
          await row.getByRole('button', { name: 'Confirm return' }).click();
          expect((await response).status()).toBe(200);
          await expect(row).toHaveCount(0);
          const saved = await db.loan.findUniqueOrThrow({ where: { id: loan.id } });
          expect(saved.returnedAt).not.toBeNull(); expect(saved.returnedById).toBe(custodian.id);
          expect((await db.asset.findUniqueOrThrow({ where: { id: asset.id } })).serviceability).toBe(asset.serviceability);
          const view = await route(c.page, `/assets/${asset.id}`);
          expect(view.body.data.available).toBe(asset.serviceability === 'SERVICEABLE');
          const retry = await c.page.evaluate(async id => {
            const me = await (await fetch('/api/v1/auth/me')).json();
            return (await fetch(`/api/v1/custodian/loans/${id}/return`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': me.data.csrfToken }, body: '{}' })).status;
          }, loan.id);
          expect(retry).toBe(409);
        }
        await selectTask(c.page, 'Equipment');
        await expect(catalog.locator('li').filter({ hasText: 'E2E-B07-OK' })).toContainText(/Availability:\s*Available/);
        await expect(catalog.locator('li').filter({ hasText: 'E2E-B07-MAINT' })).toContainText(/Availability:\s*Unavailable/);
        expect((await db.borrowRequest.findUniqueOrThrow({ where: { id: competitor.id } })).status).toBe('PENDING');
        await a.page.reload();
        expect((await route(a.page, '/me/loans')).body.data.items.some(item => records.some(record => record.loan.id === item.id))).toBe(false);
        const history = await route(a.page, '/me/loan-history');
        for (const record of records) expect(history.body.data.items.some(item => item.id === record.loan.id)).toBe(true);
      } finally { await c.context.close(); await a.context.close(); }
    });

    await test('B-08', async () => {
      const c = await newPage();
      try {
        await login(c.page, 'custodian@example.test', 'Demo Custodian');
        await selectTask(c.page, 'Inventory');
        await c.page.getByRole('button', { name: 'Equipment Models', exact: true }).click();
        await c.page.getByRole('button', { name: 'Add Model' }).click();
        const modelForm = c.page.getByRole('form', { name: 'Create Model' });
        const assetForm = c.page.getByRole('form', { name: 'Register Asset' });
        await modelForm.getByRole('button', { name: 'Create Model' }).click();
        await expect(modelForm.getByText(/Model name must contain/)).toBeVisible();
        await modelForm.getByLabel('Model name').fill('E2E B08 Model');
        await modelForm.getByLabel('Category').fill('E2E B08');
        await selectTask(c.page, 'Equipment');
        await selectTask(c.page, 'Inventory');
        await c.page.getByRole('button', { name: 'Equipment Models', exact: true }).click();
        await c.page.getByRole('button', { name: 'Add Model' }).click();
        await expect(modelForm.getByLabel('Model name')).toHaveValue('E2E B08 Model');
        await expect(modelForm.getByLabel('Category')).toHaveValue('E2E B08');
        await modelForm.getByRole('button', { name: 'Create Model' }).click();
        await c.page.getByRole('button', { name: 'Physical Assets', exact: true }).click();
        await c.page.getByRole('button', { name: 'Add Asset' }).click();
        await expect(assetForm.getByRole('option', { name: 'E2E B08 Model (E2E B08)' })).toHaveCount(1);
        const model = await db.equipmentModel.findFirstOrThrow({ where: { name: 'E2E B08 Model', category: 'E2E B08' } });
        await assetForm.getByLabel('Equipment Model').selectOption(model.id);
        await assetForm.getByLabel('Asset code').fill('E2E-B08-ASSET');
        await assetForm.getByRole('button', { name: 'Register Asset' }).click();
        await expect(c.page.getByRole('button', { name: 'Edit Asset E2E-B08-ASSET' })).toBeVisible();
        const asset = await db.asset.findUniqueOrThrow({ where: { assetCode: 'E2E-B08-ASSET' } });
        expect(asset.equipmentModelId).toBe(model.id);
        await selectTask(c.page, 'Equipment');
        await expect(c.page.getByRole('region', { name: 'Equipment Catalog' }).locator('li').filter({ hasText: 'E2E-B08-ASSET' })).toHaveCount(1);
        await selectTask(c.page, 'Inventory');
        await c.page.getByRole('button', { name: 'Add Asset' }).click();
        await assetForm.getByLabel('Equipment Model').selectOption(model.id);
        await assetForm.getByLabel('Asset code').fill('E2E-B08-ASSET');
        const duplicate = c.page.waitForResponse(r => new URL(r.url()).pathname === '/api/v1/assets' && r.request().method() === 'POST');
        await assetForm.getByRole('button', { name: 'Register Asset' }).click();
        expect((await duplicate).status()).toBe(409);
        await expect(assetForm.getByLabel('Asset code')).toHaveValue('E2E-B08-ASSET');
        await c.page.getByRole('button', { name: 'Physical Assets', exact: true }).click();
        await c.page.getByRole('button', { name: 'Edit Asset E2E-B08-ASSET' }).click();
        const edit = c.page.getByRole('form', { name: 'Edit Asset' });
        await expect(edit).toContainText('Immutable Asset code: E2E-B08-ASSET');
        await expect(edit.getByLabel('Asset code')).toHaveCount(0);
        await edit.getByLabel('Serviceability').selectOption('MAINTENANCE');
        await edit.getByRole('button', { name: 'Save Asset' }).click();
        await expect.poll(async () => (await db.asset.findUniqueOrThrow({ where: { id: asset.id } })).serviceability).toBe('MAINTENANCE');
        await expect(edit).toHaveCount(0);
        await c.page.getByRole('button', { name: 'Equipment Models', exact: true }).click();
        await c.page.getByRole('button', { name: 'Edit Model E2E B08 Model', exact: true }).click();
        const editModel = c.page.getByRole('form', { name: 'Edit Model' });
        await editModel.getByLabel('Description (optional on creation)').fill('E2E updated description');
        await editModel.getByRole('button', { name: 'Save Model' }).click();
        await expect.poll(async () => (await db.equipmentModel.findUniqueOrThrow({ where: { id: model.id } })).description).toBe('E2E updated description');
        await expect(editModel).toHaveCount(0);
        await c.page.getByRole('button', { name: 'Physical Assets', exact: true }).click();
        await c.page.getByRole('button', { name: 'Edit Asset E2E-RETURNED', exact: true }).click();
        const historical = c.page.getByRole('form', { name: 'Edit Asset' });
        await historical.getByLabel('Equipment Model').selectOption(model.id);
        const reassign = c.page.waitForResponse(r => /\/api\/v1\/assets\/[^/]+$/.test(new URL(r.url()).pathname) && r.request().method() === 'PATCH');
        await historical.getByRole('button', { name: 'Save Asset' }).click();
        expect((await reassign).status()).toBe(409);
        const existing = await db.asset.findUniqueOrThrow({ where: { assetCode: 'E2E-RETURNED' } });
        expect(existing.equipmentModelId).not.toBe(model.id);
        await c.page.getByRole('button', { name: 'Physical Assets', exact: true }).click();
        await c.page.getByRole('button', { name: 'Retire E2E-ACTIVE', exact: true }).click();
        const retireConflict = c.page.waitForResponse(r => /\/api\/v1\/assets\/[^/]+$/.test(new URL(r.url()).pathname) && r.request().method() === 'PATCH');
        await c.page.getByRole('button', { name: 'Confirm retirement' }).click();
        expect((await retireConflict).status()).toBe(409);
        const activeAsset = await db.asset.findUniqueOrThrow({ where: { assetCode: 'E2E-ACTIVE' } });
        const active = await db.loan.findFirstOrThrow({ where: { assetId: activeAsset.id, returnedAt: null } });
        await selectTask(c.page, 'Loans');
        const loanRow = c.page.locator('li').filter({ hasText: active.id });
        await loanRow.getByRole('button', { name: 'Return', exact: true }).click();
        await loanRow.getByRole('button', { name: 'Confirm return' }).click();
        await expect(loanRow).toHaveCount(0);
        await selectTask(c.page, 'Inventory');
        await c.page.getByRole('button', { name: 'Refresh Inventory' }).click();
        await c.page.getByRole('button', { name: 'Retire E2E-ACTIVE', exact: true }).click();
        await c.page.getByRole('button', { name: 'Confirm retirement' }).click();
        await expect.poll(async () => (await db.asset.findUniqueOrThrow({ where: { id: activeAsset.id } })).serviceability).toBe('RETIRED');
        expect((await db.loan.findUniqueOrThrow({ where: { id: active.id } })).returnedAt).not.toBeNull();
      } finally { await c.context.close(); }
    });

    await test('B-09', async () => {
      await verifyOwners();
      const bUser = await db.user.findUniqueOrThrow({ where: { normalizedEmail: 'e2e-borrower-b@example.test' } });
      const custodianUser = await db.user.findUniqueOrThrow({ where: { normalizedEmail: 'custodian@example.test' } });
      const model = await db.equipmentModel.findFirstOrThrow({ where: { name: 'E2E Fixture Model', category: 'E2E' } });
      const asset = await db.asset.create({ data: { equipmentModelId: model.id, assetCode: 'E2E-RETURNED-RECORDED' } });
      const checkedOutAt = new Date('2026-02-01T00:00:00Z');
      const request = await db.borrowRequest.create({ data: { borrowerId: bUser.id, assetId: asset.id, status: 'FULFILLED', fulfilledAt: checkedOutAt } });
      const recorded = await db.loan.create({ data: { borrowRequestId: request.id, borrowerId: bUser.id, assetId: asset.id, checkedOutById: custodianUser.id, checkedOutAt, dueAt: new Date('2026-02-08T00:00:00Z'), returnedAt: new Date('2026-02-07T00:00:00Z'), returnedById: custodianUser.id } });
      const emptyEmail = `e2e-empty-${randomUUID()}@example.test`;
      await db.user.create({ data: { normalizedEmail: emptyEmail, displayName: 'E2E Empty Borrower', role: 'BORROWER', passwordHash: await hash(password) } });
      const a = await newPage(), b = await newPage(), custodian = await newPage(), empty = await newPage();
      try {
        await login(a.page, 'borrower@example.test', 'Demo Borrower');
        await login(b.page, 'e2e-borrower-b@example.test', 'E2E Borrower B');
        await login(custodian.page, 'custodian@example.test', 'Demo Custodian');
        await login(empty.page, emptyEmail, 'E2E Empty Borrower');
        const ah = await route(a.page, '/me/loan-history');
        const bh = await route(b.page, '/me/loan-history');
        const ch = await route(custodian.page, '/custodian/loan-history');
        expect(ah.status).toBe(200); expect(bh.status).toBe(200); expect(ch.status).toBe(200);
        expect(ah.body.data.items.some(item => item.asset.assetCode === 'E2E-RETURNED')).toBe(false);
        const returned = bh.body.data.items.find(item => item.asset.assetCode === 'E2E-RETURNED');
        expect(bh.body.data.items.map(item => item.id)).toEqual([recorded.id, returned.id]);
        expect(returned.returnedBy).toBeNull(); expect(returned.returnedLate).toBe(true);
        expect(returned.borrower).toBeUndefined();
        expect(returned.checkedOutBy.displayName).toBe('Demo Custodian');
        expect(returned.borrowRequestId).toBeTruthy(); expect(returned.asset.id).toBeTruthy();
        expect(returned.checkedOutAt).toBe('2026-01-01T00:00:00.000Z');
        expect(returned.dueAt).toBe('2026-01-08T00:00:00.000Z');
        expect(returned.returnedAt).toBe('2026-01-09T00:00:00.000Z');
        expect(bh.body.data.items[0].returnedBy.displayName).toBe('Demo Custodian');
        expect(bh.body.data.items[0].returnedLate).toBe(false);
        expect(ch.body.data.items.find(item => item.id === returned.id).borrower.id).toBe(bUser.id);
        expect((await route(b.page, '/me/loan-history?invalid=1')).status).toBe(400);
        expect((await route(b.page, `/me/loans/${returned.id}`)).status).toBe(404);
        await selectTask(b.page, 'History');
        await expect(b.page.getByRole('table', { name: 'Completed History' })).toContainText('E2E-RETURNED');
        await expect(b.page.getByRole('table', { name: 'Completed History' })).toContainText('Return Custodian not recorded');
        await selectTask(custodian.page, 'History');
        await expect(custodian.page.getByRole('table', { name: 'Completed History' })).toContainText('E2E-RETURNED');
        await expect(custodian.page.getByRole('table', { name: 'Completed History' })).toContainText('Return Custodian not recorded');
        for (const page of [b.page, custodian.page]) {
          const historicalRow = page.getByRole('table', { name: 'Completed History' }).getByRole('row').filter({ hasText: returned.id });
          const disclosure = historicalRow.getByText('Record identifiers', { exact: true });
          await disclosure.focus(); await page.keyboard.press('Enter');
          await expect(historicalRow.getByText(returned.id, { exact: true })).toBeVisible();
          await expect(historicalRow.getByText(returned.borrowRequestId, { exact: true })).toBeVisible();
          await expect(historicalRow.getByText(returned.asset.id, { exact: true })).toBeVisible();
          await expect(historicalRow).toContainText('Return Custodian not recorded');
        }
        await empty.page.route('**/api/v1/me/loan-history', route => route.abort());
        await selectTask(empty.page, 'History');
        await expect(empty.page.getByRole('button', { name: 'Retry history' })).toBeVisible();
        await empty.page.unroute('**/api/v1/me/loan-history');
        await empty.page.getByRole('button', { name: 'Retry history' }).click();
        await expect(empty.page.getByText('No completed Loans.')).toBeVisible();
      } finally { await a.context.close(); await b.context.close(); await custodian.context.close(); await empty.context.close(); }
    });

    await test('B-10', async () => {
      await verifyOwners();
      const model = await db.equipmentModel.findFirstOrThrow({ where: { name: 'E2E Fixture Model', category: 'E2E' } });
      const asset = await db.asset.create({ data: { equipmentModelId: model.id, assetCode: 'E2E-B10' } });
      const a = await newPage();
      try {
        await login(a.page, 'borrower@example.test', 'Demo Borrower');
        await expect(a.page.getByRole('button', { name: 'Refresh Equipment' })).toBeEnabled();
        await a.page.route('**/api/v1/assets', route => route.abort());
        await a.page.getByRole('button', { name: 'Refresh Equipment' }).click();
        await expect(a.page.getByRole('button', { name: 'Retry catalog' })).toBeVisible();
        await a.page.unroute('**/api/v1/assets');
        await a.page.getByRole('button', { name: 'Retry catalog' }).click();
        await expect(a.page.getByRole('button', { name: 'Request E2E-B10' })).toBeVisible();
        await a.page.getByRole('button', { name: 'Request E2E-B10' }).click();
        let writes = 0, serverStatus;
        await a.page.route('**/api/v1/borrow-requests', async route => {
          if (route.request().method() !== 'POST') return route.continue();
          writes++;
          const response = await route.fetch();
          serverStatus = response.status();
          await route.abort();
        });
        await a.page.getByRole('button', { name: 'Submit request' }).click();
        await expect(a.page.getByText(/Check My Requests before submitting again/)).toBeVisible();
        expect(serverStatus).toBe(201);
        expect(writes).toBe(1);
        await expect(a.page.getByRole('button', { name: 'Submit request' })).toBeDisabled();
        expect(await db.borrowRequest.count({ where: { assetId: asset.id, status: 'PENDING' } })).toBe(1);
        await a.page.unroute('**/api/v1/borrow-requests');
        await selectTask(a.page, 'My Requests');
        await expect(a.page.getByRole('button', { name: /E2E-B10/ })).toBeVisible();
        await a.page.evaluate(id => { window.location.hash = `/equipment/${id}/request`; }, asset.id);
        await expect(a.page.getByRole('button', { name: 'Submit request' })).toBeDisabled();
        await expect(a.page.getByRole('alert', { name: 'Outcome needs review' })).toBeVisible();
        expect(writes).toBe(1);
      } finally { await a.context.close(); }
    });

    await test('B-11', async () => {
      await verifyOwners();
      const longName = longModelName;
      const longCode = longAssetCode;
      const reportModel = await db.equipmentModel.create({ data: { name: 'B11 Report category', category: longReportCategory } });
      await db.asset.create({ data: { equipmentModelId: reportModel.id, assetCode: 'B11-REPORT-CATEGORY' } });
      const longModel = await db.equipmentModel.create({ data: { name: longName, category: 'E2E-LONG' } });
      await db.asset.create({ data: { equipmentModelId: longModel.id, assetCode: longCode } });
      const borrower = await db.user.findUniqueOrThrow({ where: { normalizedEmail: 'borrower@example.test' } });
      const custodian = await db.user.findUniqueOrThrow({ where: { normalizedEmail: 'custodian@example.test' } });
      const activeAsset = await db.asset.create({ data: { equipmentModelId: longModel.id, assetCode: 'E2E-B11-ACTIVE' } });
      const checkedOutAt = new Date('2026-01-01T00:00:00Z');
      const request = await db.borrowRequest.create({ data: { borrowerId: borrower.id, assetId: activeAsset.id, status: 'FULFILLED', fulfilledAt: checkedOutAt } });
      await db.loan.create({ data: { borrowRequestId: request.id, borrowerId: borrower.id, assetId: activeAsset.id, checkedOutById: custodian.id, checkedOutAt, dueAt: new Date('2026-01-08T00:00:00Z') } });
      if (artifacts) await mkdir('.playwright-private/baseline-screenshots', { recursive: true });
      for (const width of [1280, 360, 768]) {
        const context = await newContext({ width, height: 900 });
        const page = await context.newPage();
        const check = async name => {
          const dimensions = await page.evaluate(() => ({ width: document.documentElement.scrollWidth, viewport: window.innerWidth }));
          expect(dimensions.width, `${name} at ${width}px`).toBeLessThanOrEqual(dimensions.viewport + 1);
          if (artifacts) await page.screenshot({ path: `.playwright-private/baseline-screenshots/${name}-${width}.png` });
        };
        const checkHistoryScroll = async () => {
          const scroll = page.getByRole('region', { name: 'Scroll completed history' });
          await expect(scroll).toHaveAttribute('tabindex', '0');
          const overflow = await scroll.evaluate(element => element.scrollWidth > element.clientWidth);
          if (overflow) {
            await scroll.focus();
            await page.keyboard.press('ArrowRight');
            await expect.poll(() => scroll.evaluate(element => element.scrollLeft)).toBeGreaterThan(0);
          }
        };
        try {
          await page.goto(origin);
          await expect(page.getByLabel('Email')).toBeVisible();
          await page.keyboard.press('Tab');
          await expect(page.locator(':focus-visible')).toHaveCount(1);
          await check('auth');
          await login(page, 'borrower@example.test', 'Demo Borrower');
          await expect(page.getByRole('heading', { name: 'Equipment', level: 1 })).toBeVisible();
          await expect(page.getByRole('button', { name: `Request ${longCode}` })).toBeVisible();
          await check('borrower-catalog');
          await page.getByRole('button', { name: `Request ${longCode}` }).click();
          await expect(page.getByRole('heading', { name: longName, level: 3, exact: true })).toBeVisible();
          const submit = page.getByRole('button', { name: 'Submit request' });
          await submit.scrollIntoViewIfNeeded();
          const bounds = await submit.boundingBox();
          expect(bounds && bounds.x >= 0 && bounds.x + bounds.width <= width + 1).toBe(true);
          await check('borrower-request');
          for (const [button, heading, label] of [['My Requests', 'My Requests', 'borrower-requests'], ['My Loans', 'My Loans', 'borrower-loans'], ['History', 'History', 'borrower-history']]) {
            await selectTask(page, button);
            await page.getByRole('heading', { name: heading, exact: true, level: 1 }).scrollIntoViewIfNeeded();
            await check(label);
            if (button === 'History') {
              await checkHistoryScroll();
              const disclosure = page.getByText('Record identifiers', { exact: true }).first();
              if (await disclosure.count()) { await disclosure.focus(); await page.keyboard.press('Enter'); await check('borrower-history-identifiers'); }
            }
            if (button === 'My Requests') {
              const pending = page.getByRole('table', { name: 'My Requests' }).getByRole('row').filter({ hasText: 'E2E-PENDING' });
              const trigger = pending.getByRole('button', { name: 'Cancel request', exact: true });
              const brandBounds = await page.getByRole('link', { name: 'BorrowBase Equipment' }).boundingBox();
              await trigger.click();
              await expect(page.getByRole('heading', { name: 'Cancel request for E2E-PENDING?' })).toBeVisible();
              await expect(pending.getByRole('button', { name: 'Keep request' })).toBeFocused();
              const beforeDialogClick = page.url();
              if (!brandBounds) throw new Error('Brand position unavailable for modal isolation check');
              await page.mouse.click(brandBounds.x + brandBounds.width / 2, brandBounds.y + brandBounds.height / 2);
              expect(page.url()).toBe(beforeDialogClick);
              await expect(page.getByRole('dialog', { name: 'Cancel request for E2E-PENDING?' })).toBeVisible();
              await check('borrower-confirmation');
              await pending.getByRole('button', { name: 'Keep request' }).click();
              await expect(trigger).toBeFocused();
            }
          }
          await page.getByRole('button', { name: 'Sign out' }).click();
          await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
          await login(page, 'custodian@example.test', 'Demo Custodian');
          await selectTask(page, 'Requests');
          await check('custodian-workspace');
          await selectTask(page, 'Inventory');
          await page.getByRole('heading', { name: 'Inventory', level: 1 }).scrollIntoViewIfNeeded();
          await check('custodian-inventory');
          await page.getByRole('button', { name: 'Equipment Models', exact: true }).click();
          await page.getByRole('button', { name: 'Add Model' }).click();
          const modelForm = page.getByRole('form', { name: 'Create Model' });
          await modelForm.getByRole('button', { name: 'Create Model' }).click();
          await expect(modelForm.getByLabel('Model name')).toHaveAttribute('aria-invalid', 'true');
          await expect(modelForm.getByText(/Model name must contain/)).toBeVisible();
          await check('custodian-validation');
          await selectTask(page, 'Loans');
          const loan = page.getByRole('region', { name: 'Active Loans' }).locator('li').filter({ hasText: 'E2E-B11-ACTIVE' });
          const returnTrigger = loan.getByRole('button', { name: 'Return', exact: true });
          await returnTrigger.click();
          await expect(loan.getByRole('button', { name: 'Cancel', exact: true })).toBeFocused();
          await check('custodian-confirmation');
          await loan.getByRole('button', { name: 'Cancel', exact: true }).click();
          await expect(returnTrigger).toBeFocused();
          await selectTask(page, 'History');
          await page.getByRole('heading', { name: 'History', level: 1 }).scrollIntoViewIfNeeded();
          await check('custodian-history');
          await checkHistoryScroll();
          const disclosure = page.getByText('Record identifiers', { exact: true }).first();
          if (await disclosure.count()) { await disclosure.focus(); await page.keyboard.press('Enter'); await check('custodian-history-identifiers'); }
          await selectTask(page, 'Reports');
          await assertReport(page, await reportOracle(db));
          await assertReportLayout(page, width);
          await check('custodian-reports');
        } finally { await context.close(); }
      }
    });
    await test('B-12', async () => {
      const c = await newPage(), borrower = await newPage();
      try {
        expect((await route(c.page, '/custodian/reports/inventory')).status).toBe(401);
        await login(borrower.page, 'borrower@example.test', 'Demo Borrower');
        expect((await route(borrower.page, '/custodian/reports/inventory')).status).toBe(403);
        let forbiddenReads = 0;
        borrower.page.on('request', request => { if (new URL(request.url()).pathname === '/api/v1/custodian/reports/inventory') forbiddenReads++; });
        await borrower.page.goto(`${origin}/#/reports`);
        await expect(borrower.page.getByRole('heading', { name: 'Forbidden', level: 1 })).toBeVisible();
        expect(forbiddenReads).toBe(0);
        await expect(borrower.page.getByRole('link', { name: 'Reports', exact: true })).toHaveCount(0);
        await login(c.page, 'custodian@example.test', 'Demo Custodian');
        let initialRelease;
        const initialRead = new Promise(resolve => { initialRelease = resolve; });
        await c.page.route('**/api/v1/custodian/reports/inventory', async route => { await initialRead; await route.continue(); }, { times: 1 });
        await selectTask(c.page, 'Reports');
        try { await expect(c.page.getByText('Loading report…', { exact: true })).toBeVisible(); }
        finally { initialRelease(); }
        await assertReport(c.page, await reportOracle(db));
        await c.page.reload();
        await assertReport(c.page, await reportOracle(db));
        const verifyReport = async () => { await selectTask(c.page, 'Reports'); await assertReport(c.page, await reportOracle(db)); };
        await selectTask(c.page, 'Inventory');
        await c.page.getByRole('button', { name: 'Equipment Models', exact: true }).click();
        await c.page.getByRole('button', { name: 'Add Model', exact: true }).click();
        const modelForm = c.page.getByRole('form', { name: 'Create Model', exact: true });
        await modelForm.getByLabel('Model name', { exact: true }).fill('B12 Report model');
        await modelForm.getByLabel('Category', { exact: true }).fill('B12 Category');
        await modelForm.getByRole('button', { name: 'Create Model', exact: true }).click();
        await expect(c.page.getByRole('button', { name: 'Edit Model B12 Report model', exact: true })).toBeVisible();
        await verifyReport();
        await selectTask(c.page, 'Inventory');
        await c.page.getByRole('button', { name: 'Add Asset', exact: true }).click();
        const assetForm = c.page.getByRole('form', { name: 'Register Asset', exact: true });
        const model = await db.equipmentModel.findFirstOrThrow({ where: { name: 'B12 Report model', category: 'B12 Category' } });
        await assetForm.getByLabel('Equipment Model', { exact: true }).selectOption(model.id);
        await assetForm.getByLabel('Asset code', { exact: true }).fill('B12-REPORT-ASSET');
        await assetForm.getByRole('button', { name: 'Register Asset', exact: true }).click();
        await expect(c.page.getByRole('button', { name: 'Edit Asset B12-REPORT-ASSET', exact: true })).toBeVisible();
        await verifyReport();
        await selectTask(c.page, 'Inventory');
        await c.page.getByRole('button', { name: 'Equipment Models', exact: true }).click();
        await c.page.getByRole('button', { name: 'Edit Model B12 Report model', exact: true }).click();
        const editModel = c.page.getByRole('form', { name: 'Edit Model', exact: true });
        await editModel.getByLabel('Category', { exact: true }).fill('zB12 Updated category');
        await editModel.getByRole('button', { name: 'Save Model', exact: true }).click();
        await expect(editModel).toHaveCount(0);
        await verifyReport();
        await verifyOwners();
        const asset = await db.asset.findUniqueOrThrow({ where: { assetCode: 'B12-REPORT-ASSET' } });
        const owner = await db.user.findUniqueOrThrow({ where: { normalizedEmail: 'borrower@example.test' } });
        const request = await db.borrowRequest.create({ data: { assetId: asset.id, borrowerId: owner.id } });
        await selectTask(c.page, 'Requests');
        const card = c.page.locator('article').filter({ hasText: request.id });
        await card.getByRole('button', { name: 'Checkout', exact: true }).click();
        await card.getByRole('button', { name: 'Confirm checkout', exact: true }).click();
        await expect(c.page.getByText('Checkout successful', { exact: true })).toBeVisible();
        await verifyReport();
        const loan = await db.loan.findUniqueOrThrow({ where: { borrowRequestId: request.id } });
        await selectTask(c.page, 'Loans');
        const row = c.page.locator('li').filter({ hasText: loan.id });
        await row.getByRole('button', { name: 'Return', exact: true }).click();
        await row.getByRole('button', { name: 'Confirm return', exact: true }).click();
        await expect(c.page.getByText('Return successful', { exact: true })).toBeVisible();
        await verifyReport();
        await selectTask(c.page, 'Inventory');
        await c.page.getByRole('button', { name: 'Edit Asset B12-REPORT-ASSET', exact: true }).click();
        const editAsset = c.page.getByRole('form', { name: 'Edit Asset', exact: true });
        await editAsset.getByLabel('Serviceability', { exact: true }).selectOption('MAINTENANCE');
        await editAsset.getByRole('button', { name: 'Save Asset', exact: true }).click();
        await expect(editAsset).toHaveCount(0);
        await verifyReport();
        // Fault only the GET; authentication and the restored response remain real.
        await c.page.route('**/api/v1/custodian/reports/inventory', route => route.fulfill({ status: 503, json: { error: { message: 'Report unavailable' } } }), { times: 1 });
        await c.page.getByRole('button', { name: 'Refresh Reports', exact: true }).click();
        await expect(c.page.getByRole('alert', { name: 'Report could not be loaded' })).toBeVisible();
        await c.page.getByRole('button', { name: 'Retry report', exact: true }).click();
        await assertReport(c.page, await reportOracle(db));
        let release;
        const held = new Promise(resolve => { release = resolve; });
        await c.page.route('**/api/v1/custodian/reports/inventory', async route => { await held; await route.continue(); }, { times: 1 });
        await c.page.getByRole('button', { name: 'Refresh Reports', exact: true }).click();
        try {
          await expect(c.page.getByText('Updating report…', { exact: true })).toBeVisible();
          await expect(c.page.getByRole('button', { name: 'Refresh Reports', exact: true })).toBeDisabled();
        } finally { release(); }
        await assertReport(c.page, await reportOracle(db));
        // Only the verified disposable database is emptied, after B-01–B-11.
        // Preserve and restore every affected row even if the empty-state assertion fails.
        await verifyOwners();
        const saved = { assets: await db.asset.findMany(), requests: await db.borrowRequest.findMany(), loans: await db.loan.findMany() };
        let emptied = false;
        try {
          await db.$transaction([db.loan.deleteMany(), db.borrowRequest.deleteMany(), db.asset.deleteMany()]);
          emptied = true;
          await c.page.getByRole('button', { name: 'Refresh Reports', exact: true }).click();
          await assertReport(c.page, await reportOracle(db));
          await expect(c.page.getByText('No categories.', { exact: true })).toBeVisible();
        } finally {
          await verifyOwners();
          if (emptied) await db.$transaction(async tx => {
            await tx.asset.createMany({ data: saved.assets });
            await tx.borrowRequest.createMany({ data: saved.requests }); await tx.loan.createMany({ data: saved.loans });
          });
        }
      } finally { await c.context.close(); await borrower.context.close(); }
    });
  } finally { await browser.close(); }
  return results;
}

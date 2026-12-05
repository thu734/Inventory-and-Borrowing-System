import { expect } from '@playwright/test';

// Reuse the actual B-11 boundaries in targeted Chromium and the guarded baseline.
export const longModelName = `LONG ${'M'.repeat(115)}`;
export const longAssetCode = `LONG-${'X'.repeat(123)}`;
export const longReportCategory = 'C'.repeat(80);

// CI uses Vite development StrictMode, which can issue two mount-time GETs.
// Hold every matching read until the transient-state assertions finish, then
// let the original requests reach the real API.
export async function withReportReadHeld(page, action, assertPending) {
  const pattern = '**/api/v1/custodian/reports/inventory';
  let release;
  let intercepted = 0;
  const pending = [];
  const held = new Promise(resolve => { release = resolve; });
  const handler = route => {
    if (route.request().method() !== 'GET') return route.continue();
    intercepted++;
    const resumed = held.then(() => route.continue());
    pending.push(resumed);
    return resumed;
  };
  await page.route(pattern, handler);
  try {
    await action();
    await expect.poll(() => intercepted, { message: 'Report GET reached the response gate' }).toBeGreaterThan(0);
    await assertPending();
  } finally {
    release();
    await Promise.all(pending);
    await page.unroute(pattern, handler);
  }
}

export async function assertReport(page, expected) {
  const report = page.getByRole('region', { name: 'Inventory report', exact: true });
  await expect(report).toHaveAttribute('aria-busy', 'false');
  for (const key of ['totalAssets', 'availableAssets', 'activeLoans', 'overdueLoans']) {
    await expect(report.locator(`[data-report-value="${key}"]`)).toHaveText(String(expected[key]));
  }
  if (expected.byCategory.length) {
    const rows = report.getByRole('table', { name: 'Assets by category', exact: true }).getByRole('row');
    await expect(rows).toHaveCount(expected.byCategory.length + 1);
    for (let index = 0; index < expected.byCategory.length; index++) {
      await expect(rows.nth(index + 1).getByRole('rowheader')).toHaveText(expected.byCategory[index].category);
      await expect(rows.nth(index + 1).getByRole('cell')).toHaveText(String(expected.byCategory[index].count));
    }
  } else await expect(report.getByText('No categories.', { exact: true })).toBeVisible();
  const states = report.getByRole('table', { name: 'Assets by serviceability', exact: true });
  for (const [key, label] of [['SERVICEABLE', 'Serviceable'], ['MAINTENANCE', 'Maintenance'], ['RETIRED', 'Retired']]) {
    await expect(states.getByRole('row', { name: `${label} ${expected.byServiceability[key]}`, exact: true })).toBeVisible();
  }
}

export async function assertReportLayout(page, width) {
  const dimensions = await page.evaluate(() => ({ width: document.documentElement.scrollWidth, viewport: innerWidth }));
  expect(dimensions.width, `Reports page overflow at ${width}px`).toBeLessThanOrEqual(dimensions.viewport + 1);
  const refresh = page.getByRole('button', { name: 'Refresh Reports', exact: true });
  await refresh.scrollIntoViewIfNeeded();
  const bounds = await refresh.boundingBox();
  expect(bounds && bounds.x >= 0 && bounds.x + bounds.width <= width + 1, 'Refresh remains reachable').toBe(true);
  await expect(page.getByRole('rowheader', { name: longReportCategory, exact: true })).toBeVisible();
}

// One representative real mutation: keep its HTTP confirmation pending while
// Reports opens, then deliver a genuine pre-write report after the fresh result.
export async function assertPendingAssetReportRefresh(page, assetId, showReports, readReport) {
  const mutationPath = `**/api/v1/assets/${assetId}`;
  const reportPath = '**/api/v1/custodian/reports/inventory';
  const before = await readReport();
  let sendMutation, confirmMutation, releaseOld;
  const send = new Promise(resolve => { sendMutation = resolve; });
  const confirm = new Promise(resolve => { confirmMutation = resolve; });
  const older = new Promise(resolve => { releaseOld = resolve; });
  let mutationReceived = false, mutationCommitted = false, oldCaptured = false;
  let oldRequest, oldData;
  const pending = [];
  const mutationHandler = route => {
    if (route.request().method() !== 'PATCH' || mutationReceived) return route.continue();
    const task = (async () => {
      expect(route.request().method()).toBe('PATCH');
      mutationReceived = true;
      // Capture the old report snapshot before permitting the real PATCH.
      await send;
      const response = await route.fetch();
      expect(response.status()).toBe(200);
      mutationCommitted = true;
      await confirm;
      await route.fulfill({ response });
    })();
    pending.push(task);
    return task;
  };
  const olderHandler = route => {
    if (oldRequest) return route.continue();
    const task = (async () => {
      oldRequest = route.request();
      const response = await route.fetch();
      expect(response.status()).toBe(200);
      oldData = (await response.json()).data;
      oldCaptured = true;
      await older;
      await route.fulfill({ response });
    })();
    pending.push(task);
    return task;
  };
  // Keep handlers registered until both responses finish: expiring the last
  // handler can disable interception and prematurely continue an in-flight read.
  await page.route(mutationPath, mutationHandler);
  // Only the first older read is held; invalidation still reaches the real API.
  await page.route(reportPath, olderHandler);
  try {
    await page.getByRole('form', { name: 'Edit Asset', exact: true }).getByRole('button', { name: 'Save Asset', exact: true }).click();
    await expect.poll(() => mutationReceived).toBe(true);
    await showReports();
    const reportURL = page.url();
    await expect.poll(() => oldCaptured).toBe(true);
    expect(oldData).toEqual(before);
    await expect(page.getByText('Loading report…', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign out', exact: true })).toBeDisabled();
    sendMutation();
    await expect.poll(() => mutationCommitted).toBe(true);
    const updated = await readReport();
    expect(updated.availableAssets).toBe(before.availableAssets - 1);
    expect(updated.byServiceability.SERVICEABLE).toBe(before.byServiceability.SERVICEABLE - 1);
    expect(updated.byServiceability.MAINTENANCE).toBe(before.byServiceability.MAINTENANCE + 1);
    await expect(page).toHaveURL(reportURL);
    // The PATCH has committed in PostgreSQL, but the client has no confirmation.
    await expect(page.getByRole('button', { name: 'Sign out', exact: true })).toBeDisabled();
    const freshResponse = page.waitForResponse(response => response.request() !== oldRequest && new URL(response.url()).pathname === '/api/v1/custodian/reports/inventory');
    confirmMutation();
    expect((await freshResponse).status()).toBe(200);
    await assertReport(page, updated);
    await expect(page).toHaveURL(reportURL);
    const oldFinished = page.waitForEvent('requestfinished', { predicate: request => request === oldRequest });
    releaseOld();
    await oldFinished;
    // Let the released response's JSON continuation and React render finish.
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await assertReport(page, updated);
    await expect(page).toHaveURL(reportURL);
  } finally {
    sendMutation(); confirmMutation(); releaseOld();
    await Promise.all(pending);
    await page.unroute(mutationPath, mutationHandler);
    await page.unroute(reportPath, olderHandler);
  }
}

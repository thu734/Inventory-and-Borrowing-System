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

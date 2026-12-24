import { expect, test } from '@playwright/test';

import { mockApis } from './mock-apis';

test.beforeEach(async ({ page }) => {
  await mockApis(page);
});

test('searches connections between two stations', async ({ page }) => {
  await page.goto('/#/sbb');

  await page.getByLabel('Von').fill('Bern');
  await page.getByLabel('Nach').fill('Thun');

  await expect(page.locator('h2')).toHaveText('Bern - Thun');
  await expect(page.locator('app-connection')).toContainText('Bern - Thun');
  await expect(page.locator('app-connection')).toContainText('Abfahrt');
  await expect(page.locator('app-connection')).toContainText('Gleis');
});

test('does not search while a field is empty', async ({ page }) => {
  let connectionRequests = 0;
  await page.route('https://transport.opendata.ch/v1/connections*', (route) => {
    connectionRequests++;
    return route.fulfill({ json: { connections: [] } });
  });
  await page.goto('/#/sbb');

  await page.getByLabel('Von').fill('Bern');
  await page.waitForTimeout(800);

  expect(connectionRequests).toBe(0);
  await expect(page.locator('h2')).toHaveCount(0);
});

test('opens the search from the dashboard on a phone and goes back', async ({ page }) => {
  const scripts: string[] = [];
  page.on('request', (request) => {
    if (request.resourceType() === 'script') {
      scripts.push(new URL(request.url()).pathname);
    }
  });
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/');
  await expect(page.locator('.container.aare')).toContainText('16.1°C');
  const link = page.getByRole('link', { name: 'Andere Verbindung suchen' });
  await expect(link).toBeVisible();
  const scriptsBefore = scripts.length;

  await link.click();
  await expect(page).toHaveURL(/#\/sbb$/);
  await expect(page.getByLabel('Von')).toBeVisible();
  // The code of the search page is loaded only now.
  expect(scripts.length).toBeGreaterThan(scriptsBefore);

  await page.getByRole('link', { name: 'Zurück zur Übersicht' }).click();
  await expect(page).toHaveURL(/#\/$/);
  await expect(page.locator('.container')).toHaveCount(4);
});

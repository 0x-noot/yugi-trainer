import { test as base, expect, type Page } from '@playwright/test';

/** The two viewports every journey runs at. */
export const VIEWPORTS = [
  { name: 'phone', width: 390, height: 844 },
  { name: 'desktop', width: 1440, height: 900 },
] as const;

/**
 * `test` with a page-error guard: any uncaught exception in the page (pageerror) or console.error fails the test.
 * Known-benign console noise (media autoplay, favicon/network 404s of optional assets) is ignored.
 */
export const test = base.extend<{ errors: string[] }>({
  errors: [async ({ page }, use) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('console', (m) => {
      if (m.type() !== 'error') return;
      const t = m.text();
      if (/Failed to load resource|favicon|play\(\) (request|failed)|AudioContext|NotAllowedError/i.test(t)) return;
      errors.push(`console.error: ${t}`);
    });
    await use(errors);
    expect(errors, 'no page errors / console errors').toEqual([]);
  }, { auto: true }],
});
export { expect };

/** Seed an already-onboarded pilot (unless the test created its own). Avatar: a Primite Traps card. */
export async function seedPilot(page: Page, id = 'e2e') {
  await page.addInitScript((pid) => {
    if (localStorage.getItem('dfs-profiles')) return;
    localStorage.setItem('dfs-profiles', JSON.stringify([{ id: pid, name: 'E2E Pilot', avatar: 'gil-garth', createdAt: 1 }]));
    localStorage.setItem('dfs-active-profile', pid);
    localStorage.setItem('dfs-onboarded:' + pid, '1');
  }, id);
}

/** No horizontal page overflow (phone layouts must never scroll sideways). */
export async function expectNoHorizontalOverflow(page: Page) {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), { message: 'horizontal page overflow (px)' }).toBeLessThanOrEqual(0);
}

export const isPhone = (page: Page) => (page.viewportSize()?.width ?? 1440) < 768;

/**
 * Play a legal move on the GameTable by its label. Desktop lists moves in the side panel; the phone table puts card
 * moves in the "Actions, Chain and log" sheet.
 */
export async function clickMove(page: Page, name: RegExp) {
  const direct = page.getByRole('button', { name }).first();
  if (!isPhone(page)) return direct.click();
  if (await direct.waitFor({ state: 'visible', timeout: 1500 }).then(() => true, () => false)) return direct.click();
  await page.getByRole('button', { name: 'Actions, Chain and log' }).click();
  await page.getByRole('dialog', { name: 'Table details' }).getByRole('button', { name }).first().click();
}

/** Answer an engine prompt with its recommended (hinted) option, falling back to `fallback`. */
export async function pickRecommended(page: Page, fallback?: RegExp) {
  const dlg = page.getByRole('dialog').last();
  await expect(dlg).toBeVisible();
  const rec = dlg.getByRole('button', { name: /recommended/ }).first();
  if (await rec.isVisible().catch(() => false)) return rec.click();
  if (fallback) return dlg.getByRole('button', { name: fallback }).first().click();
  await dlg.locator('button.option').first().click();
}

/** Answer an open response window: the desktop dock, or the phone "Respond" sheet. */
export async function respond(page: Page, name: RegExp) {
  if (isPhone(page)) {
    await page.getByRole('button', { name: 'Respond', exact: true }).click();
    await page.getByRole('dialog', { name: 'Respond' }).getByRole('button', { name }).first().click();
  } else {
    await page.getByRole('region', { name: 'Response window' }).getByRole('button', { name }).first().click();
  }
}

/** Duel animations off, so the AI replies at once. */
export async function animationsOff(page: Page) {
  await page.goto('/#/settings');
  await page.getByRole('radio', { name: 'Off' }).first().click();
}

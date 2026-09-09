import { test, expect } from '@playwright/test';

// Every test runs as an already-onboarded pilot so the first-run Welcome screen does not intercept navigation.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem('dfs-profiles')) return; // a test that created its own pilot keeps it across reloads
    const p = { id: 'e2e', name: 'E2E Pilot', avatar: 'lunalight-gold-leo', createdAt: 1 };
    localStorage.setItem('dfs-profiles', JSON.stringify([p]));
    localStorage.setItem('dfs-active-profile', 'e2e');
    localStorage.setItem('dfs-onboarded:e2e', '1');
  });
});

test('first run shows the welcome / pilot creation screen', async ({ page }) => {
  await page.addInitScript(() => { if (!sessionStorage.getItem('e2e-cleared')) { localStorage.clear(); sessionStorage.setItem('e2e-cleared', '1'); } });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Welcome, pilot/ })).toBeVisible();
  await page.getByPlaceholder('e.g. Noot').fill('Tester');
  await page.getByRole('button', { name: /Create pilot/ }).click();
  await expect(page.getByRole('heading', { name: /How much do you already know/ })).toBeVisible();
  await page.getByRole('button', { name: /Returning player/ }).click();
  await expect(page.getByText(/Ground School/).first()).toBeVisible();
});

test('home renders and navigation works', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Duel Flight School').first()).toBeVisible();
  await page.getByRole('button', { name: /Lethal Lab/ }).click();
  await expect(page.getByRole('heading', { name: /Is there lethal/ })).toBeVisible();
});

test('combo lab: first step can be played with the highlighted action', async ({ page }) => {
  await page.goto('/#/combo?level=1');
  await page.getByRole('button', { name: 'Normal Summon Lunalight Gold Leo' }).click();
  await expect(page.getByText(/Step 2\/41/)).toBeVisible();
});

test('a choice puzzle grades an answer', async ({ page }) => {
  await page.goto('/#/puzzle?id=rec-starter-1');
  await page.getByText('Lunalight Gold Leo', { exact: true }).click();
  await expect(page.getByText(/^✦\s*OPTIMAL$/)).toBeVisible();
});

test('rules dashboard runs all checks green', async ({ page }) => {
  await page.goto('/#/rules');
  await page.getByRole('button', { name: 'Run all checks' }).click();
  await expect(page.getByText(/^\d+\/\d+ passed$/)).toHaveText(/(\d+)\/\1 passed/, { timeout: 60_000 });
});

test('interactive lethal puzzle: attack twice and get graded', async ({ page }) => {
  await page.goto('/#/lethal?id=lethal-1');
  await page.getByRole('button', { name: 'Go to Battle Phase' }).click();
  for (let i = 0; i < 2; i++) {
    await page.getByRole('button', { name: 'Lunalight Liger Dancer attacks directly' }).click();
    await page.getByRole('button', { name: 'Proceed' }).click();
  }
  await expect(page.getByText(/^✦\s*OPTIMAL$/)).toBeVisible();
  await expect(page.getByText(/Duel over: You win/)).toBeVisible();
});

test('opening hand lab classifies and plays', async ({ page }) => {
  await page.goto('/#/hands?seed=42');
  const selects = page.locator('select');
  const n = await selects.count();
  for (let i = 0; i < n; i++) await selects.nth(i).selectOption('starter');
  await page.getByRole('button', { name: 'Check' }).click();
  await page.getByRole('button', { name: /Play the hand/ }).click();
  await expect(page.getByText('Find the line', { exact: true })).toBeVisible();
});

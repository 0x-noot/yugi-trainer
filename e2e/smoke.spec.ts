import { test, expect } from '@playwright/test';

// Every test runs as an already-onboarded pilot so the first-run Welcome screen does not intercept navigation.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem('dfs-profiles')) return; // a test that created its own pilot keeps it across reloads
    const p = { id: 'e2e', name: 'E2E Pilot', avatar: 'the-man-with-the-mark', createdAt: 1 };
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

test('core lines lab placeholder renders (rebuilt in Stage 2/3)', async ({ page }) => {
  await page.goto('/#/combo?level=1');
  await expect(page.getByRole('heading', { name: /Being rebuilt for Primite Odion/ })).toBeVisible();
});

test('a choice puzzle grades an answer', async ({ page }) => {
  await page.goto('/#/puzzle?id=seed-starter');
  await page.getByText('Treasures of the Kings', { exact: true }).click();
  await expect(page.getByText(/^✦\s*OPTIMAL$/)).toBeVisible();
});

test('rules dashboard runs all checks green', async ({ page }) => {
  await page.goto('/#/rules');
  await page.getByRole('button', { name: 'Run all checks' }).click();
  await expect(page.getByText(/^\d+\/\d+ passed$/)).toHaveText(/(\d+)\/\1 passed/, { timeout: 60_000 });
});

test('interactive lethal puzzle: attack twice and get graded', async ({ page }) => {
  await page.goto('/#/lethal?id=seed-lethal');
  await page.getByRole('button', { name: 'Go to Battle Phase' }).click();
  await page.getByRole('button', { name: 'Divine Serpent Apophis attacks directly' }).click();
  await page.getByRole('button', { name: 'Apophis the Serpent attacks directly' }).click();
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

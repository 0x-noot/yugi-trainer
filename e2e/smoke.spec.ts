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
  await expect(page.getByText(/Orientation/).first()).toBeVisible();
});

test('home renders and navigation works', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Duel Flight School').first()).toBeVisible();
  await page.getByRole('button', { name: /Lethal Lab/ }).click();
  await expect(page.getByRole('heading', { name: /Is there lethal/ })).toBeVisible();
});

test('core lines lab renders a guided line on the table', async ({ page }) => {
  await page.goto('/#/combo?line=first&level=1');
  await expect(page.getByRole('heading', { name: /Going first: the Temple board/ })).toBeVisible();
  await expect(page.getByText(/Activate Treasures of the Kings; Set Apophis the Serpent/).first()).toBeVisible();
});

test('a gotcha drill is graded by the engine outcome', async ({ page }) => {
  await page.goto('/#/puzzle?id=gg-iw-03');
  await page.getByRole('button', { name: /Solemn Warning \(Set\)/ }).first().click();
  await expect(page.getByText(/^✦\s*OPTIMAL$/)).toBeVisible();
});

test('judge trainer and matchup lab open', async ({ page }) => {
  await page.goto('/#/judge');
  await expect(page.getByRole('heading', { name: /Rulings that win games/ })).toBeVisible();
  await page.goto('/#/matchups');
  await expect(page.getByRole('heading', { name: /Know the eight decks/ })).toBeVisible();
  await page.goto('/#/checkride');
  await expect(page.getByRole('heading', { name: /final exam|Locals-ready/ })).toBeVisible();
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
  const holds = page.getByRole('radio', { name: 'Hold', exact: true });
  await expect(holds.first()).toBeVisible();
  const n = await holds.count();
  for (let i = 0; i < n; i++) await holds.nth(i).click();
  await page.getByRole('button', { name: 'Check' }).click();
  await page.getByRole('button', { name: /Play the hand/ }).click();
  await expect(page.getByText('Play the hand (going first)', { exact: true }).first()).toBeVisible();
});

test('response dock: a Summon-negation window shows only the legal responses', async ({ page }) => {
  await page.goto('/#/combo?line=serpent&level=1');
  const dock = page.getByRole('region', { name: 'Response window' });
  await expect(dock).toBeVisible();
  await expect(dock.getByText(/Summon negation window/i)).toBeVisible();
  await expect(dock.getByRole('button', { name: /^Solemn Warning \(Set\)/ })).toBeVisible();
  await expect(dock.getByRole('button', { name: 'Let the Summon happen (no negation)' })).toBeVisible();
});

test('settings switch the theme', async ({ page }) => {
  await page.goto('/#/settings');
  await page.getByRole('radio', { name: 'Light' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.getByRole('radio', { name: 'Dark' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('library card page and progress dashboard render', async ({ page }) => {
  await page.goto('/#/library?id=apophis-the-serpent');
  await expect(page.getByRole('heading', { level: 1, name: 'Apophis the Serpent' })).toBeVisible();
  await expect(page.getByText('How the simulator plays it')).toBeVisible();
  await page.goto('/#/progress');
  await expect(page.getByRole('heading', { name: 'Training dashboard' })).toBeVisible();
});

test.describe('phone layout', () => {
  test.use({ viewport: { width: 375, height: 812 } });
  test('bottom tabs and the More sheet', async ({ page }) => {
    await page.goto('/');
    const tabs = page.getByRole('navigation', { name: 'Tabs' });
    await expect(tabs).toBeVisible();
    await tabs.getByRole('button', { name: 'More' }).click();
    const more = page.getByRole('dialog', { name: 'More' });
    await expect(more).toBeVisible();
    await more.getByRole('link', { name: /Card Library/ }).click();
    await expect(page.getByRole('heading', { name: 'Every card, explained' })).toBeVisible();
  });
  test('the duel table answers a response window from the action bar', async ({ page }) => {
    await page.goto('/#/combo?line=serpent&level=1');
    await page.getByRole('button', { name: 'Respond', exact: true }).click();
    const sheet = page.getByRole('dialog', { name: 'Respond' });
    await expect(sheet.getByRole('button', { name: 'Let the Summon happen (no negation)' })).toBeVisible();
    await sheet.getByRole('button', { name: 'Let the Summon happen (no negation)' }).click();
    await expect(sheet).toBeHidden();
  });
});

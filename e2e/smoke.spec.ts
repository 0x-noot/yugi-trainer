import { test, expect } from '@playwright/test';

// Profiles are optional, but most smoke tests use one so persisted progress has a stable key.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem('dfs-profiles')) return; // a test that created its own pilot keeps it across reloads
    const p = { id: 'e2e', name: 'E2E Pilot', avatar: 'the-man-with-the-mark', createdAt: 1 };
    localStorage.setItem('dfs-profiles', JSON.stringify([p]));
    localStorage.setItem('dfs-active-profile', 'e2e');
    localStorage.setItem('dfs-onboarded:e2e', '1');
  });
});

test('first run goes straight to the focused training hub', async ({ page }) => {
  await page.addInitScript(() => { if (!sessionStorage.getItem('e2e-cleared')) { localStorage.clear(); sessionStorage.setItem('e2e-cleared', '1'); } });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Make every answer cost them.' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Begin first flight/ })).toBeVisible();
});

test('home renders and navigation works', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Temple Lab').first()).toBeVisible();
  await page.getByRole('button', { name: /Practice a hand/ }).click();
  await expect(page.getByRole('heading', { name: 'Play, Set or Hold?' })).toBeVisible();
});

test('Blue-Eyes Tonight walks the physical Sage line one action at a time', async ({ page }) => {
  await page.goto('/#/blue-eyes');
  await expect(page.getByRole('heading', { name: 'Your real deck. One move at a time.' })).toBeVisible();
  await page.getByRole('button', { name: /Start the guided line/ }).click();
  await expect(page.getByRole('heading', { name: 'Call the Sage' })).toBeVisible();
  for (let i = 0; i < 9; i++) await page.getByRole('button', { name: /I did it/ }).click();
  await expect(page.getByRole('heading', { name: 'Spirit Dragon + True Light' })).toBeVisible();
});

test('Blue-Eyes timing lab grades a hold decision', async ({ page }) => {
  await page.goto('/#/blue-eyes');
  await page.getByRole('button', { name: /When do I interrupt/ }).click();
  await page.getByRole('button', { name: 'Hold Impermanence' }).click();
  await expect(page.getByText(/Good timing/)).toBeVisible();
});

test('first flight is a real guided engine lesson', async ({ page }) => {
  await page.goto('/#/quickstart');
  await expect(page.getByRole('heading', { name: 'Find the Temple.' })).toBeVisible();
  await page.getByRole('button', { name: /The Man with the Mark/ }).first().click();
  await page.getByRole('button', { name: /Normal Summon The Man with the Mark/ }).click();
  await page.getByRole('button', { name: /The Man with the Mark: Normal\/Special Summoned/ }).click();
  await page.getByRole('button', { name: 'Treasures of the Kings' }).click();
  await page.getByRole('button', { name: /Add it to your hand/ }).click();
  await expect(page.getByText(/First action complete/)).toBeVisible();
  await expect(page.getByRole('link', { name: /Continue the line/ })).toBeVisible();
});

test('deck vault keeps owned, incoming and missing separate', async ({ page }) => {
  await page.goto('/#/profiles');
  await expect(page.getByRole('heading', { name: 'Your cards, without wishful counting' })).toBeVisible();
  await expect(page.getByText('16').first()).toBeVisible();
  await expect(page.getByText('15').first()).toBeVisible();
  await expect(page.getByText('39').first()).toBeVisible();
  await expect(page.getByText(/box.*opened.*inventoried/i).first()).toBeVisible();
});

test('physical match journal saves a decision and links back to practice', async ({ page }) => {
  await page.goto('/#/journal');
  await expect(page.getByRole('heading', { name: 'Turn real matches into useful practice' })).toBeVisible();
  await page.getByLabel('First uncertain decision').fill('Should I wait for the Synchro starter?');
  await page.getByRole('button', { name: 'Save field note' }).click();
  await expect(page.getByText('Should I wait for the Synchro starter?')).toBeVisible();
  await expect(page.getByRole('link', { name: /Open practice/ })).toBeVisible();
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
  test('Blue-Eyes physical coach keeps its primary action in reach', async ({ page }) => {
    await page.goto('/#/blue-eyes');
    await expect(page.getByRole('button', { name: /Start the guided line/ })).toBeVisible();
    await page.getByRole('button', { name: /Start the guided line/ }).click();
    await expect(page.getByRole('button', { name: /I did it/ })).toBeVisible();
    await expect(page.getByAltText('Sage with Eyes of Blue')).toBeVisible();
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

import { test, expect, type Page } from '@playwright/test';

// Duel Mode, best-of-3, Locals Simulator, Checkride hook and the Judge Trainer (V3 Stage 4 smoke tests).
// Every test runs as a fresh, already-onboarded pilot with animations off (the AI replies at once).
test.beforeEach(async ({ page }, info) => {
  const id = `e2e-${info.title.replace(/[^a-z0-9]+/gi, '-').slice(0, 40)}-${info.project.name}`;
  await page.addInitScript((pid) => {
    if (localStorage.getItem('dfs-profiles')) return;
    localStorage.setItem('dfs-profiles', JSON.stringify([{ id: pid, name: 'E2E Pilot', avatar: 'the-man-with-the-mark', createdAt: 1 }]));
    localStorage.setItem('dfs-active-profile', pid);
    localStorage.setItem('dfs-onboarded:' + pid, '1');
  }, id);
});
async function animationsOff(page: Page) {
  await page.goto('/#/settings');
  await page.getByRole('radio', { name: 'Off' }).first().click();
}
async function concede(page: Page) {
  await page.getByRole('button', { name: 'Concede' }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Concede' }).click();
}

test('Labs and Home list Duel Mode and the Locals Simulator', async ({ page }) => {
  await page.goto('/#/labs');
  await expect(page.getByRole('button', { name: 'Duel Mode' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Locals Simulator' })).toBeVisible();
  await page.getByRole('button', { name: 'Locals Simulator' }).click();
  await expect(page.getByRole('heading', { name: 'Friday night locals' })).toBeVisible();
  await page.goto('/');
  await expect(page.getByRole('list', { name: 'Learning path' }).getByText('Duel & Locals')).toBeVisible();
});

test('duel vs M1 going second: respond from the hand with Dominus Purge, then concede and read the review', async ({ page }) => {
  await animationsOff(page);
  await page.goto('/#/duel?opp=M1&seed=1');
  await expect(page.getByRole('button', { name: /Light and Darkness Ritual/ })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('radio', { name: 'I go second' }).click();
  await page.getByRole('button', { name: 'Start the duel' }).click();
  // M1's first search: the response window offers Dominus Purge from the hand (drawback confirmed first).
  const dock = page.getByRole('region', { name: 'Response window' });
  await expect(dock).toBeVisible({ timeout: 15_000 });
  await dock.getByRole('button', { name: /^Dominus Purge \(from hand\)/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Activate from hand' }).click();
  await expect(page.getByRole('region', { name: 'Chain' }).getByText('Resolved — negated')).toBeVisible({ timeout: 15_000 });
  await concede(page);
  await expect(page.getByText(/Post-game review/i).first()).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole('button', { name: 'Rematch' })).toBeVisible();
});

test('a duel in progress resumes exactly after a reload', async ({ page }) => {
  await animationsOff(page);
  await page.goto('/#/duel?opp=M5&seed=3');
  await page.getByRole('radio', { name: 'I go first' }).click();
  await page.getByRole('button', { name: 'Start the duel' }).click();
  await page.getByRole('button', { name: 'End Turn' }).click();
  // Their turn 2: you are asked to respond at some point (or it is your turn 3 again).
  const dock = page.getByRole('region', { name: 'Response window' });
  const turn = page.locator('[aria-label^="Turn "]').last();
  await expect(dock.or(page.getByRole('button', { name: 'End Turn' }))).toBeVisible({ timeout: 15_000 });
  const before = await turn.getAttribute('aria-label');
  const lp = await page.getByLabel(/^Your Life Points/).first().getAttribute('aria-label');
  const asking = await dock.isVisible();
  const title = asking ? await dock.getByRole('heading').first().textContent({ timeout: 2000 }).catch(() => null) : null;
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('[aria-label^="Turn "]').last()).toHaveAttribute('aria-label', before!);
  await expect(page.getByLabel(/^Your Life Points/).first()).toHaveAttribute('aria-label', lp!);
  if (asking) { await expect(dock).toBeVisible(); if (title) await expect(dock.getByRole('heading').first()).toHaveText(title); }
});

test('best-of-3 vs a Lite deck: games, side decking between games, match result', async ({ page }) => {
  await animationsOff(page);
  await page.goto('/#/duel?mode=bo3&opp=M4&seed=7');
  await expect(page.getByRole('heading', { name: 'A match, locals-style' })).toBeVisible();
  await page.getByRole('button', { name: 'Start the best-of-3' }).click();
  // Game 1: the coin flip winner chooses (you: "Go first"; them: straight to "Start game 1").
  await expect(page.getByRole('button', { name: /^(Go first|Start game 1)$/ })).toBeVisible();
  if (await page.getByRole('button', { name: 'Go first' }).isVisible()) await page.getByRole('button', { name: 'Go first' }).click();
  await page.getByRole('button', { name: 'Start game 1' }).click();
  await concede(page);
  // You lost game 1: you choose, then both players side.
  await page.getByRole('button', { name: 'Go second' }).click();
  await expect(page.getByRole('button', { name: 'Confirm side deck' })).toBeVisible();
  await page.getByRole('button', { name: 'Confirm side deck' }).click();
  await page.getByRole('button', { name: 'Start game 2' }).click();
  await concede(page);
  await expect(page.getByRole('heading', { name: /Match lost 0-2/ })).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole('button', { name: 'Play another Bo3' })).toBeVisible();
});

test('locals: start an event, simulate your match, simulate the rest, final results', async ({ page }) => {
  await page.goto('/#/locals');
  await page.getByRole('radio', { name: '16' }).click();
  await page.getByRole('button', { name: 'Start the event' }).click();
  await page.getByRole('button', { name: 'Pair round 1' }).click();
  // Round 1: your Bo3 is set up (or you have a bye).
  const sim = page.getByRole('button', { name: 'Simulate this match' });
  if (await sim.isVisible().catch(() => false)) {
    await sim.click();
    await page.getByRole('dialog').getByRole('button', { name: 'Simulate' }).click();
  }
  await expect(page.getByRole('heading', { name: /After round 1 of 5/ })).toBeVisible();
  await page.getByRole('button', { name: 'Simulate the rest of the event' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Simulate' }).click();
  await expect(page.getByRole('heading', { name: /You finished/ })).toBeVisible();
  await expect(page.getByText('simulated').first()).toBeVisible();
  await page.getByRole('button', { name: 'Save and start a new event' }).click();
  await expect(page.getByRole('heading', { name: 'Friday night locals' })).toBeVisible();
  await expect(page.getByText(/^Swiss \d+-\d+/).first()).toBeVisible();
});

test('checkride: the Bo3 part opens the Checkride match in Duel Mode', async ({ page }) => {
  await page.goto('/#/checkride');
  await page.getByRole('button', { name: /Play the Bo3 vs Light and Darkness Ritual/ }).click();
  await expect(page).toHaveURL(/#\/duel\?mode=checkride/);
  await expect(page.getByText(/Checkride · best-of-3 against the most played deck/)).toBeVisible();
});

test('matchup lab: "Duel this deck" preselects the opponent', async ({ page }) => {
  await page.goto('/#/matchups?id=M6');
  await page.getByRole('link', { name: 'Duel this deck' }).click();
  await expect(page.getByRole('button', { name: /^Blitzclique/ })).toHaveAttribute('aria-pressed', 'true');
});

test('judge trainer: a rulings quiz session grades an answer', async ({ page }) => {
  await page.goto('/#/judge');
  await page.getByRole('button', { name: /Rulings quiz/ }).click();
  await page.locator('button.option').first().click();
  await expect(page.getByRole('button', { name: /^(Next|Finish)$/ })).toBeVisible();
});

test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test('a duel starts on the phone layout with the action bar above the tabs', async ({ page }) => {
    await animationsOff(page);
    await page.goto('/#/duel?opp=M5&seed=3');
    await page.getByRole('radio', { name: 'I go first' }).click();
    await page.getByRole('button', { name: 'Start the duel' }).click();
    await expect(page.getByRole('button', { name: 'Actions, Chain and log' })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Tabs' })).toBeVisible();
  });
});

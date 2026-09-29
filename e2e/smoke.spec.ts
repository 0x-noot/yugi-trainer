import type { Page } from '@playwright/test';
import { test, expect, VIEWPORTS, seedPilot, expectNoHorizontalOverflow, clickMove, pickRecommended, respond, isPhone, animationsOff } from './helpers';

// V4 (Primite Traps) smoke journeys, at phone width and on desktop:
// Welcome → first-action widget → Ground School → Deck Academy → Core Lines Lab → Gotcha Gym → Judge → Matchups → Duel → Locals.

/** Phone width: the page never scrolls sideways. */
async function noOverflow(page: Page) { if (isPhone(page)) await expectNoHorizontalOverflow(page); }

for (const vp of VIEWPORTS) {
  test.describe(`${vp.name} ${vp.width}x${vp.height}`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    test('first run: create a pilot, pick experience, tour the mat, the first action (Lode → Drillbeam → Gil Garth), first puzzle, Ground School', async ({ page }) => {
      await page.addInitScript(() => { if (!sessionStorage.getItem('e2e-cleared')) { localStorage.clear(); sessionStorage.setItem('e2e-cleared', '1'); } });
      await page.goto('/');
      await expect(page.getByRole('heading', { name: /Welcome, pilot/ })).toBeVisible();
      await expect(page.getByText(/Primite Traps/).first()).toBeVisible();
      await noOverflow(page);
      await page.getByPlaceholder('e.g. Noot').fill('Tester');
      await page.getByRole('button', { name: /Avatar: Gil Garth/ }).click();
      await page.getByRole('button', { name: /Create pilot/ }).click();
      await expect(page.getByRole('heading', { name: /How much do you already know/ })).toBeVisible();
      await noOverflow(page);
      await page.getByRole('button', { name: /Returning player/ }).click();

      // Orientation · 3: the deck page (no exercise).
      await expect(page.getByRole('heading', { level: 1, name: /Primite Traps/ })).toBeVisible();
      await page.getByRole('button', { name: /^Next/ }).click();

      // Orientation · 4: the playmat tour — visit every zone.
      await expect(page.getByRole('heading', { level: 1, name: /Reading the table/ })).toBeVisible();
      for (const z of ['Opp Deck', 'Banished', 'EMZ', 'Field', 'Your Monsters ×5', 'GY', 'Extra Deck', 'S/T · Pend', 'Spells & Traps ×3', 'Your hand (5 cards)']) {
        await page.getByRole('button', { name: z, exact: true }).first().click();
      }
      await expect(page.getByText('✓ You have seen every zone.')).toBeVisible();
      await noOverflow(page);
      await page.getByRole('button', { name: /^Next/ }).click();

      // Orientation · 5: the first-action widget on the real engine.
      await expect(page.getByRole('heading', { level: 1, name: /Your first action/ })).toBeVisible();
      await expect(page.getByRole('button', { name: /^Next/ })).toBeDisabled();
      await clickMove(page, /^Primite Lordly Lode:.*Activate/);
      await pickRecommended(page, /Primite Drillbeam/); // search: Primite Drillbeam
      await clickMove(page, /^Primite Lordly Lode:.*Declare/);
      await pickRecommended(page, /Gil Garth/); // declare Gil Garth
      // any follow-up choices (zone, position) take the recommended / first option
      const done = page.getByText(/First action complete/);
      for (let k = 0; k < 4 && !(await done.isVisible().catch(() => false)); k++) {
        if (await page.getByRole('dialog').last().isVisible().catch(() => false)) await pickRecommended(page, /Main Monster Zone/);
        else await page.waitForTimeout(250);
      }
      await expect(done).toBeVisible();
      await expect(done).toContainText('Gil Garth');
      await expect(done).toContainText('Primite Drillbeam');
      await noOverflow(page);
      await page.getByRole('button', { name: /^Next/ }).click();

      // Orientation · 6: the first puzzle (seed-starter): Lode first.
      await expect(page.getByRole('heading', { level: 1, name: /Your first puzzle/ })).toBeVisible();
      await page.getByText('Primite Lordly Lode', { exact: true }).first().click();
      await expect(page.getByText(/^✦\s*OPTIMAL$/)).toBeVisible();

      // Straight on to Ground School.
      await page.getByRole('button', { name: 'Skip to Ground School' }).click();
      await expect(page).toHaveURL(/#\/lesson\?id=gs-turn/);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(page.getByText(/Returner Ground School/).first()).toBeVisible();
      await noOverflow(page);
    });

    test.describe('onboarded pilot', () => {
      test.beforeEach(async ({ page }) => { await seedPilot(page); });

      test('home and the Academy: Ground School, Deck Academy, Core Lines', async ({ page }) => {
        await page.goto('/');
        await expect(page.getByText('Duel Flight School').first()).toBeVisible();
        await noOverflow(page);
        await page.goto('/#/academy');
        await expect(page.getByRole('heading', { name: /From returner to Primite Traps pilot/ })).toBeVisible();
        await expect(page.getByRole('heading', { name: 'Returner Ground School' })).toBeVisible();
        await expect(page.getByRole('heading', { name: 'Deck Academy' })).toBeVisible();
        await noOverflow(page);
        // Ground School lesson 1 answers a check.
        await page.goto('/#/lesson?id=gs-turn');
        await expect(page.getByRole('heading', { level: 1, name: /modern turn/i })).toBeVisible();
        await noOverflow(page);
        // Deck Academy stage 1.
        await page.goto('/#/academy');
        await page.locator('a[href*="lesson?id=da-"]').first().click();
        await expect(page).toHaveURL(/#\/lesson\?id=da-/);
        await expect(page.getByText(/Deck Academy · 1/).first()).toBeVisible();
        await noOverflow(page);
        // Core Lines Lab from the Academy card.
        await page.goto('/#/academy');
        await page.getByRole('listitem', { name: /^Level 1:/ }).first().click();
        await expect(page).toHaveURL(/#\/combo\?line=first&level=1/);
      });

      test('core lines lab: going first (Bagooska) — play the first guided step', async ({ page }) => {
        await page.goto('/#/combo?line=first&level=1');
        await expect(page.getByRole('heading', { name: /Going first: the Bagooska lock/ })).toBeVisible();
        await noOverflow(page);
        await clickMove(page, /^Primite Lordly Lode:.*Activate/);
        // You may chain to your own card (Ash Blossom is legal): the guided line passes.
        if (!isPhone(page)) await expect(page.getByRole('region', { name: 'Response window' }).getByRole('button', { name: /^Ash Blossom/ })).toBeVisible();
        await clickMove(page, /^No response \(pass\)$/);
        await pickRecommended(page, /Primite Drillbeam/);
        // Lode resolved: the second effect (declare a Normal Monster) is now the guided step.
        await expect(page.getByRole('dialog')).toBeHidden();
        await clickMove(page, /^Primite Lordly Lode:.*Declare/);
        await expect(page.getByRole('dialog').last()).toBeVisible();
        await noOverflow(page);
      });

      test('gotcha gym: Bottomless Trap Hole on Black Chaos is graded OPTIMAL by the engine', async ({ page }) => {
        await page.goto('/#/gym');
        await expect(page.getByRole('heading', { name: 'Respond correctly' })).toBeVisible();
        await noOverflow(page);
        await page.getByPlaceholder(/Search puzzles/).fill('Bottomless the boss');
        await page.getByText('Bottomless the boss').first().click();
        await expect(page).toHaveURL(/#\/puzzle\?id=gg-st-01/);
        await expect(page.getByRole('heading', { level: 1, name: 'Bottomless the boss' })).toBeVisible();
        await page.waitForTimeout(300);
        // Before you act nothing is graded (regression: open-window drills used to grade themselves on load).
        await expect(page.getByText(/^✦\s*OPTIMAL$|NOT THIS/)).toHaveCount(0);
        await respond(page, /^Bottomless Trap Hole \(Set\)/);
        await clickMove(page, /^No response \(pass\)$/); // do not chain Torrential to your own Bottomless
        for (let k = 0; k < 3 && await page.getByRole('dialog').last().isVisible().catch(() => false); k++) await pickRecommended(page);
        await expect(page.getByText(/^✦\s*OPTIMAL$/)).toBeVisible();
        await noOverflow(page);
      });

      test('a choice puzzle grades an answer (Lode first)', async ({ page }) => {
        await page.goto('/#/puzzle?id=seed-starter');
        await page.getByText('Primite Lordly Lode', { exact: true }).first().click();
        await expect(page.getByText(/^✦\s*OPTIMAL$/)).toBeVisible();
      });

      test('judge trainer: a rulings quiz grades an answer', async ({ page }) => {
        await page.goto('/#/judge');
        await expect(page.getByRole('heading', { name: /Rulings that win games/ })).toBeVisible();
        await noOverflow(page);
        await page.getByRole('button', { name: /Rulings quiz/ }).click();
        await page.locator('button.option').first().click();
        await expect(page.getByRole('button', { name: /^(Next|Finish)$/ })).toBeVisible();
        await noOverflow(page);
      });

      test('matchup lab: the eight decks, one deck page, "Duel this deck"', async ({ page }) => {
        await page.goto('/#/matchups');
        await expect(page.getByRole('heading', { name: /Know the eight decks/ })).toBeVisible();
        await expect(page.locator('a[href*="matchups?id=M"]')).toHaveCount(8);
        await noOverflow(page);
        await page.locator('a[href*="matchups?id=M1"]').click();
        await expect(page.getByText(/^M1 ·/).first()).toBeVisible();
        await noOverflow(page);
        await page.goto('/#/matchups?id=M6');
        await page.getByRole('link', { name: 'Duel this deck' }).click();
        await expect(page.getByRole('button', { name: /^Blitzclique/ })).toHaveAttribute('aria-pressed', 'true');
      });

      test('duel: start vs a Lite deck, reach the table, end the turn', async ({ page }) => {
        await animationsOff(page);
        await page.goto('/#/duel?opp=M5&seed=3');
        await noOverflow(page);
        await page.getByRole('radio', { name: 'I go first' }).click();
        await page.getByRole('button', { name: 'Start the duel' }).click();
        if (isPhone(page)) await expect(page.getByRole('button', { name: 'Actions, Chain and log' })).toBeVisible();
        await expect(page.getByLabel(/^Your Life Points/).first()).toBeVisible();
        await noOverflow(page);
        await page.getByRole('button', { name: 'End Turn' }).click();
        // Their turn 2 plays out: either you are asked to respond, or it is your turn 3.
        const dock = isPhone(page) ? page.getByRole('button', { name: 'Respond', exact: true }) : page.getByRole('region', { name: 'Response window' });
        await expect(dock.or(page.getByRole('button', { name: 'End Turn' }))).toBeVisible({ timeout: 20_000 });
        await noOverflow(page);
      });

      test('locals: start an event and simulate it to the final standings', async ({ page }) => {
        await page.goto('/#/locals');
        await expect(page.getByRole('heading', { name: 'Friday night locals' })).toBeVisible();
        await noOverflow(page);
        await page.getByRole('radio', { name: '16' }).click();
        await page.getByRole('button', { name: 'Start the event' }).click();
        await page.getByRole('button', { name: 'Pair round 1' }).click();
        const sim = page.getByRole('button', { name: 'Simulate this match' });
        if (await sim.isVisible().catch(() => false)) {
          await sim.click();
          await page.getByRole('dialog').getByRole('button', { name: 'Simulate' }).click();
        }
        await expect(page.getByRole('heading', { name: /After round 1 of 5/ })).toBeVisible();
        await noOverflow(page);
        await page.getByRole('button', { name: 'Simulate the rest of the event' }).click();
        await page.getByRole('dialog').getByRole('button', { name: 'Simulate' }).click();
        await expect(page.getByRole('heading', { name: /You finished/ })).toBeVisible();
        await noOverflow(page);
      });

      test('library card page and progress dashboard render', async ({ page }) => {
        await page.goto('/#/library?id=primite-lordly-lode');
        await expect(page.getByRole('heading', { level: 1, name: 'Primite Lordly Lode' })).toBeVisible();
        await noOverflow(page);
        await page.goto('/#/progress');
        await expect(page.getByRole('heading', { name: 'Training dashboard' })).toBeVisible();
        await noOverflow(page);
      });

      test('interactive lethal puzzle: Lode-boosted Arc Pendulum attacks for exactly lethal', async ({ page }) => {
        await page.goto('/#/lethal?id=seed-lethal');
        await clickMove(page, /^Go to Battle Phase$/);
        await clickMove(page, /^Odd-Eyes Arc Pendulum Dragon attacks directly$/);
        await expect(page.getByText(/^✦\s*OPTIMAL$/)).toBeVisible();
        await expect(page.getByText(/Duel over: You win/)).toBeVisible();
      });

      test('settings switch the theme', async ({ page }) => {
        await page.goto('/#/settings');
        await page.getByRole('radio', { name: 'Light' }).click();
        await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
        await page.getByRole('radio', { name: 'Dark' }).click();
        await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
        await noOverflow(page);
      });
    });
  });
}

test.describe('desktop only', () => {
  test.beforeEach(async ({ page }) => { await seedPilot(page); });

  test('rules dashboard runs all checks green', async ({ page }) => {
    await page.goto('/#/rules');
    await page.getByRole('button', { name: 'Run all checks' }).click();
    await expect(page.getByText(/^\d+\/\d+ passed$/)).toHaveText(/(\d+)\/\1 passed/, { timeout: 60_000 });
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

  test('checkride opens', async ({ page }) => {
    await page.goto('/#/checkride');
    await expect(page.getByRole('heading', { name: /final exam|Locals-ready/ })).toBeVisible();
  });
});

test.describe('phone only', () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test.beforeEach(async ({ page }) => { await seedPilot(page); });

  test('bottom tabs and the More sheet', async ({ page }) => {
    await page.goto('/');
    const tabs = page.getByRole('navigation', { name: 'Tabs' });
    await expect(tabs).toBeVisible();
    await tabs.getByRole('button', { name: 'More' }).click();
    const more = page.getByRole('dialog', { name: 'More' });
    await expect(more).toBeVisible();
    await more.getByRole('link', { name: /Card Library/ }).click();
    await expect(page.getByRole('heading', { name: 'Every card, explained' })).toBeVisible();
    await expectNoHorizontalOverflow(page);
  });
});

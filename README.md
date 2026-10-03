# Temple Lab — your deck, from zero to simulated duels

The active player deck is the physically assembled **Primite–Apophis Control** list from October 2, 2026: **40 Main / 15 Extra / 15 Side**. This replaces the former target-deck and Blue-Eyes interfaces. Incoming singles are displayed separately and cannot be played.

## Start

Open https://yugi-trainer.vercel.app and choose **Start from zero**. Locally, use `Launch Temple Lab.command`, or:

```sh
yarn install --ignore-engines
yarn dev
yarn test
yarn test:e2e
yarn build
```

Node 20+, Yarn 1. Production output is `dist/`; the existing Vercel project deploys the `main` branch of `0x-noot/yugi-trainer`.

## Learning path

1. Eight short lessons: card jobs, timing, Primite sequencing, Apophis recovery, matching answers, Extra Deck basics, resource recovery, and purposeful match practice.
2. Three guided exercises on the actual rules table: Lode into Gil Garth, Temple into two Apophis bodies, and Divine Serpent recovery. Hide the steps and repeat once comfortable.
3. Opening hands sampled from the current 40, playable on a solo engine table.
4. Simulated duels against the implemented Light and Darkness Ritual, Kewl Tune and Elfnote practice opponents, with optional coach hints, response confirmation, undo, deterministic replay and post-game review.
5. Best-of-three games with the actual 15-card Side Deck and equal-swap validation; record one uncertain decision in the journal.

Train / Practice / My deck / Journal are the only main navigation choices. Lessons are not locked behind completion. Phone and desktop use the same deck and rules.

## Data and persistence

- `src/current/snapshot.json` is the build-time snapshot of the canonical `decks/primite-apophis-control/deck.json`, with incoming quantities from `inventory/ordered.json` kept separate. Refresh only after physical delivery and a deck decision are confirmed.
- `src/current/deck.ts` maps that snapshot to engine IDs. `DEFAULT_DECK` points to this list; hydration overrides historical saved player decks.
- Lesson progress uses `temple-lab-owned-flight-v1`; duels use a fresh owned-deck storage namespace so old target-deck games cannot resume. Existing field notes remain on the device.
- Old lesson/deck code and tests remain as historical regression fixtures, but their pages and alternate player decks are not exposed. Old `#/blue-eyes`, `#/locals` and `#/sandbox` links return to the new home.

## What simulation means here

Table exercises and duels use explicit deterministic TypeScript rules and scripted AI opponents. Random opening hands are samples, quiz feedback is authored guidance, and post-game flags are heuristics. None is a locals win-rate estimate. This is a focused trainer, not Master Duel parity.

The **Simulator scope** link (`#/status`) and card dialogs disclose card-specific simplifications. General limitations include optional “When” timing and separate damage-calculation windows. Black Goat declarations are limited to the implemented card pool; Paleozoic face-down resets are simplified. Historical engine details remain in `RULES_SCOPE.md`. Opponent labels do not assert current metagame share or tournament strength.

## Main code

- `src/current/`: active app, curriculum, deck snapshot and regression tests.
- `src/engine/effects/generic/current.ts`: added effects for the assembled list.
- `src/duel/`: turn driver, AI adapters, match, review and siding.
- `src/ui/components/`: shared interactive table and card dialogs.
- `e2e/current.spec.ts`: current phone/desktop journeys, old-route migration, journal and best-of-three siding.
- `docs/QA_LOG.md`: validation evidence; `PRODUCT_CONTRACT.md`: quality requirements.

Progress is local to the browser. The PWA caches its shell and visited card images. Refresh an already-open installed app to receive a new version.

Unofficial fan-made training tool for personal study. Yu-Gi-Oh! card names, text and artwork are © Konami / Studio Dice.

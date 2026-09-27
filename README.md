# Duel Flight School

A local-first, deterministic Yu-Gi-Oh! training simulator that teaches modern play from zero to
locals-ready, using **Primite Odion** (Greenville WCQ 2026 winner, legalized for the 2026-09-21 list) as the teaching vehicle.

Not a Master Duel clone: a flight-school program. Assistance is very high at first, every action can
explain **why**, and the hints fade until you can operate the deck without prompts.

## Quick start

```bash
yarn install --ignore-engines
yarn dev          # http://localhost:5173
yarn test         # Vitest: engine regression checks + puzzle solution replays
yarn test:e2e     # Playwright smoke test (needs the dev server or starts it)
yarn build        # production PWA build in dist/
```

Node 20+, Yarn 1.

## What is inside

| Pillar | Where | Status |
|---|---|---|
| **Academy** Stages 0–4 (tabletop orientation, reading cards / PSCT, meet the deck, summoning lab, first real combo) | `#/academy` | shipped |
| **Combo Lab** — the official Konami 29-step Gold Leo one-card line as deterministic states, four assistance levels, *Explain Why* on every step, Gold Leo Checkride | `#/combo` | shipped |
| **Opening Hand Lab** — seeded random legal hands, classification quiz, free play, best-line library | `#/hands` | shipped |
| **Puzzle Gym** — 38 curated 30–90 s drills (choice + on-the-board), Elo-style skill ratings, spaced repetition, Daily Training (Quick 3 / 5 / 10 min), mistake library, badges | `#/gym`, `#/daily` | shipped |
| **Interruption Lab** — scripted Ash / Imperm / Veiler / Droll / Nibiru opponents | `#/interruption` | basic |
| **Lethal Lab** — lethal in 1/2/3, recursion lethal, false lethal | `#/lethal` | basic |
| **Sandbox** — your deck vs. a scripted beatdown mirror, undo, save/load scenario JSON, replay log | `#/sandbox` | shipped |
| **Card Library / Deck Editor** — official text, ROLE / WANTS / ENABLES / MISTAKE / IF INTERRUPTED / COMBINES WITH, engine support status, F&L validation | `#/library`, `#/deck` | shipped |
| **Progress dashboard** | `#/progress` | shipped |
| **Rules Test Dashboard** — the Vitest regression scenarios executed in the browser | `#/rules` | shipped |
| Full duels vs. archetype AI, Bo3 + Side Deck, Locals Simulator, IRL Co-Pilot | — | V2 (see `ROADMAP.md`) |

## Architecture

```
src/
  engine/       pure deterministic rules engine (no React): state, commands, chains, summons, effects/, checks/
  cards/        official card data (generated from the Konami DB), default deck, tutorial content, image provider
  tutorials/    Academy lessons + the annotated Gold Leo combo
  puzzles/      puzzle types, curated puzzles, grading, session composer, spaced repetition
  opponents/    deterministic scripted opponent policies (hand traps, beatdown)
  progression/  skills, persistence (IndexedDB)
  ui/           React app (hash routing, Zustand store, playmat, game table, screens)
```

Key engine ideas (see `RULES_SCOPE.md`):
- `apply(state, command)` is a pure transition. Effects are ordinary TypeScript that call `ctx.choose(...)`; when a
  decision is missing the engine returns a `pending` prompt and the UI re-issues the same command with the answer
  appended (deterministic re-execution). This makes nested decisions, undo and replay trivial.
- Chains build with response windows and resolve backwards; triggers are queued SEGOC-style for the turn player;
  hard vs. soft once-per-turn, costs vs. effects, negation of activations vs. negation of monsters are all modeled.
- Card text is never parsed. Every supported effect is explicit code; unsupported cards are data-only and flagged.
- No LLM anywhere at runtime.

## Documentation

`PRODUCT_SPEC.md`, `CURRICULUM.md`, `RULES_SCOPE.md`, `CARD_IMPLEMENTATION_PLAN.md`, `PUZZLE_SYSTEM.md`,
`ROADMAP.md`, `docs/SOURCES.md` (every official source used), `docs/DECKLIST.md`.

## Deploying (Vercel) and playing with someone else

The app is a static site with no backend. `vercel.json` is included: import the folder in Vercel (or run `vercel --prod`),
build command `yarn build`, output `dist`. Card images are served from the deployment with long cache headers.

All progress lives in the browser (IndexedDB) of whoever is playing. Two people on two devices never overlap. Two
people sharing one device pick their **pilot** on the welcome screen (Settings → Pilots to add, switch, rename, or
export/import a pilot's progress as JSON to move it to another device).

## Onboarding

First launch creates a pilot and runs **Ground School**: what a TCG is, Yu-Gi-Oh! in one page, the Odion plan, an
interactive playmat tour, a first real action on the rules engine, a first puzzle, and a tour of the app. The path
adapts to prior experience (nothing / some card games / returning player). Every lesson underlines glossary terms you
can tap for a definition; the full list is at `#/glossary`. Replay it any time from Settings or the Academy.

## Sounds

Cues are synthesized with the Web Audio API (no audio files): summon, search, GY, banish, negate, chain link, attack,
damage, win/lose, puzzle grades, session complete. Toggle and volume in Settings.

## Phone

A dedicated phone layout: five-column mat with pile buttons, tap a card to open its actions in a bottom sheet, sticky
action bar, bottom tab bar. Tested at 375px.

## Card images

`public/cards/` (full card scans) and `public/art/` (cropped artwork) hold the 75 cards the app knows about, downloaded
once from the YGOPRODeck image CDN and served locally (no hotlinking). The image provider (`src/cards/images.ts`) is an
abstraction: Settings → *Card image URL template* lets you point at your own scans, or type `none` for text-only cards.
Rules never depend on images.

## Design

Dark moonlit palette (navy / violet / gold), Cinzel display + Inter body at a 17px base, layered-shadow glass panels,
real card art on the playmat and as mode backgrounds, staggered enter animations, press feedback on every control, and a
daily loop on the home screen (streak, daily goal ring, rank, card of the day).

## Legal

Unofficial fan-made training tool for personal study. Yu-Gi-Oh! card names, text and artwork are © Konami / Studio Dice.

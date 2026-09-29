# Duel Flight School (V4: Primite Traps)

A local-first, deterministic Yu-Gi-Oh! trainer for one returning player (last played around 2006) that goes from zero
to **playing a locals** with **Primite Traps**. It is a casual trap deck the player built entirely from cards they
already own, legal on the Forbidden & Limited list of **2026-09-21**. You learn it against the real current meta, in
best-of-3 with side decking.

**Be clear about what this deck is.** Primite Traps is a homebrew made for learning and for playing at locals. It is
not built to win. Against the current top decks it loses most games: the autopilot wins 2–8% of games against the
three Full decks (M1–M3), and in the Locals Simulator it wins about 5% of its best-of-3s (numbers below). The app says
this plainly and teaches the deck as a stepping stone. Traps, hand traps, one lock, a couple of Special Summons a turn,
and rulings that actually come up at the table.

It is a flight school, not a Master Duel clone. Assistance starts high: every action is highlighted and every step is
explained. Then it fades, through objectives, checkpoints, no hints and opponent interruptions, up to a full locals.
A deterministic engine decides every rule, and there is no LLM anywhere at runtime.

The previous version (V3, a different deck) is preserved in git as the tag `odion-v3`.

## Quick start

```bash
yarn install --ignore-engines
yarn dev          # http://localhost:5173
yarn test         # Vitest: 231 engine rule checks, every drill/line/answer key replayed on the engine, AI and locals tests
yarn test:e2e     # Playwright: the whole path at phone and desktop widths (starts the dev server if needed)
yarn typecheck
yarn build        # production PWA in dist/ (static; Vercel-ready)
```

Node 20+ and Yarn 1. The Rules Test Dashboard (`#/rules`) runs the same 231 rule checks in the browser. `yarn lint` is
declared but ESLint is not installed or configured; `tsc` runs with `noUnusedLocals` / `noUnusedParameters`.

## The path: zero → locals-ready

Home shows the flight plan, and "Continue" always opens the first step you haven't finished.

| # | Step | Route | What it is |
|---|---|---|---|
| 0 | Orientation | `#/welcome` | Pilot profile, the table, a first real action (Primite Lordly Lode → add Drillbeam → declare Gil Garth), a first puzzle, the app tour |
| 1 | Returner Ground School | `#/academy` → `#/lesson` | 16 modules on what changed since ~2006 (Extra Deck Summons, Master Rule zones, hand traps, once per turn, PSCT, Chains and Spell Speed, costs, "When" vs "If", negation types, targeting, the Damage Step, Bo3), 38 checks, 5 tables on the real engine |
| 2 | Deck Academy | `#/academy` → `#/lesson` | 12 stages, 35 checks, 6 tables, 52 card entries. The cards and their roles; Normal Monsters; the Primite engine; the Pendulum rule; Lode's restriction; trap timing; Eldlich; the Bagooska lock; the Extra Deck toolbox; hand traps; your two core turns; the Side Deck |
| 3 | Core Lines Lab + Opening Hand Lab | `#/combo`, `#/hands` | Three core turns at four assistance levels (going first: the Bagooska lock; going second: Drillbeam and a Rank 7; Eldlich), plus random opening hands to sort into Play / Set / Hold and then play |
| 4 | Gotcha Gym | `#/gym`, `#/daily` | 35 gotcha positions (32 played on the table and graded by the engine outcome, 3 siding decisions) plus 16 warm-up, lethal and "what do you Set?" puzzles; Elo, spaced repetition, Daily Training |
| 5 | Judge Trainer | `#/judge` | 110 questions: 88 rulings and 22 "can I respond?" drills (every drill's answer key proven on the engine), with sources. The 7 unsettled rulings are marked "judge call" and show both readings |
| 6 | Matchup Lab | `#/matchups` | The eight decks at your locals: their lines, choke points, what to Set, what to hold, which removal to save, side plans. Practice their turn (Full decks), or "Duel this deck" |
| 7 | Duel & Locals | `#/duel`, `#/locals` | Full duels vs any meta deck (coach, practice undo, review), best-of-3 with side decking, and a 5-round Swiss locals with a top cut |
| 8 | Checkride | `#/checkride` | Rules quiz + 3 gotcha drills + a Bo3 vs M1 → the **Locals-ready** badge |

The app also has these screens:
- Their Turn Lab (`#/interruption`), Lethal Lab (`#/lethal`), Sandbox (`#/sandbox`)
- Card Library (`#/library`): per-card engine status and "owned: N" from your collection
- Deck Editor (`#/deck`): F&L validation and over-owned warnings
- Progress dashboard (`#/progress`), Glossary
- Settings: theme, animations, sound, and pilots with export/import

## What is real and what is approximated (honest status)

| Area | Status |
|---|---|
| **Your deck (Primite Traps)** | **Full.** Every Main, Extra and Side card is engine code. Three are flagged *partial* in the Library: Odd-Eyes Rebellion Dragon (Pendulum Summoning is out of scope), Number 60: Dugares (the skipped phase is not enforced) and Skull Invitation (damage is grouped per action). Odd-Eyes Arc Pendulum Dragon follows the Pendulum rule: from the field it goes face-up to the Extra Deck. Pendulum Summoning is not simulated. Details: `docs/DECKLIST.md` |
| **Your collection** | Every owned card has card data ("owned: N" in the Library and the Deck Editor). Owned cards outside the deck are data-only unless another module implements them, and the Library says which |
| **M1 Light and Darkness Ritual (30%)** | **Full**. Real effects for every card its lines use. A line-script AI that also knows your threats (`src/opponents/primite.ts`). It resolves its Ritual before extending into 2+ live Set cards, removes a Mask of Restrict or a Defense Position Bagooska first, attacks into Set cards with its least valuable monster, and sides against you from game 2 |
| **M2 Kewl Tune (20%)** | **Full**. Real effects; the AI follows the map's lines and searches the best Synchro sequence off-script (bounded and deterministic) |
| **M3 Elfnote (20%)** | **Full**. Real effects; a line AI with branching and a greedy fallback |
| **M4 Sky Striker, M5 Mitsurugi, M6 Blitzclique, M7 Despia Branded, M8 Invoked** | **Lite**. Real card data and art, with simplified effects on the real cards and correct tags, so Ash, Imperm, Droll, Bottomless and the rest answer them by the rules. A scripted AI builds the typical end board and uses the going-second breakers. Secondary clauses and player-level Summon locks are not simulated, and each card says what it leaves out in the Library ("lite: …") |
| **Rules engine** | Chains, SEGOC triggers, both-turn priority windows, Summon negation, Counter Traps, Trap Monsters, Tribute / Synchro / Xyz / Link / Ritual / Fusion, the Pendulum-to-Extra-Deck rule, "when Summoned" and "when an attack is declared" trap timing, maintenance costs (Bagooska's Standby Phase detach), Level modifiers, replays, Damage Step windows, "cannot be negated" / "no responses" activations, tokens. Approximated or missing (never faked): missing the timing of "When … you can", a separate "during damage calculation" window, Evenly Matched's timing, Pendulum Summoning. See `RULES_SCOPE.md` §4–5 |
| **Judge calls** | The engine picks one reading and the curriculum teaches both. Examples: Primite Roar's protection scope, Torrential / Bottomless after a Summon made mid-Chain, Mask of Restrict vs Light and Darkness Ritual's GY banish and vs Tributes from the Deck (`RULES_SCOPE.md` §4) |
| **Autopilot win rates** | The Primite Traps autopilot (`src/duel/pilot.ts`) is a plain player, a floor rather than a model of you. Game-win rates over 50 engine games per matchup (`src/locals/sim.ts`, re-measured 2026-09-28): M1 2%, M2 6%, M3 8%, M4 36%, M5 18%, M6 28%, M7 20%, M8 6%. The Lite decks (M4–M8) flatter these numbers |
| **Locals Simulator** | Your matches are real engine Bo3s. If you choose "simulate", they use the measured rates above. Every other table uses a rating model weighted by the meta shares. Expected result for the autopilot: about 5% of best-of-3s won, about 0.24 match wins in 5 rounds |

## Architecture

```
src/
  engine/        pure rules engine: apply(state, command) → state; decisions via ctx.choose + re-execution
    effects/     card modules that register themselves: generic/, primite/, opp/<deck>/ (Full decks M1–M3)
    checks/      231 regression checks (Vitest + the in-app Rules dashboard)
    ai.ts        AI interface (decide(state, player) → Command), baseline AI, validAnswer, guardAI
    opponents.ts opponent registry (discovers src/opponents/*/index.ts)
  cards/         generated card data (official texts, F&L 2026-09-21), decks (Primite Traps, your collection, the 8 meta lists), images
  opponents/     AIs: m1_ladr/, m2_kewltune/, m3_elfnote/ (Full), lite/ (M4–M8), primite.ts (what every AI knows about your deck)
  content/       curriculum words as data: Ground School, Deck Academy, gotcha specs, judge bank, matchups
  tutorials/     lessons, table drills, core lines, hand classifier, matchup practice
  puzzles/       Gotcha Gym (engine drills + decisions), grading, spaced repetition, scripted opponent actions
  judge/         "can I respond?" drills on the engine
  duel/          Duel Mode: session driver, coach, review, autopilot, best-of-3 + side decking, Checkride hook, screens
  locals/        Locals Simulator: Swiss pairing, standings, top cut, rating model, screens
  progression/   flight plan, curriculum progress, Checkride, skills
  ui/            React app: routing, store (per pilot, IndexedDB), design system, duel table, screens
```

- **Deterministic by construction.** The engine is pure and seeded. Every AI is deterministic too: the M2 planner uses a
  node budget per decision, never the clock. So a game is fully described by its config plus your command log, which
  gives you resume after reload, replays and undo.
- **Card text is never parsed.** Every supported effect is explicit TypeScript. Unsupported cards are data-only and say
  so. Tags (`search`, `specialSummon`, `ssFromDeck`, …) are how hand traps and the AIs recognize what a card does.
- **No shared switch.** Card modules and opponent modules register themselves. The UI discovers routes the same way.

## Documentation

| Doc | What |
|---|---|
| `docs/PRIMITE_PLAN.md` | The V4 contract (goal, deck, opponents, curriculum, acceptance) |
| `CURRICULUM.md` | How each step teaches, with counts |
| `RULES_SCOPE.md` | Engine scope, judge calls, what is simplified |
| `docs/DECKLIST.md`, `docs/SOURCES.md` | The list with per-card engine status; every official source |
| `docs/DESIGN.md` | Design system (tokens, components, duel patterns, accessibility) |
| `docs/STAGE1_HANDOFF.md`, `docs/ENGINE_REQUESTS.md` | Engine APIs for card and AI authors; engine requests and their status |
| `docs/content/CONTENT_NOTES.md` | Curriculum content: schemas, counts, judge calls, guide corrections |
| `src/duel/README.md`, `src/locals/README.md`, `src/opponents/*/README.md` | Duel Mode, Locals, each opponent |
| `docs/QA_LOG.md` | Integration and QA passes (V3 Stage 4, V4 Stages 1–4) |
| `ROADMAP.md`, `PRODUCT_SPEC.md` | What shipped, what is next; the product spec |

## Deploying and sharing a device

The app is a static PWA with no backend. `vercel.json` is included: build with `yarn build`, output goes to `dist`. All
progress lives in the browser's IndexedDB.

Several people can share one device as separate **pilots**. In Settings → Pilots you can add, switch, rename, and
export or import a pilot as JSON. The Ground School is deck-agnostic, so it works for a second pilot too.

Card images (`public/cards`, `public/art`) were downloaded once from the YGOPRODeck image CDN. They are served locally
and cached offline by the service worker.

## Legal

This is an unofficial fan-made training tool for personal study. Yu-Gi-Oh! card names, text and artwork are © Konami /
Studio Dice.

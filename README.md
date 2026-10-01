# Temple Lab — Primite Odion physical-deck trainer

A polished, installable, local-first Yu-Gi-Oh! trainer for one returning player's physical **Primite Odion** project.
The presentation and assistance target Master Duel's clarity within a deliberately bounded card pool: the complete
target list, three full priority matchups, five visibly simplified opponents, and locals-style best-of-3 practice.

The first exercise takes about two minutes and needs no setup. Assistance then fades from highlighted legal actions
to objectives, checkpoints, no hints, opponent interruptions and full matches. Every supported rule is decided by a
deterministic engine; there is no LLM anywhere at runtime. Owned, ordered and missing cards are never conflated.

## Blue-Eyes Tonight

`#/blue-eyes` is a phone-first physical practice room for the completed **Blue-Eyes Attrition** 40/15/15 list. Put the
phone beside the mat and follow one card-sized instruction at a time. It includes a narrated nine-action Sage → Spirit
Dragon line, five hold/fire timing decisions, a physical five-card hand coach, a visual role guide and the exact
going-second side swap. Progress stays on the device. This room is explicitly labeled as a physical companion: it does
not route Blue-Eyes cards through the Primite Odion engine or imply rules-engine coverage that does not exist.

## Quick start

On this Mac, double-click **`Launch Temple Lab.command`** for a one-step launch. The app opens locally in the browser;
closing its Terminal window stops the local server. It can also be installed from a supporting browser as a standalone
PWA, with progress stored only on this device.

```bash
yarn install --ignore-engines
yarn dev          # http://localhost:5173
yarn test         # Vitest: 219 engine rule checks, every drill/line/answer key replayed on the engine, AI and locals tests
yarn test:e2e     # Playwright smoke tests, including the Blue-Eyes phone flow
yarn typecheck
yarn build        # production PWA in dist/ (static; Vercel-ready)
```

Node 20+, Yarn 1. The Rules Test Dashboard (`#/rules`) runs the same 219 rule checks in the browser.

## The path: zero → locals-ready

Home presents three obvious choices—start the guided path, practice an opening hand, or stop an opponent's turn—plus
the physical collection's real target-list coverage. Every advanced mode remains directly accessible.

| # | Step | Route | What it is |
|---|---|---|---|
| 0 | Orientation | `#/welcome` | Pilot profile, the table, a first real action, a first puzzle, the app tour |
| 1 | Returner Ground School | `#/academy` → `#/lesson` | 16 modules on what changed since ~2006 (Extra Deck summons, Master Rule zones, hand traps, once per turn, PSCT, chains and Spell Speed, costs, "When" vs "If", negation types, targeting, the Damage Step, Bo3), 38 checks, 6 tables on the real engine |
| 2 | Odion Academy | `#/academy` → `#/lesson` | 13 stages: the cards and their roles, the Temple board, Apophis, Primite, turn 1 / going second, the Dominus rules, Solemn Warning, Verdict of Anubis, Divine Serpent Apophis, Inspector Boarder, the Extra Deck, siding |
| 3 | Core Lines Lab + Opening Hand Lab | `#/combo`, `#/hands` | The three core turns at four assistance levels (1: every action and prompt answer highlighted → 4: no hints); random opening hands: Play / Set / Hold, then play them |
| 4 | Gotcha Gym | `#/gym`, `#/daily` | 45 "respond correctly" positions (40 played on the table, graded by the engine outcome), Elo ratings, spaced repetition, Daily Training |
| 5 | Judge Trainer | `#/judge` | 142 rulings questions and "can I respond?" drills with sources; unsettled rulings are marked "judge call" with both readings |
| 6 | Matchup Lab | `#/matchups` | The eight decks at your locals: lines, choke points, what to Set / hold, side plans; practice their turn (Full decks); "Duel this deck" |
| 7 | Duel & Locals | `#/duel`, `#/locals` | Full duels vs any meta deck (coach, practice undo, review), best-of-3 with side decking, a 5-round Swiss locals with top cut |
| 8 | Checkride | `#/checkride` | Rules quiz + 3 gotcha drills + Bo3 vs M1 → the **Locals-ready** badge |

Also: Their Turn Lab (`#/interruption`), Lethal Lab (`#/lethal`), Sandbox (`#/sandbox`), Card Library with per-card
engine status (`#/library`), Deck Editor with F&L validation (`#/deck`), Progress dashboard (`#/progress`), Glossary,
Settings (theme, animations, sound, pilots with export/import).

## What is real and what is approximated (honest status)

| Area | Status |
|---|---|
| **Your deck (Primite Odion)** | **Full.** Every Main and Extra Deck card is engine code; two are flagged *partial* in the Library: Ancient Fairy Life Dragon (no "Ancient Fairy Dragon" clause), PSY-Framelord Lambda (its End Phase pick is automatic). Side: Retaliating "C" (no banish-instead), Artifact Lancea (no Set-as-Spell). Optional upgrades are data + effects, with small gaps listed in `docs/DECKLIST.md` |
| **M1 Light and Darkness Ritual (30%)** | **Full**: real effects for every card its lines use; line-script AI (lines A/B/C going first, board breaking going second) with hand-trap heuristics |
| **M2 Kewl Tune (20%)** | **Full**: real effects; the AI follows the map's lines and searches the best Synchro sequence off-script (bounded, deterministic) |
| **M3 Elfnote (20%)** | **Full**: real effects; line AI with branching (e.g. after Dominus Impulse on Regina) and a greedy fallback |
| **M4 Sky Striker, M5 Mitsurugi, M6 Blitzclique, M7 Despia Branded, M8 Invoked** | **Lite**: real card data and art; simplified effects on the real cards with correct tags (so Dominus, Solemn, Verdict, Ash, Songs and Inspector Boarder answer them by the rules); a scripted AI that builds the typical end board and uses the going-second breakers. Secondary clauses and player-level Summon locks are not simulated; each card says what it leaves out in the Library ("lite: …") |
| **Rules engine** | Chains, SEGOC triggers, both-turn priority windows, Summon negation, Counter Traps, Trap Monsters, Tribute / Synchro / Xyz / Link / Ritual / Fusion, Level modifiers, replays, Damage Step windows, "cannot be negated" activations, "no responses" activations, tokens. Approximated or missing (never faked): missing the timing of "When … you can", a separate "during damage calculation" window, Evenly Matched's timing — see `RULES_SCOPE.md` §4–5 |
| **Locals Simulator** | Your matches are real engine Bo3s (or simulated on request); every other table and the NPC field use a rating model weighted by the meta shares |
| **Content** | 3 of the 48 Gotcha specs are dropped (a Lite card's timing-limited immunity, Chaos Angel's material-dependent protection, a question that is not a position) and 1 of the 25 "can I respond?" drills is text-only (a three-link Mitsurugi chain); the reasons are in the code (`DROPPED_SPECS`, `RESPOND_TEXT_ONLY`). Every other answer key is proven on the engine by the tests |

## Architecture

```
src/
  engine/        pure rules engine: apply(state, command) → state; decisions via ctx.choose + re-execution
    effects/     card modules that register themselves: generic/, odion/, opp/<deck>/ (Full decks M1–M3)
    checks/      219 regression checks (Vitest + the in-app Rules dashboard)
    ai.ts        AI interface (decide(state, player) → Command), baseline AI, validAnswer, guardAI
    opponents.ts opponent registry (discovers src/opponents/*/index.ts)
  cards/         generated card data (official texts, F&L 2026-09-21), decks (Odion + the 8 meta lists), images
  opponents/     AIs: m1_ladr/, m2_kewltune/, m3_elfnote/ (Full), lite/ (M4–M8 effects + scripted AIs)
  content/       curriculum words as data: Ground School, Academy, gotcha specs, judge bank, matchups
  tutorials/     lessons, table drills, core lines, hand classifier, matchup practice
  puzzles/       Gotcha Gym (engine drills + decisions), grading, spaced repetition, scripted opponent actions
  judge/         "can I respond?" drills on the engine
  duel/          Duel Mode: session driver, coach, review, best-of-3 + side decking, Checkride hook, screens
  locals/        Locals Simulator: Swiss pairing, standings, top cut, rating model, screens
  progression/   flight plan, curriculum progress, Checkride, skills
  ui/            React app: routing, store (per pilot, IndexedDB), design system, duel table, screens
```

- **Deterministic by construction.** The engine is pure and seeded; every AI is deterministic (the M2 planner uses a
  node budget per decision, never the clock), so a game is fully described by its config + your command log (resume
  after reload, replays, undo).
- **Card text is never parsed.** Every supported effect is explicit TypeScript; unsupported cards are data-only and say
  so. Tags (`search`, `specialSummon`, `ssFromDeck`, …) are how Odion's answers recognize what the opponent does.
- **No shared switch.** Card modules and opponent modules register themselves; the UI discovers routes the same way.

## Documentation

| Doc | What |
|---|---|
| `docs/ODION_PLAN.md` | The V3 contract (goal, deck, opponents, curriculum, acceptance) |
| `CURRICULUM.md` | How each step teaches, with counts |
| `RULES_SCOPE.md` | Engine scope, judge calls, what is simplified |
| `docs/DECKLIST.md`, `docs/SOURCES.md` | The list and every official source |
| `docs/DESIGN.md` | Design system (tokens, components, duel patterns, accessibility) |
| `docs/STAGE1_HANDOFF.md`, `docs/ENGINE_REQUESTS.md` | Engine APIs for card/AI authors; engine requests and their status |
| `src/duel/README.md`, `src/locals/README.md`, `src/opponents/*/README.md` | Duel Mode, Locals, each opponent |
| `docs/QA_LOG.md` | The Stage 4 integration and QA pass |
| `ROADMAP.md`, `PRODUCT_SPEC.md` | What shipped, what is next; the product spec |

## Deploying and sharing a device

The app is a static PWA with no backend (`vercel.json` included: build `yarn build`, output `dist`). All progress lives
in the browser's IndexedDB. Several people can share one device as separate **pilots** (Settings → Pilots: add,
switch, rename, export/import a pilot as JSON). Card images (`public/cards`, `public/art`, ~95 MB) were downloaded once
from the YGOPRODeck image CDN and are served locally and cached offline by the service worker.

## Legal

Unofficial fan-made training tool for personal study. Yu-Gi-Oh! card names, text and artwork are © Konami / Studio Dice.

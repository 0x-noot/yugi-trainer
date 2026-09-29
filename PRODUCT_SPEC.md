# Duel Flight School: Product Specification (V4: Primite Traps)

> A local-first Yu-Gi-Oh! trainer that takes one returning player (last played ~2006, pre-Synchro) from zero to
> playing a locals with **Primite Traps**, a casual trap deck built from cards they own, under the Forbidden &
> Limited list of 2026-09-21. It plays against the real current meta, in best-of-3 with side decking. Not a Master
> Duel clone: a *flight-school* program whose assistance fades.

Status: **V4 implemented** (see `ROADMAP.md`). Contract: `docs/PRIMITE_PLAN.md`. Sources: `docs/SOURCES.md`.

**Honesty rule.** The deck is for learning and for playing at locals, not for win rate. The app says so wherever
results are discussed: the Academy's first stage, the Matchup Lab, the Locals lobby (the expected record is shown up
front) and the review. Measured with the autopilot, it wins 2–8% of games against the Full decks M1–M3 and 6–36%
against the Lite decks M4–M8.

## 1. The player (binding)
Loves trap-heavy decks that punish and lock opponents; enjoys attacking and closing; dislikes long Special Summon
combos (1–2 per turn); likes tricky rulings only when they create "gotcha" moments; does not want to memorize long
lines. Phone layout and a zero-knowledge onboarding are first-class (a second pilot with no TCG background also uses
the app). Everything is local (no account, no backend).

## 2. Pillars

| Pillar | Purpose | V4 status |
|---|---|---|
| **Ground School** | What changed since ~2006, taught on the real table (deck-agnostic) | 16 modules, 38 checks, 5 tables on the engine |
| **Deck Academy** | Primite Traps card by card and its two core turns | 12 stages, 35 checks, 6 tables, 52 card entries |
| **Core Lines Lab** | The 3 core lines with fading assistance | Going first (Bagooska lock), going second (Drillbeam + a Rank 7), Eldlich; × 4 levels, Explain Why at every step; + Opening Hand Lab |
| **Gotcha Gym** | Respond correctly on their turn | 35 gotcha positions (32 played on the engine, 3 siding decisions) + 16 warm-up / lethal / "what do you Set?" puzzles; Elo, spaced repetition, Daily Training |
| **Judge Trainer** | Rulings with sources; "can I respond?" | 110 questions (88 rulings, 22 "can I respond?" drills, all proven on the engine); 7 judge calls with both readings |
| **Matchup Lab** | The eight meta decks | M1–M8 study pages; practice their turn vs the Full AIs; "Duel this deck" |
| **Duel Mode** | Full games vs the meta | M1–M3 Full, M4–M8 Lite; coach, auto-pass, practice undo, review; Bo3 with side decking |
| **Locals Simulator** | The final rehearsal | 5-round Swiss (16/24/32), Bo3 + siding, top cut, standings, review |
| **Checkride** | The exam | Rules quiz + 3 gotcha drills + Bo3 vs M1 → Locals-ready badge |

## 3. The assistance ladder

`WATCH ME → DO IT WITH ME → OBJECTIVES → CHECKPOINTS → NO HINTS → OPPONENT INTERRUPTION → LOCALS`

| Where | Assistance |
|---|---|
| Core Lines Lab level 1 | the next action highlighted (card, move, prompt answer, "pass" on your own Chain), WHAT / WHY / RULE / IF INTERRUPTED |
| Level 2 / 3 | the objective of each step / only the checkpoints |
| Level 4 | no hints (1 hint allowed), no illegal attempts |
| Gym / Matchup practice | a real opponent action on the table; only legal responses offered; graded by the engine outcome |
| Duel Mode | coach hints (what could answer this, what you missed), smart auto-pass, undo in practice |
| Locals / Checkride | no undo; the Checkride turns the coach off; the review after each game |

## 4. Core principles (binding)
1. **Deterministic rules engine.** Legality is decided only by `src/engine`; no LLM at runtime or in content legality.
   Every AI is deterministic (fixed node budgets, never the clock), so every game replays from its command log.
2. **Explicit effects.** Every supported effect is TypeScript; card text is never parsed. Unsupported cards are stored,
   viewable, and flagged; a Lite card says what it leaves out.
3. **Never invent a ruling.** Uncertain rulings are "judge calls" with both readings; every answer cites a source.
4. **Never just "wrong".** Feedback is graded (Optimal / Reasonable / Suboptimal / Wrong / Illegal) and explained.
5. **Assistance fades; nothing is grind-locked.** Every step can be opened any time; "Continue" suggests the next one.
6. **Local-first.** Progress per pilot in IndexedDB; export/import as JSON; the PWA works offline.

## 5. Feature notes
- **Home**: greeting, rank, streak and daily ring; the flight plan (9 steps with progress); today's loop (daily drills,
  the next step, one lethal); card of the day; training modes.
- **Duel Mode** (`#/duel`): opponent tiles (Full / Lite, field share, your record), turn order, auto-pass, coach,
  practice; free duel, best-of-3 (`?mode=bo3`), Checkride match (`?mode=checkride`); resume after reload; review with
  missed interrupts, questionable negations, good interrupts, LP chart and replay log.
- **Locals** (`#/locals`): register (name, field size), pair rounds, play or simulate your match, simulate the rest,
  standings (points, W-L-D, OMW%), top cut (play or simulate), final placements, record by matchup, "what to work on",
  past events.
- **Library / Deck Editor**: official text, roles, engine status per card, F&L validation (40–60 / ≤15 / ≤15).
- **Rules Test Dashboard** (`#/rules`): the 231 Vitest rule checks, run in the browser.
- **Collection**: the Library and Deck Editor show "owned: N" and warn when a list uses more copies than owned.
- **Settings**: theme (system/light/dark), animations (normal/fast/off, reduced motion respected), sound, auto-pass of
  open windows, pilots.

## 6. Technical summary
React 18 + TypeScript + Vite 6 + Tailwind + Zustand + Vitest + Playwright; PWA via vite-plugin-pwa; IndexedDB via
idb-keyval. Architecture and folders: `README.md`. Engine scope: `RULES_SCOPE.md`. Design system: `docs/DESIGN.md`.

## 7. Known limits
- Lite opponents (M4–M8) simplify secondary clauses and do not enforce their player-level Summon locks in the engine
  (their AIs respect them).
- Engine gaps: missing the timing of "When … you can", no separate "during damage calculation" window, Evenly Matched
  timing approximated (`RULES_SCOPE.md` §5).
- The Locals Simulator decides other tables with a rating model, and shows your opponent's deck before game 1.
- The autopilot (used for "simulate" and for the measured win rates) is a plain player: a floor, not a model of you.
- Pendulum Summoning is not simulated (the deck does not use it); Odd-Eyes Rebellion Dragon, Number 60: Dugares and
  Skull Invitation are partial (`docs/DECKLIST.md`).
- The production bundle is a single ~2 MB script (~550 KB gzipped); card images (~95 MB) are cached as they are seen.

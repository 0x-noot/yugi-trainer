# Owned-deck flight school — 2026-10-03

## Scope verified

- Snapshot matches canonical assembled `decks/primite-apophis-control/deck.json` exactly: 40 Main, 15 Extra, 15 Side. All 70 slots fit owned quantities; the separate 11-card incoming list matches `inventory/ordered.json`.
- Eight new lessons and three engine exercises are the only curriculum exposed. Historical Blue-Eyes and target profiles cannot be selected; stale player-deck hydration is replaced and duel storage is versioned.
- Simulated singles and best-of-three use the same assembled list. Player choosing Side Deck swaps is intentional; no historical target-deck side plan is suggested.

## Local validation

- `yarn test`: **23 files / 658 tests passed**, including all three new guided answer replays and 29 assembled-deck tests. Six current-deck headless games (M1/M2/M3 × first/second; seeds 42/43; 12-turn ceiling) reach an engine result with no AI/engine error. These are completion/invariant checks, not skill or win-rate estimates.
- `yarn test:e2e`: **5 tests passed**. Desktop completes the first lesson and Lode table exercise, then starts/concedes an actual duel and sees review. Phone repeats the lesson/table activation/duel/review flow. Separate tests cover old-route redirects, journal persistence, and best-of-three equal-swap enforcement using Dark Hole / Solemn Judgment before game 2.
- `yarn build`: TypeScript and Vite/PWA build pass. Existing large-bundle warning remains (~1.49 MB JS before compression); no build error.
- Screenshots reviewed at 1440×1000 and 390×844. No horizontal overflow or runtime page errors in the tested journeys. Missing field artwork found during review was added for all twelve new card entries.
- Official Lode supplemental notes checked; the restriction applies after resolution, not retrospectively. Covered by Divine recovery → Lode summon regression. Anguish does not trigger from its own summon; Azurune recognizes Special Summon windows, excluding Flip Summons.

## Limitations shown in the app

Scripted opponent policies; review flags are heuristics; optional “When” timing and damage-calculation windows remain simplified. Black Goat declarations cover the simulated card pool. Paleozoic face-down resets are simplified. Scope and per-card notes are reachable in the player UI. Historical tests below do not make obsolete routes or lists current.

---

# QA log — V3 Stage 4 (integration & QA), 2026-09-27

## Blue-Eyes Tonight addendum — 2026-10-01

- Added the `#/blue-eyes` physical companion for the completed Blue-Eyes Attrition 40/15/15 list: nine guided physical
  actions with optional speech, five timing decisions, a real-hand picker/analyzer, visual card-role coaching and the
  exact four-card going-second swap.
- Visually reviewed the dashboard and guided card step in the in-app browser; the primary action remains reachable in
  the phone layout and card art expands without leaving the exercise.
- Gates: `yarn typecheck` ✓ · `yarn test` 22 files / 629 tests ✓ · `yarn build` ✓ · `yarn test:e2e` 29 tests ✓.
- Scope remains honest: Blue-Eyes is a deterministic physical teaching companion, not an extension of the Primite
  Odion rules engine.

Branch `odion-flight-school`, on top of the Stage 3 commit `9cbe458`. Scope: wire Duel Mode and the Locals Simulator,
close the Stage 3 engine requests, enable the content they blocked, bound the AI's decision time, and walk the whole
zero → locals-ready path in the browser at phone (390 px) and desktop (1440 px) widths, light and dark.

## Method
- **Browser**: the dev server (`.claude/launch.json` → `yarn dev`) and the production build (`yarn preview`), driven with
  Playwright (Chromium). Every run captured console errors/warnings and page errors.
- **Route sweep**: 33 routes × {390, 1440} × {light, dark} (132 screenshots): page title (h1), horizontal overflow of the
  page (and the culprit elements), console output.
- **Flows played through the UI** (scripted clicks, no engine shortcuts): orientation at 390 px; the three Core Lines at
  level 1 by following only the highlights; Matchup practice vs M1, M2, M3 at 390 px to "Their turn is over"; 14 full
  duels vs M1 (going first and second) answering with every available response; a best-of-3 with side decking; a
  Locals event (pair, simulate a match, simulate the rest, final results, archive); the Checkride hook; resume after
  reload; the Rules dashboard (dev and production).
- **Performance**: AI decision times measured in Node (Vitest) and in Chromium (in-page), cold (no per-state cache).

## Results by area

| Area | Tested | Result / fix |
|---|---|---|
| Routes & nav | `#/duel` (free / `mode=bo3` / `mode=checkride` / `opp=` / `seed=`), `#/locals`; Labs "Play" group; Home training modes; flight plan step 7 | **Wired** via `src/duel/routes.tsx`, `src/locals/routes.tsx`; App imports both statically (Checkride hook registered at startup). Flight plan "Duel & Locals": 3 finished duels + 1 Locals event (new progress counters). |
| Rules dashboard | `#/rules` in dev and production | **Bug fixed**: 192/217 in the browser (all M3 cards missing). `Object.keys(import.meta.glob(…, { eager: true }))` is compiled by Vite to the keys only — the M3 effect modules were never imported in the app (M3 duels ran without card effects). Now 219/219 in dev and in the production build. Guarded by `tests/hygiene.test.ts`. |
| Engine prompts | "choose 1" multi-selects; rejected answers | `Prompt.multi` + `isMultiPrompt`; `Pending.rejected` + `validAnswer` + `guardAI` (all opponent AIs, `runAI`, UI driver). Workarounds removed (`pickMany` special case, M1's title list). Checks `req-prompt-multi`, `req-rejected-answer-guard`. |
| Content unlocked | `gg-iw-05`, `gg-verdict-04`, `gg-purge-05`, `jb-resp-05`, `jb-resp-14` | All five play on the engine (Gym 38 → 40 table drills; judge 22 → 24 engine-proven drills). M8 Lite Magical Meltdown protects Fusion activations; Super Polymerization uses the `noResponses` flag; M6 Coulomb Summons the real Mech Beast Token. |
| Duel Mode | 14 UI duels vs M1 (seeds 1–20, both turn orders): Solemn Warning, Verdict of Anubis, Apophis the Serpent, Dominus Purge (Set / from hand + drawback confirm), Dominus Impulse, Ash, Impermanence all used through the response dock; every game finished; review panel; rematch; concede; resume after reload | No console errors. **Fixed**: the selected opponent tile had no visible state (Tailwind class compiled as a shadow *color*) → `ArtTile selected` (ring + check, `aria-pressed`); `?opp=` could not be changed from the tiles; arriving with `?opp=` while a duel was unfinished silently resumed the other duel → "Resume / Abandon" choice; rematch ignored the chosen turn order; duplicate Undo button; phone: 8 tall tiles pushed Start off-screen → 2-column tiles + sticky start bar; Bo3 setup showed irrelevant turn order / practice settings. |
| Best-of-3 | coin flip, loser chooses, side decking editor, games 2–3, match result | Works at 390 and 1440. **Fixed**: match header took ~180 px on phone (compact now); score digits used Marcellus ("0" like "O"). |
| Locals | lobby, pairings, match view, simulate match, simulate the rest, standings, top cut, final, archive, past events | **Added** "Simulate this match" and "Simulate the rest of the event" (the flow "play a round, simulate the rest" had no path), results marked "simulated"; an all-simulated event no longer shows "0/0 games won". |
| Checkride | Bo3 hook from `#/checkride` | Opens `#/duel?mode=checkride` (coach off), reports back to the Checkride. |
| Core Lines Lab | all 3 lines at level 1 driven only by the highlights; level 4 rendered | **Fixed**: at level 1 the prompt answers were not highlighted (only described in a panel behind the dialog) — a wrong pick silently broke the line; after activating your own effect you hold priority (you could chain Ash) and the hint still pointed at the step just taken. Now: recommended answers highlighted in the prompt dialog, "pass" highlighted on your own Chain, an "Off the line" message with Undo/Restart, and Next level / Play again buttons when a line completes. |
| Matchup Lab | study pages M1–M8; practice vs M1, M2, M3 to the end at 390 | **Bug fixed**: switching decks (M1 → M2) kept the previous deck's practice state (unkeyed page) and showed M1's result. **Added** "Duel this deck" / "Best-of-3" on every deck; Lite decks' practice tab now points to Duel Mode; shorter "they resolved" list. |
| Onboarding | first run at 390: pilot, path, mat tour, first action (card sheet → trigger → Treasures highlighted), quizzes | Works; the first-action widget now highlights the answers in its prompts. |
| Ground School / Academy / Hand Lab / Gym / Daily / Judge / Library / Deck / Progress / Settings / Glossary / Their Turn / Lethal / Sandbox | sweep at 390/1440 × light/dark; existing e2e flows | **Fixed**: Deck Editor overflowed at 390 px (588 px wide page); puzzle pages had no `h1`. |
| Design system | response windows, match header, chain numbers | **Fixed**: 5 arbitrary shadows ending in `var(--shadow-N)` were silently dropped by Tailwind (the carnelian/lapis bar of the response window, the phone action bar, the Checkride panel, the new selected tile) → `[box-shadow:…]`; chain link numbers and title digits now use Plex (Marcellus "1" reads "I"); unused pre-V3 color aliases removed. |
| Console | every route and flow above | No errors or warnings from the app (the dev server's HMR websocket messages excluded). |

## Performance
| Measure | Before | After |
|---|---|---|
| M2 slowest decision (Node, 40 seeds × both turn orders, cold) | ~1.9 s (9 decisions > 300 ms) | 244 ms (0 > 300 ms; p99 118 ms) |
| M2 slowest decision (Chromium, in page, 16 seeds × 2) | — | 82 ms (p99 58 ms) |
| Other AIs, slowest decision (Chromium) | — | M1 1 ms · M3 7 ms · M4–M8 ≤ 1 ms |
| AI side of a whole duel (Chromium, average) | — | M2 121 ms · M3 54 ms · M1 30 ms · Lite 11–24 ms |
| UI long tasks during full duels vs M1/M2/M3 (production build, normal animations) | — | at most one 88 ms task (M2 turn 1) |

How: `planDecision` (M2 model) — one node budget (24 000) per decision shared by all its searches, iterative deepening
(depth 1 → 6, all options compared at the same depth), a per-decision memo, interned memo keys, copy-on-write moves, and
leaves that only ask "is there a move?". Deterministic: the budget counts nodes, never time; the per-node optimizations
left every decision identical (hash of 4 184 decisions over 60 games unchanged). A full Bo3 in the Locals Simulator
is paced by the animations; the AI's computation is not noticeable.

## Gates
- `yarn typecheck` ✓ · `yarn test` 20 files / 621 tests ✓ (219 rule checks) · `yarn build` ✓ (one 2 MB chunk warning, see
  below) · `yarn test:e2e` 23 tests ✓ (14 smoke + 9 new: Labs/Home wiring, duel with a Dominus Purge response +
  review, resume after reload, Bo3 with side decking, Locals simulate flow, Checkride hook, "Duel this deck", Judge,
  phone duel) · Rules dashboard 219/219 in the browser (dev and production).

## Known issues (not fixed)
- The scripted UI "player" loses every duel against the Full AIs — expected from a naive player, but worth a human
  playtest of difficulty (M1 turn 1 often ends on Black Luster Soldier + Black Chaos).
- Lite decks do not enforce their player-level Summon locks in the engine; Meltdown's "no activations when a monster is
  Fusion Summoned this way" is not simulated.
- On phone, the duel's action bar inside the orientation's first-action widget renders inside the widget (a transformed
  ancestor), not above the screen edge; usable, slightly unusual.
- The Locals match screen names the opponent's deck before game 1.
- Production bundle: one 2 MB script (552 KB gzipped); no route-level code splitting yet.
- Desktop at 1440 × 900: your hand sits below the fold under the full-size mat (scroll), as designed in Stage 3.

# Duel Mode (`src/duel`)

Full duels — you (player 0, the deck from the store) vs any meta deck M1–M8 (player 1, its AI through
`decide(state, 1)`) — plus the best-of-3 procedure with side decking used by the Locals Simulator and the Checkride.
Plan: `docs/ODION_PLAN.md` §4.7–4.9.

## Wiring
`routes.tsx` registers `#/duel` with the UI route registry (Labs → Play, Home's training modes, the flight plan's "Duel &
Locals" step); `App.tsx` imports `src/duel` statically, which also registers the Checkride Bo3 hook
(`registerDuelHooks`). Routes: `#/duel` (free duel) · `#/duel?mode=bo3` · `#/duel?mode=checkride` · `&opp=M4` preselects
an opponent (the Matchup Lab's "Duel this deck") · `&seed=123` deals a known game (tests, bug reports). The screen is
remounted per mode/opponent. Every finished game counts toward the flight plan (`progress.curriculum.duelGames`).

## Modules
| File | What |
|---|---|
| `session.ts` | The driver. `createDuel(config)`, `stepAI` (one AI command or an automatic pass), `advance`, `userCommand` / `userAnswer`, `undo` (practice), `concede`, `replayDuel(config, log)`. Every user-side command is logged, so `{ config, log }` rebuilds a game exactly (resume after reload). Illegal AI commands fall back safely (`aiErrors` counts them); a repeatedly rejected prompt answer is replaced by the engine's `validAnswer` (every opponent AI is also wrapped with `guardAI`). Optional `turnLimit` (winner on LP). |
| `answers.ts` | Which of your legal activations answer the opponent's current Chain Link / Summon / attack (`answersFor`, `relevance`, `coachHint`, `linkValue`). |
| `review.ts` | `reviewDuel`: missed interrupts (you passed holding an answer and the thing resolved), questionable negations (already negated / countered / low-value target), good interrupts, `lpTimeline`, counters; `replayLog`. |
| `match.ts` | Best-of-3: coin flip (seeded) → the winner chooses; the loser of each game chooses the next; side decking between games (yours prefilled from the play guide, theirs from their module's `sidePlan`); `recordGame`, `playHeadless`, `playMatchHeadless`. |
| `sides.ts` | 1-for-1 side decking: `suggestedSide(base, opp)` (from `src/content/matchups.ts`), `sideErrors` (counts preserved, Main/Extra sizes kept, Extra Deck cards only in the Extra Deck, Side ≤ 15), `applyPlan`. |
| `opponents.ts` | One view of M1–M8 whatever the module shape (Full M1–M3, Lite M4–M8): `createAI()`, normalized `sidePlan`, `prefersFirst`; degrades to the baseline AI if a module is missing. |
| `checkride.ts` | Checkride hook: `startCheckrideBo3(report)`, `runCheckrideBo3(): Promise<{ won, score }>`, `reportCheckride` (writes the progress store directly if the page was reloaded). |
| `store.ts` | Per-profile IndexedDB store: preferences, the free duel in progress, the Duel-Mode Bo3, the Checkride match, duel history. |
| `narrate.ts` | Replay-log text (independent of `src/ui`). |
| `ui/` | `DuelScreen` (setup: opponent tiles with Full/Lite badges and a selected state, turn order choose/coin, auto-pass, coach, practice undo, a sticky start bar; free duel; Bo3 setup; Checkride; "resume or abandon" when you arrive with another `opp` while a duel is unfinished), `DuelView` (GameTable + controls + live coach), `MatchView`, `SideDeckEditor`, `ReviewPanel` (+ `LpChart`), `useDuel` (AI replies stepped with the animation speed). |

## Auto-pass
`smart` (default): skip windows where none of your cards answers what the opponent is doing (it still stops for
Summon negation windows, attacks you can answer, your own triggers, and End Phase plays); `quick`: skip open-state
windows only; `never`: stop whenever anything is activatable (a Set Apophis the Serpent almost always is).

## Performance
Every AI decision is bounded: the slowest opponent (M2's Synchro planner) takes ≤ ~250 ms per decision in Node and
≤ ~80 ms in Chromium (16 seeds × both turn orders); M1/M3 ≤ 15 ms, the Lite AIs ≤ 5 ms; a whole AI side of a duel is
~20–120 ms. With the default animation speed the AI's turn is paced by the animations, not by computation.

## Tests
`duel.test.ts` (23): a duel vs every opponent × going first/second runs to completion deterministically against the
baseline Odion with zero illegal AI commands; replay; undo; LP timeline; coach (hint, missed interrupt, smart auto-pass,
low-value negation). `match.test.ts` (4): side-plan legality for all eight matchups, illegal swaps rejected, the Bo3
state machine, a full headless Bo3 vs M1.

## Gaps
- The review's "wasted negation" is a heuristic (already negated / countered / low-value target), not an evaluation of
  the whole turn.
- The AI's turn is stepped with a delay per visible event; there is no separate animation layer beyond GameTable's.
- Game-state resume replays the command log: an engine/AI change between sessions can make an old log diverge (the
  game then resumes at the last consistent point).

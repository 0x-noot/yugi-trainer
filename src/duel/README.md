# Duel Mode (`src/duel`)

Full duels — you (player 0, the deck from the store) vs any meta deck M1–M8 (player 1, its AI through
`decide(state, 1)`) — plus the best-of-3 procedure with side decking used by the Locals Simulator and the Checkride.
Plan: `docs/ODION_PLAN.md` §4.7–4.9.

## Wiring (orchestrator)
```tsx
import { DuelScreen } from '../duel';          // importing src/duel also registers the Checkride Bo3 hook
import { LocalsScreen } from '../locals';
case 'duel':   return <DuelScreen params={route.params} />;   // #/duel · #/duel?mode=bo3 · #/duel?mode=checkride · &opp=M4
case 'locals': return <LocalsScreen params={route.params} />; // #/locals
```
Import `src/duel` eagerly (not lazily) so `registerCheckrideDuel` runs before the Checkride screen renders
(or call `registerDuelHooks()` at startup). Dev preview before wiring: `yarn dev`, then
`http://localhost:5173/src/duel/dev/preview.html#/duel` (not part of the build).

## Modules
| File | What |
|---|---|
| `session.ts` | The driver. `createDuel(config)`, `stepAI` (one AI command or an automatic pass), `advance`, `userCommand` / `userAnswer`, `undo` (practice), `concede`, `replayDuel(config, log)`. Every user-side command is logged, so `{ config, log }` rebuilds a game exactly (resume after reload). Illegal AI commands fall back safely (`aiErrors` counts them); a repeatedly rejected prompt answer is replaced by `bruteAnswer`. Optional `turnLimit` (winner on LP). |
| `answers.ts` | Which of your legal activations answer the opponent's current Chain Link / Summon / attack (`answersFor`, `relevance`, `coachHint`, `linkValue`). |
| `review.ts` | `reviewDuel`: missed interrupts (you passed holding an answer and the thing resolved), questionable negations (already negated / countered / low-value target), good interrupts, `lpTimeline`, counters; `replayLog`. |
| `match.ts` | Best-of-3: coin flip (seeded) → the winner chooses; the loser of each game chooses the next; side decking between games (yours prefilled from the play guide, theirs from their module's `sidePlan`); `recordGame`, `playHeadless`, `playMatchHeadless`. |
| `sides.ts` | 1-for-1 side decking: `suggestedSide(base, opp)` (from `src/content/matchups.ts`), `sideErrors` (counts preserved, Main/Extra sizes kept, Extra Deck cards only in the Extra Deck, Side ≤ 15), `applyPlan`. |
| `opponents.ts` | One view of M1–M8 whatever the module shape (Full M1–M3, Lite M4–M8): `createAI()`, normalized `sidePlan`, `prefersFirst`; degrades to the baseline AI if a module is missing. |
| `checkride.ts` | Checkride hook: `startCheckrideBo3(report)`, `runCheckrideBo3(): Promise<{ won, score }>`, `reportCheckride` (writes the progress store directly if the page was reloaded). |
| `store.ts` | Per-profile IndexedDB store: preferences, the free duel in progress, the Duel-Mode Bo3, the Checkride match, duel history. |
| `narrate.ts` | Replay-log text (independent of `src/ui`). |
| `ui/` | `DuelScreen` (setup: opponent tiles with Full/Lite badges, turn order choose/coin, auto-pass, coach, practice undo; free duel; Bo3; Checkride), `DuelView` (GameTable + controls + live coach), `MatchView`, `SideDeckEditor`, `ReviewPanel` (+ `LpChart`), `useDuel` (AI replies stepped with the animation speed). |

## Auto-pass
`smart` (default): skip windows where none of your cards answers what the opponent is doing (it still stops for
Summon negation windows, attacks you can answer, your own triggers, and End Phase plays); `quick`: skip open-state
windows only; `never`: stop whenever anything is activatable (a Set Apophis the Serpent almost always is).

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

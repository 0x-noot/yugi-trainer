# Duel Mode (`src/duel`)

Full duels — you (player 0, the deck from the store) vs any meta deck M1–M8 (player 1, its AI through
`decide(state, 1)`) — plus the best-of-3 procedure with side decking used by the Locals Simulator and the Checkride.
Plan: `docs/PRIMITE_PLAN.md` §4.7–4.9. Your deck is Primite Traps (a casual homebrew); the coach and the review reason
about its cards and each matchup's plan (`src/content/matchups.ts`: `saveRemoval`, `dangerCards`, `sidePlan`).

## Wiring
`routes.tsx` registers `#/duel` with the UI route registry (Labs → Play, Home's training modes, the flight plan's "Duel &
Locals" step); `App.tsx` imports `src/duel` statically, which also registers the Checkride Bo3 hook
(`registerDuelHooks`). Routes: `#/duel` (free duel) · `#/duel?mode=bo3` · `#/duel?mode=checkride` · `&opp=M4` preselects
an opponent (the Matchup Lab's "Duel this deck") · `&seed=123` deals a known game (tests, bug reports). The screen is
remounted per mode/opponent. Every finished game counts toward the flight plan (`progress.curriculum.duelGames`).

## Modules
| File | What |
|---|---|
| `session.ts` | The driver. `createDuel(config)`, `stepAI` (one AI command or an automatic pass), `advance`, `userCommand` / `userAnswer`, `undo` (practice), `concede`, `replayDuel(config, log)`. Every user-side command is logged, so `{ config, log }` rebuilds a game exactly (resume after reload; the review bookkeeping is rebuilt too). Illegal AI commands fall back safely (`aiErrors` counts them); a repeatedly rejected prompt answer is replaced by the engine's `validAnswer` (every opponent AI is also wrapped with `guardAI`). Optional `turnLimit` (winner on LP). Bookkeeping for the review: `passes` (you passed holding an answer: their Chain Link, Summon-negation window, a Summon that just succeeded, an attack declaration), `negations`, `links` (every Chain Link with its tags and targets), `actions` (your activations with the board at that moment: their monsters and bosses, the Summon or attack you answered, what Lode's restriction locked) and `turnEnds` (Bagooska's position, Set cards, hand). |
| `knowledge.ts` | The matchup knowledge: `matchupKnow(opp)` (their bosses, named by the guide's `saveRemoval` / `dangerCards`; the removal the guide saves), `bossLevel` (2 named boss, 1 big monster, 0 small body), `bossesOnField`, `saveNote`; your card ids (`MY`), spot removal and hand-trap ids. |
| `answers.ts` | Which of your legal activations answer the opponent's current Chain Link / Summon / attack, in Primite Traps terms (`answersFor(s, user, opp)`, `relevance`, `coachHint`): Torrential Tribute / Bottomless Trap Hole right after a successful Summon (how many of theirs and yours), Storming Mirror Force / Magic Cylinder at the attack declaration (monsters returned, Extra Deck ones, damage, lethal), Drillbeam / Book of Moon on the boss, Ring of Destruction (original ATK, lethal), hand traps on the effect they stop; a caution when the guide saves that removal for a boss that is not the target. `turnHints` (your open turn): Bagooska in Defense Position, Lode's Summon last (names the effects it would lock), Dark Ruler No More's "no damage", their boss for your removal. `linkValue`, `couldHit`. |
| `review.ts` | `reviewDuel` → `missed` (a Chain Link worth stopping, their boss landing and staying, a big attack going through — passing on small bodies and low-value effects is right, and holding a hand trap you used later that turn is a good play), `wasted` (questionable plays: Torrential that cost you more than them or hit one small monster, Bottomless / Magic Cylinder / Storming Mirror Force on a small target the guide saves them from, spot removal on a small body while their boss was up or before the boss the guide saves it for, removal that did nothing, Dark Ruler No More after attacking / on one small monster / costing lethal, a hand trap spent before a better target that turn, negations countered or on low-value effects, nothing Set on turn 1), `good`, `rules` (Arc Pendulum to the Extra Deck, Lode's restriction, your own Bagooska negating your effect, Bagooska ending your turn in Attack Position), each item tagged (`ReviewTag`); `lpTimeline`, counters; `mistakeTags`, `replayLog`. |
| `pilot.ts` | `primitePilot(opp)`: the Primite Traps autopilot (Lite AI framework + the guide's lines: Lode → Bagooska going first, removal on the boss then Rank 7 / Castel going second, Summon and attack Traps on the worthwhile targets). Used by the Locals "Autopilot this match", the calibration of the Locals' expected results and the smoke tests. |
| `match.ts` | Best-of-3: coin flip (seeded) → the winner chooses; the loser of each game chooses the next; side decking between games (yours prefilled from the play guide, theirs from their module's `sidePlan`); `recordGame`, `playHeadless`, `playMatchHeadless`. |
| `sides.ts` | 1-for-1 side decking: `suggestedSide(base, opp)` (the matchup's side plan from `src/content/matchups.ts`, clamped to your list: cards not in your Side 15 are skipped and listed), `sideErrors` (counts preserved, Main/Extra sizes kept, Extra Deck cards only in the Extra Deck, Side ≤ 15), `sideWarnings` (more copies than you own, `overOwned`, or than the Forbidden & Limited list allows: shown, not refused), `applyPlan`. Opponents side with `sidePlan('primite', …)`. |
| `opponents.ts` | One view of M1–M8 whatever the module shape (Full M1–M3, Lite M4–M8): `createAI()`, normalized `sidePlan`, `prefersFirst`; degrades to the baseline AI if a module is missing. |
| `checkride.ts` | Checkride hook: `startCheckrideBo3(report)`, `runCheckrideBo3(): Promise<{ won, score }>`, `reportCheckride` (writes the progress store directly if the page was reloaded). |
| `store.ts` | Per-profile IndexedDB store: preferences, the free duel in progress, the Duel-Mode Bo3, the Checkride match, duel history. |
| `narrate.ts` | Replay-log text (independent of `src/ui`). |
| `ui/` | `DuelScreen` (setup: opponent tiles with Full/Lite badges and a selected state, turn order choose/coin, auto-pass, coach, practice undo, a sticky start bar; free duel; Bo3 setup; Checkride; "resume or abandon" when you arrive with another `opp` while a duel is unfinished), `DuelView` (GameTable + controls + live coach), `MatchView`, `SideDeckEditor`, `ReviewPanel` (+ `LpChart`), `useDuel` (AI replies stepped with the animation speed). |

## Auto-pass
`smart` (default): skip windows where none of your cards answers what the opponent is doing (it still stops for
Summon negation windows, attacks you can answer, your own triggers, and End Phase plays); `quick`: skip open-state
windows only; `never`: stop whenever anything is activatable (a Set Call of the Haunted almost always is).

## Performance
Every AI decision is bounded: the slowest opponent (M2's Synchro planner) takes ≤ ~250 ms per decision in Node and
≤ ~80 ms in Chromium (16 seeds × both turn orders); M1/M3 ≤ 15 ms, the Lite AIs ≤ 5 ms; a whole AI side of a duel is
~20–120 ms. With the default animation speed the AI's turn is paced by the animations, not by computation.

## Tests
`duel.test.ts` (39): a duel vs every opponent × going first/second runs to completion deterministically with zero
illegal AI commands, with the baseline AI and with the autopilot in your seat (the smoke); replay; undo; LP timeline;
coach (Ash hint, missed interrupt, smart auto-pass, low-value negation). `review.test.ts` (14): matchup knowledge, the
Bottomless coach hint after a successful Summon, Bottomless on the boss (good) / letting it stay (missed) / on a small
body the guide saves it from (questionable), Torrential costing you more, Cylinder / Storming Mirror Force at the
attack declaration (hint, good, questionable, missed), Drillbeam on a small body next to the boss, Dark Ruler No More in
Main Phase 2 and its "no damage" hint, Arc Pendulum to the Extra Deck, Lode's restriction, Bagooska in Attack Position,
a hand trap spent before the card that mattered. `match.test.ts` (7): every matchup's suggested side plan applies in
full and legally on the Side 15 with no over-owned warning, clamping to an edited list, the over-owned warning, illegal
swaps rejected, the Bo3 state machine, a headless Bo3 vs M1, the Checkride Bo3 vs M1 with the autopilot (4 seeds).

## Gaps
- The review is heuristic (board at the moment of each play, the guide's boss list, later events), not an evaluation
  of the whole turn. "Boss" = a monster the matchup's `saveRemoval` / `dangerCards` names, or original ATK 2500+.
- Bagooska's Standby Phase detach is upkeep, not an effect (Konami OCG database, 2021-04-28): it builds no Chain and its
  own Defense lock does not negate it. Engine, Judge bank (jb-deck-20) and Academy agree: two materials = two more turns.
- The autopilot is a plain player (wins ≈ 2–36% of games depending on the matchup, `PRIMITE_GAME_WIN` in src/locals/sim.ts): it is a floor, not a model of you.
- The AI's turn is stepped with a delay per visible event; there is no separate animation layer beyond GameTable's.
- Game-state resume replays the command log: an engine/AI change between sessions can make an old log diverge (the
  game then resumes at the last consistent point).

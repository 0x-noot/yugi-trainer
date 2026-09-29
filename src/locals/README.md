# Locals Simulator (`src/locals`)

A Friday-night locals: you and 15/23/31 NPC players, 5 rounds of Swiss, best-of-3 matches with side decking, then a
top cut, final standings and a review. Plan: `docs/PRIMITE_PLAN.md` §4.8. Route component: `LocalsScreen` (see
`src/duel/README.md` for the wiring).

| File | What |
|---|---|
| `tournament.ts` | `createTournament` (NPC decks drawn by `META_DECKS` weights, ratings ~1500 ± spread), `startRound` (pairs, sets up your Bo3 or records your bye), `finishUserMatch` (records your match, simulates the other tables), `simulateUserMatch` / `simulateRest` ("Simulate this match" / "Simulate the rest of the event": your match(es) and the top cut by the rating model, results marked `simulated`), `startTopCut` / `skipTopCut` (top 8 for 16+ players, top 4 below; seeds 1 and 2 on opposite sides), `finalPlacements`, `tournamentReview` (Swiss and top-cut records, record by matchup, first/second win rates, missed interrupts, questionable negations, what to work on). All pure and deterministic by seed. |
| `swiss.ts` | Pairing and standings: round 1 random; later rounds by points, shuffled within point groups, never a rematch (backtracking), bye to the lowest-ranked player without one (never you); 3/1/0 points, bye = 2–0 win; tiebreakers OMW% (floor 25%), OOMW%, game-win %. |
| `sim.ts` | The other tables: a rating model, P(game) = 1 / (1 + 10^(−Δ/400)) with Δ = rating + deck strength difference; 3% timed-out draws. Fast (no engine games). Your deck (`USER_DECK = 'primite'`) is not on the meta scale: its per-matchup game-win chance `PRIMITE_GAME_WIN` was measured with the autopilot in engine games (50 per matchup; re-run `CALIBRATE=1 yarn vitest run src/locals/calibrate.test.ts`): M1 2%, M2 6%, M3 8%, M4 36%, M5 18%, M6 28%, M7 20%, M8 6% (re-measured in V4 Stage 4 after the Bagooska upkeep fix). |
| `store.ts` | Per-profile IndexedDB store (the app's `idbStorage`): the event in progress — including your current game as config + command log, so a reload resumes the exact position — and past event summaries. |
| `ui/LocalsScreen.tsx` | Lobby (name, field size, auto-pass, coach, deck check, past events) → hub (standings, round results, the room's decks, "Simulate the rest of the event") → your match (`MatchView` from Duel Mode: coin flip / loser chooses, side decking with the suggested plan prefilled and editable 1-for-1, games, match result, "Report the result") → top cut (play it or simulate it) → final results and review. |

Your matches are real engine duels against the M1–M8 AIs (Full or Lite, marked in the standings and match header);
opponents side with their module's `sidePlan('primite', { goingFirst })` from game 2. The lobby says what to expect:
Primite Traps is a casual deck and, against this field, the autopilot wins about 5% of its best-of-3s (≈ 0.24 match wins in 5 rounds).

## Tests
`locals.test.ts` (12): 24 players × 5 rounds (one match per player per round, no rematches), later rounds pair on equal
points, odd fields (one bye per round, never twice, never to you), standings points and OMW% tiebreak, bracket seeds,
opponent draw frequencies ≈ `META_DECKS` weights, a whole event (Swiss → top cut → placements → review, deterministic by
seed), skipping the top cut, playing one round then simulating the rest.

## Gaps
- Other tables (and your matches when you choose "Simulate") use the rating model, not engine games.
- Your opponent's deck is shown before game 1 (a real locals would not tell you).
- No drops/late registration for NPCs; draws in top-cut matches advance the higher seed.

# Roadmap

## V4: Primite Traps (branch `primite-traps`, shipped)
The trainer was rebuilt around **Primite Traps**, a casual trap deck built only from cards the player owns (legal on
the 2026-09-21 list). It still plays against the real current meta. The previous deck's code, data, lessons, puzzles,
checks and art were removed; V3 is preserved in git (see the README). The rebuild took four stages
(`docs/PRIMITE_PLAN.md`).

This is a casual homebrew, and the app says so. Measured with the autopilot, it wins 2–8% of games against the Full
meta decks and about 5% of best-of-3s in the Locals Simulator.

**Engine and data (Stage 1, Stage 4)**
- [x] The Primite Traps 70: Normal Monsters, the Primite engine (Lordly Lode, Roar, Drillbeam), Eldlich, Paleozoic
      Olenoides, the trap package, the Rank 4 / Rank 7 / AA-ZEUS toolbox, the Side 15
- [x] The Pendulum rule: from the field, Arc Pendulum goes face-up to the Extra Deck. Pendulum Summoning is out of scope
- [x] "When Summoned" timing (Torrential, Bottomless; never after a negated Summon) and attack-declaration timing
      (Storming Mirror Force, Magic Cylinder)
- [x] Mask of Restrict: no Tributes of any kind (hand, field, Deck; costs, Tribute Summons, Ritual Tributes, Nibiru)
- [x] Maintenance costs that are not effects (Bagooska's Standby Phase detach: no Chain, cannot be negated)
- [x] A `negate` event for continuous negation at resolution (the Bagooska lock), read by the review and the checks
- [x] The collection: "owned: N" and over-owned warnings in the Library and Deck Editor
- [x] 231 regression checks (Vitest + the in-app Rules dashboard)

**Opponents (Stage 2)**
- [x] The Full (M1–M3) and Lite (M4–M8) AIs now reason about Primite Traps' real threats (`src/opponents/primite.ts`):
      live Set traps after a Summon or at an attack, Drillbeam / Book of Moon, Dark Ruler No More, the Bagooska lock,
      Eldlich, hand traps, and Mask of Restrict vs M1's Rituals. They still play their main lines vs a passive player
- [x] Side plans vs Primite Traps for every deck

**Curriculum (Stage 2)**
- [x] Ground School kept, with its examples swapped for Primite Traps or generic ones
- [x] Deck Academy (12 stages), Core Lines Lab (going first: the Bagooska lock; going second: Drillbeam and a Rank 7;
      Eldlich), Gotcha Gym, Judge Trainer (every ruling in PRIMITE_PLAN §4.5), Matchup Lab (M1–M8 with side plans), and
      the Checkride

**Play and look (Stage 3–4)**
- [x] A primal ore / dark magic / dragon eye re-accent of the design system (light and dark), with the temple theme
      and its aliases retired
- [x] Duel coach and review tuned to the deck (missed trap windows, wasted removal, your own Bagooska negating you),
      the Primite Traps autopilot, and an honest Locals lobby (expected record shown up front)
- [x] e2e: the whole path from Welcome to Locals at phone and desktop widths

## Next
- **A stronger version of the deck.** A short "upgrade path" page: which few cards turn the homebrew into something
  more competitive, and what that costs.
- **More Full opponents.** Promote the Lite decks (M4 Sky Striker first, then M7 Despia Branded and M5 Mitsurugi) to
  real effects and line AIs, and enforce their player-level Summon locks in the engine instead of the AI.
- **Rules.** Missing the timing of "When … you can" triggers; a separate "during damage calculation" window; Evenly
  Matched's exact timing; Pendulum Summoning, if the deck ever uses it (`RULES_SCOPE.md` §5).
- **Locals realism.** Hide the opponent's deck until game 1 reveals it; NPC drops; engine-played feature tables.
- **A better autopilot.** Today it is a floor, not a model of a careful player. A stronger pilot would give fairer
  simulated matches.
- **IRL Co-Pilot.** A companion for real games: life points, phase prompts, "can I respond?" lookups.
- **Performance.** Split the 2 MB bundle with route-level code splitting, and lazy-load card images per screen.
- **Meta updates.** Regenerate card data and the meta field for the next F&L list (`scripts/build-card-data.mjs`).

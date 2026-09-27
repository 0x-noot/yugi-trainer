# Roadmap

## V3 — Odion Flight School (this branch, shipped)
The trainer was rebuilt around **Primite Odion** (Greenville WCQ Regional 2026, legalized for the 2026-09-21 list) and
the current meta; the previous deck was removed entirely. Built in four stages (`docs/ODION_PLAN.md`).

**Engine (Stage 1 + later requests)**
- [x] Traps (Set timing, activation from the hand with persistent drawbacks, Counter Traps), Trap Monsters, Field Spell
      name changes, Tribute (incl. opponent's monsters), Synchro / Xyz / Link / Ritual / Fusion by Spell and procedure
- [x] Summon negation (incl. inherent Summons), LP costs, continuous restrictions, per-player activation counts
      (Inspector Boarder), response windows on both players' turns, the AI interface
- [x] Level modifiers, replays, Damage Step windows, "cannot be negated" / "no responses" activations, banish
      protection, damage shields, player restrictions, Summons to the opponent's field, tokens (Mech Beast Token)
- [x] Prompt shape flag for "choose 1" multi-selects; rejected answers can never loop (validAnswer / guardAI)
- [x] 219 regression checks (Vitest + in-app Rules dashboard, green in the browser and in the production build)

**Opponents (Stage 2–3)**
- [x] Full: M1 Light and Darkness Ritual, M2 Kewl Tune, M3 Elfnote — real effects, line AIs with branching and greedy
      fallback, hand-trap heuristics, side plans
- [x] Lite: M4 Sky Striker, M5 Mitsurugi, M6 Blitzclique, M7 Despia Branded, M8 Invoked — simplified, correctly tagged
      effects on the real cards, scripted AIs building the typical end boards and breakers
- [x] Every AI decision bounded (≤ ~250 ms in Node, ≤ ~80 ms in Chromium) and deterministic

**Curriculum (Stage 2)**
- [x] Returner Ground School (16 modules), Odion Academy (13 stages), Core Lines Lab (3 lines × 4 levels), Opening Hand
      Lab, Gotcha Gym (45 positions, 40 on the table), Judge Trainer (142 questions, 25 "can I respond?" drills),
      Matchup Lab (M1–M8, practice their turn), Checkride

**Play (Stage 3–4)**
- [x] Duel Mode: full duels vs M1–M8, coach hints, smart auto-pass, practice undo, post-game review, resume after reload
- [x] Best-of-3 with side decking (your plan prefilled from the play guide; their AI sides too)
- [x] Locals Simulator: 16/24/32 players, 5-round Swiss, top cut, standings, review; simulate a match or the rest
- [x] Duel & Locals in the flight plan, Labs and Home; "Duel this deck" from the Matchup Lab; the Checkride Bo3

**Look & feel (Stage 3–4)**
- [x] Temple design system (light/dark), duel field, chain stack, response dock, motion and sound, phone layout,
      accessibility pass; Stage 4 QA at 390 px and 1440 px in both themes (`docs/QA_LOG.md`)

## Next
- **More Full opponents**: promote the Lite decks (M4 Sky Striker first, then M7 Despia Branded, M5 Mitsurugi) to real
  effects and line AIs; enforce their player-level Summon locks in the engine instead of the AI.
- **Rules**: missing the timing of "When … you can" triggers; a separate "during damage calculation" window; Evenly
  Matched's exact timing (`RULES_SCOPE.md` §5).
- **Locals realism**: hide the opponent's deck until it is revealed in game 1; NPC drops; engine-played feature tables.
- **Content**: the three dropped Gotcha specs (Titaniklad, Chaos Angel, the Inspector Boarder question) and the
  three-link Mitsurugi judge drill; a checkride per matchup.
- **IRL Co-Pilot**: a companion for real games (life points, phase prompts, "can I respond?" lookups).
- **Performance**: split the 2 MB bundle (route-level code splitting); lazy card images per screen.
- **Meta updates**: regenerate card data and the meta field for the next F&L list (`scripts/build-card-data.mjs`).

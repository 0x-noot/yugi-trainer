# Curriculum (V4: Primite Traps)

Goal: take one returning player (last played ~2006, pre-Synchro) from zero to playing a locals with **Primite Traps**
(docs/PRIMITE_PLAN.md §1). The deck is a casual homebrew built from the player's own cards, and the curriculum says so.
It teaches the deck as a stepping stone: how modern Yu-Gi-Oh! works, how to stop the meta's key plays, and how to close
a game. It does not promise a winning record.

The words live in `src/content/` as pure data (see docs/content/CONTENT_NOTES.md). This document describes how they are
taught. Everything that happens "on the table" runs on the real rules engine.

Learning loop: understanding → recognition → execution → adaptation → independent play.
Assistance fades: watch me → do it with me → objectives → checkpoints → no hints → opponent interruptions → locals.

## The flight plan (Home)

| # | Step | Route | Done when |
|---|---|---|---|
| 0 | Orientation (Welcome) | `#/welcome` | the orientation pages (or skipped) → "Wings" |
| 1 | Returner Ground School | `#/lesson?id=gs-…` | all 16 modules complete |
| 2 | Deck Academy | `#/lesson?id=da-…` | all 12 stages complete |
| 3 | Core Lines Lab (+ Opening Hand Lab) | `#/combo?line=first\|second\|eldlich&level=…`, `#/hands` | each line cleared at level 3+ |
| 4 | Gotcha Gym | `#/gym`, `#/daily`, `#/puzzle` | 20 gotcha puzzles solved |
| 5 | Judge Trainer | `#/judge` | 60 answers at ≥ 75 % |
| 6 | Matchup Lab | `#/matchups` | M1–M8 studied, at least one Full deck practiced |
| 7 | Duel & Locals | `#/duel`, `#/locals` | 3 duels finished (any mode) and 1 Locals event played to the end |
| 8 | Checkride | `#/checkride` | rules quiz + 3 gotchas + a Bo3 won vs M1 → **Locals-ready** badge |

`src/progression/path.ts` computes the plan from the saved progress. Home shows it, and "Continue" opens the first
unfinished step. Progress lives in the main store (`progress.curriculum`, `progress.judge`; types in
`src/progression/curriculum.ts`), so profiles and export/import cover it.

The orientation ends with the **first-action widget**, a real engine table. You activate Primite Lordly Lode, add
Primite Drillbeam, then declare Gil Garth and Special Summon it from the Deck in Defense Position. Every prompt answer
is highlighted.

## 1. Returner Ground School: 16 modules, 38 checks, 5 tables

The modules cover:
- The modern turn.
- The Extra Deck summons: Synchro, Xyz, Link, Pendulum, and which ones Primite Traps uses.
- Master Rule zones and the Extra Monster Zone.
- Hand traps, once per turn, and PSCT (two modules).
- Chains and Spell Speed, and summons that start no Chain.
- Costs vs effects, and "When" vs "If".
- Activation vs effect negation.
- Targeting.
- Continuous vs activated effects.
- The Damage Step.
- The Bo3 procedure.

The Ground School is deck-agnostic. Its examples use Primite Traps or generic cards, so a second pilot with no TCG
background can take it too.

Each module (`src/tutorials/lessons.ts` → `LessonView`) has:
- Short explainers with the cards shown and their sources.
- 1–3 check questions: single or multi answer, an explanation per option, and both readings for judge calls.
- For 5 modules, a table exercise.

A lesson completes when every check has been answered correctly once and every table has been passed.

## 2. Deck Academy: 12 stages, 35 checks, 6 tables, 52 card entries

1. **Meet the deck.** The 70 cards, their roles, and what this deck is: a casual homebrew.
2. **Normal Monsters and why they matter.** Primite needs them, and with no effects, negation can't touch them.
3. **The Primite engine.** Lordly Lode's search, its declare-a-name Summon and its +300 per different Normal Monster name in your GY; Roar; Drillbeam.
4. **The Pendulum rule.** Arc Pendulum goes face-up to the Extra Deck, not the GY, when it would be sent there from the field. Detached Xyz Material goes to the GY.
5. **The Lordly Lode restriction.** Only you are restricted, only activated effects of Special Summoned monsters on the field, and continuous effects still work.
6. **Set traps and their timing.** "When Summoned" (Torrential, Bottomless; never after a negated Summon) vs "when an attack is declared" (Storming Mirror Force, Magic Cylinder) vs "during your opponent's turn" (Ring of Destruction).
7. **Eldlich's loop.** It sends, it doesn't destroy. It returns as a 3500 that can't be destroyed by effects.
8. **The Bagooska lock.** Defense Position only. It negates activated effects of monsters that were in Defense Position, yours included. Its Standby Phase detach is upkeep, not an effect, so the lock doesn't stop it: two materials means two more of your turns.
9. **The Extra Deck toolbox.** Rank 7s, Rank 4s, Raider's Knight → Arc Rebellion, and AA-ZEUS (after any Xyz Monster battled).
10. **Hand traps and when to hold them.**
11. **Your two core turns.**
12. **The Side Deck.**

Each stage lists its cards (tap to read), explainers, checks and tables. The Library's card pages (`#/library?id=…`)
show each deck card's Academy entry (`src/tutorials/cardEntries.ts`):
- ROLE, WHAT IT WANTS, WHAT IT ENABLES, WHEN TO USE IT, COMMON MISTAKE, IF INTERRUPTED
- beginner text, rules notes, judge call, sources

## Table exercises (Ground School + Academy)

`src/tutorials/tableDrills.ts` turns each content `TableScenario` into an **engine drill** (`src/puzzles/drill.ts`):

- The board is the content `BoardSpec`, built through the engine's `scenario()` (`src/puzzles/board.ts`).
- The opponent's action is put on the table exactly as the rules have it (`src/puzzles/actions.ts`, `oppActions.ts`).
  It is either a real Chain Link, or a Summon waiting in the Summon-negation window. A Chain Link has the right card,
  location, Spell Speed, "card activation vs effect", "monster effect vs Spell/Trap effect" and tags. So Ash, Imperm,
  Droll, Bottomless and Torrential all answer by the rules, and illegal answers are simply not offered.
- The learner plays on the real table, with guided steps the first time. The grade comes from the engine outcome: each
  content `expected[i]` has a predicate over the resulting state and event log. All 11 tables are interactive.

## 3. Core Lines Lab + Opening Hand Lab

`src/tutorials/coreLines.ts`, screen `ComboLab` (`#/combo?line=first|second|eldlich&level=1..4`):

| Line | What |
|---|---|
| Going first: the Bagooska lock | Lordly Lode (add Drillbeam) → Lode: declare Gil Garth, Summon it from the Deck → Normal Summon Gemini Elf → Xyz Summon Number 41: Bagooska in Defense Position → Set Drillbeam and Bottomless Trap Hole; keep Opticlops (Drillbeam's reveal) and Ash in hand |
| Going second: Drillbeam and a Rank 7 | Lode (add Primite Roar) → Roar on your still-empty field: pay 2000, Summon an Arc Pendulum in Defense Position → Drillbeam Black Luster Soldier (no reveal: you control a Normal Monster) → Lode Summons a second Arc Pendulum → Xyz Summon Odd-Eyes Absolute Dragon in Attack Position → Normal Summon Gemini Elf → attack with both (the Arc Pendulums arrived in Defense Position and can't attack or change position this turn) |
| Eldlich: remove, then return as a 3500 | Lode (add Drillbeam) → Eldlich from your hand sends Black Luster Soldier to the GY → Eldlich from the GY: send Lode, add Eldlich, Special Summon it with +1000 → Normal Summon Gemini Elf → Set Drillbeam and Magic Cylinder → attack |

Each line runs at four assistance levels:
1. Watch me / do it with me: every action is highlighted.
2. Objectives.
3. Checkpoints.
4. No hints: reach the goal with at most 1 hint and no illegal attempt.

"Explain why" is available at every step: WHAT / WHY / RULE / IF INTERRUPTED. Progress through a line is read from the
board, so any legal order that reaches the position counts.

Opening Hand Lab (`#/hands`) deals random 5-card hands. You classify each card as **Play / Set / Hold**, going first or
second, and `src/tutorials/handClassifier.ts` checks your answers. It covers:
- The Lode → Roar order: Roar needs an empty field.
- Hand traps to hold.
- Traps to Set, and Infinite Impermanence from the hand.
- Quick-Play timing.
- Five Spell & Trap Zones.

Then you play the hand out.

## 4. Gotcha Gym: 35 specs + 16 warm-ups

`src/puzzles/gotcha.ts` builds the Gym from `GOTCHA_SPECS`. Each engine puzzle keeps the spec's text and graded
options. All options are shown in the debrief, including the ones the engine made impossible. Each puzzle adds board
adjustments, the opponent's scripted action(s), and an engine-state predicate per reachable option.

- **32 engine drills** are played on the table and graded by the outcome. They cover hand traps (Ash the right search,
  Imperm the right monster), summon traps (Bottomless their boss, Torrential), attack traps (Storming Mirror Force a
  big attack, Magic Cylinder), targeted removal (Drillbeam an "unaffected unless targeted" boss, Book of Moon), the
  Bagooska lock, "what do you Set?", holding your fire, and lethal.
- **3 decisions**: the between-games siding specs (`gg-side-01..03`), whose answer keys are verified against the
  matchup side plans.
- **Dropped: none** (`DROPPED_SPECS` is empty).

There are also 16 warm-ups: Primite Basics seeds, plus lethal and interactive puzzles such as Magic Cylinder, Lode
buffs, and Castel or Book of Moon to clear a blocker.

The books are Primite Basics, Hand Traps, Summon Traps, Attack Traps, Targeted Removal, Bagooska Lock, Hold Your Fire,
Opening Hands, Lethal and Side Decking.

Kept from V2:
- Elo ratings, per skill and globally.
- SM-2-lite spaced repetition (10 min → 1/3/7/21 days).
- Daily Training.
- The mistake library (`gotcha-<skill>` tags).
- The Their Turn Lab and the Lethal Lab.

## 5. Judge Trainer: 110 questions (`#/judge`, `src/judge/`)

There are 88 multiple-choice rulings and 22 "can I respond?" drills, over six topics: card text (12), Chains & windows
(10), Trap timing (8), your deck (42), the meta (31) and tournament procedure (7). They come in three difficulties.

It includes every ruling PRIMITE_PLAN §4.5 asks for:
- the Pendulum-to-Extra-Deck rule, and that detached Xyz Material goes to the GY
- Lode's restriction
- Call of the Haunted linking both ways
- Ring of Destruction: opponent's turn only; you take its original ATK, then they take the same
- Storming Mirror Force returning Extra Deck monsters to the Extra Deck
- Torrential / Bottomless timing
- Book of Moon vs Flip effects
- the Bagooska lock, and its upkeep: not an effect, not negated by its own lock (Konami OCG database)
- Eldlich sends, it doesn't destroy
- Paleozoic Olenoides
- Mask of Restrict vs Ritual Summons (a judge call, with both readings)
- Triple Tactics Talent's condition
- Nibiru

Seven questions are marked **judge call** and show both readings.

Sessions of 10 (mixed / quiz / drills / review) put due reviews first, then unseen questions, then the weakest. Every
answer shows the explanation, the sources, and for judge calls both readings and the practical advice.

"Can I respond?" drills show the real board with the declared action on it. For each listed card, the learner answers
"can I activate it?" and "does it stop it?", then can try any response on the real table. The tests prove all 22 drills'
answer keys on the engine (`RESPOND_TEXT_ONLY` is empty).

## 6. Matchup Lab (`#/matchups`)

Each deck M1–M8 gets a page with a Full / Lite badge and its field share. The page covers:
- Its identity and its lines step by step (24 lines, 159 tagged steps). Each step shows whether it starts a Chain,
  your answers, what they do if stopped, and their end board.
- Their going-second plan.
- Choke points, with your answers.
- Danger cards.
- Your plan going first (Set / hold / which removal to save) and going second.
- The side plan (in/out from the Side 15, balanced 1-for-1) and their side-ins against you.
- Sources.

**Practice their turn** is for the Full decks M1–M3. The opponent module's AI plays from a hand built around a chosen
line's starters. You hold one of three setups:
- Your Set Traps.
- Going second with hand traps.
- The Bagooska Defense lock.

You interrupt on their turn, and a review lists what you stopped and what resolved.

"Duel this deck" (every deck, Full or Lite) opens Duel Mode with that opponent preselected. The Lite decks' practice
tab points there.

## 7. Duel Mode (`#/duel`) and the Locals Simulator (`#/locals`)

Full duels against any of the eight meta decks, using their real AI (Full M1–M3, Lite M4–M8). The assistance keeps
fading:
- **Coach hints.** "You can interrupt the …" lists which of your cards answer what they just did. There are also
  own-turn notes: "Bagooska: Defense Position", "Lordly Lode: plan the Summon last", "Dark Ruler No More" (no damage
  after it resolves), and "Their boss" (where to spend removal).
- **Auto-pass.** Smart mode skips only the windows where none of your cards answers what they do.
- **Practice undo** in single duels.
- **Post-game review**: missed trap windows and interrupts, wasted removal, your own Bagooska negating you, the
  Pendulum rule, an LP chart and the replay log.

Best-of-3 adds the tournament procedure:
- A coin flip, and the loser chooses.
- Side decking between games, with the matchup's plan prefilled (editable 1-for-1) and "owned" warnings.
- Their AI sides against you.

The Locals Simulator is the final rehearsal: 16/24/32 players, 5 rounds of Swiss, and your matches are real Bo3s. You
can also simulate them on request with "Simulate this match" or "Simulate the rest of the event". It ends with a top
cut, final standings and a "what to work on" review.

The lobby shows the honest expectation up front. The autopilot wins about 5% of its best-of-3s against this field. Its
measured game-win rates are 2–8% vs M1–M3 and 6–36% vs M4–M8 (`src/locals/sim.ts`). See `src/duel/README.md` and
`src/locals/README.md`.

## 8. Checkride (`#/checkride`)

The Checkride has three parts:
1. A 12-question rules quiz: 2 per topic, pass mark 10.
2. Three gotcha drills of difficulty 2–3, each with a different skill. Each must grade good or optimal.
3. A best-of-3 against M1 with side decking and no coach. This is Duel Mode's Checkride match (`#/duel?mode=checkride`),
   registered through `registerCheckrideDuel` in `src/progression/checkride.ts`.

All three together unlock the **Locals-ready** badge. With a casual deck, M1 is by far the hardest matchup, so expect
to retry the Bo3.

## Tests

`yarn test` replays and checks:
- Every engine gotcha solution, the alternative lines, and that every "illegal" option is not offered.
- Every Ground School and Academy table: the start position is reachable, the best line is optimal, and alternatives
  are graded as the content says.
- Every Core Line, replayed to its end board.
- The Judge bank answer keys: structure, plus engine verification of the respond drills.
- The hand classifier, the Checkride composition and the Matchup practice boards.
- `validateContent()`: every deck card has an Academy entry, every card named exists, and every card-text quote is in
  the official text.

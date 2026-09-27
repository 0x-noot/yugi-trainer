# Curriculum (V3: Odion Flight School)

Goal: take one returning player (last played ~2006, pre-Synchro) from zero to locals-ready with Primite Odion
(docs/ODION_PLAN.md §1). The words live in `src/content/` (pure data, see docs/content/CONTENT_NOTES.md); this
document describes how they are taught. Everything that happens "on the table" runs on the real rules engine.

Learning loop: understanding → recognition → execution → adaptation → independent play.
Assistance fades: watch me → do it with me → objectives → checkpoints → no hints → opponent interruptions → locals.

## The flight plan (Home)

| # | Step | Route | Done when |
|---|---|---|---|
| 0 | Orientation (Welcome) | `#/welcome` | the 7 orientation pages (or skipped) → "Wings" |
| 1 | Returner Ground School | `#/lesson?id=gs-…` | all 16 modules complete |
| 2 | Odion Academy | `#/lesson?id=oa-…` | all 13 stages complete |
| 3 | Core Lines Lab (+ Opening Hand Lab) | `#/combo?line=…&level=…`, `#/hands` | each line cleared at level 3+ |
| 4 | Gotcha Gym | `#/gym`, `#/daily`, `#/puzzle` | 20 gotcha puzzles solved |
| 5 | Judge Trainer | `#/judge` | 60 answers at ≥ 75 % |
| 6 | Matchup Lab | `#/matchups` | M1–M8 studied, at least one Full deck practiced |
| 7 | Duel Mode / Locals Simulator | Stage 3 | — (the Sandbox stands in) |
| 8 | Checkride | `#/checkride` | rules quiz + 3 gotchas + Bo3 vs M1 → **Locals-ready** badge |

`src/progression/path.ts` computes the plan from the saved progress; Home shows it and "Continue" opens the first
unfinished step. Progress lives in the main store (`progress.curriculum`, `progress.judge`; types in
`src/progression/curriculum.ts`), so profiles and export/import cover it.

## 1. Returner Ground School — 16 modules, 38 checks, 6 tables

The modern turn · the Extra Deck summons (Synchro/Xyz/Link/Pendulum, which ones Odion uses) · Master Rule zones / EMZ ·
hand traps · once per turn · PSCT ×2 · chains and Spell Speed · summons that start no chain · costs vs effects · "When"
vs "If" · activation vs effect negation · targeting · continuous vs activated · the Damage Step · Bo3 procedure.

Each module (`src/tutorials/lessons.ts` → `LessonView`): short explainers with the cards shown and sources, 1–3 check
questions (single or multi answer, per-option explanation, judge-call readings), and — for 6 modules — a table
exercise. A lesson completes when every check was answered correctly once and every table was passed.

## 2. Odion Academy — 13 stages, 31 checks, 9 tables, 48 card entries

Meet the deck · the Temple board · the Apophis traps · Primite · turn 1 · going second · the Dominus rules ·
Solemn Warning · Verdict of Anubis · Divine Serpent Apophis · Inspector Boarder · the Extra Deck · siding.
Each stage lists its cards (tap to read), explainers, checks and tables. The Library's card pages
(`#/library?id=…`) show each Odion card's ROLE / WHAT IT WANTS / WHAT IT ENABLES / WHEN TO USE IT / COMMON MISTAKE /
IF INTERRUPTED / beginner text / rules notes / judge call / sources from the Academy entries
(`src/tutorials/cardEntries.ts`).

## Table exercises (Ground School + Academy)

`src/tutorials/tableDrills.ts` turns each content `TableScenario` into an **engine drill** (`src/puzzles/drill.ts`):

- The board is the content `BoardSpec` built through the engine's `scenario()` (`src/puzzles/board.ts`).
- The opponent's declared action is put on the table exactly as the rules have it: a real Chain Link with the right
  card, location, Spell Speed, "card activation vs effect", "monster effect vs Spell/Trap effect" and tags
  (`src/puzzles/actions.ts`, `oppActions.ts`), or a Summon waiting in the Summon-negation window. So Ash, Dominus,
  Solemn Warning, Verdict, Songs, Impermanence, Divine Serpent's trigger and Inspector Boarder all answer by the rules;
  illegal answers are simply not offered.
- The learner plays on the real table (guided steps shown the first time). The grade comes from the engine outcome:
  each content `expected[i]` has a predicate over the resulting state and event log.
- 14 of 15 tables are interactive. `gs-battle-table` (Serpent in the Battle Step) is answered as a decision on the
  real board until the engine replays a direct attack when a monster appears (docs/ENGINE_REQUESTS.md); it turns
  interactive by itself (a probe detects the fix). `gs-tgt-table` is gated the same way on the M1 module's Black Chaos /
  Magician of Dark Chaos protections (now present: interactive).

## 3. Core Lines Lab + Opening Hand Lab

`src/tutorials/coreLines.ts`, screen `ComboLab` (`#/combo?line=first|serpent|second&level=1..4`):

| Line | What |
|---|---|
| Going first: the Temple board | Treasures → Set Apophis the Serpent → Set → search The Man with the Mark → Normal Summon → Verdict → Set Purge / Impermanence; hold Ash |
| Their turn: the Apophis chain | let their Normal Summon happen (save Warning) → chain the Serpent to their first effect (it Sets the Swamp Deity, live this turn) → Swamp Deity negates their next monster → your turn: Divine Serpent Apophis, reload both Apophis, attack |
| Going second | Ash their first search → Lordly Lode adds Ether Beryl → Drillbeam (reveal it) banishes Black Luster Soldier → Temple board |

Four assistance levels (1 watch me / do it with me — every action highlighted; 2 objectives; 3 checkpoints; 4 no hints —
goal with ≤ 1 hint and no illegal attempt). "Explain why" at every step: WHAT / WHY / RULE / IF INTERRUPTED.
Progress through a line is read from the board, so any legal order that reaches the position counts.

Opening Hand Lab (`#/hands`): random 5-card hands; classify each card **Play / Set / Hold**, going first or second,
against `src/tutorials/handClassifier.ts` (Dominus from-hand drawbacks, Songs and Impermanence from the hand,
Quick-Play timing, Pot of Extravagance timing, five Spell & Trap Zones), then play the hand out.

## 4. Gotcha Gym — 48 specs

`src/puzzles/gotcha.ts` builds the Gym from `GOTCHA_SPECS`. Each engine puzzle keeps the spec's text and graded
options (all shown in the debrief, including the ones the engine made impossible) and adds: board adjustments, the
opponent's scripted action(s), and an engine-state predicate per reachable option.

- **38 engine drills** — played on the table, graded by the outcome (Purge the first search 6, Impulse vs Warning 5,
  Verdict 4, Drillbeam 5, Divine Serpent 3, Inspector Boarder 2, What to Set 4, Lethal 5, Songs 2, Hold your fire 1,
  Protection 1). Three of them (`gg-drill-02`, `gg-serpent-01`, `gg-lethal-04`) are gated on the M1 module's
  Black Chaos / Magician of Dark Chaos protections and join the Gym automatically when they are registered (they are).
- **2 engine-verified decisions** — `gg-boarder-02` (Inspector Boarder count) and `gg-verdict-06` (Verdict vs Kewl Tune
  Loudness War, gated on the M2 module): a question on the real board whose answer key the tests prove on the engine.
- **3 decisions** — the between-games siding specs (`gg-side-01..03`): no table position by nature.
- **Dropped (5)**: `gg-iw-05` (Magical Meltdown's un-negatable activation) and `gg-verdict-04` (Super Polymerization's
  "no responses") need engine primitives (requested); `gg-serpent-04` (Titaniklad, M7 Lite); `gg-serpent-05` (Chaos
  Angel's protection depends on its Synchro Materials, which a prepared board cannot reproduce); `gg-boarder-01` (a
  question about the opponent's options, not a position you play). The reasons are in `DROPPED_SPECS`.

Plus 4 Odion Fundamentals warm-ups (the Stage 1 seeds). Books: Odion Fundamentals, Dominus, Summon Negation, Verdict of
Anubis, Drillbeam, Divine Serpent, Inspector Boarder, Opening Hands, Hold Your Fire, Lethal, Side Decking.

Kept from V2: Elo ratings per skill (the Gotcha skills) and globally, SM-2-lite spaced repetition (10 min → 1/3/7/21
days), Daily Training (2 reviews · 2 at level · 1 harder · 1 lethal · 1 Dominus/Solemn/Verdict refresher), the mistake
library (`gotcha-<skill>` tags), the Their Turn Lab and the Lethal Lab.

## 5. Judge Trainer — 142 questions (`#/judge`, `src/judge/`)

117 multiple-choice rulings and 25 "can I respond?" drills over six topics (card text, chains & windows, Trap timing,
Odion's cards, Odion vs the meta, tournament procedure), three difficulties. Sessions of 10 (mixed / quiz / drills /
review) put due reviews first, then unseen questions, then the weakest. Every answer shows the explanation, the sources
and — for judge calls — both readings and the practical advice. Missed questions are scheduled for review; progress is
tracked per topic (mastered = last answer right and nothing due); answers feed the "Rules" competency rating.

"Can I respond?" drills show the real board with the declared action on it; for each listed card the learner answers
"can I activate it?" and "does it stop it?", then can try any response on the real table. 22 of 25 drills' answer
keys are proven on the engine by the tests (every `canActivate` against the legal moves, every `stopsIt` against the
outcome); 3 are text-only (Super Polymerization, the Damage Step, a three-link Mitsurugi chain).

## 6. Matchup Lab (`#/matchups`)

Per deck M1–M8 (Full / Lite badge, field share): identity, their lines step by step (tags, chain or not, your
answers, what they do if stopped, end board), their going-second plan, choke points with your answers, danger cards,
your plan going first (Set / hold / plan) and second, the side plan and their side-ins, sources.
**Practice their turn** (Full decks M1–M3): the opponent module's AI (`src/opponents/<deck>/`) plays from a hand
built around a chosen line's starters, on a board where you hold a chosen setup (Temple board / going second with hand
traps / Inspector Boarder lock), and you interrupt on their turn; a review lists what you stopped and what resolved.
Missing or failing modules degrade to a message (`src/tutorials/matchupPractice.ts`).

## 7. Checkride (`#/checkride`)

A 12-question rules quiz (2 per topic, pass 10), three gotcha drills of difficulty 2–3 with different skills (each must
grade good or optimal), and a best-of-3 against M1. The Bo3 is a Stage 3 hook: the duel/locals code calls
`registerCheckrideDuel({ label, start(report) })` (`src/progression/checkride.ts`) and reports the result. All three
unlock the **Locals-ready** badge.

## Tests

`yarn test` replays every engine gotcha solution (and alternative lines, and checks that every "illegal" option is
not offered), every Ground School / Academy table (start position reachable, best line optimal, alternatives graded as
the content says), every Core Line to its end board, the Judge bank answer keys (structure + engine verification of the
respond drills), the hand classifier, the Checkride composition and the Matchup practice boards.

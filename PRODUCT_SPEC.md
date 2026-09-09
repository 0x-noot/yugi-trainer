# Duel Flight School — Product Specification

> A local-first Yu-Gi-Oh! training simulator that takes a returning player from zero to
> confident IRL Lunalight play. Not a Master Duel clone: a *flight-school* program whose
> assistance fades as skill grows.

Status: **MVP implemented** (see `ROADMAP.md` for what is in/out). Sources: `docs/SOURCES.md`.

## 1. Product pillars

| Pillar | Purpose | MVP status |
|--------|---------|-----------|
| **Academy** | Structured lessons Stage 0 → 4 (orientation, reading cards, meet the Lunalights, summoning lab, first real combo) | Stages 0–4 shipped, with interactive exercises |
| **Puzzle Gym** | Chess-style 30–90 s tactical drills, adaptive, spaced-repetition | 30+ curated puzzles, daily training, ratings, mistake library |
| **Simulator / Checkrides** | Deterministic tabletop: Combo Lab (4 assistance levels), Opening Hand Lab, Interruption Lab, Lethal Lab | Shipped for the supported card subset; full duels are V2 |
| **IRL Co-Pilot** | Physical-card companion | V2 (state-entry UI exists as the Sandbox scenario editor foundation) |

## 2. The assistance ladder

`WATCH ME → DO IT WITH ME → HINTS → NO HINTS → OPPONENT INTERRUPTION → LOCALS`

Implemented as the `AssistanceLevel` enum used by every simulator mode:

| Level | Legal-move highlighting | Objective shown | Explain-Why | Pre-mistake warning | Opponent |
|-------|-------------------------|-----------------|-------------|---------------------|----------|
| 1 Watch Me / Do It With Me | exact next action highlighted | full step text | yes | yes | none |
| 2 Objective | none | "Find Yellow Marten" style objective | yes | yes | none |
| 3 Checkpoints | none | strategic checkpoints only | yes | no | none |
| 4 No Hints | none | none | after the attempt | no | none |
| 5 Interruption | none | none | after | no | scripted hand traps |
| 6 Locals | none | none | post-game log only | no | scripted, no trigger reminders |

## 3. Core design principles (binding)

1. **Concepts before scripts.** Every guided step can answer: What / Why / Resource / If interrupted / Alternative / Rule.
2. **Deterministic rules engine.** Legality is decided only by `src/engine`. No LLM is involved at runtime or in generating puzzle legality.
3. **Explicit effects.** Every supported card effect is TypeScript code. Card text is never parsed. Unsupported cards are stored and viewable, but the engine refuses to simulate them and says so.
4. **Never just "wrong".** Feedback is categorized: LEGALITY, RULE, STRATEGY, RESOURCE, INTERACTION, LETHAL, FOLLOW-UP. Answers are graded Optimal / Reasonable / Suboptimal / Illegal.
5. **Assistance fades.** No feature is locked behind grind; lessons unlock by demonstrated competence but can be skipped manually.
6. **Local-first.** All progress persists to IndexedDB. No backend.

## 4. Feature specification

### 4.1 Home
Cards: Continue Training, Daily Drills (~5 min; shows due reviews), Lethal Lab, Opening Hand Lab, Interruption Lab, Combo Lab, Full Simulator (V2 placeholder → Sandbox), IRL Co-Pilot (V2 placeholder), Deck / Card Library, Progress.

### 4.2 Academy (Stages 0–4 in MVP; 5–13 designed in `CURRICULUM.md`)
Lessons are data (`src/tutorials/lessons/*.ts`): ordered pages of prose blocks, callouts, card references, and interactive widgets:
- `zone-placement` (Stage 0): drag/tap cards to the correct zone on the playmat.
- `psct-highlight` (Stage 1): tap the colon / semicolon segments; identify condition, activation, resolution; hard vs soft once-per-turn.
- `card-role-quiz` (Stage 2): classify cards as starter / extender / interaction / resource / payoff.
- `summon-lab` (Stage 3): perform a Fusion, Xyz, Link, Pendulum Summon on a prepared board.
- `guided-combo` (Stage 4): the Gold Leo combo at Training Levels 1–4.

Completion of a lesson's exercises marks it done and feeds the Rules / Card Recognition competencies.

### 4.3 Puzzle Gym — see `PUZZLE_SYSTEM.md`.

### 4.4 Simulator modes
- **Combo Lab**: Gold Leo line at 4 assistance levels + Explain Why at every step. Undo, replay timeline, save scenario.
- **Opening Hand Lab**: seeded random legal 5-card hands from the current deck; hand classification quiz (starter / extender / interaction / brick) then free play with Reveal Best Line (engine-searched line library + heuristic evaluator). Tracks successful starts, dead hands, hints used, missed searches/triggers.
- **Interruption Lab**: known line + scripted opponent policy (Ash on first search, Imperm on first field monster, Droll after first search, Nibiru at the 5th summon, Fuwalos, Called by / Crossout on the user's side). User chooses continuation; feedback grades bait / pivot / stop.
- **Lethal Lab**: engine-backed "Is there lethal?" boards including false-lethal; post-solve report of total damage, cards used, alternative lethal, unnecessary actions.
- **Sandbox**: free tabletop with the default deck vs. an empty or static opponent board; scenario JSON save/load; the foundation for V2 full duels and IRL Co-Pilot.

### 4.5 Coaching system
`src/progression/coach.ts` maps engine events + scenario annotations into `CoachMessage { category, title, body }`. Categories: LEGALITY, RULE, STRATEGY, RESOURCE, INTERACTION, LETHAL, FOLLOW_UP. Every rejected action produces a LEGALITY message citing the rule.

### 4.6 Progression & analytics
Competencies (0–2000 Elo-like, start 1000): Rules, Card Recognition, Lunalight Engine, Fusion, Xyz, Link, Pendulum, Combo Execution, Playing Through Interaction, Going First, Going Second, Lethal Recognition, Resource Management, Side Decking, IRL Procedure; plus the 16 puzzle skill ratings. Dashboard shows hands practiced, starter recognition %, combo success %, avg hints, interruptions played through, missed triggers, illegal attempts, lethal found/missed, most-misplayed cards, concepts due for review. Badges: 10 Lethals Found, Ash Baiter, GY Apprentice, GY Master, Chain Apprentice, Played Through Nibiru, Locals Ready (V2).

### 4.7 Deck & card library
Card Library shows official text, stats, ROLE / WHAT IT WANTS / WHAT IT ENABLES / COMMON MISTAKE / IF INTERRUPTED / COMBINES WITH, engine support status. Deck Editor edits the user's list (count validation, F&L validation for known cards, 40–60 main / ≤15 extra / ≤15 side) and marks unsupported cards.

### 4.8 Rules Test Dashboard
`/dev/rules` runs the same regression scenarios that Vitest runs (`src/engine/checks/*.ts`) inside the browser and shows pass/fail with diffs.

### 4.9 Image provider abstraction
`src/cards/images.ts` exposes `getCardImageUrl(card): string | null`. Default provider returns `null` (text-only cards). A user can point it at a local folder / lawful URL template in Settings later. Core functionality never depends on images.

## 5. UX / visual direction
Dark moonlit palette (navy `#0b0d1a`, purple `#8b5cf6`, silver `#c9ccd6`), Cinzel display + Inter body, playmat-styled field (2 Extra Monster Zones, 5 Main Monster Zones, 5 Spell/Trap Zones, Field Zone, Pendulum Zones = leftmost/rightmost S/T zones per the 2021 update, GY, banished, Deck, Extra Deck). Cards are readable text-first tiles color-coded by card type (Effect: amber, Fusion: violet, Xyz: black/gold, Link: blue, Pendulum: green-amber split, Spell: teal, Trap: rose). Animations are short CSS transitions (moves to GY, banish, Fusion merge, chain highlighting, negation strike, LP pulse); speed settings: Off / Fast / Normal.

Responsive: desktop-first simulator (≥1024), tablet layout (≥768) stacks coach panel below, phone layout collapses the mat into a scrollable strip (IRL mode-ready).

## 6. Technical summary
React 18 + TypeScript + Vite + Tailwind + Zustand + Zod + Vitest + Playwright; PWA via vite-plugin-pwa; IndexedDB via idb-keyval. Layout:

```
src/
  engine/       pure, deterministic game engine (no React imports)
  cards/        card data, deck lists, roles & tutorial content per card
  tutorials/    Academy lessons + guided combo lines
  puzzles/      puzzle types, curated puzzles, templates, grading
  opponents/    scripted interruption policies
  progression/  ratings, spaced repetition, analytics, persistence
  ui/           React app
```

## 7. Ambiguities and scope risks identified in the brief

1. **Full Yu-Gi-Oh! rules** (Damage Step sub-steps, SEGOC across both players, missed-timing "when…you can", Extra Link, control changes) are enormous. MVP implements the subset in `RULES_SCOPE.md`; Locals mode will need a materially larger engine.
2. **Opponent archetypes**: real opponents (Snake-Eye, Ryzeal, Maliss…) require implementing those archetypes. V2 uses scripted "training opponents" with static boards and hand traps only.
3. **"Best line" for arbitrary opening hands** is a search problem. MVP uses a curated line library keyed by hand signature plus a bounded engine search for short lines; it never claims a unique best line.
4. **Copyright**: no card art. Names and official text are used for functionality; the Konami guide is paraphrased, not reproduced.
5. **Rulings** for edge cases (Xyz-material "leaves the field", missed timing, negated-effect activations) are marked in `RULES_SCOPE.md` with confidence levels.
6. **Side Decking / Locals procedure** puzzles are opinion-based; they are labeled "reasoning drill" and never graded as illegal.
7. **Heavy Polymerization** LP-loss timing and Extra-Deck-banish material are implemented but only exercised in going-second scenarios.

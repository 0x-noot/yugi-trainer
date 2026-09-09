# Puzzle System

## Puzzle types
```ts
type Puzzle =
  | ChoicePuzzle      // a displayed state + question + options graded Optimal/Reasonable/Suboptimal/Illegal/Wrong
  | InteractivePuzzle // an engine state + goal predicate + par; user plays on the mat; solution line stored and replayed in tests
```
Common metadata: `id`, `title`, `category` (23 categories from the brief), `book` (Puzzle Book section), `stars` 1–5, `rating` (≈500–1800), `skills[]` (skill ratings it feeds), `tags[]`, `estimatedSeconds`, `explanation` (WHY), `bestLine` (SHOW BEST LINE), `variants` (for spaced repetition: alternative seeds/hands).

All interactive puzzle states are constructed through the engine (`scenario()` builders) and each shipped solution is replayed by Vitest (`src/puzzles/curated.test.ts`) — a puzzle cannot ship if its solution is illegal. Generated puzzles come from deterministic templates (`src/puzzles/templates.ts`) seeded by the RNG and validated the same way at generation time.

## Grading
`Optimal` = full credit, `Reasonable` = partial credit (rating change ×0.5, never counted as a mistake), `Suboptimal` = small penalty + coach message, `Illegal`/`Wrong` = full penalty + mistake-library entry.

## Ratings
Global Puzzle Rating and 16 skill ratings use an Elo update: `K = 32`, expected score from the puzzle's rating. Adaptive selection targets puzzles within ±150 of the relevant skill rating.

## Spaced repetition
Failed puzzles are scheduled with SM-2-lite intervals (10 min → 1 day → 3 days → 7 days → 21 days). When due, the scheduler prefers a **variant** (different seed/hand) over the identical puzzle.

## Daily Training
Composer builds: 2 due reviews (if any) → 2 current-level → 1 harder (+150) → 1 lethal → 1 rules/chain. Session presets: Quick 3, 5 Minutes (≈7), 10 Minutes (≈14), Custom.

## Mistake Library
Mistake tags (e.g. `ash-first-opportunity`, `overextend-nibiru`, `forgot-kaleido-recovery`, `wrong-detach`, `missed-lethal`, `spent-tiger-early`) accumulate counts; clicking launches a targeted set filtered by tag.

## Puzzle → Simulator bridge
`progression/adaptive.ts` exposes `getWeaknesses()`; the Interruption Lab weights scenario selection toward weak skills, and mastered beginner drills are suppressed unless a review is due.

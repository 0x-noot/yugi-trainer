# Curriculum content: notes for the wiring agents

All curriculum content for V4 (Primite Traps) lives in `src/content/` as typed, pure data (no React, no engine
imports; `validate.ts` reads the engine card data to check names and quotes).
Import everything from `src/content/index.ts`.

| File | Export | What it is | Count |
|---|---|---|---|
| `types.ts` | all schemas | Boards, questions, scenarios, matchups, gotcha specs | — |
| `cardIndex.ts` | `CARD_INDEX`, `CardName`, `cardImageUrl` | Every card the engine knows (`src/cards/cardData.ts`), with passcode/type/stats/F&L status. **Generated** | 471 cards |
| `groundSchool.ts` | `GROUND_SCHOOL` | Returner Ground School modules (deck-agnostic; Primite Traps / meta examples) | 16 modules, 38 checks, 5 table scenarios |
| `deckAcademy.ts` | `DECK_CARDS`, `DECK_ACADEMY` | Card-by-card entries (the Primite Traps 70) and the Deck Academy stages (PRIMITE_PLAN §4 item 2) | 52 cards; 12 stages, 35 checks, 6 scenarios |
| `judgeBank.ts` | `JUDGE_BANK` | Judge Trainer: multiple choice + "can I respond?" drills | 110 (88 mc, 22 drills) |
| `matchups.ts` | `MATCHUPS` | M1–M8: identity, main lines as tagged steps, choke points, what to Set/hold, side plans, their side-ins | 8 decks, 24 lines, 159 line steps |
| `gotchaSpecs.ts` | `GOTCHA_SPECS` | Gotcha Gym puzzle specifications | 35 |
| `boards.ts` | `trapBoard` | Shared board builder (your going-first Bagooska board on their turn) | — |
| `validate.ts` | `validateContent`, `DECK_LIST`, `cardQuoteProblems` | Runtime consistency checks: ids, options, judge calls, every deck card has an Academy entry, every card named exists in the engine data, every card-text quote is in the official text | — |
| `content.test.ts` | — | `npx vitest run src/content` | 4 tests |

## V4 content at a glance (Stage 4, 2026-09-28)

- Judge bank by topic: psct 12, chains 10, trap-timing 8, deck 42, meta 31, tournament 7. By difficulty: 1 → 40,
  2 → 58, 3 → 12. Seven questions are judge calls (below). Every "can I respond?" drill is proven on the engine.
- Gotcha specs: 35 (hand traps 7, summon traps 6, hold 1, attack traps 3, targeted removal 5, Bagooska lock 3,
  what to Set 2, lethal 5, siding 3). Gym books: Primite Basics, Hand Traps, Summon Traps, Attack Traps, Targeted
  Removal, Bagooska Lock, Hold Your Fire, Opening Hands, Lethal, Side Decking.
- Deck Academy: 12 stages (PRIMITE_PLAN §4 item 2, in order), 35 checks, 6 tables, 52 card entries (every card of the
  Main/Extra/Side 70 by name).
- Matchups: 8 decks, 24 lines, 159 tagged steps, side plans from the Side 15.
- `sources.ts` holds shared sources: official card text quotes (`cardText`), the rulebook, Konami FAQ/QA ids, and
  `konamiDb(card, note, quote)` for Konami's OCG database card FAQ (e.g. `BAGOOSKA_UPKEEP`).

## Card names

- Every card name in the content is typed as `CardName` (= the keys of `CARD_INDEX` = the engine card data), so a typo,
  or a card the engine does not know, fails `tsc`. `validateContent` re-checks it at run time.
- `CARD_INDEX[name].passcode` is the official passcode (same id the app uses for `public/cards/<id>.jpg` and
  `https://images.ygoprodeck.com/images/cards/<id>.jpg`). Map names to engine card ids through it.
- Tokens are a separate `TokenName` type (`'Mech Beast Token' | 'Primal Being Token'`).
- To reference a new card: it must be in the engine card data first (`node scripts/build-card-data.mjs`), then run
  `python3 docs/content/gen_card_index.py`. Do not hand-edit `cardIndex.ts`.

## Schemas in one paragraph each

- **BoardSpec** (`types.ts`): `turnPlayer`, `phase`, `you`/`opp` (`PlayerSetup`: LP, known `hand` and/or
  `handHidden` count, `monsters` with zone/position/`trapMonster`/`summonedBy`/`summonedThisTurn`/`materials`,
  `spellTraps` with `faceUp`/`setThisTurn`, `fieldSpell`, `gy`, `banished`, `deck` = cards that must be in the Deck
  (fill the rest), `extra`, `restrictions`, `usedThisTurn`), optional open `chain`, free-text `note`. Zones are
  optional: pick any free zone when absent. `note` sometimes carries state the schema does not model; read it.
  `boards.ts` `trapBoard` builds your going-first Bagooska board on their turn.
  - Siding specs (`gg-side-*`) use `turn: 0` boards: "between games", no table needed.
- **TableScenario** (Ground School / Academy): `board` + optional `trigger` (the opponent's `DeclaredAction`) +
  `learnerTask` + optional `guidedSteps` (for fading assistance) + graded `expected` actions + `debrief`.
  Grades reuse the puzzle system's scale (`optimal | reasonable | suboptimal | wrong | illegal`).
- **CheckQuestion**: options with `correct` + per-option `why`; `multi: true` = pick all correct ones.
- **JudgeQuestion** = `JudgeMultipleChoice` (`kind: 'mc'`) or `JudgeRespondDrill` (`kind: 'respond'`: a board, a
  `declared` action, and `candidates` with `canActivate` = legal to activate in response now, and `stopsIt` = it
  actually stops/answers the action; e.g. Infinite Impermanence on a monster whose effect is already resolving from
  the hand is legal but does not stop it).
- **MatchupEntry**: `lines[]` of ordered `LineStep`s (`action`, `card`, `tags: InteractionKind[]`, `chainable`
  (false = inherent/not a chain link), `ssCount`, `answers[]` (your cards and how), `ifStopped`, `note`), their
  `endBoard` (monsters, Spells/Traps, `interruptions`), a `goingSecondPlan`, `chokePoints`, `goingFirst`
  (set/hold/plan), `goingSecond` (hand-trap targets, breakers, plan), `saveRemoval`, `sidePlan` (in/out counts balance
  and never exceed the copies in the Primite Traps 75: enforced by `validateContent`), `theirSideIns`, `dangerCards`.
  `fieldShare` = count/504 (the plan's §3 table); `topCutShare` = `meta_field.json` `share`.
- **GotchaSpec**: `board`, optional `opponentAction`, `prompt`, `answerMode` (`choose-one | choose-many |
  sequence`), graded `options`, one-line `solution`, `explanation`, `sources`. `skill` is a tag for the Gym's
  categories and spaced repetition.

## InteractionKind tags (what the opponent AIs emit)

The distinctions that decide which Primite Traps card can answer a step:

| Tag | Answered by |
|---|---|
| `search` | Ash Blossom; Droll & Lock Bird (after the first add) |
| `ssFromDeck` | Ash Blossom |
| `setFromDeck`, `placeFromDeck` | **Not** searches: Ash / Droll cannot touch them |
| `spellActivation`, `quickPlayActivation`, `fieldSpellActivation`, `ritualSpell`, `trapActivation` | Card activations. Nothing in the Main Deck negates a Spell/Trap card activation; answer what it produces (a Summon: Bottomless / Torrential; the monster: Imperm / Drillbeam). A Trap activation lets Paleozoic Olenoides jump out of your GY |
| `faceUpSpellTrapEffect` | Effect of an already face-up Spell/Trap (Mind Shuffle, Coulomb, Welcome Home, JJ, Alternator): Drillbeam can negate and banish the card (Magician of Dark Chaos stops the banish); a Set Imperm's column rider negates it |
| `monsterEffectOnField` | Infinite Impermanence (if the monster is still face-up at resolution), Effect Veiler, the Bagooska lock (the monster was in Defense Position when it activated) |
| `handEffect`, `gyEffect` | Not "on the field": Imperm, Veiler and the Bagooska lock cannot answer them; Called by the Grave / Crossout Designator can |
| `inherentSummon` (chainable: false) | No Summon negation in the deck: answer after it succeeds (Bottomless Trap Hole, Torrential Tribute) |
| `unrespondable` | Super Polymerization (no responses at all) |

## Rules the engine must get right for this content to be true

All are regression checks (`src/engine/checks/rulings.ts`, `primite.ts`, `engine.ts`):
1. Pendulum Monster Cards that would go from the field to the GY go face-up to the Extra Deck (destroyed, Tributed, used
   as material); detached Xyz Material and cards sent from the hand/Deck go to the GY.
2. Lordly Lode's restriction binds only its player and only activated effects of Special Summoned monsters on the field;
   continuous effects (the Bagooska lock) still apply. Its +300 counts Normal Monsters with different names in your GY.
3. "When a monster is Summoned" Traps: only after a successful Summon; never after a negated one; Bottomless only on the
   opponent's 1500+ ATK monsters. "When an attack is declared" Traps: only at the declaration.
4. Ring of Destruction: opponent's turn only; the target's ATK ≤ their LP; you take its original ATK, then they take
   the damage you took; 1 per turn.
5. Storming Mirror Force: Extra Deck monsters return to the Extra Deck.
6. Bagooska: Defense Position only; negates activated effects of monsters that were in Defense Position when activated
   (continuous: gets through "unaffected by activated effects"). Its Standby Phase detach is **not an effect** (Konami
   OCG database, card FAQ 補足情報 2021-04-28): no Chain Block, cannot be negated, so the lock does not stop it.
7. Eldlich sends to the GY (not destroy); its return is +1000 and "cannot be destroyed by card effects" until the end
   of the opponent's turn. Sending a Call of the Haunted destroys the monster it holds.
8. Paleozoic Olenoides: once per Chain, when any Trap Card is activated; as a monster it is a Normal Monster, not a Trap,
   unaffected by monster effects, banished when it leaves.
9. Divine Arsenal AA-ZEUS: its alternative Summon needs any Xyz Monster (either player's) to have battled this turn.
10. Mask of Restrict: no Tributes of any kind (costs, Tribute Summons, Ritual Tributes from hand, field or Deck, Nibiru).
11. Book of Moon: face-down, effects applied to it end, materials stay attached.

## Judge calls (marked `judgeCall: true` with both readings)

| Question | Topic | Engine reading |
|---|---|---|
| `jb-chain-06` | Torrential / Bottomless after a Summon made mid-Chain when another link resolved later | missed timing (conservative) |
| `jb-deck-17` | Flip Summoning a monster the same turn Book of Moon flipped it | not allowed |
| `jb-deck-27` | Paleozoic Olenoides' GY effect: optional or mandatory (the TCG print omits "you can") | optional (OCG text) |
| `jb-deck-28` | Mask of Restrict vs Light and Darkness Ritual banishing from the GY "instead of" Tributing | allowed |
| `jb-deck-33` | Primite Roar's battle protection: only monsters you control when it resolves, or also later ones | only those you control |
| `jb-deck-34` | Ash Blossom on Primite Roar when its Summon from the Deck cannot happen | Ash can be chained |
| `jb-deck-40` | Daigusto Emeral's shuffle when a target left the GY | the rest are shuffled, no draw |

Engine-only judge calls (RULES_SCOPE §4): Mask of Restrict vs Tributes from the Deck (refused); a face-down Bagooska's
upkeep (none).

**Not a judge call (sourced in V4 Stage 4):** Bagooska's Standby Phase detach in Defense Position. Konami's OCG
database says the upkeep is not an effect; `jb-deck-20` / `jb-deck-20b` teach it with `BAGOOSKA_UPKEEP`.

## Where the content corrects the player guide (`PRIMITE_TRAPS.md`)

The guide was updated in place; the app and the guide now agree (details in `docs/QA_LOG.md`, V4 sections):
- Primite Roar protects only the declared-name monsters you control (Stage 1); the Arc Pendulums from Lode / Roar arrive
  in Defense Position and cannot attack that turn: the going-second turn attacks with a Rank 7 + a Normal Summon
  (Stage 2); Lode → Roar order (Roar needs an empty field) (Stage 4).
- Bagooska: "the lock only hurts them" rewritten; the Standby upkeep is not an effect (Stage 4).
- Ring of Destruction: you take damage first, then they take the same (Stage 4).
- AA-ZEUS: any Xyz Monster that battled, not "one of yours that attacked" (Stage 4).
- Paleozoic Olenoides: any Trap Card activation, either player (Stage 4).
- Dark Ruler No More negates, it doesn't destroy; after it resolves they take no damage that turn (Stages 2, 4).

## Side plans

Side plans are suggestions derived from each map's weaknesses and the Primite Traps Side 15 (the guide gives none per
matchup): Mask of Restrict vs the Ritual decks (M1, M5), Effect Veiler / Nibiru / Mulcharmys vs the combo decks (M2, M3,
M6–M8), D.D. Crow vs GY-heavy decks (M1, M7, M8), Mystical Space Typhoon / Galaxy Cyclone vs Sky Striker's Spells (M4),
Swords of Revealing Light vs M5. Usual cuts: Nibiru, Call of the Haunted, Magic Cylinder, Ring of Destruction.
They are balanced 1-for-1, only use cards in the
Side 15, and are editable in the Locals Simulator.

## Sources used

- The list and guide: `ygo-meta-breaker/deliverables/collection_deck/primite_traps.json`, `collection.json`,
  `PRIMITE_TRAPS.md`.
- Official texts `data/tagged.json`; F&L `data/konami_tcg_list_2026-09-21.json`; rulebook `data/rulebook_v10.txt`
  (v10 predates Master Rule 2020; zone rules follow `data/rules_digest.md`).
- Konami OCG database card FAQ (補足情報) for Number 41: Bagooska (cid 13163, 2021-04-28).
- Meta maps `work/meta/M1_map.md`…`M8_map.md` incl. verifier corrections; shares `data/meta_field.json`.
- Konami FAQ/QA ids as cited in `work/v2/triage_b.md` and red-team reports (`S1_rt_a.md`, `S2_notes_real.md`).

## Checks

```
npx tsc --noEmit -p .          # whole project; src/content adds 0 errors
npx vitest run src/content     # validateContent() must return []
```

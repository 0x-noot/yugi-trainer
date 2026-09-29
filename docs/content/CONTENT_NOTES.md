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
| `judgeBank.ts` | `JUDGE_BANK` | Judge Trainer: multiple choice + "can I respond?" drills | 142 (117 mc, 25 drills) |
| `matchups.ts` | `MATCHUPS` | M1–M8: identity, main lines as tagged steps, choke points, what to Set/hold, side plans, their side-ins | 8 decks, 24 lines, 159 line steps |
| `gotchaSpecs.ts` | `GOTCHA_SPECS` | Gotcha Gym puzzle specifications | 48 |
| `boards.ts` | `trapBoard` | Shared board builder (your going-first Bagooska board on their turn) | — |
| `validate.ts` | `validateContent`, `DECK_LIST`, `cardQuoteProblems` | Runtime consistency checks: ids, options, judge calls, every deck card has an Academy entry, every card named exists in the engine data, every card-text quote is in the official text | — |
| `content.test.ts` | — | `npx vitest run src/content` | 4 tests |

> The sections below this line still describe the V3 judge bank, matchups and gotcha specs (Curriculum B's files);
> they are refreshed by Curriculum B / Stage 4.

Judge bank by topic: psct 15, chains 21, trap-timing 13, odion 30, meta 55, tournament 8.
By difficulty: 1 → 46, 2 → 68, 3 → 28.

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
  `handHidden` count, `monsters` with zone/position/`trapMonster`/`summonedBy`/`summonedThisTurn`, `spellTraps`
  with `faceUp`/`setThisTurn`, `fieldSpell`, `gy`, `banished`, `deck` = cards that must be in the Deck (fill the rest),
  `extra`, `restrictions`, `usedThisTurn`), optional open `chain`, free-text `note`. Zones are optional: pick any
  free zone when absent. `note` sometimes carries state the schema does not model (e.g. "Set by Apophis the
  Serpent: can be activated this turn", "they declined EPP's GY trigger"); read it.
  - Siding specs (`gg-side-*`) use `turn: 0` boards: "between games", no table needed.
- **TableScenario** (Ground School / Academy): `board` + optional `trigger` (the opponent's `DeclaredAction`) +
  `learnerTask` + optional `guidedSteps` (for fading assistance) + graded `expected` actions + `debrief`.
  Grades reuse the puzzle system's scale (`optimal | reasonable | suboptimal | wrong | illegal`).
- **CheckQuestion**: options with `correct` + per-option `why`; `multi: true` = pick all correct ones.
- **JudgeQuestion** = `JudgeMultipleChoice` (`kind: 'mc'`) or `JudgeRespondDrill` (`kind: 'respond'`: a board, a
  `declared` action, and `candidates` with `canActivate` = legal to activate in response now, and `stopsIt` = it
  actually stops/answers the action; e.g. flipping Apophis in response to Harpie's is legal but does not stop it).
- **MatchupEntry**: `lines[]` of ordered `LineStep`s (`action`, `card`, `tags: InteractionKind[]`, `chainable`
  (false = inherent/not a chain link), `ssCount`, `odionAnswers[]`, `ifStopped`, `note`), their `endBoard`
  (monsters, Spells/Traps, `interruptions`), a `goingSecondPlan`, `chokePoints`, `odionGoingFirst`
  (set/hold/plan), `odionGoingSecond`, `sidePlan` (in/out counts balance and never exceed the copies in the
  75: enforced by `validateContent`), `theirSideIns`, `dangerCards`. `fieldShare` = count/504 (the plan's §3
  table); `topCutShare` = `meta_field.json` `share`.
- **GotchaSpec**: `board`, optional `opponentAction`, `prompt`, `answerMode` (`choose-one | choose-many |
  sequence`), graded `options`, one-line `solution`, `explanation`, `sources`. Maps directly onto the existing
  `ChoicePuzzle` (options → `ChoiceOption{text, grade, why}`, `choose-many` → `multi`). `skill` is a tag for the
  Gym's categories/spaced repetition.

## InteractionKind tags (what the opponent AIs should emit)

The distinctions that decide which Odion card can answer a step:

| Tag | Answered by |
|---|---|
| `search` | Dominus Purge, Ash Blossom (Droll only after an earlier add) |
| `ssFromDeck` | Ash Blossom, Dominus Impulse (any Special Summon effect) |
| `setFromDeck`, `placeFromDeck` | **Not** searches: Ash / Droll / Dominus Purge cannot touch them |
| `spellActivation`, `quickPlayActivation`, `fieldSpellActivation`, `ritualSpell`, `trapActivation` | Card activations: Verdict of Anubis (opponent's Spell/Trap Card), Solemn Warning if it includes a Special Summon |
| `faceUpSpellTrapEffect` | Effect of an already face-up Spell/Trap (Mind Shuffle's search/swap, Coulomb, Welcome Home, JJ, Alternator). **Not** a card activation: Verdict and Solemn Warning cannot answer it; Dominus cards can |
| `monsterEffectOnField` | Songs of the Dominators, Infinite Impermanence (if the monster is still face-up at resolution), Solemn Warning if it includes a Special Summon |
| `handEffect`, `gyEffect` | Not "on the field": Songs cannot answer them. Blocked by Inspector Boarder when over the count |
| `inherentSummon` (chainable: false) | Only summon negation (Solemn Warning / Judgment) |
| `unrespondable` | Super Polymerization (no responses at all); Magical Meltdown makes Fusion *activations* un-negatable (Dominus still negates the *effect*: QA 23472) |

## Rules the engine must get right for this content to be true

(For the engine / opponent agents; I did not touch their folders.)

1. Dominus from-hand drawbacks are persistent player restrictions and apply even if the Dominus is negated
   (Konami FAQ 20555 on Dominus Impulse). Purge: DARK/WATER/FIRE; Impulse: LIGHT/EARTH/WIND; Songs: hand/GY/banished
   monster effects until the end of the next turn. They block *activations* only (Inspector Boarder's lock is
   continuous and keeps working).
2. Dominus Purge/Impulse "from hand" need the opponent to control a card; Songs "from hand" needs no monsters in
   your GY (Apophis Traps in the GY are Traps). Infinite Impermanence from hand needs you to control no cards: a
   Dominus activated from hand earlier in the same chain is on your field and blocks it.
3. Solemn Warning answers: a Summon (incl. inherent), or a Spell/Trap **Card** activation / **monster effect** that
   includes a Special Summon. Not effects of face-up Spells/Traps. Summons performed during a resolving effect
   (Ritual Summon inside the Ritual Spell) cannot be summon-negated (M5 map choke 4; QA 16986 for effect Tribute
   Summons at CL2+).
4. Verdict of Anubis: opponent's Spell/Trap **Card** activation, 3+ *other* Spells/Traps you control (Field Spell and
   face-down cards count), wipe only if you control "Temple of the Kings" (Treasures in the Field Zone), burn =
   half the total **original** ATK of monsters actually destroyed. The wipe does not target.
5. Divine Serpent Apophis: destroy trigger on any Trap **Card** activation by either player, once per turn, not in
   the Damage Step, targets, activates after the chain. Its procedure summon (Tribute 2 Apophis monsters) is
   inherent (your Main Phase).
6. Primite Lordly Lode's restriction binds only its controller, for all their Special Summoned monsters' effects for
   the rest of the turn (incl. monsters summoned later that turn).
7. Inspector Boarder: counts monster card **types** on the field (Ritual, Fusion, Synchro, Xyz, Pendulum, Link), per
   player, counting only activations made while it is face-up, negated ones included. Summons by procedure and
   Synchro hand-material clauses are not activations.
8. Pot of Prosperity halves all damage the opponent takes for the rest of the turn; Pot of Extravagance only at the
   start of Main Phase 1; both forbid further card-effect draws that turn.
9. Artifact Lancea ("neither player can banish") also prevents paying banish **costs** (research: under Chaos Hunter,
   "Aiwass's banish-search, Reminiscent's cost and Swamp are now illegal"). Retaliating "C"'s banish-instead also
   prevents send-to-GY costs (QA 6878: Diabellstar's procedure). Note: the M4 map's verifier says F&V's Extra Deck
   send can still be paid under banish replacement, which conflicts with QA 14540 / QA 6878; no content relies on
   that M4 claim.
10. Kewl Tune Loudness War protects the *other* Tuners from destruction by card effects (Verdict's wipe skips them).
    Chaos Angel (LIGHT material) makes their Synchros unaffected by your *monster* effects only. Titaniklad is
    unaffected by activated effects of other monsters Special Summoned from the Extra Deck on the turn it was
    Fusion Summoned. Kewl Tune B2B / Fydraulis Harmonia only react to your monster effects.
11. Trap monsters (Apophis): Normal Monsters on the field, also still Trap cards; Trap cards again in the GY/hand.
    The plan (§5) counts them as Continuous Traps where applicable; see judge calls 1–3 below.

## Judge calls (marked `judgeCall: true` with both readings)

1. **Two Apophis the Serpent in one turn?** "Each effect once per turn" probably covers the activation's
   Special Summon → one Serpent per turn. (`ODION_CARDS` Apophis the Serpent; `jb-trap-13`)
2. **Apophis the Swamp Deity's count**: does a face-up Apophis the Serpent monster count as an "other Continuous
   Trap you control"? (Player guide and plan: yes.) Face-down Set Continuous Traps? (Don't count them.)
   (`ODION_CARDS` Swamp Deity; `jb-odion-27`)
3. **Verdict of Anubis's count**: do Apophis monsters in the Monster Zone count as Spells/Traps you control?
   (Player guide: yes.) (`ODION_CARDS` Verdict; `jb-odion-28`)
4. **Dominus from hand vs a lone Normal Spell**: does the Spell being activated count as "your opponent controls a
   card"? Rulebook places it face-up on the field → most likely yes. (`jb-trap-06`)
5. **Verdict's "then" wipe when the negated card cannot be destroyed** (Magician of Dark Chaos protection).
   (`jb-odion-29`)
6. **Songs vs a monster that Tributed itself as the cost** (Sky Striker Ace = Zero, Raye, Kewl Tune Remix).
   (`jb-meta-26`; matchup text avoids relying on it)
7. **Songs vs Black Chaos's banish** (negating an effect of an "unaffected" monster). (`jb-meta-27`)
8. **Harpie's Feather Duster vs a trap monster** in the Monster Zone (moot with The Man with the Mark + Temple).
   (`jb-meta-28`)
9. **Drillbeam on Mirrorjade**: does the End Phase nuke still trigger after "negate, and if you do, banish"?
   Assume yes. (`jb-meta-29`)
10. **Solemn Warning vs Kewl Tune Synchro** ("then immediately after this effect resolves, Synchro Summon"): does the
    card "include an effect that Special Summons"? (`jb-meta-30`)

Content that depends on these always gives the safe practical advice (and the gotcha specs avoid them).

## Where the content corrects the player guide (LEARN_THIS_FIRST.md)

Please update the guide (or accept these as the curriculum's more precise versions):

- "Dominus Purge from your hand is free for you": it switches off your **Ash Blossom** (FIRE, 3 in the Main
  Deck), **Evolzar Lars** (FIRE) and your DARK Extra Deck effects (TY-PHON's bounce, Time Thief Redoer, S:P Little
  Knight, I:P Masquerena). The EARTH core is untouched. The curriculum says "nearly free; costs your Ashes".
- "Primite Lordly Lode's summon stops *all* Special Summoned monsters' effects that turn, including yours": the text
  says "**you** cannot activate…", so it binds only the Lode player (all of *their* Special Summoned monsters).
- "Inspector Boarder: nobody can activate more monster effects than there are Extra-Deck-type monsters": it counts
  monster card **types** (two Synchros = 1), and Ritual counts too.
- "Divine Serpent's punish: every Trap activation … destroy 1 of their cards": it **targets**, is once per turn, and
  does not work in the Damage Step.
- "A trap monster is still a Trap card, so it can be counted … as either": kept as the working reading but flagged
  as a judge call for Verdict's and the Swamp Deity's counts.

## Side plans

Side plans are suggestions derived from each map's weaknesses and the Odion side deck (the guide gives none per
matchup). They are balanced 1-for-1 and marked as editable in the Locals Simulator. Pot of Extravagance ×2 is the
usual first cut.

## Sources used

- Player guide `ygo-meta-breaker/deliverables/odion/LEARN_THIS_FIRST.md`; list `work/redteam/ODION_real.json`.
- Official texts `data/tagged.json`; F&L `data/konami_tcg_list_2026-09-21.json`; rulebook `data/rulebook_v10.txt`
  (note: v10 predates Master Rule 2020; zone rules follow `data/rules_digest.md`).
- Meta maps `work/meta/M1_map.md`…`M8_map.md` incl. verifier corrections; shares `data/meta_field.json`.
- Konami FAQ/QA ids as cited in `work/v2/triage_b.md` and red-team reports (`S1_rt_a.md`, `S2_notes_real.md`):
  FAQ 8230, 9454, 10962, 11105, 13293, 20555, 23014; QA 6878, 8449, 13037, 16178, 16986, 21194, 23472.
- The red-team reports contain no Odion-specific rulings (the list was added after them); Odion rulings come from
  card text, the rulebook, and those general FAQ/QA rulings.

## Checks

```
npx tsc --noEmit -p .          # whole project; src/content adds 0 errors
npx vitest run src/content     # validateContent() must return []
```

## Corrections made while wiring (Stage 2 curriculum agent)

The engine checks every table exercise, gotcha spec and "can I respond?" answer key (CURRICULUM.md, Tests); these
content fixes came out of that:

- `gg-iw-06`: Solemn Warning and Verdict of Anubis against Welcome Home's effect are now graded **illegal** (they cannot
  be activated at all against an effect of a face-up Spell), not "wrong".
- `jb-resp-25`: Retaliating "C" can be activated in response to Light and Darkness Ritual but does **not** stop the
  Ritual Summon (`stopsIt: false`).
- Elfnote Regina is Level 6 (M3 opponent agent): M3 Line 2 is now "Regina + a second Elfnote card" (Regina Special
  Summons herself from the hand, paying the other card); `gs-ht-table`, `gg-iw-06`, `gg-songs-01` and `jb-resp-19` show
  Regina as Special Summoned.

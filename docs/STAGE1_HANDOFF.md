# Stage 1 handoff — engine + data (Duel Flight School V4: Primite Traps)

Everything a Stage 2/3/4 agent needs to build on the engine without editing shared files. Contract: `docs/PRIMITE_PLAN.md`.
Engine scope and judge calls: `RULES_SCOPE.md`. Per-card status: `docs/DECKLIST.md` and the Library (`#/library`).
History: V3 (Odion) is preserved in git (tag `odion-v3`); this file replaces its Odion specifics.

`yarn typecheck`, `yarn test` (201 rule checks + puzzle/curriculum tests + a random-play fuzz) and `yarn build` pass.

---

## 1. Card data

| What | Where |
|---|---|
| Generator | `node scripts/build-card-data.mjs` (reads `~/ygo-meta-breaker` or `$YGO_DATA`) → `src/cards/cardData.ts`, `src/cards/deckData.ts` |
| Inputs | `deliverables/collection_deck/primite_traps.json` (the deck), `deliverables/collection_deck/collection.json` (owned cards), `data/meta_field.json` + `work/meta/M*_map.md` §2 (M1–M8 + rebuilds), `data/tagged.json` (legal pool) with `data/raw/cardinfo.json` as the fallback for owned cards outside the pool, the 2026-09-21 F&L |
| Images | `node scripts/fetch-card-images.mjs [--prune]` → `public/cards/<passcode>.jpg`, `public/art/<passcode>.jpg` (sequential, polite, skips existing). **Not yet run for the new cards — see §9.** Images of cards no longer in the data were pruned |
| Cards | 473: the Primite Traps 52 distinct cards (Main 40 / Extra 15 / Side 15), every card of the player's collection (269), every card of the M1–M8 representative lists and their map §2 rebuilds, common staples, 2 engine Tokens |
| Card ids | kebab-case slug of the name: `odd-eyes-arc-pendulum-dragon`, `primite-lordly-lode`, `sp-little-knight`, `ip-masquerena`, `dd-crow`, `raiders-knight` … |
| `CardData` extras | `materials`, `mentions`, `trapMonster` (+ `notTrap` set at run time for Paleozoic), `banStatus` (2026-09-21), `decks` (`primite`, `owned`, `M1`..`M8`, `M3-alt`…, `staple`, `token`), `abilities`, `monsterKind` includes `synchro`/`ritual`/`token`; `textSource` `S14` (legal pool) or `S14-dump` (full dump) |
| Helpers | `getCard`, `hasCard`, `findCardByName`, `inArchetype(name, 'Primite')`, `mentions(card, …)`, `limitOf`, `isExtraDeckCard` (`src/cards/index.ts`) |
| Decks | `src/cards/decks.ts`: `DEFAULT_DECK` = `PRIMITE_TRAPS_DECK`; `COLLECTION` (card id → copies owned), `ownedCount(id)`, `overOwned(list)` (cards a list uses more copies of than owned, Main+Extra+Side); `META_DECKS` (`id` M1..M8, `name`, `share`, `weight`, `fidelity`, `deck`, `representativeList`), `metaDeck(id)`. `ODION_DECK` / `ODION_UPGRADES` are gone |
| Library content | `src/cards/content.ts`: ROLE / WANTS / ENABLES / MISTAKE / IF INTERRUPTED / COMBOS for every Primite Traps card |
| Engine support | each card module declares it with `setSupport(id, 'full' \| 'partial' \| 'data-only', notes)`; read it with `cardSupport(id)` (`src/engine/effects/registry.ts`). Owned cards outside the deck are `data-only` unless a module implements them |

## 2. Registering a card (no shared switch)

Put a module in **your own folder**; it registers itself when imported:

- Primite Traps: `src/engine/effects/primite/*.ts` (`engine.ts` Lode/Roar/Drillbeam, `monsters.ts` Arc Pendulum/Eldlich,
  `paleozoic.ts`, `extra.ts`) · generic staples: `src/engine/effects/generic/*.ts` (`handtraps`, `counters`, `staples`,
  `extra`, `dominus`, `traps`, `spells`)
- **Stage 2 opponents: `src/engine/effects/opp/<deck>/index.ts`** — every `opp/*/index.ts` is imported automatically
  (`import.meta.glob` in `src/engine/effects/oppModules.ts`). Import your other files from that `index.ts`.

```ts
import { register, setSupport, type EffectDef } from '../../types';           // from effects/opp/<deck>/
import { addFromDeck, targetFrom, destroyBy, canAffect, hasTarget, opts, declareName, allMonsterNames } from '../../helpers';
import { rememberTarget, sameTarget } from '../../generic/handtraps';
import { specialSummon, negateLink, summonResponse, attackDeclaration } from '../../../commands';
import { registerContinuous, registerSummonCondition, addTimedMod, registerStateHook } from '../../../continuous';
import { registerProcedure, registerFusion, registerSynchro, registerXyz, registerLink, registerTributeRule, performRitualSummon, performFusionSummon } from '../../../summon';
import { registerDelayed } from '../../registry';

const search: EffectDef = {
  id: 'm1-griffoh-discard',               // globally unique: prefix with your deck id
  cardId: 'griffoh',
  label: 'Discard this card: Set "Mind Shuffle" from your Deck',   // shown to the player; scripts/AIs match on it
  kind: 'quick',                          // ignition | trigger | quick | spell | trap | pendulum
  from: ['hand'],                         // hand | field | set | gy | banished | extra | pzone | deck
  opt: 'hard',                            // hard ("You can only use this effect of X once per turn") | soft ("Once per turn:") | none
  tags: ['setFromDeck'],                  // what the effect INCLUDES — hand traps / Dominus / Solemn read these
  speed: 2,
  condition: (s, card, player) => true,   // activation legality beyond the engine's own rules
  activate: (ctx) => { /* costs + targets (paid even if negated) */ },
  resolve: (ctx) => { /* the effect */ },
  rule: 'One-line teaching note (Library / explain panel)',
};
register([search]);
setSupport('griffoh', 'full');
```

**EffectDef essentials**
- `kind: 'spell' | 'trap'` = activating the CARD (from hand or Set; the engine places it, handles "only 1 per turn"
  via `oncePerTurnCard`, sends Normal/Quick-Play/Ritual Spells and Normal/Counter Traps to the GY after resolving —
  unless the Chain Link sets `link.data.remainOnField = true`, "it remains on the field", Swords of Revealing Light).
  Effects of face-up Spells/Traps are `ignition`/`quick`/`trigger` with `from: ['field']`.
- Triggers: `trigger: (event, card, s) => boolean` over `GameEvent`s (`summon`, `toGY`, `destroy`, `banished`,
  `toHand`, `toExtra`, `activate`, `phase`, `damageStep`, `summonNegated`, `set`…). `mandatory: true` for "must". `armed: true`
  for "if/when a card is activated" triggers chained right after that activation (Paleozoic Olenoides' GY effect).
  **`ctx.batch` (the triggering events) is only available in `activate`** — copy what you need into `ctx.data`.
- Hand-activated Traps: `from: ['set', 'hand']` and check `card.loc.zone === 'hand'` in `condition`; apply drawbacks
  in `activate` when `ctx.link.fromZone === 'hand'` (see `generic/dominus.ts`).
- **"When a monster is Summoned"**: `condition: (s) => summonResponse(s) !== null` (`{ uids, player, kind }` of the last
  successful Summon while the game is still at that moment — RULES_SCOPE §2). Negated Summons and Sets never count.
- **"When an (opponent's) monster declares an attack"**: `attackDeclaration(s)` (`{ attacker, target }` or null).
  "Negate the attack" = `s.battle = null` in `resolve` (see `generic/traps.ts` Magic Cylinder).
- `negatesSummon: true` lets a Counter Trap be used in the Summon-negation window (see `generic/counters.ts`).
- `setTurnActivation` = the card's own permission to be activated the turn it was Set (Solemn Accusation).
- Monster effects are subject to player restrictions automatically (Dominus attribute locks, Lordly Lode's "Special
  Summoned monsters on the field", TY-PHON, The Black Goat Laughs, Called by the Grave / Crossout negation).
- Declare-a-name prompts: `declareName(ctx, title, preferred, all, [groupPreferred, groupOther])` lists the names that
  make sense first and every legal name after (`allNormalMonsterNames()`, `allMonsterNames()`).

**Ctx** (`effects/types.ts`): `ctx.s` (mutable state inside the command), `ctx.player`, `ctx.card`, `ctx.link`
(`targets`, `data`, `tags`, `fromZone`, `cardActivation`, `monsterEffect`), `ctx.data` (persists from activate to
resolve), `ctx.choose(title, options, { player? })`, `ctx.chooseMany(title, options, min, max)`,
`ctx.chooseZone({ fromExtra, needsLink })`. Every decision must go through `choose` (deterministic re-execution);
throw `IllegalChoice` for impossible choices.

**Helpers** (`effects/helpers.ts`): `addFromDeck` (search; honors Droll), `addFromZone`, `sendFromDeckToGY`,
`discard`, `reveal`, `setFromDeck` / `setCard` (`canActivateThisTurn`), `targetFrom` (filters untargetable cards) +
`rememberTarget`/`sameTarget` (is it still "that card"?), `canAffect` (immunity), `destroyBy` (protections + immunity),
`negateCardEffects`, `changeToFaceDown` / `canBeFaceDown` (Book of Moon, Castel), `hasTarget`, `turnStart(s)` (first
event of this turn), `declareName`, filters `named`, `inArch`, `mentioning`, `and`/`or`/`not`.
Commands helpers (`commands.ts`): `specialSummon(ctx, uid, { position | choosePosition, faceDown, negate, kind, player, zone })`,
`summonSelfAsTrapMonster(ctx)`, `payLP(ctx, n)` / `canPayLP`, `negateLink(s, linkId, by, 'activation' | 'effect')`,
`negateSummon(s, by)`, `linkBelow(ctx)`, `summonResponse(s)`, `attackDeclaration(s)`. Counter Trap helper:
`negateAndDestroy` (`generic/counters.ts`).
State (`state.ts`): `currentName`, `levelOf`, `attributeOf`, `raceOf`, `originalAtk`, `currentAtk`, `isNormalMonsterNow`,
`isTrapNow`, `controlsNamed`, `spellTrapsControlled`, `destroy`, `toGY` (Pendulum rule built in; returns `'extra'`),
`banish`, `toHand`, `toDeck`, `draw(s, p, n)`, `inflictDamage`, `lpChange`, `faceUpExtraCount(s, p)`,
`pendulumToExtra(s, uid)`, `cannotTribute(s, p)`.

**Continuous effects** (`registerContinuous`, `continuous.ts`): `where` ('field' | 'monsterZone' | 'spellTrapZone' |
'fieldZone' | 'gy' …), `active`, and any of `nameOf`, `atkMod`, `defMod`, `cannotBeDestroyed`, `cannotBeTargeted`,
`unaffected` (receives `SourceInfo` with `player`, `activated`, `targets`, `monsterEffect`, `cardType`),
`forbidActivation`, `forbidSummon`, `forbidAttack`, `forbidTribute` (Mask of Restrict), `allowSetTurnActivation`,
`onActivation`, `negateAtResolution`, `noBattleDestruction`, `stateEffect`.
- Timed modifiers on one card: `addTimedMod(s, card, { atk?, def?, noEffectDestroy?, noBattleDestroy?, untilTurn })`.
- Rule hooks that run whether or not a card is on the field: `registerStateHook(id, (s) => …)` (Call of the Haunted).
- Player restrictions: `registerRestriction({ id, forbidSummon(s, p, cardId, kind, r, from?), forbidActivation, forbidAttack })`
  + `addRestriction(s, player, id, { data })`.

**Summons**
- Materials: `registerFusion(id, { text, min, max, check })`, `registerSynchro(…)`, `registerXyz`, `registerLink`.
  Without a registration the printed material line is parsed for common patterns.
- Xyz Summons take `position: 'attack' | 'defense'` (`legalMoves` lists an extra "… in Defense Position" move per combo,
  after the Attack Position one).
- Procedures ("Must be Special Summoned by…", Nomi, alternative Xyz — AA-ZEUS): `registerProcedure([{ id, cardId, label,
  from, kind, oncePerTurn?, condition(s, p, uid), perform(ctx) → { zone?, position?, materials? } }])`. Costs go in `perform`.
  The engine places the monster and opens the Summon-negation window (Solemn Warning works). Black Chaos goes here.
- Printed conditions: `registerSummonCondition(id, (s, p, id, kind, byEffect) => reason | null)`.
- Ritual Spells: `performRitualSummon(ctx, { ritual, mode: 'atLeast', tribute: { hand: true, field: true }, gyBanish: true, effectCard })`
  (Mask of Restrict removes the hand/field Tributes automatically).
- Fusion Spells: `performFusionSummon(ctx, { sources, mode, filter, effectCard, label })`.
- Tribute rules: `registerTributeRule(id, { count, from: 'either', fieldFor, noSet, check })`. A Tribute as a COST under
  Mask of Restrict makes the whole action illegal (`toGY` with `asMaterial: 'tribute'` throws outside a resolution): opponent
  effects that Tribute as a cost should also check `cannotTribute(s, p)` in `condition` so the AI does not try.
- "A monster that used this card as material…": `registerMaterialHook(id, (s, hostUid, kind) => …)`.
- End Phase actions: `registerDelayed('my-action', (s, d) => …)` then `s.delayed.push({ kind: 'endPhase', action: 'my-action', uid, player, turn })`
  (a future `turn` works: Swords of Revealing Light, Raider's Knight).
- `CardInstance.lastSummonKind` survives leaving the field ("If this Xyz Summoned card is sent to the GY").

## 3. Windows, turn flow and the AI

- Priority windows: `response`, `trigger` (SEGOC), `attack`, `summon` (Summon negation, only opened if the opponent can
  negate), `quick` (open-state priority for the NON-turn player after a Summon, a resolved Chain, entering Battle/Main
  2/End Phase — opened only if they have a legal activation). This is how the user responds on the AI's turn (Torrential
  / Bottomless after their Summon, Storming Mirror Force / Magic Cylinder at their attack) and the AI on the user's turn.
  `legalMoves(s, p)` returns activations + a `pass` move in any window.
- The UI driver `settle(state, policy, { autoPassQuick })` hands control back to the user whenever they hold priority
  with something to activate; `autoPassQuick: true` skips the user's `quick` windows.
- `endTurn` enters the End Phase first; if a window opens there, `s.endTurnRequested` is set and the driver finishes the
  turn when it closes. The Standby Phase stops only when something triggers.
- **AI interface** (`src/engine/ai.ts`): `interface AI { id; decide(state, player): Command }`. Answer prompts with
  `answerCmd(s, value)`, pass with `{ type: 'pass' }`, end with `{ type: 'endTurn' }`. `baselineAI` is the placeholder.
  `runAI(state, { 0?: ai, 1?: ai }, maxSteps)` plays until a human must act. `policyFromAI(ai)` adapts an AI to the driver.
  Answer a prompt with a list when `isMultiPrompt(prompt)`; after 2 rejected answers the drivers use `validAnswer(state)`;
  every registered opponent AI is wrapped with `guardAI`.
- **Opponent registry** (`src/engine/opponents.ts`): `src/opponents/<deck>/index.ts` exports
  `opponent: OpponentModule { id: 'M1', ai, fidelity, deck?, notes? }`; `opponentFor('M1')` returns it.

## 4. Writing a check

Checks live in `src/engine/checks/` and run in Vitest and the Rules dashboard. **Stage 2: put yours in
`src/engine/checks/opp/<deck>*.ts` exporting `export const checks: Check[]`** — collected automatically.

```ts
import '../../effects';
import { scenario, fieldUid } from '../../scenario';
import type { Check } from '../index';
import { start, play, playHold, pass, opp, canPlay, fieldNames, gyNames, banishedNames, expectEq, expectContains } from '../harness';

export const checks: Check[] = [
  { id: 'm1-bottomless-black-chaos', group: 'M1: Light and Darkness', name: 'Bottomless Trap Hole on Black Chaos', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1,
      me: { spells: [{ id: 'bottomless-trap-hole', faceUp: false }] },
      opp: { hand: ['black-chaos', 'magician-of-dark-chaos-black-chaos'], fillDeck: { main: ['gil-garth'] } } }),
      opp({ move: /Black Chaos$/ }));                        // scripted opponent: plays the first legal move whose label matches
    p = play(p, 'Bottomless Trap Hole (Set)');               // your move, matched by label; extra args answer prompts by option label
    expectContains(banishedNames(p.s, 1), 'Black Chaos');
  } },
];
```
- `scenario({ me, opp, turn, turnPlayer, phase })`: `hand`, `field` (`{ id, zone, emz, position, faceUp, asTrapMonster,
  materials, negated, special, summonKind }`), `spells`, `scales`, `gy`, `banished`, `extra`, `faceUpExtra`, `fillDeck`
  (true = the **Primite Traps** list for you; a `DeckList` or `{ main, extra }`), `deckTop`, `lp`, `flags`, `hopt`. The
  opponent has an empty Deck unless you give `fillDeck`. Scenario states start "before any action": continuous state
  effects (Bagooska's position change) apply after the first action.
- Harness: `start(state, policy)` settles the opponent first (a passive opponent ends its turn — give it a move such as
  `opp({ move: 'Go to Battle Phase' })` to keep its turn open); `play(p, label, ...picks)` (auto-passes your response window
  afterwards), `playHold`, `pass`, `canPlay`. Labels: activations are `"<current name>[ (Set)| (from hand)]: <effect label>"`.
  Zone prompts appear whenever more than one zone is free: answer them with `/Main Monster Zone \d/`.

## 5. Primite Traps card status

Every Main, Extra and Side card is implemented (`primite-support` check). Partial ones say why in the Library:
Odd-Eyes Rebellion Dragon (no Pendulum Summon from the Extra Deck), Number 60: Dugares (skipped phase not enforced),
Skull Invitation (one damage instance per action). Full table: `docs/DECKLIST.md`.
Checks: `src/engine/checks/primite.ts` (28, per card), `rulings.ts` (24: the PRIMITE_PLAN §4 item 5 rulings),
`engine.ts`, `generic.ts`, `requests.ts`, and the opponent checks `opp/*` (their "you" side now uses Primite Traps cards).

## 6. Known engine gaps (see RULES_SCOPE.md §4–5)
- Missing the timing of optional "When … you can" triggers is not modeled; for "When … Summoned" Traps after a Chain,
  only the last-resolved Chain Link's Summons count (judge call).
- Damage Step: one activation window before damage calculation; no separate "during damage calculation" window; no
  second open window in the Battle Step after a Chain resolves there.
- Pendulum Summoning is out of scope (the Pendulum rule itself is fully implemented).
- Judge calls chosen (RULES_SCOPE §4): Primite Roar's protection scope, Ash vs Roar, Mask of Restrict vs GY-banish
  Rituals, Book of Moon Flip Summon, Emeral's partial shuffle, Paleozoic optional, Dominus drawback even if negated,
  Trap Monsters count as Spells/Traps.
- `apply` copies the state with `cloneState` (event objects shared, the full log kept).

## 6b. Engine additions in Stage 1 (V4)
- Pendulum → face-up Extra Deck from any field zone, face-down too (`pendulumToExtra`, `faceUpExtraCount`).
- `summonResponse` / `GameState.summonMoment` ("when Summoned" timing), `attackDeclaration` (attack-declaration timing).
- Xyz Summon in Defense Position (`xyzSummon.position`).
- `forbidTribute` + `tributeForbidden` / `cannotTribute` (Mask of Restrict), `addTimedMod`, `registerStateHook`,
  `RestrictionDef.forbidAttack`, `forbidSummon(…, from)` (Summons "except from the GY"), `trapMonster.notTrap`,
  `CardInstance.lastSummonKind`, `link.data.remainOnField`, `changeToFaceDown`, `declareName`.
- Removed with Odion: Songs of the Dominators' hand/GY lock (`flags.handGYBanishedLockUntilTurn`), Inspector Boarder,
  Temple / Treasures / Apophis / Beryl / Anubis / Serket / Verdict modules, Link Spider, PSY-Framelord Lambda,
  Silhouhatte Rabbit, Evolzar Lars, Ancient Fairy Life Dragon, Retaliating "C", PSY-Framegear Gamma/Delta, PSY-Frame
  Driver, Anti-Spell Fragrance, Dominus Spiral (and their card data). Kept as generic primitives: Trap Monsters,
  name changes, attribute locks (Dominus Purge/Impulse/Spark moved to `generic/dominus.ts`: M1/M5/M6 play them),
  set-turn permissions, activation counters, Summon negation, Counter Traps.
- Staples verified against the official text; one fix: Mulcharmy's "You can only activate 1 other Mulcharmy monster
  effect" now allows 2 per turn (it wrongly allowed only the same name before). Nibiru cannot be activated under Mask.
  Bagooska's position change skips monsters unaffected by monster effects.

## 7. Notes for Stage 2 opponent authors
- Only touch `src/engine/effects/opp/<deck>/**`, `src/opponents/<deck>/**`, `src/engine/checks/opp/<deck>*.ts`.
  Need an engine primitive? Put it in your folder, or append to `docs/ENGINE_REQUESTS.md`.
- **Tags are how Primite Traps interacts with you**: every search needs `search`, every Special Summon `specialSummon`
  (+ `ssFromDeck` / `ssFromGY`), Deck-to-GY `sendDeckToGY`, GY adds `gyToHand`, GY banish `banishFromGY`. Ash Blossom,
  Droll & Lock Bird, Ghost Belle and the Dominus cards key off them.
- Your Summons are what Torrential Tribute / Bottomless Trap Hole answer: inherent Summons (procedures, Synchro/Xyz/Link)
  open the moment after the Summon-negation window; Summons during a resolution count once that Chain has resolved (only
  those of the last-resolved Chain Link). Attacks open Storming Mirror Force / Magic Cylinder / Absolute Dragon windows.
- Immunities go in `registerContinuous({ unaffected })`; Primite effects call `canAffect`, Drillbeam and Eldlich pass
  `targets: true`, Torrential / Dark Hole / Storming Mirror Force / Bottomless do not target.
- Tribute costs: check `cannotTribute(s, p)` in `condition` (Mask of Restrict), or the AI's move is refused.
- The AIs still carry Odion-era knowledge (threat tables keyed on Odion card/effect ids, `sidePlan('odion')`, "Odion
  answers" in lines): replace it per PRIMITE_PLAN §3. Checks that depended on that knowledge were rewritten or removed
  (see §8).
- Already implemented generically (do NOT re-register): Ash Blossom, Effect Veiler, Infinite Impermanence, Droll & Lock
  Bird, Nibiru, Mulcharmy Fuwalos/Purulia/Meowls, Ghost Ogre, Ghost Belle, D.D. Crow, Bystial Magnamhut/Druiswurm,
  Artifact Lancea, Called by the Grave, Crossout Designator, Triple Tactics Talent/Thrust, Pot of Prosperity/Extravagance/
  Desires, Terraforming, Harpie's Feather Duster, Lightning Storm, Cosmic Cyclone, Mystical Space Typhoon, Galaxy Cyclone,
  Dark Ruler No More, Dark Hole, Book of Moon, Swords of Revealing Light, Evenly Matched, Solemn Warning/Judgment/Strike/
  Accusation, Dominus Purge/Impulse/Spark, Torrential Tribute, Bottomless Trap Hole, Ring of Destruction, Storming Mirror
  Force, Magic Cylinder, Call of the Haunted, Mask of Restrict, The Black Goat Laughs, Skull Invitation, S:P Little Knight,
  I:P Masquerena, Cross-Sheep, Number 41 Bagooska, Number 60 Dugares, Super Starslayer TY-PHON, Time Thief Redoer,
  The Winged Dragon of Ra - Sphere Mode (partial), plus the Primite Traps modules (`effects/primite`).

## 8. Placeholders left for Stage 2 / 3 (minimal changes made only to keep typecheck, tests and build green)
- **Gotcha Gym** (`src/puzzles/gotcha.ts`): specs whose board/options use cards no longer in the pool are gated out
  automatically (`DROPPED_SPECS`, reason "Pending rewrite …") — today that is all 48 specs. Curriculum B rewrites
  `src/content/gotchaSpecs.ts`. `src/puzzles/gotcha.ts` also had one Super Polymerization drill switched from Divine
  Serpent Apophis to Odd-Eyes Arc Pendulum Dragon (placeholder).
- **Curated warm-ups** (`src/puzzles/curated.ts`): the 4 seeds are Primite Traps placeholders (`seed-starter`,
  `seed-bottomless`, `seed-cylinder`, `seed-lethal`); `curated.test.ts` expects ≥ 4 puzzles (restore ≥ 30 after the Gym).
- **Judge Trainer respond drills** (`src/judge/respond.ts`): drills whose board or candidates use removed cards become
  text-only automatically (`RESPOND_TEXT_ONLY`, "Pending rewrite …") — today all 25. One drill's Super Polymerization "your" monster was
  switched to Gil Garth. The Judge bank itself (`src/content/judgeBank.ts`) is unchanged (Odion questions).
- **Table drills** (`src/tutorials/tableDrills.ts`): Ground School / Academy tables using removed cards get no drill
  (`TABLE_PENDING`) — today all 15 (Ground School examples included); the test accepts pending tables. `src/content/odionAcademy.ts` / `groundSchool.ts` unchanged.
- **Core Lines Lab** (`src/tutorials/coreLines.ts`): still the three Odion lines (they cannot run); `coreLines.test.ts`
  is `describe.skip` until Curriculum A writes the Primite lines (a)/(b)/(c).
- **Matchup Lab practice** (`src/tutorials/matchupPractice.ts`): the 3 "your setup" boards are Primite placeholders
  (`traps`, `second`, `bagooska`); the matchup content (`src/content/matchups.ts`) is unchanged, so the suggested side
  plans (`src/duel/sides.ts`) may be empty — `match.test.ts` no longer requires ≥ 1 card in.
- **Checkride** (`src/progression/checkride.test.ts`): the "3 engine gotcha puzzles" test is `it.skip` (no Gym puzzles yet).
- **Opponent tests** (`src/opponents/lite/lite.test.ts`): the Inspector Boarder (M4) and Verdict of Anubis (M5) tests
  are `it.skip`; the Murakumo / Super Polymerization / Magical Meltdown tests use Primite cards (Lode, Solemn Judgment).
  AI code in `src/opponents/**` was not changed (no build break needed a stub).
- **UI** (`src/ui/components/duel/info.ts`): the Songs of the Dominators restriction line was removed (its flag no
  longer exists); `duelUi.test.ts` uses Gemini Elf / Gil Garth / Lordly Lode. The rest of the UI still names Odion cards
  (Home, Welcome, Widgets, puzzleArt, Academy…): Stage 3.
- **Duel tests** (`src/duel/duel.test.ts`): the coach test's Set Apophis became a Set Torrential Tribute.
- `src/puzzles/board.ts` still names its deck-fill helper `odionMainFor` (it uses `DEFAULT_DECK`, i.e. Primite Traps).
- `vite.config.ts`: `workbox.maximumFileSizeToCacheInBytes` raised to 4 MiB (the card data grew to 473 cards), manifest
  description says Primite Traps.
- Persisted V3 data: a saved deck with unknown card ids falls back to the default (Primite Traps) list; unknown ids
  anywhere else must be handled by Stage 3.

## 9. Known gaps
- **Card images for the new cards are not downloaded yet**: 237 cards (≈470 files, ≈85 MB) — run
  `node scripts/fetch-card-images.mjs` once the user approves the download. Images of 25 cards no longer in the data were
  pruned (they remain in git history).
- AI heuristics that answered Odion (`src/opponents/**`) now face Primite Traps without knowing its cards (Stage 2).
- The Gotcha Gym, Judge bank, Academy, Core Lines and Matchups content is still Odion's (Stage 2).
- Pendulum Summoning is not simulated; Odd-Eyes Rebellion Dragon's Xyz-material wipe is implemented but unreachable in
  this deck (no rank-up into it).
- A Tribute cost under Mask of Restrict is refused only when the cost is paid (opponent effects do not check it in
  their `condition` yet).

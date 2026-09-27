# Stage 1 handoff — engine + data (Odion Flight School V3)

Everything a Stage 2/3/4 agent needs to build on the engine without editing shared files. Contract: `docs/ODION_PLAN.md`.
Engine scope and judge calls: `RULES_SCOPE.md`. Per-card status: `docs/DECKLIST.md` and the Library (`#/library`).

`yarn typecheck`, `yarn test` (100 rule checks at Stage 1, 219 now + puzzle seeds + a random-play fuzz) and `yarn build` pass.

---

## 1. Card data

| What | Where |
|---|---|
| Generator | `node scripts/build-card-data.mjs` (reads `~/ygo-meta-breaker` or `$YGO_DATA`) → `src/cards/cardData.ts`, `src/cards/deckData.ts` |
| Images | `node scripts/fetch-card-images.mjs [--prune]` → `public/cards/<passcode>.jpg`, `public/art/<passcode>.jpg` (sequential, polite, skips existing) |
| Cards | 260: the Odion 75, the 9 optional upgrades, every card of the M1–M8 representative lists, the cards named in each map's §2 rebuild, common hand traps/staples (Forbidden ones skipped), the Primal Being Token |
| Card ids | kebab-case slug of the name: `apophis-the-serpent`, `sp-little-knight`, `ip-masquerena`, `dd-crow`, `retaliating-c`, `jj-kewl-tune` … |
| `CardData` extras | `materials` (material line), `mentions` (quoted names → "a card that mentions X"), `trapMonster` (stats a Trap Monster Summons itself with), `banStatus` (2026-09-21), `decks` (`odion`, `odion-upgrade`, `M1`..`M8`, `M3-alt`, `staple`), `abilities` (Flip/Gemini/…), `monsterKind` now includes `synchro`/`ritual`/`token` |
| Helpers | `getCard`, `hasCard`, `inArchetype(name, 'Apophis')` (name rule), `mentions(card, 'Temple of the Kings')`, `limitOf`, `isExtraDeckCard` (`src/cards/index.ts`) |
| Decks | `src/cards/decks.ts`: `DEFAULT_DECK` = `ODION_DECK`, `ODION_UPGRADES`, `META_DECKS` (`id` M1..M8, `name`, `share`, `weight` = renormalized field weight — use it to draw opponents, `fidelity`, `deck` = representative list + map §2 rebuild (40+ cards), `representativeList`), `metaDeck(id)` |
| Engine support | not a static field: each card module declares it with `setSupport(id, 'full' \| 'partial' \| 'data-only', notes)`; read it with `cardSupport(id)` (`src/engine/effects/registry.ts`). Extra Deck monsters whose material line parses but have no effects show as `partial` ("can be Summoned"). |

## 2. Registering a card (no shared switch)

Put a module in **your own folder**; it registers itself when imported:

- Odion: `src/engine/effects/odion/*.ts` · generic staples/hand traps: `src/engine/effects/generic/*.ts`
- **Stage 2 opponents: `src/engine/effects/opp/<deck>/index.ts`** — every `opp/*/index.ts` is imported automatically
  (`import.meta.glob` in `src/engine/effects/index.ts`). Import your other files from that `index.ts`.

```ts
import { register, setSupport, type EffectDef } from '../../types';           // from effects/opp/<deck>/
import { addFromDeck, targetFrom, destroyBy, canAffect, hasTarget, opts } from '../../helpers';
import { rememberTarget, sameTarget } from '../../generic/handtraps';
import { specialSummon, negateLink } from '../../../commands';
import { registerContinuous, registerSummonCondition } from '../../../continuous';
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
  via `oncePerTurnCard`, sends Normal/Quick-Play/Ritual Spells and Normal/Counter Traps to the GY after resolving).
  Effects of face-up Spells/Traps are `ignition`/`quick`/`trigger` with `from: ['field']`.
- Triggers: `trigger: (event, card, s) => boolean` over `GameEvent`s (`summon`, `toGY`, `destroy`, `banished`,
  `toHand`, `activate`, `phase`, `damageStep`, `summonNegated`, `set`…). `mandatory: true` for "must". `armed: true` for
  "if a card is activated" triggers that are chained right after that activation (Divine Serpent Apophis).
  **`ctx.batch` (the triggering events) is only available in `activate`** — copy what you need into `ctx.data`.
- Hand-activated Traps: `from: ['set', 'hand']` and check `card.loc.zone === 'hand'` in `condition`; apply drawbacks
  in `activate` when `ctx.link.fromZone === 'hand'` (see `odion/dominus.ts`).
- `negatesSummon: true` lets a Counter Trap be used in the Summon-negation window (see `generic/counters.ts`).
- `setTurnActivation` = the card's own permission to be activated the turn it was Set (Solemn Accusation).
- Monster effects are subject to player restrictions automatically (Dominus attribute locks, Songs, Lordly Lode,
  Inspector Boarder, TY-PHON, Called by the Grave / Crossout negation).

**Ctx** (`effects/types.ts`): `ctx.s` (mutable state inside the command), `ctx.player`, `ctx.card`, `ctx.link`
(`targets`, `data`, `tags`, `fromZone`, `cardActivation`, `monsterEffect`), `ctx.data` (persists from activate to
resolve), `ctx.choose(title, options, { player? })`, `ctx.chooseMany(title, options, min, max)`,
`ctx.chooseZone({ fromExtra, needsLink })`. Every decision must go through `choose` (deterministic re-execution);
throw `IllegalChoice` for impossible choices.

**Helpers** (`effects/helpers.ts`): `addFromDeck` (search; honors Droll), `addFromZone`, `sendFromDeckToGY`,
`discard`, `reveal`, `setFromDeck` / `setCard` (`canActivateThisTurn`), `targetFrom` (filters untargetable cards) +
`rememberTarget`/`sameTarget` (is it still "that card"?), `canAffect` (immunity), `destroyBy` (protections + immunity),
`negateCardEffects`, `hasTarget` (for conditions), filters `named`, `inArch`, `mentioning`, `and`/`or`/`not`.
Commands helpers (`commands.ts`): `specialSummon(ctx, uid, { position | choosePosition, faceDown, negate, kind, player, zone })`,
`summonSelfAsTrapMonster(ctx)`, `payLP(ctx, n)` / `canPayLP`, `negateLink(s, linkId, by, 'activation' | 'effect')`,
`negateSummon(s, by)`, `linkBelow(ctx)`. Counter Trap helper: `negateAndDestroy` (`generic/counters.ts`).
State (`state.ts`): `currentName`, `levelOf`, `attributeOf`, `raceOf`, `originalAtk`, `currentAtk`, `isNormalMonsterNow`,
`controlsNamed(s, p, 'Temple of the Kings')`, `spellTrapsControlled`, `destroy`, `toGY`, `banish`, `toHand`, `toDeck`,
`draw(s, p, n)` (effect draw; respects "cannot draw by card effects"), `inflictDamage`, `lpChange`.

**Continuous effects** (`registerContinuous`, `continuous.ts`): `where` ('field' | 'monsterZone' | 'spellTrapZone' |
'fieldZone' | 'gy' …), `active`, and any of `nameOf`, `atkMod`, `defMod`, `cannotBeDestroyed`, `cannotBeTargeted`,
`unaffected` (receives `SourceInfo` with `player`, `activated`, `targets`, `monsterEffect` — Black Luster Soldier is
`src.player !== self.controller && src.activated && !src.targets`), `forbidActivation`, `forbidSummon`,
`allowSetTurnActivation`, `onActivation`, `negateAtResolution`, `noBattleDestruction`, `stateEffect`.

**Summons**
- Materials: `registerFusion(id, { text, min, max, check })`, `registerSynchro(id, { text, tuner, nonTuner, tuners, nonTuners })`,
  `registerXyz`, `registerLink`. Without a registration the printed material line is parsed for common patterns.
- Procedures ("Must be Special Summoned by…", Nomi, alternative Xyz): `registerProcedure([{ id, cardId, label, from,
  kind, oncePerTurn?, condition(s, p, uid), perform(ctx) → { zone?, position?, materials? } }])`. Costs go in `perform`.
  The engine places the monster and opens the Summon-negation window (Solemn Warning works). Black Chaos goes here.
- Printed conditions: `registerSummonCondition(id, (s, p, id, kind, byEffect) => reason | null)`.
- Ritual Spells: call `performRitualSummon(ctx, { ritual: (d) => …, mode: 'atLeast', tribute: { hand: true, field: true }, gyBanish: true, effectCard })`.
- Fusion Spells: `performFusionSummon(ctx, { sources: { hand, field, gy, deck… }, mode: 'send' | 'banish' | 'shuffle', filter, effectCard, label })`.
- Tribute rules: `registerTributeRule(id, { count, from: 'either', fieldFor, noSet, check })`.
- "A monster that used this card as material…": `registerMaterialHook(id, (s, hostUid, kind) => …)`.
- End Phase actions: `registerDelayed('my-action', (s, d) => …)` then `s.delayed.push({ kind: 'endPhase', action: 'my-action', uid, player, turn: s.turn })`.
  "Banish until the End Phase": `s.delayed.push({ kind: 'returnBanished', uid, position })`.

## 3. Windows, turn flow and the AI

- Priority windows: `response`, `trigger` (SEGOC), `attack`, `summon` (Summon negation, only opened if the opponent can
  negate), `quick` (open-state priority for the NON-turn player after a Summon, a resolved Chain, entering Battle/Main
  2/End Phase — opened only if they have a legal activation). This is how the user responds on the AI's turn and the AI
  on the user's turn. `legalMoves(s, p)` returns activations + a `pass` move in any window.
- The UI driver `settle(state, policy, { autoPassQuick })` hands control back to the user whenever they hold priority
  with something to activate (a Set Apophis the Serpent is almost always activatable, so the user is asked often on
  the AI's turn); `autoPassQuick: true` skips the user's `quick` windows (a Stage 3 "auto-pass" setting).
- `endTurn` enters the End Phase first; if a window opens there, `s.endTurnRequested` is set and the driver finishes the
  turn when it closes. The Standby Phase stops only when something triggers.
- **AI interface** (`src/engine/ai.ts`): `interface AI { id; decide(state, player): Command }`. Answer prompts with
  `answerCmd(s, value)`, pass with `{ type: 'pass' }`, end with `{ type: 'endTurn' }`. `baselineAI` is the placeholder.
  `runAI(state, { 0?: ai, 1?: ai }, maxSteps)` plays until a human must act (AI vs AI, locals sim).
  The UI driver uses `OpponentPolicy`; adapt an AI with `policyFromAI(ai)`.
  Stage 4: answer a prompt with a list when `isMultiPrompt(prompt)` (`ctx.chooseMany` sets `prompt.multi`, even for
  "choose 1"); after 2 rejected answers (`pending.rejected`) the drivers use `validAnswer(state)`; every registered
  opponent AI is wrapped with `guardAI`.
- **Opponent registry** (`src/engine/opponents.ts`): `src/opponents/<deck>/index.ts` exports
  `opponent: OpponentModule { id: 'M1', ai, fidelity, deck?, notes? }` (or `opponents: [...]`); it is discovered
  automatically. `opponentFor('M1')` returns it (baseline AI fallback).

## 4. Writing a check

Checks live in `src/engine/checks/` and run in Vitest and the Rules dashboard. **Stage 2: put yours in
`src/engine/checks/opp/<deck>*.ts` exporting `export const checks: Check[]`** — collected automatically.

```ts
import '../../effects';
import { scenario, fieldUid } from '../../scenario';
import type { Check } from '../index';
import { start, play, playHold, pass, opp, canPlay, fieldNames, gyNames, handNames, expectEq, expectContains } from '../harness';

export const checks: Check[] = [
  { id: 'm1-warning-black-chaos', group: 'M1: Light and Darkness', name: 'Solemn Warning negates Black Chaos\'s own-procedure Summon', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1,
      me: { spells: [{ id: 'solemn-warning', faceUp: false }] },
      opp: { hand: ['black-chaos'], gy: ['black-luster-soldier-soldier-of-light-and-darkness'], fillDeck: { main: [...] } } }),
      opp({ move: /Black Chaos/ }));                       // scripted opponent: plays the first legal move whose label matches
    expectEq(p.s.window?.kind, 'summon');
    p = play(p, 'Solemn Warning (Set)');                  // your move, matched by label; extra args answer prompts by option label
    expectContains(gyNames(p.s, 1), 'Black Chaos');
  } },
];
```
- `scenario({ me, opp, turn, turnPlayer, phase })`: `hand`, `field` (`{ id, zone, emz, position, faceUp, asTrapMonster,
  materials, negated, special, summonKind }`), `spells` (`{ id, faceUp, setThisTurn, zone }`; face-down cards default
  to "Set last turn"), `gy`, `banished`, `extra`, `fillDeck` (true = Odion list for you; a `DeckList` or `{ main, extra }`),
  `deckTop`, `lp`, `flags`, `hopt`. The opponent has an empty Deck unless you give `fillDeck` (they will deck out on draw).
- Harness: `start(state, policy)` settles the opponent first; `play(p, label, ...picks)` (auto-passes your response
  window afterwards), `playHold` (keeps priority — use it to inspect a Chain), `pass(p, ...picks)`, `canPlay(p, label)`.
  Labels: activations are `"<current name>[ (Set)| (from hand)]: <effect label>"`; they are listed before "Set X".
- Assert with `expectEq/expectTrue/expectContains/expectMatch(canActivate(...), /reason/)`.

## 5. Odion card status

All Main and Extra Deck cards are implemented; partial ones say why in the Library (`setSupport` notes):
Ancient Fairy Life Dragon (no "Ancient Fairy Dragon" clause), PSY-Framelord Lambda (automatic End Phase pick).
(I:P Masquerena is now full: its Link Summon follows RULES_SCOPE §4a.) Side: Retaliating "C" (no
banish-instead), Artifact Lancea (no Set-as-Spell). Upgrades: Anubis / Serket (revival restriction), Temple of the Kings
(Serket effect). Full table: `docs/DECKLIST.md`. Checks: `src/engine/checks/odion.ts` (per card), `rulings.ts` (the 9
required rulings + extras), `engine.ts`, `generic.ts`.

## 6. Known engine gaps (see RULES_SCOPE.md §4–5)
- Missing the timing of optional "When … you can" triggers is not modeled.
- Damage Step: one activation window before damage calculation (Counter Traps / `damageStep` effects); no separate
  "during damage calculation" window; no second open window in the Battle Step after a Chain resolves there.
- Evenly Matched timing approximated; Crossout does not negate later arrivals' continuous effects.
- Judge calls chosen: Dominus drawback applies even if negated; Verdict's wipe needs the Spell to be destroyed; Trap
  Monsters attached as Xyz Material are Traps (Lars pays 2); Trap Monsters count as Traps for "Spells/Traps".
- `apply` copies the state with `cloneState` (event objects shared, the full log kept): no need to trim `events`.

## 6b. Engine additions after Stage 2 (docs/ENGINE_REQUESTS.md has the details and the checks)
- `registerHidden(def)` (drill-only effects), `summonAfterResolution(ctx, uids, kind, from)` ("immediately after this
  effect resolves" Summons: negatable at Chain Link 1 only — RULES_SCOPE §4a), `addLevelMod` / `ContinuousDef.levelMod`
  (Levels), `registerRestriction` / `addRestriction` (player locks), `ContinuousDef.cannotBeBanished` /
  `protectActivation` / `forbidAttack`, `EffectDef.damageStep` / `activationUnnegatable` / `noResponses`,
  `shieldNextDamage`, `SummonProcedure.toOpponent` / `position` / `phases`, `registerSynchroHandClause`,
  `specialSummonToken(ctx, id, { toOpponent })` and the `mech-beast-token` card.
- Replays (rulebook p.22), Damage Step windows, Pendulum-Zone effects are Spell effects, `negateLink` returns whether it
  negated, `banish` returns whether it banished.

## 7. Notes for Stage 2 opponent authors
- Only touch `src/engine/effects/opp/<deck>/**`, `src/opponents/<deck>/**`, `src/engine/checks/opp/<deck>*.ts`.
  Need an engine primitive? Put it in your folder, or append to `docs/ENGINE_REQUESTS.md`.
- **Tags are how Odion interacts with you**: every search needs `search`, every Special Summon `specialSummon` (+
  `ssFromDeck` / `ssFromGY`), Deck-to-GY `sendDeckToGY`, GY adds `gyToHand`, GY banish `banishFromGY`. Dominus Purge,
  Dominus Impulse, Solemn Warning, Ash, Ghost Belle and Songs of the Dominators key off them. Card activations of
  Spells/Traps are recognised automatically (Verdict of Anubis, Solemn Judgment).
- Inherent Summons (Black Chaos, Synchro/Link/Xyz via the procedures) automatically open the Summon window: Solemn
  Warning works without extra code. Summons that are part of an effect's resolution never do; "immediately after this
  effect resolves" Summons go through `summonAfterResolution` (window only when that effect was Chain Link 1).
- Already implemented generically (do NOT re-register): Ash Blossom, Effect Veiler, Infinite Impermanence, Droll & Lock
  Bird, Nibiru, Mulcharmy Fuwalos/Purulia/Meowls, Ghost Ogre, Ghost Belle, D.D. Crow, Bystial Magnamhut/Druiswurm,
  PSY-Framegear Gamma/Delta, Artifact Lancea, Retaliating "C", Called by the Grave, Crossout Designator, Triple Tactics
  Talent/Thrust, Pot of Prosperity/Extravagance/Desires, Terraforming, Harpie's Feather Duster, Lightning Storm, Cosmic
  Cyclone, Mystical Space Typhoon, Dark Ruler No More, Evenly Matched, Anti-Spell Fragrance, Solemn
  Warning/Judgment/Strike/Accusation, Dominus Purge/Impulse/Spark/Spiral, S:P Little Knight, I:P Masquerena, Cross-Sheep,
  Number 41 Bagooska, Number 60 Dugares, Super Starslayer TY-PHON, Time Thief Redoer, Link Spider, Silhouhatte Rabbit,
  Ancient Fairy Life Dragon, Evolzar Lars, The Winged Dragon of Ra - Sphere Mode (partial).
- Immunities (Black Luster Soldier, Magician of Dark Chaos, Black Chaos) go in `registerContinuous({ unaffected })`;
  Odion's effects already call `canAffect`, and Drillbeam passes `targets: true`.
- Scripted opponents (checks, puzzles) match moves by label substring — keep your labels stable and descriptive.
- Lite decks (Stage 3): register simplified effects on the real cards with correct tags and `setSupport(id, 'partial', 'lite: …')`,
  so Odion's responses work by the rules.

## 8. Notes for Stage 2 curriculum / Stage 3 / Stage 4
- Removed with the old deck and left as placeholders: `src/tutorials/lessons.ts` (1 placeholder lesson, 2 stage
  headers), `src/puzzles/curated.ts` (4 seed puzzles: `seed-starter`, `seed-warning`, `seed-verdict`, `seed-lethal`),
  `src/ui/screens/ComboLab.tsx` (Core Lines Lab placeholder), HandLab reference lines (Odion lines from the player
  guide), Ground School pages/widgets rewritten with Odion examples, `src/cards/content.ts` (Library content for the
  Odion list). Book `Odion Fundamentals` and skill `odion-engine` replace the old names.
- Persisted V2 data is tolerated: a saved deck with unknown card ids falls back to the Odion list; unknown avatar ids
  render blank.
- Stage 4 rewrote `README.md`, `ROADMAP.md` and `PRODUCT_SPEC.md` for V3; the removal grep over the whole repository is
  clean.
- `e2e/smoke.spec.ts` and `e2e/duel-locals.spec.ts` run green (Stage 4).
- UI: new window kinds `summon` and `quick` and move kinds `synchro` / `procedure` appear in `legalMoves`; the current
  GameTable shows them generically ("Response window"). Images: 259 cards × (scan + art) ≈ 94 MB in `public/`.

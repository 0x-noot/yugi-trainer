# Engine requests (append-only; Stage 2+ agents)

## M2 (Kewl Tune) — coordination note on cards shared between opponent decks
Cards in more than one meta list: `fydraulis-harmonia`, `golden-cloud-beast-malong`, `wind-pegasus-ignister`,
`kewl-tune-b2b` (M2 + M3), `albion-the-branded-dragon`, `ecclesia-and-the-dark-dragon`, `the-fallen-and-the-virtuous`
(M1 + M2 + others). `register()` does not dedupe different effect ids for the same card, so two modules registering the
same card give it two copies of each effect. The M2 module (`src/engine/effects/opp/m2_kewltune/`) registers these
cards ONLY if no other module already registered effects for them (`claimed(cardId)` check at import; `opp/*/index.ts`
modules load in folder-name order). Suggested convention for M1/M3: do the same check before registering a shared card
(`effectsOf(id).length === 0`), or reuse the M2 implementation.

## Stage 2 curriculum agent (Gotcha Gym, table drills, Judge Trainer)

1. **Official API for scripted (hidden) effects.** Curriculum drills need the opponent to activate e.g. "Mind Shuffle:
   add 1 monster from the Deck" before the M1–M8 modules implement those cards. `src/puzzles/actions.ts` builds a real
   `EffectDef` (card, `kind`, `from`, `speed`, `tags`) and puts it ONLY in `effectById` (never in `registry`), so
   `legalMoves`, the AIs and the Library never see it and only a drill script activates it by id. Please add a
   supported entry point, e.g. `registerHidden(def)` in `effects/types.ts`, so this does not rely on writing to the
   exported map. Every response of the player's deck at the time (Ash, Dominus, Solemn Warning, Impermanence, …) already
   adjudicates these links correctly.
   **DONE** — `registerHidden(def)` / `isHiddenEffect(id)` in `src/engine/effects/types.ts` (idempotent; the same id on
   another card throws). `src/puzzles/actions.ts` now uses it. Check `req-hidden-effects`.
2. **Replay rule for direct attacks.** When the defending player gains a monster during the Battle Step (a Trap Monster
   Special Summoned in response to a direct attack), the attack must be replayed (the attacker may choose a new target
   or cancel). `battleStep` only replays when the attack target leaves the field (`commands.ts` ~l.670). Ground School
   table `gs-battle-table` and the gotcha content teach this; the drill detects support with a probe and becomes
   interactive by itself once fixed (`src/tutorials/tableDrills.ts`, `replaySupported`).
   **DONE** — rulebook p.22: if the target leaves or the number of the defender's monsters changes during the Battle Step,
   the attack is replayed (`s.battleReplay`): the same monster may attack again — a new target or directly — without using
   another attack (moves labelled "… (replay)"), or the player does something else; once another monster attacks, the first
   one counts as having attacked. A target leaving during the Damage Step gives no replay. The `replaySupported` probe now
   returns true (`gs-battle-table` is interactive). Checks `req-replay-new-target`, `req-replay-other-monster`,
   `req-no-replay-damage-step`.
3. **"The activation cannot be negated" (Magical Meltdown, M8).** A link flag (e.g. `link.data.activationUnnegatable`)
   that `negateLink(..., 'activation')` honors (Solemn Warning / Solemn Judgment / Ghost Belle can still be
   activated but fail; Dominus negates the EFFECT: QA 23472). Needed by gotcha `gg-iw-05` and judge drill `jb-resp-06`.
   **DONE** — `ChainLink.activationUnnegatable` (from `EffectDef.activationUnnegatable: true`, or set in `activate` with
   `ctx.link.activationUnnegatable = true`) and, for Magical Meltdown, a continuous `protectActivation: (s, self, link) =>
   boolean` on the Field Spell. `negateLink(..., 'activation')` now returns false (and logs why); `negateAndDestroy` then
   destroys nothing (no Solemn destruction). Effect negation is unaffected. Checks
   `req-unnegatable-activation`, `req-protect-activation-continuous`.
4. **"Neither player can activate cards or effects in response" (Super Polymerization, M7).** A link flag honored by
   `canActivate` for every effect (today only `forbidMonsterResponses` exists). Needed by gotcha `gg-verdict-04` and
   judge drill `jb-resp-05`.
   **DONE** — `ChainLink.noResponses` (from `EffectDef.noResponses: true`, or set in `activate`): nothing can be chained to it
   (Counter Traps and armed triggers included). Check `req-no-responses`.
5. **Damage Step windows.** Counter Traps (Solemn Strike) and ATK/DEF modifiers can be activated in the Damage Step
   before damage calculation; other Quick Effects cannot. Judge drill `jb-resp-14` (verified as text only).
   **DONE** — a Damage Step window (kind `attack` with `s.battle.stage === 'damage'`, turn player first, opened only if
   someone can act) before damage calculation. From the start of the Damage Step to damage calculation only Counter Traps,
   Trigger Effects and effects flagged `EffectDef.damageStep: true` (ATK/DEF modifiers, "during the Damage Step") can be
   activated; after damage calculation only Counter Traps and Trigger Effects (`s.damageStepAfterCalc`). Crystal Wing
   Synchro Dragon (M3) is flagged. The OCG's "effects that negate an activation" are a judge call (RULES_SCOPE §4). Checks
   `req-damage-step-counter-only`, `req-damage-step-window`.
6. **Mech Beast Token card data** (M6 Hideout in the Sky, Coulomb) for Stage 1/3 data owners: gotcha `gg-purge-05`
   logs the token instead of Summoning it.
   **DONE** — `mech-beast-token` (Machine/EARTH/Level 6/2000/2000) in `src/cards/cardData.ts`, also in the generator's
   TOKENS (`node scripts/build-card-data.mjs` reproduces the file byte for byte), plus `specialSummonToken(ctx,
   'mech-beast-token', { toOpponent: true })` in `effects/helpers.ts` (your Summon, their control; Tokens vanish when they
   leave). Check `req-mech-beast-token`. For the M6 Lite owner: Hideout in the Sky, Coulomb can now Summon the real Token.

## M1 (Light and Darkness Ritual)
1. **"Cannot be banished by your opponent's card effects" (Magician of Dark Chaos - Black Chaos).** Its text: "Spells/Traps
   you control cannot be destroyed, or banished, by your opponent's card effects". Destruction is implemented with
   `registerContinuous({ cannotBeDestroyed })`, but `banish()` in `state.ts` consults no protection. Request: a
   `cannotBeBanished?: (s, self, target, src?: SourceInfo) => boolean` hook in `ContinuousDef`, checked by `banish(s, uid,
   opts)` when the card is on the field and the banish comes from a card effect (`opts.byPlayer` / a `src` like
   `destroy`), returning without moving the card (log "cannot be banished"). Interaction it fixes: Primite
   Drillbeam on a face-up Mind Shuffle while MoDC is on the field should negate it but NOT banish it (today it is
   banished). Until then MoDC is flagged `partial` in the Library.
   **DONE** — `ContinuousDef.cannotBeBanished(s, self, target, src)`, checked by `banish()` for cards on the field when the
   banish comes from a card effect (`opts.src`, else `opts.byPlayer`); `banish()` now returns false when nothing happened.
   Rule banishes pass `{ noProtect: true }` (Evenly Matched's own banishing, QA 21194 / 21243; "banish it when it leaves the
   field"). M1's MoDC protection uses it and is `full`; Primite Drillbeam logs "negates … it stays on the field". Check
   `req-modc-banish`.
2. **Shared-card convention followed.** M1 registers The Fallen & The Virtuous, Albion, Ecclesia, Ragged Records of
   Rites and Dharc only if `claimed(id)` is false (ids of other modules present) — see M2's note above. `opp/m1_ladr`
   loads first, so today M1's versions are the registered ones; the M1 AI finds those cards by card id as a fallback.
3. (Nice to have) **"The next damage you take becomes 0" (Griffoh).** `turnMem.noDamage` makes all damage 0 for the rest
   of the turn; a one-shot shield consumed by the next battle/effect damage instance (`hurt`/`inflictDamage`) would
   model Griffoh exactly.
   **DONE** — `shieldNextDamage(s, player)` (flag `damageShieldTurn`): the next battle or effect damage instance this turn
   becomes 0 and uses the shield up (`damageTaken` in state.ts, used by battle and `inflictDamage`); it expires at the end of
   the turn. M1's Griffoh uses it and is `full`. Check `req-damage-shield`.

## M3 (Elfnote)
Workarounds live in `src/engine/effects/opp/m3_elfnote/util.ts`; each request says what to replace once the engine has it.
1. **Level modifiers.** `levelOf` (`state.ts`) reads printed Levels only. Elfnote needs "+3 until the end of this turn"
   (Elfnote Power Patron), "-3 to all Level 4+ monsters" (Strelitzia), "±1" (Golden Cloud Beast - Malong), "-2" (F.A.
   Dawn Dragster; its ATK is Level × 300), and M2's Kewl Tune B2B needs "+2 to the opponent's monsters". Request: a
   `levelMod?: (s, self, target) => number` hook in `ContinuousDef` plus per-instance modifiers (e.g.
   `CardInstance.levelMods: { d: number; untilTurn?: number }[]`) honoured by `levelOf`, so `validateSynchro` /
   `validateXyz` / Ritual checks and Level-based counts see them. Workaround: `card.mem.m3Lv` + `lvl()`, honoured by
   the Synchro Summons this module performs itself (EPP, Accel Synchro Stardust) and by Dawn Dragster; the engine's own
   `synchroSummon` command still uses printed Levels.
   **DONE** — `CardInstance.levelMods` via `addLevelMod(s, uid, d, { untilEndOfTurn })` and `ContinuousDef.levelMod(s, self,
   target)`; `levelOf` includes both (min Level 1; `printedLevelOf` without them); Synchro / Xyz / Ritual checks read it. M3
   migrated minimally: `lvl()` = `levelOf`, `addLevel()` = `addLevelMod` (+ a zero-delta `mem.m3Lv` marker, because the M3
   AI reads it). EPP / Strelitzia / Malong are `full`. Checks `req-level-mods`, `req-level-b2b`, `req-level-rs`.
2. **Attack restrictions.** No hook for "cannot declare attacks, except with …" / "cannot attack, except to attack X".
   Needed by Elfnote June Pride (both players: only center-zone monsters attack), Elfnotes: Rhapsodia of Madness (the
   opponent's monsters can only attack the center monster), Prohibited Power Patron Portal - Terminus (only "Power
   Patron" monsters attack). Request: `forbidAttack?: (s, self, attacker: CardInstance, target: CardInstance | null) =>
   string | null` in `ContinuousDef`, checked by `attack()` in `commands.ts` and by the attack moves in `legal.ts`.
   Workaround: June Pride / Terminus maintain `cannotAttack` flags from a state effect (`refreshAttackLocks`); Rhapsodia's
   target restriction is NOT enforced for the user's attacks (flagged partial).
   **DONE (engine)** — `ContinuousDef.forbidAttack(s, self, attacker, target | null)`, checked by `attack()` and the
   attack moves (`attackForbidden`, continuous.ts). Check `req-forbid-attack`. M3 was not migrated (June Pride / Terminus
   keep their `cannotAttack` flags; Rhapsodia can now enforce its center-only rule by registering a `forbidAttack`).
3. **Summon-negation window for "immediately after this effect resolves, Synchro/Link Summon".** When such an effect
   (EPP, Accel Synchro Stardust Dragon; also I:P Masquerena, M2's Clip) resolves as Chain Link 1, the Summon happens in
   an open game state and the opponent can negate it (Solemn Warning on June Pride is taught by the curriculum). Request:
   an API such as `queueInherentSummon(s, player, uid, kind)` that `resolveChain`/`pass()` turn into `beginSummon` after
   the Chain (materials' "sent as material" triggers collected after the Summon completes or is negated). Workaround:
   the monster is placed during resolution with `mem.m3PendingSummon`; a state effect calls `beginSummon` right after
   the Chain and hides the pending events from `collectTriggers` until the window closes (`openPendingSummon` /
   `restoreCursor`). Mid-Chain (Chain Link 2+) the Summon completes at once. Note for RULES_SCOPE §4: the engine's
   Masquerena judge call ("no window") differs from this CL1 reading; please align one way.
   **DONE** — engine-wide `summonAfterResolution(ctx, uids, kind, from)` (commands.ts): at Chain Link 1 the Summon is queued
   (`s.summonQueue`) and begins after the Chain with the Summon-negation window (the materials' triggers are collected after
   the Summon completes or is negated); at Chain Link 2+ it completes at once. Ruling researched and documented in
   RULES_SCOPE §4a (QA 16986 precedent). I:P Masquerena (now `full`), M2's `synchroNow` and M3's `performSynchroByEffect` use
   it (M3's pending-Summon hooks are now no-ops). Checks `req-after-resolution-cl1`, `req-after-resolution-cl2` (+ M3's June
   Pride checks).
4. **Procedure Summons to the opponent's field** (Santa Claws; Lava Golem in other Elfnote lists). `procedureSummonCmd`
   always places the monster on the Summoner's field. Request: `SummonProcedure.toOpponent` (or a `player` returned by
   `perform`). Workaround: Santa Claws is an activated effect (flagged partial: Solemn Warning answers its activation).
   **DONE (engine)** — `SummonProcedure.toOpponent` (their control, your Summon, their Summon-negation window), plus
   `position` and `phases`. Check `req-proc-to-opponent`. M3's Santa Claws was NOT migrated: the M3 AI plays it through its
   activated-effect id (`m3-santa-claws`); switching needs an AI update (register a `toOpponent` procedure with
   `position: 'defense'` and drop the EffectDef).
5. **Pendulum-Zone Trigger Effects are Spell effects.** `isMonsterEffect` only excludes `kind: 'pendulum'`, which cannot
   be a trigger. Junoldo's Pendulum Effect ("If a Power Patron/Elfnote monster is Special Summoned …") is registered as
   `kind: 'trigger', from: ['pzone']` and is therefore counted as a monster effect (Dominus locks).
   Request: treat any effect activated from `pzone` as a Spell effect (or add a `pendulumTrigger` flag).
   **DONE** — `isMonsterEffect(cardId, eff, zone)`: anything activated in a Pendulum Zone (or an effect whose `from` is only
   `pzone`) is a Spell effect, and its Chain Link has `cardType: 'spell'`. Junoldo is `full`. Check `req-pzone-spell-effects`.
6. **Shared-card convention followed** (see M2's note): Fydraulis Harmonia, Golden Cloud Beast - Malong, Wind Pegasus
   @Ignister, Chaos Angel and Pot of Sloth are registered by M3 only if `claimed(id)` is false when `opp/m3_elfnote`
   loads (today M2 owns Harmonia/Malong/Pegasus/Kewl Tune B2B; the M3 AI finds those cards by card id).

## M2 (Kewl Tune)
Workarounds live in `src/engine/effects/opp/m2_kewltune/core.ts`.
1. **Level modifiers** (+1 to M3 #1). Kewl Tune B2B: "The Levels of monsters your opponent controls are increased by
   2"; Kewl Tune RS: "…with 1700 or less original ATK are increased by 1". No workaround: both are flagged `partial`
   (they matter for the player's Synchro and Xyz math).
   **DONE** — B2B (+2 to the opponent's monsters) and RS (+1 to the opponent's monsters with 1700 or less original ATK)
   register `levelMod`s in `m2_kewltune/extra.ts`; both are `full`. Checks `req-level-b2b`, `req-level-rs`.
2. **Player-level restrictions.** "For the rest of this turn you cannot Special Summon, except Tuners" (Cue, JJ, Kewl
   Tune Synchro), "you cannot Special Summon from the Extra Deck, except Synchro Monsters" (Synchro Overtake, Over
   Tuning), Harmonia's "you cannot activate the effects of monsters Special Summoned from the Extra Deck until the end of
   your next turn, except Synchro Monsters". Request: a list of restrictions in `PlayerFlags` (e.g. `{ id, untilTurn,
   forbidSummon?, forbidActivation? }` or a declarative form) honoured by `summonForbidden` / `activationForbidden`.
   Workaround: flags in `turnMem`/`duelMem` enforced by unnegatable continuous effects anchored on the deck's own cards
   in the field/GY/banishment/hand (`LOCK_ANCHORS`); it only fails if every anchor card is back in the Deck.
   **DONE** — `registerRestriction({ id, forbidSummon?, forbidActivation? })` + `addRestriction(s, player, id, { untilTurn })`
   (continuous.ts; data in `flags.restrictions`, dropped after `untilTurn`). M2's Tuner-only / Extra-Deck-Synchro-only locks
   and Harmonia's lock now use it (`LOCK_ANCHORS` removed); the `turnMem` / `duelMem` markers are still written because the M2
   AI and checks read them. Check `req-restrictions`.
3. **Synchro Materials from the hand** ("If this card on the field would be used as Synchro Material, 1 Tuner in your
   hand can be used as 1 of the other materials": Cue, Reco, Mix, Clip, Track Maker). Request: a hand-material hook in
   `validateSynchro` / `legalMoves`. Workaround: one Summon procedure per M2 Synchro (`m2-hand-synchro:<id>`, kind
   `synchro`, opens the Summon-negation window, materials sent "as Synchro Material") + `offerSynchro()` for the
   "then immediately after this effect resolves, you can Synchro Summon" clauses. The engine's `synchroSummon` command
   stays field-only (M2 registers the material requirements, so it also works for field-only Synchros).
   **PARTIAL** — engine hook `registerSynchroHandClause(cardId, { accepts? })`: `validateSynchro` accepts at most 1 hand
   monster when a face-up material's clause applies, and `legalMoves` offers "Synchro Summon X (A + B [hand])". M2 keeps its
   own procedures for now (its AI selects `m2-hand-synchro:<id>` procedures and its checks use their labels); to switch,
   register the clause on Cue / Reco / Mix / Clip / Track Maker, drop the procedures and update the AI. Check
   `req-synchro-hand-clause`.
4. **Summon-negation window after "immediately after this effect resolves".** M2 follows RULES_SCOPE §4 (no window, as
   for I:P Masquerena) for Clip / Kewl Tune Synchro / B2B / Remix; M3 opens a window when the effect is Chain Link 1
   (M3 #3). Please pick one reading engine-wide; M2's `synchroNow()` is the single place to change.
   **DONE** — see M3 #3: `synchroNow()` now calls `summonAfterResolution` (Clip / Kewl Tune Synchro / Remix as Chain Link 1
   can be negated after the Chain; B2B always responds to an activation, so its Synchro Summon never can).
5. **Shared cards (update of the note above).** M2 owns Fydraulis Harmonia (with its Extra Deck lock) and Kewl Tune B2B.
   Golden Cloud Beast - Malong and Wind Pegasus @Ignister are now left to M3 (it tracks Malong's Level change): M2
   registers its own versions only as a late fallback from `src/opponents/m2_kewltune/index.ts` if nobody did. M1's
   The Fallen & The Virtuous / Albion / Ecclesia are used as-is (the M2 AI answers their prompts generically).

## Engine maintainer — status of this round (2026-09-27)
Every request above carries its status inline (DONE / PARTIAL). Also done this round:
- **Performance** — `apply` copies the state with `cloneState` (`src/engine/clone.ts`): the event-log array is copied but
  its (never mutated) event objects are shared; cards, players and the Chain get a plain JS deep copy; continuous-effect
  lookups only visit cards that have continuous effects (cached per state copy). Engine time per AI-vs-AI game roughly
  halved (the random-play fuzz test: ~2.7 s → ~1.2 s; `tests/checks.test.ts`: ~1.7 s → ~1.1 s on a laptop). The remaining
  hot spot in locals-style games is the M2 AI's own planner (`src/opponents/m2_kewltune/model.ts` `keyOf` / `rec` /
  `applyMove`, up to ~2 s on some turn-1 hands on a laptop) — owner: M2 AI / Stage 4.
- **For UI / Duel owners** — the Damage Step window reuses kind `attack`; tell it apart with `s.battle?.stage === 'damage'`
  (pass label "No response (continue to damage calculation)"). Replayed attacks are listed as "… (replay)".

## Stage 3 (Duel / Locals / Lite opponents M4–M8)
Workarounds live in `src/opponents/lite/` and `src/duel/`.
1. **Prompt shape flag.** `ctx.chooseMany(title, opts, 1, 1)` produces a Prompt indistinguishable from `ctx.choose`
   (min = max = 1), so every answerer (engine `defaultAnswer`, the UI's PromptModal, the AIs) sends a single value and
   the effect rejects it ("Expected a list of choices"). Request: `Prompt.multi: boolean` set by `chooseMany`.
   Workaround: Lite effects call `pickMany()` (common.ts), which uses `choose` when at most one pick is possible.
   **DONE (Stage 4)** — `Prompt.multi: true` is set by `ctx.chooseMany`; `isMultiPrompt(prompt)` (engine/ai.ts) is the one
   test every answerer uses (engine `defaultAnswer`, the driver's passive policy, PromptModal, GameTable's auto-answer,
   M1/M2/M3 and Lite AIs, drills, the check harness — a single pick is wrapped in a list for a multi-select). The `pickMany`
   special case and M1's list of "multi" prompt titles were removed. Check `req-prompt-multi`.
2. **Rejected prompt answers can loop.** A rejected answer returns the old state with `pending.error` and
   `lastError: null`; a stateless AI then gives the same answer forever (seen with M1's Albion "Choose materials" prompt
   answered by the M7 Lite AI). Workaround: `bruteAnswer(state)` (src/opponents/lite/ai.ts) finds an accepted answer by
   trying options/subsets through `apply`; the Duel driver (`stepAI`) and the Lite AIs use it on a repeated error.
   Request (optional): expose the validation (e.g. `validAnswers(state, limit)`) or count retries in `Pending`.
   **DONE (Stage 4)** — `Pending.rejected` counts consecutive rejected answers to the same prompt; `validAnswer(state)`
   (engine/ai.ts, the former `bruteAnswer`, which stays as an alias) finds an answer the effect accepts; `guardAI(ai)`
   answers with it after `MAX_REJECTED_ANSWERS` (2) rejections. Every registered opponent AI is wrapped
   (engine/opponents.ts), and `runAI` and the UI driver `settle` apply the same rule. Check `req-rejected-answer-guard`.
3. **"Neither player can activate cards or effects in response" (Super Polymerization, #4 above).** Implemented for the
   Lite card as a `registerContinuous({ where: 'spellTrapZone', forbidActivation })` that forbids every activation while
   its own Chain Link is on top (so `anyActivation` opens no window). Forbidden Droplet's "same card type" restriction
   uses the same pattern. An engine-level link flag would still be cleaner.
   **DONE (Stage 4)** — the Lite Super Polymerization now uses `EffectDef.noResponses` (the continuous workaround was
   removed). Forbidden Droplet keeps its continuous (its restriction depends on the cards sent).
4. **Player-level Summon locks** (Blitzclique reveals, Branded Fusion/Opening, Sky Striker Linkage!, Fallen of the White
   Dragon): not enforced for the Lite decks; their AIs respect them. Same request as M2 #2.
5. **Take control / "banish until the End Phase" for monsters.** Lite helpers `takeControlUntilEnd`,
   `returnToOwnerField`, `returnControl` (common.ts) + delayed actions `lite-return-control` / `lite-return-banished`
   (Widow Anchor, Sky Striker Ace - Zeke). A Trap Monster banished "until" is left banished (judge call).
6. **Mech Beast Token card data** (#6 above) is still missing: Hideout in the Sky, Coulomb searches without the token.
   **DONE (Stage 4)** — the Lite Coulomb Special Summons the real `mech-beast-token` to your field ("and if you do" searches);
   the gotcha `gg-purge-05` and judge drill `jb-resp-12` use it too.

## Stage 4 (integration)
- **M3 missing in the browser** — `effects/index.ts` exported `Object.keys(import.meta.glob('./opp/*/index.ts', { eager: true }))`.
  Vite (dev and build) compiles that expression to the keys only, without importing the modules; Vitest imports them. M1
  and M2 were still loaded through their AI modules, M3 (whose AI deliberately avoids importing its effects) was not:
  the Rules dashboard showed 192/217 and M3 duels ran without card effects. The glob now lives in `effects/oppModules.ts`
  as its own binding, imported after the generic and player-deck modules (registration order generic → player deck → M1 → M2 → M3);
  `tests/hygiene.test.ts` forbids the pattern.
- **Magical Meltdown (M8 Lite)** registers `protectActivation` for its controller's Fusion-Summon activations (the drill
  `gg-iw-05` runs on it). **Scripted drill actions** accept `noResponses`, `activationUnnegatable` and `damageStep`
  (`gg-verdict-04`, `jb-resp-05`, `jb-resp-14`).
- **M2 AI performance** — each decision runs under `planDecision` (model.ts): a fixed node budget with iterative
  deepening and a per-decision memo (deterministic; no clock). Slowest decision ~2 s → ~250 ms (Node) / ~80 ms (Chromium).

## Stage 2 V4 (opponents agent: AIs vs Primite Traps)
The AIs' Primite Traps knowledge lives in `src/opponents/primite.ts` (threat tables, live Set cards, the Bagooska lock,
Mask of Restrict, attack risk); nothing below blocks the Stage 2 work.
1. **A `negate` event for continuous negation at resolution.** `resolveChain` negates a Chain Link through
   `negatedAtResolution` (Bagooska's Defense lock) or `effectsNegated` without emitting `{ t: 'negate', by }`; only the
   `resolve` event carries `negated: true` and the reason is in the log text. The Duel review / coach ("your Bagooska
   negated X") and the checks have to reconstruct it (`negatedFieldEffects` in `checks/opp/primite_helpers.ts`).
   Suggested: emit `{ t: 'negate', linkId, by: why, kind: 'effect' }` there.
2. **Mask of Restrict vs Tributes from the Deck.** `toGY` refuses a Tribute only from the hand or the field. Mitsurugi
   Ritual can Tribute from the Deck; the Lite M5 module now offers no Ritual plan at all under Mask (`canTribute`), so
   nothing depends on it, but the engine rule should say which reading it takes (judge call, RULES_SCOPE §4).
3. **Opponent Tribute costs vs Mask** — done in the opponents' own folders: every Tribute cost of M1–M8
   (Deception, Celtic Mystic, Ilia Silvia, JJ, Remix, Stardust, Accel Synchro Stardust, Santa Claws, Raye, Zero,
   Incredible Ecclesia, Wousu, Prayers, Great Purification) checks `tributeForbidden` in its `condition`
   (STAGE1_HANDOFF §9 gap closed for the opponents).
4. **Not an engine request (for Stage 3/4):** `src/duel/match.ts` passed the V3 deck id to `sidePlan`. Every opponent
   `sidePlan` treats any `vsDeck` that is not a meta deck id (`M1`–`M8`) as Primite Traps (`vsPrimite`).
   **DONE (V4 Stage 4)** — the call passes `'primite'`.

**Status after V4 Stage 4 (integration):**
- #1 **DONE** — `resolveChain` now emits `{ t: 'negate', linkId, by, kind: 'effect', atResolution: true }` when a Chain
  Link is negated only as it resolves (a continuous `negateAtResolution` such as Bagooska's Defense lock, or the card's
  effects being negated). The Duel review reads the negator from that event (no log parsing) and
  `negatedFieldEffects` (checks/opp/primite_helpers.ts) counts those events. Check `req-negate-at-resolution`.
- #2 **DONE** — the engine takes the broad reading: Mask of Restrict refuses a Tribute from the Deck as well as from the
  hand or field (`toGY` with `asMaterial: 'tribute' | 'ritual'`). Listed as a judge call in RULES_SCOPE §4. Check
  `ruling-mask-deck-tribute`.
- **Bagooska's Standby Phase detach** (found in integration): it was a mandatory trigger effect, so Bagooska's own
  Defense lock negated it and the monster kept its materials forever. Konami's OCG database (card FAQ, 2021-04-28) says
  it is not an effect but a condition for keeping the monster on the field, and builds no Chain Block. It is now a
  maintenance rule (`registerMaintenance` in effects/registry.ts, applied by `passTurn` at the start of the turn
  player's Standby Phase): no Chain, cannot be negated; in Defense Position it still detaches. Checks `bagooska-upkeep`,
  `bagooska-upkeep-destroy`.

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
   exported map. Every Odion response (Ash, Dominus, Solemn Warning, Verdict, Songs, Impermanence, Divine Serpent's
   trigger, Inspector Boarder's count) already adjudicates these links correctly.
2. **Replay rule for direct attacks.** When the defending player gains a monster during the Battle Step (Apophis the
   Serpent flipped in response to a direct attack), the attack must be replayed (the attacker may choose a new target
   or cancel). `battleStep` only replays when the attack target leaves the field (`commands.ts` ~l.670). Ground School
   table `gs-battle-table` and the gotcha content teach this; the drill detects support with a probe and becomes
   interactive by itself once fixed (`src/tutorials/tableDrills.ts`, `replaySupported`).
3. **"The activation cannot be negated" (Magical Meltdown, M8).** A link flag (e.g. `link.data.activationUnnegatable`)
   that `negateLink(..., 'activation')` honors (Verdict of Anubis / Solemn Warning / Solemn Judgment can still be
   activated but fail; Dominus negates the EFFECT: QA 23472). Needed by gotcha `gg-iw-05` and judge drill `jb-resp-06`.
4. **"Neither player can activate cards or effects in response" (Super Polymerization, M7).** A link flag honored by
   `canActivate` for every effect (today only `forbidMonsterResponses` exists). Needed by gotcha `gg-verdict-04` and
   judge drill `jb-resp-05`.
5. **Damage Step windows.** Counter Traps (Verdict of Anubis) and ATK/DEF modifiers can be activated in the Damage Step
   before damage calculation; other Quick Effects cannot. Judge drill `jb-resp-14` (verified as text only).
6. **Mech Beast Token card data** (M6 Hideout in the Sky, Coulomb) for Stage 1/3 data owners: gotcha `gg-purge-05`
   logs the token instead of Summoning it.

## M1 (Light and Darkness Ritual)
1. **"Cannot be banished by your opponent's card effects" (Magician of Dark Chaos - Black Chaos).** Its text: "Spells/Traps
   you control cannot be destroyed, or banished, by your opponent's card effects". Destruction is implemented with
   `registerContinuous({ cannotBeDestroyed })`, but `banish()` in `state.ts` consults no protection. Request: a
   `cannotBeBanished?: (s, self, target, src?: SourceInfo) => boolean` hook in `ContinuousDef`, checked by `banish(s, uid,
   opts)` when the card is on the field and the banish comes from a card effect (`opts.byPlayer` / a `src` like
   `destroy`), returning without moving the card (log "cannot be banished"). Odion interaction it fixes: Primite
   Drillbeam on a face-up Mind Shuffle while MoDC is on the field should negate it but NOT banish it (today it is
   banished). Until then MoDC is flagged `partial` in the Library.
2. **Shared-card convention followed.** M1 registers The Fallen & The Virtuous, Albion, Ecclesia, Ragged Records of
   Rites and Dharc only if `claimed(id)` is false (ids of other modules present) — see M2's note above. `opp/m1_ladr`
   loads first, so today M1's versions are the registered ones; the M1 AI finds those cards by card id as a fallback.
3. (Nice to have) **"The next damage you take becomes 0" (Griffoh).** `turnMem.noDamage` makes all damage 0 for the rest
   of the turn; a one-shot shield consumed by the next battle/effect damage instance (`hurt`/`inflictDamage`) would
   model Griffoh exactly.

## M3 (Elfnote)
Workarounds live in `src/engine/effects/opp/m3_elfnote/util.ts`; each request says what to replace once the engine has it.
1. **Level modifiers.** `levelOf` (`state.ts`) reads printed Levels only. Elfnote needs "+3 until the end of this turn"
   (Elfnote Power Patron), "-3 to all Level 4+ monsters" (Strelitzia), "±1" (Golden Cloud Beast - Malong), "-2" (F.A.
   Dawn Dragster; its ATK is Level × 300), and M2's Kewl Tune B2B needs "+2 to the opponent's monsters". Request: a
   `levelMod?: (s, self, target) => number` hook in `ContinuousDef` plus per-instance modifiers (e.g.
   `CardInstance.levelMods: { d: number; untilTurn?: number }[]`) honoured by `levelOf`, so `validateSynchro` /
   `validateXyz` / Ritual checks and Inspector-style counts see them. Workaround: `card.mem.m3Lv` + `lvl()`, honoured by
   the Synchro Summons this module performs itself (EPP, Accel Synchro Stardust) and by Dawn Dragster; the engine's own
   `synchroSummon` command still uses printed Levels.
2. **Attack restrictions.** No hook for "cannot declare attacks, except with …" / "cannot attack, except to attack X".
   Needed by Elfnote June Pride (both players: only center-zone monsters attack), Elfnotes: Rhapsodia of Madness (the
   opponent's monsters can only attack the center monster), Prohibited Power Patron Portal - Terminus (only "Power
   Patron" monsters attack). Request: `forbidAttack?: (s, self, attacker: CardInstance, target: CardInstance | null) =>
   string | null` in `ContinuousDef`, checked by `attack()` in `commands.ts` and by the attack moves in `legal.ts`.
   Workaround: June Pride / Terminus maintain `cannotAttack` flags from a state effect (`refreshAttackLocks`); Rhapsodia's
   target restriction is NOT enforced for the user's attacks (flagged partial).
3. **Summon-negation window for "immediately after this effect resolves, Synchro/Link Summon".** When such an effect
   (EPP, Accel Synchro Stardust Dragon; also I:P Masquerena, M2's Clip) resolves as Chain Link 1, the Summon happens in
   an open game state and the opponent can negate it (Solemn Warning on June Pride is taught by the curriculum). Request:
   an API such as `queueInherentSummon(s, player, uid, kind)` that `resolveChain`/`pass()` turn into `beginSummon` after
   the Chain (materials' "sent as material" triggers collected after the Summon completes or is negated). Workaround:
   the monster is placed during resolution with `mem.m3PendingSummon`; a state effect calls `beginSummon` right after
   the Chain and hides the pending events from `collectTriggers` until the window closes (`openPendingSummon` /
   `restoreCursor`). Mid-Chain (Chain Link 2+) the Summon completes at once. Note for RULES_SCOPE §4: the engine's
   Masquerena judge call ("no window") differs from this CL1 reading; please align one way.
4. **Procedure Summons to the opponent's field** (Santa Claws; Lava Golem in other Elfnote lists). `procedureSummonCmd`
   always places the monster on the Summoner's field. Request: `SummonProcedure.toOpponent` (or a `player` returned by
   `perform`). Workaround: Santa Claws is an activated effect (flagged partial: Solemn Warning answers its activation).
5. **Pendulum-Zone Trigger Effects are Spell effects.** `isMonsterEffect` only excludes `kind: 'pendulum'`, which cannot
   be a trigger. Junoldo's Pendulum Effect ("If a Power Patron/Elfnote monster is Special Summoned …") is registered as
   `kind: 'trigger', from: ['pzone']` and is therefore counted as a monster effect (Inspector Boarder, Dominus locks).
   Request: treat any effect activated from `pzone` as a Spell effect (or add a `pendulumTrigger` flag).
6. **Shared-card convention followed** (see M2's note): Fydraulis Harmonia, Golden Cloud Beast - Malong, Wind Pegasus
   @Ignister, Chaos Angel and Pot of Sloth are registered by M3 only if `claimed(id)` is false when `opp/m3_elfnote`
   loads (today M2 owns Harmonia/Malong/Pegasus/Kewl Tune B2B; the M3 AI finds those cards by card id).

## M2 (Kewl Tune)
Workarounds live in `src/engine/effects/opp/m2_kewltune/core.ts`.
1. **Level modifiers** (+1 to M3 #1). Kewl Tune B2B: "The Levels of monsters your opponent controls are increased by
   2"; Kewl Tune RS: "…with 1700 or less original ATK are increased by 1". No workaround: both are flagged `partial`
   (they matter against Odion's Angel Trumpeter Synchro and Xyz math).
2. **Player-level restrictions.** "For the rest of this turn you cannot Special Summon, except Tuners" (Cue, JJ, Kewl
   Tune Synchro), "you cannot Special Summon from the Extra Deck, except Synchro Monsters" (Synchro Overtake, Over
   Tuning), Harmonia's "you cannot activate the effects of monsters Special Summoned from the Extra Deck until the end of
   your next turn, except Synchro Monsters". Request: a list of restrictions in `PlayerFlags` (e.g. `{ id, untilTurn,
   forbidSummon?, forbidActivation? }` or a declarative form) honoured by `summonForbidden` / `activationForbidden`.
   Workaround: flags in `turnMem`/`duelMem` enforced by unnegatable continuous effects anchored on the deck's own cards
   in the field/GY/banishment/hand (`LOCK_ANCHORS`); it only fails if every anchor card is back in the Deck.
3. **Synchro Materials from the hand** ("If this card on the field would be used as Synchro Material, 1 Tuner in your
   hand can be used as 1 of the other materials": Cue, Reco, Mix, Clip, Track Maker). Request: a hand-material hook in
   `validateSynchro` / `legalMoves`. Workaround: one Summon procedure per M2 Synchro (`m2-hand-synchro:<id>`, kind
   `synchro`, opens the Summon-negation window, materials sent "as Synchro Material") + `offerSynchro()` for the
   "then immediately after this effect resolves, you can Synchro Summon" clauses. The engine's `synchroSummon` command
   stays field-only (M2 registers the material requirements, so it also works for field-only Synchros).
4. **Summon-negation window after "immediately after this effect resolves".** M2 follows RULES_SCOPE §4 (no window, as
   for I:P Masquerena) for Clip / Kewl Tune Synchro / B2B / Remix; M3 opens a window when the effect is Chain Link 1
   (M3 #3). Please pick one reading engine-wide; M2's `synchroNow()` is the single place to change.
5. **Shared cards (update of the note above).** M2 owns Fydraulis Harmonia (with its Extra Deck lock) and Kewl Tune B2B.
   Golden Cloud Beast - Malong and Wind Pegasus @Ignister are now left to M3 (it tracks Malong's Level change): M2
   registers its own versions only as a late fallback from `src/opponents/m2_kewltune/index.ts` if nobody did. M1's
   The Fallen & The Virtuous / Albion / Ecclesia are used as-is (the M2 AI answers their prompts generically).

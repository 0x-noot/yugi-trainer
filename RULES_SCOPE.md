# Rules Scope (V4 engine — Primite Traps)

What the deterministic engine (`src/engine`) supports, how it models it, and what is simplified, unsupported or a
**judge call**. Legality is decided only here. Every claim below is exercised by a regression check in
`src/engine/checks/` (run by `yarn test` and the in-app Rules dashboard, `#/rules`).

## 1. Model
- `apply(state, command)` is pure: the state is copied with `cloneState` (cards, players, Chain… are copied; the event
  log array is copied but its event objects — never mutated — are shared, so long duels and AI lookahead stay cheap).
  Effects are TypeScript functions that call `ctx.choose(...)`;
  a missing decision returns a `pending` prompt and the same command is re-issued with the answer appended
  (deterministic re-execution: undo, replay and puzzles come for free). Prompts carry the player who must answer (the
  opponent answers its own choices, e.g. Dominus Spark's "your opponent can Special Summon"). `ctx.chooseMany` prompts
  are flagged `multi` (their answer is a list, even for "choose 1"); a rejected answer re-asks the same prompt with the
  reason and a `rejected` count, and the AI drivers switch to the engine's `validAnswer` after 2 rejections, so no
  answerer can loop.
- `GameState`: two players (LP, Deck, hand, GY, banished, Extra Deck, 5 Main Monster Zones, 5 Spell & Trap Zones,
  Field Zone, 2 Pendulum Zones), 2 shared Extra Monster Zones, the Chain, the priority window, pending triggers, the
  Summon in progress, delayed End Phase actions, an event log and a seeded RNG.
- **Current card properties** (`state.ts`): `currentName` (name changes such as "this card's name becomes 'Dark
  Magician' while on the field"), `levelOf` / `attributeOf` / `raceOf` / `originalAtk` / `currentAtk` (Trap Monsters use
  their printed monster stats; continuous and timed ATK modifiers apply), `isNormalMonsterNow`, `isTrapNow` (false for
  Paleozoic Olenoides Summoned as a monster: "NOT treated as a Trap Card"), `isMonsterNow`.
  `levelOf` includes **Level modifiers**: per-card ones (`addLevelMod`: "+3 until the end of this turn", reset when the
  card leaves its location) and continuous ones (`ContinuousDef.levelMod`: Kewl Tune B2B / RS); a monster with a Level
  never goes below Level 1; `printedLevelOf` ignores modifiers. Synchro / Xyz / Ritual checks all read `levelOf`.
- **Continuous effects** (`continuous.ts`) are registered per card and queried by the engine: name changes, ATK/DEF
  modifiers, "cannot be destroyed", "cannot be targeted", "unaffected" (Paleozoic: unaffected by monster effects),
  activation restrictions, Summon restrictions, permissions ("activate 1 Trap the turn it was Set"), bookkeeping hooks,
  "negate at resolution" (Bagooska; the engine emits a `negate` event flagged `atResolution`, so reviews and checks see
  who negated it), battle hooks, state effects (Bagooska's position change — monsters unaffected by
  monster effects keep their position), Level modifiers, "cannot be banished by your opponent's card effects"
  (`cannotBeBanished`, Magician of Dark Chaos), "the activation … cannot be negated" (`protectActivation`, Magical
  Meltdown), attack bans (`forbidAttack`, Swords of Revealing Light) and Tribute bans (`forbidTribute`, Mask of
  Restrict). They stop applying while their card's effects are negated.
- **Timed modifiers on a card** (`addTimedMod`, continuous.ts): "until the end of your opponent's turn, it gains 1000
  ATK/DEF and cannot be destroyed by card effects" (Eldlich), "cannot be destroyed by battle until the end of your
  opponent's turn" (Primite Roar). Stored on the card: they end when it leaves the field or is flipped face-down.
- **Rule hooks** (`registerStateHook`): run after every action and after each Chain Link resolves, whether or not a
  card is on the field — Call of the Haunted's two "linked" destruction clauses (they start no Chain).
- **Player restrictions** (`registerRestriction` + `addRestriction`, continuous.ts): "for the rest of this turn you cannot
  Special Summon, except Tuners" is stored as data in the player's flags until a turn number, so it holds even if the
  card that imposed it leaves the field (it is not an effect of a card on the field and cannot be negated). A
  restriction can forbid Summons (it receives where the monster comes from: The Black Goat Laughs allows the GY),
  activations, or attacks (Arc Rebellion Xyz Dragon: "you cannot declare attacks with other monsters").
- **Hidden effects** (`registerHidden`): real EffectDefs activatable only by id (drill scripts); never listed by
  `legalMoves`, the AIs or the Library, but answered by your cards through their tags.

## 2. Priority windows (who may act)
| Window | When | Who / what |
|---|---|---|
| `response` | after every activation | the other player (or the activating player first if one of their "when a card is activated" triggers is armed); 2 consecutive passes resolve the Chain |
| `trigger` | Trigger Effects are waiting | SEGOC: the turn player places theirs first, then the non-turn player; mandatory triggers cannot be declined |
| `summon` | an inherent Summon (Normal, Tribute, Flip, Synchro, Xyz, Link, Pendulum, "Special Summoned by its own procedure") would happen | the opponent may negate it (Solemn Warning / Judgment / Strike); opened only if they can |
| `quick` | open game state after a Summon, a resolved Chain, entering the Battle Phase / Main Phase 2 / End Phase, an attack | the **non-turn player** gets priority — the user can respond on the AI's turn and the AI on the user's turn; opened only if that player has something to activate |
| `attack` | after an attack declaration (Battle Step) | defender, then attacker. "When an opponent's monster declares an attack" Traps (Storming Mirror Force, Magic Cylinder, Odd-Eyes Absolute Dragon) are legal only here, at the declaration (`attackDeclaration`): not after a Chain resolved in the Battle Step, not in the Damage Step |
| `attack` with `battle.stage === 'damage'` | Damage Step, before damage calculation | turn player, then non-turn player — only Counter Traps and cards that change ATK/DEF (`EffectDef.damageStep`); opened only if one of them can |

Spell Speed: Spell Speed 1 only in your own open Main Phase; Spell Speed 2 (Quick Effects, Quick-Play Spells, Traps) in
any window you hold; only Spell Speed 3 (Counter Traps) can be chained to a Counter Trap. A Chain Link flagged
`noResponses` ("Neither player can activate cards or effects in response to this card's activation", Super
Polymerization) accepts no Chain Link at all, Counter Traps and armed triggers included.

**Damage Step** (rulebook v10 p.23 "Damage Step Rules": "you can only activate Counter Trap Cards, or cards with effects
that directly change a monster's ATK or DEF … only … up until the start of damage calculation"): from the start of the
Damage Step until damage calculation, only Counter Traps, Trigger Effects and effects flagged `damageStep: true` (ATK/DEF
modifiers, "during the Damage Step") can be activated — e.g. Solemn Strike can answer a start-of-Damage-Step monster
trigger, Infinite Impermanence / Dominus / Book of Moon cannot. After damage calculation, until the Damage Step ends (the
battle-destruction triggers' Chain), only Counter Traps and Trigger Effects.

**"When a monster is Summoned"** (Torrential Tribute, Bottomless Trap Hole; `summonResponse` in commands.ts): the
engine records the last successful Summon (`GameState.summonMoment`): an inherent Summon once its Summon-negation window
is over (a negated Summon never counts: it did not happen), or a Summon performed by the Chain Link that resolved last.
These Traps can be activated in the open game state right after it (either player: the turn player in the open state,
the other player in the `quick` window), or in the Chain that starts there (after the summoned monster's triggers). The
moment ends as soon as anything else happens (a Chain resolves, another Summon, an attack, a phase change). A Set is not
a Summon.

**Summons and windows**: Summons performed *as part of* an effect (Special Summon from the Deck, Ritual/Fusion Spells,
Accel Synchro's "Special Summon Stardust Dragon") open no Summon-negation window (answer the activation instead). Summons
performed "immediately after this effect resolves" follow §4a.

## 3. Supported mechanics
| Mechanic | Notes |
|---|---|
| Duel start, draw, phases, turn 1 (no draw, no Battle Phase for the first player) | Standby Phase stops only if something triggers there; the End Phase runs delayed actions, then offers a quick window |
| Maintenance conditions (`registerMaintenance`) | applied to the turn player's face-up monsters at the start of their Standby Phase, before any trigger: no Chain Block, cannot be responded to or negated. Number 41: Bagooska's "detach 1 material … If you cannot, destroy it" — Konami's OCG database (card FAQ 補足情報, 2021-04-28): "効果として扱いません。このモンスターをフィールドに維持するための条件です" (not treated as an effect; a condition for keeping it on the field) and "チェーンブロックは作られません" (no Chain Block). So Bagooska's own Defense lock does **not** negate it: in Defense Position it still uses a material every one of your Standby Phases and is destroyed when it has none |
| Normal Summon / Set, Tribute Summon / Tribute Set (Level 5–6: 1, Level 7+: 2), Flip Summon | per-card Tribute rules (`registerTributeRule`): count, Tributes from either side, "to that side of the field", cannot be Set — e.g. The Winged Dragon of Ra - Sphere Mode. Mask of Restrict: no Tribute Summons |
| "Cannot be Normal Summoned/Set" monsters, Ritual and Extra Deck monsters | never offered as a Normal Summon |
| Special Summon by effect | zone rules (Link/face-up Pendulum from the Extra Deck need the EMZ or a linked zone); printed Summon conditions (`registerSummonCondition`) |
| Summon procedures (`registerProcedure`) | Black Chaos (once per turn), TY-PHON's and Divine Arsenal AA-ZEUS's alternative Xyz Summons (AA-ZEUS: once per turn, after an Xyz Monster battled this turn; materials transferred); they start no Chain and can be Solemn-Warninged. `toOpponent` = "Special Summon this card to your opponent's field" (Kaiju / Lava Golem / Santa Claws style): their control, your Summon, their Summon-negation window; `phases` / `position` for procedures outside the Main Phase or in Defense Position |
| Synchro Summon | 1 Tuner + non-Tuners, Levels (with modifiers) must add up; Trap Monsters use their monster Level; hand-material clauses ("1 Tuner in your hand can be used as 1 of the other materials", `registerSynchroHandClause`): at most 1 monster from the hand, only with a face-up material whose clause applies |
| Summons "immediately after this effect resolves" (`summonAfterResolution`) | I:P Masquerena, Elfnote Power Patron, Accel Synchro Stardust Dragon, Kewl Tune Clip / Synchro / Remix / B2B: as Chain Link 1 the Summon happens after the Chain and can be negated; at Chain Link 2+ it happens mid-Chain and cannot (§4a) |
| Tokens | `specialSummonToken(ctx, id, { toOpponent })`: Primal Being Token (Nibiru), Mech Beast Token (Hideout in the Sky, Coulomb); Tokens vanish when they leave the field |
| Xyz Summon | same-Level materials; face-up Attack or Defense Position (`xyzSummon.position`, the "in Defense Position" move — Bagooska); Trap Monsters attached as material become plain Trap Cards; detach as cost; materials go to the GY when the Xyz leaves; rank-ups by effect (Raider's Knight → Arc Rebellion Xyz Dragon: treated as an Xyz Summon, materials transferred) |
| Link Summon | Link Rating arithmetic (a Link Monster material counts as 1 or its rating), EMZ / linked-zone placement, per-card material filters |
| Fusion Summon by effect (`performFusionSummon`) and by procedure | material requirements per card (`registerFusion`) |
| Ritual Summon by effect (`performRitualSummon`) | "equal" or "equal or exceed" Levels, Tribute from hand/field, optional GY banish (for Light and Darkness Ritual). Mask of Restrict: no Tributes from the hand or field (GY banishes: judge call, §4) |
| Pendulum rule | rulebook v10 ("Whenever one of your Pendulum Monster Cards on the field (regardless of which Zone it is in, or even if it is a monster or not) would be sent to the Graveyard, place it face-up on your Extra Deck instead"): destroyed, Tributed, used as Link/Synchro/Fusion material, sent by an effect — face-up or face-down. Detached Xyz Material is not on the field: it goes to the GY; so do Pendulum cards discarded or sent from the hand or Deck. A Pendulum Xyz Monster (Odd-Eyes Rebellion Dragon) goes to the Extra Deck face-up, its materials to the GY. Bounced/shuffled cards return face-down. `faceUpExtraCount(s, p)` for the UI |
| Pendulum Summon | the procedure exists (pre-V3 engine) but is **out of scope** for Primite Traps: no scripted line, no curriculum, and Odd-Eyes Rebellion Dragon's "Pendulum Summon this face-up card from your Extra Deck" is not simulated (§5). Pendulum Zones (Scales) and their effects work (Arc Pendulum's Pendulum Effect) |
| Material text parser | "2 Level 4 monsters", "1 Tuner + 1+ non-Tuner monsters", "2 Effect Monsters", "2 monsters, except Tokens", "2 non-Link Monsters", "1 Normal Monster"… Anything else must be registered explicitly |
| Traps | Set; cannot be activated the turn they were Set unless allowed (a card that Sets "it can be activated this turn", Solemn Accusation by revealing another Set Trap); activation from the hand where the card allows it (Infinite Impermanence, Dominus cards, Evenly Matched); Normal / Continuous / Counter |
| Trap Monsters | generic primitive (`summonSelfAsTrapMonster`, `trapMonster` stats): a Trap that Special Summons itself as a monster is a monster AND still a Trap. Paleozoic Olenoides is the exception it was built for: Summoned from the GY as a Normal Monster, "NOT treated as a Trap Card" (`trapMonster.notTrap`), unaffected by monster effects, banished when it leaves the field |
| Normal Spells that stay | "After this card's activation, it remains on the field" (Swords of Revealing Light: `link.data.remainOnField`); its End Phase destruction is scheduled on the opponent's 3rd turn |
| Quick-Play Spells | from the hand only on your turn; Set: not the turn they were Set |
| Field Spells | Field Zone, replacing the old one; name change while in the Field Zone |
| Chains | LIFO resolution; negating the ACTIVATION sends a Continuous/Field card to the GY, negating the EFFECT leaves it face-up; Normal/Quick-Play/Ritual Spells and Normal/Counter Traps go to the GY after resolving |
| "The activation cannot be negated" | `ChainLink.activationUnnegatable` (or a continuous `protectActivation`, Magical Meltdown): Solemn Warning / Solemn Judgment / Ghost Belle can still be activated but negate nothing, so their "and if you do, destroy it" part does not happen; EFFECT negation (Dominus Impulse, Ash Blossom) still works (Konami QA 23472) |
| Pendulum Zone | a card in a Pendulum Zone is a Spell Card: every effect activated there (Pendulum Effects, including Trigger ones such as Junoldo's) is a Spell effect — not blocked by Dominus attribute locks or Lordly Lode's restriction (Odd-Eyes Arc Pendulum Dragon's Pendulum Effect) |
| Costs vs effects | everything done in `activate` (discard, Tribute, detach, LP, reveal, banish) is a cost and stays paid if negated |
| LP costs | `payLP` — cannot be activated without enough LP (Solemn Warning 2000, Solemn Strike 1500, Cosmic Cyclone 1000, Solemn Judgment half) |
| Once per turn | hard (per player, per card name, per effect), soft ("Once per turn:", per card — resets when it leaves the field), "You can only activate 1 X per turn" |
| Tags (what an effect *includes*) | search, ssFromDeck, sendDeckToGY (Ash, Dominus Purge, Droll), specialSummon (Dominus Impulse, Solemn Warning), ssFromGY / gyToHand / banishFromGY (Ghost Belle)… decided at activation |
| Summon negation | Solemn Warning (any Summon or an activation that Special Summons), Solemn Judgment (any Summon or a Spell/Trap Card activation), Solemn Strike (Special Summons or monster effects); a negated Summon is destroyed, does not count as Summoned, Tributes/materials stay used, a negated Normal Summon still uses the Normal Summon |
| Persistent restrictions | Dominus drawbacks (rest of the Duel), Primite Lordly Lode (YOU cannot activate the effects of Special Summoned monsters on the field this turn; continuous effects still apply), TY-PHON (no Summons), Artifact Lancea (no banishing), Called by the Grave / Crossout Designator (those names' activations are negated), The Black Goat Laughs (no Special Summons of a name except from the GY / no effects of a name on the field), Arc Rebellion Xyz Dragon (no attacks with other monsters), Kewl Tune's "except Tuners" / "except Synchro Monsters" locks and Fydraulis Harmonia (`registerRestriction`) |
| Tribute ban | Mask of Restrict (`forbidTribute`): no Tribute Summons, no Tribute costs (the action is refused), no Ritual Tributes from the hand, field **or Deck** (§4), Nibiru cannot be activated; a Tribute made while an effect resolves simply does not happen |
| Banish protection | "cannot be banished by your opponent's card effects" (Magician of Dark Chaos protects its controller's Spells/Traps): Primite Drillbeam still negates Mind Shuffle but cannot banish it; banishing that is not "by a card effect" (Evenly Matched's own procedure, QA 21194 / 21243) ignores it |
| Damage | Pot of Prosperity halving, "no damage this turn" (Dark Ruler No More), and one-shot shields: "the next battle or effect damage you take this turn becomes 0" (Griffoh, `shieldNextDamage`) is used up by the next instance and expires at the end of the turn |
| Infinite Impermanence column rider | Set before activation and still on the field: other Spell/Trap effects in its column are negated this turn |
| Battle | attack declaration window (Battle Step), Trigger Effects after a Battle-Step Chain, start-of-Damage-Step triggers (Prohibited Power Patron Portal - Terminus), the Damage Step window, damage calculation, "cannot be destroyed by battle" (continuous, or timed: Primite Roar), "neither monster is destroyed by this battle" (`noBattleDestruction`) |
| Attack restrictions | `ContinuousDef.forbidAttack` ("cannot declare attacks, except with …", "cannot attack, except to attack X") filters the attack moves and refuses the command |
| Attack negation | "negate the attack" (Magic Cylinder, Odd-Eyes Absolute Dragon) ends the battle; the monster has used its attack |
| Replay | rulebook p.22 "Replay Rules during the Battle Step": if the attack target leaves the field or the number of monsters the defender controls changes before the Damage Step (e.g. Paleozoic Olenoides jumping out of the GY against a direct attack), the attack is replayed: the same monster may attack again (a new target, or directly) without using another attack, or the player may do something else; once another monster declares an attack (or the phase changes) the first one counts as having attacked. A target that leaves during the Damage Step causes no replay (no damage calculation) |
| Unaffected / untargetable | generic hooks; effects check `canAffect` / `targetFrom` (ready for Black Luster Soldier / Magician of Dark Chaos in Stage 2) |
| AI | `decide(state, player) -> Command` (`src/engine/ai.ts`), baseline AI, `runAI` for AI-vs-AI, `policyFromAI` for the driver, opponent registry `src/engine/opponents.ts` |

## 4. Judge calls (the engine picks one reading; the curriculum must say "judge call")
| Situation | Engine reading | Other reading |
|---|---|---|
| A Dominus card activated from the hand is negated | the drawback still applies (it is applied on activation) | the drawback only applies if it resolves |
| Primite Roar: "the declared Normal Monsters and "Primite" monsters you control cannot be destroyed by battle (until the end of your opponent's turn)" | applies to the monsters you control when Roar resolves (the one it Summons afterwards is not covered) — the conservative reading | a floating effect for the whole period (PSCT without "currently"), which also covers monsters Summoned later |
| Primite Roar vs Ash Blossom when you control monsters (the "then … you can Special Summon from your Deck" clause will not apply) | Ash can be chained: the effect includes a Special Summon from the Deck | Ash cannot, because the Summon cannot happen |
| "When a monster is Summoned" Traps after a Summon made during a Chain | only the Summons of the Chain Link that resolved LAST count; if another Chain Link resolved after the Summon, Torrential / Bottomless missed the timing — the conservative reading | any Summon during the Chain counts once the Chain is over |
| Mask of Restrict vs a Ritual Summon that banishes monsters from the GY "instead of" Tributing (Light and Darkness Ritual) | GY banishes are not Tributes: that part is allowed; Tributes from the hand/field are not | the whole Ritual Summon is "a Tribute" and cannot be performed |
| A face-down Bagooska (Book of Moon) in your Standby Phase | no upkeep: a face-down monster's text does not apply, so nothing is detached | the upkeep is "not an effect", so it still applies face-down (no source found) |
| Mask of Restrict vs a Tribute from the Deck (Mitsurugi Rituals that can Tribute from the Deck) | refused like any other Tribute ("Neither player can Tribute cards" names no location); the M5 Lite AI does not try a Ritual under Mask | only Tributes from the hand/field are stopped |
| Book of Moon: Flip Summoning the monster the same turn | not allowed (treated like a position change this turn) — conservative | allowed if it was not Summoned/Set this turn |
| Daigusto Emeral's shuffle effect when a target left the GY | the remaining targets are shuffled, no draw | shuffle and draw anyway / nothing happens |
| Paleozoic Olenoides' GY effect (the TCG print omits "you can") | optional (the OCG text says "can activate") | mandatory |
| Harpie's Feather Duster / "Spells and Traps you control" vs Trap Monsters | Trap Monsters are Traps (destroyed / counted); Paleozoic Summoned as a monster is not ("NOT treated as a Trap Card") | only cards in the Spell & Trap Zone |
| Effects that negate an activation (Ghost Belle, Stardust Dragon) or an effect (Ash Blossom) in the Damage Step | not allowed: the TCG rulebook lists only Counter Traps and ATK/DEF changers (cards that also change ATK, such as Crystal Wing Synchro Dragon, are allowed) | the OCG rules also allow effects that negate the activation of a card or effect during the Damage Step |

### 4a. Summons "immediately after this effect resolves" (resolved — no longer a judge call)
Cards: I:P Masquerena ("immediately after this effect resolves, Link Summon…"), Elfnote Power Patron (→ Elfnote June
Pride), Accel Synchro Stardust Dragon (its second Synchro), Kewl Tune Clip / Kewl Tune Synchro / Remix / B2B.

**Engine reading (`summonAfterResolution`, commands.ts):**
1. The Summon is not part of the effect: it is performed right after the effect has resolved, as a Summon that starts no
   Chain (rulebook v10 p.28 "Actions which cannot be Chained to": "Summoning a monster … [is] not [an] effect activation
   and therefore you cannot respond … using a Chain"; rules digest "Summoning windows": Summon negation "happens as the
   summon occurs").
2. If the effect resolved as **Chain Link 1**, the Chain is over when the Summon happens: it is performed in an open game
   state, exactly like an inherent Summon, so the opponent gets the Summon-negation window (Solemn Warning / Judgment /
   Strike). Precedent: Konami QA 16986 on Soul Exchange, whose Tribute Summon "happens right after its Chain Link
   resolves" — "As Chain Link 1, its Tribute Summon can be negated by a Solemn" (re-pulled from db.ygoresources.com in
   `ygo-meta-breaker/work/redteam/S1_rt_a.md` §B; QA 16178 / 24196 on effect-performed Tribute Summons in `S2_rt_a.md`).
   The red-team audit `R3_FB3_rt_a.md` likewise lists Solemn Strike as negating "the inherent Synchro Summons, including
   the 'immediately after this effect resolves' ones". Note: the external player guide's Thunder King Rai-Oh row says it
   "can't stop … 'immediately after this effect resolves' Synchros"; under this reading that is only true when the effect
   was chained (Chain Link 2+) — flagged for the curriculum owner.
3. If it was **Chain Link 2 or higher**, the Summon happens while the rest of the Chain is still resolving; no card can be
   activated during a Chain's resolution, so it cannot be negated (Kewl Tune B2B always responds to an activation, so its
   Synchro Summon never can).
4. Summons that are **part of** an effect (Special Summon from the Deck/GY, Ritual Summons by Ritual Spells, Fusion
   Summons by Fusion Spells, Accel Synchro's "Special Summon Stardust Dragon (treated as a Synchro Summon)") are never
   negatable by Summon negation, whatever their Chain Link: answer the activation (Solemn Warning / Dominus Impulse on the
   effect that Special Summons).

Both I:P Masquerena (your Extra Deck) and Elfnote Power Patron → June Pride (M3) now follow this reading, as do M2's
Kewl Tune Synchro Summons (`synchroNow`) and M3's Accel Synchro Stardust Dragon. Curriculum: "Solemn Warning can negate
the June Pride / Masquerena Summon when it comes from the only effect on the Chain; not when that effect was chained."

## 5. Simplified / unsupported (never fabricated)
| Item | Status |
|---|---|
| "When … you can" missing the timing | not modeled (optional "When" triggers never miss timing) |
| Damage Step sub-steps | start of the Damage Step (triggers), one activation window before damage calculation, damage calculation, end of the Damage Step (triggers; Counter Traps only); no separate "during damage calculation" window |
| Priority after a Chain resolves inside the Battle Step | Trigger Effects and a replay are handled, then the battle moves on to the Damage Step (no second open window in the Battle Step) |
| Evenly Matched | activation timing approximated (any open moment of the opponent's Battle Phase) |
| Artifact Lancea | Setting it as a Spell / its revive when destroyed while Set |
| Number 60: Dugares | the skipped phase is not enforced |
| Pendulum Summoning | out of scope for Primite Traps (no line uses it); Odd-Eyes Rebellion Dragon cannot be Pendulum Summoned from the face-up Extra Deck |
| Skull Invitation | the cards sent to the GY during one action or Chain are counted together (one damage instance per owner) |
| Arc Rebellion Xyz Dragon | its ATK gain counts face-up monsters only |
| Call of the Haunted | its "linked" destruction is applied after the action / Chain Link that removed the other card (not in the middle of an effect) |
| The Winged Dragon of Ra - Sphere Mode | control return in the End Phase of the next turn, its Tribute effect, "cannot be targeted for attacks" |
| Pot of Prosperity | the rest go to the bottom in excavation order |
| Crossout Designator | continuous effects of cards of that name that arrive later in the turn |
| Cards of the meta decks (M1–M8) | M1–M3 (Full): every card their lines use is real engine code (`src/engine/effects/opp/<deck>/`); M4–M8 (Lite): simplified effects with correct tags on the real cards (`src/opponents/lite/`), secondary clauses listed per card in the Library ("lite: …"); the remaining cards of those lists are data only |

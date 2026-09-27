# Rules Scope (V3 engine)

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
- **Current card properties** (`state.ts`): `currentName` (name changes such as Treasures of the Kings → "Temple of the
  Kings" in the Field Zone), `levelOf` / `attributeOf` / `raceOf` / `originalAtk` / `currentAtk` (Trap Monsters use
  their printed monster stats; continuous ATK modifiers apply), `isNormalMonsterNow`, `isTrapNow`, `isMonsterNow`.
  `levelOf` includes **Level modifiers**: per-card ones (`addLevelMod`: "+3 until the end of this turn", reset when the
  card leaves its location) and continuous ones (`ContinuousDef.levelMod`: Kewl Tune B2B / RS); a monster with a Level
  never goes below Level 1; `printedLevelOf` ignores modifiers. Synchro / Xyz / Ritual checks all read `levelOf`.
- **Continuous effects** (`continuous.ts`) are registered per card and queried by the engine: name changes, ATK/DEF
  modifiers, "cannot be destroyed", "cannot be targeted", "unaffected", activation restrictions, Summon restrictions,
  permissions ("activate 1 Trap the turn it was Set"), bookkeeping hooks (Inspector Boarder), "negate at resolution"
  (Bagooska), battle hooks (Silhouhatte Rabbit), state effects (Bagooska's position change), Level modifiers, "cannot be
  banished by your opponent's card effects" (`cannotBeBanished`, Magician of Dark Chaos) and "the activation … cannot
  be negated" (`protectActivation`, Magical Meltdown). They stop applying while their card's effects are negated.
- **Player restrictions** (`registerRestriction` + `addRestriction`, continuous.ts): "for the rest of this turn you cannot
  Special Summon, except Tuners" is stored as data in the player's flags until a turn number, so it holds even if the
  card that imposed it leaves the field (it is not an effect of a card on the field and cannot be negated).
- **Hidden effects** (`registerHidden`): real EffectDefs activatable only by id (drill scripts); never listed by
  `legalMoves`, the AIs or the Library, but answered by every Odion card through their tags.

## 2. Priority windows (who may act)
| Window | When | Who / what |
|---|---|---|
| `response` | after every activation | the other player (or the activating player first if one of their "when a card is activated" triggers is armed); 2 consecutive passes resolve the Chain |
| `trigger` | Trigger Effects are waiting | SEGOC: the turn player places theirs first, then the non-turn player; mandatory triggers cannot be declined |
| `summon` | an inherent Summon (Normal, Tribute, Flip, Synchro, Xyz, Link, Pendulum, "Special Summoned by its own procedure") would happen | the opponent may negate it (Solemn Warning / Judgment / Strike); opened only if they can |
| `quick` | open game state after a Summon, a resolved Chain, entering the Battle Phase / Main Phase 2 / End Phase, an attack | the **non-turn player** gets priority — the user can respond on the AI's turn and the AI on the user's turn; opened only if that player has something to activate |
| `attack` | after an attack declaration (Battle Step) | defender, then attacker |
| `attack` with `battle.stage === 'damage'` | Damage Step, before damage calculation | turn player, then non-turn player — only Counter Traps and cards that change ATK/DEF (`EffectDef.damageStep`); opened only if one of them can |

Spell Speed: Spell Speed 1 only in your own open Main Phase; Spell Speed 2 (Quick Effects, Quick-Play Spells, Traps) in
any window you hold; only Spell Speed 3 (Counter Traps) can be chained to a Counter Trap. A Chain Link flagged
`noResponses` ("Neither player can activate cards or effects in response to this card's activation", Super
Polymerization) accepts no Chain Link at all, Counter Traps and armed triggers included.

**Damage Step** (rulebook v10 p.23 "Damage Step Rules": "you can only activate Counter Trap Cards, or cards with effects
that directly change a monster's ATK or DEF … only … up until the start of damage calculation"): from the start of the
Damage Step until damage calculation, only Counter Traps, Trigger Effects and effects flagged `damageStep: true` (ATK/DEF
modifiers, "during the Damage Step") can be activated — e.g. Solemn Strike can answer Serket's start-of-Damage-Step
trigger, Infinite Impermanence / Dominus / Apophis cannot. After damage calculation, until the Damage Step ends (the
battle-destruction triggers' Chain), only Counter Traps and Trigger Effects.

**Summons and windows**: Summons performed *as part of* an effect (Special Summon from the Deck, Ritual/Fusion Spells,
Accel Synchro's "Special Summon Stardust Dragon") open no Summon-negation window (answer the activation instead). Summons
performed "immediately after this effect resolves" follow §4a.

## 3. Supported mechanics
| Mechanic | Notes |
|---|---|
| Duel start, draw, phases, turn 1 (no draw, no Battle Phase for the first player) | Standby Phase stops only if something triggers there; the End Phase runs delayed actions, then offers a quick window |
| Normal Summon / Set, Tribute Summon / Tribute Set (Level 5–6: 1, Level 7+: 2), Flip Summon | per-card Tribute rules (`registerTributeRule`): count, Tributes from either side, "to that side of the field", cannot be Set — e.g. The Winged Dragon of Ra - Sphere Mode |
| "Cannot be Normal Summoned/Set" monsters, Ritual and Extra Deck monsters | never offered as a Normal Summon |
| Special Summon by effect | zone rules (Link/face-up Pendulum from the Extra Deck need the EMZ or a linked zone); printed Summon conditions (`registerSummonCondition`: Inspector Boarder, Divine Serpent Apophis) |
| Summon procedures (`registerProcedure`) | Divine Serpent Apophis (Tribute 2 Apophis), Anubis the Last Judge, Merciless Scorpion of Serket (once per turn), TY-PHON's alternative Xyz; they start no Chain and can be Solemn-Warninged. `toOpponent` = "Special Summon this card to your opponent's field" (Kaiju / Lava Golem / Santa Claws style): their control, your Summon, their Summon-negation window; `phases` / `position` for procedures outside the Main Phase or in Defense Position |
| Synchro Summon | 1 Tuner + non-Tuners, Levels (with modifiers) must add up; Trap Monsters use their monster Level; hand-material clauses ("1 Tuner in your hand can be used as 1 of the other materials", `registerSynchroHandClause`): at most 1 monster from the hand, only with a face-up material whose clause applies |
| Summons "immediately after this effect resolves" (`summonAfterResolution`) | I:P Masquerena, Elfnote Power Patron, Accel Synchro Stardust Dragon, Kewl Tune Clip / Synchro / Remix / B2B: as Chain Link 1 the Summon happens after the Chain and can be negated; at Chain Link 2+ it happens mid-Chain and cannot (§4a) |
| Tokens | `specialSummonToken(ctx, id, { toOpponent })`: Primal Being Token (Nibiru), Mech Beast Token (Hideout in the Sky, Coulomb); Tokens vanish when they leave the field |
| Xyz Summon | same-Level materials; Trap Monsters attached as material become plain Trap Cards; detach as cost; materials go to the GY when the Xyz leaves |
| Link Summon | Link Rating arithmetic (a Link Monster material counts as 1 or its rating), EMZ / linked-zone placement, per-card material filters |
| Fusion Summon by effect (`performFusionSummon`) and by procedure | material requirements per card (`registerFusion`) |
| Ritual Summon by effect (`performRitualSummon`) | "equal" or "equal or exceed" Levels, Tribute from hand/field, optional GY banish (for Light and Darkness Ritual) |
| Pendulum Summon | kept from the pre-V3 engine (no Pendulum card in the Odion list; M3 uses Pendulum-Zone effects) |
| Material text parser | "2 Level 4 monsters", "1 Tuner + 1+ non-Tuner monsters", "2 Effect Monsters", "2 monsters, except Tokens", "2 non-Link Monsters", "1 Normal Monster"… Anything else must be registered explicitly |
| Traps | Set; cannot be activated the turn they were Set unless allowed (Apophis the Serpent's Set card, Temple of the Kings once per turn, Solemn Accusation by revealing another Set Trap); activation from the hand where the card allows it (Infinite Impermanence, Dominus cards, Songs of the Dominators, Evenly Matched); Normal / Continuous / Counter |
| Trap Monsters | Apophis the Serpent / Swamp Deity, Embodiment of Apophis: Special Summon themselves as Normal Monsters (Main Monster Zone, printed stats), still Trap Cards (Continuous Traps you control, counted by Verdict of Anubis, destroyed by Harpie's Feather Duster), go to the GY as Traps |
| Quick-Play Spells | from the hand only on your turn; Set: not the turn they were Set |
| Field Spells | Field Zone, replacing the old one; name change while in the Field Zone |
| Chains | LIFO resolution; negating the ACTIVATION sends a Continuous/Field card to the GY, negating the EFFECT leaves it face-up; Normal/Quick-Play/Ritual Spells and Normal/Counter Traps go to the GY after resolving |
| "The activation cannot be negated" | `ChainLink.activationUnnegatable` (or a continuous `protectActivation`, Magical Meltdown): Verdict of Anubis / Solemn Warning / Solemn Judgment / Ghost Belle can still be activated but negate nothing, so their "and if you do, destroy it" part does not happen; EFFECT negation (Dominus Impulse, Ash Blossom) still works (Konami QA 23472) |
| Pendulum Zone | a card in a Pendulum Zone is a Spell Card: every effect activated there (Pendulum Effects, including Trigger ones such as Junoldo's) is a Spell effect — not counted by Inspector Boarder, not blocked by Dominus attribute locks |
| Costs vs effects | everything done in `activate` (discard, Tribute, detach, LP, reveal, banish) is a cost and stays paid if negated |
| LP costs | `payLP` — cannot be activated without enough LP (Solemn Warning 2000, Solemn Strike 1500, Cosmic Cyclone 1000, Solemn Judgment half) |
| Once per turn | hard (per player, per card name, per effect), soft ("Once per turn:", per card — resets when it leaves the field), "You can only activate 1 X per turn" |
| Tags (what an effect *includes*) | search, ssFromDeck, sendDeckToGY (Ash, Dominus Purge, Droll), specialSummon (Dominus Impulse, Solemn Warning, Retaliating "C"), ssFromGY / gyToHand / banishFromGY (Ghost Belle)… decided at activation |
| Summon negation | Solemn Warning (any Summon or an activation that Special Summons), Solemn Judgment (any Summon or a Spell/Trap Card activation), Solemn Strike (Special Summons or monster effects); a negated Summon is destroyed, does not count as Summoned, Tributes/materials stay used, a negated Normal Summon still uses the Normal Summon |
| Persistent restrictions | Dominus drawbacks (rest of the Duel), Songs of the Dominators (until the end of the next turn), Primite Lordly Lode (no Special Summoned monster effects this turn), TY-PHON (no Summons), Artifact Lancea (no banishing), Anti-Spell Fragrance, Called by the Grave / Crossout Designator (those names' activations are negated), Kewl Tune's "except Tuners" / "except Synchro Monsters" locks and Fydraulis Harmonia (`registerRestriction`) |
| Banish protection | "cannot be banished by your opponent's card effects" (Magician of Dark Chaos protects its controller's Spells/Traps): Primite Drillbeam still negates Mind Shuffle but cannot banish it; banishing that is not "by a card effect" (Evenly Matched's own procedure, QA 21194 / 21243) ignores it |
| Damage | Pot of Prosperity halving, "no damage this turn" (Dark Ruler No More), and one-shot shields: "the next battle or effect damage you take this turn becomes 0" (Griffoh, `shieldNextDamage`) is used up by the next instance and expires at the end of the turn |
| Inspector Boarder | counts, per player per turn, every monster effect activated while it is face-up (negated activations count); allows activation only while that count < number of monster card types (Ritual, Fusion, Synchro, Xyz, Pendulum, Link) among face-up monsters |
| Infinite Impermanence column rider | Set before activation and still on the field: other Spell/Trap effects in its column are negated this turn |
| Battle | attack declaration window (Battle Step), Trigger Effects after a Battle-Step Chain, start-of-Damage-Step triggers (Serket), the Damage Step window, damage calculation, "cannot be destroyed by battle", Silhouhatte Rabbit |
| Attack restrictions | `ContinuousDef.forbidAttack` ("cannot declare attacks, except with …", "cannot attack, except to attack X") filters the attack moves and refuses the command |
| Replay | rulebook p.22 "Replay Rules during the Battle Step": if the attack target leaves the field or the number of monsters the defender controls changes before the Damage Step (e.g. Apophis the Serpent flipped against a direct attack), the attack is replayed: the same monster may attack again (a new target, or directly) without using another attack, or the player may do something else; once another monster declares an attack (or the phase changes) the first one counts as having attacked. A target that leaves during the Damage Step causes no replay (no damage calculation) |
| Unaffected / untargetable | generic hooks; effects check `canAffect` / `targetFrom` (ready for Black Luster Soldier / Magician of Dark Chaos in Stage 2) |
| AI | `decide(state, player) -> Command` (`src/engine/ai.ts`), baseline AI, `runAI` for AI-vs-AI, `policyFromAI` for the driver, opponent registry `src/engine/opponents.ts` |

## 4. Judge calls (the engine picks one reading; the curriculum must say "judge call")
| Situation | Engine reading | Other reading |
|---|---|---|
| A Dominus card activated from the hand is negated | the drawback still applies (it is applied on activation) | the drawback only applies if it resolves |
| Verdict of Anubis cannot destroy the negated card (e.g. it is protected) | "…and if you do, destroy that card, then…": no board wipe/burn | the wipe still happens |
| Evolzar Lars with a Trap Monster attached | an attached Trap Monster is a Trap Card, not a Reptile: Lars detaches 2 | it still counts as a Reptile |
| Harpie's Feather Duster / "Spells and Traps you control" vs Trap Monsters | Trap Monsters are Traps (destroyed / counted) — consistent with the player guide | only cards in the Spell & Trap Zone |
| Effects that negate an activation (Ghost Belle, Stardust Dragon, PSY-Framegear Gamma) or an effect (Ash Blossom) in the Damage Step | not allowed: the TCG rulebook lists only Counter Traps and ATK/DEF changers (cards that also change ATK, such as Crystal Wing Synchro Dragon, are allowed) | the OCG rules also allow effects that negate the activation of a card or effect during the Damage Step |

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

Both I:P Masquerena (Odion's Extra Deck) and Elfnote Power Patron → June Pride (M3) now follow this reading, as do M2's
Kewl Tune Synchro Summons (`synchroNow`) and M3's Accel Synchro Stardust Dragon. Curriculum: "Solemn Warning can negate
the June Pride / Masquerena Summon when it comes from the only effect on the Chain; not when that effect was chained."

## 5. Simplified / unsupported (never fabricated)
| Item | Status |
|---|---|
| "When … you can" missing the timing | not modeled (optional "When" triggers never miss timing) |
| Damage Step sub-steps | start of the Damage Step (triggers), one activation window before damage calculation, damage calculation, end of the Damage Step (triggers; Counter Traps only); no separate "during damage calculation" window |
| Priority after a Chain resolves inside the Battle Step | Trigger Effects and a replay are handled, then the battle moves on to the Damage Step (no second open window in the Battle Step) |
| Evenly Matched | activation timing approximated (any open moment of the opponent's Battle Phase) |
| Retaliating "C" | its "cards sent to the GY are banished instead" continuous effect |
| Artifact Lancea | Setting it as a Spell / its revive when destroyed while Set |
| Temple of the Kings | the Mystical Beast of Serket effect (no such card in any list) |
| Anubis the Last Judge / Serket | "must first be Special Summoned" revival restriction |
| Number 60: Dugares | the skipped phase is not enforced |
| The Winged Dragon of Ra - Sphere Mode | control return in the End Phase of the next turn, its Tribute effect, "cannot be targeted for attacks" |
| Pot of Prosperity | the rest go to the bottom in excavation order |
| Crossout Designator | continuous effects of cards of that name that arrive later in the turn |
| Cards of the meta decks (M1–M8) | M1–M3 (Full): every card their lines use is real engine code (`src/engine/effects/opp/<deck>/`); M4–M8 (Lite): simplified effects with correct tags on the real cards (`src/opponents/lite/`), secondary clauses listed per card in the Library ("lite: …"); the remaining cards of those lists are data only |

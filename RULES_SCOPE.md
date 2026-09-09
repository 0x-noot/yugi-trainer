# Rules Scope

What the deterministic engine (`src/engine`) supports, how it models it, and what is
explicitly **unsupported / needs verification**. Legality is decided only here.

## 1. Game state model
`GameState` (see `src/engine/types.ts`):
- `players[2]`: `lp`, `deck[]`, `hand[]`, `monsterZones[5]`, `extraMonsterZones[2]` (shared, tracked per owner), `spellTrapZones[5]`, `fieldZone`, `pendulumZones[2]` (= S/T zones 0 and 4 physically; modeled separately and rendered in those slots), `gy[]`, `banished[]`, `extraDeck[]`, `faceUpExtra[]`, `normalSummonUsed`, `summonCount` (for Nibiru), `hoptUsed` (hard once-per-turn keys), `activatedThisTurn`.
- `turn`, `turnPlayer`, `phase` (`draw|standby|main1|battle|main2|end`), `battle` sub-state.
- `chain[]` of `ChainLink { effectId, cardUid, controller, targets, choices, negated }`, `responseWindow`, `triggerQueue`.
- Card instances (`CardInstance`) carry `uid`, `cardId`, `position`, `faceUp`, `materials[]` (Xyz), `treatedAsName` (Kaleido Chick), `effectsNegated`, `cannotAttack`, `destroyEndPhase`, `summonedBy`, `usedSoftOpt`, `restrictions`.
- `rngState` (seeded mulberry32) and `log[]` (events) for replay.
- `pending`: an open decision (`choose` prompt) that the UI must answer before the command completes.

## 2. Command / decision model
Every action is a `Command`. `apply(state, cmd)` is pure. Effects are ordinary TypeScript functions that call `ctx.choose(key, options)`; if the choice is not yet supplied the engine records a `pending` decision and the UI re-issues the same command with the answer appended. Deterministic re-execution makes nested decisions (search → discard) trivial and replayable.

## 3. Supported mechanics (tested in `src/engine/checks`)
| Mechanic | Notes |
|---|---|
| Draw, opening hand of 5, first player skips draw | |
| Normal Summon / Set (Level ≤4), one per turn | Tribute Summon for Level 5–6 (Scarlet Tiger/Wolf) supported with 1 tribute |
| Special Summon from hand/Deck/GY/Extra Deck | zone selection honored |
| Fusion Summon (Polymerization, Lunalight Fusion, Heavy Polymerization, Wolf's scale effect, Masquerade banish-from-GY rider) | Material validation by explicit requirement functions per Fusion Monster; Kaleido Chick name treatment; "Must be Fusion Summoned" honored |
| Xyz Summon (Rank 4: Tiger King, Redoer, Nyarla, Bagooska, Dugares) | Materials attached under; detach as cost; when the Xyz leaves the field materials go to GY |
| Link Summon (Cross-Sheep, S:P Little Knight, Almiraj) | Arrows, EMZ placement, "points to" zone logic, material requirements |
| Pendulum: placing scales, Pendulum Summon from hand/face-up Extra Deck (Wolf restricts to Lunalight), destroyed Pendulum monsters go face-up to Extra Deck | Pendulum Summon once per turn |
| Chains: activation, response windows, backwards resolution, Spell Speed (S1 ignition/normal spells cannot chain) | Simplified SEGOC: turn player's triggers first |
| Activation vs effect negation | Ash negates the effect (link.negated); Imperm/Veiler/Emerald Bird negate the monster's effects on the field (card.effectsNegated) — activation still allowed, costs still paid |
| Costs vs effects | Cost is everything before the `;` in the implemented effect; paid on activation and not refunded |
| Hard OPT (per player, per name, per effect) and soft OPT (per card instance; resets when the card leaves the field) | matches the official combo note "Kaleido Chick going to the GY and back resets the once per turn" |
| Targets chosen at activation; effect fizzles if the target is gone | |
| Search / add to hand, send from Deck to GY, discard, banish, return to hand/Extra Deck | |
| Battle: attack declaration, direct attacks, damage calculation, destruction, piercing (Wolf), second attack (Leo/Liger Dancer), Cat/Panther attack-all rider, Liger Quick Effect | Damage Step is modeled as a single step: no "start of Damage Step" sub-window |
| Hand traps: Ash Blossom, Effect Veiler, Infinite Impermanence (from hand only when controlling no cards, or Set), Droll & Lock Bird, Nibiru, Mulcharmy Fuwalos/Purulia/Meowls (draw accounting only), Ghost Ogre | Scripted opponent policies decide when |
| Called by the Grave, Crossout Designator | |

## 4. Partially supported
- **Time Thief Redoer**: can be Xyz Summoned; Standby attach and Quick Effect are implemented for Monster/Spell detaches; Trap detach (place on top of Deck) implemented for face-up cards only.
- **Outer Entity Nyarla**: Summon only; effects unsupported (flagged).
- **Salamangreat Almiraj**: Summon + tribute-protection Quick Effect; GY self-revive supported.
- **S:P Little Knight**: both effects supported; "cannot attack directly" rider tracked.
- **Triple Tactics Talent / Thrust**: draw-2 and Set-a-Spell/Trap options supported; "take control" and "look at hand" are unsupported (flagged).
- **Pot of Prosperity**: supported (banish 3/6, excavate, halve damage flag).
- **Lunalight Serenade Dance / The Black Goat Laughs**: GY effect of Serenade supported; Token summon to opponent's field supported; Black Goat name-declaration is unsupported in the simulator (data only).
- **Tri-Brigade Fraktall**: both effects supported (Link target must be a Beast/Beast-Warrior/Winged Beast Link Monster → Cross-Sheep in the default list).

## 5. Unsupported / needs verification (never fabricated)
| Item | Status | Reason |
|---|---|---|
| Full SEGOC across both players' simultaneous triggers | Simplified | Opponent triggers are scripted; only the user's optional triggers are queued. Scarlet Tiger's hand trigger stays "armed" for the rest of the Chain so it can be activated after an opponent's Ash (matches Konami's description of the card) |
| Infinite Impermanence column negation | Unsupported | Only the monster negation is simulated |
| Time Thief Redoer Standby attach / Trap detach, Nyarla, Bagooska Defense lock, The Black Goat Laughs, TTT control/hand-look modes | Unsupported / partial | Flagged in the Library as partial or data-only |
| Serenade Dance ATK gain | Approximated | Applied as a permanent modifier on the target |
| "When … you can" missed timing | Not modeled | No card in the default list has an optional "When" trigger except Tiger King's Set (implemented as never missing timing — it is the last thing to happen when Xyz Summoned) |
| Damage Step sub-steps and effects that activate "at the start of the Damage Step" | Not modeled | Only Gold Leo's "even during the Damage Step" clause matters and is honored |
| Yellow Marten "banish this card when it leaves the field" after being used as Xyz Material | Implemented (S13) | The official 2021 Rules Update states a monster that becomes Xyz Material is no longer on the field but its "leaves the field" effects do not activate; the engine clears the clause when a monster becomes material, so Marten goes to the GY when detached |
| Extra Link, control change, Ritual, Synchro | Unsupported | Not needed by Lunalight |
| Nibiru Token ATK/DEF `?` with face-down Tributes | Approximated | Face-down monsters contribute 0 |
| Heavy Polymerization LP loss timing | Implemented at resolution when the monster is Fusion Summoned | Matches text; interaction with damage-halving effects not modeled |
| Opponent archetype engines | Unsupported | V2 |
| Mulcharmy hand-size shuffle in End Phase | Implemented for the opponent only | User never activates Mulcharmy in MVP scenarios |

# Default Deck — Primite Traps

A casual trap deck the player built entirely from cards they own, legal on the Forbidden & Limited list effective
**2026-09-21**. It is a homebrew for learning and playing at locals, not a meta deck. Source:
`ygo-meta-breaker/deliverables/collection_deck/primite_traps.json` (player guide `PRIMITE_TRAPS.md` next to it),
generated into `src/cards/deckData.ts` by `scripts/build-card-data.mjs`; the player's collection
(`collection.json`) is generated too (`COLLECTION`, `ownedCount`, `overOwned` in `src/cards/decks.ts`).

Engine support is declared by each card module (`setSupport`) and shown in the Library. Every card below is checked
by `primite-support` (`src/engine/checks/primite.ts`). The previous (V3) deck is preserved in git (see the README).

## Main Deck (40)

### Monsters (15)
| Qty | Card | Engine | Notes |
|----|------|--------|-------|
| 3 | Odd-Eyes Arc Pendulum Dragon | full | Pendulum Normal Monster. From the field it goes face-up to the Extra Deck, never the GY. Its Pendulum Effect works in a Pendulum Zone; Pendulum Summoning is out of scope. |
| 1 | Dark Magician | full | Normal Monster. |
| 1 | Gemini Elf | full | Normal Monster. |
| 1 | Gil Garth | full | Normal Monster (Fiend, DARK). |
| 1 | La Jinn the Mystical Genie of the Lamp | full | Normal Monster (Fiend, DARK). |
| 1 | Opticlops | full | Normal Monster (Fiend, DARK). |
| 1 | Eldlich the Golden Lord | full | Both effects, hard once per turn each; the GY Summon's +1000 ATK/DEF and effect-destruction immunity last until the end of the opponent's turn. |
| 3 | Ash Blossom & Joyous Spring | full | |
| 2 | Droll & Lock Bird | full | |
| 1 | Nibiru, the Primal Being | full | Cannot be activated while Mask of Restrict is face-up (no Tributes). |

### Spells (14)
| Qty | Card | Engine | Notes |
|----|------|--------|-------|
| 3 | Primite Lordly Lode | full | Declare: the Normal Monsters you can Summon are listed first; any Normal Monster name can be declared. |
| 2 | Primite Roar | full | Judge call: the battle protection covers the monsters you control when it resolves (RULES_SCOPE §4). |
| 2 | Primite Drillbeam | full | Targets. Its GY Set needs a "Primite" monster (none in this deck). |
| 2 | Dark Ruler No More | full | |
| 2 | Book of Moon | full | Face-down: effects applied to the monster end; it cannot be Flip Summoned that turn (engine reading). |
| 1 | Called by the Grave | full | |
| 1 | Triple Tactics Talent | full | |
| 1 | Pot of Prosperity | full | The excavated rest goes to the bottom in excavation order. |

### Traps (11)
| Qty | Card | Engine | Notes |
|----|------|--------|-------|
| 3 | Infinite Impermanence | full | |
| 1 | Paleozoic Olenoides | full | GY effect once per Chain, optional (OCG text); Summoned it is a Normal Monster, not a Trap, unaffected by monster effects, banished when it leaves. |
| 1 | Torrential Tribute | full | Only right after a successful Summon (either player). |
| 1 | Bottomless Trap Hole | full | Only right after the opponent's successful Summon of a 1500+ ATK monster. |
| 1 | Ring of Destruction | full | Opponent's turn, 1 per turn, their monster's ATK ≤ their LP; you take its original ATK, then they take the same; both at 0 LP = draw. |
| 1 | Storming Mirror Force | full | Attack declaration. |
| 1 | Magic Cylinder | full | Attack declaration; damage = the attacker's current ATK. |
| 2 | Call of the Haunted | full | Both "linked" destruction clauses apply at once (no Chain). |

## Extra Deck (15)
| Qty | Card | Engine | Notes |
|----|------|--------|-------|
| 1 | Odd-Eyes Absolute Dragon | full | |
| 1 | Odd-Eyes Rebellion Dragon | partial | Pendulum Summoning it from the face-up Extra Deck is not simulated. Its wipe (needs an Xyz Monster as material), its move to the Pendulum Zone and its Pendulum Effect are implemented. |
| 1 | Number 41: Bagooska the Terribly Tired Tapir | full | Xyz Summon it in Defense Position (`xyzSummon` with `position: 'defense'`). The Standby Phase detach is upkeep, not an effect (Konami OCG database, 2021-04-28): it builds no Chain and its own lock does not negate it, so in Defense Position it still detaches every one of your Standby Phases and is destroyed when it has none. |
| 1 | Time Thief Redoer | full | |
| 1 | Castel, the Skyblaster Musketeer | full | |
| 1 | Daigusto Emeral | full | If not all 3 shuffle targets remain, the rest are shuffled and you do not draw (engine reading). |
| 1 | Number 60: Dugares the Timeless | partial | The skipped phase is not enforced. |
| 1 | Raider's Knight | full | Rank-up into Arc Rebellion Xyz Dragon (treated as an Xyz Summon, materials transferred); its End Phase destruction fails on Arc Rebellion. |
| 1 | Arc Rebellion Xyz Dragon | full | The ATK gain counts face-up monsters only. |
| 1 | Divine Arsenal AA-ZEUS - Sky Thunder | full | Alternative Xyz Summon (once per turn, an Xyz Monster battled this turn), the wipe, the attach trigger. |
| 2 | I:P Masquerena | full | |
| 2 | S:P Little Knight | full | |
| 1 | A Bao A Qu, the Lightless Shadow | full | Implemented by the M1 module (`effects/opp/m1_ladr/links.ts`); verified against its text. |

## Side Deck (15)
| Qty | Card | Engine | Notes |
|----|------|--------|-------|
| 1 | Mask of Restrict | full | No Tributes from the hand, field or Deck. Judge calls: a Ritual Summon can still banish from the GY "instead of" Tributing; Tributes from the Deck are refused (RULES_SCOPE §4). |
| 1 | Swords of Revealing Light | full | Counts the opponent's turns; destroyed in the End Phase of their 3rd turn. |
| 1 | The Black Goat Laughs | full | Both effects; 1 per turn. |
| 2 | Effect Veiler | full | |
| 1 | Nibiru, the Primal Being | full | |
| 1 | Mulcharmy Fuwalos | full | At most 2 Mulcharmy effects per turn ("1 other"). |
| 1 | Mulcharmy Purulia | full | |
| 1 | Mulcharmy Meowls | full | |
| 1 | Crossout Designator | full | Continuous effects of cards with that name that arrive later in the turn are not negated. |
| 1 | D.D. Crow | full | |
| 1 | Dark Hole | full | |
| 1 | Mystical Space Typhoon | full | |
| 1 | Galaxy Cyclone | full | Both effects. |
| 1 | Skull Invitation | partial | Cards sent to the GY during one action or Chain are counted together (one damage instance per owner). |

## Owned cards outside the deck
Every card of `collection.json` has card data (269 cards; the Library shows "owned: N"). Cards outside the Primite
Traps list are data-only unless another module implements them (the Library says so via `cardSupport`).

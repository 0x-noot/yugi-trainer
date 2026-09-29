# M1 — Light and Darkness Ritual (Full fidelity)

30% of the field. Source of truth: `/Users/noot/ygo-meta-breaker/work/meta/M1_map.md` (verifier corrections applied) and
`M1_brief.md`; the list is `META_DECKS` M1 in `src/cards/decks.ts` (post-list rebuild: +A Bao A Qu, +Evenly Matched).

| Part | Where |
|---|---|
| Card effects | `src/engine/effects/opp/m1_ladr/` — `ritual.ts` (Ritual engine), `spoils.ts` (Sinful Spoils / Azamina), `magician.ts` (Dark Magician package + Branded tech), `links.ts` (Link toolbox), `common.ts` (ids, prompt titles, helpers) |
| AI | `src/opponents/m1_ladr/ai.ts` (`createLadrAI()`, `ladrAI`), `eval.ts` (values, threats, Tribute planner) |
| Module | `src/opponents/m1_ladr/index.ts` exports `opponent` (`id: 'M1'`, `fidelity: 'full'`, `deck`, `lines`, `sidePlan(vsDeck, { goingFirst })`, `createAI()`) |
| Lines / side plan | `src/opponents/m1_ladr/lines.ts` |
| Checks | `src/engine/checks/opp/m1_ladr.ts` (group "M1: Light and Darkness Ritual"), `m1_ladr_primite.ts` (group "… vs Primite Traps": AI reactions) |

## Cards

Every Main / Extra / Side card of the list has engine support (generic staples come from `effects/generic`: Ash, Droll, Mulcharmys, Called by the Grave, Dominus Impulse, Solemns, Harpie's, Evenly Matched,
Ghost Ogre/Belle, Triple Tactics Talent, S:P Little Knight, Cross-Sheep, Ra).

**Full:** Black Luster Soldier - Soldier of Light and Darkness (unaffected unless targeted, battle-indestructible,
banish on Special Summon, +1500 ATK and a second attack), Black Chaos (own procedure — an inherent Summon: Bottomless
Trap Hole / Torrential Tribute answer it once it succeeds;
"place" Mind Shuffle, not an activation; unaffected by ALL your activated effects while a Ritual Spell is in its GY;
non-targeting banish 2), Skull Archfiend of Chaos (hand/GY revive; GY trigger whose Ritual Spell send is the COST),
Light and Darkness Ritual (Ritual Summon at resolution with GY banish; Griffoh as the entire Tribute; GY recursion),
Ragged Records of Rites, Mind Shuffle (search on either turn; swap "When your opponent activates…"; never both in one
Chain), Magicians' Souls, Diabellstar (own procedure, Set, opponent-turn revive), WANTED, Deception of the Sinful
Spoils (search, hard-OPT drain, End Phase self-Set), The Hallowed Azamina ("treated as a Fusion Summon"), Azamina Mu
Rcielago, Dark Magician of Destruction (own procedure from the Extra Deck, "Dark Magician" name, search), The Fallen &
The Virtuous, Albion, Ecclesia, Accesscode Talker, A Bao A Qu.

**Partial (why):**
- Magician of Dark Chaos — its Spell/Trap protection covers destruction only; "cannot be banished" needs an engine hook
  (requested in `docs/ENGINE_REQUESTS.md`). Visible effect: Primite Drillbeam can banish a face-up Mind Shuffle while
  MoDC is up (it should only negate it).
- Griffoh — damage mode = no damage for the rest of the turn (not only the next instance).
- Celtic Mystic — its "1 Extra Deck Summon" restriction is tracked while it is in hand/field/GY/banishment.
- Azamina Ilia Silvia — battle-damage doubling not simulated. Relinquished Anima — no equip. Firewall Dragon — no
  Cyberse Special Summon. Selene — no Endymion clause. Zenna's — no hand material. Charmer Quartet — no material lock.
  Dharc — its search does not check "Link Summoned".
- Shared cards (F&V, Albion, Ecclesia, Ragged Records, Dharc) are registered only if no other module did (M2's
  convention); M1 loads first today.

Prompts are designed so any answer is legal: Light and Darkness Ritual offers the legal Tribute SETS as one choice,
Skull asks the "mentions" target first, Charmer Quartet asks the second target among compatible ones.

## Lines the AI plays (`lines`)
- **M1-A** one-card core: Ragged Records → Griffoh (or Griffoh / Black Chaos's discard) → Mind Shuffle → Skull →
  Light and Darkness Ritual → Magician of Dark Chaos; end board MoDC + Mind Shuffle + hand traps.
- **M1-B** + WANTED → Diabellstar → Deception → The Hallowed Azamina → Azamina Ilia Silvia (before the Ritual, so MoDC
  can add WANTED/Hallowed back); Deception Sets itself in the End Phase.
- **M1-C** + Black Chaos (Ragged fetches Skull, Mind Shuffle fetches BLS, Black Chaos shuffles BLS after the Ritual).
- **M1-G2** going second: Harpie's (side) → engine → Black Chaos (banish 2) → Ritual BLS (banish 1) → MoDC banish →
  F&V → S:P Little Knight → attacks.
Branching is automatic: each decision re-reads the state, so a negated step falls through to the next available play
(e.g. Ash on Ragged → Griffoh line; Bottomless Trap Hole on Black Chaos → the Ritual line continues; Mask of Restrict →
the Ritual Summon banishes from the GY only).

## AI heuristics
- Deterministic, no search: ordered plays + value/threat scores (`eval.ts`; Primite Traps' cards and effects from
  `src/opponents/primite.ts`). A duel vs the baseline Primite Traps AI takes ~50 ms.
- Going first prefers Magician of Dark Chaos (Spell/Trap protection); when the opponent has cards it prefers Black Luster
  Soldier (banish) and Summons Black Chaos BEFORE the Ritual to banish face-down cards first.
- Costs/discards use the cheapest card: Skull whose GY trigger is live, dead Mulcharmys (going first), spare copies;
  Ritual Tributes pick the cheapest legal set (Griffoh alone, or a useless GY monster to banish).
- Responses are scored by how much the opposing Chain Link threatens the AI: Ash (≥ 40: Lordly Lode's search and
  Summon, Pot of Prosperity), Set Dominus Impulse on Special Summon effects (Lode's Summon, Call of the Haunted; from the
  hand only if critical — it would lock BLS/Fuwalos/Droll), Ilia Silvia (≥ 55: Drillbeam, Book of Moon, Eldlich),
  Mind Shuffle swap to dodge targeted removal aimed at a Level 7+ boss (Drillbeam, Book of Moon, Eldlich, Castel) or for
  BLS's banish on your turn — never in response to a wipe (Torrential Tribute, Dark Hole, Dark Ruler No More, Storming
  Mirror Force, AA-ZEUS), Called by the Grave on a hand trap that negated its play, Ghost Ogre/Belle and Solemn
  Judgment/Accusation (side) on high-value activations (Dark Ruler No More, Torrential Tribute, Drillbeam).
- Versus Primite Traps: Mask of Restrict (95) and a Defense-Position Bagooska (95) are the first removal targets; under
  the Bagooska lock the AI activates none of its monsters' effects (they would be negated) and breaks the lock with The
  Fallen & The Virtuous or S:P Little Knight (a Link Monster is never in Defense Position); into 2+ live Set cards the
  Ritual Summon (its bosses ignore Torrential / Bottomless) resolves before Black Chaos extends, unless Black Chaos is
  already unaffected; Tribute costs (Deception, Celtic Mystic, Ilia Silvia) check Mask of Restrict.
- On your turn it uses Mulcharmy at the first Main Phase window while it controls no cards, Droll after your first add,
  Mind Shuffle's search early (adds BLS for a later swap), a Set F&V on a threat ≥ 60 (Bagooska lock, AA-ZEUS, Eldlich),
  Evenly Matched.
- Battle: attacks that destroy the highest-threat monster, direct attacks, or safe damage into battle-protected
  monsters (Primite Roar). Into live Set cards the least valuable monster attacks first (Storming Mirror Force / Magic
  Cylinder bait), and never a monster whose ATK would make Magic Cylinder lethal (unless the attack wins).
- Side plan vs Primite Traps (`sidePlan(vsDeck, { goingFirst })`, any `vsDeck` that is not a meta deck id): out Fuwalos ×3, Purulia ×2, Droll ×2; in (first) Solemn
  Judgment, Solemn Accusation ×3, Ghost Ogre ×2, Harpie's; (second) Harpie's, Evenly Matched, Ghost Ogre ×2, Ra ×2,
  Triple Tactics Talent. Other decks: no change.

## Checks
`src/engine/checks/opp/m1_ladr.ts`: Lines A (Griffoh / Ragged / Black Chaos), B, C and going second vs a passive player;
Primite Traps interrupts (Ash on Ragged / Mind Shuffle / Skull, Bottomless Trap Hole on Black Chaos, Torrential Tribute
after the Ritual Summon, Storming Mirror Force, Mystical Space Typhoon vs MoDC's protection, Drillbeam vs BLS / Black
Chaos, Mask of Restrict vs the Ritual); card rules; AI heuristics (Ash on Lordly Lode, Impulse on Lode's Summon, Mind
Shuffle search on your turn); a deterministic full-duel smoke test; module/side-plan/registration checks.
`src/engine/checks/opp/m1_ladr_primite.ts`: Mind Shuffle swap vs Book of Moon and Eldlich, no swap into Dark Hole,
Solemn Judgment vs Dark Ruler No More, F&V breaks the Bagooska lock first, no effect fed into the lock, Mask of
Restrict (GY-banish Ritual, BLS banishes Mask, no Tribute cost while it is up), Magic Cylinder risk, bait order, Ritual
before Black Chaos into 2+ Set cards.

## Known gaps
- MoDC "cannot be banished" (engine request 1); Griffoh's "next damage" (request 3).
- The AI does not plan the optional Relinquished Anima / Charmer / Selene / Zenna's / Accesscode Link lines (they are
  implemented and legal; only S:P Little Knight is used, going second).
- Evenly Matched timing is the engine's approximation. Engine-wide gaps (missing the timing, Damage Step windows) apply.

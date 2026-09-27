# M1 — Light and Darkness Ritual (Full fidelity)

30% of the field. Source of truth: `/Users/noot/ygo-meta-breaker/work/meta/M1_map.md` (verifier corrections applied) and
`M1_brief.md`; the list is `META_DECKS` M1 in `src/cards/decks.ts` (post-list rebuild: +A Bao A Qu, +Evenly Matched).

| Part | Where |
|---|---|
| Card effects | `src/engine/effects/opp/m1_ladr/` — `ritual.ts` (Ritual engine), `spoils.ts` (Sinful Spoils / Azamina), `magician.ts` (Dark Magician package + Branded tech), `links.ts` (Link toolbox), `common.ts` (ids, prompt titles, helpers) |
| AI | `src/opponents/m1_ladr/ai.ts` (`createLadrAI()`, `ladrAI`), `eval.ts` (values, threats, Tribute planner) |
| Module | `src/opponents/m1_ladr/index.ts` exports `opponent` (`id: 'M1'`, `fidelity: 'full'`, `deck`, `lines`, `sidePlan(vsDeck, { goingFirst })`, `createAI()`) |
| Lines / side plan | `src/opponents/m1_ladr/lines.ts` |
| Checks | `src/engine/checks/opp/m1_ladr.ts` (29 checks, group "M1: Light and Darkness Ritual") |

## Cards

Every Main / Extra / Side card of the list has engine support (generic staples come from `effects/generic` and
`effects/odion`: Ash, Droll, Mulcharmys, Called by the Grave, Dominus Impulse, Solemns, Harpie's, Evenly Matched,
Ghost Ogre/Belle, Triple Tactics Talent, S:P Little Knight, Cross-Sheep, Ra).

**Full:** Black Luster Soldier - Soldier of Light and Darkness (unaffected unless targeted, battle-indestructible,
banish on Special Summon, +1500 ATK and a second attack), Black Chaos (own procedure — Solemn Warning can negate it;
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
(e.g. Purge on Ragged → Griffoh line; Impulse on the Ritual → Mind Shuffle board only; Warning on Black Chaos → the
Ritual line continues).

## AI heuristics
- Deterministic, no search: ordered plays + value/threat scores (`eval.ts`). A duel vs the baseline Odion takes
  ~50 ms; 150 duels vs a random Odion: 0 illegal moves, 0 rejected answers.
- Going first prefers Magician of Dark Chaos (Spell/Trap protection); when the opponent has cards it prefers Black Luster
  Soldier (banish) and Summons Black Chaos BEFORE the Ritual to banish face-down cards first.
- Costs/discards use the cheapest card: Skull whose GY trigger is live, dead Mulcharmys (going first), spare copies;
  Ritual Tributes pick the cheapest legal set (Griffoh alone, or a useless GY monster to banish).
- Responses are scored by how much the opposing Chain Link threatens the AI: Ash (≥ 40: Man with the Mark's take,
  Treasures search, Lode…; not Beryl's Tribute), Set Dominus Impulse on Special Summon effects (Apophis flips, Lode's
  summon; from the hand only if critical — it would lock BLS/Fuwalos/Droll), Ilia Silvia (≥ 55), Mind Shuffle swap to
  dodge a removal aimed at a Level 7+ boss (or for BLS's banish on your turn), Called by the Grave on a hand trap that
  negated its play, Ghost Ogre/Belle and Solemn Judgment/Accusation (side) on high-value activations.
- On your turn it uses Mulcharmy at the first Main Phase window while it controls no cards, Droll after your first add,
  Mind Shuffle's search early (adds BLS for a later swap), a Set F&V on Inspector Boarder-class threats, Evenly Matched.
- Battle: attacks that destroy the highest-threat monster, direct attacks, or safe damage into battle-protected
  monsters (Man with the Mark).
- Side plan vs Odion (`sidePlan('odion', { goingFirst })`): out Fuwalos ×3, Purulia ×2, Droll ×2; in (first) Solemn
  Judgment, Solemn Accusation ×3, Ghost Ogre ×2, Harpie's; (second) Harpie's, Evenly Matched, Ghost Ogre ×2, Ra ×2,
  Triple Tactics Talent. Other decks: no change.

## Checks (`src/engine/checks/opp/m1_ladr.ts`)
Lines A (Griffoh / Ragged / Black Chaos), B, C and going second vs a passive Odion; Odion interrupts: Dominus Purge on
Ragged (branch), on Mind Shuffle's search (destroyed with a Trap in the GY) and with MoDC up (not destroyed), Dominus
Impulse on the Ritual Spell, Solemn Warning on Black Chaos's procedure, Verdict of Anubis on the Ritual Spell, the
Verdict wipe vs Black Chaos (survives) and vs MoDC's protection (no wipe), Ash on Skull (cost stays paid), Griffoh not
answerable by Ash/Purge; card rules: Drillbeam vs BLS / Black Chaos, Mind Shuffle swap vs Drillbeam, Impulse vs the
swap, Black Chaos procedure limits, Griffoh's Tribute clause; AI heuristics (Purulia + Ash, Impulse on Apophis, Mind
Shuffle search on your turn); a deterministic full-duel smoke test; module/side-plan/registration checks.

## Known gaps
- MoDC "cannot be banished" (engine request 1); Griffoh's "next damage" (request 3).
- The AI does not plan the optional Relinquished Anima / Charmer / Selene / Zenna's / Accesscode Link lines (they are
  implemented and legal; only S:P Little Knight is used, going second).
- Evenly Matched timing is the engine's approximation. Engine-wide gaps (missing the timing, Damage Step windows) apply.

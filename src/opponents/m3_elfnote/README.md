# M3 — Elfnote (full-fidelity opponent)

Power Patron Synchro deck built around the **center Main Monster Zone** (20.2% of the field). List: `META_DECKS` M3
(`src/cards/decks.ts`, post-list rebuild: 1 Tinia, 1 Terminus, 3 Medius, 2 Welcome Home, Magnamhut, Veiler, Arcanite).
Source map: `/Users/noot/ygo-meta-breaker/work/meta/M3_map.md` (verifier corrections applied).

| Part | Where |
|---|---|
| Card effects | `src/engine/effects/opp/m3_elfnote/` (`monsters.ts`, `spelltrap.ts`, `extra.ts`, `util.ts`) |
| AI | `src/opponents/m3_elfnote/` (`ai.ts` entry, `plan.ts` own turn, `respond.ts` windows, `decisions.ts` choices/prompts, `know.ts` helpers, `lines.ts` lines + side plan) |
| Checks | `src/engine/checks/opp/m3_elfnote.ts` (group "M3: Elfnote": lines, Primite Traps interrupts incl. Drillbeam and the Bagooska lock, AI on your turn, rules, duel smoke); `m3_elfnote_primite.ts` (group "M3: Elfnote: vs Primite Traps": Crystal Wing on Castel, Dawn Dragster on Book of Moon, Santa Claws on a Bagooska lock, no effect fed into the lock, Mask of Restrict, Magic Cylinder risk) |

`index.ts` exports `opponent` (`id: 'M3'`, `fidelity: 'full'`, `deck`, `lines`, `sidePlan(vsDeck, { goingFirst })`).

## Cards

**Full** (real effects, correct costs/effects, OPT kind, targeting and tags):
Elfnote Lucina, Tinia, Regina, Fortuna (center-zone procedures, searches/placements, opponent's-turn "switch with the
center" bounces/banish), Elfnote Power Patron (Extra Deck lock, +3 Level → Synchro Summon, GY search), Medius the Pure,
Elfnotes: Welcome Home (center protection, Deck summon, Synchro-only lock), Prohibited Power Patron Portal - Terminus
(incl. its Damage Step banish and attack lock), Elfnote June Pride (center attack lock, return + 3 Summons), Crystal Wing
Synchro Dragon (negate + destroy + ATK, damage-calculation ATK gain), Black Rose Dragon, Stardust Dragon, Accel Synchro
Stardust Dragon, Ravenous Crocodragon Archethys, Junora the Power Patron of Tuning, T.G. Hyper Librarian, Chaos Angel,
Arcanite Magician, Illusion Gate, Pot of Sloth. Generic cards (Ash, Veiler, Ghost Ogre/Belle, Droll, Mulcharmys,
Magnamhut, Called by the Grave, TTT, Harpie's, Solemns) come from `effects/generic`.

**Shared with M2** (registered by the Kewl Tune module, which loads first; M3 keeps a guarded fallback): Fydraulis
Harmonia, Golden Cloud Beast - Malong, Wind Pegasus @Ignister, Kewl Tune B2B.

**Partial** (flagged in the Library with `setSupport`):
- Elfnote Seraphim Strelitzia — its "-3 Levels" is tracked by this module only (engine has no Level modifiers).
- F.A. Dawn Dragster — no "F.A. card activated: +1 Level" (no F.A. cards in the list).
- Elfnotes: Rhapsodia of Madness — "opponent's monsters can only attack the center monster" is not enforced.
- Vidolium — its own Summon procedure (Fusion + Synchro + Xyz) and "banish all GYs" are not implemented; placing it in
  the Pendulum Zone is not a Spell Card activation (engine).
- Junoldo — its Pendulum Effect works but the engine counts it as a monster effect.
- Santa Claws (side) — an activated effect instead of a procedure Summon (the engine cannot place a procedure Summon on
  the opponent's field).

## Rules decisions (read before writing curriculum content)
- **Map correction:** Regina is Level 6 — she cannot be Normal Summoned without a Tribute. "Regina alone" is not a
  starter; Line 2 needs a second Elfnote card (another Regina, Welcome Home, Fortuna…) as the cost of her hand effect.
  Check `m3-regina-no-ns` asserts it.
- **EPP's Synchro Summon**: as Chain Link 1 the June Pride Summon happens in an open game state, so Summon negation
  (Solemn Warning, a side card of several meta decks) can negate it and Torrential Tribute / Bottomless Trap Hole can
  answer it right after (the materials still count as "sent as Synchro Material": EPP searches, Regina returns).
  Chained to anything it happens mid-Chain. EPP's activation itself does not Special Summon.
  This differs from the engine's I:P Masquerena judge call (requested alignment, `docs/ENGINE_REQUESTS.md`).
- Welcome Home protects the center from destruction only: Torrential Tribute / Dark Hole leave the center monster;
  Primite Drillbeam's negate + banish still works. Its own effect is a face-up Spell effect (not a card activation): Ash
  answers it. Tinia/Fortuna *place* cards (no activation).
- Medius's trigger includes both a search and a Deck Special Summon (Ash answers it either way).

## Lines the AI plays (`lines.ts`, checked vs a passive Primite Traps player)
1. **Lucina** → Regina → Tinia → Welcome Home → EPP → June Pride → Fortuna/EPP/Lucina → Rhapsodia → Strelitzia → Crystal
   Wing. End: Fortuna (center), Lucina, Crystal Wing, Welcome Home, Rhapsodia; Regina + 3 hand traps.
2. **Regina + 2nd Elfnote card** → same engine. End: Lucina, Fortuna, Crystal Wing, WH, Rhapsodia.
3. **Medius** (also Vidolium → Terminus → Medius): Librarian, the Lucina chain, June Pride, Medius revive, Crystal
   Wing, Chaos Angel into the center. End: Chaos Angel, Crystal Wing, Librarian, WH, Rhapsodia, ~7 cards in hand.
   Other starters also reach a full board (Tinia, Welcome Home + a monster, EPP + Lucina, Terminus).
4. **Going second**: Harpie's/Pot of Sloth/Illusion Gate/Santa Claws/TTT first (after siding), Medius or Regina →
   Junoldo → Junora (negates all face-up cards), then the lines with breakers (Arcanite Magician, Wind Pegasus, Black Rose
   Dragon when the opponent has more to lose), then attacks.

Branching is emergent: each rule checks the state, so a negated step hands over to the next applicable one (e.g. Impulse
on Regina's Deck summon with EPP in hand → Normal Summon EPP → June Pride; Impermanence on EPP → EPP + Regina → Strelitzia).
When no rule applies a 1-ply greedy search (board value) picks among Synchro Summons, Normal Summons and removal effects.

## AI heuristics
- **Own turn**: the ordered rules in `plan.ts`; zones chosen so the center goes to the monster that needs it (Regina,
  June Pride, Chaos Angel, the June Pride plan); Synchros prefer the Extra Monster Zone; spare materials exclude the
  center monster and Lucina/Fortuna when possible; Regina stays in hand once the main line is done.
- **Opponent's turn**: Tinia's random banish first; Lucina bounces the best Level ≤ 6 monster, Fortuna the best face-up
  Spell/Trap (Lordly Lode, Swords of Revealing Light, Call of the Haunted); Rhapsodia negates a key face-up card (never a card being activated;
  Spells/Traps count less while Fortuna can bounce); after you commit (Normal Summon / Main Phase 2) Regina re-deploys
  (Regina → EPP → June Pride → 3 bodies). Mulcharmy only while controlling no cards (Purulia first), Droll after your
  first add in Main Phase 1.
- **Responses**: each opponent link gets a threat score (`know.ts`; Primite Traps' effects from `src/opponents/primite.ts`,
  e.g. Castel's face-down / shuffle 3.75–4, Drillbeam 4.25, Torrential 4.5). Crystal Wing (threshold 2.5–3: Castel,
  Eldlich), Dawn Dragster (3: Drillbeam, Book of Moon, Torrential, Dark Ruler No More), Ash (3: Lordly Lode), Ghost
  Belle, Veiler/Harmonia (on-field monster effects), Ghost Ogre (3.5), Stardust (destroy effects), side Solemns on
  high-value Summons/links (LP-aware).
- **Versus Primite Traps**: card values (`oppCardValue`) know Castel (with materials), a Defense-Position Bagooska
  (+1.5: remove it first; Santa Claws Tributes it), AA-ZEUS, Arc Rebellion, Eldlich, Lordly Lode, Swords of Revealing
  Light. No own monster effect is activated into the Bagooska lock (it would be negated). Battle: never into a lethal
  Magic Cylinder; into live Set cards the least valuable monster attacks first. Tribute costs (Stardust, Accel, Santa
  Claws) check Mask of Restrict.
- Deterministic (state-derived answers, no own RNG), ~40–120 ms per full Elfnote turn.

## Side plan (`sidePlan(vsDeck)`: anything but a meta deck id = your Primite Traps)
OUT: 3 Mulcharmy Fuwalos, 2 Purulia, 2–3 Ghost Belle. IN: Harpie's Feather Duster, 3 Pot of Sloth, 2 Santa Claws,
Illusion Gate, Triple Tactics Talent (going second). Vs combo decks: 3 Solemn Warning, Solemn Judgment, 2 Droll in.

## Known gaps
- Engine requests in `docs/ENGINE_REQUESTS.md` (M3 section): Level modifiers, attack-restriction hook (Rhapsodia),
  procedure Summons to the opponent's field, Pendulum-Zone trigger classification, a first-class "Summon right after
  this effect resolves" API (the current pending-Summon workaround lives in `util.ts`).
- Kewl Tune B2B is never deliberately made by this AI. Accel Synchro Stardust's second Synchro and Junora's column lock
  are implemented but rarely chosen. The AI does not hold back its Synchros against Torrential Tribute / Bottomless Trap
  Hole (it breaks the backrow first with Harpie's / Pot of Sloth when sided).

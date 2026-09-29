# Lite opponents — M4 Sky Striker · M5 Mitsurugi · M6 Blitzclique · M7 Despia Branded · M8 Invoked

`docs/PRIMITE_PLAN.md` §3 "Lite": real card data, simplified effects with correct tags, a scripted AI that builds the
map's typical end board and uses its going-second breakers. Sources: `work/meta/M4_map.md` … `M8_map.md`,
`src/content/matchups.ts`, `META_DECKS` (`src/cards/decks.ts`).

| Part | Where |
|---|---|
| Registration | `index.ts` exports `opponents: LiteOpponent[]` (the registry in `src/engine/opponents.ts` globs one level of `src/opponents/*/index.ts`, i.e. this file); each deck folder also exports `opponent` |
| Shared helpers | `common.ts` (`liteCard` registration guard, Fusion/Ritual "plans", take-control / banish-until helpers, `pickMany` = `chooseMany` clamped to the options), `shared.ts` (Super Polymerization — `noResponses`, Sky Striker Ace - Azalea, The Dragon that Devours the Dogma, Hyperinvoked Aeon, delayed actions) |
| AI framework | `ai.ts` — `createLiteAI(spec)`: ordered Main Phase rules + deck responses + prompt answers, plus generic trigger handling, hand-trap heuristics, battle, Setting, a per-phase action budget and `bruteAnswer` (= the engine's `validAnswer`: an answer the effect accepts) |
| Module contract | `module.ts` — `LiteOpponent` (`id`, `ai`, `createAI()`, `fidelity: 'lite'`, `deck`, `lines`, `goingSecond`, `endBoard`, `sidePlan(vsDeck, { goingFirst })`, `prefersFirst`) and `applySide` |
| Decks | `m4_skystriker/`, `m5_mitsurugi/`, `m6_blitzclique/`, `m7_despia/` (+ `sideCards.ts`), `m8_invoked/` — `effects.ts` (cards) + `index.ts` (AI spec, lines, side plan) |
| Tests | `lite.test.ts`: contract, end boards, Primite Traps' answers by the rules (Ash on each deck's choke point, the Bagooska lock vs Raye, Torrential Tribute after the Mitsurugi Ritual Summon, Super Polymerization's no-response lock, Magical Meltdown vs generic Counter Traps, Coulomb's real Mech Beast Token), random-play robustness. Checks: `src/engine/checks/opp/lite_primite.ts` (one AI reaction per deck: Zero dodges Drillbeam, Mask vs Mitsurugi, Blitzclique takes Bagooska first, Despia baits with the smaller attacker, Mechaba negates Drillbeam, no attack into a lethal Magic Cylinder) |

## How a Lite card works
Every simplified effect is a real `EffectDef` on the real card: Spell/Trap card activations vs monster effects,
location, Spell Speed and **tags** are faithful, so Ash Blossom (search / Deck Summon / Deck send), Droll & Lock Bird,
Infinite Impermanence and the Bagooska lock (on-field monster effects), Called by the Grave / D.D. Crow (GY), Torrential
Tribute / Bottomless Trap Hole (after a successful Summon) and the generic Dominus / Solemn cards all work by the
engine's rules. Tribute costs check Mask of Restrict (`canTribute`). Cards already implemented elsewhere (generic
staples, Primite Traps, M1–M3) are never re-registered (`liteCard` checks).
Every Lite card is flagged `partial` with a `lite: …` note in the Library saying what is left out.

## Per deck (what is simulated; the rest is card data only)
- **M4 Sky Striker** — Raye (Tribute: Special Summon a Sky Striker Ace to the EMZ), Roze, Engage!, Reinforcement of the
  Army, Linkage! (+1000 ATK), Widow Anchor (negate; steal until the End Phase with 3+ Spells), Zero (search / Quick
  Effect: Raye + Roze from Deck/GY, destroy 1; shared once-per-turn; once-per-turn Special Summon), Kagari, Zeke (banish
  until the opponent's End Phase), Azalea. Data only: Lemnisgate!, Shark Cannon, Radiant Typhoon Vision, Forbidden Crown,
  Shizuku, Hayate, Amatsu. **AI:** Engage!/RotA → Raye → Zero → Engage! → Set Quick-Plays (Linkage! loop without Raye).
  Going second: Zero's Quick Effect at once (skips the search), Azalea/Zeke, Widow Anchor, F&V, MST. On your turn Zero
  dodges removal and Widow Anchor steals your best monster. End board: Zero + Set Quick-Plays.
- **M5 Mitsurugi** — Aramasa/Saji/Kusanagi (search on Summon or when Tributed), Habakiri (−800 aura, once-per-Duel reveal,
  Tributed search + revive), Murakumo (wipe on Special Summon, soft negate — *you* choose to discard or be negated,
  Tributed search + revive), Futsu, Wousu (procedure), Mitsurugi Ritual (both modes, Deck Tributes), Mirror,
  Pre-Preparation, Prayers, Great Purification; fusion bodies for Super Polymerization. **AI:** Line A/B → Murakumo +
  Habakiri + Saji + Set Great Purification (map end board). Going second: Murakumo wipes, Wousu Tributes your best
  monster, Super Polymerization; Impulse from the hand (DARK deck: no drawback).
- **M6 Blitzclique** — Surge, Grain, Emi, Whisker, Crackle (reveals: destroy + Special Summon a Thunder; field searches
  when another card is destroyed), Coulomb (Special Summons the real Mech Beast Token to your field, and if it does, searches), Breakaway (both modes +
  GY recursion), Alternator. The Effect-Monster Summon lock is not enforced (the AI respects it). **AI:** Coulomb +
  Surge → Emi → Whisker (end board Whisker + Surge + Emi). Going second: reveals only at cards it can really destroy
  ("cannot be destroyed" is checked; a Defense-Position Bagooska first), Whisker avalanche, Breakaway, F&V; Purge from the hand.
- **M7 Despia Branded** — Aluber, Fallen of Albaz (fuses with your monsters), Fallen of the White Dragon, Guiding Quem,
  Incredible Ecclesia, Blazing Cartesia, Branded Fusion, Branded Opening, Nadir Servant, Branded Retribution, Lubellion,
  Mirrorjade (non-targeting banish; End Phase float), Titaniklad, The Three Champions of Swordsoul; side cards Mistaken
  Arrest and Forbidden Droplet; fusion bodies. **AI:** Aluber → (Opening → Quem) → Branded Fusion → Lubellion →
  Mirrorjade; Line B via Fallen of the White Dragon. Going second: Albaz / Super Polymerization on your monsters,
  Mirrorjade banish, F&V, Champions negate.
- **M8 Invoked** — Aleister the Invoker/Reminiscent, Aiwass (search + extra Normal Summon; GY revive + Fusion), Virakam,
  Crowley, Invocation, Invocation - "Sword", Sacred Spirit Sword Aiwass, Magical Meltdown (search + "the activation of your Fusion-Summon cards and effects cannot be negated": Solemn Judgment fails, Dominus Impulse still negates the effect), Sorath,
  Baybarron, Mechaba, Augoeides, Madness; fusion bodies. **AI:** the map's Line A: Sacred Spirit Sword → Aiwass →
  Reminiscent → "Sword" → Sorath → Madness → Baybarron → Virakam (Set "Sword") → Invocation → Mechaba + S:P Little Knight.
  Going second: Super Polymerization (Baybarron takes an EARTH monster), Hyperinvoked Aeon, S:P Little Knight.

## Versus Primite Traps (framework heuristics, `ai.ts` + `src/opponents/primite.ts`)
- Threats: Primite Traps' face-up cards (a Defense-Position Bagooska 95, Swords of Revealing Light 90, AA-ZEUS, Arc
  Rebellion, Eldlich, Castel, Lordly Lode…) and its Set cards (76) drive every removal choice.
- No own monster effect is activated into the Bagooska lock (it would be negated at resolution).
- Battle: never a monster whose ATK would make Magic Cylinder lethal (unless the attack wins); into live Set cards the
  least valuable monster (ATK, +15 for an Extra Deck monster) attacks first, baiting Storming Mirror Force.
- Side Counter Traps answer Torrential Tribute, Storming Mirror Force, Dark Ruler No More, Primite Drillbeam (link
  threat ≥ 55 for Traps, ≥ 80 for Spells) and the Bagooska / AA-ZEUS / Arc Rebellion / Absolute Dragon Summons.

## Side plans (games 2–3 vs Primite Traps: any `vsDeck` that is not a meta deck id)
Out: the Mulcharmys / Droll / Ghost Belle (Primite Traps Special Summons 1–2 times a turn and searches once); in:
Solemn Accusation / Judgment, Artifact Lancea, Return Stroke, Mistaken Arrest, Impermanence, Ghost Ogre / Belle (going
first) or Evenly Matched, Pot of Sloth, Lava Golem, Harpie's Feather Duster, Mistaken Arrest, Forbidden Droplet (going
second). Against other decks: no change. See each `index.ts`.

## Known gaps
- Lite = simplified: secondary clauses, player-level Summon locks, Lemnisgate!/Forbidden Crown and other listed cards
  are not simulated (nor Meltdown's "no activations when a monster is Fusion Summoned this way"). Engine requests: `docs/ENGINE_REQUESTS.md` (Stage 3, all resolved in Stage 4).
- The AIs are rule lists, not searchers: they play the map's main lines and sensible breakers, but can misjudge unusual
  boards (they skip destroy effects when everything you control is protected).

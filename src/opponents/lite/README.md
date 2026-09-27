# Lite opponents — M4 Sky Striker · M5 Mitsurugi · M6 Blitzclique · M7 Despia Branded · M8 Invoked

`docs/ODION_PLAN.md` §3 "Lite": real card data, simplified effects with correct tags, a scripted AI that builds the
map's typical end board and uses its going-second breakers. Sources: `work/meta/M4_map.md` … `M8_map.md`,
`src/content/matchups.ts`, `META_DECKS` (`src/cards/decks.ts`).

| Part | Where |
|---|---|
| Registration | `index.ts` exports `opponents: LiteOpponent[]` (the registry in `src/engine/opponents.ts` globs one level of `src/opponents/*/index.ts`, i.e. this file); each deck folder also exports `opponent` |
| Shared helpers | `common.ts` (`liteCard` registration guard, Fusion/Ritual "plans", take-control / banish-until helpers, `pickMany` = `chooseMany` clamped to the options), `shared.ts` (Super Polymerization — `noResponses`, Sky Striker Ace - Azalea, The Dragon that Devours the Dogma, Hyperinvoked Aeon, delayed actions) |
| AI framework | `ai.ts` — `createLiteAI(spec)`: ordered Main Phase rules + deck responses + prompt answers, plus generic trigger handling, hand-trap heuristics, battle, Setting, a per-phase action budget and `bruteAnswer` (= the engine's `validAnswer`: an answer the effect accepts) |
| Module contract | `module.ts` — `LiteOpponent` (`id`, `ai`, `createAI()`, `fidelity: 'lite'`, `deck`, `lines`, `goingSecond`, `endBoard`, `sidePlan(vsDeck, { goingFirst })`, `prefersFirst`) and `applySide` |
| Decks | `m4_skystriker/`, `m5_mitsurugi/`, `m6_blitzclique/`, `m7_despia/` (+ `sideCards.ts`), `m8_invoked/` — `effects.ts` (cards) + `index.ts` (AI spec, lines, side plan) |
| Tests | `lite.test.ts` (20): contract, end boards, Odion's answers by the rules (incl. Magical Meltdown vs Verdict/Impulse, Super Polymerization's no-response lock, Coulomb's real Mech Beast Token), random-play robustness |

## How a Lite card works
Every simplified effect is a real `EffectDef` on the real card: Spell/Trap card activations vs monster effects,
location, Spell Speed and **tags** are faithful, so Dominus Purge (search), Dominus Impulse / Solemn Warning
(Special Summon), Ash Blossom (search / Deck Summon / Deck send), Ghost Belle (GY), Verdict of Anubis (Spell/Trap
Card), Songs / Impermanence (on-field monster effects) and Inspector Boarder's count all work by the engine's rules.
Cards already implemented elsewhere (generic staples, Odion, M1–M3) are never re-registered (`liteCard` checks).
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
  (Temple + The Man with the Mark protection is checked), Whisker avalanche, Breakaway, F&V; Purge from the hand.
- **M7 Despia Branded** — Aluber, Fallen of Albaz (fuses with your monsters), Fallen of the White Dragon, Guiding Quem,
  Incredible Ecclesia, Blazing Cartesia, Branded Fusion, Branded Opening, Nadir Servant, Branded Retribution, Lubellion,
  Mirrorjade (non-targeting banish; End Phase float), Titaniklad, The Three Champions of Swordsoul; side cards Mistaken
  Arrest and Forbidden Droplet; fusion bodies. **AI:** Aluber → (Opening → Quem) → Branded Fusion → Lubellion →
  Mirrorjade; Line B via Fallen of the White Dragon. Going second: Albaz / Super Polymerization on your monsters,
  Mirrorjade banish, F&V, Champions negate.
- **M8 Invoked** — Aleister the Invoker/Reminiscent, Aiwass (search + extra Normal Summon; GY revive + Fusion), Virakam,
  Crowley, Invocation, Invocation - "Sword", Sacred Spirit Sword Aiwass, Magical Meltdown (search + "the activation of your Fusion-Summon cards and effects cannot be negated": Verdict / Solemn fail, Dominus Impulse still negates the effect), Sorath,
  Baybarron, Mechaba, Augoeides, Madness; fusion bodies. **AI:** the map's Line A: Sacred Spirit Sword → Aiwass →
  Reminiscent → "Sword" → Sorath → Madness → Baybarron → Virakam (Set "Sword") → Invocation → Mechaba + S:P Little Knight.
  Going second: Super Polymerization (Baybarron takes an EARTH monster), Hyperinvoked Aeon, S:P Little Knight.

## Side plans (games 2–3 vs Odion)
Out: the Mulcharmys / Droll / Ghost Belle (Odion barely Special Summons from the Deck); in: Solemn Accusation / Judgment,
Artifact Lancea, Return Stroke (going first) or Evenly Matched, Pot of Sloth, Lava Golem, Harpie's Feather Duster,
Mistaken Arrest, Forbidden Droplet (going second). Against other decks: no change. See each `index.ts`.

## Known gaps
- Lite = simplified: secondary clauses, player-level Summon locks, Lemnisgate!/Forbidden Crown and other listed cards
  are not simulated (nor Meltdown's "no activations when a monster is Fusion Summoned this way"). Engine requests: `docs/ENGINE_REQUESTS.md` (Stage 3, all resolved in Stage 4).
- The AIs are rule lists, not searchers: they play the map's main lines and sensible breakers, but can misjudge unusual
  boards (they skip destroy effects when everything you control is protected).

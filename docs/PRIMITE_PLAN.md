# Duel Flight School V4: Primite Traps (master plan)

This is the contract for every agent working on branch `primite-traps`. Read it fully before touching code. Order of
authority: this plan → `RULES_SCOPE.md` → `docs/STAGE1_HANDOFF.md` (engine API) → existing code conventions.

## 1. Goal
Replace the Odion trainer with a trainer for **Primite Traps**, a deck the player built entirely from cards they own.
The app should still take them from zero to confident at a TCG locals (Forbidden & Limited list effective
**2026-09-21**), against the real current meta (M1–M8), in best-of-3 with side decking.

Player profile (binding):
- Returning player; last played about 20 years ago (pre-Synchro).
- Likes trap-heavy decks that punish the opponent, locks, attacking and closing, and 1–2 Special Summons per turn with no long chains of plays.
- Tricky rulings are welcome only when they create a "gotcha".
- Does not want to memorize long lines.
- **This deck is for learning and playing at locals, not for win rate.** Be honest in the app that it is a casual
  homebrew that will lose often to the top decks. Teach it as the stepping stone it is.
- Phone layout and light/dark modes stay first-class. The user's wife may also use the Ground School.

**Odion is removed entirely** (code, data, lessons, puzzles, checks, images of cards no longer used, copy). It is
preserved in git: tag `odion-v3` (commit 696dfec). At the end, nothing may reference Odion-only cards or the word
"Odion" (except this paragraph and the git tag mention in the README).

## 2. The deck (source of truth)
- List: `~/ygo-meta-breaker/deliverables/collection_deck/primite_traps.json` (Main 40 / Extra 15 / Side 15, by card
  name). Player guide: `~/ygo-meta-breaker/deliverables/collection_deck/PRIMITE_TRAPS.md`. Keep the app consistent with the
  guide. If you find a rules error in the guide, fix both and note it in `docs/QA_LOG.md`.
- The player's **collection** (card name → copies owned): `~/ygo-meta-breaker/deliverables/collection_deck/collection.json`.
  The Deck Editor and Library show "owned: N" and warn when a list uses more copies than owned. Owned cards
  outside the deck are data-only unless implemented (Library says so).
- Card texts/stats: `~/ygo-meta-breaker/data/tagged.json` (legal pool) and `data/raw/cardinfo.json` (full dump, ids, type lines).
  F&L: `data/konami_tcg_list_2026-09-21.json`. Images: `https://images.ygoprodeck.com/images/cards/<id>.jpg` and
  `cards_cropped/<id>.jpg`, same pipeline as today (`scripts/fetch-card-images.mjs`).

**Main 40:**
- **Monsters:**
  - Odd-Eyes Arc Pendulum Dragon ×3 (a Pendulum **Normal** Monster, Lv7 2700)
  - Dark Magician (Normal Lv7)
  - Gemini Elf, Gil Garth, La Jinn the Mystical Genie of the Lamp, Opticlops (Normal Lv4)
  - Eldlich the Golden Lord
  - Ash Blossom ×3, Droll & Lock Bird ×2, Nibiru ×1
- **Spells:**
  - Primite Lordly Lode ×3, Primite Roar ×2, Primite Drillbeam ×2
  - Dark Ruler No More ×2, Book of Moon ×2
  - Called by the Grave, Triple Tactics Talent, Pot of Prosperity
- **Traps:**
  - Infinite Impermanence ×3, Call of the Haunted ×2
  - Paleozoic Olenoides, Torrential Tribute, Bottomless Trap Hole, Ring of Destruction, Storming Mirror Force, Magic Cylinder

**Extra 15:**
- Rank 7: Odd-Eyes Absolute Dragon, Odd-Eyes Rebellion Dragon
- Rank 4: Number 41 Bagooska, Time Thief Redoer, Castel the Skyblaster Musketeer, Daigusto Emeral, Number 60 Dugares, Raider's Knight
- Arc Rebellion Xyz Dragon, Divine Arsenal AA-ZEUS - Sky Thunder
- Links: I:P Masquerena ×2, S:P Little Knight ×2, A Bao A Qu

**Side 15:**
- Mask of Restrict, Swords of Revealing Light, The Black Goat Laughs
- Effect Veiler ×2, Nibiru, Mulcharmy Fuwalos, Mulcharmy Purulia, Mulcharmy Meowls
- Crossout Designator, D.D. Crow, Dark Hole, Mystical Space Typhoon, Galaxy Cyclone, Skull Invitation

## 3. Opponents (unchanged meta)
The M1–M8 decks, weights, fidelity (M1–M3 Full, M4–M8 Lite) and maps stay as they are
(`~/ygo-meta-breaker/data/meta_field.json`, `work/meta/M*_map.md`).
- **Remove all Odion-specific reasoning** from the AIs. For example: playing around Dominus Purge/Impulse, Solemn Warning, Verdict,
  Apophis, Divine Serpent or Inspector Boarder; "baiting" Odion traps; values keyed on Odion card ids.
- **Replace it with reasoning about Primite Traps' real threats:**
  - summon-response traps: Torrential Tribute and Bottomless Trap Hole (when a summon succeeds)
  - attack-declaration traps: Storming Mirror Force, Magic Cylinder
  - Primite Drillbeam and Book of Moon (targeted quick removal)
  - Dark Ruler No More going second
  - the Bagooska Defense lock
  - Eldlich's send-to-GY removal
  - hand traps
  - Mask of Restrict vs M1 rituals

  Keep this modest: realistic heuristics (for example, M1 prefers to resolve its Ritual before extending into a field with 2+ Set cards).
  They must still play their main lines vs a passive player.

## 4. Curriculum: zero to locals (in order)
1. **Ground School** (keep; it is deck-agnostic). Swap every Odion example for a Primite Traps or generic example.
2. **Deck Academy** (replaces Odion Academy), in stages:
   - meet the cards and their roles
   - Normal Monsters and why they matter (Primite needs them; they have no effects, so negation can't touch them)
   - the Primite engine (Lordly Lode search + declare-a-name summon + ATK buff, Roar, Drillbeam)
   - the **Pendulum rule** (Arc Pendulum goes face-up to the Extra Deck, not the GY, when it leaves the field)
   - the Lordly Lode restriction
   - Set traps and their timing ("when Summoned" vs "when an attack is declared" vs "during your opponent's turn")
   - Eldlich's loop, the Bagooska lock, the Rank 7 / Rank 4 / AA-ZEUS toolbox
   - hand traps and when to hold them
   - the two core turns (going first / going second)
3. **Core Lines Lab**: 3 short lines with fading assistance.
   - (a) Going first: Lode → declare Gil Garth → NS Gemini Elf → Bagooska in DEF → Set traps.
   - (b) Going second: Dark Ruler No More or Drillbeam → Lode Special Summons Arc Pendulum → attack with the Roar protection.
   - (c) Eldlich: removal from hand, then the GY return as a 3500 that can't be destroyed by effects.

   Plus an opening-hand classifier (keep / what to Set / what to hold).
4. **Gotcha Gym** (puzzle gym):
   - "respond correctly" drills vs real meta turns (Bottomless their boss, Storming Mirror Force a big attack, Drillbeam an unaffected-unless-targeted boss, Ash the right search)
   - lethal puzzles (Magic Cylinder, Lode buffs, Castel/Book of Moon to clear a blocker)
   - "what do you Set?" puzzles

   Keep Elo / spaced repetition / daily training.
5. **Judge Trainer**: rulings quizzes and "can I respond?" drills with explanations and sources.

   Must include:
   - the Pendulum-to-Extra-Deck rule (and detached Xyz material goes to the GY)
   - Lode's restriction (only you; continuous effects still work)
   - Call of the Haunted links both ways
   - Ring of Destruction: opponent's turn only; damage uses **original** ATK
   - Storming Mirror Force returns Extra Deck monsters to the Extra Deck
   - Torrential/Bottomless timing (a summon must succeed; negated summons don't trigger them)
   - Book of Moon vs Flip effects
   - Bagooska negates activated effects of monsters that were in DEF
   - Eldlich sends, it doesn't destroy
   - Paleozoic is not a Trap while a monster; it is unaffected by monster effects
   - Mask of Restrict vs Ritual Summons (the GY-banish replacement is a judge call: explain both readings)
   - Triple Tactics Talent's condition
   - Nibiru

   Never invent a ruling; mark uncertain ones "judge call".
6. **Matchup Lab**: per meta deck — what they do, their choke points, what to Set, what to hold, which removal to save,
   side plan (in/out from the Side 15); then practice their real turn with interrupts.
7. **Duel Mode**: full duels vs any meta deck, with optional coach hints, undo in practice mode, replay log, and a post-game review (missed interrupts, wasted removal).
8. **Locals Simulator**:
   - 5-round Swiss, opponents drawn by meta share, Bo3 (coin flip; the loser chooses first/second)
   - side decking between games (suggested plan per matchup, editable)
   - match log, standings, review
9. **Checkride**: rules quiz + 3 gotcha puzzles + a Bo3 vs M1. Unlocks "Locals-ready".

## 5. Engine work required (Stage 1)
Extend, don't rewrite. Keep `apply(state, cmd)` pure and the `ctx.choose` model. Read `docs/STAGE1_HANDOFF.md` first.
Already implemented generically (reuse, don't re-register):
- Ash, Veiler, Imperm, Droll, Nibiru, Mulcharmy ×3, D.D. Crow
- Called by the Grave, Crossout, Triple Tactics Talent, Pot of Prosperity, MST, Dark Ruler No More
- S:P Little Knight, I:P Masquerena, Bagooska, Dugares, Time Thief Redoer
- Primite Lordly Lode and Primite Drillbeam (move them out of the Odion folder)

Check each against its official text anyway.

**New card effects**, one module folder `src/engine/effects/primite/` (plus generic staples in `generic/` where they are generic):
- **Normal Monsters (data only, full):** Odd-Eyes Arc Pendulum Dragon (Pendulum Normal; Pendulum effect data-only unless
  Pendulum Zones are already supported), Dark Magician, Gemini Elf, Gil Garth, La Jinn, Opticlops.
- **Primite Roar:**
  - Pay 2000 LP; declare a Normal Monster name; battle protection until the end of the opponent's turn.
  - Then, if you control no monsters, Special Summon from the Deck in Defense Position.
  - GY effect when the opponent Normal Summons.
- **Eldlich the Golden Lord:** both effects; hard once per turn each; the GY summon's +1000 and effect-destruction immunity last until the end of the opponent's turn.
- **Paleozoic Olenoides:**
  - Trap effect: destroy a Spell/Trap.
  - GY: once per Chain, when a Trap Card is activated, Special Summon itself as a Normal Monster (Aqua/WATER/Lv2/1200/0).
  - While summoned this way it is not a Trap Card, is unaffected by monster effects, and is banished when it leaves the field.
- Torrential Tribute, Bottomless Trap Hole, Ring of Destruction (opponent's turn only; original ATK; 1 per turn),
  Storming Mirror Force, Magic Cylinder, Call of the Haunted (both link clauses), Book of Moon, Dark Hole, Galaxy Cyclone
  (both effects), Swords of Revealing Light (counts the opponent's turns), Mask of Restrict (no Tributes of any kind:
  costs, Tribute Summons, Ritual Tributes, Nibiru), The Black Goat Laughs, Skull Invitation.
- **Extra Deck:**
  - Odd-Eyes Absolute Dragon (both effects)
  - Odd-Eyes Rebellion Dragon (monster effects; its Pendulum-related clauses may be partial with a note)
  - Castel (both effects)
  - Daigusto Emeral (both effects)
  - Raider's Knight (the rank-up into Arc Rebellion Xyz Dragon, destroyed in the opponent's next End Phase)
  - Arc Rebellion Xyz Dragon
  - Divine Arsenal AA-ZEUS (alternative Xyz Summon on an Xyz that battled; the wipe; the attach)
  - A Bao A Qu (verify it exists and is correct)

**Rules:**
- **Pendulum Monster Cards that would be sent from the field to the GY are placed face-up in the Extra Deck instead**
  (destroyed, Tributed, used as Link/Synchro/Fusion material). Detached Xyz Material and cards discarded or sent from the
  hand or Deck go to the GY as normal. Show the face-up Extra Deck count in the UI data. Pendulum Summoning is out of scope
  (note it in RULES_SCOPE).
- "When a monster is Summoned" traps must be activatable in the response window after a successful Normal, Special
  or Flip Summon (by either player for Torrential; the opponent's for Bottomless), and never after a negated Summon.
- "When an opponent's monster declares an attack" traps work in the attack window, including Magic Cylinder's burn.
- Declare-a-name choices (Lode, Roar, Black Goat) offer only legal names that make sense, but must allow any legal name.
- Remove the Odion modules (`effects/odion/*`), the Odion checks, Odion-only player restrictions and hooks
  (Dominus locks, Songs, Temple naming, Apophis trap monsters, Inspector Boarder) **unless** an opponent deck or a generic
  card still uses the primitive (keep generic primitives such as trap monsters, name changes and restrictions).
- Regression checks for every new card and every ruling the curriculum teaches (`src/engine/checks/primite.ts`,
  `rulings.ts`). Keep all opponent checks green (update the ones that used Odion cards as the "you" side, and use this
  deck's cards instead: for example Bottomless on Black Chaos, Drillbeam on Black Luster Soldier, Imperm on Kewl Tune).
- `scenario({ fillDeck: true })` = the Primite Traps list.

**Data:**
- `scripts/build-card-data.mjs` reads the new list and the collection (instead of `ODION_real.json`).
- Card set = the Primite Traps 70 + M1–M8 lists + map rebuilds + common staples + every card in the collection
  (data-only where not implemented).
- `src/cards/decks.ts`: `DEFAULT_DECK = PRIMITE_TRAPS_DECK`; add `COLLECTION` (owned counts).
- Fetch images for new cards; prune images no card uses.

## 6. Look & feel (Stage 3)
- **Name:** "Duel Flight School". The deck is Primite Traps.
- **Theme:** retire the Egyptian-temple motifs. Keep the design system's structure and quality, but re-accent it for this deck:
  primal ore/crystal (Primite), dark magic (Dark Magician), dragon eyes (Odd-Eyes). Use restraint.
- Keep it legible on a phone and in both themes.
- Every screen, label, empty state and asset that names Odion or its cards is updated.

## 7. Module ownership (to avoid conflicts between parallel agents)
- **Stage 1 (engine + data):**
  - `src/engine/**`, `src/cards/**`, `scripts/**`, `public/cards`, `public/art`
  - plus `src/engine/checks/opp/*` only where a check used an Odion card
- **Stage 2 (parallel):**
  - *Opponents agent:* `src/opponents/**`, `src/engine/effects/opp/**`, `src/engine/checks/opp/**`. Engine primitives it
    needs go in `docs/ENGINE_REQUESTS.md` (append-only), or in its own folder.
  - *Curriculum A (academy/lines):*
    - `src/content/` except judgeBank.ts, gotchaSpecs.ts and matchups.ts
    - `src/tutorials/**`, `src/progression/**`
    - it owns `src/content/types.ts`, `validate.ts`, `index.ts` and `content.test.ts`
  - *Curriculum B (judge/gym/matchups):*
    - `src/content/judgeBank.ts`, `src/content/gotchaSpecs.ts`, `src/content/matchups.ts`
    - `src/puzzles/**`, `src/judge/**`
    - its own new test files
    - if it needs a type change, it adds a local type or asks Curriculum A (message via the orchestrator)
- **Stage 3:**
  - UI agent: `src/ui/**`, `index.html`, `tailwind.config.*`, styles, `public/` icons
  - Duel/Locals agent: `src/duel/**`, `src/locals/**`
- **Stage 4:** the integration/QA agent may touch anything, with care. Docs: README, ROADMAP, PRODUCT_SPEC, CURRICULUM,
  RULES_SCOPE, docs/DECKLIST.md, docs/STAGE1_HANDOFF.md (update, don't delete history), `e2e/**`.

Nobody commits; the orchestrator commits at stage boundaries. Do not delete other agents' files.

## 8. Acceptance (definition of done)
- `yarn typecheck`, `yarn test`, `yarn build` pass; `yarn test:e2e` passes.
- Grep-clean: no "Odion", and no Odion-only card ids or names:
  - Apophis (any), Dominus (any), Treasures of the Kings, The Man with the Mark, Verdict of Anubis, Songs of the Dominators
  - Inspector Boarder, Primite Dragon Ether Beryl, Angel Trumpeter, Divine Serpent, Temple of the Kings
  - Ancient Fairy Life Dragon, Evolzar Lars, Link Spider, PSY-Framelord Lambda, Silhouhatte Rabbit, TY-PHON
  - Retaliating "C", Ghost Belle, Artifact Lancea, PSY-Framegear, Anti-Spell Fragrance, Solemn Judgment, Solemn Warning, Terraforming, Pot of Extravagance

  They may remain only where an **opponent** deck (M1–M8 list or side) uses them, or in generic engine staples that opponents can use.
- Every Primite Traps Main/Extra/Side card is implemented or explicitly flagged in the Library with its limitation.
- Full opponents play their main lines vs a passive player and react to at least: Torrential Tribute, Bottomless Trap
  Hole, Storming Mirror Force, Magic Cylinder, Drillbeam, Book of Moon, Dark Ruler No More and the Bagooska lock.
- A new user can go Welcome → Ground School → Deck Academy → Gym → Duel → Locals without dead ends, on phone width.
- README/ROADMAP/RULES_SCOPE describe V4 honestly (casual homebrew; Full vs Lite; approximations).

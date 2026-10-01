# Odion Flight School — master plan (V3)

This document is the contract for every agent working on this branch (`odion-flight-school`). Read it fully before
touching code. When in doubt, the order of authority is: this plan → `RULES_SCOPE.md` → existing code conventions.

## 1. Goal
Take one specific player from **zero to locals-ready with Primite Odion**. The player last played Yu-Gi-Oh! ~20 years
ago (pre-Synchro era). By the end they can pilot the deck confidently at a TCG locals under the Forbidden & Limited
list effective **2026-09-21**, against the real current meta, in best-of-3 with side decking.

Player profile (binding, from interviews): loves trap-heavy decks that punish opponents and lock them out; enjoys
attacking and denial; dislikes long Special Summon combos (1–2 per turn, no chains); likes tricky rulings **only** when
they create "gotcha" moments; does not want to memorize long lines. Theme: Egyptian myth fits. Local-first, phone
layout must stay first-class (already built).

**The previous (V1/V2) deck is removed entirely** (code, data, lessons, puzzles, images). Nothing may still reference it at the end.

## 2. The deck (source of truth)
- Final list: `/Users/noot/ygo-meta-breaker/work/redteam/ODION_real.json` (Main 40 / Extra 15 / Side 15). It is the
  Primite Odion list that won the Greenville WCQ Regional (Jan 2026), made legal for the 2026-09-21 list
  (Dimension Shifter → Inspector Boarder; PSY-Framelord Omega → I:P Masquerena).
- Optional upgrades to support as data + effects (the newest Odion lists): Solemn Accusation, Dominus Spark,
  Dominus Spiral, Anubis the Last Judge, Merciless Scorpion of Serket, Temple of the Kings, Embodiment of Apophis,
  Rainbow Bridge Bifrost, Gemini Elf.
- Player guide already written (use it as curriculum source; keep it consistent): 
  `/Users/noot/ygo-meta-breaker/deliverables/odion/LEARN_THIS_FIRST.md`, `SHOPPING_LIST.md`.
- Official card texts/stats: `/Users/noot/ygo-meta-breaker/data/tagged.json` (fields: id, name, type, frame, race,
  attribute, level, linkval, atk, def, desc, limit). Konami F&L 2026-09-21: `/Users/noot/ygo-meta-breaker/data/konami_tcg_list_2026-09-21.json`.
  Card images: `https://images.ygoprodeck.com/images/cards/<id>.jpg` (and `cards_cropped/` for art), same approach
  the app already uses in `public/cards` + `public/art`.

## 3. Opponents (the current meta)
Field weights and representative legal lists: `/Users/noot/ygo-meta-breaker/data/meta_field.json` (field[0..7] =
M1..M8, each with `list.main/extra/side` as card ids and `legalized_changes`). **Verified** combo maps (lines, choke
points, end boards, side decks, rules corrections): `/Users/noot/ygo-meta-breaker/work/meta/M1_map.md` … `M8_map.md`.

| id | Deck | Share | V3 fidelity |
|---|---|---|---|
| M1 | Light and Darkness Ritual | 30.4% | **Full**: real card effects for every card that matters + line-script AI |
| M2 | Kewl Tune | 20.2% | **Full** |
| M3 | Elfnote | 20.2% | **Full** |
| M4 | Sky Striker | 6.9% | Lite |
| M5 | Mitsurugi | 6.0% | Lite |
| M6 | Blitzclique | 5.6% | Lite |
| M7 | Despia Branded | 5.6% | Lite |
| M8 | Invoked | 5.2% | Lite |

- **Full**: every card in the representative Main/Extra that the map's lines use is implemented as real engine code
  (same `ctx.choose` model), so Odion's interaction (Dominus Purge on a search, Solemn Warning on a summon, Verdict of
  Anubis on a Spell, Drillbeam on a boss, Inspector Boarder's count) works *by the rules*, not by script fiat. The AI
  follows the map's main lines (ordered step list with branching when a step is negated) and falls back to a greedy
  policy (evaluate legal actions with a simple board-value heuristic) when off-script. It uses its hand traps with
  realistic heuristics (Ash on searches/deck summons, Imperm/Veiler on the biggest on-field effect, etc.).
- **Lite**: real card data (names, stats, texts, art) and a scripted policy that produces the map's typical end board
  and going-second breakers as **tagged events** (search, special summon from Deck, spell activation, monster effect on
  field, etc.) that Odion's cards can respond to via tags. A lite opponent must still obey the engine (cards move,
  LP changes, battles happen); only the *decision logic and complex card effects* are simplified. Mark lite decks in
  the UI.

## 4. Curriculum: zero to hero (in order)
1. **Returner Ground School** (interactive, ~30–45 min total): what changed since ~2006. Extra Deck summon types
   (Fusion recap, Synchro, Xyz, Pendulum, Link), Master Rule 2020 / Extra Monster Zone, modern turn flow, hand traps,
   once-per-turn (soft vs hard), PSCT (colon/semicolon, "then", "and if you do", "also"), chains and Spell Speed,
   costs vs effects, "When" vs "If" (missing the timing), activation vs effect negation, targeting vs non-targeting,
   continuous vs activated effects, the Damage Step. Each concept = short explainer + 1–3 interactive checks on the
   real engine table.
2. **Odion Academy** (stages): meet the cards (roles), the Temple board, Apophis trap monsters, Primite engine, the two
   core turns (going first / going second), the Dominus rules (Purge from hand is free for an EARTH deck; Impulse from
   hand shuts off your own EARTH effects), Verdict of Anubis, Divine Serpent Apophis, Inspector Boarder.
3. **Core Lines Lab**: the 1–3 core lines as guided, deterministic sequences with fading assistance (reuse ComboLab's
   pattern and assistance levels) + an opening-hand classifier (keep/what to set/what to hold).
4. **Gotcha Gym** (Puzzle Gym rebuilt): Odion puzzles — "respond correctly" drills against real meta turns (e.g.
   Purge the first search, Warning the Black Chaos summon, Verdict their Ritual Spell, Drillbeam BLS), lethal puzzles,
   "what do you Set?" puzzles. Keep Elo/spaced repetition/daily training.
5. **Judge Trainer**: rulings quizzes and "can I respond?" drills, with explanations and sources. Seed with the rulings
   verified in the research (Konami FAQ/QA ids cited in `/Users/noot/ygo-meta-breaker/work/v2/triage_b.md` and the
   red-team reports under `/Users/noot/ygo-meta-breaker/work/redteam/`), the rules digest
   (`/Users/noot/ygo-meta-breaker/data/rules_digest.md`), and Odion's own card texts. Never invent a ruling; if
   uncertain, mark "judge call" and explain both readings.
6. **Matchup Lab**: per meta deck — what they do, their choke points, what to Set, what to hold, side plan; then
   practice their real turn with interrupts.
7. **Duel Mode**: full duels vs any meta deck (Full or Lite), with optional coach hints, undo in practice mode,
   replay log, and a post-game review (missed interrupts, wasted negations).
8. **Locals Simulator**: 5-round Swiss, opponents drawn by meta share, best-of-3 (coin flip; loser chooses first/second),
   side decking between games (suggested side plan per matchup from the play guide, editable), match log, final
   standings and a review screen.
9. **Checkride**: a final exam (rules quiz + 3 gotcha puzzles + a Bo3 vs M1) that unlocks "Locals-ready".

## 5. Engine work required (Stage 1)
Extend, don't rewrite. Keep `apply(state, cmd)` pure and the `ctx.choose` re-execution model.
- **Traps**: Set; cannot activate the turn Set unless a card allows it (Apophis the Serpent's Set, Solemn Accusation's
  reveal clause, Temple of the Kings); activate from hand where the card says (Dominus Purge/Impulse/Spark/Spiral,
  Songs of the Dominators) including their drawbacks as persistent player restrictions; Normal/Continuous/Counter;
  Spell Speed 2/3; Counter Traps only chainable by Counter Traps.
- **Trap monsters**: Apophis traps Special Summon themselves as Normal Monsters while remaining Traps (occupy a Main
  Monster Zone, still count as Trap cards / Continuous Traps where applicable, go to the GY as Traps).
- **Field Spells** with name changes (Treasures of the Kings = "Temple of the Kings" while in the Field Zone).
- **Tribute Summon** generally (1/2/3 Tributes), including "Tribute monsters your opponent controls" permissions and
  summon-by-Tributing procedures (Divine Serpent Apophis by Tributing 2 Apophis monsters).
- **Synchro Summon** (Angel Trumpeter + Level 4 → Level 8) and general Xyz/Link as needed by both sides; Ritual
  Summon (needed by M1); Fusion by Spell and by procedure.
- **Summon negation** (Solemn Warning: negate the Summon itself, including inherent Special Summons that start no
  chain), **LP costs**, **continuous restriction effects** (Inspector Boarder's per-player activation count; the
  engine must count monster-effect activations per player per turn, including negated ones).
- **Response windows on both players' turns** so the user can respond during the AI's turn (Dominus, Solemns,
  Apophis, Verdict, hand traps) and the AI can respond during the user's turn.
- An **AI driver interface**: `decide(state, player) → Command` used for the opponent in duels and in the locals sim.
- Card registry by module so decks live in separate files (`src/engine/effects/odion/*.ts`,
  `src/engine/effects/opp/<deck>/*.ts`) and register themselves; no single giant switch that agents fight over.
- Regression checks (`src/engine/checks`) for every implemented Odion card and every ruling the curriculum teaches.

## 6. Look & feel (Stage 3)
Make it feel like a real duel app, not a prototype: a proper duel field (zones, EMZ, field spell, GY/banish piles,
LP counters), real card art, smooth animations for summon/activation/chain resolution/attack/damage, a readable chain
stack visualization, sound (keep synthesized), and a coherent visual identity. Theme accent: Egyptian temple
(sandstone, lapis, gold) used with restraint; must remain legible on a phone and in dark mode. Onboarding screens must
look finished.

## 7. Module ownership (to avoid conflicts between parallel agents)
- Stage 1 (engine + data): `src/engine/**`, `src/cards/**`, `scripts/**`, `public/cards`, `public/art`.
- Stage 2:
  - Opponent M1/M2/M3 agents: only `src/engine/effects/opp/<deck>/**`, `src/opponents/<deck>/**`, their checks under
    `src/engine/checks/opp/<deck>*.ts`. If they need an engine primitive, write it in their own folder or request it in
    `docs/ENGINE_REQUESTS.md` (append-only) — do not edit shared engine files.
  - Curriculum agent: `src/tutorials/**`, `src/puzzles/**`, `src/judge/**` (new), `src/content/**` (new).
- Stage 3:
  - UI agent: `src/ui/**`, `index.html`, `tailwind.config.js`, styles.
  - Duel/Locals agent: `src/locals/**` (new), `src/opponents/lite/**` (new), `src/duel/**` (new).
- Stage 4: integration/QA agent may touch anything, with care.
Nobody commits; the orchestrator commits at stage boundaries. Do not delete other agents' files.

## 8. Acceptance (definition of done)
- `yarn typecheck`, `yarn test`, `yarn build` pass; `yarn test:e2e` smoke passes.
- No references to the previous deck remain (grep clean).
- Every Odion Main/Extra card is implemented or explicitly flagged in the Library with its limitation.
- Full opponents can play their main lines vs a passive Odion and react to at least: Dominus Purge, Dominus Impulse,
  Solemn Warning, Verdict of Anubis, Drillbeam, Inspector Boarder.
- A new user can go Welcome → Ground School → Odion Academy → Gym → Duel → Locals without dead ends, on phone width.
- README/ROADMAP/RULES_SCOPE updated to describe V3 honestly (what is Full vs Lite, what is approximated).

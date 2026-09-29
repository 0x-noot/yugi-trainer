# QA log — V3 Stage 4 (integration & QA), 2026-09-27

V3 branch (the previous deck; see the V3 tag in the README), on top of the Stage 3 commit `9cbe458`. Scope: wire Duel Mode and the Locals Simulator,
close the Stage 3 engine requests, enable the content they blocked, bound the AI's decision time, and walk the whole
zero → locals-ready path in the browser at phone (390 px) and desktop (1440 px) widths, light and dark.

## Method
- **Browser**: the dev server (`.claude/launch.json` → `yarn dev`) and the production build (`yarn preview`), driven with
  Playwright (Chromium). Every run captured console errors/warnings and page errors.
- **Route sweep**: 33 routes × {390, 1440} × {light, dark} (132 screenshots): page title (h1), horizontal overflow of the
  page (and the culprit elements), console output.
- **Flows played through the UI** (scripted clicks, no engine shortcuts): orientation at 390 px; the three Core Lines at
  level 1 by following only the highlights; Matchup practice vs M1, M2, M3 at 390 px to "Their turn is over"; 14 full
  duels vs M1 (going first and second) answering with every available response; a best-of-3 with side decking; a
  Locals event (pair, simulate a match, simulate the rest, final results, archive); the Checkride hook; resume after
  reload; the Rules dashboard (dev and production).
- **Performance**: AI decision times measured in Node (Vitest) and in Chromium (in-page), cold (no per-state cache).

## Results by area

| Area | Tested | Result / fix |
|---|---|---|
| Routes & nav | `#/duel` (free / `mode=bo3` / `mode=checkride` / `opp=` / `seed=`), `#/locals`; Labs "Play" group; Home training modes; flight plan step 7 | **Wired** via `src/duel/routes.tsx`, `src/locals/routes.tsx`; App imports both statically (Checkride hook registered at startup). Flight plan "Duel & Locals": 3 finished duels + 1 Locals event (new progress counters). |
| Rules dashboard | `#/rules` in dev and production | **Bug fixed**: 192/217 in the browser (all M3 cards missing). `Object.keys(import.meta.glob(…, { eager: true }))` is compiled by Vite to the keys only — the M3 effect modules were never imported in the app (M3 duels ran without card effects). Now 219/219 in dev and in the production build. Guarded by `tests/hygiene.test.ts`. |
| Engine prompts | "choose 1" multi-selects; rejected answers | `Prompt.multi` + `isMultiPrompt`; `Pending.rejected` + `validAnswer` + `guardAI` (all opponent AIs, `runAI`, UI driver). Workarounds removed (`pickMany` special case, M1's title list). Checks `req-prompt-multi`, `req-rejected-answer-guard`. |
| Content unlocked | `gg-iw-05`, `gg-verdict-04`, `gg-purge-05`, `jb-resp-05`, `jb-resp-14` | All five play on the engine (Gym 38 → 40 table drills; judge 22 → 24 engine-proven drills). M8 Lite Magical Meltdown protects Fusion activations; Super Polymerization uses the `noResponses` flag; M6 Coulomb Summons the real Mech Beast Token. |
| Duel Mode | 14 UI duels vs M1 (seeds 1–20, both turn orders): the V3 deck's traps and hand traps (Ash, Impermanence, …) all used through the response dock; every game finished; review panel; rematch; concede; resume after reload | No console errors. **Fixed**: the selected opponent tile had no visible state (Tailwind class compiled as a shadow *color*) → `ArtTile selected` (ring + check, `aria-pressed`); `?opp=` could not be changed from the tiles; arriving with `?opp=` while a duel was unfinished silently resumed the other duel → "Resume / Abandon" choice; rematch ignored the chosen turn order; duplicate Undo button; phone: 8 tall tiles pushed Start off-screen → 2-column tiles + sticky start bar; Bo3 setup showed irrelevant turn order / practice settings. |
| Best-of-3 | coin flip, loser chooses, side decking editor, games 2–3, match result | Works at 390 and 1440. **Fixed**: match header took ~180 px on phone (compact now); score digits used Marcellus ("0" like "O"). |
| Locals | lobby, pairings, match view, simulate match, simulate the rest, standings, top cut, final, archive, past events | **Added** "Simulate this match" and "Simulate the rest of the event" (the flow "play a round, simulate the rest" had no path), results marked "simulated"; an all-simulated event no longer shows "0/0 games won". |
| Checkride | Bo3 hook from `#/checkride` | Opens `#/duel?mode=checkride` (coach off), reports back to the Checkride. |
| Core Lines Lab | all 3 lines at level 1 driven only by the highlights; level 4 rendered | **Fixed**: at level 1 the prompt answers were not highlighted (only described in a panel behind the dialog) — a wrong pick silently broke the line; after activating your own effect you hold priority (you could chain Ash) and the hint still pointed at the step just taken. Now: recommended answers highlighted in the prompt dialog, "pass" highlighted on your own Chain, an "Off the line" message with Undo/Restart, and Next level / Play again buttons when a line completes. |
| Matchup Lab | study pages M1–M8; practice vs M1, M2, M3 to the end at 390 | **Bug fixed**: switching decks (M1 → M2) kept the previous deck's practice state (unkeyed page) and showed M1's result. **Added** "Duel this deck" / "Best-of-3" on every deck; Lite decks' practice tab now points to Duel Mode; shorter "they resolved" list. |
| Onboarding | first run at 390: pilot, path, mat tour, first action (card sheet → trigger → the answer highlighted), quizzes | Works; the first-action widget now highlights the answers in its prompts. |
| Ground School / Academy / Hand Lab / Gym / Daily / Judge / Library / Deck / Progress / Settings / Glossary / Their Turn / Lethal / Sandbox | sweep at 390/1440 × light/dark; existing e2e flows | **Fixed**: Deck Editor overflowed at 390 px (588 px wide page); puzzle pages had no `h1`. |
| Design system | response windows, match header, chain numbers | **Fixed**: 5 arbitrary shadows ending in `var(--shadow-N)` were silently dropped by Tailwind (the carnelian/lapis bar of the response window, the phone action bar, the Checkride panel, the new selected tile) → `[box-shadow:…]`; chain link numbers and title digits now use Plex (Marcellus "1" reads "I"); unused pre-V3 color aliases removed. |
| Console | every route and flow above | No errors or warnings from the app (the dev server's HMR websocket messages excluded). |

## Performance
| Measure | Before | After |
|---|---|---|
| M2 slowest decision (Node, 40 seeds × both turn orders, cold) | ~1.9 s (9 decisions > 300 ms) | 244 ms (0 > 300 ms; p99 118 ms) |
| M2 slowest decision (Chromium, in page, 16 seeds × 2) | — | 82 ms (p99 58 ms) |
| Other AIs, slowest decision (Chromium) | — | M1 1 ms · M3 7 ms · M4–M8 ≤ 1 ms |
| AI side of a whole duel (Chromium, average) | — | M2 121 ms · M3 54 ms · M1 30 ms · Lite 11–24 ms |
| UI long tasks during full duels vs M1/M2/M3 (production build, normal animations) | — | at most one 88 ms task (M2 turn 1) |

How: `planDecision` (M2 model) — one node budget (24 000) per decision shared by all its searches, iterative deepening
(depth 1 → 6, all options compared at the same depth), a per-decision memo, interned memo keys, copy-on-write moves, and
leaves that only ask "is there a move?". Deterministic: the budget counts nodes, never time; the per-node optimizations
left every decision identical (hash of 4 184 decisions over 60 games unchanged). A full Bo3 in the Locals Simulator
is paced by the animations; the AI's computation is not noticeable.

## Gates
- `yarn typecheck` ✓ · `yarn test` 20 files / 621 tests ✓ (219 rule checks) · `yarn build` ✓ (one 2 MB chunk warning, see
  below) · `yarn test:e2e` 23 tests ✓ (14 smoke + 9 new: Labs/Home wiring, duel with a trap response +
  review, resume after reload, Bo3 with side decking, Locals simulate flow, Checkride hook, "Duel this deck", Judge,
  phone duel) · Rules dashboard 219/219 in the browser (dev and production).

## Known issues (not fixed)
- The scripted UI "player" loses every duel against the Full AIs — expected from a naive player, but worth a human
  playtest of difficulty (M1 turn 1 often ends on Black Luster Soldier + Black Chaos).
- Lite decks do not enforce their player-level Summon locks in the engine; Meltdown's "no activations when a monster is
  Fusion Summoned this way" is not simulated.
- On phone, the duel's action bar inside the orientation's first-action widget renders inside the widget (a transformed
  ancestor), not above the screen edge; usable, slightly unusual.
- The Locals match screen names the opponent's deck before game 1.
- Production bundle: one 2 MB script (552 KB gzipped); no route-level code splitting yet.
- Desktop at 1440 × 900: your hand sits below the fold under the full-size mat (scroll), as designed in Stage 3.

---

# QA log — V4 Stage 1 (engine + data, Primite Traps), 2026-09-28

- **Player guide fix** (`ygo-meta-breaker/deliverables/collection_deck/PRIMITE_TRAPS.md`, "How a turn goes", going
  second, step 4): "Primite Roar keeps your Normal Monsters from being destroyed by battle" → "keeps the Normal Monsters
  you declare (by name) from being destroyed by battle until the end of their turn". The card only protects "the
  declared Normal Monsters and 'Primite' monsters you control". Which monsters are covered (only those you control when
  it resolves, or also later ones) is a judge call (RULES_SCOPE §4); the engine takes the conservative reading.
- Every other rules statement of the guide was checked against the engine (Bagooska lock, Eldlich send vs destroy and the
  Call of the Haunted warning, Drillbeam targeting, Storming Mirror Force and the Extra Deck, Paleozoic enabling a
  reveal-free Drillbeam, Ring of Destruction's original ATK and "their turn only", Lordly Lode's restriction, the
  AA-ZEUS stack) and is consistent (`src/engine/checks/rulings.ts`, `primite.ts`).

---

# QA log — V4 Stage 2, Curriculum A (Deck Academy, Ground School, Core Lines), 2026-09-28

- **Player guide fix** (`ygo-meta-breaker/deliverables/collection_deck/PRIMITE_TRAPS.md`, "How a turn goes", going
  second, steps 3–4, and PRIMITE_PLAN §4 item 3 line (b)): "Lordly Lode brings out Arc Pendulum … Attack" is not
  possible in one turn. Lordly Lode and Primite Roar both Special Summon "in Defense Position", and a monster cannot
  change its battle position the turn it was played onto the field (Rulebook v10, "Change Your Monsters' Battle
  Positions"; engine: `changePosition` refuses it). The guide now says: Lode adds Roar; Roar (empty field) + Lode each
  Summon an Arc Pendulum; Xyz Summon Odd-Eyes Absolute Dragon in Attack Position; Normal Summon a Level 4; attack. The
  Core Lines Lab line (b) teaches exactly this and replays on the engine (`src/tutorials/coreLines.test.ts`).
- **Player guide note**, going second step 2: Dark Ruler No More's "for the rest of this turn after this card resolves,
  your opponent takes no damage" — added "it clears the way, it doesn't finish", since the next step attacks.
- `src/cards/content.ts` (Stage 1, not Curriculum A's file) — for the integration pass: Infinite Impermanence's
  "Common mistake: Setting it in the column of your own Continuous Spell (Lode)" is not a real risk (your own Lode and
  your own Impermanence can never share a column: one Spell & Trap Zone per player per column). The Library shows the
  Deck Academy entry for deck cards, so this text is only visible where `deckEntry` has no entry.

---

# QA log: V4 Stage 4 (integration & QA), 2026-09-28

Branch `primite-traps`, on top of `2291ec4`. Scope:
- The §8 acceptance grep.
- The Bagooska ruling conflict.
- The open engine requests.
- A consistency pass over the guide, Academy, Core Lines, judge bank, matchups and coach/review, with official-text spot-checks.
- An e2e rewrite, V4 docs, and the final gates.

## Acceptance grep (PRIMITE_PLAN §8)
- "Odion" (case-insensitive, excluding `node_modules`, `dist`, `.git`, `test-results`, `public`) remains only in:
  - PRIMITE_PLAN §1
  - the README's mention of the V3 git tag

  The historical docs (QA_LOG V3 section, ENGINE_REQUESTS, STAGE1_HANDOFF, SOURCES, CONTENT_NOTES,
  CARD_IMPLEMENTATION_PLAN) now say "V3" / "the previous deck". PRIMITE_PLAN §3/§5/§8 still list V3 card names: that is
  the contract's own list of what to remove.
- The V3-only card names and ids are gone from code, tests, e2e and docs. The remaining Dominus Purge/Impulse/Spark,
  Solemn Warning/Judgment, Ghost Belle, Artifact Lancea, Super Starslayer TY-PHON, Terraforming and Pot of
  Extravagance are all in an M1–M8 list or side (checked against `DECK_DATA.meta`), or they are generic staples that
  opponents use.
- Three code comments that named V3-only cards were reworded: Retaliating "C" in `engine/types.ts`, Silhouhatte Rabbit
  in `continuous.ts`, and PSY-Framegear in RULES_SCOPE.
- Deleted:
  - `docs/ODION_PLAN.md`, `docs/STAGE2_OPPONENT_TASK.md` (a V3 prompt template)
  - No `zz_*` tests were left.
  - No unused images: every file in `public/cards` and `public/art` belongs to a card in the data. The V3 puzzle art
    had already been pruned in Stage 1.
- Removed the temporary theme aliases once nothing used them:
  - `lapis` / `gold` in `tailwind.config.js`
  - `--lapis-*` / `--gold-*`, `.chip-lapis`, `.chip-gold`, `.btn-gold` in `src/ui/index.css`

  DESIGN.md §9 is updated.

## Bagooska: the Standby Phase detach (rules conflict resolved)
- **Verdict:** the detach is **not an effect**. It builds no Chain Block and cannot be negated, so Bagooska's own
  Defense lock does not stop it. In Defense Position it still detaches 1 material in each of your Standby Phases and
  is destroyed when it has none.
- **Source:** Konami's OCG card database, Number 41 (cid 13163), 補足情報 dated 2021-04-28:
  - 「効果として扱いません。このモンスターをフィールドに維持するための条件です」 (not treated as an effect; a condition
    for keeping this monster on the field)
  - 「エクシーズ素材を取り除く際やこのカードを破壊する際に、チェーンブロックは作られません」 (no Chain Block when
    detaching or destroying)

  Yugipedia classifies the clause the same way ("Maintenance cost"). The English Q&A rulings only cover the
  continuous effects.
- **Engine:** the detach used to be a mandatory Trigger Effect, which the lock negated, so Bagooska kept its materials.
  It is now a maintenance rule:
  - `registerMaintenance` (effects/registry.ts), applied in `passTurn` at the start of the turn player's Standby Phase
    to face-up monsters, before any window.
  - Checks `bagooska-upkeep` and `bagooska-upkeep-destroy` replace `mandatory-trigger`.
  - Library note added.
  - A face-down Bagooska pays no upkeep in the engine. No source was found, so it is listed as a judge call in
    RULES_SCOPE §4.
- **Content:**
  - jb-deck-20 was already right. It gained the wrong option "Forever, as long as it stays in Defense Position".
  - New jb-deck-20b: the lock does not stop the upkeep, and nobody can chain to it.
  - Shared source `BAGOOSKA_UPKEEP` in `src/content/sources.ts`.
  - The Academy, Core Line (a), Library, gotcha gg-bg-01 and the guide now say so.
  - The Duel review no longer special-cases the old effect id.
  - `src/duel/README.md` updated.
- The autopilot's win rates were re-measured after the fix (`src/locals/sim.ts`: M3 6→8%, M5 22→18%, M7 32→20%,
  M8 8→6%).

## Engine requests closed
- **`negate` event at resolution.** `resolveChain` now emits `{ t: 'negate', …, atResolution: true }` when a link is
  negated only as it resolves: Bagooska's lock, or the card's effects being negated.
  - The review reads the negator from it instead of parsing the log.
  - `negatedFieldEffects` counts it.
  - Check `req-negate-at-resolution`.
- **Mask of Restrict vs Tributes from the Deck.** They are refused too (`toGY`), check `ruling-mask-deck-tribute`.
  RULES_SCOPE §4 lists it as a judge call, with the other reading. The Library note is updated.
- **`sidePlan('odion')`.** Already `'primite'` in `src/duel/match.ts`; ENGINE_REQUESTS is updated.

## Consistency pass: fixes
- `src/cards/content.ts`, Infinite Impermanence's "common mistake" (flagged in Stage 2). Your own Lode and
  Impermanence can never share a column. The mistake now reads: expecting the column clause from the hand, or trying
  the hand activation while you control a card.
- **Ring of Destruction**:
  - Guide, Academy, Library, judge bank and gotchas: "deals its original ATK to both players" → "you take its original
    ATK, then they take the damage you took". It is 1 per turn, their turn only, and the target's ATK must be ≤ their
    LP.
  - `src/duel/answers.ts` had a **logic bug**: the coach's Ring legality used *original* ATK ≤ their LP. The card and
    the engine use *current* ATK. Fixed; the damage still uses original ATK.
- **Divine Arsenal AA-ZEUS**:
  - Guide, Academy, Library and jb-deck-37: "if one of your Xyz Monsters attacked" → "if an Xyz Monster battled this
    turn" (either player's, attacking or attacked), stacked on an Xyz Monster you control.
  - The engine was already right (`xyzBattledThisTurn`).
- **Bagooska** (guide gotcha 1, the Academy, the Library, Core Line (a) and gg-bg-01): "your Normal Monsters have no
  effects, so the lock only hurts them" / "never costs you anything" → your Normal Monsters just go to Defense and
  can't attack, and your Effect Monsters are locked too.
- **Paleozoic Olenoides** (guide): "whenever you activate a Trap" → once per Chain, when a Trap Card is activated by
  either player.
- **Going second** (guide steps 2–5, hand classifier plan):
  - The order is Lode (add Roar) → Roar on the still-empty field → Lode's Summon → Rank 7 in Attack Position + a
    Normal Summon, attack with both. The classifier had Roar after Lode's Summon, which is impossible because Roar
    needs an empty field.
  - Roar's protection wording now matches the engine's judge-call reading.
  - Dark Ruler No More negates; it does not clear the board.
- Other small fixes:
  - Guide: Eldlich's hand effect.
  - Guide: Lode's rule (+300 per *different name*, only you are restricted).
  - Guide: a Pendulum-rule gotcha.
  - jb-deck-18 wording (the opponent's Book of Moon on your Bagooska).
  - jb-deck-10 (Ring damage order).
  - The review's Pendulum note ("would be sent to the GY" from the field).

## Spot-checks against official text (`tools/card.py`), 21 claims
| # | Claim | Verdict |
|---|---|---|
| 1 | Raider's Knight: 2 Level 4 **DARK**. Gemini Elf is EARTH, so it can't be used | OK |
| 2 | Gil Garth / La Jinn / Opticlops: Lv4 DARK Fiend | OK |
| 3 | Gemini Elf: Lv4 EARTH | OK |
| 4 | Arc Pendulum: Lv7 DARK Dragon, Pendulum Normal, 2700 | OK |
| 5 | Absolute Dragon: "2 Level 7 monsters", 2800 | OK |
| 6 | Rebellion: "2 Level 7 **Dragon** monsters" | OK |
| 7 | Bagooska: the Attack Position protection and the Defense lock | OK |
| 8 | AA-ZEUS: any Xyz battled | **fixed** |
| 9 | Castel / Redoer / Emeral / Dugares: attributes, stats, effects | OK |
| 10 | Arc Rebellion: Rank 5, cannot be destroyed by card effects | OK |
| 11 | Masquerena, Little Knight and A Bao A Qu materials | OK |
| 12 | Eldlich: numbers, and once per turn per effect | OK (wording) |
| 13 | Ring | **fixed** (text and coach logic) |
| 14 | Paleozoic | **fixed** (guide) |
| 15 | Lode: the +300 text and the Defense Summon | OK |
| 16 | Roar: 2000 LP, empty field, Defense Position, GY effect | OK |
| 17 | Dark Ruler No More | OK |
| 18 | Drillbeam: no-reveal condition, GY Set needs a Primite monster | OK |
| 19 | Nibiru / Droll: stats | OK |
| 20 | Magician of Dark Chaos / Black Chaos protections | OK |
| 21 | Side-card beginner texts | OK |

## Docs
- Rewritten for V4: README, ROADMAP, PRODUCT_SPEC, CURRICULUM, CARD_IMPLEMENTATION_PLAN, and the
  `docs/content/CONTENT_NOTES.md` V4 section.
- Updated: RULES_SCOPE (maintenance conditions, Mask vs Deck, two new judge calls), DECKLIST, SOURCES (S11 Konami OCG
  database, S15 Primite list), STAGE1_HANDOFF §8 (placeholders all closed), and ENGINE_REQUESTS (statuses).
- All of them state the honest status:
  - it is a casual homebrew
  - M1–M3 are Full and M4–M8 are Lite
  - the approximations
  - the measured autopilot rates (2–8% of games vs M1–M3; about 5% of Bo3s at the simulated locals)
- `yarn lint` is declared in package.json, but ESLint is not installed or configured (no config file). Not run; noted
  in the README.

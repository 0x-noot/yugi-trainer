# Stage 2 task: FULL opponent — {DECK_ID} {DECK_NAME}

Read first: `docs/ODION_PLAN.md` (contract; §3 defines "Full"), `docs/STAGE1_HANDOFF.md` (card-effect API, registry,
tags, windows, AI interface, how to write checks), `RULES_SCOPE.md`, and the Odion cards' implementations in
`src/engine/effects/odion/` for style.

Your deck: {DECK_ID} ({DECK_NAME}). Sources:
- Verified combo map (lines, choke points, end boards, going-second plan, side deck, rules corrections — the
  "Verifier corrections" section at the end overrides earlier text): `/Users/noot/ygo-meta-breaker/work/meta/{DECK_ID}_map.md`
- Brief with the representative list and full card texts: `/Users/noot/ygo-meta-breaker/work/meta/{DECK_ID}_brief.md`
- Machine-readable line steps with interaction tags: `src/content/matchups.ts` (your deck's entry)
- The list as data: `META_DECKS` in `src/cards/decks.ts` (post-list rebuild already applied).
- Official texts are in `src/cards/cardData.ts`.

Build (you own ONLY: `src/engine/effects/opp/{deck_dir}/**`, `src/engine/checks/opp/{deck_dir}*.ts`,
`src/opponents/{deck_dir}/**`):
1. **Card effects**: implement every card in the list that the map's lines, going-second plan or common side plan use,
   as real engine code faithful to the official text (costs vs effects, OPT kinds, targeting, tags: search /
   ssFromDeck / sendDeckToGY / specialSummon / etc. must be correct because Odion's Dominus Purge/Impulse, Solemn
   Warning, Ash and Verdict interact through them). Do not re-register generic cards already implemented (see handoff
   §7). Flag anything you can only partially implement via `setSupport` with the reason.
2. **AI policy** (`src/opponents/{deck_dir}/index.ts`, export `opponent`): plays the deck like a competent human.
   - Going first: follow the map's main lines (choose the best line available from the hand), with branching when a
     step is negated or a card is missing; end on the map's end board where possible.
   - Going second: the map's board-breaking plan (use its breakers against Odion's face-up/Set cards sensibly).
   - Hand traps / interruptions: realistic heuristics (Ash on searches and deck summons, Imperm/Veiler on the most
     valuable on-field effect, Droll after the first add, etc.); don't waste them on low-value targets.
   - Off-script: greedy fallback over legal commands with a simple board-value evaluation.
   - Must be deterministic given the RNG seed and fast enough for a full duel on a phone (avoid deep search).
   - Expose a `lines` description (for the Matchup Lab) and a `sidePlan(vsDeck)` for games 2–3 (from the map's side
     behavior against stun/trap decks).
3. **Checks** (`src/engine/checks/opp/{deck_dir}*.ts`): each main line runs to its expected end board vs a passive
   opponent; and at least one check each where Odion interrupts a choke point with Dominus Purge, Dominus Impulse,
   Solemn Warning and (if the deck uses Spells) Verdict of Anubis, asserting the correct outcome by the rules.
4. If you need an engine primitive that doesn't exist, implement it inside your own folder if possible; otherwise
   append a precise request to `docs/ENGINE_REQUESTS.md` (what, why, which card) and work around it.

Quality bar: `yarn typecheck` and `yarn test` must pass with your files included. Do not edit files outside your
folders (other agents are working in parallel). Do not commit. Write `src/opponents/{deck_dir}/README.md` summarizing
implemented cards, partial ones, lines supported, AI heuristics, and known gaps. Reply with the same summary briefly.

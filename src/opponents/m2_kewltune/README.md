# M2 — Kewl Tune (Stage 2, "Full" opponent)

Sources: `work/meta/M2_map.md` (lines, choke points, going second, side deck, verifier corrections), `M2_brief.md`,
`META_DECKS` M2 (London WCQ Regional Top 8 list; Kewl Tune Rotary is Forbidden → the map's rebuild: +Pot of Prosperity,
+JJ "Kewl Tune" #2, +Over Tuning). Rules reading: the map's **permissive** reading of "1 Tuner + 1+ Synchro Monsters"
(a Synchro Tuner can fill the "Synchro Monsters" slot) — without it neither B2B nor Zalen could ever be made.

| Folder / file | What |
|---|---|
| `src/engine/effects/opp/m2_kewltune/core.ts` | hand-material clause (Synchro procedure + in-Chain Synchro), player locks, material requirements, shared-card guard |
| `…/monsters.ts` | Cue, Reco, Mix, Clip (+ their material triggers), Fydraulis Harmonia |
| `…/extra.ts` | B2B, Crackle, RS, Remix, Track Maker, Loudness War, Zalen, Visas Amritara (+ fallbacks for Pegasus/Malong/Ecclesia/Albion) |
| `…/spells.ts` | JJ "Kewl Tune" (+ its extra Tuner Normal Summon), Kewl Tune Synchro, Synchro Overtake, Duelist Genesis, Over Tuning, Mannadium Reframing (side), F&V fallback |
| `src/opponents/m2_kewltune/model.ts` | abstract model of the Synchro engine + memoized search (depth ≤ 6, a node budget per decision with iterative deepening) |
| `…/plan.ts` | scores every extender option (JJ, Over Tuning, Overtake, B2B, Remix, Clip, Kewl Tune Synchro) by the best reachable board |
| `…/ai.ts` | `kewlTuneAI.decide(state, player)`: turn plan, responses, prompts, battle, greedy fallback |
| `…/lines.ts` | `lines` (Matchup Lab), `goingSecondPlan`, `sidePlan(vsDeck, { goingFirst })` |
| `src/engine/checks/opp/m2_kewltune.ts` | 22 card-level checks (you pilot the Kewl Tune cards) |
| `src/engine/checks/opp/m2_kewltune_ai.ts` | AI checks: the lines vs a passive Primite Traps player; Ash / Ghost Belle / Torrential Tribute / Bottomless Trap Hole at choke points; its hand traps (Ash, Droll, Veiler, B2B) on your turn (Lordly Lode, Castel); going second (Harpie's); side plan; AI-vs-AI duel |
| `src/engine/checks/opp/m2_kewltune_primite.ts` | AI vs Primite Traps' threats: Impermanence switches off a Defense-Position Bagooska first; Mannadium Reframing negates Primite Drillbeam; Mask of Restrict (no Tribute); no attack into a lethal Magic Cylinder |

## Card effects

**Full** (every clause, costs vs effects, hard OPTs per effect, correct tags):
Kewl Tune Cue / Reco / Mix / Clip (material clause, Summon triggers, material triggers), Kewl Tune Crackle, Remix,
Track Maker, Loudness War, Zalen the Shackled Dragon, Visas Amritara, Fydraulis Harmonia (incl. its Extra Deck lock),
JJ "Kewl Tune", Kewl Tune Synchro (up to 2 per turn), Synchro Overtake, Duelist Genesis, Over Tuning. Generic cards are
the engine's (Ash, Veiler, Impermanence, Droll, Ghost Belle, Ghost Ogre, Prosperity, Harpie's, Lightning Storm, Called
by the Grave, Solemns, Mulcharmies, Bystials).

Tags the hand traps read: Cue's trigger `specialSummon`+`ssFromDeck`+`ssFromGY` (Ash, Belle); Reco/Mix adds
`search`+`gyToHand` (Ash, Droll, Belle); JJ's Tribute effect `search`+`ssFromDeck`+`specialSummon`; Kewl Tune Synchro
`search` (Ash stops the search AND its Synchro); Overtake all add/Summon tags; Clip, Remix, B2B, Crackle's revive
`specialSummon` (+ GY tags). Tribute costs (JJ, Remix) check Mask of Restrict in their condition.

**Partial** (Library notes via `setSupport`):
- Kewl Tune B2B, Kewl Tune RS — their "Levels of your opponent's monsters +2 / +1" are not applied (no Level modifier
  in the engine; request in `docs/ENGINE_REQUESTS.md`).
- Mannadium Reframing (side) — the GY effect (no Mannadium monster exists in any list).
- Shared-card fallbacks (only used if no other module registered them): Golden Cloud Beast - Malong (no Level change),
  Albion (no on-Fusion-Summon effect).

**Shared cards.** M2 owns Fydraulis Harmonia and Kewl Tune B2B. The Fallen & The Virtuous, Albion and Ecclesia are M1's
implementations; Wind Pegasus and Malong are M3's (M2 registers late fallbacks from `index.ts` only if nobody did).
The AI finds shared cards by card id and answers their prompts generically.

**Engine workarounds** (all inside the M2 folder):
- *Hand materials*: one procedure per M2 Synchro, `Synchro Summon with 1 Tuner from your hand ("Kewl Tune" material
  clause)` — an inherent Synchro Summon (Solemn Warning can negate it; the materials still hit the GY "as Synchro
  Material", so their triggers activate). At most 1 hand Tuner, and only while a face-up material's clause applies
  (negated by Veiler/Impermanence).
- *"Then immediately after this effect resolves, you can Synchro Summon"* (Clip, Kewl Tune Synchro, B2B, Remix):
  performed during the Chain, so no Summon-negation window (RULES_SCOPE §4 judge call, like I:P Masquerena).
- *Player locks* (Tuner-only, Extra-Deck-Synchro-only, Harmonia's lock): player flags enforced by unnegatable continuous
  effects anchored on this deck's own cards.
- Summons by M2 effects pick the first free zone (zones never matter for this deck); the controller picks the position.

## AI (`kewlTuneAI`)
Stateless and deterministic (no randomness; it never reads face-down cards or the Deck order — only the Deck list),
a few hundred ms for a whole duel on a laptop. Every decision runs under `planDecision` (model.ts): a fixed budget of
24 000 search nodes shared by all the searches of that decision, iterative deepening (depth 1 → 6; the deepest depth
that fits wins, so all options are compared at the same depth) and a per-decision memo — the answer depends on the
state alone, and the slowest decisions (turn-1 hands with JJ + Over Tuning / Overtake) take ~250 ms instead of ~2 s.
`perf.test.ts` checks the budget and determinism.

**Going first — the map's lines.** JJ first; Normal Summon Cue (JJ's extra Normal Summon first), then Mix/Reco while
their triggers are unused. Cue Special Summons Reco when a second Normal Summon or Kewl Tune Synchro is available
(Lines A/B), else Mix (Line C); Reco adds Mix (else Clip); Mix adds Cue if it can still be Normal Summoned, else Reco.
Extenders (Genesis, Over Tuning, Overtake, JJ's Tribute) are used only when the Synchro search says they improve the end
board; the Synchro search (+ Kewl Tune Synchro activations) picks the Synchros, Track Maker's search and the
in-Chain Synchros. Board values keep hand traps expensive, so the AI does not burn Ash/Imperm/Veiler as material unless
the board gain is large. Resulting end boards (checks): Line A **B2B + JJ + Set Kewl Tune Synchro**, Line B **B2B +
Crackle**, Line C **Remix + Cue** (or the map's optional Loudness War), Overtake alone **B2B**. Branching is natural:
after a negation the search simply re-plans from the real state (e.g. Impulse on Cue → at most a lone Loudness War).

**Going second.** Lightning Storm / Harpie's Feather Duster first when your Spells/Traps are worth it; Infinite
Impermanence (from the hand while it controls no cards) / F&V / RS on a Defense-Position Bagooska (the lock negates its
monsters' effects and stops its attacks) or TY-PHON; then the combo with removal bonuses in the search (Mix = a destroyable monster, Reco =
a destroyable Spell/Trap, Track Maker = any card); material triggers whose targets are all protected are declined.
Battle: best attack by damage + value destroyed (B2B's second attack is used); into your live Set cards the least
valuable monster attacks first, and never with a monster whose ATK would make Magic Cylinder lethal.

**Your turn (interaction).** Ash on searches / Deck summons / Deck-to-GY worth ≥ 40 (Lordly Lode's search and Summon,
Pot of Prosperity); Ghost Belle on GY plays; Droll right after your first add in Main Phase 1;
Veiler / Impermanence on the on-field monster whose effect is on the Chain; Ghost Ogre on an activating card that can be
destroyed; Harmonia on your on-field monster effects (reveals 5, Malong first when it can bounce); B2B, Loudness War,
Remix, Set Kewl Tune Synchro and Clip only when the search finds a real gain (removal); Zalen negates the opponent's
link in a Chain of 2; RS negates the activating face-up card. Side Counter Traps (Judgment, Accusation, Reframing) on
the Bagooska / AA-ZEUS / Arc Rebellion / Absolute Dragon Summons and on Torrential Tribute, Dark Ruler No More, Primite
Drillbeam, Book of Moon and the like (threats from `src/opponents/primite.ts`). No own monster effect is activated
into the Bagooska lock. Remix / Set Kewl Tune Synchro are otherwise
cashed in during your End Phase when they still gain value.

**Off-script.** Any remaining legal command is tried with a rollout (the AI answers its own prompts, passive opponent)
and kept if the static board value improves; otherwise Set Kewl Tune Synchro / Impermanence / F&V / Counter Traps and
move on.

**Side plan** (`sidePlan(vsDeck, { goingFirst })`, map §8; any `vsDeck` that is not a meta deck id is your Primite
Traps): going second +Harpie's Feather Duster, +2 Lightning Storm; going first +Solemn Judgment, +Solemn Accusation,
+Mannadium Reframing; out 2 Droll (one Lordly Lode search per turn) and 1 Ghost Belle (few GY effects). Against other
decks: Mulcharmies in, F&V/Prosperity out.

## Judge calls
- Permissive reading of "1 Tuner + 1+ Synchro Monsters" (B2B, Zalen), as in the map.
- Kewl Tune Synchro's "then immediately after this effect resolves, you can Synchro Summon" is not "an effect that
  Special Summons": its activation is tagged `search` only (Ash answers it; cards that answer Special Summon effects do
  not) — as in `src/content/matchups.ts`. Clip, Remix and B2B do Special Summon as part of the effect.
- Synchro Summons made "immediately after this effect resolves" open no Summon-negation window (RULES_SCOPE §4).
- A Summon-negated Synchro still sent its materials to the GY "as Synchro Material": their triggers activate.

## Known gaps
- Level modifiers (B2B/RS) — see above.
- "Missing the timing" is not modeled engine-wide; a Summon trigger of a monster that leaves the field in the same Chain
  resolution is not offered.
- The AI does not hold back its Synchros against Torrential Tribute / Bottomless Trap Hole, nor play around Nibiru
  (modest heuristics: it breaks the backrow first with Harpie's / Lightning Storm when sided).
- The abstract search models Reco/Mix adds only from the Deck.

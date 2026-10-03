# Physical Deck Trainer — product contract

Status: binding requirements for the replacement trainer.

## Assembled-deck flight school addendum (2026-10-03)

The user explicitly requested restoring the trainer and confirmed that **simulated duels are essential**. The only active player list is the assembled October 2 Primite–Apophis Control 40/15/15. Remove the Blue-Eyes companion and historical target profiles from reachable UI. Historical fixtures may remain for regression coverage.

Teach roles and short repeatable decisions through eight card lessons, three guided engine exercises, random owned-deck hands, then simulated single games and best-of-three matches. Simulation must use the same player list throughout. Keep the confirmed 11-card October 3 order incoming-only until delivery is confirmed; it does not alter practice hands or side decking.

The parity requirements below are a quality target, not a statement that the current engine has no omissions. Show practical timing and card-specific limitations in the active UI. Do not label an automated practice result as evidence of locals competitiveness. Post-game review is heuristic advice, not a judge verdict.

## Goal

Build a local-first trainer that feels as clear, trustworthy and assisted as Master Duel for the player's actual physical Primite/Apophis/Odion deck. It is not a simulator for every Yu-Gi-Oh! card. Its engine must be complete for the selected 40-card Main Deck, 15-card Extra Deck, 15-card Side Deck and every supported matchup scenario.

The trainer succeeds only if a returning player can learn the deck without reading project documentation or already knowing modern interface conventions.

## Scope of parity

Within the supported deck and scenarios, the trainer must match the practical quality bar set by Master Duel:

- show only legal actions;
- enforce phases, priority, chains, Spell Speeds, costs, targets, once-per-turn use, zones, Summon procedures, continuous effects and lingering restrictions;
- visibly distinguish activation, resolution, negated activation and negated effect;
- offer every legal response window, with an Auto / On / Off-style confirmation control;
- animate and narrate card movement so the player can follow why the state changed;
- support undo and restart in lessons, deterministic replay, and a readable action log;
- explain why an attempted action is illegal instead of silently rejecting it;
- never approximate a supported player-card effect without an explicit visible warning;
- identify unsettled rulings as judge calls instead of inventing certainty.

Full-game parity across the entire Yu-Gi-Oh! card pool is not a goal. Unsupported opponent cards or secondary clauses must be labeled as simplified and cannot be used to teach a ruling.

## Usability requirements

The old trainer's complexity and difficulty of use must not carry forward.

1. The first guided line must be completable in under three minutes without opening a help page.
2. Every screen has one obvious primary action and a plain-language objective.
3. The table highlights the relevant card, legal action and required target during guided play.
4. Card text is available on tap or click without leaving the exercise; the sentence currently being taught is highlighted.
5. Prompts use player language (for example, “Set Apophis the Serpent from your Deck”) rather than internal engine labels.
6. Routine choices may be automated only when they cannot change the lesson's outcome. Strategic decisions are never auto-played.
7. Assistance fades in explicit levels: Watch → Guided → Objectives → No hints → Interrupted line → Match.
8. A mistake produces immediate feedback containing: what happened, why it happened, the relevant rule or card sentence, and a retry action.
9. Phone and desktop are equal targets. Touch targets are at least 44 px and the response controls remain in thumb reach.
10. Progress is not grind-gated. The player may open any lesson or drill directly.

## Teaching model

The curriculum is centered on decisions the physical deck actually asks the player to make:

- establish the Primite and Temple/Apophis engines;
- decide which cards to Set, hold or discard;
- choose whether to activate now or preserve interaction;
- recognize commitment points rather than negate the first legal effect;
- sequence Inspector Boarder, Lordly Lode and trap monsters correctly;
- use Bagooska, TY-PHON, Silhouhatte Rabbit and Divine Serpent Apophis for their specific jobs;
- rebuild after removal and win a resource war;
- side for going first and going second;
- navigate Kewl Tune, Light and Darkness Ritual and Elfnote without memorizing their entire decks.

Each concept follows the same loop:

1. Demonstrate the interaction on the table.
2. Let the player repeat it with highlighted actions.
3. Ask the player to explain or choose the reason.
4. Change one condition and test transfer of learning.
5. Revisit mistakes through spaced repetition.
6. Apply the skill inside an opponent turn or complete game.

## Required modes

- **Deck School:** card roles and small rules lessons using the real table.
- **Opening Hand Lab:** seeded and random hands from the active physical list; Play / Set / Hold decisions.
- **Interruption Lab:** opponent-turn scenarios graded as Optimal / Reasonable / Premature / Illegal.
- **Engine Lines:** short core lines with fading assistance and recovery branches after interruption.
- **Matchup Lab:** Kewl Tune, LADR and Elfnote plans, choke-point drills and side-deck practice.
- **Practice Duel:** deterministic games with coach, undo and post-game review.
- **Physical Match Journal:** record result, matchup, cards that underperformed, first uncertain decision and a drill to revisit.
- **Card Library:** owned, incoming and missing counts kept distinct, plus rules status for every supported card.

## Deck profiles

The app must not pretend incoming or hoped-for pulls are owned. It supports versioned profiles:

- `owned-now` — cards physically confirmed;
- `incoming` — confirmed singles plus a clearly marked provisional box-independent list;
- `post-box` — created only after the Maze of the Master box is opened and inventoried;
- `target-upgrade` — aspirational list with every missing card identified.

Changing profiles updates hands, lessons and legal card choices from shared deck data rather than duplicated hard-coded lists.

## Engine and content verification

- The game state and command reducer are deterministic and replayable.
- Every supported player-card effect has regression tests for activation conditions, costs, targets, resolution and important negated cases.
- Every guided answer key is replayed against the engine in automated tests.
- Official card text is the source for behavior; rulings lessons cite official rules or clearly mark the absence of a definitive ruling.
- Full opponents must react correctly to the deck's major interactions. Simplified opponents are visibly labeled and excluded from engine-fidelity claims.
- Opening-hand sampling is labeled as sampling, not duel simulation or expected win rate.

## Quality gates

The trainer is not ready for daily use until:

- type checking, unit tests, production build and phone/desktop end-to-end smoke tests pass;
- a clean profile can complete onboarding, one guided engine line, one interruption drill and one practice duel without a dead end;
- every failure state has a recovery action;
- no supported exercise presents an illegal move as legal;
- the active physical deck totals and ownership status match the workspace inventory;
- the interface has been visually reviewed at phone and desktop sizes;
- the limitations screen accurately lists every known engine approximation.

## Reuse policy

Use the old `/Users/noot/yugi` repository and its `odion-v3` tag as read-only source material. Do not modify or depend on its dirty working tree. Reuse tested engine concepts and content selectively, but rebuild navigation and guidance around this contract. The new trainer lives inside the `yugi 2` workspace and is the only active version.

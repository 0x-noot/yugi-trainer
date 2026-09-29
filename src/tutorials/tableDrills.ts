/**
 * Ground School and Deck Academy table scenarios (src/content, `TableScenario`) as engine drills.
 *
 * The content keeps the words (title, task, guided steps, graded expected actions, debrief); this file adds the engine
 * side: board adjustments, the opponent's scripted action, and for each expected action the engine-state predicate
 * that recognises it. `expected[i]` ↔ `match[i]`. Expected actions graded "illegal" are never offered by the engine;
 * the tests check that too.
 */
import '../engine';
import { GROUND_SCHOOL, DECK_ACADEMY } from '../content';
import type { TableScenario } from '../content/types';
import { continuousOf } from '../engine/continuous';
import type { GameState } from '../engine/types';
import { toDeck } from '../engine/state';
import { buildBoard, cardIdOf, boardMissingCards, missingCards, type BuildOptions } from '../puzzles/board';
import {
  declared, has, lp, setCards, used, usedNothing, won, namesIn,
  type EngineDrill, type History, type Outcome, type ScriptStep, type SolutionStep,
} from '../puzzles/drill';
import { A, inherentSummon, moveStep, oppUid, step } from '../puzzles/oppActions';
import type { Grade } from '../puzzles/types';

interface TableEng {
  opts?: BuildOptions;
  setup?: (s: GameState) => void;
  script?: ScriptStep[];
  /** What the scripted opponent does when its script is over (default: halt there). */
  afterScript?: EngineDrill['afterScript'];
  complete?: EngineDrill['complete'];
  /** Predicates for content `expected[i]` (undefined = never happens on the engine, e.g. illegal). */
  match: ((h: History) => boolean)[];
  extra?: Outcome[];
  fallback?: EngineDrill['fallback'];
  solution: SolutionStep[];
  alts?: { steps: SolutionStep[]; grade: Grade }[];
  /** Expected-action indexes graded "illegal" whose card the engine must not offer at the first decision (tests). */
  illegal?: number[];
  unsupported?: () => string | null;
}

const neg = (n = 0) => (h: History) => declared(h, n) === 'negated';
const res = (n = 0) => (h: History) => declared(h, n) === 'resolved';
const BLS = 'Black Luster Soldier - Soldier of Light and Darkness';
const ARC = 'Odd-Eyes Arc Pendulum Dragon';
const BAGOOSKA = 'Number 41: Bagooska the Terribly Tired Tapir';
const MODC = 'Magician of Dark Chaos - Black Chaos';
/** The first card with this name on a player's field (monster zones), or null. */
function fieldMonster(s: GameState, p: 0 | 1, name: string) {
  const id = cardIdOf(name);
  return [...s.players[p].mmz, ...s.emz].map((u) => (u ? s.cards[u] : null)).find((c) => !!c && c.controller === p && c.cardId === id) ?? null;
}
const bagooskaIn = (s: GameState, position: 'attack' | 'defense') => { const c = fieldMonster(s, 0, BAGOOSKA); return !!c && c.faceUp && c.position === position; };
const PASS: SolutionStep = { pass: true };

export const TABLE_ENGINE: Record<string, TableEng> = {
  // ----------------------------------------------------------------------------------------- Ground School
  'gs-extra-table': {
    complete: 'turnEnd',
    match: [
      (h) => bagooskaIn(h.s, 'defense'),
      (h) => bagooskaIn(h.s, 'attack'),
      () => false,
    ],
    solution: [{ move: /Xyz Summon Number 41.*Defense/, picks: ['Main Monster Zone 1'] }, { finish: true }],
    alts: [{ steps: [{ move: /Xyz Summon Number 41(?!.*Defense)/, picks: ['Main Monster Zone 1'] }, { finish: true }], grade: 'reasonable' }],
    illegal: [2],
  },
  'gs-ht-table': {
    script: [step('regina', A.reginaSummon)],
    match: [
      (h) => used(h, 'Ash Blossom & Joyous Spring') && neg(0)(h),
      (h) => used(h, 'Infinite Impermanence', { fromHand: true }) && neg(0)(h),
      () => false,
      (h) => res(0)(h),
    ],
    solution: [{ move: 'Ash Blossom & Joyous Spring:' }],
    alts: [{ steps: [{ move: 'Infinite Impermanence (from hand)', picks: ['Elfnote Regina'] }], grade: 'optimal' }, { steps: [PASS], grade: 'wrong' }],
    illegal: [2],
  },
  'gs-chains-table': {
    script: [step('ladr', A.ladr), step('bls', A.blsBanish, (s) => !!fieldMonster(s, 1, BLS))],
    match: [
      (h) => used(h, 'Infinite Impermanence') && neg(1)(h) && setCards(h.s, 0).includes('Torrential Tribute'),
      (h) => used(h, 'Bottomless Trap Hole'),
      (h) => has(h.s, 0, 'banished', 'Torrential Tribute'),
    ],
    // PASS answers the Ritual Spell's Chain; the open moment after its Summon is passed automatically by the replay.
    solution: [PASS, { move: 'Infinite Impermanence (Set)', picks: [BLS] }],
    alts: [{ steps: [PASS, PASS], grade: 'wrong' }],
  },
  'gs-tgt-table': {
    complete: 'turnEnd',
    // The wrong answers depend on Black Chaos's and Magician of Dark Chaos's protections (M1 opponent module).
    unsupported: () => {
      const bc = continuousOf(cardIdOf('Black Chaos')).some((c) => !!c.unaffected);
      const modc = continuousOf(cardIdOf(MODC)).some((c) => !!c.cannotBeDestroyed || !!c.unaffected);
      return bc && modc ? null : 'Black Chaos\'s immunity and Magician of Dark Chaos\'s protection arrive with the M1 opponent module: until then this table is answered as a decision.';
    },
    match: [
      (h) => has(h.s, 1, 'banished', MODC),
      (h) => used(h, 'Primite Drillbeam') && has(h.s, 1, 'monsters', 'Black Chaos') && has(h.s, 1, 'monsters', MODC) && has(h.s, 1, 'st', 'Mind Shuffle') && !negatedCard(h.s, 'Mind Shuffle'),
      (h) => negatedCard(h.s, 'Mind Shuffle'),
    ],
    solution: [{ move: 'Primite Drillbeam: Reveal', picks: ['La Jinn the Mystical Genie of the Lamp', MODC] }, { finish: true }],
    alts: [
      { steps: [{ move: 'Primite Drillbeam: Reveal', picks: ['La Jinn the Mystical Genie of the Lamp', 'Black Chaos'] }, { finish: true }], grade: 'wrong' },
      { steps: [{ move: 'Primite Drillbeam: Reveal', picks: ['La Jinn the Mystical Genie of the Lamp', 'Mind Shuffle'] }, { finish: true }], grade: 'suboptimal' },
    ],
  },
  'gs-battle-table': {
    script: [moveStep('bp', 'Go to Battle Phase'), moveStep('attack', /Diabellstar the Black Witch attacks directly/)],
    match: [
      (h) => used(h, 'Call of the Haunted') && lp(h.s, 0) === 8000,
      (h) => used(h, 'Infinite Impermanence') && lp(h.s, 0) < 8000,
      (h) => lp(h.s, 0) < 8000,
    ],
    solution: [PASS, { move: 'Call of the Haunted (Set)', picks: ['Dark Magician', /Main Monster Zone/] }],
    alts: [{ steps: [PASS, PASS], grade: 'wrong' }],
  },
  // ----------------------------------------------------------------------------------------- Deck Academy
  'da-engine-table': {
    complete: 'turnEnd',
    match: [
      (h) => has(h.s, 1, 'banished', BLS) && has(h.s, 0, 'monsters', ARC),
      (h) => has(h.s, 1, 'banished', BLS),
      (h) => { const c = fieldMonster(h.s, 1, BLS); return !!c && !c.faceUp; },
    ],
    fallback: { grade: 'wrong', why: 'Black Luster Soldier is still on the field. Drillbeam targets: it can banish BLS.' },
    solution: [
      { move: 'Primite Lordly Lode: Activate', picks: ['Primite Roar'] },
      { move: 'Primite Lordly Lode: Declare', picks: [ARC, 'Main Monster Zone 3'] },
      { move: 'Primite Drillbeam', picks: [BLS] },
      { finish: true },
    ],
    alts: [
      { steps: [{ move: 'Primite Drillbeam: Reveal', picks: ['Primite Lordly Lode', BLS] }, { finish: true }], grade: 'reasonable' },
      { steps: [{ move: 'Book of Moon', picks: [BLS] }, { finish: true }], grade: 'suboptimal' },
    ],
  },
  'da-summon-table': {
    setup: (s) => inherentSummon(s, 'Black Chaos', (st) => { const u = oppUid(st, BLS, 'hand'); if (u) toDeck(st, u); }, 'black-chaos-procedure', 'Opponent: Special Summon Black Chaos by its own procedure (shuffling Black Luster Soldier from the hand into the Deck). No Chain is started.'),
    afterScript: 'endTurn',
    complete: 'turnEnd',
    match: [
      (h) => used(h, 'Bottomless Trap Hole') && has(h.s, 1, 'banished', 'Black Chaos') && has(h.s, 0, 'monsters', BAGOOSKA),
      (h) => used(h, 'Torrential Tribute') && !has(h.s, 1, 'monsters', 'Black Chaos'),
      (h) => usedNothing(h),
    ],
    solution: [{ move: 'Bottomless Trap Hole (Set)' }],
    alts: [{ steps: [{ move: 'Torrential Tribute (Set)' }], grade: 'reasonable' }, { steps: [PASS], grade: 'wrong' }],
  },
  'da-attack-table': {
    script: [moveStep('bp', 'Go to Battle Phase'), moveStep('attack', /Black Luster Soldier - Soldier of Light and Darkness attacks directly/)],
    match: [
      (h) => used(h, 'Magic Cylinder') && lp(h.s, 1) === 8000 - 3000 && lp(h.s, 0) === 8000,
      (h) => used(h, 'Storming Mirror Force'),
      (h) => usedNothing(h) && lp(h.s, 0) < 8000,
    ],
    solution: [{ move: 'Magic Cylinder (Set)', picks: [BLS] }],
    alts: [{ steps: [{ move: 'Storming Mirror Force (Set)' }], grade: 'suboptimal' }, { steps: [PASS], grade: 'wrong' }],
  },
  'da-bagooska-table': {
    opts: { opp: { deck: ['kewl-tune-reco'] } },
    script: [moveStep('ns', 'Normal Summon Kewl Tune Cue'), step('cue', A.cueSummon, (s) => !!fieldMonster(s, 1, 'Kewl Tune Cue'))],
    match: [
      (h) => usedNothing(h) && neg(0)(h),
      (h) => used(h, 'Ash Blossom & Joyous Spring'),
      (h) => used(h, 'Infinite Impermanence'),
    ],
    extra: [{ id: 'resolved', grade: 'wrong', text: 'Cue\'s effect resolved.', why: 'Kewl Tune Reco arrived from the Deck. Bagooska must be in face-up Defense Position to negate it.', match: res(0) }],
    solution: [PASS, PASS],
    alts: [{ steps: [PASS, { move: 'Ash Blossom & Joyous Spring:' }], grade: 'suboptimal' }],
  },
  'da-handtrap-table': {
    // Skull's GY effect is a trigger that starts its own Chain after Mind Shuffle resolves (Droll can be chained to it):
    // the scripted version waits for an empty Chain so it never jumps in front of Droll.
    script: [step('ms', A.mindShuffleSearch), step('skull', A.skullGY, (s) => s.chain.length === 0 && !!oppUid(s, 'Skull Archfiend of Chaos', 'gy'))],
    match: [
      (h) => used(h, 'Ash Blossom & Joyous Spring') && neg(0)(h),
      (h) => used(h, 'Droll & Lock Bird') && !has(h.s, 1, 'hand', MODC),
      (h) => res(0)(h) && res(1)(h) && has(h.s, 1, 'hand', MODC),
    ],
    solution: [{ move: 'Ash Blossom & Joyous Spring:' }],
    // The Droll line (pass, then Droll after the first add) is graded by match[1]; the replay auto-passes that open window.
    alts: [{ steps: [PASS, PASS], grade: 'wrong' }],
  },
  'da-closing-table': {
    script: [moveStep('bp', 'Go to Battle Phase'), moveStep('attack', /Diabellstar the Black Witch attacks directly/)],
    match: [
      (h) => used(h, 'Magic Cylinder') && won(h.s),
      () => false,
      (h) => usedNothing(h) && lp(h.s, 0) < 3000,
    ],
    solution: [{ move: 'Magic Cylinder (Set)', picks: ['Diabellstar the Black Witch'] }],
    alts: [{ steps: [PASS], grade: 'wrong' }],
    illegal: [1],
  },
};

function negatedCard(s: GameState, name: string): boolean {
  const id = cardIdOf(name);
  return s.events.some((e) => e.t === 'negateCard' && s.cards[e.uid]?.cardId === id);
}

// ----------------------------------------------------------------------------------------- scenario → drill
export const ALL_TABLES: { owner: string; scenario: TableScenario }[] = [
  ...GROUND_SCHOOL.filter((m) => m.tableScenario).map((m) => ({ owner: m.id, scenario: m.tableScenario! })),
  ...DECK_ACADEMY.flatMap((st) => st.scenarios.map((sc) => ({ owner: st.id, scenario: sc }))),
];

/** Table scenarios whose cards are not in the engine card data: no drill (reported by the tests). */
export const TABLE_PENDING: Record<string, string> = {};
function pendingReason(sc: TableScenario): string | null {
  const missing = [...boardMissingCards(sc.board), ...missingCards([sc.trigger?.card, ...sc.expected.map((x) => x.card)])];
  return missing.length ? `Uses cards not in the card pool (${[...new Set(missing)].join(', ')})` : null;
}
export function tableDrill(sc: TableScenario, ignoreSupport = false): EngineDrill | null {
  const e = TABLE_ENGINE[sc.id];
  if (!e) return null;
  const pending = pendingReason(sc);
  if (pending) { TABLE_PENDING[sc.id] = pending; return null; }
  const turnPlayer = sc.board.turnPlayer;
  return {
    id: sc.id, title: sc.title,
    prompt: sc.trigger ? `Opponent: ${sc.trigger.action}` : sc.title,
    task: sc.learnerTask + (turnPlayer === 'you' ? ' Press Finish (or end your turn) when you are done.' : ''),
    build: () => { const s = buildBoard(sc.board, e.opts); e.setup?.(s); return s; },
    script: e.script,
    afterScript: e.afterScript,
    complete: e.complete ?? (turnPlayer === 'you' ? 'turnEnd' : 'halt'),
    outcomes: [
      ...sc.expected.flatMap((x, i): Outcome[] => (e.match[i] ? [{ id: String(i), grade: x.grade, text: x.card ? `${x.card}: ${x.action}` : x.action, why: x.why, match: e.match[i] }] : [])),
      ...(e.extra ?? []),
    ],
    fallback: e.fallback, solution: e.solution, guided: sc.guidedSteps,
    hint: sc.expected.find((x) => x.grade === 'optimal')?.action,
    unsupported: ignoreSupport ? undefined : e.unsupported,
  };
}
export const tableEngine = (id: string) => TABLE_ENGINE[id];
export const TABLE_DRILLS: Record<string, EngineDrill> = Object.fromEntries(ALL_TABLES.map(({ scenario }) => [scenario.id, tableDrill(scenario)]).filter(([, d]) => !!d)) as Record<string, EngineDrill>;
export { namesIn, won };

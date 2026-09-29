/**
 * Ground School and Odion Academy table scenarios (src/content, `TableScenario`) as engine drills.
 *
 * The content keeps the words (title, task, guided steps, graded expected actions, debrief); this file adds the engine
 * side: board adjustments, the opponent's scripted action, and for each expected action the engine-state predicate
 * that recognises it. `expected[i]` ↔ `match[i]`. Expected actions graded "illegal" are never offered by the engine;
 * the tests check that too.
 */
import '../engine';
import { GROUND_SCHOOL, ODION_ACADEMY } from '../content';
import type { TableScenario } from '../content/types';
import { continuousOf } from '../engine/continuous';
import type { GameState } from '../engine/types';
import { toDeck } from '../engine/state';
import { buildBoard, cardIdOf, boardMissingCards, missingCards, type BuildOptions } from '../puzzles/board';
import {
  declared, has, lp, setCards, used, usedNothing, won, namesIn, replay,
  type EngineDrill, type History, type Outcome, type ScriptStep, type SolutionStep,
} from '../puzzles/drill';
import { A, inherentSummon, moveStep, oppUid, step } from '../puzzles/oppActions';
import type { Grade } from '../puzzles/types';

interface TableEng {
  opts?: BuildOptions;
  setup?: (s: GameState) => void;
  script?: ScriptStep[];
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
function summonIndex(s: GameState, name: string): number {
  const id = cardIdOf(name);
  return s.events.findIndex((e) => e.t === 'summon' && e.player === 0 && s.cards[e.uid]?.cardId === id);
}
function activationEventIndex(s: GameState, name: string): number {
  const id = cardIdOf(name);
  return s.events.findIndex((e) => e.t === 'activate' && e.player === 0 && s.cards[e.uid]?.cardId === id);
}
const setOrHand = (s: GameState, name: string) => setCards(s, 0).includes(name) || has(s, 0, 'hand', name);
const TREASURES = (serpent = 'Apophis the Serpent'): SolutionStep => ({ move: 'Treasures of the Kings: Activate', picks: [serpent] });
const MAN_LINE = (setCard: string): SolutionStep[] => [
  TREASURES(),
  { move: `Set ${setCard}` },
  { move: 'Temple of the Kings: You have 2+', picks: ['The Man with the Mark'] },
  { move: 'Normal Summon The Man with the Mark' },
  { move: 'The Man with the Mark: Normal/Special Summoned', picks: ['Verdict of Anubis', 'Add it to your hand'] },
];

export const TABLE_ENGINE: Record<string, TableEng> = {
  // ----------------------------------------------------------------------------------------- Ground School
  'gs-extra-table': {
    complete: 'turnEnd',
    match: [
      (h) => has(h.s, 0, 'monsters', 'Ancient Fairy Life Dragon') && h.s.players[0].hand.length > 0,
      (h) => has(h.s, 0, 'monsters', 'Number 41: Bagooska the Terribly Tired Tapir'),
    ],
    solution: [
      { move: /Synchro Summon Ancient Fairy Life Dragon \(Angel Trumpeter \+ Apophis the Serpent\)/, picks: ['Main Monster Zone 1'] },
      { move: 'Ancient Fairy Life Dragon: Synchro Summoned' },
      { finish: true },
    ],
    alts: [{ steps: [{ move: /Xyz Summon Number 41/, picks: ['Main Monster Zone 1'] }, { finish: true }], grade: 'reasonable' }],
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
    alts: [{ steps: [{ move: 'Infinite Impermanence (from hand)', picks: ['Elfnote Regina'] }], grade: 'optimal' }, { steps: [{ pass: true }], grade: 'wrong' }],
    illegal: [2],
  },
  'gs-chains-table': {
    script: [step('ladr', A.ladr)],
    match: [
      (h) => used(h, 'Verdict of Anubis') && neg(0)(h) && lp(h.s, 1) === 8000 - 2200,
      (h) => used(h, 'Solemn Warning') && neg(0)(h),
      (h) => used(h, 'Dominus Impulse') && neg(0)(h),
      (h) => res(0)(h),
    ],
    solution: [{ move: 'Verdict of Anubis (Set)', picks: [/^Yes/] }],
    alts: [{ steps: [{ move: 'Solemn Warning (Set)' }], grade: 'reasonable' }, { steps: [{ pass: true }], grade: 'wrong' }],
  },
  'gs-summons-table': {
    setup: (s) => inherentSummon(s, 'Black Chaos', (st) => { const u = oppUid(st, BLS, 'hand'); if (u) toDeck(st, u); }, 'black-chaos-procedure', 'Opponent: Special Summon Black Chaos by its own procedure (shuffling Black Luster Soldier from the hand into the Deck). No Chain is started.'),
    match: [
      (h) => used(h, 'Solemn Warning') && h.summonNegated.includes('Black Chaos'),
      () => false,
      (h) => has(h.s, 1, 'monsters', 'Black Chaos'),
    ],
    solution: [{ move: 'Solemn Warning (Set)' }],
    alts: [{ steps: [{ pass: true }], grade: 'wrong' }],
    illegal: [1],
  },
  'gs-tgt-table': {
    complete: 'turnEnd',
    // The wrong answers depend on Black Chaos's and Magician of Dark Chaos's protections (M1 opponent module).
    unsupported: () => {
      const bc = continuousOf(cardIdOf('Black Chaos')).some((c) => !!c.unaffected);
      const modc = continuousOf(cardIdOf('Magician of Dark Chaos - Black Chaos')).some((c) => !!c.cannotBeDestroyed || !!c.unaffected);
      return bc && modc ? null : 'Black Chaos\'s immunity and Magician of Dark Chaos\'s protection arrive with the M1 opponent module: until then this table is answered as a decision.';
    },
    match: [
      (h) => has(h.s, 1, 'banished', 'Magician of Dark Chaos - Black Chaos'),
      (h) => used(h, 'Primite Drillbeam') && has(h.s, 1, 'monsters', 'Black Chaos') && has(h.s, 1, 'monsters', 'Magician of Dark Chaos - Black Chaos') && has(h.s, 1, 'st', 'Mind Shuffle') && !negatedCard(h.s, 'Mind Shuffle'),
      (h) => negatedCard(h.s, 'Mind Shuffle'),
    ],
    solution: [{ move: 'Primite Drillbeam: Reveal', picks: ['Primite Dragon Ether Beryl', 'Magician of Dark Chaos - Black Chaos'] }, { finish: true }],
    alts: [
      { steps: [{ move: 'Primite Drillbeam: Reveal', picks: ['Primite Dragon Ether Beryl', 'Black Chaos'] }, { finish: true }], grade: 'wrong' },
      { steps: [{ move: 'Primite Drillbeam: Reveal', picks: ['Primite Dragon Ether Beryl', 'Mind Shuffle'] }, { finish: true }], grade: 'suboptimal' },
    ],
  },
  'gs-battle-table': {
    // The replay rule for a direct attack when a new monster appears on the defender's side is an engine gap
    // (docs/ENGINE_REQUESTS.md): the drill turns interactive by itself once the engine replays the attack.
    unsupported: () => (replaySupported() ? null : 'The engine does not replay a direct attack when a new monster appears yet (requested in docs/ENGINE_REQUESTS.md): until then this table is answered as a decision.'),
    script: [moveStep('attack', /Diabellstar the Black Witch attacks directly/)],
    match: [
      (h) => used(h, 'Apophis the Serpent') && lp(h.s, 0) === 8000,
      () => false,
      (h) => lp(h.s, 0) < 8000,
    ],
    solution: [{ move: 'Apophis the Serpent (Set)', picks: ['Main Monster Zone 1', /Defense/, 'Apophis the Swamp Deity'] }],
    alts: [{ steps: [{ pass: true }], grade: 'wrong' }],
    illegal: [1],
  },
  // ----------------------------------------------------------------------------------------- Odion Academy
  'oa-temple-table': {
    complete: 'turnEnd',
    match: [
      (h) => has(h.s, 0, 'monsters', 'The Man with the Mark') && ['Verdict of Anubis', 'Dominus Purge', 'Infinite Impermanence', 'Solemn Warning'].every((n) => setCards(h.s, 0).includes(n)) && has(h.s, 0, 'hand', 'Ash Blossom & Joyous Spring'),
      (h) => has(h.s, 0, 'hand', 'Dominus Purge'),
      (h) => has(h.s, 0, 'hand', 'Infinite Impermanence'),
    ],
    fallback: { grade: 'suboptimal', why: 'Aim for: Temple of the Kings, The Man with the Mark, Verdict of Anubis Set, every Trap Set, and Ash Blossom kept in hand.' },
    solution: [...MAN_LINE('Solemn Warning'), { move: 'Set Verdict of Anubis' }, { move: 'Set Dominus Purge' }, { move: 'Set Infinite Impermanence' }, { finish: true }],
    alts: [{ steps: [...MAN_LINE('Solemn Warning'), { move: 'Set Verdict of Anubis' }, { move: 'Set Infinite Impermanence' }, { finish: true }], grade: 'suboptimal' }],
  },
  'oa-apo-table': {
    setup: (s) => { const u = s.players[0].stz.find((x) => x && s.cards[x].cardId === 'apophis-the-swamp-deity'); if (u) s.cards[u].canActivateSetTurn = s.turn; },
    script: [step('june', A.junePride)],
    match: [
      (h) => used(h, 'Apophis the Swamp Deity') && neg(0)(h),
      () => false,
      (h) => res(0)(h),
    ],
    solution: [{ move: 'Apophis the Swamp Deity (Set)', picks: ['Main Monster Zone 1', /Defense/, ['Elfnote June Pride']] }],
    alts: [{ steps: [{ pass: true }], grade: 'wrong' }],
    illegal: [1],
  },
  'oa-prim-table': {
    complete: 'turnEnd',
    match: [
      (h) => has(h.s, 1, 'banished', BLS) && has(h.s, 0, 'monsters', 'The Man with the Mark') && !usedEffect(h, 'lode-summon'),
      (h) => has(h.s, 1, 'banished', BLS) && usedEffect(h, 'lode-summon'),
      (h) => has(h.s, 1, 'banished', 'Mind Shuffle'),
    ],
    fallback: { grade: 'suboptimal', why: 'Remove Black Luster Soldier with Drillbeam (reveal the Ether Beryl Lode added), then build the Temple board: Treasures, The Man with the Mark, Verdict.' },
    solution: [
      { move: 'Primite Lordly Lode: Activate', picks: ['Primite Dragon Ether Beryl'] },
      { move: 'Primite Drillbeam: Reveal', picks: ['Primite Dragon Ether Beryl', BLS] },
      ...MAN_LINE('Solemn Warning'),
      { move: 'Set Verdict of Anubis' },
      { finish: true },
    ],
    alts: [{ steps: [{ move: 'Primite Lordly Lode: Activate', picks: ['Primite Dragon Ether Beryl'] }, { move: 'Primite Drillbeam: Reveal', picks: ['Primite Dragon Ether Beryl', 'Mind Shuffle'] }, { finish: true }], grade: 'suboptimal' }],
  },
  'oa-first-table': {
    complete: 'turnEnd',
    match: [
      (h) => has(h.s, 0, 'monsters', 'The Man with the Mark') && setOrHand(h.s, 'Verdict of Anubis'),
      (h) => has(h.s, 0, 'monsters', 'Primite Dragon Ether Beryl'),
    ],
    solution: [...MAN_LINE('Dominus Impulse'), { move: 'Set Verdict of Anubis' }, { move: 'Set Songs of the Dominators' }, { finish: true }],
    alts: [{ steps: [TREASURES(), { move: 'Set Dominus Impulse' }, { move: 'Temple of the Kings: You have 2+', picks: ['The Man with the Mark'] }, { move: 'Normal Summon Primite Dragon Ether Beryl' }, { move: 'Primite Dragon Ether Beryl: Normal Summoned', picks: ['Primite Drillbeam'] }, { finish: true }], grade: 'reasonable' }],
  },
  'oa-second-table': {
    opts: { opp: { deck: ['skull-archfiend-of-chaos', 'magician-of-dark-chaos-black-chaos', 'light-and-darkness-ritual'] } },
    script: [step('ms', A.mindShuffleSearch), step('skull', A.skullGY, (s) => !!oppUid(s, 'Skull Archfiend of Chaos', 'gy'))],
    match: [
      (h) => used(h, 'Dominus Purge', { fromHand: true }) && neg(0)(h),
      (h) => res(0)(h) && neg(1)(h),
    ],
    extra: [{ id: 'pass', grade: 'wrong', text: 'Let both searches resolve.', why: 'They reach Magician of Dark Chaos and the Ritual Spell: a boss this turn.', match: (h) => res(0)(h) && res(1)(h) }],
    solution: [{ move: 'Dominus Purge (from hand)' }],
    alts: [{ steps: [{ pass: true }, { move: 'Dominus Purge (from hand)' }], grade: 'reasonable' }, { steps: [{ pass: true }, { pass: true }], grade: 'wrong' }],
  },
  'oa-dom-table': {
    opts: { opp: { deck: ['kewl-tune-reco'] } },
    script: [step('cue', A.cueSummon)],
    match: [
      (h) => used(h, 'Dominus Impulse') && neg(0)(h) && has(h.s, 1, 'gy', 'Kewl Tune Cue'),
      (h) => used(h, 'Songs of the Dominators') && neg(0)(h),
      () => false,
    ],
    extra: [{ id: 'pass', grade: 'wrong', text: 'Let it resolve.', why: 'Kewl Tune Reco arrives from the Deck and searches.', match: res(0) }],
    solution: [{ move: 'Dominus Impulse (Set)' }],
    alts: [{ steps: [{ move: 'Songs of the Dominators (Set)', picks: [/Dominus/] }], grade: 'optimal' }, { steps: [{ pass: true }], grade: 'wrong' }],
    illegal: [2],
  },
  'oa-verdict-table': {
    opts: { opp: { hand: ['harpies-feather-duster'] } },
    script: [moveStep('harpies', "Harpie's Feather Duster:")],
    match: [(h) => used(h, 'Verdict of Anubis') && lp(h.s, 1) === 1000, () => false],
    extra: [{ id: 'pass', grade: 'wrong', text: 'Let Harpie\'s Feather Duster resolve.', why: 'Your whole backrow is destroyed (Temple itself is protected by The Man with the Mark).', match: (h) => usedNothing(h) }],
    solution: [{ move: 'Verdict of Anubis (Set)', picks: [/^Yes/] }],
    alts: [{ steps: [{ pass: true }], grade: 'wrong' }],
    illegal: [1],
  },
  'oa-div-table': {
    complete: 'turnEnd',
    match: [
      (h) => has(h.s, 0, 'monsters', 'Divine Serpent Apophis') && ['Apophis the Serpent', 'Apophis the Swamp Deity', 'Dominus Impulse'].every((n) => setCards(h.s, 0).includes(n)) && lp(h.s, 1) === 7000 - 300,
      (h) => !has(h.s, 0, 'monsters', 'Divine Serpent Apophis'),
    ],
    extra: [{ id: 'no-attack', grade: 'reasonable', text: 'Divine Serpent + both Apophis Set, but no attack.', why: 'Divine Serpent (2800) beats Lucina (2500) and cannot be destroyed while The Man with the Mark and Temple are up: take the 300.', match: (h) => has(h.s, 0, 'monsters', 'Divine Serpent Apophis') && ['Apophis the Serpent', 'Apophis the Swamp Deity'].every((n) => setCards(h.s, 0).includes(n)) }],
    solution: [
      { move: /Tributing 2 "Apophis" monsters: Divine Serpent Apophis/, picks: ['Main Monster Zone 2'] },
      { move: 'Divine Serpent Apophis: Target up to 3', picks: [['Apophis the Serpent', 'Apophis the Swamp Deity']] },
      { move: 'Go to Battle Phase' },
      { move: /Divine Serpent Apophis attacks Elfnote Lucina/ },
      { move: 'Go to Main Phase 2' },
      { move: 'Set Dominus Impulse' },
      { finish: true },
    ],
    alts: [{ steps: [{ finish: true }], grade: 'suboptimal' }],
  },
  'oa-board-table': {
    complete: 'turnEnd',
    match: [
      (h) => has(h.s, 0, 'monsters', 'Inspector Boarder') && summonIndex(h.s, 'Inspector Boarder') >= 0 && (activationEventIndex(h.s, 'Treasures of the Kings') < 0 || summonIndex(h.s, 'Inspector Boarder') < activationEventIndex(h.s, 'Treasures of the Kings')),
      (h) => has(h.s, 0, 'monsters', 'The Man with the Mark'),
      (h) => has(h.s, 0, 'monsters', 'Inspector Boarder'),
    ],
    solution: [
      { move: 'Normal Summon Inspector Boarder' },
      TREASURES(),
      { move: 'Set Solemn Warning' },
      { move: 'Temple of the Kings: You have 2+', picks: ['The Man with the Mark'] },
      { move: 'Set Dominus Impulse' },
      { finish: true },
    ],
    alts: [{ steps: [TREASURES(), { move: 'Normal Summon Inspector Boarder' }, { finish: true }], grade: 'reasonable' }],
  },
};

let replayProbe: boolean | null = null;
/** Does the engine replay a direct attack when the defender gains a monster in the Battle Step? (probe, cached) */
function replaySupported(): boolean {
  if (replayProbe === null) {
    const sc = ALL_TABLES.find((x) => x.scenario.id === 'gs-battle-table')!.scenario;
    const d = tableDrill({ ...sc, id: 'gs-battle-table' }, true);
    try { replayProbe = !!d && lp(replay(d).s, 0) === 8000; } catch { replayProbe = false; }
  }
  return replayProbe;
}
function usedEffect(h: History, effectId: string): boolean { return h.mine.some((x) => x.effectId === effectId); }
function negatedCard(s: GameState, name: string): boolean {
  const id = cardIdOf(name);
  return s.events.some((e) => e.t === 'negateCard' && s.cards[e.uid]?.cardId === id);
}

// ----------------------------------------------------------------------------------------- scenario → drill
export const ALL_TABLES: { owner: string; scenario: TableScenario }[] = [
  ...GROUND_SCHOOL.filter((m) => m.tableScenario).map((m) => ({ owner: m.id, scenario: m.tableScenario! })),
  ...ODION_ACADEMY.flatMap((st) => st.scenarios.map((sc) => ({ owner: st.id, scenario: sc }))),
];

/** Table scenarios written for the removed Odion deck (cards no longer in the pool): no drill until the Stage 2 rewrite. */
export const TABLE_PENDING: Record<string, string> = {};
function pendingReason(sc: TableScenario): string | null {
  const missing = [...boardMissingCards(sc.board), ...missingCards([sc.trigger?.card, ...sc.expected.map((x) => x.card)])];
  return missing.length ? `Pending rewrite: uses cards no longer in the card pool (${[...new Set(missing)].join(', ')})` : null;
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

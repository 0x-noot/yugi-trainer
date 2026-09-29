/**
 * Gotcha Gym: the content's GOTCHA_SPECS (src/content/gotchaSpecs.ts) turned into engine drills.
 *
 * Each spec keeps its text (title, prompt, graded options, explanation, sources); this file adds the engine side:
 * the board adjustments, the opponent's action(s) (a real legal move of the M1–M8 card, or a scripted action from
 * oppActions.ts), and for every option that can happen on the table, the engine-state predicate that recognises it.
 * Options the engine forbids (graded "illegal" in the spec) are never offered on the table; they appear in the debrief.
 * The tests replay every solution and every alternative line and check every "illegal" claim against the engine's
 * legal moves (src/puzzles/gotcha.test.ts).
 */
import '../engine';
import { GOTCHA_SPECS } from '../content';
import type { BoardSpec, GotchaSkill, GotchaSpec } from '../content/types';
import { PRIMITE_TRAPS_DECK } from '../cards/decks';
import { cardSupport } from '../engine/effects/registry';
import type { GameState } from '../engine/types';
import { buildBoard, cardIdOf, boardMissingCards, missingCards, type BuildOptions } from './board';
import { A, moveStep, oppUid, step } from './oppActions';
import { action, addNamed } from './actions';
import {
  declared, has, lp, namesIn, setCards, used, usedNothing, won, count,
  type EngineDrill, type History, type Outcome, type ScriptStep, type SolutionStep,
} from './drill';
import type { BookSection, ChoicePuzzle, DrillPuzzle, Grade, Puzzle, PuzzleCategory } from './types';
import type { SkillId } from '../progression/skills';

// =================================================================================================== definitions
interface Eng {
  board?: (b: BoardSpec) => BoardSpec;
  opts?: BuildOptions;
  setup?: (s: GameState) => void;
  script?: ScriptStep[];
  afterScript?: 'halt' | 'endTurn';
  complete?: EngineDrill['complete'];
  task?: string;
  /** Option id → engine-state predicate. */
  match: Record<string, (h: History) => boolean>;
  extra?: Outcome[];
  fallback?: EngineDrill['fallback'];
  solution: SolutionStep[];
  /** Option ids graded "illegal" whose card the engine must NOT offer at the first decision point (tests). */
  illegalCards?: string[];
  /** Other lines and the grade the engine outcome must give them (tests). */
  alts?: { steps: SolutionStep[]; grade: Grade }[];
  /** Reason the drill cannot run yet (an opponent module is missing a card's effect); null when it can. */
  gate?: () => string | null;
}

const ASH = 'Ash Blossom & Joyous Spring';
const IMPERM = 'Infinite Impermanence';
const BLS = 'Black Luster Soldier - Soldier of Light and Darkness';
const MODC = 'Magician of Dark Chaos - Black Chaos';
const BAGOOSKA = 'Number 41: Bagooska the Terribly Tired Tapir';
const ARC = 'Odd-Eyes Arc Pendulum Dragon';
/** The n-th SCRIPTED opponent action was negated / resolved. */
const neg = (n = 0) => (h: History) => declared(h, n) === 'negated';
const res = (n = 0) => (h: History) => declared(h, n) === 'resolved';
/** The opponent's real (non-scripted) activation of `name` was negated / resolved. */
function realOutcome(h: History, name: string): 'negated' | 'resolved' | 'none' {
  const act = h.theirs.filter((x) => !x.scripted && x.name === name);
  if (!act.length) return 'none';
  const r = h.resolved.get(act[act.length - 1].linkId);
  return r === undefined ? 'none' : r ? 'negated' : 'resolved';
}
const oppMonsters = (h: History) => namesIn(h.s, 1, 'monsters');
const handOf = (h: History) => namesIn(h.s, 0, 'hand');
const positionOf = (s: GameState, p: 0 | 1, name: string) => {
  const u = [...s.players[p].mmz, ...s.emz].find((x) => x && s.cards[x].controller === p && s.cards[x].cardId === cardIdOf(name));
  return u ? s.cards[u].position : null;
};

/** Kewl Tune Mix's search, scripted: "If this card is Normal or Special Summoned: add 1 Kewl Tune monster (Kewl Tune Reco)". */
const mixSearch = action({
  id: 'mix-search', card: 'Kewl Tune Mix', kind: 'ignition', from: ['field'], tags: ['search'],
  label: 'Normal/Special Summoned: add 1 "Kewl Tune" monster from your Deck (Kewl Tune Reco)', resolve: addNamed('Kewl Tune Reco'),
});

export const GOTCHA_ENGINE: Record<string, Eng> = {
  // ------------------------------------------------------------------------------------------ Hand traps
  'gg-ht-01': {
    script: [step('ms', A.mindShuffleSearch), step('skull', A.skullGY, (s) => !!oppUid(s, 'Skull Archfiend of Chaos', 'gy'))],
    match: {
      a: (h) => neg(0)(h) && used(h, ASH),
      c: (h) => res(0)(h) && neg(1)(h) && used(h, ASH),
      d: (h) => res(0)(h) && !neg(1)(h),
    },
    solution: [{ move: `${ASH}:` }],
    illegalCards: ['b'],
    alts: [{ steps: [{ pass: true }, { move: `${ASH}:` }], grade: 'reasonable' }, { steps: [{ pass: true }, { pass: true }], grade: 'wrong' }],
  },
  'gg-ht-02': {
    script: [step('griffoh', A.griffohSet)],
    match: { d: (h) => usedNothing(h) && res(0)(h) },
    solution: [{ pass: true }],
    illegalCards: ['a', 'b', 'c'],
  },
  'gg-ht-03': {
    script: [step('cue', A.cueSummon)],
    match: {
      a: (h) => used(h, IMPERM) && neg(0)(h),
      b: (h) => used(h, ASH) && neg(0)(h),
      c: (h) => res(0)(h),
    },
    solution: [{ move: `${IMPERM} (from hand)`, picks: ['Kewl Tune Cue'] }],
    alts: [{ steps: [{ move: `${ASH}:` }], grade: 'optimal' }, { steps: [{ pass: true }], grade: 'wrong' }],
  },
  'gg-ht-04': {
    script: [step('reco', A.recoSearch), step('mix', mixSearch)],
    task: 'Answer the searches on the table (Droll & Lock Bird can only be used once a card has been added).',
    match: {
      a: (h) => used(h, 'Droll & Lock Bird') && !has(h.s, 1, 'hand', 'Kewl Tune Reco'),
      b: (h) => used(h, ASH) && neg(0)(h),
      d: (h) => usedNothing(h) && has(h.s, 1, 'hand', 'Kewl Tune Reco'),
    },
    solution: [{ pass: true, hold: true }, { move: 'Droll & Lock Bird:' }, { pass: true }],
    illegalCards: ['c'],
    alts: [{ steps: [{ move: `${ASH}:` }, { pass: true }], grade: 'reasonable' }, { steps: [{ pass: true }, { pass: true }], grade: 'wrong' }],
  },
  'gg-ht-05': {
    script: [step('ladr', A.ladr), moveStep('bls', new RegExp(`^${BLS}: Special Summoned`))],
    task: 'Let the Ritual Spell resolve, then answer Black Luster Soldier\'s trigger on the table (or pass).',
    match: {
      a: (h) => used(h, IMPERM) && realOutcome(h, BLS) === 'negated',
      b: (h) => used(h, 'Torrential Tribute') && has(h.s, 1, 'monsters', BLS),
      c: (h) => used(h, 'Bottomless Trap Hole') && has(h.s, 1, 'monsters', BLS),
      d: (h) => usedNothing(h) && realOutcome(h, BLS) === 'resolved',
    },
    solution: [{ pass: true }, { move: `${IMPERM} (Set)`, picks: [BLS] }],
    alts: [
      { steps: [{ pass: true }, { move: 'Torrential Tribute (Set)' }], grade: 'wrong' },
      { steps: [{ pass: true }, { move: 'Bottomless Trap Hole (Set)' }], grade: 'wrong' },
      { steps: [{ pass: true }, { pass: true }], grade: 'wrong' },
    ],
  },
  'gg-ht-06': {
    opts: { opp: { deck: ['aleister-the-reminiscent'] } },
    script: [step('aiwass', A.aiwassSearch)],
    task: 'Aiwass banishes itself as the cost, then its search waits on the Chain. Respond on the table (or pass).',
    match: { a: (h) => used(h, ASH) && neg(0)(h), c: (h) => usedNothing(h) && res(0)(h) },
    solution: [{ move: `${ASH}:` }],
    illegalCards: ['b'],
    alts: [{ steps: [{ pass: true }], grade: 'suboptimal' }],
  },
  'gg-ht-07': {
    script: [step('aluber', A.aluberSearch), step('branded', A.brandedFusion, (s) => !!oppUid(s, 'Branded Fusion', 'hand'))],
    match: {
      a: (h) => used(h, ASH) && neg(0)(h),
      b: (h) => res(0)(h) && used(h, ASH) && neg(1)(h),
      c: (h) => usedNothing(h),
    },
    solution: [{ move: `${ASH}:` }],
    alts: [{ steps: [{ pass: true }, { move: `${ASH}:` }], grade: 'reasonable' }, { steps: [{ pass: true }, { pass: true }], grade: 'wrong' }],
  },
  // ------------------------------------------------------------------------------------------ Summon traps
  'gg-st-01': {
    script: [moveStep('bc', /: Black Chaos$/)],
    task: 'Black Chaos was Special Summoned by its own procedure. Answer it on the table (or pass).',
    match: {
      a: (h) => used(h, 'Bottomless Trap Hole') && has(h.s, 1, 'banished', 'Black Chaos') && has(h.s, 0, 'monsters', 'Gil Garth'),
      b: (h) => used(h, 'Torrential Tribute') && !has(h.s, 1, 'monsters', 'Black Chaos'),
      c: (h) => usedNothing(h) && has(h.s, 1, 'monsters', 'Black Chaos'),
    },
    solution: [{ move: 'Bottomless Trap Hole (Set)' }],
    alts: [{ steps: [{ move: 'Torrential Tribute (Set)' }], grade: 'reasonable' }, { steps: [{ pass: true }], grade: 'wrong' }],
  },
  'gg-st-02': {
    script: [moveStep('bc', /: Black Chaos$/)],
    task: 'Black Chaos was Special Summoned by its own procedure. Answer it on the table (or pass).',
    match: {
      a: (h) => usedNothing(h) && has(h.s, 1, 'monsters', 'Black Chaos'),
      b: (h) => used(h, 'Bottomless Trap Hole') && has(h.s, 1, 'monsters', 'Black Chaos'),
      c: (h) => used(h, 'Torrential Tribute') && has(h.s, 1, 'monsters', 'Black Chaos'),
    },
    solution: [{ pass: true }],
    alts: [{ steps: [{ move: 'Bottomless Trap Hole (Set)' }], grade: 'wrong' }, { steps: [{ move: 'Torrential Tribute (Set)' }], grade: 'wrong' }],
  },
  'gg-st-03': {
    script: [moveStep('ns', 'Normal Summon Kewl Tune Cue')],
    task: 'Kewl Tune Cue was Normal Summoned. Answer it on the table (or pass).',
    match: {
      a: (h) => used(h, 'Torrential Tribute') && oppMonsters(h).length === 0,
      c: (h) => usedNothing(h),
    },
    solution: [{ move: 'Torrential Tribute (Set)' }],
    illegalCards: ['b'],
    alts: [{ steps: [{ pass: true }], grade: 'wrong' }],
  },
  'gg-st-04': {
    match: {
      a: (h) => used(h, 'Torrential Tribute') && oppMonsters(h).length === 0,
      b: (h) => used(h, 'Primite Drillbeam') && !used(h, 'Torrential Tribute'),
    },
    fallback: { grade: 'suboptimal', why: 'Normal Summon a monster first: your own Summon lets you activate Torrential Tribute, which destroys both of their monsters.' },
    solution: [{ move: 'Normal Summon Gil Garth' }, { move: 'Torrential Tribute (Set)' }, { finish: true }],
    illegalCards: ['c'],
    alts: [{ steps: [{ move: 'Primite Drillbeam:', picks: ['Gil Garth', 'Kewl Tune B2B'] }, { finish: true }], grade: 'reasonable' }],
  },
  'gg-st-05': {
    script: [moveStep('dia', /: Diabellstar the Black Witch$/)],
    task: 'Diabellstar was Special Summoned by its own procedure. Answer it on the table (or pass).',
    match: {
      a: (h) => used(h, 'Bottomless Trap Hole') && has(h.s, 1, 'banished', 'Diabellstar the Black Witch'),
      c: (h) => usedNothing(h),
    },
    solution: [{ move: 'Bottomless Trap Hole (Set)' }],
    illegalCards: ['b'],
    alts: [{ steps: [{ pass: true }], grade: 'wrong' }],
  },
  'gg-st-06': {
    script: [moveStep('lucina', /: Elfnote Lucina$/), moveStep('search', 'Elfnote Lucina: Add 1')],
    task: 'Elfnote Lucina was Special Summoned to the center zone; its search comes next. Answer on the table (or pass).',
    match: {
      a: (h) => used(h, 'Bottomless Trap Hole') && has(h.s, 1, 'banished', 'Elfnote Lucina'),
      b: (h) => used(h, ASH) && realOutcome(h, 'Elfnote Lucina') === 'negated',
      c: (h) => usedNothing(h),
    },
    solution: [{ move: 'Bottomless Trap Hole (Set)' }],
    alts: [{ steps: [{ pass: true }, { move: `${ASH}:` }], grade: 'reasonable' }, { steps: [{ pass: true }, { pass: true }], grade: 'wrong' }],
  },
  'gg-hold-01': {
    script: [step('welcome', A.welcomeHome)],
    match: {
      a: (h) => used(h, ASH) && neg(0)(h),
      b: (h) => used(h, 'Torrential Tribute'),
      c: (h) => usedNothing(h) && res(0)(h),
    },
    solution: [{ move: `${ASH}:` }],
    alts: [{ steps: [{ pass: true, hold: true }, { move: 'Torrential Tribute (Set)' }], grade: 'suboptimal' }, { steps: [{ pass: true }], grade: 'wrong' }],
  },
  // ------------------------------------------------------------------------------------------ Attack traps
  'gg-at-01': {
    script: [moveStep('attack', `${BLS} attacks directly`)],
    match: {
      a: (h) => used(h, 'Magic Cylinder') && lp(h.s, 1) === 8000 - 3000,
      b: (h) => used(h, 'Storming Mirror Force') && has(h.s, 1, 'monsters', BLS) && has(h.s, 1, 'monsters', 'Black Chaos') && lp(h.s, 0) === 5000,
      c: (h) => usedNothing(h),
    },
    solution: [{ move: 'Magic Cylinder (Set)', picks: [BLS] }],
    alts: [{ steps: [{ move: 'Storming Mirror Force (Set)' }], grade: 'wrong' }, { steps: [{ pass: true }], grade: 'wrong' }],
  },
  'gg-at-02': {
    script: [moveStep('attack', 'Kewl Tune B2B attacks directly')],
    match: {
      a: (h) => used(h, 'Storming Mirror Force') && oppMonsters(h).length === 0,
      b: (h) => used(h, 'Magic Cylinder'),
      c: (h) => usedNothing(h),
    },
    solution: [{ move: 'Storming Mirror Force (Set)' }],
    alts: [{ steps: [{ move: 'Magic Cylinder (Set)', picks: ['Kewl Tune B2B'] }], grade: 'reasonable' }, { steps: [{ pass: true }], grade: 'wrong' }],
  },
  'gg-at-03': {
    script: [moveStep('attack', 'Diabellstar the Black Witch attacks directly')],
    match: {
      a: (h) => used(h, 'Magic Cylinder') && lp(h.s, 1) === 100 && !h.s.result,
      b: (h) => used(h, 'Ring of Destruction') && h.s.result?.winner === 1,
      c: (h) => usedNothing(h),
    },
    solution: [{ move: 'Magic Cylinder (Set)', picks: ['Diabellstar the Black Witch'] }],
    alts: [{ steps: [{ move: 'Ring of Destruction (Set)', picks: ['Diabellstar the Black Witch'] }], grade: 'wrong' }, { steps: [{ pass: true }], grade: 'wrong' }],
  },
  // ------------------------------------------------------------------------------------------ Targeted removal
  'gg-dr-01': {
    match: {
      a: (h) => has(h.s, 1, 'banished', BLS),
      b: (h) => used(h, 'Dark Hole') && has(h.s, 1, 'monsters', BLS),
      c: (h) => used(h, 'Book of Moon') && !has(h.s, 1, 'banished', BLS),
    },
    solution: [{ move: 'Primite Drillbeam:', picks: [BLS] }, { finish: true }],
    alts: [{ steps: [{ move: 'Dark Hole:' }, { finish: true }], grade: 'wrong' }, { steps: [{ move: 'Book of Moon:', picks: [BLS] }, { finish: true }], grade: 'suboptimal' }],
  },
  'gg-dr-02': {
    match: {
      a: (h) => has(h.s, 1, 'banished', MODC),
      b: (h) => used(h, 'Primite Drillbeam') && has(h.s, 1, 'st', 'Mind Shuffle'),
    },
    solution: [{ move: 'Primite Drillbeam:', picks: [MODC] }, { finish: true }],
    alts: [{ steps: [{ move: 'Primite Drillbeam:', picks: ['Mind Shuffle'] }, { finish: true }], grade: 'suboptimal' }],
  },
  'gg-dr-03': {
    match: {
      a: (h) => has(h.s, 1, 'gy', 'Black Chaos') && !used(h, 'Primite Drillbeam') && !used(h, 'Book of Moon'),
      b: (h) => used(h, 'Primite Drillbeam') && has(h.s, 1, 'monsters', 'Black Chaos'),
      c: (h) => used(h, 'Book of Moon') && has(h.s, 1, 'monsters', 'Black Chaos'),
    },
    fallback: { grade: 'wrong', why: 'Attack Black Chaos with Odd-Eyes Arc Pendulum Dragon: Lordly Lode makes it 3300.' },
    solution: [{ move: 'Go to Battle Phase' }, { move: `${ARC} attacks Black Chaos` }, { finish: true }],
    alts: [{ steps: [{ move: 'Primite Drillbeam:', picks: ['Black Chaos'] }, { finish: true }], grade: 'wrong' }],
  },
  'gg-dr-04': {
    match: {
      a: (h) => used(h, 'Eldlich the Golden Lord') && has(h.s, 1, 'gy', 'Elfnote Lucina'),
      b: (h) => used(h, 'Dark Hole') && has(h.s, 1, 'monsters', 'Elfnote Lucina'),
      c: (h) => used(h, 'Eldlich the Golden Lord') && has(h.s, 1, 'gy', 'Elfnotes: Welcome Home') && has(h.s, 1, 'monsters', 'Elfnote Lucina'),
    },
    solution: [{ move: 'Eldlich the Golden Lord: Send this card', picks: ['Torrential Tribute', 'Elfnote Lucina'] }, { finish: true }],
    alts: [
      { steps: [{ move: 'Dark Hole:' }, { finish: true }], grade: 'wrong' },
      { steps: [{ move: 'Eldlich the Golden Lord: Send this card', picks: ['Dark Hole', 'Elfnotes: Welcome Home'] }, { finish: true }], grade: 'suboptimal' },
    ],
  },
  'gg-dr-05': {
    match: {
      a: (h) => has(h.s, 0, 'monsters', 'Divine Arsenal AA-ZEUS - Sky Thunder') && namesIn(h.s, 1, 'field').length === 0,
      c: (h) => used(h, 'Castel, the Skyblaster Musketeer') && !has(h.s, 0, 'monsters', 'Divine Arsenal AA-ZEUS - Sky Thunder'),
    },
    fallback: { grade: 'suboptimal', why: 'Battle with Castel first; in Main Phase 2 Xyz Summon AA-ZEUS on it and detach 2 to send every other card to the GY.' },
    solution: [
      { move: 'Go to Battle Phase' },
      { move: 'Castel, the Skyblaster Musketeer attacks Elfnote Power Patron' },
      { move: 'Go to Main Phase 2' },
      { move: /: Divine Arsenal AA-ZEUS - Sky Thunder$/ },
      { move: 'Divine Arsenal AA-ZEUS - Sky Thunder: (Quick Effect) Detach 2', picks: [['Gil Garth', 'Opticlops']] },
      { finish: true },
    ],
    illegalCards: ['b'],
    alts: [{ steps: [{ move: 'Castel, the Skyblaster Musketeer: Detach 2', picks: ['Elfnote Lucina'] }, { finish: true }], grade: 'suboptimal' }],
  },
  // ------------------------------------------------------------------------------------------ The Bagooska lock
  'gg-bg-01': {
    match: {
      a: (h) => positionOf(h.s, 0, BAGOOSKA) === 'defense',
      b: (h) => positionOf(h.s, 0, BAGOOSKA) === 'attack',
      c: (h) => has(h.s, 0, 'monsters', 'Castel, the Skyblaster Musketeer'),
    },
    fallback: { grade: 'suboptimal', why: 'Lode (search) → declare Gil Garth → Normal Summon Gemini Elf → Xyz Summon Bagooska in Defense Position.' },
    solution: [
      { move: 'Primite Lordly Lode: Activate', picks: ['Primite Roar'] },
      { move: 'Primite Lordly Lode: Declare', picks: ['Gil Garth', /Main Monster Zone 1/] },
      { move: 'Normal Summon Gemini Elf' },
      { move: new RegExp(`Xyz Summon ${BAGOOSKA} .*in Defense Position`), picks: [/Main Monster Zone/] },
      { move: 'Set Torrential Tribute' },
      { move: `Set ${IMPERM}` },
      { finish: true },
    ],
    alts: [{
      steps: [
        { move: 'Primite Lordly Lode: Activate', picks: ['Primite Roar'] },
        { move: 'Primite Lordly Lode: Declare', picks: ['Gil Garth', /Main Monster Zone 1/] },
        { move: 'Normal Summon Gemini Elf' },
        { move: /Xyz Summon Castel, the Skyblaster Musketeer \(/, picks: [/Main Monster Zone/] },
        { finish: true },
      ],
      grade: 'suboptimal',
    }],
  },
  'gg-bg-02': {
    script: [moveStep('ns', 'Normal Summon Kewl Tune Reco'), moveStep('reco', 'Kewl Tune Reco:')],
    task: 'Reco\'s search is on the Chain. Respond on the table (or pass).',
    match: {
      a: (h) => usedNothing(h) && !has(h.s, 1, 'hand', 'Kewl Tune Mix'),
      b: (h) => used(h, ASH) && !has(h.s, 1, 'hand', 'Kewl Tune Mix'),
      c: (h) => used(h, IMPERM) && !has(h.s, 1, 'hand', 'Kewl Tune Mix'),
    },
    solution: [{ pass: true }],
    alts: [{ steps: [{ move: `${ASH}:` }], grade: 'suboptimal' }, { steps: [{ move: `${IMPERM} (Set)`, picks: ['Kewl Tune Reco'] }], grade: 'suboptimal' }],
  },
  'gg-bg-03': {
    script: [moveStep('bc', 'Black Chaos: Once per turn')],
    task: 'Black Chaos\'s banish is on the Chain. Respond on the table (or pass).',
    match: {
      a: (h) => usedNothing(h) && setCards(h.s, 0).length === 2,
      b: (h) => used(h, IMPERM) && setCards(h.s, 0).length === 1,
    },
    solution: [{ pass: true }],
    alts: [{ steps: [{ move: `${IMPERM} (Set)`, picks: ['Black Chaos'] }], grade: 'wrong' }],
  },
  // ------------------------------------------------------------------------------------------ What do you Set?
  'gg-set-01': {
    match: {
      a: (h) => handOf(h).length === 1 && handOf(h)[0] === ASH && setCards(h.s, 0).length === 4,
      b: (h) => handOf(h).includes(IMPERM),
      c: (h) => handOf(h).includes('Book of Moon'),
      d: (h) => setCards(h.s, 0).length === 0,
    },
    fallback: { grade: 'suboptimal', why: 'Set every Trap and the Quick-Play Spell; keep only the hand trap.' },
    solution: [{ move: 'Set Torrential Tribute' }, { move: `Set ${IMPERM}` }, { move: 'Set Magic Cylinder' }, { move: 'Set Book of Moon' }, { finish: true }],
    alts: [
      { steps: [{ move: 'Set Torrential Tribute' }, { move: 'Set Magic Cylinder' }, { move: 'Set Book of Moon' }, { finish: true }], grade: 'wrong' },
      { steps: [{ finish: true }], grade: 'wrong' },
    ],
  },
  'gg-set-02': {
    match: {
      c: (h) => handOf(h).includes('Book of Moon'),
      b: (h) => setCards(h.s, 0).includes('Primite Drillbeam'),
      a: (h) => setCards(h.s, 0).includes('Book of Moon') && setCards(h.s, 0).includes('Bottomless Trap Hole') && handOf(h).includes('Primite Drillbeam'),
    },
    fallback: { grade: 'suboptimal', why: 'Set Bottomless Trap Hole and Book of Moon; keep Drillbeam (a Normal Spell) for your own Main Phase.' },
    solution: [{ move: 'Set Bottomless Trap Hole' }, { move: 'Set Book of Moon' }, { finish: true }],
    alts: [
      { steps: [{ move: 'Set Bottomless Trap Hole' }, { move: 'Set Book of Moon' }, { move: 'Set Primite Drillbeam' }, { finish: true }], grade: 'reasonable' },
      { steps: [{ move: 'Set Bottomless Trap Hole' }, { finish: true }], grade: 'wrong' },
    ],
  },
  // ------------------------------------------------------------------------------------------ Lethal
  'gg-le-01': {
    complete: 'result',
    task: 'Find lethal on the table. Press Finish if you think there is none.',
    match: { a: (h) => won(h.s) },
    fallback: { grade: 'wrong', why: 'Book of Moon Black Chaos: face-down Defense Position (DEF 2500). Arc Pendulum (2700) destroys it, then Gil Garth attacks directly for 1800.' },
    solution: [{ move: 'Book of Moon:', picks: ['Black Chaos'] }, { move: 'Go to Battle Phase' }, { move: `${ARC} attacks a face-down monster` }, { move: 'Gil Garth attacks directly' }],
    alts: [{ steps: [{ move: 'Go to Battle Phase' }, { move: `${ARC} attacks Black Chaos` }, { finish: true }], grade: 'wrong' }],
  },
  'gg-le-02': {
    complete: 'result',
    task: 'Find lethal on the table. Press Finish if you think there is none.',
    match: { a: (h) => won(h.s) },
    fallback: { grade: 'wrong', why: 'Castel (detach 2) shuffles Black Luster Soldier into the Deck BEFORE Lordly Lode\'s Summon effect; activate Lode for its +900; attack directly for 3600 + 2000.' },
    solution: [
      { move: 'Castel, the Skyblaster Musketeer: Detach 2', picks: [BLS] },
      { move: 'Primite Lordly Lode: Activate', picks: ['Primite Roar'] },
      { move: 'Go to Battle Phase' },
      { move: `${ARC} attacks directly` },
      { move: 'Castel, the Skyblaster Musketeer attacks directly' },
    ],
    alts: [{
      steps: [
        { move: 'Primite Lordly Lode: Activate', picks: ['Primite Roar'] },
        { move: 'Primite Lordly Lode: Declare', picks: ['Dark Magician'], hold: true },
        { pass: true, picks: [/Main Monster Zone 1/] },
        { finish: true },
      ],
      grade: 'wrong',
    }],
  },
  'gg-le-03': {
    complete: 'result',
    task: 'Find lethal on the table. Press Finish if you think there is none.',
    match: { a: (h) => won(h.s), b: (h) => used(h, 'Dark Ruler No More') },
    fallback: { grade: 'wrong', why: 'Drillbeam Black Luster Soldier (it targets), then attack directly for 2700.' },
    solution: [{ move: 'Primite Drillbeam:', picks: [BLS] }, { move: 'Go to Battle Phase' }, { move: `${ARC} attacks directly` }],
    alts: [{ steps: [{ move: 'Dark Ruler No More:' }, { move: 'Go to Battle Phase' }, { move: `${ARC} attacks ${BLS}` }, { finish: true }], grade: 'wrong' }],
  },
  'gg-le-04': {
    script: [moveStep('attack', 'Diabellstar the Black Witch attacks directly')],
    match: { a: (h) => won(h.s), b: (h) => used(h, 'Storming Mirror Force') },
    solution: [{ move: 'Magic Cylinder (Set)', picks: ['Diabellstar the Black Witch'] }],
    alts: [{ steps: [{ move: 'Storming Mirror Force (Set)' }], grade: 'reasonable' }],
  },
  'gg-le-05': {
    script: [moveStep('bp', 'Go to Battle Phase')],
    task: 'You hold priority at the start of their Battle Phase. Act on the table (or pass).',
    match: { a: (h) => won(h.s) },
    fallback: { grade: 'suboptimal', why: 'Ring of Destruction on Diabellstar: you take 2500, then they take 2500, which ends the Duel in your favor.' },
    solution: [{ move: 'Ring of Destruction (Set)', picks: ['Diabellstar the Black Witch'] }],
  },
};

// =================================================================================================== decisions (no table)
/** A Side Deck swap puzzle: the cards graded "optimal" must be real Side Deck cards the engine implements. */
function sideVerify(id: string): () => string | null {
  return () => {
    const g = SPEC.get(id);
    if (!g) return `no spec ${id}`;
    for (const o of g.options.filter((x) => x.grade === 'optimal')) {
      for (const name of o.cards ?? []) {
        const cid = cardIdOf(name);
        if (!PRIMITE_TRAPS_DECK.side[cid]) return `${name} is not in the Primite Traps Side Deck`;
        const sup = cardSupport(cid);
        if (sup.level === 'data-only') return `${name} is not implemented`;
      }
    }
    return null;
  };
}
const DECISIONS: Record<string, { verify?: () => string | null; board?: () => GameState; gate?: () => string | null }> = {
  'gg-side-01': { verify: sideVerify('gg-side-01') },
  'gg-side-02': { verify: sideVerify('gg-side-02') },
  'gg-side-03': { verify: sideVerify('gg-side-03') },
};

// =================================================================================================== puzzles
const SPEC = new Map(GOTCHA_SPECS.map((g) => [g.id, g]));
const BOOK: Record<GotchaSkill, BookSection> = {
  'hand-trap': 'Hand Traps', 'summon-trap': 'Summon Traps', 'attack-trap': 'Attack Traps', drillbeam: 'Targeted Removal', bagooska: 'Bagooska Lock',
  'turn1-set': 'Opening Hands', lethal: 'Lethal', siding: 'Side Decking', 'hold-your-fire': 'Hold Your Fire',
};
const CATEGORY: Record<GotchaSkill, PuzzleCategory> = {
  'hand-trap': 'hand-trap-timing', 'summon-trap': 'chain', 'attack-trap': 'chain', drillbeam: 'board-breaking', bagooska: 'interruption-recovery',
  'turn1-set': 'opening-hand', lethal: 'lethal', siding: 'side-deck', 'hold-your-fire': 'bait-negate',
};
const EXTRA_SKILLS: Partial<Record<GotchaSkill, SkillId[]>> = {
  'hand-trap': ['hand-trap-timing'], 'summon-trap': ['chain-resolution'], 'attack-trap': ['chain-resolution'], 'turn1-set': ['going-first'], bagooska: ['going-first'],
  drillbeam: ['going-second'], siding: ['matchup-knowledge'], 'hold-your-fire': ['hand-trap-timing'],
};

function base(g: GotchaSpec) {
  return {
    id: g.id, title: g.title, category: g.id.startsWith('gg-le-03') ? 'false-lethal' as PuzzleCategory : CATEGORY[g.skill], book: BOOK[g.skill], stars: (g.difficulty + 1) as 2 | 3 | 4, rating: 600 + g.difficulty * 250,
    skills: [g.skill as SkillId, ...(EXTRA_SKILLS[g.skill] ?? [])], tags: [...(g.matchup ? [g.matchup] : []), g.skill, ...(g.judgeCall ? ['judge call'] : [])],
    seconds: g.board.turnPlayer === 'you' ? 120 : 60, explanation: g.explanation, bestLine: g.solution, mistakeTag: `gotcha-${g.skill}`,
  };
}
const oppLine = (g: GotchaSpec) => (g.opponentAction ? `Opponent: ${g.opponentAction.action}` : '');

export function gotchaDrill(g: GotchaSpec, e: Eng): EngineDrill {
  const board = e.board ? e.board(g.board) : g.board;
  return {
    id: g.id, title: g.title,
    prompt: [oppLine(g), g.prompt].filter(Boolean).join(' — '),
    task: e.task ?? (g.board.turnPlayer === 'opp' ? 'Respond on the table with the card you choose — or pass.' : 'Play it out on the table, then press Finish.'),
    build: () => { const s = buildBoard(board, e.opts); e.setup?.(s); return s; },
    script: e.script, afterScript: e.afterScript,
    complete: e.complete ?? (g.board.turnPlayer === 'you' ? 'turnEnd' : 'halt'),
    outcomes: [
      ...g.options.filter((o) => e.match[o.id]).map((o) => ({ id: o.id, grade: o.grade, text: o.text, why: o.why, match: e.match[o.id] })),
      ...(e.extra ?? []),
    ],
    fallback: e.fallback, solution: e.solution, hint: g.solution,
  };
}

/** Specs not in the Gym, with the reason (a card the pool no longer knows, or a gated card support). Empty today. */
export const DROPPED_SPECS: Record<string, string> = {};
export const GOTCHA_PUZZLES: Puzzle[] = GOTCHA_SPECS.flatMap((g): Puzzle[] => {
  const missing = [...boardMissingCards(g.board), ...missingCards(g.options.flatMap((o) => o.cards ?? []))];
  if (missing.length) { DROPPED_SPECS[g.id] = `Uses cards the card pool does not know (${[...new Set(missing)].join(', ')})`; return []; }
  const gate = GOTCHA_ENGINE[g.id]?.gate?.() ?? DECISIONS[g.id]?.gate?.() ?? null;
  if (gate) { DROPPED_SPECS[g.id] = gate; return []; }
  const e = GOTCHA_ENGINE[g.id];
  if (e) { const p: DrillPuzzle = { kind: 'drill', ...base(g), drill: gotchaDrill(g, e), spec: g }; return [p]; }
  const d = DECISIONS[g.id];
  if (d) {
    const p: ChoicePuzzle = {
      kind: 'choice', ...base(g), prompt: g.prompt + (g.board.note ? ` (${g.board.note})` : ''),
      options: g.options.map((o) => ({ text: o.text, cardId: o.cards?.[0] ? cardIdOf(o.cards[0]) : undefined, grade: o.grade, why: o.why })),
      multi: g.answerMode === 'choose-many' ? { pick: g.options.filter((o) => o.grade === 'optimal').length } : undefined,
      board: d.board, verify: d.verify, spec: g,
    };
    return [p];
  }
  DROPPED_SPECS[g.id] = 'No engine drill or decision is defined for this spec.';
  return [];
});
export const gotchaEngine = (id: string): Eng | undefined => GOTCHA_ENGINE[id];
export { count };

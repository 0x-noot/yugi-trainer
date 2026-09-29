/**
 * Gotcha Gym: the content's GOTCHA_SPECS (src/content/gotchaSpecs.ts) turned into engine drills.
 *
 * Each spec keeps its text (title, prompt, graded options, explanation, sources); this file adds the engine side:
 * the board adjustments, the opponent's scripted action(s) (actions.ts), and for every option that can happen on the
 * table, the engine-state predicate that recognises it. Options the engine forbids (graded "illegal" in the spec) are
 * never offered on the table; they appear in the debrief. The tests replay every solution and check every "illegal"
 * claim against the engine's legal moves.
 */
import '../engine';
import { GOTCHA_SPECS } from '../content';
import type { BoardSpec, GotchaSkill, GotchaSpec } from '../content/types';
import { toDeck } from '../engine/state';
import { continuousOf } from '../engine/continuous';
import { apply, canActivate } from '../engine/commands';
import type { GameState } from '../engine/types';
import { buildBoard, cardIdOf, boardMissingCards, missingCards, type BuildOptions } from './board';
import { A, inherentSummon, moveStep, oppUid, step, superPolyAction } from './oppActions';
import {
  declared, has, lp, namesIn, used, usedNothing, won, count, replay,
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
const hasUnaffected = (id: string) => continuousOf(id).some((c) => !!c.unaffected);
const hasProtect = (id: string) => continuousOf(id).some((c) => !!c.cannotBeDestroyed);

const ASH = 'Ash Blossom & Joyous Spring';
const BLS = 'Black Luster Soldier - Soldier of Light and Darkness';
const neg = (n = 0) => (h: History) => declared(h, n) === 'negated';
const res = (n = 0) => (h: History) => declared(h, n) === 'resolved';

export const GOTCHA_ENGINE: Record<string, Eng> = {
  // ------------------------------------------------------------------------------------------ Purge the first search
  'gg-purge-01': {
    script: [step('ms', A.mindShuffleSearch), step('skull', A.skullGY, (s) => !!oppUid(s, 'Skull Archfiend of Chaos', 'gy'))],
    match: {
      a: (h) => neg(0)(h) && used(h, ASH) && !used(h, 'Dominus Purge'),
      b: (h) => neg(0)(h) && used(h, 'Dominus Purge', { fromHand: true }),
      c: (h) => res(0)(h) && neg(1)(h),
      d: (h) => res(0)(h) && !neg(1)(h),
    },
    solution: [{ move: 'Ash Blossom & Joyous Spring:' }],
    alts: [{ steps: [{ move: 'Dominus Purge (from hand)' }], grade: 'reasonable' }, { steps: [{ pass: true }, { move: 'Ash Blossom & Joyous Spring:' }], grade: 'reasonable' }, { steps: [{ pass: true }, { pass: true }], grade: 'wrong' }],
  },
  'gg-purge-02': {
    script: [step('griffoh', A.griffohSet)],
    match: { d: (h) => usedNothing(h) && res(0)(h) },
    solution: [{ pass: true }],
    illegalCards: ['a', 'b', 'c'],
  },
  'gg-purge-03': {
    opts: { opp: { deck: ['kewl-tune-mix'] } },
    script: [step('reco', A.recoSearch)],
    match: {
      a: (h) => used(h, 'Dominus Purge') && neg(0)(h) && has(h.s, 1, 'gy', 'Kewl Tune Reco'),
      b: (h) => used(h, 'Songs of the Dominators') && neg(0)(h),
    },
    solution: [{ move: 'Dominus Purge (Set)' }],
    illegalCards: ['c'],
    alts: [{ steps: [{ move: 'Songs of the Dominators (Set)', picks: [/Dominus/] }], grade: 'reasonable' }],
  },
  'gg-purge-04': {
    board: (b) => ({ ...b, opp: { ...b.opp, banished: [], monsters: [{ card: 'Aiwass, Divine Spirit of the Law', zone: 'M3', position: 'atk', summonedBy: 'special', summonedThisTurn: true }] } }),
    opts: { opp: { deck: ['aleister-the-reminiscent'] } },
    task: 'Aiwass banishes itself as the cost, then its search waits on the Chain. Respond on the table (or pass).',
    script: [step('aiwass', A.aiwassSearch)],
    match: { a: (h) => used(h, ASH) && neg(0)(h), c: (h) => usedNothing(h) && res(0)(h) },
    solution: [{ move: 'Ash Blossom & Joyous Spring:' }],
    illegalCards: ['b'],
    alts: [{ steps: [{ pass: true }], grade: 'suboptimal' }],
  },
  'gg-purge-05': {
    opts: { opp: { deck: ['whisker-blitzclique'] } },
    script: [step('coulomb', A.coulomb), step('surge', A.surgeSearch, (s) => !!oppUid(s, 'Emi Blitzclique', 'hand'))],
    match: {
      a: (h) => used(h, 'Dominus Purge', { fromHand: true }) && neg(0)(h),
      b: (h) => res(0)(h) && used(h, 'Songs of the Dominators') && neg(1)(h),
      c: (h) => res(0)(h) && !neg(1)(h),
    },
    solution: [{ move: 'Dominus Purge (from hand)' }],
    alts: [{ steps: [{ pass: true }, { move: 'Songs of the Dominators (from hand)' }], grade: 'reasonable' }, { steps: [{ pass: true }, { pass: true }], grade: 'wrong' }],
  },
  'gg-purge-06': {
    opts: { opp: { deck: ['branded-fusion', 'fallen-of-albaz'], extra: ['albion-the-branded-dragon'] } },
    script: [step('aluber', A.aluberSearch), step('branded', A.brandedFusion, (s) => !!oppUid(s, 'Branded Fusion', 'hand'))],
    match: {
      a: (h) => used(h, 'Dominus Purge') && neg(0)(h),
      b: (h) => res(0)(h) && used(h, 'Verdict of Anubis') && neg(1)(h),
    },
    solution: [{ move: 'Dominus Purge (Set)' }],
    illegalCards: ['c'],
    alts: [{ steps: [{ pass: true }, { move: 'Verdict of Anubis (Set)', picks: [/^Yes/] }], grade: 'reasonable' }],
  },
  // ------------------------------------------------------------------------------------------ Impulse vs Warning
  'gg-iw-01': {
    opts: { opp: { deck: ['kewl-tune-reco'] } },
    script: [step('cue', A.cueSummon)],
    match: {
      a: (h) => used(h, 'Solemn Warning') && neg(0)(h) && has(h.s, 1, 'gy', 'Kewl Tune Cue'),
      b: (h) => used(h, 'Dominus Impulse') && neg(0)(h),
      c: (h) => res(0)(h),
    },
    solution: [{ move: 'Solemn Warning (Set)' }],
    alts: [{ steps: [{ move: 'Dominus Impulse (Set)' }], grade: 'reasonable' }, { steps: [{ pass: true }], grade: 'wrong' }],
  },
  'gg-iw-02': {
    opts: { opp: { deck: ['kewl-tune-reco'] } },
    script: [step('cue', A.cueSummon)],
    match: {
      a: (h) => used(h, 'Dominus Impulse') && neg(0)(h) && has(h.s, 1, 'gy', 'Kewl Tune Cue'),
      b: (h) => used(h, 'Solemn Warning') && neg(0)(h),
    },
    extra: [{ id: 'pass', grade: 'wrong', text: 'Let it resolve.', why: 'Cue\'s Deck summon is Kewl Tune\'s biggest choke point.', match: res(0) }],
    solution: [{ move: 'Dominus Impulse (Set)' }],
    alts: [{ steps: [{ move: 'Solemn Warning (Set)' }], grade: 'reasonable' }, { steps: [{ pass: true }], grade: 'wrong' }],
  },
  'gg-iw-03': {
    setup: (s) => inherentSummon(s, 'Black Chaos', (st) => { const u = oppUid(st, BLS, 'hand'); if (u) toDeck(st, u); }, 'black-chaos-procedure', 'Opponent: Special Summon Black Chaos by its own procedure (shuffling Black Luster Soldier from the hand into the Deck). No Chain is started.'),
    task: 'Black Chaos "would be Summoned". Answer the Summon on the table (or let it happen).',
    match: {
      a: (h) => used(h, 'Solemn Warning') && h.summonNegated.includes('Black Chaos'),
      c: (h) => has(h.s, 1, 'monsters', 'Black Chaos'),
    },
    solution: [{ move: 'Solemn Warning (Set)' }],
    illegalCards: ['b'],
    alts: [{ steps: [{ pass: true }], grade: 'wrong' }],
  },
  'gg-iw-04': {
    opts: { opp: { extra: ['sky-striker-ace-zero'] } },
    script: [step('raye', A.rayeZero)],
    match: {
      a: (h) => used(h, 'Dominus Impulse') && neg(0)(h),
      b: (h) => used(h, 'Solemn Warning') && neg(0)(h),
    },
    extra: [{ id: 'pass', grade: 'wrong', text: 'Let it resolve.', why: 'Zero arrives: their board is built around it.', match: res(0) }],
    solution: [{ move: 'Dominus Impulse (Set)' }],
    illegalCards: ['c'],
    alts: [{ steps: [{ move: 'Solemn Warning (Set)' }], grade: 'reasonable' }, { steps: [{ pass: true }], grade: 'wrong' }],
  },
  'gg-iw-05': {
    // Magical Meltdown (M8 Lite module) protects the activation of their Fusion-Summon cards (`protectActivation`).
    opts: { opp: { hand: ['invocation-sword'], extra: ['invoked-sorath'] } },
    script: [step('sword', A.swordSorath)],
    match: {
      a: (h) => used(h, 'Dominus Impulse') && neg(0)(h) && !has(h.s, 1, 'monsters', 'Invoked Sorath'),
      b: (h) => used(h, 'Verdict of Anubis') && res(0)(h),
      c: (h) => used(h, 'Solemn Warning') && res(0)(h),
    },
    extra: [{ id: 'pass', grade: 'wrong', text: 'Let it resolve.', why: 'Invoked Sorath arrives (and its Quick Effect revives a monster every turn).', match: (h) => usedNothing(h) && res(0)(h) }],
    solution: [{ move: 'Dominus Impulse (Set)' }],
    alts: [{ steps: [{ move: 'Verdict of Anubis (Set)' }], grade: 'wrong' }, { steps: [{ move: 'Solemn Warning (Set)' }], grade: 'wrong' }, { steps: [{ pass: true }], grade: 'wrong' }],
    gate: () => (continuousOf('magical-meltdown').some((c) => !!c.protectActivation) ? null : 'Needs Magical Meltdown\'s "cannot be negated" (M8 Lite module).'),
  },
  'gg-iw-06': {
    opts: { opp: { deck: ['elfnote-power-patron'] } },
    script: [step('welcome', A.welcomeHome)],
    match: { a: (h) => used(h, 'Dominus Impulse') && neg(0)(h), b: (h) => used(h, ASH) && neg(0)(h) },
    extra: [{ id: 'pass', grade: 'wrong', text: 'Let it resolve.', why: 'Power Patron arrives and levels up their center monster.', match: res(0) }],
    solution: [{ move: 'Dominus Impulse (Set)' }],
    illegalCards: ['c', 'd'],
    alts: [{ steps: [{ move: 'Ash Blossom & Joyous Spring:' }], grade: 'optimal' }, { steps: [{ pass: true }], grade: 'wrong' }],
  },
  // ------------------------------------------------------------------------------------------ Verdict of Anubis
  'gg-verdict-01': {
    script: [step('ladr', A.ladr)],
    match: {
      a: (h) => used(h, 'Verdict of Anubis') && neg(0)(h) && lp(h.s, 1) === 8000 - 2200,
      b: (h) => used(h, 'Solemn Warning') && neg(0)(h),
      c: (h) => used(h, 'Dominus Impulse') && neg(0)(h),
    },
    extra: [{ id: 'pass', grade: 'wrong', text: 'Let it resolve.', why: 'Black Luster Soldier arrives and banishes one of your cards on summon.', match: res(0) }],
    solution: [{ move: 'Verdict of Anubis (Set)', picks: [/^Yes/] }],
    alts: [{ steps: [{ move: 'Solemn Warning (Set)' }], grade: 'reasonable' }, { steps: [{ move: 'Dominus Impulse (Set)' }], grade: 'reasonable' }, { steps: [{ pass: true }], grade: 'wrong' }],
  },
  'gg-verdict-02': {
    opts: { opp: { hand: ['branded-fusion'], deck: ['fallen-of-albaz'], extra: ['albion-the-branded-dragon'] } },
    script: [step('branded', A.brandedFusion)],
    match: { b: (h) => used(h, 'Solemn Warning') && neg(0)(h) },
    extra: [{ id: 'pass', grade: 'wrong', text: 'Let it resolve.', why: 'Branded Fusion was your window: their Fusion boss arrives.', match: res(0) }],
    solution: [{ move: 'Solemn Warning (Set)' }],
    illegalCards: ['a'],
    alts: [{ steps: [{ pass: true }], grade: 'wrong' }],
  },
  'gg-verdict-03': {
    opts: { opp: { deck: ['skull-archfiend-of-chaos'] } },
    script: [step('ms', A.mindShuffleSearch)],
    match: { b: (h) => used(h, 'Dominus Purge') && neg(0)(h), c: (h) => used(h, ASH) && neg(0)(h) },
    extra: [{ id: 'pass', grade: 'wrong', text: 'Let it resolve.', why: 'Skull Archfiend reaches their hand: choke point 2 of the M1 map is gone.', match: res(0) }],
    solution: [{ move: 'Dominus Purge (Set)' }],
    illegalCards: ['a'],
    alts: [{ steps: [{ move: 'Ash Blossom & Joyous Spring:' }], grade: 'optimal' }, { steps: [{ pass: true }], grade: 'wrong' }],
  },
  'gg-verdict-04': {
    // "Neither player can activate cards or effects in response" = the engine's `noResponses` Chain Link flag.
    opts: { opp: { hand: ['super-polymerization'], extra: ['titaniklad-the-ash-dragon'] } },
    script: [step('superpoly', superPolyAction('Fallen of Albaz', 'Odd-Eyes Arc Pendulum Dragon', 'Titaniklad the Ash Dragon'))],
    match: { c: (h) => usedNothing(h) && res(0)(h) },
    solution: [{ pass: true }],
    illegalCards: ['a', 'b'],
  },
  'gg-verdict-05': {
    opts: { opp: { hand: ['magical-meltdown'], deck: ['aleister-the-invoker'] } },
    script: [step('meltdown', A.meltdown)],
    match: {
      a: (h) => used(h, 'Dominus Purge') && neg(0)(h) && has(h.s, 1, 'gy', 'Magical Meltdown'),
      b: (h) => used(h, 'Verdict of Anubis') && neg(0)(h),
      c: (h) => usedNothing(h) && res(0)(h),
    },
    solution: [{ move: 'Dominus Purge (Set)' }],
    alts: [{ steps: [{ move: 'Verdict of Anubis (Set)' }], grade: 'reasonable' }, { steps: [{ pass: true }], grade: 'suboptimal' }],
  },
  // ------------------------------------------------------------------------------------------ Drillbeam
  'gg-drill-01': {
    task: 'Activate Primite Drillbeam (reveal Primite Dragon Ether Beryl) on the best target, then press Finish.',
    match: {
      a: (h) => has(h.s, 1, 'banished', BLS),
      b: (h) => has(h.s, 1, 'banished', 'Mind Shuffle'),
      c: (h) => !used(h, 'Primite Drillbeam'),
    },
    solution: [{ move: 'Primite Drillbeam: Reveal', picks: ['Primite Dragon Ether Beryl', BLS] }, { finish: true }],
    alts: [{ steps: [{ move: 'Primite Drillbeam: Reveal', picks: ['Primite Dragon Ether Beryl', 'Mind Shuffle'] }, { finish: true }], grade: 'reasonable' }, { steps: [{ finish: true }], grade: 'wrong' }],
  },
  'gg-drill-03': {
    task: 'Remove Elfnote June Pride, then press Finish.',
    match: {
      a: (h) => has(h.s, 1, 'banished', 'Elfnote June Pride'),
      b: (h) => has(h.s, 1, 'banished', 'Elfnotes: Welcome Home') && has(h.s, 1, 'monsters', 'Elfnote June Pride'),
    },
    solution: [{ move: 'Primite Drillbeam: Reveal', picks: ['Primite Dragon Ether Beryl', 'Elfnote June Pride'] }, { finish: true }],
    alts: [{ steps: [{ move: 'Primite Drillbeam: Reveal', picks: ['Primite Dragon Ether Beryl', 'Elfnotes: Welcome Home'] }, { finish: true }], grade: 'suboptimal' }],
  },
  'gg-drill-04': {
    script: [step('bls', A.blsBanish)],
    match: {
      b: (h) => used(h, 'Infinite Impermanence') && neg(0)(h),
      c: (h) => used(h, 'Songs of the Dominators') && neg(0)(h),
    },
    extra: [{ id: 'pass', grade: 'wrong', text: 'Let it resolve.', why: 'Your Verdict of Anubis is banished.', match: res(0) }],
    solution: [{ move: 'Infinite Impermanence (Set)', picks: [BLS] }],
    illegalCards: ['a', 'd'],
    alts: [{ steps: [{ move: 'Songs of the Dominators (Set)' }], grade: 'optimal' }, { steps: [{ pass: true }], grade: 'wrong' }],
  },
  'gg-drill-05': {
    task: 'If you can, Drillbeam Magician of Dark Chaos this turn. Press Finish when you are done (or if you think it is impossible).',
    match: {
      a: (h) => used(h, 'Apophis the Serpent') && has(h.s, 1, 'banished', 'Magician of Dark Chaos - Black Chaos'),
      c: (h) => !has(h.s, 1, 'banished', 'Magician of Dark Chaos - Black Chaos'),
    },
    solution: [
      { move: 'Apophis the Serpent (Set)', picks: ['Main Monster Zone 1', /Defense/, 'Apophis the Swamp Deity'] },
      { move: 'Primite Drillbeam: Reveal', picks: ['Magician of Dark Chaos - Black Chaos'] },
      { finish: true },
    ],
    alts: [{ steps: [{ finish: true }], grade: 'wrong' }],
  },
  // ------------------------------------------------------------------------------------------ gated on opponent modules
  'gg-drill-02': {
    gate: () => (hasUnaffected('black-chaos') ? null : DROP_REASON['gg-drill-02']),
    task: 'Activate Primite Drillbeam (reveal Primite Lordly Lode) on the target it can actually reach, then press Finish.',
    match: {
      a: (h) => has(h.s, 1, 'banished', 'Mind Shuffle'),
      b: (h) => used(h, 'Primite Drillbeam') && has(h.s, 1, 'monsters', 'Black Chaos') && !has(h.s, 1, 'banished', 'Mind Shuffle'),
    },
    solution: [{ move: 'Primite Drillbeam: Reveal', picks: ['Primite Lordly Lode', 'Mind Shuffle'] }, { finish: true }],
    alts: [{ steps: [{ move: 'Primite Drillbeam: Reveal', picks: ['Primite Lordly Lode', 'Black Chaos'] }, { finish: true }], grade: 'wrong' }],
  },
  'gg-serpent-01': {
    gate: () => (hasUnaffected('black-chaos') && hasProtect('magician-of-dark-chaos-black-chaos') ? null : DROP_REASON['gg-serpent-01']),
    opts: { opp: { deck: ['skull-archfiend-of-chaos'] } },
    script: [step('ms', A.mindShuffleSearch)],
    task: 'Answer Mind Shuffle\'s search with your Set Dominus Purge: it is a Trap Card activation, so Divine Serpent Apophis\'s destroy triggers. Pick its target.',
    match: {
      a: (h) => used(h, 'Divine Serpent Apophis') && has(h.s, 1, 'gy', 'Magician of Dark Chaos - Black Chaos'),
      b: (h) => used(h, 'Divine Serpent Apophis') && has(h.s, 1, 'monsters', 'Magician of Dark Chaos - Black Chaos'),
    },
    fallback: { grade: 'wrong', why: 'Activate your Set Dominus Purge on the search, then aim Divine Serpent Apophis\'s destroy at Magician of Dark Chaos: it targets, so MoDC is affected, and MoDC is what protects their Spells/Traps.' },
    solution: [{ move: 'Dominus Purge (Set)', hold: true }, { move: 'Divine Serpent Apophis: A Trap Card', picks: ['Magician of Dark Chaos - Black Chaos'] }],
    alts: [
      { steps: [{ move: 'Dominus Purge (Set)', hold: true }, { move: 'Divine Serpent Apophis: A Trap Card', picks: ['Black Chaos'] }], grade: 'wrong' },
      { steps: [{ move: 'Dominus Purge (Set)', hold: true }, { move: 'Divine Serpent Apophis: A Trap Card', picks: ['Mind Shuffle'] }], grade: 'wrong' },
    ],
  },
  'gg-lethal-04': {
    gate: () => (hasUnaffected('black-chaos') ? null : DROP_REASON['gg-lethal-04']),
    opts: { opp: { hand: ['wanted-seeker-of-sinful-spoils'], deck: ['diabellstar-the-black-witch'] } },
    script: [step('wanted', A.wantedSearch)],
    match: { a: (h) => won(h.s), b: (h) => used(h, 'Dominus Purge') && !won(h.s) },
    solution: [{ move: 'Verdict of Anubis (Set)', picks: [/^Yes/] }],
    alts: [{ steps: [{ move: 'Dominus Purge (Set)' }], grade: 'reasonable' }],
  },
  // ------------------------------------------------------------------------------------------ Divine Serpent
  'gg-serpent-02': {
    script: [moveStep('attack', /Kewl Tune B2B attacks Divine Serpent Apophis/)],
    task: 'Kewl Tune B2B attacks Divine Serpent Apophis. Respond in the Battle Step (or pass).',
    match: {
      a: (h) => used(h, 'Apophis the Serpent') && has(h.s, 1, 'gy', 'Kewl Tune B2B'),
      c: (h) => usedNothing(h),
    },
    solution: [
      { move: 'Apophis the Serpent (Set)', hold: true },
      { move: 'Divine Serpent Apophis: A Trap Card', picks: ['Kewl Tune B2B', 'Main Monster Zone 1', /Defense/, 'Apophis the Swamp Deity'] },
    ],
    alts: [{ steps: [{ pass: true }], grade: 'suboptimal' }],
  },
  'gg-serpent-03': {
    script: [step('evenly', A.evenlyMatched)],
    match: {
      a: (h) => used(h, 'Verdict of Anubis') && neg(0)(h),
      b: (h) => res(0)(h),
    },
    solution: [{ move: 'Verdict of Anubis (Set)', picks: [/^Yes/] }],
    illegalCards: ['c'],
    alts: [{ steps: [{ pass: true, picks: [['Divine Serpent Apophis']] }], grade: 'wrong' }],
  },
  // ------------------------------------------------------------------------------------------ Inspector Boarder
  'gg-boarder-03': {
    task: 'Normal Summon Inspector Boarder if it is legal. Press Finish when done (or if you think you cannot).',
    match: { a: (h) => has(h.s, 0, 'monsters', 'Inspector Boarder'), b: (h) => !has(h.s, 0, 'monsters', 'Inspector Boarder') },
    solution: [{ move: 'Normal Summon Inspector Boarder' }, { finish: true }],
    alts: [{ steps: [{ finish: true }], grade: 'wrong' }],
  },
  'gg-boarder-04': {
    opts: { opp: { deck: ['elfnote-regina'] } },
    script: [step('lucina', A.lucinaSearch)],
    match: { a: (h) => used(h, ASH) && neg(0)(h), b: (h) => usedNothing(h) },
    solution: [{ move: 'Ash Blossom & Joyous Spring:' }],
    alts: [{ steps: [{ pass: true }], grade: 'wrong' }],
  },
  // ------------------------------------------------------------------------------------------ What to Set
  'gg-set-01': {
    task: 'Play your turn: Treasures → The Man with the Mark → Verdict, Set what fits, keep one card. Press Finish (or end your turn).',
    match: {
      a: (h) => kept(h, 'Songs of the Dominators'),
      b: (h) => kept(h, 'Dominus Purge'),
      c: (h) => kept(h, 'Dominus Impulse'),
      d: (h) => kept(h, 'Infinite Impermanence'),
    },
    fallback: { grade: 'suboptimal', why: 'Fill all five Spell & Trap Zones with the Traps that are expensive or impossible to use from the hand, and keep exactly one card.' },
    solution: [
      { move: 'Treasures of the Kings: Activate', picks: ['Apophis the Serpent'] },
      { move: 'Set Dominus Impulse' },
      { move: 'Temple of the Kings: You have 2+', picks: ['The Man with the Mark'] },
      { move: 'Normal Summon The Man with the Mark' },
      { move: 'The Man with the Mark: Normal/Special Summoned', picks: ['Verdict of Anubis', 'Add it to your hand'] },
      { move: 'Set Verdict of Anubis' },
      { move: 'Set Dominus Purge' },
      { move: 'Set Infinite Impermanence' },
      { finish: true },
    ],
  },
  'gg-set-02': {
    task: 'Start your turn with the two searches in the order you want. Press Finish when Treasures of the Kings is on the field.',
    match: {
      a: (h) => order(h, 'Terraforming', 'Treasures of the Kings'),
      b: (h) => order(h, 'Treasures of the Kings', 'Terraforming'),
      c: (h) => used(h, 'Treasures of the Kings') && !used(h, 'Terraforming'),
    },
    solution: [{ move: 'Terraforming:', picks: ['Treasures of the Kings'] }, { move: 'Treasures of the Kings: Activate', picks: ['Apophis the Serpent'] }, { finish: true }],
    alts: [{ steps: [{ move: 'Treasures of the Kings: Activate', picks: ['Apophis the Serpent'] }, { move: 'Terraforming:', picks: ['Treasures of the Kings'] }, { finish: true }], grade: 'suboptimal' }, { steps: [{ move: 'Treasures of the Kings: Activate', picks: ['Apophis the Serpent'] }, { finish: true }], grade: 'reasonable' }],
  },
  'gg-set-03': {
    task: 'Play your turn and choose your Normal Summon. Press Finish when your board is set.',
    match: {
      a: (h) => has(h.s, 0, 'monsters', 'The Man with the Mark') && (has(h.s, 0, 'hand', 'Verdict of Anubis') || has(h.s, 0, 'st', 'Verdict of Anubis')),
      b: (h) => has(h.s, 0, 'monsters', 'Inspector Boarder'),
    },
    solution: [
      { move: 'Treasures of the Kings: Activate', picks: ['Apophis the Serpent'] },
      { move: 'Set Solemn Warning' },
      { move: 'Temple of the Kings: You have 2+', picks: ['The Man with the Mark'] },
      { move: 'Normal Summon The Man with the Mark' },
      { move: 'The Man with the Mark: Normal/Special Summoned', picks: ['Verdict of Anubis', 'Add it to your hand'] },
      { move: 'Set Verdict of Anubis' },
      { finish: true },
    ],
    alts: [{ steps: [{ move: 'Normal Summon Inspector Boarder' }, { finish: true }], grade: 'reasonable' }],
  },
  'gg-set-04': {
    task: 'Take the first action of your Main Phase 1. Press Finish afterwards.',
    match: { a: (h) => used(h, 'Pot of Extravagance'), c: (h) => !used(h, 'Pot of Extravagance') },
    solution: [{ move: 'Pot of Extravagance:', picks: ['3 (draw 1)'] }, { finish: true }],
    alts: [{ steps: [{ move: 'Normal Summon Primite Dragon Ether Beryl' }, { finish: true }], grade: 'suboptimal' }],
  },
  // ------------------------------------------------------------------------------------------ Lethal
  'gg-lethal-01': {
    opts: { opp: { hand: ['harpies-feather-duster'] } },
    script: [moveStep('harpies', "Harpie's Feather Duster:")],
    match: { a: (h) => won(h.s), b: (h) => !won(h.s) },
    solution: [{ move: 'Verdict of Anubis (Set)', picks: [/^Yes/] }],
    alts: [{ steps: [{ pass: true }], grade: 'wrong' }],
  },
  'gg-lethal-02': {
    complete: 'result',
    task: 'Find lethal on the table. Press Finish if you think there is none.',
    match: { a: (h) => won(h.s) },
    fallback: { grade: 'wrong', why: 'No lethal: Drillbeam Black Luster Soldier (you control Normal Monsters, so no reveal), switch both Apophis monsters to Attack Position and attack directly: 1900 + 2300 = 4200.' },
    solution: [
      { move: 'Primite Drillbeam: Reveal', picks: [BLS] },
      { move: /Change Apophis the Serpent/ },
      { move: /Change Apophis the Swamp Deity/ },
      { move: 'Go to Battle Phase' },
      { move: 'Apophis the Serpent attacks directly' },
      { move: 'Apophis the Swamp Deity attacks directly' },
    ],
    alts: [{ steps: [{ finish: true }], grade: 'wrong' }],
  },
  'gg-lethal-03': {
    complete: 'result',
    task: 'Find lethal on the table. Press Finish if you think there is none.',
    match: { a: (h) => won(h.s), b: (h) => used(h, 'Pot of Prosperity') },
    fallback: { grade: 'wrong', why: 'Go straight to battle: 2800 + 1600 = 4400 direct damage.' },
    solution: [{ move: 'Go to Battle Phase' }, { move: 'Divine Serpent Apophis attacks directly' }, { move: 'Apophis the Serpent attacks directly' }],
    alts: [{ steps: [{ move: 'Pot of Prosperity:', picks: ['3', ['Divine Serpent Apophis', 'Evolzar Lars', 'Link Spider'], /./] }, { move: 'Go to Battle Phase' }, { move: 'Divine Serpent Apophis attacks directly' }, { move: 'Apophis the Serpent attacks directly' }, { finish: true }], grade: 'wrong' }],
  },
  'gg-lethal-05': {
    complete: 'result',
    task: 'Find lethal on the table. Press Finish if you think there is none.',
    match: { a: (h) => won(h.s) },
    fallback: { grade: 'wrong', why: 'Flip Apophis the Swamp Deity in Main Phase 1: Divine Serpent\'s trigger (a Trap Card was activated) targets and destroys Black Luster Soldier, then attack directly for 2800.' },
    solution: [
      { move: 'Apophis the Swamp Deity (Set)', hold: true },
      { move: 'Divine Serpent Apophis: A Trap Card', picks: [BLS, 'Main Monster Zone 1', /Attack/] },
      { move: 'Go to Battle Phase' },
      { move: 'Divine Serpent Apophis attacks directly' },
    ],
    alts: [{ steps: [{ finish: true }], grade: 'wrong' }],
  },
  // ------------------------------------------------------------------------------------------ Hold your fire / Songs / protection
  'gg-hold-01': {
    setup: (s) => { s.players[1].flags.extraDeckSummonsByTurn = { ...s.players[1].flags.extraDeckSummonsByTurn, [s.turn - 1]: 4 }; },
    task: 'Play your turn in the best order. Press Finish when your board is done. (Kewl Tune B2B\'s response to your monster effects is described, not simulated.)',
    match: {
      a: (h) => has(h.s, 0, 'monsters', 'Super Starslayer TY-PHON - Sky Crisis') && monsterEffectsBefore(h, 'Super Starslayer TY-PHON - Sky Crisis') === 0,
      b: (h) => has(h.s, 0, 'monsters', 'Super Starslayer TY-PHON - Sky Crisis') && monsterEffectsBefore(h, 'Super Starslayer TY-PHON - Sky Crisis') > 0,
      c: (h) => !has(h.s, 0, 'monsters', 'Super Starslayer TY-PHON - Sky Crisis'),
    },
    solution: [{ move: 'Normal Summon The Man with the Mark' }, { pass: true }, { move: /Xyz Summon using your highest-ATK monster/ }, { finish: true }],
    alts: [{ steps: [{ move: 'Normal Summon The Man with the Mark' }, { move: 'The Man with the Mark: Normal/Special Summoned', picks: ['Verdict of Anubis', 'Add it to your hand'] }, { move: /Xyz Summon using your highest-ATK monster/ }, { finish: true }], grade: 'suboptimal' }, { steps: [{ finish: true }], grade: 'reasonable' }],
  },
  'gg-songs-01': {
    opts: { opp: { extra: ['elfnote-june-pride'] } },
    script: [step('epp', A.eppLevelUp)],
    match: { a: (h) => used(h, 'Songs of the Dominators') && neg(0)(h) },
    extra: [{ id: 'pass', grade: 'wrong', text: 'Let it resolve.', why: 'June Pride arrives in the center zone.', match: res(0) }],
    solution: [{ move: 'Songs of the Dominators (Set)', picks: [/Dominus/] }],
    illegalCards: ['b', 'c'],
    alts: [{ steps: [{ pass: true }], grade: 'wrong' }],
  },
  'gg-songs-02': {
    opts: { opp: { deck: ['elfnote-tinia'] } },
    script: [step('june', A.junePride)],
    match: { b: (h) => used(h, 'Dominus Impulse') && neg(0)(h) },
    extra: [{ id: 'pass', grade: 'wrong', text: 'Let it resolve.', why: 'They reload the board with fresh Elfnotes.', match: res(0) }],
    solution: [{ move: 'Dominus Impulse (Set)' }],
    illegalCards: ['a'],
    alts: [{ steps: [{ pass: true }], grade: 'wrong' }],
  },
  'gg-protect-01': {
    script: [step('bc', A.blackChaosBanish)],
    match: {
      a: (h) => used(h, 'Artifact Lancea') && h.s.players[0].banished.length === 0,
      b: (h) => usedNothing(h) && h.s.players[0].banished.length > 0,
    },
    solution: [{ move: 'Artifact Lancea' }],
    illegalCards: ['c'],
    alts: [{ steps: [{ pass: true }], grade: 'wrong' }],
  },
};

function kept(h: History, name: string): boolean {
  const hand = namesIn(h.s, 0, 'hand');
  const candidates = ['Songs of the Dominators', 'Dominus Purge', 'Dominus Impulse', 'Infinite Impermanence'].filter((n) => hand.includes(n));
  return candidates.length === 1 && candidates[0] === name && h.s.players[0].stz.every(Boolean);
}
function order(h: History, first: string, second: string): boolean {
  const i = h.mine.findIndex((x) => x.name === first); const j = h.mine.findIndex((x) => x.name === second);
  return i >= 0 && j >= 0 && i < j;
}
/** Monster effects you activated before `name` was Summoned. */
function monsterEffectsBefore(h: History, name: string): number {
  const s = h.s;
  let n = 0;
  for (const e of s.events) {
    if (e.t === 'summon' && e.player === 0 && s.cards[e.uid]?.cardId === cardIdOf(name)) return n;
    if (e.t === 'activate' && e.player === 0 && e.cardType === 'monster' && !e.cardActivation) n++;
  }
  return n;
}

// =================================================================================================== decisions (no table)
/** Specs that are decisions rather than table positions: between-games siding, and engine-verified counts. */
const DECISIONS: Record<string, { verify?: () => string | null; board?: () => GameState; gate?: () => string | null }> = {
  'gg-side-01': {}, 'gg-side-02': {}, 'gg-side-03': {},
  'gg-verdict-06': {
    gate: () => (hasProtect('kewl-tune-loudness-war') ? null : DROP_REASON['gg-verdict-06']),
    board: () => verdict06().build(),
    verify: () => {
      const d = verdict06();
      const { s } = replay(d, [{ move: 'Verdict of Anubis (Set)', picks: [/^Yes/] }]);
      const gy = namesIn(s, 1, 'gy');
      if (!gy.includes("Harpie's Feather Duster")) return "Harpie's Feather Duster should be negated and destroyed";
      if (!gy.includes('Kewl Tune Loudness War')) return 'Loudness War should be destroyed';
      if (!has(s, 1, 'monsters', 'Kewl Tune B2B') || !has(s, 1, 'monsters', 'Kewl Tune Remix')) return 'B2B and Remix should survive (Loudness War protects the other Tuners)';
      if (lp(s, 1) !== 5000) return `no burn expected (LP ${lp(s, 1)})`;
      return null;
    },
  },
  'gg-boarder-02': {
    board: () => boarder02(),
    verify: () => {
      // The answer key says "1 more": prove it — the first monster effect is legal, the second is not.
      let s = boarder02();
      const remix = s.players[1].mmz.find((u) => u && s.cards[u].cardId === 'kewl-tune-remix')!;
      if (canActivate(s, remix, A.remixEffect, 1) !== null) return 'the first monster effect should be legal';
      s = apply(s, { type: 'activate', uid: remix, effectId: A.remixEffect.id });
      s = apply(s, { type: 'pass' }); s = apply(s, { type: 'pass' });
      const crackle = s.players[1].mmz.find((u) => u && s.cards[u].cardId === 'kewl-tune-crackle')!;
      const why = canActivate(s, crackle, { ...A.remixEffect, cardId: 'kewl-tune-crackle' }, 1);
      return why && /Inspector Boarder/.test(why) ? null : `the second monster effect should be blocked by Inspector Boarder (got: ${why})`;
    },
  },
};
function verdict06(): EngineDrill {
  const g = SPEC.get('gg-verdict-06')!;
  return gotchaDrill(g, { opts: { opp: { hand: ['harpies-feather-duster'] } }, script: [moveStep('harpies', "Harpie's Feather Duster:")], match: {}, solution: [] });
}
function boarder02(): GameState {
  const spec = SPEC.get('gg-boarder-02')!;
  const s = buildBoard(spec.board);
  const boarder = s.players[0].mmz.find((u) => u && s.cards[u].cardId === 'inspector-boarder')!;
  s.cards[boarder].counters = { p1: 1 };
  return s;
}

/** Why a spec cannot run on the engine (yet). Gated specs turn on by themselves once the card support lands. */
const DROP_REASON: Record<string, string> = {
  'gg-verdict-06': 'Needs Kewl Tune Loudness War\'s continuous protection of other Tuners (M2 opponent module).',
  'gg-drill-02': 'Needs Black Chaos\'s "unaffected while a Ritual Spell is in your GY" (M1 opponent module).',
  'gg-serpent-01': 'Needs Black Chaos\'s immunity and Magician of Dark Chaos\'s Spell/Trap protection (M1 opponent module).',
  'gg-serpent-04': 'Needs Titaniklad the Ash Dragon\'s timing-limited immunity (M7, a Lite deck).',
  'gg-serpent-05': 'Chaos Angel\'s protection depends on the Attributes of its Synchro Materials, which a prepared board cannot reproduce faithfully (M3 opponent module state).',
  'gg-boarder-01': 'A "which of these can they do?" question about their Synchro procedure through Kewl Tune Cue\'s hand-material clause: a question about the opponent\'s options, not a position you play.',
  'gg-lethal-04': 'Needs Black Chaos\'s immunity so that Verdict only destroys Diabellstar (M1 opponent module).',
};
const ALWAYS_DROPPED = ['gg-serpent-04', 'gg-serpent-05', 'gg-boarder-01'];

// =================================================================================================== puzzles
const SPEC = new Map(GOTCHA_SPECS.map((g) => [g.id, g]));
const BOOK: Record<GotchaSkill, BookSection> = {
  'purge-first-search': 'Dominus', songs: 'Dominus', 'impulse-vs-warning': 'Summon Negation', verdict: 'Verdict of Anubis', drillbeam: 'Drillbeam',
  'divine-serpent': 'Divine Serpent', 'boarder-count': 'Inspector Boarder', 'turn1-set': 'Opening Hands', lethal: 'Lethal', siding: 'Side Decking',
  'apophis-timing': 'Chains', 'hold-your-fire': 'Hold Your Fire', protection: 'Hold Your Fire',
};
const CATEGORY: Record<GotchaSkill, PuzzleCategory> = {
  'purge-first-search': 'search', songs: 'chain', 'impulse-vs-warning': 'summon-negation', verdict: 'chain', drillbeam: 'board-breaking', 'divine-serpent': 'board-breaking',
  'boarder-count': 'counting', 'turn1-set': 'opening-hand', lethal: 'lethal', siding: 'side-deck', 'apophis-timing': 'chain', 'hold-your-fire': 'bait-negate', protection: 'interruption-recovery',
};
const EXTRA_SKILLS: Partial<Record<GotchaSkill, SkillId[]>> = { verdict: ['chain-resolution'], 'impulse-vs-warning': ['chain-resolution'], 'purge-first-search': ['hand-trap-timing'], songs: ['chain-resolution'], 'turn1-set': ['going-first'], drillbeam: ['going-second'], siding: ['matchup-knowledge'] };

function base(g: GotchaSpec) {
  return {
    id: g.id, title: g.title, category: CATEGORY[g.skill], book: BOOK[g.skill], stars: (g.difficulty + 1) as 2 | 3 | 4, rating: 600 + g.difficulty * 250,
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

/** Specs not in the Gym, with the reason (always-dropped ones, and gated ones whose card support is missing). */
export const DROPPED_SPECS: Record<string, string> = {};
export const GOTCHA_PUZZLES: Puzzle[] = GOTCHA_SPECS.flatMap((g): Puzzle[] => {
  if (ALWAYS_DROPPED.includes(g.id)) { DROPPED_SPECS[g.id] = DROP_REASON[g.id]; return []; }
  // Written for the removed Odion deck: kept out of the Gym until the Stage 2 rewrite (docs/STAGE1_HANDOFF.md §8).
  const missing = [...boardMissingCards(g.board), ...missingCards(g.options.flatMap((o) => o.cards ?? []))];
  if (missing.length) { DROPPED_SPECS[g.id] = `Pending rewrite: uses cards no longer in the card pool (${[...new Set(missing)].join(', ')})`; return []; }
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
  return [];
});
export const gotchaEngine = (id: string): Eng | undefined => GOTCHA_ENGINE[id];
export { count };

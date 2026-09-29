/**
 * "Can I respond?" drills (JUDGE_BANK kind 'respond') on the engine: the board, plus the opponent's declared action put
 * on the table exactly as the rules have it (a Chain Link with the right card, location and tags, or a Summon waiting
 * for the Summon-negation window). Used to (1) let the learner try any response on the real table and (2) prove the
 * answer key in the tests: every candidate's `canActivate` must match the engine's legal moves, and `stopsIt` must match
 * the engine outcome.
 */
import '../engine';
import { legalMoves } from '../engine/legal';
import type { GameState } from '../engine/types';
import type { BoardSpec, JudgeRespondDrill } from '../content/types';
import { action, addNamed } from '../puzzles/actions';
import { buildBoard, cardIdOf, boardMissingCards, missingCards, type BuildOptions } from '../puzzles/board';
import { JUDGE_BANK } from '../content';
import { declared, drillAnswer, drillMove, history, settleDrill, type EngineDrill, type ScriptStep } from '../puzzles/drill';
import { A, moveStep, step, superPolyAction } from '../puzzles/oppActions';
import { isMultiPrompt } from '../engine/ai';

const J = {
  raggedRecords: action({ id: 'ragged-records', card: 'Ragged Records of Rites', kind: 'spell', from: ['hand'], tags: ['search'], label: 'Reveal "Light and Darkness Ritual": add 1 monster that mentions it from your Deck (Griffoh)', resolve: addNamed('Griffoh') }),
};

interface RespondEng {
  board?: (b: BoardSpec) => BoardSpec;
  opts?: BuildOptions;
  /** Returns the start state (may apply commands). */
  setup?: (s: GameState) => GameState;
  script?: ScriptStep[];
  /** Number of your priority windows to pass before the decision point (e.g. let a Ritual Spell resolve first). */
  passes?: number;
  /** "Stops it" read from the engine state (default: the declared activation, or the Summon, was negated). */
  stops?: (s: GameState) => boolean;
}
const onField = (s: GameState, p: 0 | 1, name: string) => [...s.players[p].mmz, ...s.emz].some((u) => !!u && s.cards[u].controller === p && s.cards[u].cardId === cardIdOf(name));
/** The monster that was Summoned (or attacked) is no longer on their field. */
const gone = (name: string) => (s: GameState) => !onField(s, 1, name);
/** The attack was stopped: the attacker left the field, or the attack was turned back on them (Magic Cylinder). */
const attackStopped = (name: string) => (s: GameState) => !onField(s, 1, name) || s.players[1].lp < 8000;
const BLS = 'Black Luster Soldier - Soldier of Light and Darkness';

export const RESPOND_ENGINE: Record<string, RespondEng> = {
  'jb-resp-01': { script: [step('ms', A.mindShuffleSearch)] },
  'jb-resp-02': { script: [step('griffoh', A.griffohSet)] },
  'jb-resp-03': { script: [moveStep('bc', /: Black Chaos$/)], stops: gone('Black Chaos') },
  'jb-resp-04': { script: [moveStep('bc', /: Black Chaos$/)], stops: gone('Black Chaos') },
  'jb-resp-05': { script: [moveStep('ns', 'Normal Summon Kewl Tune Cue'), moveStep('cue', /^Kewl Tune Cue: /)] },
  'jb-resp-06': { script: [step('reco', A.recoSearch)] },
  'jb-resp-07': { script: [step('ladr', A.ladr), moveStep('bls', new RegExp(`^${BLS}: Special Summoned`))], passes: 1 },
  'jb-resp-08': { script: [step('ladr', A.ladr)] },
  'jb-resp-09': { script: [moveStep('attack', 'Kewl Tune B2B attacks directly')], stops: attackStopped('Kewl Tune B2B') },
  'jb-resp-10': { script: [moveStep('attack', `${BLS} attacks directly`)], stops: attackStopped(BLS) },
  'jb-resp-11': { script: [step('welcome', A.welcomeHome)] },
  'jb-resp-12': { script: [moveStep('lucina', /: Elfnote Lucina$/)], stops: gone('Elfnote Lucina') },
  'jb-resp-13': { script: [step('aiwass', A.aiwassSearch)] },
  'jb-resp-14': { script: [step('branded', A.brandedFusion)] },
  'jb-resp-15': { script: [step('raye', A.rayeZero)] },
  'jb-resp-16': { script: [step('superpoly', superPolyAction('Fallen of Albaz', 'Gil Garth'))] },
  'jb-resp-17': { script: [moveStep('ms', 'Mind Shuffle (Set): Activate')] },
  'jb-resp-18': { script: [moveStep('dia', /: Diabellstar the Black Witch$/)], stops: gone('Diabellstar the Black Witch') },
  'jb-resp-19': { script: [moveStep('ns', 'Normal Summon Kewl Tune Reco')], stops: gone('Kewl Tune Reco') },
  'jb-resp-20': { script: [moveStep('ns', 'Normal Summon Kewl Tune Cue')], stops: gone('Kewl Tune Cue') },
  'jb-resp-21': { script: [step('epp', A.eppLevelUp)] },
  'jb-resp-22': { script: [step('rr', J.raggedRecords)] },
};
/** Respond drills the engine cannot set up faithfully (answer key checked as text only). None today. */
export const RESPOND_TEXT_ONLY: Record<string, string> = {};
// A drill whose board or candidates use a card the pool does not know is shown as text only (never crashes the app).
for (const q of JUDGE_BANK) {
  if (q.kind !== 'respond' || !RESPOND_ENGINE[q.id]) continue;
  const missing = [...boardMissingCards(q.board), ...missingCards(q.candidates.map((c) => c.card))];
  if (!missing.length) continue;
  delete RESPOND_ENGINE[q.id];
  RESPOND_TEXT_ONLY[q.id] = `Uses cards the card pool does not know (${[...new Set(missing)].join(', ')}).`;
}

/** The drill (try any response on the table). Null for text-only drills. */
export function respondDrill(q: JudgeRespondDrill): EngineDrill | null {
  const e = RESPOND_ENGINE[q.id];
  if (!e) return null;
  const board = e.board ? e.board(q.board) : q.board;
  return {
    id: q.id, title: 'Can I respond?', prompt: `Opponent: ${q.declared.action}`, task: 'Try any response on the table (or pass) and watch what the engine does.',
    build: () => { const s = buildBoard(board, e.opts); return e.setup ? e.setup(s) : s; },
    script: e.script, complete: 'halt', outcomes: [], solution: [],
  };
}
/** The decision point: the board settled, then the drill's preliminary passes (if any). */
function decisionPoint(q: JudgeRespondDrill, d: EngineDrill): GameState {
  let s = settleDrill(d.build(), d);
  for (let i = 0; i < (RESPOND_ENGINE[q.id]?.passes ?? 0); i++) if (s.window && s.window.player === 0) s = drillMove(s, { type: 'pass' }, d);
  return s;
}
export function respondStart(q: JudgeRespondDrill): GameState | null { const d = respondDrill(q); return d ? decisionPoint(q, d) : null; }

/** Legal moves of yours that activate `card` at the decision point. */
export function activationsOf(s: GameState, card: string) { return legalMoves(s, 0).filter((m) => m.kind === 'activate' && m.label.startsWith(card)); }

/** Engine verdict for one candidate: can it be activated, and does activating it stop the declared action? */
export function engineVerdict(q: JudgeRespondDrill, card: string): { canActivate: boolean; stopsIt: boolean } | null {
  const d = respondDrill(q);
  if (!d) return null;
  const s0 = decisionPoint(q, d);
  const moves = activationsOf(s0, card);
  if (!moves.length) return { canActivate: false, stopsIt: false };
  let s = drillMove(s0, moves[0].cmd, d);
  for (let i = 0; i < 20 && !s.result; i++) {
    if (s.pending && s.pending.prompt.player === 0) {
      const p = s.pending.prompt;
      // Aim at the card that acts when asked for a target; otherwise the first option.
      const pref = p.options.find((o) => o.label === q.declared.card) ?? p.options[0];
      s = drillAnswer(s, isMultiPrompt(p) ? [pref, ...p.options.filter((o) => o !== pref)].slice(0, Math.max(p.min, 1)).map((o) => o.value) : pref.value, d);
      continue;
    }
    if (s.window && s.window.player === 0) { s = drillMove(s, { type: 'pass' }, d); continue; }
    break;
  }
  const h = history(s);
  const summonName = q.declared.card ?? '';
  const custom = RESPOND_ENGINE[q.id]?.stops;
  const stopped = custom ? custom(s) : declared(h) === 'negated' || h.summonNegated.includes(summonName) || (!!q.declared.card && realLinkNegated(s, q.declared.card));
  return { canActivate: true, stopsIt: stopped };
}
function realLinkNegated(s: GameState, name: string): boolean {
  const id = cardIdOf(name);
  const act = s.events.filter((e) => e.t === 'activate' && e.player === 1 && s.cards[e.uid]?.cardId === id).map((e) => (e as { linkId: number }).linkId);
  return s.events.some((e) => e.t === 'resolve' && act.includes(e.linkId) && e.negated);
}

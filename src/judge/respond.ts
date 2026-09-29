/**
 * "Can I respond?" drills (JUDGE_BANK kind 'respond') on the engine: the board, plus the opponent's declared action put
 * on the table exactly as the rules have it (a Chain Link with the right card, location and tags, or a Summon waiting
 * for the Summon-negation window). Used to (1) let the learner try any response on the real table and (2) prove the
 * answer key in the tests: every candidate's `canActivate` must match the engine's legal moves, and `stopsIt` must match
 * the engine outcome.
 */
import '../engine';
import { apply, specialSummon } from '../engine/commands';
import { legalMoves } from '../engine/legal';
import { toGY, currentAtk, log } from '../engine/state';
import type { GameState } from '../engine/types';
import type { BoardSpec, JudgeRespondDrill } from '../content/types';
import { action, addNamed, logOnly, selfToGY } from '../puzzles/actions';
import { buildBoard, cardIdOf, boardMissingCards, missingCards, type BuildOptions } from '../puzzles/board';
import { JUDGE_BANK } from '../content';
import { declared, drillAnswer, drillMove, history, settleDrill, type EngineDrill, type ScriptStep } from '../puzzles/drill';
import { A, inherentSummon, moveStep, oppUid, step, superPolyAction, discardFiller } from '../puzzles/oppActions';
import { isMultiPrompt } from '../engine/ai';

const J = {
  raggedRecords: action({ id: 'ragged-records', card: 'Ragged Records of Rites', kind: 'spell', from: ['hand'], tags: ['search'], label: 'Reveal "Light and Darkness Ritual": add 1 monster that mentions it from your Deck (Griffoh)', resolve: addNamed('Griffoh') }),
  invocationSword: action({ id: 'invocation-sword', card: 'Invocation - "Sword"', kind: 'spell', from: ['hand'], tags: ['fusionSummon', 'specialSummon'], label: 'Fusion Summon 1 "Invoked" Fusion Monster (Invoked Sorath) using monsters from your field and face-up banishment', resolve: logOnly('Invoked Sorath is Fusion Summoned (not simulated in this drill)') }),
  zeroQuick: action({ id: 'zero-quick', card: 'Sky Striker Ace = Zero', kind: 'quick', from: ['field'], tags: ['specialSummon', 'ssFromDeck', 'ssFromGY', 'destroy'], label: '(Quick Effect) Tribute this card (cost): Special Summon Sky Striker Ace - Raye and Roze from your Deck/GY, then destroy 1 card', activate: selfToGY, resolve: logOnly('Raye and Roze are Special Summoned (not simulated in this drill)') }),
  hallowedAzamina: action({ id: 'hallowed-azamina', card: 'The Hallowed Azamina', kind: 'spell', from: ['hand'], tags: ['specialSummon', 'fusionSummon'], label: 'Send "Deception of the Sinful Spoils" (cost): Special Summon Azamina Ilia Silvia from your Extra Deck (treated as a Fusion Summon)', activate: (ctx) => { const u = ctx.s.players[1].stz.find((x) => x && ctx.s.cards[x].cardId === cardIdOf('Deception of the Sinful Spoils')); if (u) toGY(ctx.s, u, { byPlayer: 1 }); }, resolve: logOnly('Azamina Ilia Silvia is Special Summoned (not simulated in this drill)') }),
  kewlTuneSynchro: action({ id: 'kewl-tune-synchro', card: 'Kewl Tune Synchro', kind: 'spell', from: ['hand'], tags: ['search', 'synchroSummon'], label: 'Add 1 "Kewl Tune" card from your Deck (Kewl Tune Mix), then you can Synchro Summon', resolve: addNamed('Kewl Tune Mix') }),
  /** Damage Step, before damage calculation: an ATK-changing Quick-Play Spell (sent card: a monster, so your Traps may respond). */
  dropletDamage: action({
    id: 'droplet-damage-step', card: 'Forbidden Droplet', kind: 'spell', from: ['hand'], speed: 2, damageStep: true, tags: [],
    label: 'Send 1 other card from your hand to the GY (a monster card); choose 1 Effect Monster your opponent controls (The Man with the Mark): until the end of this turn its ATK is halved, also its effects are negated',
    activate: discardFiller,
    resolve: (ctx) => {
      const s = ctx.s;
      const man = s.players[0].mmz.find((u) => u && s.cards[u].cardId === 'the-man-with-the-mark');
      if (!man) return;
      const half = Math.floor(currentAtk(s, man) / 2);
      s.cards[man].atkMod -= half;
      s.cards[man].negated = 'turn';
      log(s, `The Man with the Mark: ATK halved (−${half}) and effects negated until the end of the turn`);
    },
  }),
  reginaHand: action({ id: 'regina-hand', card: 'Elfnote Regina', kind: 'quick', from: ['hand'], tags: ['specialSummon'], label: '(Quick Effect, in hand) Send 1 other "Elfnote" card from your face-up field to the GY (cost): Special Summon this card', activate: (ctx) => { const u = oppUid(ctx.s, 'Elfnote Lucina', 'hand') ?? ctx.s.players[1].mmz.find((x) => x && ctx.s.cards[x].cardId === 'elfnote-lucina'); if (u) toGY(ctx.s, u, { byPlayer: 1 }); }, resolve: (ctx) => { specialSummon(ctx, ctx.card.uid, { position: 'attack' }); } }),
};

interface RespondEng {
  board?: (b: BoardSpec) => BoardSpec;
  opts?: BuildOptions;
  /** Returns the start state (may apply commands). */
  setup?: (s: GameState) => GameState;
  script?: ScriptStep[];
}
const discardOne = (s: GameState) => { const u = s.players[1].hand.find((x) => s.cards[x].cardId === 'gemini-elf'); if (u) toGY(s, u, { byPlayer: 1 }); };
const mut = (f: (s: GameState) => void) => (s: GameState) => { f(s); return s; };

export const RESPOND_ENGINE: Record<string, RespondEng> = {
  'jb-resp-01': { opts: { opp: { hand: ['ragged-records-of-rites'], deck: ['griffoh'] } }, script: [step('rr', J.raggedRecords)] },
  'jb-resp-02': { opts: { opp: { deck: ['skull-archfiend-of-chaos'] } }, script: [step('ms', A.mindShuffleSearch)] },
  'jb-resp-03': { setup: mut((s) => inherentSummon(s, 'Black Chaos', (st) => { const u = oppUid(st, 'Black Luster Soldier - Soldier of Light and Darkness', 'hand'); if (u) toGY(st, u); }, 'black-chaos-procedure', 'Opponent: Special Summon Black Chaos by its own procedure. No Chain is started.')) },
  'jb-resp-04': { opts: { opp: { deck: ['kewl-tune-reco'] } }, script: [step('cue', A.cueSummon)] },
  'jb-resp-05': { opts: { opp: { hand: ['super-polymerization'] } }, script: [step('superpoly', superPolyAction('Fallen of Albaz', 'Gil Garth'))] },
  'jb-resp-06': { opts: { opp: { hand: ['invocation-sword'] } }, script: [step('sword', J.invocationSword)] },
  'jb-resp-07': { setup: mut((s) => { s.window = { kind: 'quick', player: 1, passes: 0 }; }), script: [step('zero', J.zeroQuick)] },
  'jb-resp-08': { opts: { opp: { hand: ['harpies-feather-duster'] } }, script: [moveStep('harpies', "Harpie's Feather Duster:")] },
  'jb-resp-09': { script: [step('evenly', A.evenlyMatched)] },
  'jb-resp-10': { opts: { opp: { hand: ['branded-fusion'], deck: ['fallen-of-albaz'], extra: ['albion-the-branded-dragon'] } }, script: [step('branded', A.brandedFusion)] },
  'jb-resp-11': { opts: { opp: { deck: ['branded-fusion'] } }, script: [step('aluber', A.aluberSearch)] },
  'jb-resp-12': { opts: { opp: { deck: ['emi-blitzclique'] } }, script: [step('coulomb', A.coulomb)] },
  'jb-resp-13': {
    board: (b) => ({ ...b, opp: { ...b.opp, monsters: [{ card: 'Aiwass, Divine Spirit of the Law', zone: 'M3', position: 'atk', summonedBy: 'special', summonedThisTurn: true }] } }),
    opts: { opp: { deck: ['aleister-the-reminiscent'] } }, script: [step('aiwass', A.aiwassSearch)],
  },
  'jb-resp-14': {
    // Their Diabellstar attacks your The Man with the Mark; in the Damage Step (turn player first) they activate the Spell.
    opts: { opp: { hand: ['forbidden-droplet'] } },
    setup: (s) => {
      const dia = s.players[1].mmz.find((u) => u && s.cards[u].cardId === 'diabellstar-the-black-witch')!;
      const man = s.players[0].mmz.find((u) => u && s.cards[u].cardId === 'the-man-with-the-mark')!;
      let t = apply(s, { type: 'attack', uid: dia, target: man });
      t = apply(t, { type: 'pass' }); // you pass in the Battle Step
      // Both passed: the Damage Step starts. The engine only opens its window when someone holds a legal activation, and
      // a scripted action is not a listed move, so the window is opened here (turn player first) exactly as the engine does.
      if (t.battle) { t.battle.stage = 'damage'; t.battle.dsOffered = true; t.window = { kind: 'attack', player: 1, passes: 0 }; log(t, 'Damage Step (before damage calculation)'); }
      return t;
    },
    script: [step('droplet', J.dropletDamage, (s) => s.battle?.stage === 'damage')],
  },
  'jb-resp-15': {
    opts: { opp: { hand: [] } },
    board: (b) => ({ ...b, opp: { ...b.opp, spellTraps: [{ card: 'Solemn Judgment', zone: 'S3', faceUp: false }] } }),
    setup: (s) => {
      const serpent = s.players[0].stz.find((u) => u && s.cards[u].cardId === 'apophis-the-serpent')!;
      s.window = { kind: 'quick', player: 0, passes: 0 };
      return apply(s, { type: 'activate', uid: serpent, effectId: 'apophis-serpent-activate' });
    },
    script: [moveStep('judgment', 'Solemn Judgment (Set)')],
  },
  'jb-resp-16': { opts: { opp: { hand: ['elfnote-lucina'] } }, setup: mut((s) => inherentSummon(s, 'Elfnote Lucina', () => {}, 'lucina-procedure', 'Opponent: Special Summon Elfnote Lucina from the hand to the center zone by its own procedure. No Chain is started.', 2)) },
  'jb-resp-17': { opts: { opp: { hand: ['elfnote-regina'] } }, script: [step('regina', J.reginaHand)] },
  'jb-resp-18': { opts: { opp: { deck: ['elfnote-tinia'] } }, script: [step('june', A.junePride)] },
  'jb-resp-19': { opts: { opp: { extra: ['elfnote-june-pride'] } }, script: [step('epp', A.eppLevelUp)] },
  'jb-resp-21': { opts: { opp: { hand: ['the-hallowed-azamina'] } }, script: [step('azamina', J.hallowedAzamina)] },
  'jb-resp-22': { setup: mut((s) => inherentSummon(s, 'Diabellstar the Black Witch', discardOne, 'diabellstar-procedure', 'Opponent: Special Summon Diabellstar the Black Witch from the hand by sending 1 card from the hand to the GY (its own procedure). No Chain is started.')) },
  'jb-resp-23': { opts: { opp: { hand: ['kewl-tune-synchro'], deck: ['kewl-tune-mix'] } }, script: [step('kts', J.kewlTuneSynchro)] },
  'jb-resp-24': {
    setup: mut((s) => inherentSummon(s, 'Mitsurugi no Miko, Wousu', (st) => {
      const ara = oppUid(st, 'Mitsurugi no Mikoto, Aramasa', 'hand'); if (ara) toGY(st, ara, { byPlayer: 1, asMaterial: 'tribute' });
      const dsa = st.players[0].mmz.find((u) => u && st.cards[u].cardId === 'divine-serpent-apophis'); if (dsa) toGY(st, dsa, { byPlayer: 1, asMaterial: 'tribute' });
    }, 'wousu-procedure', 'Opponent: Special Summon Mitsurugi no Miko, Wousu by Tributing Aramasa from their hand and your Divine Serpent Apophis (its own procedure). No Chain is started.')),
  },
  'jb-resp-25': { script: [step('ladr', A.ladr)] },
};
/** Respond drills the engine cannot set up faithfully (answer key checked as text only). */
export const RESPOND_TEXT_ONLY: Record<string, string> = {
  'jb-resp-20': 'A three-link Mitsurugi chain (Prayers → your Impulse → Great Purification) is not set up in the engine.',
};
// Drills written for the removed Odion deck (their board or candidates use cards no longer in the pool) are text-only
// until the Stage 2 rewrite (docs/STAGE1_HANDOFF.md §8).
for (const q of JUDGE_BANK) {
  if (q.kind !== 'respond' || !RESPOND_ENGINE[q.id]) continue;
  const missing = [...boardMissingCards(q.board), ...missingCards(q.candidates.map((c) => c.card))];
  if (!missing.length) continue;
  delete RESPOND_ENGINE[q.id];
  RESPOND_TEXT_ONLY[q.id] = `Pending rewrite: uses cards no longer in the card pool (${[...new Set(missing)].join(', ')}).`;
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
export function respondStart(q: JudgeRespondDrill): GameState | null { const d = respondDrill(q); return d ? settleDrill(d.build(), d) : null; }

/** Legal moves of yours that activate `card` at the decision point. */
export function activationsOf(s: GameState, card: string) { return legalMoves(s, 0).filter((m) => m.kind === 'activate' && m.label.startsWith(card)); }

/** Engine verdict for one candidate: can it be activated, and does activating it stop the declared action? */
export function engineVerdict(q: JudgeRespondDrill, card: string): { canActivate: boolean; stopsIt: boolean } | null {
  const d = respondDrill(q);
  if (!d) return null;
  const s0 = settleDrill(d.build(), d);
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
  const stopped = declared(h) === 'negated' || h.summonNegated.includes(summonName) || (!!q.declared.card && realLinkNegated(s, q.declared.card));
  return { canActivate: true, stopsIt: stopped };
}
function realLinkNegated(s: GameState, name: string): boolean {
  const id = cardIdOf(name);
  const act = s.events.filter((e) => e.t === 'activate' && e.player === 1 && s.cards[e.uid]?.cardId === id).map((e) => (e as { linkId: number }).linkId);
  return s.events.some((e) => e.t === 'resolve' && act.includes(e.linkId) && e.negated);
}

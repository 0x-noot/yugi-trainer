/**
 * Lite AI framework: `createLiteAI(spec)` → `AI` (decide(state, player) → Command).
 *
 * A Lite deck supplies ordered Main Phase rules (its typical going-first line / going-second breakers), its own
 * response rules, prompt answers and card values; the framework adds the generic parts: trigger windows, hand-trap
 * heuristics (Ash / Dominus / Imperm / Veiler / Belle / Ogre / Droll / Mulcharmy / Solemns / Called by the Grave),
 * prompt answering, Setting, battle, and a per-phase action budget. Deterministic: no randomness, no search; every
 * decision is a function of the state only (so replays reproduce games exactly).
 *
 * Versus Primite Traps (../primite.ts): threats are Primite Traps' cards (a Defense-Position Bagooska, Swords of
 * Revealing Light, AA-ZEUS, Eldlich, Castel, Lordly Lode…) and its Set cards; no own monster effect is fed into the
 * Bagooska lock; attacks never walk into a lethal Magic Cylinder and the smallest monster attacks first into live Set
 * cards; side Counter Traps answer Torrential Tribute, Dark Ruler No More, Primite Drillbeam and the like.
 */
import { getCard, isExtraDeckCard } from '../../cards';
import type { Command, GameState, PlayerId, Prompt, PromptOption, ChainLink } from '../../engine/types';
import { legalMoves, type LegalMove } from '../../engine/legal';
import { answerCmd, defaultAnswer, isMultiPrompt, validAnswer, type AI } from '../../engine/ai';
import { isOpen } from '../../engine/commands';
import { cannotBeDestroyed } from '../../engine/continuous';
import {
  currentAtk, currentDef, fieldMonsters, faceUpMonsters, allFieldCards, other, isOnField, inMonsterZone, currentName, controlsNoCards, spellTrapsControlled,
} from '../../engine/state';
import { cardThreat, linkThreat as primiteLinkThreat, withoutLocked, attackRisk, P } from '../primite';

export interface LiteCtx {
  s: GameState;
  p: PlayerId;
  opp: PlayerId;
  moves: LegalMove[];
  /** The opponent has a board worth breaking (going second / later turns). */
  breaking: boolean;
  /** Top Chain Link if it belongs to the opponent. */
  oppLink?: ChainLink;
}
export type Rule = (c: LiteCtx) => LegalMove | Command | null | undefined | false;
export type Answer = (s: GameState, p: PlayerId, pr: Prompt) => unknown;

export interface LiteSpec {
  aiId: string;
  /** Main Phase plays in priority order (the first rule that returns a move wins). */
  main: Rule[];
  /** Deck-specific responses in windows (before the generic hand-trap heuristics). */
  respond?: Rule[];
  /** Prompt answers keyed by title prefix (return undefined to fall back to the generic answerer). */
  answers?: Record<string, Answer>;
  /** Decline this optional trigger? */
  declineTrigger?: (s: GameState, p: PlayerId, effectId: string) => boolean;
  /** Card ids to Set in Main Phase 2 / before ending (in this order). */
  setIds: string[];
  /** Card values (keep high, discard/Tribute low). */
  value: Record<string, number>;
  /** Preferred Summon / Fusion / Ritual / search targets (card ids, best first). */
  prefer: string[];
  /** May this deck activate Dominus Impulse / Purge from the hand (its own monsters are unaffected by the drawback)? */
  dominusFromHand?: { impulse?: boolean; purge?: boolean };
  /** Normal Summon these (if nothing else did) — beaters. */
  beaters?: string[];
}

// ------------------------------------------------------------------------------------------------ move helpers
export const byEffect = (id: string, pred?: (m: LegalMove, c: LiteCtx) => boolean): Rule => (c) => c.moves.find((m) => m.effect?.id === id && (!pred || pred(m, c)));
export const byLabel = (re: RegExp): Rule => (c) => c.moves.find((m) => re.test(m.label));
export const normalSummon = (cardId: string): Rule => (c) => c.moves.find((m) => m.kind === 'summon' && m.cmd.type === 'normalSummon' && c.s.cards[m.uid!]?.cardId === cardId);
export const extraSummon = (cardId: string, kind?: 'link' | 'synchro' | 'xyz'): Rule => (c) => c.moves.find((m) => (m.kind === 'link' || m.kind === 'synchro' || m.kind === 'xyz') && (!kind || m.kind === kind) && c.s.cards[m.uid!]?.cardId === cardId);
export const procedure = (procId: string): Rule => (c) => c.moves.find((m) => m.kind === 'procedure' && (m.cmd as { procId: string }).procId === procId);
export const when = (cond: (c: LiteCtx) => boolean, r: Rule): Rule => (c) => (cond(c) ? r(c) : null);
export const firstOf = (...rs: Rule[]): Rule => (c) => { for (const r of rs) { const m = r(c); if (m) return m; } return null; };
export const inHand = (s: GameState, p: PlayerId, id: string) => s.players[p].hand.some((u) => s.cards[u].cardId === id);
export const onField = (s: GameState, p: PlayerId, id: string) => allFieldCards(s, p).some((c) => c.cardId === id && c.faceUp);
export const inGY = (s: GameState, p: PlayerId, id: string) => s.players[p].gy.some((u) => s.cards[u].cardId === id);
const toCmd = (x: LegalMove | Command): Command => ('cmd' in x ? x.cmd : x);

// ------------------------------------------------------------------------------------------------ threat model (vs Primite Traps and in general)
/** Opposing cards that are not Primite Traps cards (generic staples, a mirror); Primite Traps' come from ../primite. */
const THREAT: Record<string, number> = {
  'super-starslayer-ty-phon-sky-crisis': 80, 'sp-little-knight': 64,
};
/** How much we want this opponent card gone (higher first). Face-down Spells/Traps are prime targets. */
export function threat(s: GameState, uid: string): number {
  const c = s.cards[uid];
  if (!c) return 0;
  if (!c.faceUp && (c.loc.zone === 'stz' || c.loc.zone === 'field')) return 76;
  const base = cardThreat(s, uid) ?? THREAT[c.cardId];
  if (base !== undefined) return base;
  if (inMonsterZone(c)) return Math.min(60, 20 + Math.floor(currentAtk(s, uid) / 100));
  return 30;
}
export function bestTargets(s: GameState, uids: string[], by: PlayerId, kind: 'destroy' | 'banish' | 'other' = 'other'): string[] {
  const ok = (u: string) => { const c = s.cards[u]; if (!c) return false; if (kind === 'destroy' && isOnField(c) && cannotBeDestroyed(s, c, 'effect', { player: by, activated: true, targets: true })) return false; return true; };
  return [...uids].sort((a, b) => (ok(b) ? 1 : 0) - (ok(a) ? 1 : 0) || threat(s, b) - threat(s, a));
}
/** Opponent cards this player's effect could actually destroy (Eldlich after its GY return and an Attack-Position Bagooska cannot be). */
export function killable(s: GameState, p: PlayerId, filter?: (uid: string) => boolean): string[] {
  return allFieldCards(s, other(p)).map((c) => c.uid).filter((u) => (!filter || filter(u)) && !cannotBeDestroyed(s, s.cards[u], 'effect', { player: p, activated: true, targets: true }));
}
/** Does the opponent have a board worth breaking? */
export function oppBoard(s: GameState, p: PlayerId): boolean { return allFieldCards(s, other(p)).length > 0; }

// ------------------------------------------------------------------------------------------------ prompt answering
const isTargetTitle = (t: string) => /destroy|banish|negate|target|take control|Tribute which monster your opponent|return .* to the hand/i.test(t);
const isCostTitle = (t: string) => /discard|\(cost\)|Tribute|send which|shuffle which|return which other/i.test(t);
function ownerOf(s: GameState, o: PromptOption): PlayerId | null { const u = o.uid ?? (typeof o.value === 'string' ? o.value : undefined); const c = u ? s.cards[u] : undefined; return c ? (isOnField(c) ? c.controller : c.owner) : null; }
function cardIdOf(s: GameState, o: PromptOption): string | null { const u = o.uid ?? (typeof o.value === 'string' ? o.value : undefined); return u && s.cards[u] ? s.cards[u].cardId : null; }

export function genericAnswer(spec: LiteSpec, s: GameState, p: PlayerId, pr: Prompt): unknown {
  const opts = pr.options;
  const multi = isMultiPrompt(pr);
  const val = (o: PromptOption) => { const id = cardIdOf(s, o); return id ? spec.value[id] ?? 50 : 50; };
  const pref = (o: PromptOption) => { const id = cardIdOf(s, o) ?? (o.value && typeof o.value === 'object' && 'f' in (o.value as object) ? s.cards[(o.value as { f: string }).f]?.cardId : undefined) ?? (o.value && typeof o.value === 'object' && 'r' in (o.value as object) ? s.cards[(o.value as { r: string }).r]?.cardId : undefined); const i = id ? spec.prefer.indexOf(id) : -1; return i < 0 ? 999 : i; };
  if (multi) {
    const want = Math.max(pr.min, 0);
    if (isTargetTitle(pr.title)) {
      const oppOpts = opts.filter((o) => ownerOf(s, o) === other(p));
      const ranked = bestTargets(s, oppOpts.map((o) => o.uid ?? (o.value as string)), p, /destroy/i.test(pr.title) ? 'destroy' : /banish/i.test(pr.title) ? 'banish' : 'other');
      const pick = ranked.slice(0, pr.max);
      if (pick.length >= want) return pick;
      return [...pick, ...opts.map((o) => o.value as string).filter((v) => !pick.includes(v))].slice(0, Math.max(want, pick.length));
    }
    if (/Special Summon/i.test(pr.title)) return opts.slice().sort((a, b) => pref(a) - pref(b) || val(b) - val(a)).slice(0, pr.max).map((o) => o.value);
    const sorted = opts.slice().sort((a, b) => (isCostTitle(pr.title) ? val(a) - val(b) : pref(a) - pref(b) || val(b) - val(a)));
    return sorted.slice(0, Math.max(want, 1)).map((o) => o.value);
  }
  const real = opts.filter((o) => o.value !== null && o.value !== false);
  if (!real.length) return opts[0].value;
  if (opts.every((o) => typeof o.value === 'boolean')) return true;
  // plans (Fusion { f, m } / Ritual { r, t })
  if (real[0].value && typeof real[0].value === 'object' && ('f' in (real[0].value as object) || 'r' in (real[0].value as object))) {
    return real.slice().sort((a, b) => pref(a) - pref(b) || planCost(spec, s, p, a.value) - planCost(spec, s, p, b.value))[0].value;
  }
  // zones / positions / misc
  if (real[0].value && typeof real[0].value === 'object' && 'zone' in (real[0].value as object)) return real[0].value;
  if (real.some((o) => o.value === 'attack')) return 'attack';
  const withCards = real.filter((o) => cardIdOf(s, o));
  if (!withCards.length) return real[0].value;
  if (isTargetTitle(pr.title) && !isCostTitle(pr.title)) {
    const opp = withCards.filter((o) => ownerOf(s, o) === other(p));
    if (opp.length) {
      const ranked = bestTargets(s, opp.map((o) => (o.uid ?? o.value) as string), p, /destroy/i.test(pr.title) ? 'destroy' : 'other');
      return opp.find((o) => (o.uid ?? o.value) === ranked[0])!.value;
    }
    // Only our own cards: the least harmful one (GY junk before anything on the field).
    const onF = (o: PromptOption) => { const c = s.cards[(o.uid ?? o.value) as string]; return c && isOnField(c) ? 1 : 0; };
    return withCards.slice().sort((a, b) => onF(a) - onF(b) || val(a) - val(b))[0].value;
  }
  if (isCostTitle(pr.title)) return withCards.slice().sort((a, b) => val(a) - val(b))[0].value;
  return withCards.slice().sort((a, b) => pref(a) - pref(b) || val(b) - val(a))[0].value;
}
/**
 * Answer a Fusion-plan prompt: the first preferred Fusion Monster that has a plan, using its cheapest material set
 * (opponent's monsters and cards from the Deck/GY first). Undefined if no preferred Fusion Monster is offered.
 */
export function planByPref(ids: string[], value: Record<string, number> = {}): Answer {
  return (s, p, pr) => {
    const spec = { value } as LiteSpec;
    for (const id of ids) {
      const opts = pr.options.filter((o) => o.value && typeof o.value === 'object' && s.cards[(o.value as { f: string }).f]?.cardId === id);
      if (opts.length) return opts.sort((a, b) => planCost(spec, s, p, a.value) - planCost(spec, s, p, b.value))[0].value;
    }
    return undefined;
  };
}
function planCost(spec: LiteSpec, s: GameState, p: PlayerId, v: unknown): number {
  const mats = (v as { m?: string[]; t?: string[] }).m ?? (v as { t?: string[] }).t ?? [];
  // Using the opponent's monsters is a bonus; using our own valuable cards is a cost.
  return mats.reduce((a, u) => { const c = s.cards[u]; if (!c) return a; if ((isOnField(c) ? c.controller : c.owner) !== p) return a - 40; return a + (spec.value[c.cardId] ?? 50) / (c.loc.zone === 'deck' || c.loc.zone === 'gy' || c.loc.zone === 'banished' ? 4 : 1); }, 0);
}

// ------------------------------------------------------------------------------------------------ generic responses
/** Summons of Primite Traps worth a side Counter Trap (the lock, the wipes, the 3000+ bosses). */
const THREAT_SUMMONS: string[] = [P.BAGOOSKA, P.ZEUS, P.ARC_REBELLION, P.ABSOLUTE, 'super-starslayer-ty-phon-sky-crisis'];
function genericResponse(spec: LiteSpec, c: LiteCtx): LegalMove | undefined {
  const { s, p, moves } = c;
  const find = (id: string, pred?: (m: LegalMove) => boolean) => moves.find((m) => m.effect?.id === id && (!pred || pred(m)));
  const w = s.window!;
  if (w.kind === 'summon') {
    const sm = s.summoning;
    if (sm && sm.player !== p && sm.uids.some((u) => THREAT_SUMMONS.includes(s.cards[u]?.cardId))) {
      return find('solemn-strike') ?? find('solemn-judgment') ?? (s.players[p].lp > 3000 ? find('solemn-warning') : undefined);
    }
    return undefined;
  }
  const l = c.oppLink;
  if (l) {
    const tags = l.tags;
    const fromHandTrap = l.monsterEffect && l.fromZone === 'hand';
    // A hand trap stopped our play: Called by the Grave on it.
    if (fromHandTrap && s.chain.some((x) => x.controller === p) && s.cards[l.uid]?.loc.zone === 'gy') { const m = find('called-by'); if (m) return m; }
    if (tags.includes('search') || tags.includes('ssFromDeck') || tags.includes('sendDeckToGY')) { const m = find('ash'); if (m) return m; }
    if (tags.includes('search')) { const m = find('dominus-purge', (x) => s.cards[x.uid!].loc.zone !== 'hand' || !!spec.dominusFromHand?.purge); if (m) return m; }
    if (tags.includes('specialSummon')) {
      const m = find('dominus-impulse', (x) => s.cards[x.uid!].loc.zone !== 'hand' || !!spec.dominusFromHand?.impulse) ?? find('solemn-strike');
      if (m) return m;
    }
    if (tags.includes('gyToHand') || tags.includes('ssFromGY') || tags.includes('banishFromGY')) { const m = find('ghost-belle'); if (m) return m; }
    if (l.monsterEffect && (l.fromZone === 'mmz' || l.fromZone === 'emz') && s.cards[l.uid] && inMonsterZone(s.cards[l.uid])) {
      const m = find('imperm') ?? find('veiler') ?? find('ghost-ogre');
      if (m) return m;
    }
    const lc = s.cards[l.uid];
    if (!l.monsterEffect && lc && isOnField(lc) && !l.cardActivation) { const m = find('ghost-ogre'); if (m && threat(s, l.uid) >= 60) return m; }
    // Side Counter Traps on the activations that wreck the board (Torrential Tribute, Storming Mirror Force, Dark Ruler No More, Drillbeam…).
    const lt = primiteLinkThreat(l) ?? threat(s, l.uid);
    if (l.cardType === 'trap' && l.cardActivation) { const m = find('solemn-accusation') ?? find('solemn-judgment', () => s.players[p].lp > 3000); if (m && (lt >= 55 || l.tags.includes('negate'))) return m; }
    if (l.cardType === 'spell' && l.cardActivation && lt >= 80) { const m = find('solemn-accusation') ?? find('solemn-judgment', () => s.players[p].lp > 3000); if (m) return m; }
    return undefined;
  }
  if (w.kind === 'quick' && s.turnPlayer !== p) {
    if ((s.phase === 'main1') && controlsNoCards(s, p)) { const m = find('fuwalos') ?? find('purulia') ?? find('meowls'); if (m) return m; }
    const d = find('droll'); if (d) return d;
    const em = find('evenly-matched'); if (em) return em;
  }
  if (w.kind === 'quick' || w.kind === 'attack') { const em = find('evenly-matched'); if (em) return em; }
  return undefined;
}

// ------------------------------------------------------------------------------------------------ battle
function bestAttack(_spec: LiteSpec, s: GameState, p: PlayerId, moves: LegalMove[]): LegalMove | undefined {
  // Live Set cards (Storming Mirror Force, Magic Cylinder): never into a lethal Cylinder; the least valuable monster first.
  // On-field worth (spec.value is a hand/cost value): its ATK, more for an Extra Deck monster (it cannot be re-drawn).
  const value = (u: string) => currentAtk(s, u) / 100 + (isExtraDeckCard(getCard(s.cards[u].cardId)) ? 15 : 0);
  const risk = (m: LegalMove) => attackRisk(s, p, m.uid!, (m.cmd as { target: string | null }).target, value);
  const attacks = moves.filter((m) => m.kind === 'attack' && risk(m) !== -Infinity);
  if (!attacks.length) return undefined;
  const direct = attacks.filter((m) => (m.cmd as { target: string | null }).target === null).sort((a, b) => risk(b) - risk(a) || currentAtk(s, b.uid!) - currentAtk(s, a.uid!))[0];
  if (direct) return direct;
  let best: { m: LegalMove; score: number } | undefined;
  for (const m of attacks) {
    const t = (m.cmd as { target: string }).target;
    const tc = s.cards[t];
    const atk = currentAtk(s, m.uid!);
    const known = tc.faceUp;
    const tv = !known ? 1500 : tc.position === 'attack' ? currentAtk(s, t) : currentDef(s, t);
    if (atk <= tv) continue;
    const score = threat(s, t) + (tc.position === 'attack' ? (atk - tv) / 100 : 0) - (known ? 0 : 10) + risk(m) * 10;
    if (!best || score > best.score) best = { m, score };
  }
  return best?.m;
}

// ------------------------------------------------------------------------------------------------ legal-answer search
const defaultAnswerOf = defaultAnswer;
/**
 * Find an answer to the pending prompt that the engine accepts (now the engine's `validAnswer`, engine/ai.ts; kept under
 * this name for the Lite decks, Duel Mode and the tests).
 */
export const bruteAnswer = validAnswer;
/** "Choose materials for <Fusion Monster> (…)" (engine performFusionSummon): pick a set the requirement accepts. */
function materialAnswer(s: GameState, p: PlayerId, pr: Prompt, spec: LiteSpec): unknown {
  const m = pr.title.match(/^Choose materials for (.+?) \(/);
  if (!m) return undefined;
  const cost = (vals: unknown[]) => vals.reduce<number>((a, v) => { const c = s.cards[v as string]; if (!c) return a; const mine = (isOnField(c) ? c.controller : c.owner) === p; return a + (mine ? (spec.value[c.cardId] ?? 50) / (c.loc.zone === 'deck' || c.loc.zone === 'gy' ? 4 : 1) : -40); }, 0);
  const cmd = bruteAnswer(s, cost);
  if (!cmd) return undefined;
  const ch = cmd.choices ?? [];
  return ch[ch.length - 1];
}

// ------------------------------------------------------------------------------------------------ the AI
export function createLiteAI(spec: LiteSpec): AI {
  const ctxOf = (s: GameState, p: PlayerId, moves: LegalMove[]): LiteCtx => {
    const t = s.chain[s.chain.length - 1];
    return { s, p, opp: other(p), moves, breaking: oppBoard(s, p), oppLink: t && t.controller !== p && !t.negated ? t : undefined };
  };
  const decide = (s: GameState, p: PlayerId): Command => {
    if (s.result) return { type: 'pass' };
    if (s.pending) {
      const pr = s.pending.prompt;
      if (pr.player !== p) return { type: 'pass' };
      if (s.pending.error) return bruteAnswer(s) ?? answerCmd(s, defaultAnswerOf(pr));
      if (pr.title.startsWith('Choose materials for ')) { const v = materialAnswer(s, p, pr, spec); if (v !== undefined) return answerCmd(s, v); }
      for (const [prefix, fn] of Object.entries(spec.answers ?? {})) {
        if (!pr.title.startsWith(prefix)) continue;
        const v = fn(s, p, pr);
        if (v !== undefined) return answerCmd(s, v);
      }
      return answerCmd(s, genericAnswer(spec, s, p, pr));
    }
    if (s.window) {
      if (s.window.player !== p) return { type: 'pass' };
      const moves = withoutLocked(s, p, legalMoves(s, p));
      if (s.window.kind === 'trigger') {
        const trig = moves.filter((m) => m.kind === 'activate' && m.effect?.kind === 'trigger');
        const mand = trig.find((m) => s.triggers.some((t) => t.uid === m.uid && t.effectId === m.effect!.id && t.mandatory));
        if (mand) return mand.cmd;
        const opt = trig.find((m) => !spec.declineTrigger?.(s, p, m.effect!.id) && !genericDecline(s, p, m.effect!.id));
        return opt ? opt.cmd : { type: 'pass' };
      }
      const c = ctxOf(s, p, moves);
      for (const r of spec.respond ?? []) { const m = r(c); if (m) return toCmd(m); }
      const g = genericResponse(spec, c);
      return g ? g.cmd : { type: 'pass' };
    }
    if (!isOpen(s)) return { type: 'pass' };
    if (s.turnPlayer !== p) return { type: 'pass' };
    if (s.endTurnRequested && s.phase === 'end') return { type: 'endTurn' };
    // Activations the Bagooska Defense lock would negate are never played (their cost would be wasted).
    const moves = withoutLocked(s, p, legalMoves(s, p));
    const c = ctxOf(s, p, moves);
    const busy = s.events.length - s.phaseStart > 700;
    if (s.phase === 'draw' || s.phase === 'standby') return { type: 'nextPhase' };
    if ((s.phase === 'main1' || s.phase === 'main2') && !busy) {
      for (const r of spec.main) { const m = r(c); if (m) return toCmd(m); }
      const g = genericMain(spec, c);
      if (g) return g;
      return s.phase === 'main1' && s.turn > 1 && faceUpMonsters(s, p).some((m) => m.position === 'attack') ? { type: 'nextPhase' } : { type: 'endTurn' };
    }
    if (s.phase === 'battle' && !busy) { const a = bestAttack(spec, s, p, moves); if (a) return a.cmd; return { type: 'nextPhase' }; }
    if (s.phase === 'main1' || s.phase === 'main2' || s.phase === 'battle') return s.phase === 'battle' ? { type: 'nextPhase' } : { type: 'endTurn' };
    return { type: 'endTurn' };
  };
  return { id: spec.aiId, decide };
}

/** Optional triggers not worth using right now. */
function genericDecline(s: GameState, p: PlayerId, id: string): boolean {
  const opp = other(p);
  if (id === 'sp-banish') return allFieldCards(s, opp).length === 0 && s.players[opp].gy.length === 0;
  return false;
}

/** Generic Main Phase: draw spells, removal spells, Normal Summon a beater, Set cards. */
function genericMain(spec: LiteSpec, c: LiteCtx): Command | undefined {
  const { s, p, moves } = c;
  const eff = (id: string) => moves.find((m) => m.effect?.id === id);
  for (const id of ['desires', 'prosperity', 'extravagance', 'm3-pot-of-sloth']) { const m = eff(id); if (m && (id !== 'm3-pot-of-sloth' || allFieldCards(s, other(p)).length >= 3)) return m.cmd; }
  if (spellTrapsControlled(s, other(p)).length >= 2) { const m = eff('harpies'); if (m) return m.cmd; }
  if (c.breaking) {
    const m = eff('lightning-storm') ?? eff('cosmic-cyclone') ?? eff('mst') ?? eff('drnm') ?? eff('ttt');
    if (m) return m.cmd;
  }
  if (s.phase === 'main1' && s.turn > 1 && spec.beaters?.length) {
    for (const id of spec.beaters) { const m = moves.find((x) => x.kind === 'summon' && x.cmd.type === 'normalSummon' && s.cards[x.uid!].cardId === id); if (m) return m.cmd; }
  }
  for (const id of spec.setIds) { const m = moves.find((x) => x.kind === 'set' && x.cmd.type === 'setSpellTrap' && s.cards[x.uid!].cardId === id); if (m) return m.cmd; }
  return undefined;
}

export { fieldMonsters, currentName };

/**
 * M3 Elfnote AI — the choices a competent pilot makes inside the lines (what to search, what to pay, where to
 * Summon, what to send), and the prompt answerer that applies them. Deterministic: the same state and prompt always
 * give the same answer (prompts are re-asked with the pre-command state; answers are recomputed, not remembered).
 */
import type { GameState, PlayerId, Prompt, PromptOption, Location } from '../../engine/types';
import { faceUpMonsters, fieldMonsters, allFieldCards, other, isTunerNow, raceOf } from '../../engine/state';
import { getCard } from '../../cards';
import { isMultiPrompt } from '../../engine/ai';
import {
  ID, CENTER, dataOf, isElfnoteMonster, inHand, inDeck, inGY, inExtra, onField, center, centerFree, freeMMZ, whUp, rhapUp,
  used, keepValue, oppCardValue, lv, topLink, isMyTurn, isCenter,
} from './know';

type Opt = PromptOption;
const uidOf = (o: Opt) => (typeof o.value === 'string' ? o.value : o.uid);
const cardOf = (s: GameState, o: Opt) => { const u = uidOf(o); return u && s.cards[u] ? s.cards[u].cardId : undefined; };
/** First option whose card id appears earliest in `order`. */
function byOrder(s: GameState, options: Opt[], order: string[]): Opt | undefined {
  for (const id of order) { const o = options.find((x) => cardOf(s, x) === id); if (o) return o; }
  return undefined;
}
function best(options: Opt[], score: (o: Opt) => number): Opt { let b = options[0]; let bs = -Infinity; for (const o of options) { const v = score(o); if (v > bs) { bs = v; b = o; } } return b; }
const noneOpt = (options: Opt[]) => options.find((o) => o.value === null);

// ================================================================================================================ plans
/** Is there already a face-up EPP (Tuner) on my field, or will I not need one? */
export const needTuner = (s: GameState, p: PlayerId) => !faceUpMonsters(s, p).some((m) => m.cardId === ID.epp);
export const fortunaWanted = (s: GameState, p: PlayerId) => !used(s, p, ID.fortuna, 'm3-fortuna-place') && !rhapUp(s, p) && (inDeck(s, p, ID.rhapsodia) || !!inHand(s, p, ID.rhapsodia)) && onField(s, p, ID.fortuna, true).length === 0;
export const lucinaSearchLeft = (s: GameState, p: PlayerId) => !used(s, p, ID.lucina, 'm3-lucina-search');
/** Going second: is Junora's "negate all your face-up cards" worth taking the Junoldo line? */
export function junoraWanted(s: GameState, p: PlayerId): boolean {
  if (!inExtra(s, p, ID.junora) || used(s, p, ID.junoldo, 'm3-junoldo-junora')) return false;
  const faceUp = allFieldCards(s, other(p)).filter((c) => c.faceUp && !c.negated);
  return faceUp.length >= 2 || faceUp.reduce((a, c) => a + oppCardValue(s, c.uid), 0) >= 4;
}

/** Elfnote Lucina's search. */
export function lucinaSearchOrder(s: GameState, p: PlayerId): string[] {
  const out: string[] = [];
  if (!inHand(s, p, ID.regina) && !used(s, p, ID.regina, 'm3-regina-hand') && !used(s, p, ID.regina, 'm3-regina-deck')) out.push(ID.regina);
  if (needTuner(s, p) && !inHand(s, p, ID.epp)) out.push(ID.epp);
  if (fortunaWanted(s, p) && !inHand(s, p, ID.fortuna)) out.push(ID.fortuna);
  if (!whUp(s, p) && !used(s, p, ID.tinia, 'm3-tinia-place')) out.push(ID.tinia);
  if (inHand(s, p, ID.regina)) out.push(ID.epp);
  out.push(ID.regina, ID.epp, ID.fortuna, ID.tinia, ID.junoldo, ID.medius);
  return out;
}
/** Regina's Special Summon from the Deck. */
export function reginaDeckOrder(s: GameState, p: PlayerId): string[] {
  const out: string[] = [];
  if (!isMyTurn(s, p) && needTuner(s, p)) out.push(ID.epp);
  if (junoraWanted(s, p) && isMyTurn(s, p)) out.push(ID.junoldo);
  if (!whUp(s, p) && !used(s, p, ID.tinia, 'm3-tinia-place') && !inHand(s, p, ID.welcome)) out.push(ID.tinia);
  if (needTuner(s, p)) out.push(ID.epp);
  if (fortunaWanted(s, p)) out.push(ID.fortuna);
  out.push(ID.tinia, ID.epp, ID.fortuna, ID.lucina);
  return out;
}
/** Elfnote Power Patron's search ("Elfnote" card). */
export function eppSearchOrder(s: GameState, p: PlayerId): string[] {
  const out: string[] = [];
  const junePending = onField(s, p, ID.june).some((m) => isCenter(m)) && !used(s, p, ID.june, 'm3-june-pride');
  if (lucinaSearchLeft(s, p) && !inHand(s, p, ID.lucina)) out.push(ID.lucina);
  if (fortunaWanted(s, p) && !inHand(s, p, ID.fortuna)) out.push(ID.fortuna);
  if (!whUp(s, p) && !inHand(s, p, ID.welcome)) out.push(ID.welcome);
  if (junePending && !inHand(s, p, ID.lucina)) out.push(ID.lucina);
  if (!inHand(s, p, ID.regina)) out.push(ID.regina);
  out.push(ID.fortuna, ID.lucina, ID.epp, ID.tinia, ID.rhapsodia, ID.welcome, ID.regina);
  return out;
}

/** Welcome Home: the monster to Summon, and the cost to pay for it (best target value minus cost value). */
export function welcomePlan(s: GameState, p: PlayerId): { target: string; cost: string } | null {
  const targets: { t: string; v: number }[] = [];
  const nsEpp = !!inHand(s, p, ID.epp) && !s.players[p].normalSummonUsed;
  const juneReady = centerJuneReadyD(s, p) && !!inExtra(s, p, ID.june) && !used(s, p, ID.epp, 'm3-epp-level');
  if (needTuner(s, p) && !nsEpp) targets.push({ t: ID.epp, v: juneReady ? 10 : 4 });
  if (lucinaSearchLeft(s, p) && onField(s, p, ID.lucina, true).length === 0 && !inHand(s, p, ID.lucina)) targets.push({ t: ID.lucina, v: 8 });
  if (centerFree(s, p) && !used(s, p, ID.regina, 'm3-regina-deck') && !inHand(s, p, ID.regina)) targets.push({ t: ID.regina, v: 7.5 });
  if (fortunaWanted(s, p)) targets.push({ t: ID.fortuna, v: 5 });
  let bestPlan: { target: string; cost: string } | null = null; let bestV = 0;
  for (const { t, v } of targets) {
    if (!inDeck(s, p, t)) continue;
    const c = welcomeCost(s, p, getCard(t).attribute);
    if (!c) continue;
    const handTrap = s.cards[c.u].loc.zone === 'hand' && c.v >= 6.5;
    const net = v - c.v * (handTrap ? (v >= 9.5 ? 1 : 1.5) : 1);
    if (net > bestV) { bestV = net; bestPlan = { target: t, cost: c.u }; }
  }
  return bestPlan;
}
/** Welcome Home's Summon target once the cost is paid (the options are already the legal Attributes). */
export function welcomeTargetOrder(s: GameState, p: PlayerId): string[] {
  const out: string[] = [];
  const juneReady = centerJuneReadyD(s, p) && !!inExtra(s, p, ID.june) && !used(s, p, ID.epp, 'm3-epp-level');
  if (needTuner(s, p) && juneReady) out.push(ID.epp);
  if (lucinaSearchLeft(s, p) && onField(s, p, ID.lucina, true).length === 0 && !inHand(s, p, ID.lucina)) out.push(ID.lucina);
  if (centerFree(s, p) && !used(s, p, ID.regina, 'm3-regina-deck') && !inHand(s, p, ID.regina)) out.push(ID.regina);
  if (needTuner(s, p)) out.push(ID.epp);
  if (fortunaWanted(s, p)) out.push(ID.fortuna);
  out.push(ID.epp, ID.fortuna, ID.lucina, ID.tinia, ID.regina);
  return out;
}
/** Cheapest monster (hand or field) whose original Attribute differs from `attr`, with its keep value. */
export function welcomeCost(s: GameState, p: PlayerId, attr: string | undefined): { u: string; v: number } | null {
  const hand = s.players[p].hand.filter((u) => dataOf(s, u).cardType === 'monster' && dataOf(s, u).attribute !== attr);
  const field = fieldMonsters(s, p).filter((m) => dataOf(s, m.uid).attribute !== attr).map((m) => m.uid);
  const score = (u: string) => {
    const c = s.cards[u];
    if (c.loc.zone === 'hand') return keepValue(s, p, u);
    // field: a spent Tinia is the classic cost; never the center (Welcome Home protects it) or a Tuner/Synchro
    if (isCenter(c) || isTunerNow(s, u) || dataOf(s, u).monsterKind === 'synchro') return 99;
    if (c.cardId === ID.tinia && used(s, p, ID.tinia, 'm3-tinia-place')) return 1.5;
    if (c.cardId === ID.medius) return 5;
    return 6.5;
  };
  const all = [...hand, ...field].map((u) => ({ u, v: score(u) })).filter((x) => x.v < 20).sort((a, b) => a.v - b.v);
  return all[0] ?? null;
}
const centerJuneReadyD = (s: GameState, p: PlayerId) => {
  const c = center(s, p);
  return !!c && c.faceUp && !isTunerNow(s, c.uid) && raceOf(s, c.uid) === 'Spellcaster' && lv(s, c.uid) === 6;
};
/** Elfnote Regina's cost ("1 other Elfnote card from your hand or face-up field"). */
export function reginaCost(s: GameState, p: PlayerId, reginaUid: string, uids: string[]): string | null {
  const score = (u: string): number => {
    const c = s.cards[u]; const d = dataOf(s, u);
    if (c.loc.zone !== 'hand') {
      if (isCenter(c)) {
        if (c.cardId === ID.lucina) return used(s, p, ID.lucina, 'm3-lucina-search') ? 1 : 8;
        if (c.cardId === ID.tinia) return used(s, p, ID.tinia, 'm3-tinia-place') ? 1 : 8;
        if (c.cardId === ID.fortuna) return used(s, p, ID.fortuna, 'm3-fortuna-place') || !isMyTurn(s, p) ? 1.5 : 8;
        if (d.monsterKind === 'synchro') return 20;
        return 3;
      }
      if (d.cardType !== 'monster') return c.cardId === ID.welcome || c.cardId === ID.rhapsodia ? 15 : 10;
      return d.monsterKind === 'synchro' ? 20 : 7;
    }
    if (d.id === ID.regina && u !== reginaUid) return 2;
    if (d.id === ID.junoldo) return junoraWanted(s, p) ? 9 : 2.5;
    if (d.id === ID.welcome) return whUp(s, p) ? 2 : 4;
    if (d.id === ID.rhapsodia) return 3;
    if (d.id === ID.lucina) return used(s, p, ID.lucina, 'm3-lucina-search') || !centerFree(s, p) ? 3.5 : 6;
    if (d.id === ID.tinia) return whUp(s, p) || used(s, p, ID.tinia, 'm3-tinia-place') ? 3 : 6;
    if (d.id === ID.fortuna) return fortunaWanted(s, p) ? 6 : 3;
    if (d.id === ID.epp) return 7;
    return 5;
  };
  const sorted = uids.map((u) => ({ u, v: score(u) })).sort((a, b) => a.v - b.v);
  return sorted.length && sorted[0].v < 10 ? sorted[0].u : null;
}

/** Elfnote June Pride: one pick each from hand / Deck / GY and which of them takes the center. */
export interface JunePlan { hand: string | null; deck: string | null; gy: string | null; centerFor: 'hand' | 'deck' | 'gy' | null }
export function junePlan(s: GameState, p: PlayerId): JunePlan {
  const ids = (zone: 'hand' | 'deck' | 'gy') => [...new Set(s.players[p][zone].filter((u) => isElfnoteMonster(dataOf(s, u))).map((u) => s.cards[u].cardId))];
  const H = [null, ...ids('hand')], D = [null, ...ids('deck')], G = [null, ...ids('gy')];
  const zones = freeMMZ(s, p) + (onField(s, p, ID.june, true).some((m) => isCenter(m)) ? 1 : 0);
  const gyEpps = s.players[p].gy.filter((u) => s.cards[u].cardId === ID.epp).length;
  const fieldIds = faceUpMonsters(s, p).map((m) => m.cardId);
  let bestPlan: JunePlan = { hand: null, deck: null, gy: null, centerFor: null }; let bestV = -Infinity;
  for (const h of H) for (const d of D) for (const g of G) {
    const picks = [h, d, g].filter((x): x is string => !!x);
    if (picks.length > zones) continue;
    const after = [...fieldIds, ...picks];
    let v = picks.length;
    if (h) v -= h === ID.regina ? 1.5 : 0.5;
    const epps = after.filter((x) => x === ID.epp).length;
    if (epps >= 1 && !fieldIds.includes(ID.epp)) v += 5;
    if (epps >= 2) v += 0.5;
    if (after.includes(ID.fortuna) && fortunaWanted(s, p) && !fieldIds.includes(ID.fortuna)) v += 6;
    if (after.includes(ID.lucina) && !fieldIds.includes(ID.lucina)) v += 3 + (lucinaSearchLeft(s, p) ? 2 : 0);
    if (after.includes(ID.tinia) && !fieldIds.includes(ID.tinia) && !whUp(s, p) && !used(s, p, ID.tinia, 'm3-tinia-place')) v += 3;
    if (g === ID.epp && gyEpps <= 1 && inExtra(s, p, ID.strelitzia) && !used(s, p, ID.strelitzia, 'm3-strelitzia')) v -= 2;
    if (picks.includes(ID.junoldo)) v += junoraWanted(s, p) ? 2 : -1;
    if (v > bestV) {
      bestV = v;
      const prio = (x: string | null) => (x === ID.fortuna ? 3 : x === ID.lucina ? 2.5 : x === ID.tinia ? 2 : x === ID.regina ? 1 : x ? 0.5 : -1);
      const cands = (['hand', 'deck', 'gy'] as const).map((k) => ({ k, id: k === 'hand' ? h : k === 'deck' ? d : g })).filter((x) => x.id && x.id !== ID.epp && x.id !== ID.junoldo);
      const cf = cands.sort((a, b) => prio(b.id) - prio(a.id))[0];
      bestPlan = { hand: h, deck: d, gy: g, centerFor: cf ? cf.k : null };
    }
  }
  return bestPlan;
}
/** Strelitzia's revive: an EPP for Crystal Wing, else an Elfnote with a useful effect. */
export function strelitziaOrder(s: GameState, p: PlayerId): string[] {
  const out: string[] = [];
  if (needTuner(s, p) && inExtra(s, p, ID.crystalWing)) out.push(ID.epp);
  if (!isMyTurn(s, p)) out.push(ID.lucina, ID.fortuna, ID.tinia);
  if (fortunaWanted(s, p)) out.push(ID.fortuna);
  out.push(ID.epp, ID.lucina, ID.fortuna, ID.tinia, ID.regina);
  return out;
}
/** What negating this opponent's card with Rhapsodia is worth (Spells/Traps count less while Fortuna can still bounce one). */
export function rhapsodiaValue(s: GameState, p: PlayerId, uid: string): number {
  const c = s.cards[uid];
  const st = !(c.loc.zone === 'mmz' || c.loc.zone === 'emz');
  const fortunaReady = faceUpMonsters(s, p).some((m) => m.cardId === ID.fortuna) && !used(s, p, ID.fortuna, 'm3-fortuna-switch') && !isMyTurn(s, p);
  return oppCardValue(s, uid) - (st && fortunaReady ? 2.5 : 0);
}
/** Chaos Angel / generic removal: the opponent's best target among uids. */
export function bestOppTarget(s: GameState, p: PlayerId, uids: string[]): string | null {
  const theirs = uids.filter((u) => s.cards[u]?.controller !== p);
  if (!theirs.length) return null;
  return theirs.sort((a, b) => oppCardValue(s, b) - oppCardValue(s, a))[0];
}

// ================================================================================================================ zones
function zoneFor(s: GameState, p: PlayerId, cardUid: string | undefined, options: Opt[]): Opt {
  const locs = options.map((o) => o.value as Location);
  const centerOpt = options.find((o) => { const l = o.value as Location; return l.zone === 'mmz' && l.index === CENTER; });
  const emzOpt = options.find((o) => (o.value as Location).zone === 'emz');
  const nonCenter = options.filter((o) => { const l = o.value as Location; return l.zone === 'mmz' && l.index !== CENTER; });
  if (!cardUid) return nonCenter[0] ?? options[0];
  const c = s.cards[cardUid]; const d = getCard(c.cardId);
  let wantCenter = false;
  if (d.id === ID.regina) wantCenter = !used(s, p, ID.regina, 'm3-regina-deck');
  else if (d.id === ID.june || d.id === ID.chaosAngel) wantCenter = true;
  else if (s.chain.some((l) => l.controller === p && l.effectId === 'm3-june-pride') && isElfnoteMonster(d)) {
    const plan = junePlan(s, p);
    const z = c.loc.zone as 'hand' | 'deck' | 'gy';
    wantCenter = plan.centerFor === z && plan[z] === d.id;
    if (!wantCenter && centerOpt && plan.centerFor && !plan[plan.centerFor]) wantCenter = d.id !== ID.epp && d.id !== ID.junoldo;
  } else if (s.chain.some((l) => l.controller === p && l.effectId === 'm3-rhapsodia-revive')) wantCenter = d.id !== ID.junoldo;
  else if ([ID.lucina, ID.tinia, ID.fortuna].includes(d.id as never) && centerFree(s, p) && !isMyTurn(s, p)) wantCenter = false;
  if (wantCenter && centerOpt) return centerOpt;
  const fromExtra = ['synchro', 'fusion', 'xyz', 'link'].includes(d.monsterKind ?? '');
  if (fromExtra && emzOpt && d.id !== ID.june) return emzOpt;
  void locs;
  return nonCenter[0] ?? emzOpt ?? options[0];
}

// ================================================================================================================ prompt answerer
/** The card an engine-generated zone/position prompt is about, when the title names it. */
function cardInTitle(s: GameState, p: PlayerId, title: string): string | undefined {
  const m = title.match(/^(.*?): (choose a Monster Zone|Special Summon in which position\?|choose the Synchro Materials)/);
  if (!m) return undefined;
  const name = m[1];
  const pools = [...s.players[p].hand, ...s.players[p].deck, ...s.players[p].gy, ...s.players[p].extra, ...s.players[p].banished, ...fieldMonsters(s, p).map((x) => x.uid)];
  return pools.find((u) => getCard(s.cards[u].cardId).name === name);
}

export function answerPrompt(s: GameState, p: PlayerId, pr: Prompt): unknown {
  const t = pr.title; const O = pr.options;
  const multi = isMultiPrompt(pr);
  const pick = (o: Opt | undefined) => (o ?? O[0]).value;
  const order = (ids: string[]) => pick(byOrder(s, O, ids));

  // ---------------- zones / positions
  if (/choose a Monster Zone$/.test(t) || t === 'Choose a zone' || /choose a zone$/i.test(t)) return zoneFor(s, p, cardInTitle(s, p, t), O).value;
  if (/Special Summon in which position\?$/.test(t)) {
    const u = cardInTitle(s, p, t);
    if (u) { const d = dataOf(s, u); return (d.atk ?? 0) >= (d.def ?? 0) || (d.atk ?? 0) >= 1500 ? 'attack' : 'defense'; }
    return O[0].value;
  }

  // ---------------- Elfnote engine
  if (t.startsWith('Elfnote Lucina: add')) return order(lucinaSearchOrder(s, p));
  if (t.startsWith('Elfnote Regina: send 1 other')) {
    const reg = s.players[p].hand.find((u) => s.cards[u].cardId === ID.regina) ?? '';
    const u = reginaCost(s, p, reg, O.map((o) => o.value as string));
    return u ?? O[0].value;
  }
  if (t.startsWith('Elfnote Regina: Special Summon 1')) return order(reginaDeckOrder(s, p));
  if (t.startsWith('Elfnote Tinia: place') || t.startsWith('Elfnote Fortuna: place')) return O[0].value;
  if (t.startsWith("Elfnote Tinia: banish 1 random")) return true;
  if (t.startsWith('Elfnotes: Welcome Home: send 1 monster')) {
    const plan = welcomePlan(s, p);
    const o = plan ? O.find((x) => x.value === plan.cost) : undefined;
    if (o) return o.value;
    return best(O, (x) => -keepValue(s, p, x.value as string)).value;
  }
  if (t.startsWith('Elfnotes: Welcome Home: Special Summon')) return order(welcomeTargetOrder(s, p));
  if (t.startsWith('Elfnote Power Patron: target')) return O[0].value;
  if (/: Synchro Summon 1 Synchro Monster$/.test(t)) {
    const who = t.split(':')[0];
    const pref = who === 'Elfnote Power Patron' ? [ID.june, ID.strelitzia, ID.junora] : [ID.crystalWing, ID.dawn, ID.chaosAngel, ID.arcanite, ID.junora, ID.blackRose, ID.stardust, ID.strelitzia];
    const o = byOrder(s, O, pref);
    return (o ?? O.find((x) => x.value !== null) ?? O[0]).value;
  }
  if (/: choose the Synchro Materials$/.test(t)) {
    // Prefer materials that include the Level-boosted center monster and a Tuner; avoid Lucina/Fortuna and Synchros with value.
    const cost = (u: string) => { const c = s.cards[u]; if (c.mem?.m3Lv) return -3; if (c.cardId === ID.epp) return -2; if (c.cardId === ID.tinia || c.cardId === ID.regina) return -1; if (c.cardId === ID.lucina || c.cardId === ID.fortuna) return 2; if (dataOf(s, u).monsterKind === 'synchro') return 3; return 0; };
    return best(O, (o) => -(o.value as string[]).reduce((a, u) => a + cost(u), 0) - (o.value as string[]).length * 0.1).value;
  }
  if (t.startsWith('Elfnote Power Patron: add')) return order(eppSearchOrder(s, p));
  if (t.startsWith('Elfnote June Pride: Special Summon up to 1')) {
    const plan = junePlan(s, p);
    const zone = t.endsWith('hand') ? 'hand' : t.endsWith('Deck') ? 'deck' : 'gy';
    const want = plan[zone];
    const o = want ? O.find((x) => cardOf(s, x) === want) : undefined;
    return (o ?? noneOpt(O) ?? O[0]).value;
  }
  if (t.startsWith('Elfnote Seraphim Strelitzia: Special Summon')) return order(strelitziaOrder(s, p));
  if (t.startsWith('Elfnote Seraphim Strelitzia: reduce')) return false;
  if (t.startsWith('Medius the Pure: choose 1')) return order(junoraWanted(s, p) && isMyTurn(s, p) ? [ID.junoldo, ID.epp] : [ID.epp, ID.junoldo, ID.vidolium]);
  if (t.startsWith('Medius the Pure: Special Summon')) return O.find((o) => o.value === 'ss')?.value ?? O[0].value;
  if (t.startsWith('Medius the Pure: shuffle')) return best(O, (o) => { const u = o.value as string; const c = s.cards[u]; if (c.loc.zone === 'hand') return -keepValue(s, p, u); return isCenter(c) || dataOf(s, u).monsterKind === 'synchro' ? -50 : -6; }).value;
  if (t.startsWith('Vidolium: activate 1')) return O.find((o) => o.value === 'ss' && needTuner(s, p) && (!!inHand(s, p, ID.epp) || !!inGY(s, p, ID.epp)))?.value ?? O.find((o) => o.value === 'atk')?.value ?? O[0].value;
  if (t.startsWith('Vidolium: Special Summon')) return order([ID.epp, ID.junoldo]);
  if (t.startsWith('Vidolium: add')) return order(!inHand(s, p, ID.medius) && !s.players[p].normalSummonUsed && !used(s, p, ID.terminus, 'm3-terminus') ? [ID.terminus, ID.epp] : [ID.epp, ID.terminus, ID.junoldo]);
  if (t.startsWith('Terminus: send')) return order([ID.vidolium, ...(s.players[p].deck.filter((u) => s.cards[u].cardId === ID.epp).length >= 2 ? [ID.epp] : []), ID.junora, ID.epp, ID.junoldo]);
  if (t.startsWith('Terminus: you can add')) return order([ID.medius, ID.vidolium]);
  if (t.startsWith('Junoldo: add')) return order([ID.epp, ID.lucina, ID.regina, ID.fortuna, ID.medius, ID.welcome]);
  if (t.startsWith('Junoldo: discard')) return best(O, (o) => -keepValue(s, p, o.value as string)).value;
  if (t.startsWith('Elfnotes: Rhapsodia of Madness: send 1 monster')) return best(O, (o) => { const u = o.value as string; const c = s.cards[u]; if (c.loc.zone === 'hand') return -keepValue(s, p, u); if (isCenter(c) || dataOf(s, u).monsterKind === 'synchro') return -50; return c.cardId === ID.epp ? -3 : -5; }).value;
  if (t.startsWith('Elfnotes: Rhapsodia of Madness: target')) return order(!isMyTurn(s, p) ? [ID.lucina, ID.fortuna, ID.tinia, ID.epp, ID.regina] : [ID.epp, ID.lucina, ID.fortuna, ID.tinia, ID.regina]);
  if (/you can negate the effects of 1 face-up card/.test(t) || /Rhapsodia.*negate/.test(t)) {
    const cands = O.filter((o) => o.value !== null);
    const topUid = topLink(s)?.uid;
    const v = (u: string) => rhapsodiaValue(s, p, u);
    const o = cands.find((x) => x.value === topUid) ?? (cands.length ? best(cands, (x) => v(x.value as string)) : undefined);
    return o && v(o.value as string) >= 2 ? o.value : (noneOpt(O) ?? O[0]).value;
  }
  if (t.startsWith('Elfnote Lucina: you can return')) {
    const cands = O.filter((o) => o.value !== null);
    const atk = s.battle?.attacker;
    const o = cands.find((x) => x.value === atk) ?? best(cands, (x) => oppCardValue(s, x.value as string));
    return o ? o.value : O[0].value;
  }
  if (t.startsWith('Elfnote Fortuna: you can return')) {
    const cands = O.filter((o) => o.value !== null && s.cards[o.value as string].controller !== p);
    const o = cands.length ? best(cands, (x) => oppCardValue(s, x.value as string)) : undefined;
    return (o ?? noneOpt(O) ?? O[0]).value;
  }
  if (t.startsWith('Fydraulis Harmonia: reveal')) {
    const ranked = [...O].sort((a, b) => (cardOf(s, b) === ID.malong ? 1 : 0) - (cardOf(s, a) === ID.malong ? 1 : 0));
    return ranked.slice(0, Math.min(pr.max, ranked.length)).map((o) => o.value);
  }
  if (t.startsWith('Fydraulis Harmonia: send')) return order([ID.malong, ID.stardust, ID.blackRose, ID.pegasus, ID.archethys, ID.librarian]);
  if (t.startsWith('Fydraulis Harmonia: destroy') || t.startsWith('Chaos Angel: target') || t.startsWith('Arcanite Magician: target') || t.startsWith('Ravenous Crocodragon Archethys: target')
    || t.startsWith('Golden Cloud Beast - Malong: target') || t.startsWith('Wind Pegasus @Ignister: target') || t.startsWith('Black Rose Dragon: target') || t.startsWith('Illusion Gate')) {
    const cands = O.filter((o) => o.value !== null);
    const u = bestOppTarget(s, p, cands.map((o) => o.value as string));
    if (t.startsWith('Illusion Gate: you can Special Summon')) return best(O, (o) => (o.value === null ? 0.5 : currentAtkOf(s, o.value as string) / 1000)).value;
    return u ?? (noneOpt(O) ?? O[0]).value;
  }
  if (t.startsWith('Wind Pegasus @Ignister: destroy up to') || /^Destroy up to \d+ Spell/.test(t)) {
    const sorted = [...O].sort((a, b) => oppCardValue(s, b.value as string) - oppCardValue(s, a.value as string));
    return sorted.slice(0, pr.max).map((o) => o.value);
  }
  if (t.startsWith('Golden Cloud Beast - Malong: change')) return 1;
  if (t.startsWith('Black Rose Dragon: banish 1 Plant')) return O[0].value;
  if (t.startsWith('Ravenous Crocodragon Archethys: discard') || t.startsWith('Pot of Sloth: place')) {
    const sorted = [...O].sort((a, b) => keepValue(s, p, a.value as string) - keepValue(s, p, b.value as string));
    return multi ? sorted.slice(0, pr.min).map((o) => o.value) : sorted[0].value;
  }
  if (t.startsWith('Santa Claws: Tribute')) return best(O, (o) => oppCardValue(s, o.value as string)).value;
  if (t.startsWith('Accel Synchro Stardust Dragon: Special Summon')) return order([ID.epp]);

  // ---------------- generic cards used by this deck
  if (t === 'Target 1 Effect Monster your opponent controls' || t === 'Target 1 face-up monster your opponent controls') {
    const topUid = topLink(s)?.uid;
    const o = O.find((x) => x.value === topUid) ?? best(O, (x) => oppCardValue(s, x.value as string));
    return o.value;
  }
  if (t === "Target 1 monster in your opponent's GY") {
    const l = topLink(s);
    const o = (l && l.controller !== p ? O.find((x) => x.value === l.uid) : undefined) ?? best(O, (x) => { const d = dataOf(s, x.value as string); return (d.id === 'ash-blossom-and-joyous-spring' ? 3 : 0) + (d.atk ?? 0) / 1000; });
    return o.value;
  }
  if (t === 'Target 1 LIGHT or DARK monster in either GY') return best(O, (x) => (s.cards[x.value as string].owner !== p ? 2 : 0) - keepValue(s, p, x.value as string) / 10).value;
  if (t === 'Activate 1 of these effects') {
    const opp = fieldMonsters(s, other(p)).filter((m) => m.faceUp);
    const ctl = O.find((o) => o.value === 'control');
    if (ctl && opp.some((m) => oppCardValue(s, m.uid) >= 3) && freeMMZ(s, p) > 0) return ctl.value;
    return (O.find((o) => o.value === 'draw') ?? O[0]).value;
  }
  if (t === 'Target 1 card your opponent controls') return (O.find((o) => o.value === bestOppTarget(s, p, O.map((x) => x.value as string))) ?? O[0]).value;
  if (t === 'Take control of which monster?') return best(O, (o) => oppCardValue(s, o.value as string)).value;
  if (t === 'You may Special Summon 1 monster from your hand' || t === 'You may Special Summon 1 monster from your GY') {
    const cands = O.filter((o) => o.value !== null);
    const o = cands.length ? best(cands, (x) => (dataOf(s, x.value as string).atk ?? 0) + (isElfnoteMonster(dataOf(s, x.value as string)) ? 500 : 0)) : undefined;
    return (o ?? O[0]).value;
  }
  if (t.startsWith('Declare 1 card name')) return O[0].value;

  // ---------------- fallback: take the action (first option), or the minimum for multi-selects
  if (multi) return O.slice(0, Math.max(pr.min, 1)).map((o) => o.value);
  const nonNull = O.find((o) => o.value !== null && o.value !== false);
  return (nonNull ?? O[0]).value;
}
function currentAtkOf(s: GameState, uid: string): number { const d = dataOf(s, uid); return d.atk ?? 0; }


/**
 * M3 Elfnote AI — every window where it holds priority: its own Trigger Effects (SEGOC), responses to the opponent's
 * Chain Links (hand traps, Crystal Wing, Dawn Dragster, Rhapsodia…), open-state priority on the opponent's turn (the
 * "switch with the center" bounces, the Regina → EPP → June Pride re-deploy, Mulcharmy, Droll), attacks and Summons.
 * Realistic heuristics: negations are spent on the most threatening link, not on the first one.
 */
import type { Command, GameState, PlayerId } from '../../engine/types';
import { legalMoves, type LegalMove } from '../../engine/legal';
import { faceUpMonsters, allFieldCards, spellTrapsControlled, other, inMonsterZone, currentAtk } from '../../engine/state';
import {
  ID, dataOf, isElfnoteMonster, inDeck, inExtra, center, used, actMove, actMoveOfCard, oppCardValue, linkThreat, topLink, isMyTurn, isMain,
  centerJuneReady, keepValue, noCards,
} from './know';
import { rhapsodiaValue } from './decisions';
import { withoutLocked } from '../primite';

type Move = LegalMove;
const pass: Command = { type: 'pass' };
const controlsSynchro = (s: GameState, p: PlayerId) => faceUpMonsters(s, p).some((m) => dataOf(s, m.uid).monsterKind === 'synchro');

// ================================================================================================================ triggers
function triggerMove(s: GameState, p: PlayerId, moves: Move[]): Command {
  const acts = moves.filter((m) => m.kind === 'activate');
  for (const m of acts) {
    const id = m.effect?.id ?? '';
    const cardId = s.cards[m.uid!].cardId;
    if (m.effect?.mandatory) return m.cmd;
    if (id === 'm3-chaos-angel-banish' && !allFieldCards(s, other(p)).length) continue;
    if (id === 'm3-black-rose-wipe') {
      const theirs = allFieldCards(s, other(p)).reduce((a, c) => a + oppCardValue(s, c.uid), 0);
      const mine = allFieldCards(s, p).length;
      if (theirs < mine + 2) continue;
    }
    if (cardId === ID.malong && m.effect?.kind === 'trigger' && /Level/.test(m.label)) continue;
    if (id === 'm3-junoldo-pend' && s.players[p].deck.length < 6) continue;
    if (id === 'magnamhut-search' || id === 'm3-stardust-revive' || id.startsWith('m3-')) return m.cmd;
    // other modules' optional triggers of cards in this deck (shared cards): take them
    return m.cmd;
  }
  return pass;
}

// ================================================================================================================ responses to a Chain Link
function respondMove(s: GameState, p: PlayerId, moves: Move[]): Command {
  const l = topLink(s);
  if (!l || l.controller === p || l.negated) return pass;
  const threat = linkThreat(s, p, l);
  const mine = isMyTurn(s, p);
  const find = (id: string) => actMove(moves, id);
  const card = (id: string, pred?: (m: Move) => boolean) => actMoveOfCard(moves, s, id, pred);

  // Solemn Judgment (side) on a card activation that would wreck my board (Torrential Tribute, Dark Ruler No More, Dark Hole,
  // Primite Drillbeam on a key monster).
  const judgment = find('solemn-judgment');
  if (judgment && threat >= 5 && l.cardActivation && s.players[p].lp >= 4000) return judgment.cmd;
  // Solemn Warning (side) on an activation that Summons.
  const warning = find('solemn-warning');
  if (warning && threat >= 4 && l.tags.includes('specialSummon') && s.players[p].lp > 3000) return warning.cmd;
  // Crystal Wing: any monster effect worth stopping (Castel's face-down / shuffle, Eldlich's send, AA-ZEUS; it refreshes every turn).
  const cw = find('m3-crystal-wing');
  if (cw && l.monsterEffect && threat >= (mine ? 3 : 2.5)) return cw.cmd;
  // F.A. Dawn Dragster: Spell/Trap Cards and effects.
  const dawn = find('m3-dawn-negate');
  if (dawn && threat >= 3) return dawn.cmd;
  // Stardust Dragon: effects that destroy (Tribute itself; it comes back in the End Phase).
  const sd = find('m3-stardust-negate');
  if (sd && threat >= 4 && (l.targets.some((u) => s.cards[u]?.controller === p) || allFieldCards(s, p).length >= 3)) return sd.cmd;
  // Ash Blossom: searches / Deck summons / Deck sends (Lordly Lode's search, its Summon from the Deck, Pot of Prosperity).
  const ash = find('ash');
  if (ash && threat >= 3) return ash.cmd;
  const belle = find('ghost-belle');
  if (belle && threat >= 2.5) return belle.cmd;
  // Fydraulis Harmonia: their monster activates → Summon it, dump Malong, destroy a monster (needs 5 Synchros for all three).
  const harm = card(ID.harmonia, (m) => m.effect?.kind === 'quick');
  if (harm && threat >= 2.5) {
    const syn = new Set(s.players[p].extra.filter((u) => !s.cards[u].faceUp && dataOf(s, u).monsterKind === 'synchro').map((u) => s.cards[u].cardId)).size;
    if (syn >= 3) return harm.cmd;
  }
  const veiler = find('veiler');
  if (veiler && l.monsterEffect && threat >= 3 && s.cards[l.uid] && inMonsterZone(s.cards[l.uid])) return veiler.cmd;
  const ogre = find('ghost-ogre');
  if (ogre && threat >= 3.5) return ogre.cmd;
  // Rhapsodia: negate the card whose effect is resolving (it must be face-up on their field and I need a Synchro).
  const rh = find('m3-rhapsodia-revive');
  if (rh && !l.cardActivation && controlsSynchro(s, p) && threat >= 3.5 && s.cards[l.uid] && allFieldCards(s, other(p)).some((c) => c.uid === l.uid && c.faceUp) && hasRhapsodiaCost(s, p)) return rh.cmd;
  // Called by the Grave: their monster effect activated in the GY.
  const called = card('called-by-the-grave');
  if (called && l.monsterEffect && l.fromZone === 'gy' && threat >= 2.5) return called.cmd;
  // Opponent's turn: bounce a monster that is about to use its effect on the field.
  if (!mine && l.monsterEffect && threat >= 4) {
    const lu = find('m3-lucina-switch');
    const c = s.cards[l.uid];
    if (lu && c && inMonsterZone(c) && c.faceUp && lvOk(s, l.uid)) return lu.cmd;
  }
  return pass;
}
const lvOk = (s: GameState, uid: string) => { const d = dataOf(s, uid); const t = s.cards[uid].trapMonster; return ((t ? t.level : d.level) ?? 99) <= 6; };
function hasRhapsodiaCost(s: GameState, p: PlayerId): boolean {
  return s.players[p].hand.some((u) => dataOf(s, u).cardType === 'monster' && keepValue(s, p, u) <= 3);
}

// ================================================================================================================ opponent's turn, open state
function quickMove(s: GameState, p: PlayerId, moves: Move[]): Command {
  const o = other(p);
  const find = (id: string) => actMove(moves, id);
  // Mulcharmy: I control no cards → draw off their Summons (Purulia first: Primite Traps Normal Summons from the hand).
  if (isMain(s) && noCards(s, p) && !s.players[p].flags.turnMem.mulcharmy) {
    const pu = actMoveOfCard(moves, s, 'mulcharmy-purulia') ?? actMoveOfCard(moves, s, 'mulcharmy-fuwalos');
    if (pu) return pu.cmd;
  }
  // Droll after their first add from the Deck this turn (Main Phase 1: they usually have more to search).
  const droll = find('droll');
  if (droll && s.phase === 'main1') return droll.cmd;
  // Tinia: random hand banish, as early as possible.
  const ti = find('m3-tinia-switch');
  if (ti && s.players[o].hand.length >= 2) return ti.cmd;
  // Switch bounces: take the best available target.
  const lu = find('m3-lucina-switch');
  const fo = find('m3-fortuna-switch');
  const monT = faceUpMonsters(s, o).filter((m) => lvOk(s, m.uid)).reduce((a, m) => Math.max(a, oppCardValue(s, m.uid)), 0);
  const stT = spellTrapsControlled(s, o).filter((c) => c.faceUp).reduce((a, c) => Math.max(a, oppCardValue(s, c.uid)), 0);
  if (fo && stT >= 2.5 && stT >= monT) return fo.cmd;
  if (lu && monT >= 3) return lu.cmd;
  if (fo && stT >= 2.5) return fo.cmd;
  // Rhapsodia: negate their best face-up card before it acts (Battle Phase or a key card in the Main Phase).
  const rh = find('m3-rhapsodia-revive');
  if (rh && controlsSynchro(s, p) && hasRhapsodiaCost(s, p)) {
    const bestV = allFieldCards(s, o).filter((c) => c.faceUp && !c.negated).reduce((a, c) => Math.max(a, rhapsodiaValue(s, p, c.uid)), 0);
    if (bestV >= 4 || (s.phase === 'battle' && bestV >= 3)) return rh.cmd;
  }
  // Main Phase re-deploy on their turn: EPP → June Pride → June Pride → 3 bodies; Regina from hand starts it.
  if (isMain(s)) {
    const epp = find('m3-epp-level');
    if (epp && centerJuneReady(s, p) && inExtra(s, p, ID.june) && !used(s, p, ID.june, 'm3-june-pride')) return epp.cmd;
    const jp = find('m3-june-pride');
    if (jp) return jp.cmd;
    const reg = find('m3-regina-hand');
    const committed = s.phase === 'main2' || s.players[o].normalSummonUsed || s.players[o].summonsThisTurn > 0;
    const noSwitchWanted = !(lu && monT >= 3) && !(fo && stT >= 2.5);
    if (reg && committed && noSwitchWanted && !used(s, p, ID.regina, 'm3-regina-deck') && inDeck(s, p, ID.epp) && inExtra(s, p, ID.june)) {
      const c = center(s, p);
      if (!c || (isElfnoteMonster(dataOf(s, c.uid)) && dataOf(s, c.uid).monsterKind !== 'synchro')) return reg.cmd;
    }
    const st = find('m3-strelitzia');
    if (st && s.players[p].gy.some((u) => (s.cards[u].cardId === ID.lucina && !used(s, p, ID.lucina, 'm3-lucina-switch') && monT >= 3) || (s.cards[u].cardId === ID.fortuna && !used(s, p, ID.fortuna, 'm3-fortuna-switch') && stT >= 2.5))) return st.cmd;
  }
  // Bystial Magnamhut: a free 2500 body during their turn (banish a LIGHT/DARK from their GY).
  const mag = find('magnamhut-summon');
  if (mag && s.phase !== 'end' && s.players[o].gy.some((u) => { const a = dataOf(s, u).attribute; return dataOf(s, u).cardType === 'monster' && (a === 'LIGHT' || a === 'DARK'); })) return mag.cmd;
  return pass;
}

// ================================================================================================================ attacks against me
function attackMove(s: GameState, p: PlayerId, moves: Move[]): Command {
  const b = s.battle;
  if (!b || s.cards[b.attacker]?.controller === p) return pass;
  const lu = actMove(moves, 'm3-lucina-switch');
  if (lu && lvOk(s, b.attacker) && currentAtk(s, b.attacker) >= 1500) return lu.cmd;
  const rh = actMove(moves, 'm3-rhapsodia-revive');
  if (rh && controlsSynchro(s, p) && hasRhapsodiaCost(s, p) && oppCardValue(s, b.attacker) >= 3.5) return rh.cmd;
  return pass;
}

// ================================================================================================================ Summon negation (side Solemns)
function summonMove(s: GameState, p: PlayerId, moves: Move[]): Command {
  const sm = s.summoning;
  if (!sm || sm.player === p) return pass;
  const value = sm.uids.reduce((a, u) => a + oppCardValue(s, u) + (dataOf(s, u).monsterKind && ['synchro', 'xyz', 'link', 'fusion'].includes(dataOf(s, u).monsterKind!) ? 1 : 0), 0);
  if (value < 4) return pass;
  const w = actMove(moves, 'solemn-warning');
  if (w && s.players[p].lp > 3000) return w.cmd;
  const j = actMove(moves, 'solemn-judgment');
  if (j && s.players[p].lp >= 4000 && value >= 5) return j.cmd;
  return pass;
}

// ================================================================================================================ entry
export function windowMove(s: GameState, p: PlayerId): Command {
  const w = s.window!;
  // Activations the Bagooska Defense lock would negate are never played.
  const moves = withoutLocked(s, p, legalMoves(s, p));
  switch (w.kind) {
    case 'trigger': return triggerMove(s, p, moves);
    case 'summon': return summonMove(s, p, moves);
    case 'attack': return s.chain.length ? respondMove(s, p, moves) : attackMove(s, p, moves);
    case 'quick': return isMyTurn(s, p) ? pass : quickMove(s, p, moves);
    case 'response': {
      if (s.chain.length) return respondMove(s, p, moves);
      return pass;
    }
  }
  return pass;
}


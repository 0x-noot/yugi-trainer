import { getCard, isExtraDeckCard } from '../cards';
import type { Command, GameState, PlayerId } from './types';
import { effectsOf, type EffectDef } from './effects/types';
import { canActivate, isOpen, maxAttacks, isReplayAttacker } from './commands';
import { fieldMonsters, faceUpMonsters, freeMainZones, other, currentName, freeSpellTrapZones, inMonsterZone } from './state';
import { summonForbidden, attackForbidden } from './continuous';
import {
  validateXyz, validateLink, validateSynchro, pendulumCandidates, xyzReq, linkReq, synchroReq, subsets, tributesNeeded, tributeCandidates,
  proceduresOf, TRIBUTE_RULES, procedurePhaseOk, handSynchroCandidates,
} from './summon';

export type MoveKind = 'summon' | 'set' | 'activate' | 'scale' | 'pendulum' | 'xyz' | 'link' | 'synchro' | 'procedure' | 'attack' | 'phase' | 'pass' | 'position';
export interface LegalMove { cmd: Command; label: string; uid?: string; kind: MoveKind; effect?: EffectDef }

const NOMI = /Cannot be Normal Summoned\/Set|Cannot be Normal Summoned or Set/;
const MAX_COMBOS_PER_CARD = 6;

/** Every effect `player` can activate right now (respecting the current window). */
export function activationMoves(s: GameState, player: PlayerId): LegalMove[] {
  const moves: LegalMove[] = [];
  const p = s.players[player];
  const seen = new Set<string>();
  const consider = (uid: string) => {
    const c = s.cards[uid];
    for (const eff of effectsOf(c.cardId)) {
      if (canActivate(s, uid, eff, player) !== null) continue;
      const key = `${c.cardId}:${eff.id}:${c.loc.zone}`;
      if (seen.has(key) && (c.loc.zone === 'hand' || c.loc.zone === 'gy' || c.loc.zone === 'deck' || c.loc.zone === 'banished')) continue;
      seen.add(key);
      const where = c.loc.zone === 'stz' && !c.faceUp ? ' (Set)' : c.loc.zone === 'hand' && getCard(c.cardId).cardType === 'trap' ? ' (from hand)' : '';
      moves.push({ cmd: { type: 'activate', uid, effectId: eff.id }, label: `${currentName(s, uid)}${where}: ${eff.label}`, uid, kind: 'activate', effect: eff });
    }
  };
  for (const uid of p.hand) consider(uid);
  for (const m of fieldMonsters(s, player)) consider(m.uid);
  for (const uid of [...p.stz, ...p.pzone, p.field]) if (uid) consider(uid);
  for (const uid of p.gy) consider(uid);
  for (const uid of p.banished) consider(uid);
  for (const uid of p.extra) if (s.cards[uid].faceUp) consider(uid);
  return moves;
}

function passLabel(s: GameState): string {
  const w = s.window!;
  switch (w.kind) {
    case 'trigger': return s.chain.length ? 'Done — let the opponent respond' : 'Decline remaining triggers';
    case 'summon': return 'Let the Summon happen (no negation)';
    case 'quick': return 'Pass (let your opponent continue)';
    case 'attack': return s.battle?.stage === 'damage' ? 'No response (continue to damage calculation)' : 'No response to the attack (pass)';
    default: return s.chain.length ? 'No response (pass)' : 'Proceed';
  }
}

/** All legal top-level commands for `player` in this state (inner choices excluded). */
export function legalMoves(s: GameState, player: PlayerId): LegalMove[] {
  const moves: LegalMove[] = [];
  if (s.result || s.pending) return moves;
  const p = s.players[player];
  const name = (uid: string) => currentName(s, uid);

  if (s.window) {
    if (s.window.player !== player) return moves;
    moves.push(...activationMoves(s, player));
    moves.push({ cmd: { type: 'pass' }, label: passLabel(s), kind: 'pass' });
    return moves;
  }
  if (!isOpen(s) || s.turnPlayer !== player) return moves;
  const main = s.phase === 'main1' || s.phase === 'main2';
  // Activations first: a label like "X: effect" must win over "Set X" when scripts match by substring.
  moves.push(...activationMoves(s, player));
  if (main) {
    const free = freeMainZones(s, player);
    if (!p.normalSummonUsed) {
      const seen = new Set<string>();
      for (const uid of p.hand) {
        const d = getCard(s.cards[uid].cardId);
        if (d.cardType !== 'monster' || seen.has(d.id)) continue;
        if (d.monsterKind === 'ritual' || isExtraDeckCard(d) || NOMI.test(d.officialText)) continue;
        seen.add(d.id);
        const need = tributesNeeded(d);
        const kind = need ? 'tribute' : 'normal';
        if (summonForbidden(s, player, d.id, kind, false)) continue;
        if (need === 0) {
          if (!free.length) continue;
          moves.push({ cmd: { type: 'normalSummon', uid, position: 'attack' }, label: `Normal Summon ${d.name}`, uid, kind: 'summon' });
          moves.push({ cmd: { type: 'setMonster', uid }, label: `Set ${d.name}`, uid, kind: 'set' });
        } else if (tributeCandidates(s, player, d.id).length >= need) {
          const to = TRIBUTE_RULES[d.id]?.toOpponent ? " to your opponent's field" : TRIBUTE_RULES[d.id]?.fieldFor ? ' (to the side you Tribute from)' : '';
          moves.push({ cmd: { type: 'normalSummon', uid, position: 'attack' }, label: `Tribute Summon ${d.name} (${need} Tribute${need > 1 ? 's' : ''})${to}`, uid, kind: 'summon' });
          if (!TRIBUTE_RULES[d.id]?.noSet) moves.push({ cmd: { type: 'setMonster', uid }, label: `Tribute Set ${d.name} (${need} Tribute${need > 1 ? 's' : ''})`, uid, kind: 'set' });
        }
      }
    }
    const seenSet = new Set<string>();
    for (const uid of p.hand) {
      const d = getCard(s.cards[uid].cardId);
      if (d.cardType === 'monster') {
        if (d.isPendulum && [0, 1].some((i) => p.pzone[i] === null && p.stz[i === 0 ? 0 : 4] === null)) moves.push({ cmd: { type: 'placeScale', uid }, label: `Place ${d.name} in a Pendulum Zone (Scale ${d.scale})`, uid, kind: 'scale' });
      } else if (!seenSet.has(d.id) && (freeSpellTrapZones(s, player) > 0 || (d.cardType === 'spell' && d.spellKind === 'field'))) {
        seenSet.add(d.id);
        moves.push({ cmd: { type: 'setSpellTrap', uid }, label: `Set ${d.name}`, uid, kind: 'set' });
      }
    }
  }
  if (main) {
    const pc = pendulumCandidates(s, player);
    if (pc.length && !p.pendulumSummonUsed && free(s, player)) moves.push({ cmd: { type: 'pendulumSummon' }, label: `Pendulum Summon (${[...new Set(pc.map(name))].join(', ')})`, kind: 'pendulum' });
    // Extra Deck summons by their procedure
    const mons = faceUpMonsters(s, player).map((m) => m.uid);
    // "1 Tuner in your hand can be used as 1 of the other materials" (hand clauses): at most 1 hand material per combo.
    const handMats = handSynchroCandidates(s, player);
    const synchroPool = handMats.length ? [...mons, ...handMats] : mons;
    const handLabel = (u: string) => `${name(u)}${s.cards[u].loc.zone === 'hand' ? ' [hand]' : ''}`;
    const seenX = new Set<string>();
    for (const uid of p.extra) {
      const c = s.cards[uid];
      if (c.faceUp || seenX.has(c.cardId)) continue;
      seenX.add(c.cardId);
      const d = getCard(c.cardId);
      let n = 0;
      const push = (kind: 'xyz' | 'link' | 'synchro', combo: string[]) => {
        const verb = kind === 'xyz' ? 'Xyz' : kind === 'link' ? 'Link' : 'Synchro';
        const type = kind === 'xyz' ? 'xyzSummon' : kind === 'link' ? 'linkSummon' : 'synchroSummon';
        moves.push({ cmd: { type, uid, materials: combo } as Command, label: `${verb} Summon ${d.name} (${combo.map(handLabel).join(' + ')})`, uid, kind });
        n++;
      };
      if (d.monsterKind === 'xyz') {
        const r = xyzReq(d.id);
        const combos: string[][] = [];
        if (r) for (const combo of subsets(mons, r.min, r.max)) { if (n >= MAX_COMBOS_PER_CARD) break; if (validateXyz(s, player, uid, combo) === null) { push('xyz', combo); combos.push(combo); } }
        // Xyz Monsters can also be Summoned in face-up Defense Position (listed after the Attack Position moves).
        for (const combo of combos) moves.push({ cmd: { type: 'xyzSummon', uid, materials: combo, position: 'defense' }, label: `Xyz Summon ${d.name} in Defense Position (${combo.map(handLabel).join(' + ')})`, uid, kind: 'xyz' });
      }
      if (d.monsterKind === 'link') { const r = linkReq(d.id); if (r) for (const combo of subsets(mons, r.min, r.max)) { if (n >= MAX_COMBOS_PER_CARD) break; if (validateLink(s, player, uid, combo) === null) push('link', combo); } }
      if (d.monsterKind === 'synchro') {
        const r = synchroReq(d.id);
        if (r) for (const combo of subsets(synchroPool, 2, Math.min(synchroPool.length, 5))) {
          if (n >= MAX_COMBOS_PER_CARD) break;
          if (handMats.length && combo.filter((u) => handMats.includes(u)).length > 1) continue;
          if (validateSynchro(s, player, uid, combo) === null) push('synchro', combo);
        }
      }
    }
  }
  // Card procedures (from hand / Extra Deck / GY)
  for (const uid of [...p.hand, ...p.extra.filter((u) => !s.cards[u].faceUp), ...p.gy]) {
    const c = s.cards[uid];
    for (const proc of proceduresOf(c.cardId)) {
      if (!proc.from.includes(c.loc.zone as 'hand')) continue;
      if (!procedurePhaseOk(s, proc)) continue;
      if (proc.oncePerTurn && p.hopt.includes(`${getCard(c.cardId).name}::proc:${proc.id}`)) continue;
      if (summonForbidden(s, player, c.cardId, proc.kind, false)) continue;
      if (!proc.condition(s, player, uid)) continue;
      if (moves.some((m) => m.kind === 'procedure' && (m.cmd as { procId: string }).procId === proc.id && s.cards[m.uid!].loc.zone === c.loc.zone)) continue;
      moves.push({ cmd: { type: 'procedureSummon', uid, procId: proc.id }, label: `${proc.label}: ${getCard(c.cardId).name}${proc.toOpponent && !/opponent's field/.test(proc.label) ? " (to your opponent's field)" : ''}`, uid, kind: 'procedure' });
    }
  }
  if (main) for (const m of fieldMonsters(s, player)) {
    if (m.summonedTurn === s.turn || m.attacks > 0 || m.mem?.positionChangedTurn === s.turn) continue;
    if (!m.faceUp) { moves.push({ cmd: { type: 'changePosition', uid: m.uid }, label: `Flip Summon ${getCard(m.cardId).name}`, uid: m.uid, kind: 'position' }); continue; }
    if (getCard(m.cardId).monsterKind === 'link') continue;
    moves.push({ cmd: { type: 'changePosition', uid: m.uid }, label: `Change ${name(m.uid)} to ${m.position === 'attack' ? 'Defense' : 'Attack'} Position`, uid: m.uid, kind: 'position' });
  }
  if (s.phase === 'battle' && s.turn > 1) {
    const opp = fieldMonsters(s, other(player));
    for (const m of faceUpMonsters(s, player)) {
      if (m.position !== 'attack' || m.cannotAttack || !inMonsterZone(m)) continue;
      const replay = isReplayAttacker(s, m);
      if (!replay && m.attacks >= maxAttacks(s, m.uid)) continue;
      const tag = replay ? ' (replay)' : '';
      if (opp.length === 0) { if (!p.flags.cannotAttackDirectly && !attackForbidden(s, m, null)) moves.push({ cmd: { type: 'attack', uid: m.uid, target: null }, label: `${name(m.uid)} attacks directly${tag}`, uid: m.uid, kind: 'attack' }); }
      else for (const t of opp) if (!attackForbidden(s, m, t)) moves.push({ cmd: { type: 'attack', uid: m.uid, target: t.uid }, label: `${name(m.uid)} attacks ${t.faceUp ? name(t.uid) : 'a face-down monster'}${tag}`, uid: m.uid, kind: 'attack' });
    }
  }
  const nextLabel: Record<string, string> = { draw: 'Standby Phase', standby: 'Main Phase 1', main1: s.turn === 1 ? 'Main Phase 2 (no Battle Phase on turn 1)' : 'Battle Phase', battle: 'Main Phase 2', main2: 'End Phase', end: 'End Turn' };
  moves.push({ cmd: { type: s.phase === 'end' ? 'endTurn' : 'nextPhase' }, label: `Go to ${nextLabel[s.phase]}`, kind: 'phase' });
  if (s.phase !== 'end') moves.push({ cmd: { type: 'endTurn' }, label: 'End Turn', kind: 'phase' });
  return moves;
}
function free(s: GameState, player: PlayerId): boolean { return freeMainZones(s, player).length > 0; }

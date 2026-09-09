import { getCard } from '../cards';
import type { Command, GameState, PlayerId, Location } from './types';
import { effectsOf, type EffectDef } from './effects/types';
import { canActivate, isOpen } from './commands';
import { fieldMonsters, faceUpMonsters, freeMainZones, other, summonableZones, usableExtraZones, pointedZones } from './state';
import { XYZ_REQS, LINK_REQS, validateXyz, validateLink, pendulumCandidates } from './summon';

export interface LegalMove { cmd: Command; label: string; uid?: string; kind: 'summon' | 'set' | 'activate' | 'scale' | 'pendulum' | 'xyz' | 'link' | 'attack' | 'phase' | 'pass' | 'position'; effect?: EffectDef }

function combos<T>(arr: T[], k: number): T[][] {
  const out: T[][] = [];
  const rec = (start: number, acc: T[]) => { if (acc.length === k) { out.push(acc.slice()); return; } for (let i = start; i < arr.length; i++) { acc.push(arr[i]); rec(i + 1, acc); acc.pop(); } };
  rec(0, []);
  return out;
}

/** All legal top-level commands for `player` in this state (inner choices excluded). */
export function legalMoves(s: GameState, player: PlayerId): LegalMove[] {
  const moves: LegalMove[] = [];
  if (s.result || s.pending) return moves;
  const p = s.players[player];
  const name = (uid: string) => getCard(s.cards[uid].cardId).name;

  // Activations available in any state (quick effects / triggers / responses)
  const activations = (kinds: EffectDef['kind'][] | null) => {
    const seen = new Set<string>();
    const consider = (uid: string) => {
      const c = s.cards[uid];
      for (const eff of effectsOf(c.cardId)) {
        if (kinds && !kinds.includes(eff.kind)) continue;
        if (eff.kind === 'trigger') { if (!s.triggers.some((t) => t.uid === uid && t.effectId === eff.id && t.player === player)) continue; }
        else if (s.window && eff.speed < 2) continue;
        if (canActivate(s, uid, eff, player) !== null) continue;
        const key = `${c.cardId}:${eff.id}:${c.loc.zone}`;
        if (seen.has(key) && (c.loc.zone === 'hand' || c.loc.zone === 'gy' || c.loc.zone === 'deck')) continue;
        seen.add(key);
        moves.push({ cmd: { type: 'activate', uid, effectId: eff.id }, label: `${name(uid)}: ${eff.label}`, uid, kind: 'activate', effect: eff });
      }
    };
    for (const uid of p.hand) consider(uid);
    for (const m of fieldMonsters(s, player)) if (m.faceUp) consider(m.uid);
    for (const uid of [...p.stz, ...p.pzone, p.field]) if (uid) consider(uid);
    for (const uid of p.gy) consider(uid);
    for (const uid of p.banished) consider(uid);
    for (const uid of p.extra) if (s.cards[uid].faceUp) consider(uid);
  };

  if (s.window) {
    if (s.window.player !== player) return moves;
    if (s.window.kind === 'trigger') {
      activations(['trigger']);
      moves.push({ cmd: { type: 'pass' }, label: s.chain.length ? 'Done — let the opponent respond' : 'Decline remaining triggers', kind: 'pass' });
    } else {
      activations(['quick', 'spell', 'trap', 'trigger']);
      moves.push({ cmd: { type: 'pass' }, label: s.chain.length ? 'No response (pass)' : 'Proceed', kind: 'pass' });
    }
    return moves;
  }
  if (!isOpen(s)) return moves;
  if (s.turnPlayer !== player) {
    // opponent's turn, open state: only quick effects (driver asks)
    activations(['quick', 'trap']);
    return moves;
  }
  const main = s.phase === 'main1' || s.phase === 'main2';
  if (main) {
    const free = freeMainZones(s, player);
    if (!p.normalSummonUsed && free.length) {
      for (const uid of p.hand) {
        const d = getCard(s.cards[uid].cardId);
        if (d.cardType !== 'monster') continue;
        const lv = d.level ?? 0;
        if (lv <= 4) {
          moves.push({ cmd: { type: 'normalSummon', uid, zone: free[0].index!, position: 'attack' }, label: `Normal Summon ${d.name}`, uid, kind: 'summon' });
          moves.push({ cmd: { type: 'setMonster', uid, zone: free[0].index! }, label: `Set ${d.name}`, uid, kind: 'set' });
        } else if (lv <= 6) {
          const trib = fieldMonsters(s, player);
          if (trib.length) moves.push({ cmd: { type: 'normalSummon', uid, zone: free[0].index!, position: 'attack', tributes: [trib[0].uid] }, label: `Tribute Summon ${d.name}`, uid, kind: 'summon' });
        }
      }
    }
    for (const uid of p.hand) {
      const d = getCard(s.cards[uid].cardId);
      if (d.cardType === 'monster') { if (d.isPendulum && [0, 1].some((i) => p.pzone[i] === null && p.stz[i === 0 ? 0 : 4] === null)) moves.push({ cmd: { type: 'placeScale', uid }, label: `Place ${d.name} in a Pendulum Zone (Scale ${d.scale})`, uid, kind: 'scale' }); }
      else if (p.stz.some((z) => z === null)) moves.push({ cmd: { type: 'setSpellTrap', uid }, label: `Set ${d.name}`, uid, kind: 'set' });
    }
    activations(['ignition', 'spell', 'pendulum', 'quick', 'trap']);
    // Pendulum Summon
    const pc = pendulumCandidates(s, player);
    if (pc.length && !p.pendulumSummonUsed) {
      const zones = summonableZones(s, player, { fromExtra: false, needsLink: false }).filter((z) => z.zone === 'mmz');
      if (zones.length) moves.push({ cmd: { type: 'pendulumSummon' }, label: `Pendulum Summon (${[...new Set(pc.map(name))].join(', ')})`, kind: 'pendulum' });
    }
    // Xyz / Link
    const mons = faceUpMonsters(s, player).map((m) => m.uid);
    const seenX = new Set<string>();
    for (const uid of p.extra) {
      const c = s.cards[uid];
      if (c.faceUp) continue;
      const d = getCard(c.cardId);
      if (seenX.has(c.cardId)) continue;
      if (d.monsterKind === 'xyz' && XYZ_REQS[c.cardId]) {
        for (const combo of combos(mons, XYZ_REQS[c.cardId].count)) {
          const zone: Location = summonableZones(s, player, { fromExtra: true, needsLink: false })[0] ?? s.cards[combo[0]].loc;
          if (validateXyz(s, player, uid, combo, zone) === null) { moves.push({ cmd: { type: 'xyzSummon', uid, materials: combo }, label: `Xyz Summon ${d.name} (${combo.map(name).join(' + ')})`, uid, kind: 'xyz' }); seenX.add(c.cardId); }
        }
      }
      if (d.monsterKind === 'link' && LINK_REQS[c.cardId]) {
        const req = LINK_REQS[c.cardId];
        for (let k = req.min; k <= req.max; k++) for (const combo of combos(mons, k)) {
          const zonesTry: Location[] = [...usableExtraZones(s, player)];
          for (const m of faceUpMonsters(s, player)) if (!combo.includes(m.uid)) for (const z of pointedZones(s, m.uid)) zonesTry.push(z);
          const z = zonesTry.find((zz) => validateLink(s, player, uid, combo, zz) === null);
          if (z) { moves.push({ cmd: { type: 'linkSummon', uid, materials: combo }, label: `Link Summon ${d.name} (${combo.map(name).join(' + ')})`, uid, kind: 'link' }); seenX.add(c.cardId); }
        }
      }
    }
    for (const m of faceUpMonsters(s, player)) if (m.summonedTurn !== s.turn && m.attacks === 0) moves.push({ cmd: { type: 'changePosition', uid: m.uid }, label: `Change ${name(m.uid)} to ${m.position === 'attack' ? 'Defense' : 'Attack'} Position`, uid: m.uid, kind: 'position' });
  }
  if (s.phase === 'battle') {
    activations(['quick', 'trap']);
    const opp = fieldMonsters(s, other(player));
    for (const m of faceUpMonsters(s, player)) {
      if (m.position !== 'attack' || m.cannotAttack) continue;
      const d = getCard(m.cardId);
      const max = m.attackAllTwice ? 99 : d.id === 'lunalight-leo-dancer' || d.id === 'lunalight-liger-dancer' ? 2 : 1;
      if (m.attacks >= max || s.turn === 1) continue;
      if (opp.length === 0) { if (!p.flags.cannotAttackDirectly) moves.push({ cmd: { type: 'attack', uid: m.uid, target: null }, label: `${name(m.uid)} attacks directly`, uid: m.uid, kind: 'attack' }); }
      else for (const t of opp) moves.push({ cmd: { type: 'attack', uid: m.uid, target: t.uid }, label: `${name(m.uid)} attacks ${name(t.uid)}`, uid: m.uid, kind: 'attack' });
    }
  }
  const nextLabel: Record<string, string> = { draw: 'Standby Phase', standby: 'Main Phase 1', main1: s.turn === 1 ? 'Main Phase 2 (no Battle Phase on turn 1)' : 'Battle Phase', battle: 'Main Phase 2', main2: 'End Phase', end: 'End Turn' };
  moves.push({ cmd: { type: s.phase === 'end' ? 'endTurn' : 'nextPhase' }, label: `Go to ${nextLabel[s.phase]}`, kind: 'phase' });
  return moves;
}

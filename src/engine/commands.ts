import { getCard } from '../cards';
import type { Command, GameState, PlayerId, ChainLink, TriggerRef, Location, EffectTag } from './types';
import { NeedDecision, IllegalChoice, effectsOf, getEffect, zoneToFrom, type EffectDef, type ChoiceStream, type Ctx } from './effects/types';
import { makeCtx } from './ctx';
import { card, data, other, isOnField, toGY, placeMonster, placeSpellTrap, placeScale as placeScaleFn, markSummon, emit, log, EngineError, hoptKey, faceUpMonsters, fieldMonsters, currentAtk, currentDef, lpChange, destroy, setPhase, draw, freeMainZones, banish, controlsNoCards, allFieldCards } from './state';
import { performXyz, performLink, performPendulum, pendulumCandidates } from './summon';
import { summonableZones, usableExtraZones, pointedZones, zoneOccupant, sameLoc } from './state';

export { NeedDecision, IllegalChoice };

/** Pure state transition. Never mutates the input. */
export function apply(state: GameState, cmd: Command): GameState {
  const s = structuredClone(state);
  s.pending = null;
  s.lastError = null;
  const stream: ChoiceStream = { choices: cmd.choices ?? [], i: 0, keyCounter: 0 };
  try {
    run(s, cmd, stream);
    return s;
  } catch (e) {
    if (e instanceof NeedDecision) {
      return { ...state, pending: { cmd, prompt: e.prompt }, lastError: null };
    }
    if (e instanceof IllegalChoice) {
      const choices = (cmd.choices ?? []).slice(0, -1);
      if ((cmd.choices ?? []).length === 0) return { ...state, pending: null, lastError: e.message, events: [...state.events, { t: 'illegal', text: e.message }] };
      const retry = apply(state, { ...cmd, choices });
      if (retry.pending) return { ...retry, pending: { ...retry.pending, error: e.message } };
      return { ...state, lastError: e.message };
    }
    if (e instanceof EngineError) {
      return { ...state, pending: null, lastError: e.message, events: [...state.events, { t: 'illegal', text: e.message }] };
    }
    throw e;
  }
}

export function isOpen(s: GameState): boolean {
  return s.window === null && s.chain.length === 0 && s.pending === null && !s.result;
}
export function actingPlayer(s: GameState): PlayerId {
  if (s.window) return s.window.player;
  return s.turnPlayer;
}

function requireOpen(s: GameState, player: PlayerId) {
  if (s.result) throw new EngineError('The Duel is over');
  if (s.window) throw new EngineError(s.window.kind === 'trigger' ? 'Resolve or decline the pending trigger effects first' : 'A Chain is being built — respond or pass');
  if (s.turnPlayer !== player) throw new EngineError("It is not your turn");
}
function requireMain(s: GameState) {
  if (s.phase !== 'main1' && s.phase !== 'main2') throw new EngineError('Only during your Main Phase');
}

function run(s: GameState, cmd: Command, stream: ChoiceStream) {
  const me = actingPlayer(s);
  if (isOpen(s)) s.openCursor = s.events.length;
  switch (cmd.type) {
    case 'normalSummon': return normalSummon(s, me, cmd.uid, cmd.zone, cmd.position, cmd.tributes ?? []);
    case 'setMonster': return setMonster(s, me, cmd.uid, cmd.zone);
    case 'activate': return activate(s, me, cmd.uid, cmd.effectId, stream);
    case 'setSpellTrap': return setSpellTrap(s, me, cmd.uid);
    case 'placeScale': return placeScale(s, me, cmd.uid, stream);
    case 'pendulumSummon': return pendulumSummonCmd(s, me, cmd.uids, cmd.zones, stream);
    case 'xyzSummon': return xyzSummonCmd(s, me, cmd.uid, cmd.materials, cmd.zone, stream);
    case 'linkSummon': return linkSummonCmd(s, me, cmd.uid, cmd.materials, cmd.zone, stream);
    case 'attack': return attack(s, me, cmd.uid, cmd.target);
    case 'changePosition': return changePosition(s, me, cmd.uid);
    case 'pass': return pass(s, me, stream);
    case 'declineTriggers': return pass(s, me, stream);
    case 'nextPhase': return nextPhase(s, me, stream);
    case 'endTurn': return endTurn(s, me, stream);
  }
}

// ---------------- Summons ----------------
function normalSummon(s: GameState, me: PlayerId, uid: string, zone: number, position: 'attack' | 'defense', tributes: string[]) {
  requireOpen(s, me); requireMain(s);
  const p = s.players[me];
  const c = card(s, uid);
  const d = getCard(c.cardId);
  if (!p.hand.includes(uid)) throw new EngineError('That card is not in your hand');
  if (d.cardType !== 'monster') throw new EngineError('Only monsters can be Normal Summoned');
  if (p.normalSummonUsed) throw new EngineError('You already used your Normal Summon this turn');
  const lv = d.level ?? 0;
  const need = lv >= 7 ? 2 : lv >= 5 ? 1 : 0;
  if (tributes.length !== need) throw new EngineError(need === 0 ? 'This monster does not need Tributes' : `A Level ${lv} monster needs ${need} Tribute${need > 1 ? 's' : ''}`);
  for (const t of tributes) if (!fieldMonsters(s, me).some((m) => m.uid === t)) throw new EngineError('Tributes must be monsters you control');
  for (const t of tributes) toGY(s, t);
  if (p.mmz[zone] !== null) throw new EngineError('That Monster Zone is occupied');
  placeMonster(s, uid, { zone: 'mmz', index: zone }, position, true);
  p.normalSummonUsed = true;
  markSummon(s, uid, 'normal', me, 'hand');
  log(s, `Normal Summon ${d.name}`);
  afterAction(s);
}
function setMonster(s: GameState, me: PlayerId, uid: string, zone: number) {
  requireOpen(s, me); requireMain(s);
  const p = s.players[me];
  const c = card(s, uid);
  const d = getCard(c.cardId);
  if (!p.hand.includes(uid) || d.cardType !== 'monster') throw new EngineError('Choose a monster in your hand');
  if (p.normalSummonUsed) throw new EngineError('You already used your Normal Summon/Set this turn');
  if ((d.level ?? 0) >= 5) throw new EngineError('Tribute Set is not supported in this trainer');
  if (p.mmz[zone] !== null) throw new EngineError('That Monster Zone is occupied');
  placeMonster(s, uid, { zone: 'mmz', index: zone }, 'defense', false);
  p.normalSummonUsed = true;
  emit(s, { t: 'summon', uid, kind: 'set', player: me, from: 'hand', zone: { zone: 'mmz', index: zone } });
  afterAction(s);
}
function setSpellTrap(s: GameState, me: PlayerId, uid: string) {
  requireOpen(s, me); requireMain(s);
  const p = s.players[me];
  const d = data(s, uid);
  if (!p.hand.includes(uid) || d.cardType === 'monster') throw new EngineError('Choose a Spell or Trap in your hand');
  const c = card(s, uid);
  placeSpellTrap(s, uid, false);
  c.setTurn = s.turn;
  log(s, `Set a card`);
  afterAction(s);
}
function placeScale(s: GameState, me: PlayerId, uid: string, stream: ChoiceStream) {
  requireOpen(s, me); requireMain(s);
  const p = s.players[me];
  const d = data(s, uid);
  if (!p.hand.includes(uid) || !d.isPendulum) throw new EngineError('Choose a Pendulum Monster in your hand');
  const free = [0, 1].filter((i) => p.pzone[i] === null && p.stz[i === 0 ? 0 : 4] === null) as (0 | 1)[];
  if (free.length === 0) throw new EngineError('Both Pendulum Zones are in use');
  const ctx = makeCtx(s, me, card(s, uid), stream);
  const side = free.length === 1 ? free[0] : ctx.choose<0 | 1>('Which Pendulum Zone?', [{ label: 'Left Pendulum Zone', value: 0 }, { label: 'Right Pendulum Zone', value: 1 }]);
  placeScaleFn(s, uid, side);
  log(s, `Placed ${d.name} in the Pendulum Zone (Scale ${d.scale})`);
  afterAction(s);
}
function changePosition(s: GameState, me: PlayerId, uid: string) {
  requireOpen(s, me); requireMain(s);
  const c = card(s, uid);
  if (!isOnField(c) || c.controller !== me || !c.faceUp) throw new EngineError('Choose a face-up monster you control');
  if (c.summonedTurn === s.turn) throw new EngineError('Cannot change the battle position of a monster the turn it was Summoned');
  if (c.attacks > 0) throw new EngineError('This monster already attacked');
  c.position = c.position === 'attack' ? 'defense' : 'attack';
  afterAction(s);
}

function zoneLabel(z: Location): string { return z.zone === 'emz' ? `Extra Monster Zone ${z.index === 0 ? 'Left' : 'Right'}` : `Main Monster Zone ${(z.index ?? 0) + 1}`; }
function pickZone(s: GameState, me: PlayerId, zones: Location[], stream: ChoiceStream, title = 'Choose a zone'): Location {
  if (zones.length === 0) throw new EngineError('No available Monster Zone');
  if (zones.length === 1) return zones[0];
  const ctx = makeCtx(s, me, card(s, s.players[me].hand[0] ?? Object.keys(s.cards)[0]), stream);
  return ctx.choose<Location>(title, zones.map((z) => ({ label: zoneLabel(z), value: z })));
}
function xyzSummonCmd(s: GameState, me: PlayerId, uid: string, materials: string[], zone: Location | undefined, stream: ChoiceStream) {
  requireOpen(s, me); requireMain(s);
  if (!zone) {
    const cands = [...summonableZones(s, me, { fromExtra: true, needsLink: false }), ...materials.map((m) => s.cards[m].loc).filter((l) => l.zone === 'mmz')];
    zone = pickZone(s, me, dedupeZones(cands), stream, `Xyz Summon ${data(s, uid).name}: choose a zone`);
  }
  performXyz(s, me, uid, materials, zone);
  afterAction(s);
}
function linkSummonCmd(s: GameState, me: PlayerId, uid: string, materials: string[], zone: Location | undefined, stream: ChoiceStream) {
  requireOpen(s, me); requireMain(s);
  if (!zone) {
    const cands: Location[] = [...usableExtraZones(s, me)];
    for (const m of faceUpMonsters(s, me)) if (!materials.includes(m.uid)) for (const z of pointedZones(s, m.uid)) { const occ = zoneOccupant(s, me, z); if (occ === null || materials.includes(occ)) cands.push(z); }
    zone = pickZone(s, me, dedupeZones(cands), stream, `Link Summon ${data(s, uid).name}: choose a zone`);
  }
  performLink(s, me, uid, materials, zone);
  afterAction(s);
}
function pendulumSummonCmd(s: GameState, me: PlayerId, uids: string[] | undefined, zones: Location[] | undefined, stream: ChoiceStream) {
  requireOpen(s, me); requireMain(s);
  if (!uids) {
    const cands = pendulumCandidates(s, me);
    if (!cands.length) throw new EngineError('No monster can be Pendulum Summoned');
    const ctx = makeCtx(s, me, card(s, cands[0]), stream);
    const maxN = Math.min(cands.length, freeMainZones(s, me).length + usableExtraZones(s, me).length);
    uids = cands.length === 1 ? cands : ctx.chooseMany<string>('Pendulum Summon which monsters?', cands.map((u) => ({ label: data(s, u).name, value: u, uid: u, group: s.cards[u].loc.zone === 'extra' ? 'Extra Deck' : 'Hand' })), 1, maxN);
  }
  if (!zones) {
    zones = [];
    for (const u of uids) {
      const fromExtra = s.cards[u].loc.zone === 'extra';
      const legal = summonableZones(s, me, { fromExtra, needsLink: fromExtra }).filter((z) => !zones!.some((x) => sameLoc(x, z)));
      zones.push(pickZone(s, me, legal, stream, `Zone for ${data(s, u).name}`));
    }
  }
  performPendulum(s, me, uids, zones);
  afterAction(s);
}
function dedupeZones(zs: Location[]): Location[] { const out: Location[] = []; for (const z of zs) if (!out.some((o) => sameLoc(o, z))) out.push(z); return out; }

// ---------------- Activation ----------------
export function canActivate(s: GameState, uid: string, eff: EffectDef, player: PlayerId): string | null {
  const c = card(s, uid);
  const d = getCard(c.cardId);
  if (c.controller !== player && !(c.loc.zone === 'hand' || c.loc.zone === 'gy' || c.loc.zone === 'banished' || c.loc.zone === 'extra' ? c.owner === player : false)) return 'Not your card';
  const from = zoneToFrom(c.loc.zone, c.faceUp);
  if (!eff.from.includes(from)) return 'Cannot activate from here';
  const p = s.players[player];
  if (eff.opt === 'hard' && p.hopt.includes(hoptKey(d.name, eff.optKey ?? eff.id))) return `You already used this effect of "${d.name}" this turn (hard once per turn)`;
  if (eff.opt === 'soft' && c.softOpt.includes(eff.id)) return 'This card already used that effect this turn (once per turn)';
  if (c.cannotActivate && isOnField(c)) return 'This monster cannot activate its effects';
  if (p.flags.crossoutNames.includes(d.name)) return 'Negated by Crossout Designator this turn';
  if (p.flags.calledByNames.some((x) => x.name === d.name && x.untilTurn >= s.turn) && (eff.kind !== 'spell' && eff.kind !== 'trap')) return 'Negated by Called by the Grave';
  if (s.turnPlayer !== player && s.phase === 'battle' && p.flags.noBattlePhaseActivations) return 'Cannot activate during the Battle Phase (Kaleido Chick)';
  if (c.lockedTurn === s.turn && from === 'set') return 'That card cannot be activated this turn';
  if (eff.kind === 'trap' && from === 'set' && c.setTurn === s.turn) return 'A Trap cannot be activated the turn it was Set';
  if (eff.kind === 'spell' && d.spellKind === 'quick-play' && from === 'set' && c.setTurn === s.turn) return 'A Quick-Play Spell cannot be activated the turn it was Set';
  if (eff.oppTurnOnly && s.turnPlayer === player) return "Only during your opponent's turn";
  if (eff.phases && !eff.phases.includes(s.phase as 'main1')) return 'Wrong phase';
  if (eff.condition && !eff.condition(s, c, player)) return 'Activation conditions are not met';
  if (eff.kind === 'trigger') {
    if (s.window && s.window.kind !== 'trigger' && !s.triggers.some((t) => t.uid === uid && t.effectId === eff.id)) return 'Trigger Effects are placed on the Chain when they trigger';
    return null;
  }
  if (eff.speed === 1) {
    if (s.window || s.chain.length) return 'Spell Speed 1 effects cannot be activated in response';
    if (s.turnPlayer !== player) return 'Only during your own turn';
    if (!eff.phases && s.phase !== 'main1' && s.phase !== 'main2') return 'Only during your Main Phase';
  }
  return null;
}

function activate(s: GameState, me: PlayerId, uid: string, effectId: string, stream: ChoiceStream) {
  if (s.result) throw new EngineError('The Duel is over');
  const eff = getEffect(effectId);
  const c = card(s, uid);
  const d = getCard(c.cardId);
  if (eff.cardId !== c.cardId) throw new EngineError('Effect does not belong to that card');
  const isTrigger = eff.kind === 'trigger';
  if (isTrigger) {
    if (!s.window) throw new EngineError('That Trigger Effect is not available right now');
    if (!s.triggers.some((t) => t.uid === uid && t.effectId === effectId && t.player === me)) throw new EngineError('That effect did not trigger');
    if (s.window.kind !== 'trigger' && s.window.player !== me) throw new EngineError('Not your priority');
  } else {
    if (s.window) {
      if (s.window.player !== me) throw new EngineError('Not your priority');
      if (eff.speed < 2) throw new EngineError('Only Quick Effects, Quick-Play Spells and Traps can be chained');
    }
  }
  const why = canActivate(s, uid, eff, me);
  if (why) throw new EngineError(why);
  const p = s.players[me];
  // Spell/Trap placement on activation
  const fromZone = c.loc.zone;
  if (d.cardType !== 'monster' && (fromZone === 'hand' || (fromZone === 'stz' && !c.faceUp))) {
    if (fromZone === 'hand') placeSpellTrap(s, uid, true); else c.faceUp = true;
    c.activatedTurn = s.turn;
    p.activatedNames.push(d.name);
  }
  const link: ChainLink = { id: s.nextLinkId++, effectId, uid, cardId: c.cardId, controller: me, label: `${d.name}: ${eff.label}`, targets: [], data: {}, negated: false, tags: [], speed: eff.speed, fromZone };
  const batch = isTrigger ? s.events.slice(s.triggers.find((t) => t.uid === uid && t.effectId === effectId)!.eventIndex) : [];
  const ctx = makeCtx(s, me, c, stream, link, batch);
  if (eff.opt === 'hard') p.hopt.push(hoptKey(d.name, eff.optKey ?? eff.id));
  if (eff.opt === 'soft') c.softOpt.push(eff.id);
  if (eff.activate) eff.activate(ctx);
  link.tags = typeof eff.tags === 'function' ? eff.tags(ctx) : eff.tags;
  s.chain.push(link);
  p.flags.activatedCardOrEffectThisTurn = true;
  if (d.cardType === 'monster') {
    const op = s.players[other(me)].flags;
    op.oppMonsterEffectThisTurn = true;
    if (s.turnPlayer !== me && (s.phase === 'main1' || s.phase === 'main2')) op.oppMonsterEffectInMyMain = true;
  }
  emit(s, { t: 'activate', linkId: link.id, effectId, uid, player: me, label: link.label });
  const wasTriggerWindow = s.window?.kind === 'trigger';
  s.triggers = s.triggers.filter((t) => !(t.uid === uid && t.effectId === effectId));
  // Hand triggers that key off an activation (Scarlet Tiger) stay "armed" for the rest of this Chain and can be activated in any response window.
  collectTriggers(s, true);
  const remainingSegoc = s.triggers.filter((t) => !isArmedHandTrigger(s, t));
  if (isTrigger && wasTriggerWindow && remainingSegoc.length > 0) s.window = { kind: 'trigger', player: me, passes: 0 };
  else s.window = { kind: 'response', player: other(me), passes: 0 };
}

function pass(s: GameState, me: PlayerId, stream: ChoiceStream) {
  if (s.result) throw new EngineError('The Duel is over');
  if (!s.window) throw new EngineError('Nothing to pass on');
  if (s.window.player !== me) throw new EngineError('Not your priority');
  if (s.window.kind === 'trigger') {
    s.triggers = [];
    if (s.chain.length === 0) { s.window = null; return finishOpen(s); }
    s.window = { kind: 'response', player: other(me), passes: 0 };
    return;
  }
  s.window.passes++;
  if (s.window.passes >= 2 || (s.window.kind === 'attack' && s.window.passes >= 2)) {
    s.triggers = [];
    if (s.chain.length) { resolveChain(s, stream); }
    if (s.battle && s.chain.length === 0) { resolveBattle(s, stream); }
    s.window = null;
    return finishOpen(s);
  }
  s.window.player = other(me);
}

/** After an open action or chain resolution: detect triggers, open trigger window if any. */
function afterAction(s: GameState) { finishOpen(s); }
function finishOpen(s: GameState) {
  if (s.result) return;
  if (s.chain.length) return;
  collectTriggers(s, false);
  if (s.triggers.length > 0) s.window = { kind: 'trigger', player: s.turnPlayer, passes: 0 };
  else if (s.battle && !s.window) s.window = { kind: 'attack', player: other(s.turnPlayer), passes: 0 };
}

/** Scan events since the cursor for trigger effects of the turn player (SEGOC simplified). */
export function collectTriggers(s: GameState, handOnly: boolean) {
  const start = s.eventCursor;
  const evs = s.events.slice(start);
  if (!handOnly) s.eventCursor = s.events.length;
  if (evs.length === 0) return;
  const existing = s.triggers;
  const found: TriggerRef[] = [];
  for (const uid of Object.keys(s.cards)) {
    const c = s.cards[uid];
    const p = c.loc.zone === 'hand' || c.loc.zone === 'gy' || c.loc.zone === 'banished' || c.loc.zone === 'extra' ? c.owner : c.controller;
    if (p !== s.turnPlayer && !isHandTrigger(c)) continue;
    const from = zoneToFrom(c.loc.zone, c.faceUp);
    for (const eff of effectsOf(c.cardId)) {
      if (eff.kind !== 'trigger' || !eff.trigger) continue;
      if (handOnly && !eff.from.includes('hand')) continue;
      if (!eff.from.includes(from)) continue;
      if (c.loc.zone === 'mmz' && c.loc.index === -1) continue; // xyz material
      for (let i = 0; i < evs.length; i++) {
        const ev = evs[i];
        if (!eff.trigger(ev, c, s)) continue;
        if (canActivate(s, uid, eff, p) !== null) continue;
        if (existing.some((t) => t.uid === uid && t.effectId === eff.id) || found.some((t) => t.uid === uid && t.effectId === eff.id)) break;
        found.push({ uid, effectId: eff.id, label: `${getCard(c.cardId).name}: ${eff.label}`, player: p, eventIndex: start });
        break;
      }
    }
  }
  s.triggers = [...existing, ...found];
}
function isHandTrigger(c: { loc: Location; cardId: string }): boolean {
  return c.loc.zone === 'hand' && c.cardId === 'lunalight-scarlet-tiger';
}
function isArmedHandTrigger(s: GameState, t: TriggerRef): boolean { const c = s.cards[t.uid]; return !!c && isHandTrigger(c); }

// ---------------- Chain resolution ----------------
export function resolveChain(s: GameState, stream: ChoiceStream) {
  while (s.chain.length) {
    const link = s.chain[s.chain.length - 1];
    const eff = getEffect(link.effectId);
    const c = s.cards[link.uid];
    const cardNegatedOnField = c && isOnField(c) && c.negated && link.fromZone !== 'hand' && link.fromZone !== 'gy' && eff.negatableOnField !== false && getCard(c.cardId).cardType === 'monster';
    const negated = link.negated || !!cardNegatedOnField;
    s.resolvingLink = link.id;
    if (!negated) {
      const ctx = makeCtx(s, link.controller, c, stream, link);
      eff.resolve(ctx);
    } else {
      log(s, `${link.label} — negated${link.negatedBy ? ` by ${link.negatedBy}` : cardNegatedOnField ? ' (its effects are negated)' : ''}, nothing happens`);
    }
    emit(s, { t: 'resolve', linkId: link.id, effectId: link.effectId, uid: link.uid, negated });
    s.chain.pop();
    // Normal / Quick-Play Spells and Normal Traps go to the GY after resolving
    if (c && isOnField(c)) {
      const d = getCard(c.cardId);
      if ((d.cardType === 'spell' && (d.spellKind === 'normal' || d.spellKind === 'quick-play')) || (d.cardType === 'trap' && d.trapKind === 'normal')) toGY(s, c.uid);
    }
  }
  s.resolvingLink = null;
}

// ---------------- Battle ----------------
function attack(s: GameState, me: PlayerId, uid: string, target: string | null) {
  requireOpen(s, me);
  if (s.phase !== 'battle') throw new EngineError('Attacks are declared during the Battle Phase');
  if (s.turn === 1) throw new EngineError('The player who goes first cannot conduct a Battle Phase on turn 1');
  const c = card(s, uid);
  if (!isOnField(c) || c.controller !== me || !c.faceUp || c.position !== 'attack') throw new EngineError('Choose a face-up Attack Position monster you control');
  if (c.cannotAttack) throw new EngineError('This monster cannot attack');
  const d = getCard(c.cardId);
  const maxAttacks = c.attackAllTwice ? 99 : (d.id === 'lunalight-leo-dancer' || d.id === 'lunalight-liger-dancer') ? 2 : 1;
  if (c.attacks >= maxAttacks) throw new EngineError('This monster has no attacks left this turn');
  const oppMonsters = fieldMonsters(s, other(me));
  if (target === null) {
    if (oppMonsters.length > 0) throw new EngineError('You cannot attack directly while your opponent controls a monster');
    if (s.players[me].flags.cannotAttackDirectly) throw new EngineError('Your monsters cannot attack directly this turn (S:P Little Knight)');
  } else {
    if (!oppMonsters.some((m) => m.uid === target)) throw new EngineError('Target must be a monster your opponent controls');
    if (c.attackAllTwice) {
      const times = (c as unknown as { attackedTargets?: Record<string, number> }).attackedTargets?.[target] ?? 0;
      if (times >= 2) throw new EngineError('Already attacked that monster twice');
    }
  }
  c.attacks++;
  s.battle = { attacker: uid, target };
  emit(s, { t: 'attack', attacker: uid, target });
  if (d.id === 'lunalight-cat-dancer') lpChange(s, other(me), -100, 'Cat Dancer attack declaration');
  s.window = { kind: 'attack', player: other(me), passes: 0 };
}
function resolveBattle(s: GameState, _stream: ChoiceStream) {
  const b = s.battle!;
  s.battle = null;
  const a = s.cards[b.attacker];
  if (!a || !isOnField(a) || !a.faceUp) { log(s, 'Attacker left the field; attack is cancelled'); return; }
  const me = a.controller;
  const opp = other(me);
  const atk = currentAtk(s, a.uid);
  const destroyed: string[] = [];
  let damage = 0;
  if (b.target === null) {
    damage = atk;
    lpChange(s, opp, -damage, `direct attack by ${data(s, a.uid).name}`);
  } else {
    const t = s.cards[b.target];
    if (!t || !isOnField(t)) { damage = atk; lpChange(s, opp, -damage, 'direct attack (target gone)'); }
    else {
      if (!t.faceUp) t.faceUp = true;
      const tAtk = currentAtk(s, t.uid), tDef = currentDef(s, t.uid);
      if (t.position === 'attack') {
        if (atk > tAtk) { damage = atk - tAtk; lpChange(s, opp, -damage, 'battle damage'); if (!consumeProtect(t)) { destroyed.push(t.uid); } }
        else if (atk < tAtk) { lpChange(s, me, -(tAtk - atk), 'battle damage'); if (!a.battleProtectOnce && data(s, a.uid).id !== 'lunalight-cat-dancer') destroyed.push(a.uid); }
        else { if (!consumeProtect(t)) destroyed.push(t.uid); if (data(s, a.uid).id !== 'lunalight-cat-dancer') destroyed.push(a.uid); }
      } else {
        if (atk > tDef) {
          if (!consumeProtect(t)) destroyed.push(t.uid);
          const piercing = faceUpMonsters(s, me).some((m) => m.cardId === 'lunalight-wolf') && data(s, a.uid).archetype === 'Lunalight';
          if (piercing) { damage = atk - tDef; lpChange(s, opp, -damage, 'piercing battle damage (Lunalight Wolf)'); }
        } else if (atk < tDef) { lpChange(s, me, -(tDef - atk), 'battle damage'); }
      }
      if (destroyed.includes(t.uid) && data(s, a.uid).id === 'lunalight-panther-dancer') a.atkMod += 200;
    }
  }
  for (const u of destroyed) destroy(s, u, 'battle');
  emit(s, { t: 'battleResult', attacker: a.uid, target: b.target, damage, destroyed });
  // Leo Dancer: once per turn, at the end of the Damage Step, if it attacked a monster, destroy all opponent's Special Summoned monsters (optional -> auto-offered via trigger)
}
function consumeProtect(t: { battleProtectOnce?: boolean }): boolean {
  if (t.battleProtectOnce) { t.battleProtectOnce = false; return true; }
  return false;
}

// ---------------- Phases ----------------
function nextPhase(s: GameState, me: PlayerId, stream: ChoiceStream) {
  requireOpen(s, me);
  const order: GameState['phase'][] = ['draw', 'standby', 'main1', 'battle', 'main2', 'end'];
  const i = order.indexOf(s.phase);
  if (s.phase === 'end') return endTurn(s, me, stream);
  let next = order[i + 1];
  if (next === 'battle' && s.turn === 1) { next = 'main2'; }
  setPhase(s, next);
  if (next === 'main1' || next === 'main2') {/* open */}
  afterAction(s);
}
function endTurn(s: GameState, me: PlayerId, _stream: ChoiceStream) {
  requireOpen(s, me);
  if (s.phase !== 'end') setPhase(s, 'end');
  // End Phase cleanup
  for (const p of [0, 1] as PlayerId[]) {
    for (const m of fieldMonsters(s, p)) {
      if (m.destroyAtEnd) destroy(s, m.uid, 'effect');
    }
  }
  for (const d of s.delayed) {
    const c = s.cards[d.uid];
    if (c && c.loc.zone === 'banished') {
      const owner = s.players[c.owner];
      owner.banished.splice(owner.banished.indexOf(d.uid), 1);
      const free = s.players[c.controller].mmz.indexOf(null);
      if (free >= 0) { placeMonster(s, d.uid, { zone: 'mmz', index: free }, d.position); log(s, `${getCard(c.cardId).name} returns to the field`); }
    }
  }
  s.delayed = [];
  for (const uid of Object.keys(s.cards)) {
    const c = s.cards[uid];
    if (c.negated === 'turn' && (c.negatedUntilTurn === undefined || c.negatedUntilTurn <= s.turn)) { c.negated = undefined; c.negatedUntilTurn = undefined; }
    c.protectedThisTurn = undefined; c.attackedTargets = undefined;
    c.atkMod = 0; c.attacks = 0; c.treatedAsName = undefined; c.attackAllTwice = undefined; c.battleProtectOnce = undefined;
  }
  for (const p of [0, 1] as PlayerId[]) {
    const ps = s.players[p];
    ps.normalSummonUsed = false; ps.pendulumSummonUsed = false; ps.summonsThisTurn = 0; ps.hopt = []; ps.activatedNames = [];
    ps.flags = { ...ps.flags, oppMonsterEffectThisTurn: false, oppMonsterEffectInMyMain: false, noAddFromDeck: false, masqueradeGYMaterial: false, damageHalved: false, noEffectDraw: false, onlyBeastWarriorLinkMaterial: false, cannotAttackDirectly: false, activatedCardOrEffectThisTurn: false, fuwalos: false, purulia: false, meowls: false, noBattlePhaseActivations: false, crossoutNames: [], perfumeDancerDebuff: false, calledByNames: ps.flags.calledByNames.filter((x) => x.untilTurn > s.turn) };
  }
  s.turn++;
  s.turnPlayer = other(me);
  setPhase(s, 'draw');
  const np = s.players[s.turnPlayer];
  if (np.flags.skipNextDraw) np.flags.skipNextDraw = false; else draw(s, s.turnPlayer, 1);
  setPhase(s, 'standby');
  setPhase(s, 'main1');
  s.eventCursor = s.events.length;
  afterAction(s);
}

// ---------------- Helpers used by effects ----------------
export function negateLink(s: GameState, linkId: number, by: string) {
  const l = s.chain.find((x) => x.id === linkId);
  if (l) { l.negated = true; l.negatedBy = by; emit(s, { t: 'negate', linkId, by }); }
}
export function lastOpponentLink(s: GameState, me: PlayerId): ChainLink | null {
  const l = s.chain[s.chain.length - 1];
  return l && l.controller !== me ? l : null;
}
export function tagsOf(link: ChainLink): EffectTag[] { return link.tags; }
export function hasTag(link: ChainLink, ...tags: EffectTag[]): boolean { return tags.some((t) => link.tags.includes(t)); }

export function specialSummon(ctx: Ctx, uid: string, opts: { position?: 'attack' | 'defense'; negate?: boolean; cannotAttack?: boolean; destroyAtEnd?: boolean; banishIfLeaves?: boolean; cannotActivate?: boolean; player?: PlayerId; zone?: Location; from?: 'hand' | 'deck' | 'gy' | 'extra' | 'banished' } = {}) {
  const { s } = ctx;
  const player = opts.player ?? ctx.player;
  const c = card(s, uid);
  const d = getCard(c.cardId);
  const from = c.loc.zone as 'hand' | 'deck' | 'gy' | 'extra' | 'banished';
  const fromExtra = from === 'extra';
  if (fromExtra && d.monsterKind !== 'fusion' && d.monsterKind !== 'xyz' && d.monsterKind !== 'link' && !d.isPendulum) throw new IllegalChoice('Cannot Special Summon that from the Extra Deck');
  if (fromExtra && d.cardType === 'monster' && d.monsterKind !== 'effect' && d.monsterKind !== 'normal' && !d.isPendulum && ['fusion', 'xyz', 'link'].includes(d.monsterKind ?? '') ) {
    if (extraDeckRestricted(s, player, c.cardId)) throw new IllegalChoice('Cannot Special Summon non-"Lunalight" monsters from the Extra Deck (Lunalight Silver Hound)');
  }
  const needsLink = fromExtra && (d.monsterKind === 'link' || !!d.isPendulum);
  const zone = opts.zone ?? ctx.chooseZone({ fromExtra, needsLink, player });
  c.controller = player;
  placeMonster(s, uid, zone, opts.position ?? 'attack', true);
  if (opts.negate) { c.negated = 'field'; emit(s, { t: 'negateCard', uid, by: data(s, ctx.card.uid).name }); }
  if (opts.cannotAttack) c.cannotAttack = true;
  if (opts.destroyAtEnd) c.destroyAtEnd = true;
  if (opts.banishIfLeaves) c.banishIfLeavesField = true;
  if (opts.cannotActivate) c.cannotActivate = true;
  markSummon(s, uid, 'special', player, from);
  log(s, `Special Summon ${d.name}`);
}
import { extraDeckRestricted } from './state';
export { controlsNoCards, allFieldCards, freeMainZones, banish, draw };

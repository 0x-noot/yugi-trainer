import { getCard, isExtraDeckCard } from '../cards';
import type { Command, GameState, PlayerId, ChainLink, TriggerRef, Location, EffectTag, SummonKind, ZoneKind, GameEvent } from './types';
import { NeedDecision, IllegalChoice, effectsOf, getEffect, zoneToFrom, type EffectDef, type ChoiceStream, type Ctx } from './effects/types';
import { makeCtx, zoneLabel, cardOption } from './ctx';
import {
  card, data, other, isOnField, inMonsterZone, toGY, placeMonster, placeSpellTrap, placeScale as placeScaleFn, markSummon, emit, log, EngineError,
  hoptKey, faceUpMonsters, fieldMonsters, currentAtk, currentDef, lpChange, setPhase, draw, freeMainZones, banish, controlsNoCards, allFieldCards,
  summonableZones, usableExtraZones, sameLoc, attributeOf, freeSpellTrapZones, destroy, currentName, controlsNamed, isMonsterNow, damageTaken,
} from './state';
import {
  performXyz, performLink, performPendulum, performSynchro, pendulumCandidates, validateLink, validateXyz, validateSynchro, linkZones,
  tributesNeeded, tributeCandidates, TRIBUTE_RULES, procedureById, procedurePhaseOk,
} from './summon';
import {
  activationForbidden, summonForbidden, setTurnPermission, notifyActivation, negatedAtResolution, applyStateEffects, effectsNegated, runStateHooks,
  cannotBeDestroyed, noBattleDestruction, activationProtectedBy, attackForbidden, type SourceInfo,
} from './continuous';
import { delayedActions, maintenanceRules } from './effects/registry';
import { cloneState } from './clone';

export { NeedDecision, IllegalChoice };

/** Pure state transition. Never mutates the input (the state is copied with `cloneState`: event objects are shared, never mutated). */
export function apply(state: GameState, cmd: Command): GameState {
  const s = cloneState(state);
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
      if (retry.pending) {
        // Count consecutive rejections of the same prompt, so a stateless answerer cannot loop forever (engine/ai.ts).
        const prev = state.pending;
        const again = !!prev && prev.prompt.key === retry.pending.prompt.key && prev.prompt.title === retry.pending.prompt.title;
        return { ...retry, pending: { ...retry.pending, error: e.message, rejected: (again ? prev!.rejected ?? 0 : 0) + 1 } };
      }
      return { ...state, lastError: e.message };
    }
    if (e instanceof EngineError) {
      return { ...state, pending: null, lastError: e.message, events: [...state.events, { t: 'illegal', text: e.message }] };
    }
    throw e;
  }
}

export function isOpen(s: GameState): boolean {
  return s.window === null && s.chain.length === 0 && s.pending === null && !s.result && !s.summoning && !s.summonQueue?.length;
}
/** The player who must act now (window holder, else the turn player). */
export function actingPlayer(s: GameState): PlayerId {
  if (s.pending) return s.pending.prompt.player;
  if (s.window) return s.window.player;
  return s.turnPlayer;
}

function requireOpen(s: GameState, player: PlayerId) {
  if (s.result) throw new EngineError('The Duel is over');
  if (s.window) throw new EngineError(s.window.kind === 'trigger' ? 'Resolve or decline the pending trigger effects first' : 'A Chain is being built — respond or pass');
  if (s.summoning) throw new EngineError('A Summon is in progress');
  if (s.chain.length) throw new EngineError('A Chain is resolving');
  if (s.turnPlayer !== player) throw new EngineError('It is not your turn');
}
function requireMain(s: GameState) {
  if (s.phase !== 'main1' && s.phase !== 'main2') throw new EngineError('Only during your Main Phase');
}

function run(s: GameState, cmd: Command, stream: ChoiceStream) {
  const me = s.window ? s.window.player : s.turnPlayer;
  if (isOpen(s)) s.openCursor = s.events.length;
  switch (cmd.type) {
    case 'normalSummon': return normalSummon(s, me, cmd.uid, cmd.zone, cmd.position ?? 'attack', cmd.tributes, stream);
    case 'setMonster': return setMonster(s, me, cmd.uid, cmd.zone, cmd.tributes, stream);
    case 'activate': return activate(s, me, cmd.uid, cmd.effectId, stream);
    case 'setSpellTrap': return setSpellTrap(s, me, cmd.uid);
    case 'placeScale': return placeScale(s, me, cmd.uid, stream);
    case 'pendulumSummon': return pendulumSummonCmd(s, me, cmd.uids, cmd.zones, stream);
    case 'xyzSummon': return extraSummonCmd(s, me, 'xyz', cmd.uid, cmd.materials, cmd.zone, stream, cmd.position);
    case 'linkSummon': return extraSummonCmd(s, me, 'link', cmd.uid, cmd.materials, cmd.zone, stream);
    case 'synchroSummon': return extraSummonCmd(s, me, 'synchro', cmd.uid, cmd.materials, cmd.zone, stream);
    case 'procedureSummon': return procedureSummonCmd(s, me, cmd.uid, cmd.procId, stream);
    case 'attack': return attack(s, me, cmd.uid, cmd.target);
    case 'changePosition': return changePosition(s, me, cmd.uid);
    case 'pass': return pass(s, me, stream);
    case 'declineTriggers': return pass(s, me, stream);
    case 'nextPhase': return nextPhase(s, me);
    case 'endTurn': return endTurn(s, me);
  }
}
function promptCtx(s: GameState, me: PlayerId, uid: string, stream: ChoiceStream): Ctx { return makeCtx(s, me, card(s, uid), stream); }

// =================================================================================================================
// Summons
// =================================================================================================================
const NOMI = /Cannot be Normal Summoned\/Set|Cannot be Normal Summoned or Set/;
function cannotNormalSummon(cardId: string): boolean {
  const d = getCard(cardId);
  return d.monsterKind === 'ritual' || isExtraDeckCard(d) || d.monsterKind === 'token' || NOMI.test(d.officialText);
}
function chooseTributes(s: GameState, me: PlayerId, uid: string, given: string[] | undefined, stream: ChoiceStream): string[] {
  const d = data(s, uid);
  const need = tributesNeeded(d);
  const cands = tributeCandidates(s, me, d.id);
  if (need === 0) { if (given && given.length) throw new EngineError('This monster does not need Tributes'); return []; }
  if (cands.length < need) throw new EngineError(`A Level ${d.level} monster needs ${need} Tribute${need > 1 ? 's' : ''}`);
  const picks = given ?? (cands.length === need ? cands : promptCtx(s, me, uid, stream).chooseMany<string>(`Tribute ${need} monster${need > 1 ? 's' : ''} for ${d.name}`, cands.map((u) => cardOption(s, u, { group: s.cards[u].controller === me ? 'your field' : "opponent's field" })), need, need));
  if (picks.length !== need) throw new EngineError(`A Level ${d.level} monster needs ${need} Tribute${need > 1 ? 's' : ''}`);
  for (const t of picks) if (!cands.includes(t)) throw new EngineError('Those monsters cannot be Tributed for this Summon');
  const rule = TRIBUTE_RULES[d.id];
  if (rule?.check && !rule.check(s, picks)) throw new EngineError('Those Tributes do not satisfy this monster\'s Summon condition');
  return picks;
}
function pickMainZone(s: GameState, player: PlayerId, wanted: number | undefined): Location {
  const free = freeMainZones(s, player);
  if (!free.length) throw new EngineError('No free Main Monster Zone');
  if (wanted !== undefined && free.some((z) => z.index === wanted)) return { zone: 'mmz', index: wanted };
  // No zone requested: the first free Main Monster Zone (UIs pass `zone` to choose).
  return free[0];
}

function normalSummon(s: GameState, me: PlayerId, uid: string, zone: number | undefined, position: 'attack' | 'defense', tributes: string[] | undefined, stream: ChoiceStream) {
  requireOpen(s, me); requireMain(s);
  const p = s.players[me];
  const c = card(s, uid);
  const d = getCard(c.cardId);
  if (!p.hand.includes(uid)) throw new EngineError('That card is not in your hand');
  if (d.cardType !== 'monster') throw new EngineError('Only monsters can be Normal Summoned');
  if (cannotNormalSummon(d.id)) throw new EngineError(`${d.name} cannot be Normal Summoned`);
  if (p.normalSummonUsed) throw new EngineError('You already used your Normal Summon this turn');
  const need = tributesNeeded(d);
  const why = summonForbidden(s, me, d.id, need ? 'tribute' : 'normal', false, 'hand');
  if (why) throw new EngineError(why);
  const picks = chooseTributes(s, me, uid, tributes, stream);
  const rule = TRIBUTE_RULES[d.id];
  const fieldOwner = rule?.fieldFor ? rule.fieldFor(s, me, picks) : rule?.toOpponent ? other(me) : me;
  if (!picks.length && freeMainZones(s, fieldOwner).length === 0) throw new EngineError('No free Main Monster Zone');
  for (const t of picks) toGY(s, t, { asMaterial: 'tribute', byPlayer: me });
  const z = pickMainZone(s, fieldOwner, zone);
  c.controller = fieldOwner;
  placeMonster(s, uid, z, position === 'defense' ? 'defense' : 'attack', true);
  c.summonMaterials = picks.map((u) => s.cards[u].cardId);
  p.normalSummonUsed = true;
  log(s, `${picks.length ? 'Tribute Summon' : 'Normal Summon'} ${d.name}`);
  beginSummon(s, me, [uid], picks.length ? 'tribute' : 'normal', ['hand']);
}
function setMonster(s: GameState, me: PlayerId, uid: string, zone: number | undefined, tributes: string[] | undefined, stream: ChoiceStream) {
  requireOpen(s, me); requireMain(s);
  const p = s.players[me];
  const c = card(s, uid);
  const d = getCard(c.cardId);
  if (!p.hand.includes(uid) || d.cardType !== 'monster') throw new EngineError('Choose a monster in your hand');
  if (cannotNormalSummon(d.id)) throw new EngineError(`${d.name} cannot be Set`);
  if (p.normalSummonUsed) throw new EngineError('You already used your Normal Summon/Set this turn');
  if (TRIBUTE_RULES[d.id]?.noSet) throw new EngineError(`${d.name} cannot be Normal Set`);
  const picks = chooseTributes(s, me, uid, tributes, stream);
  for (const t of picks) toGY(s, t, { asMaterial: 'tribute', byPlayer: me });
  const z = pickMainZone(s, me, zone);
  placeMonster(s, uid, z, 'defense', false);
  p.normalSummonUsed = true;
  emit(s, { t: 'set', uid, player: me, zone: 'mmz', byEffect: false });
  log(s, picks.length ? 'Tribute Set a monster' : 'Set a monster');
  finishOpen(s);
}
function setSpellTrap(s: GameState, me: PlayerId, uid: string) {
  requireOpen(s, me); requireMain(s);
  const p = s.players[me];
  const d = data(s, uid);
  if (!p.hand.includes(uid) || d.cardType === 'monster') throw new EngineError('Choose a Spell or Trap in your hand');
  if (!(d.cardType === 'spell' && d.spellKind === 'field') && freeSpellTrapZones(s, me) === 0) throw new EngineError('No free Spell & Trap Zone');
  const c = card(s, uid);
  placeSpellTrap(s, uid, false);
  c.setTurn = s.turn;
  emit(s, { t: 'set', uid, player: me, zone: c.loc.zone, byEffect: false });
  log(s, 'Set a card');
  finishOpen(s);
}
function placeScale(s: GameState, me: PlayerId, uid: string, stream: ChoiceStream) {
  requireOpen(s, me); requireMain(s);
  const p = s.players[me];
  const d = data(s, uid);
  if (!p.hand.includes(uid) || !d.isPendulum) throw new EngineError('Choose a Pendulum Monster in your hand');
  const free = [0, 1].filter((i) => p.pzone[i] === null && p.stz[i === 0 ? 0 : 4] === null) as (0 | 1)[];
  if (free.length === 0) throw new EngineError('Both Pendulum Zones are in use');
  const side = free.length === 1 ? free[0] : promptCtx(s, me, uid, stream).choose<0 | 1>('Which Pendulum Zone?', [{ label: 'Left Pendulum Zone', value: 0 }, { label: 'Right Pendulum Zone', value: 1 }]);
  placeScaleFn(s, uid, side);
  log(s, `Placed ${d.name} in the Pendulum Zone (Scale ${d.scale})`);
  finishOpen(s);
}
function changePosition(s: GameState, me: PlayerId, uid: string) {
  requireOpen(s, me); requireMain(s);
  const c = card(s, uid);
  if (!inMonsterZone(c) || c.controller !== me) throw new EngineError('Choose a monster you control');
  if (c.summonedTurn === s.turn) throw new EngineError('Cannot change the battle position of a monster the turn it was Summoned');
  if (c.attacks > 0) throw new EngineError('This monster already attacked');
  if (c.mem?.positionChangedTurn === s.turn) throw new EngineError('You already changed its battle position this turn');
  if (!c.faceUp) { c.faceUp = true; c.position = 'attack'; log(s, `Flip Summon ${data(s, uid).name}`); c.mem = { ...(c.mem ?? {}), positionChangedTurn: s.turn }; beginSummon(s, me, [uid], 'flip', ['mmz']); return; }
  if (data(s, uid).monsterKind === 'link') throw new EngineError('Link Monsters are always in Attack Position');
  c.position = c.position === 'attack' ? 'defense' : 'attack';
  c.mem = { ...(c.mem ?? {}), positionChangedTurn: s.turn };
  finishOpen(s);
}

function dedupeZones(zs: Location[]): Location[] { const out: Location[] = []; for (const z of zs) if (!out.some((o) => sameLoc(o, z))) out.push(z); return out; }
function pickZone(s: GameState, me: PlayerId, zones: Location[], uid: string, stream: ChoiceStream, title = 'Choose a zone'): Location {
  if (zones.length === 0) throw new EngineError('No available Monster Zone');
  if (zones.length === 1) return zones[0];
  return promptCtx(s, me, uid, stream).choose<Location>(title, zones.map((z) => ({ label: zoneLabel(z), value: z })));
}
function extraSummonCmd(s: GameState, me: PlayerId, kind: 'xyz' | 'link' | 'synchro', uid: string, materials: string[] | undefined, zone: Location | undefined, stream: ChoiceStream, position: 'attack' | 'defense' = 'attack') {
  requireOpen(s, me); requireMain(s);
  const d = data(s, uid);
  if (d.monsterKind !== kind) throw new EngineError(`${d.name} is not a${kind === 'xyz' ? 'n Xyz' : kind === 'link' ? ' Link' : ' Synchro'} Monster`);
  if (!materials) {
    const mons = faceUpMonsters(s, me).map((m) => m.uid);
    materials = promptCtx(s, me, uid, stream).chooseMany<string>(`Choose materials for ${d.name} (${d.materials ?? ''})`, mons.map((u) => cardOption(s, u)), 1, mons.length);
  }
  const err = kind === 'xyz' ? validateXyz(s, me, uid, materials) : kind === 'link' ? validateLink(s, me, uid, materials) : validateSynchro(s, me, uid, materials);
  if (err) throw new EngineError(err);
  if (!zone) {
    let cands: Location[];
    if (kind === 'link') cands = linkZones(s, me, materials);
    else cands = [...summonableZones(s, me, { fromExtra: true, needsLink: false }), ...materials.map((m) => s.cards[m].loc).filter((l) => (l.zone === 'mmz' || (l.zone === 'emz' && usableExtraZones(s, me).length === 0)))];
    zone = pickZone(s, me, dedupeZones(cands), uid, stream, `${kind === 'xyz' ? 'Xyz' : kind === 'link' ? 'Link' : 'Synchro'} Summon ${d.name}: choose a zone`);
  }
  if (kind === 'xyz') performXyz(s, me, uid, materials, zone, position);
  else if (kind === 'link') performLink(s, me, uid, materials, zone);
  else performSynchro(s, me, uid, materials, zone);
  log(s, `${kind === 'xyz' ? 'Xyz' : kind === 'link' ? 'Link' : 'Synchro'} Summon ${d.name}${kind === 'xyz' && position === 'defense' ? ' in Defense Position' : ''}`);
  beginSummon(s, me, [uid], kind, ['extra']);
}
function pendulumSummonCmd(s: GameState, me: PlayerId, uids: string[] | undefined, zones: Location[] | undefined, stream: ChoiceStream) {
  requireOpen(s, me); requireMain(s);
  if (!uids) {
    const cands = pendulumCandidates(s, me);
    if (!cands.length) throw new EngineError('No monster can be Pendulum Summoned');
    const maxN = Math.min(cands.length, freeMainZones(s, me).length + usableExtraZones(s, me).length);
    uids = cands.length === 1 ? cands : promptCtx(s, me, cands[0], stream).chooseMany<string>('Pendulum Summon which monsters?', cands.map((u) => cardOption(s, u, { group: s.cards[u].loc.zone === 'extra' ? 'Extra Deck' : 'Hand' })), 1, maxN);
  }
  if (!zones) {
    zones = [];
    for (const u of uids) {
      const fromExtra = s.cards[u].loc.zone === 'extra';
      const legal = summonableZones(s, me, { fromExtra, needsLink: fromExtra }).filter((z) => !zones!.some((x) => sameLoc(x, z)));
      zones.push(pickZone(s, me, legal, u, stream, `Zone for ${data(s, u).name}`));
    }
  }
  const from = performPendulum(s, me, uids, zones);
  log(s, `Pendulum Summon ${uids.map((u) => data(s, u).name).join(', ')}`);
  beginSummon(s, me, uids, 'pendulum', from);
}
function procedureSummonCmd(s: GameState, me: PlayerId, uid: string, procId: string, stream: ChoiceStream) {
  requireOpen(s, me);
  const proc = procedureById.get(procId);
  if (!proc) throw new EngineError('Unknown Summon procedure');
  const c = card(s, uid);
  if (c.cardId !== proc.cardId) throw new EngineError('That procedure belongs to another card');
  const zoneNow = c.loc.zone as 'hand' | 'extra' | 'gy' | 'banished' | 'deck';
  if (!proc.from.includes(zoneNow) || c.owner !== me) throw new EngineError('That card cannot be Summoned from there this way');
  if (!procedurePhaseOk(s, proc)) throw new EngineError(proc.phases ? `Only during your ${proc.phases.join('/')} phase` : 'Only during your Main Phase');
  const p = s.players[me];
  const key = hoptKey(data(s, uid).name, `proc:${proc.id}`);
  if (proc.oncePerTurn && p.hopt.includes(key)) throw new EngineError(`You can only Special Summon "${data(s, uid).name}" once per turn this way`);
  const why = summonForbidden(s, me, c.cardId, proc.kind, false, zoneNow);
  if (why) throw new EngineError(why);
  if (!proc.condition(s, me, uid)) throw new EngineError('The Summon condition is not met');
  const ctx = makeCtx(s, me, c, stream);
  const res = proc.perform(ctx) ?? {};
  const fromExtra = zoneNow === 'extra';
  const d = data(s, uid);
  // "to your opponent's field": the monster goes to a zone of the opponent (chosen by the Summoning player) under their control.
  const fieldOwner = proc.toOpponent ? other(me) : me;
  let zone = res.zone;
  if (!zone) {
    const zones = summonableZones(s, fieldOwner, { fromExtra, needsLink: fromExtra && d.monsterKind === 'link' });
    if (!zones.length) throw new EngineError('No available Monster Zone');
    zone = zones.length === 1 ? zones[0] : ctx.choose<Location>(proc.toOpponent ? `${d.name}: choose a zone on your opponent's field` : 'Choose a zone', zones.map((z) => ({ label: zoneLabel(z), value: z })));
  }
  if ((zone.zone === 'mmz' ? s.players[fieldOwner].mmz[zone.index!] : s.emz[zone.index!]) !== null) throw new EngineError('That zone is occupied');
  c.controller = fieldOwner;
  placeMonster(s, uid, zone, res.position ?? proc.position ?? 'attack', true);
  if (res.materials) c.summonMaterials = res.materials.map((m) => s.cards[m].cardId);
  if (proc.oncePerTurn) p.hopt.push(key);
  log(s, `${proc.label}: ${d.name}${proc.toOpponent ? " (to your opponent's field)" : ''}`);
  beginSummon(s, me, [uid], proc.kind, [zoneNow], proc.id);
}

/** An inherent Summon: the monster "would be Summoned"; the opponent may negate it (Solemn Warning) before it resolves. */
export function beginSummon(s: GameState, player: PlayerId, uids: string[], kind: SummonKind, from: ZoneKind[], procedure?: string): void {
  s.summoning = { uids, player, kind, from, procedure, negated: [] };
  const opp = other(player);
  s.window = { kind: 'summon', player: opp, passes: 0 };
  if (!anyActivation(s, opp)) { s.window = null; completeSummon(s); }
}
export function completeSummon(s: GameState): void {
  const sm = s.summoning;
  if (!sm) return;
  s.summoning = null;
  s.window = null;
  const ok: string[] = [];
  sm.uids.forEach((u, i) => {
    if (sm.negated.includes(u)) return;
    const c = s.cards[u];
    if (!c || !inMonsterZone(c)) return;
    markSummon(s, u, sm.kind, sm.player, sm.from[i] ?? sm.from[0], sm.procedure);
    ok.push(u);
  });
  // A negated Summon is not a Summon: "When a monster is Summoned" cards cannot be activated for it.
  s.summonMoment = ok.length ? { uids: ok, player: sm.player, kind: sm.kind, at: s.events.length } : null;
  if (s.summonQueue?.length) return startQueuedSummon(s);
  finishOpen(s, { offerQuick: true });
}

/**
 * "…then immediately after this effect resolves, (you can) Synchro / Link / Xyz / Tribute Summon …" (I:P Masquerena,
 * Elfnote Power Patron, Kewl Tune Clip / Synchro / Remix / B2B, Accel Synchro Stardust Dragon). Call it from `resolve`
 * after placing the monster (materials already used), instead of `markSummon`.
 *
 * Rule (RULES_SCOPE §4, Konami QA 16986 / rulebook "Summoning"): the Summon is not part of the effect — it is performed
 * right AFTER the effect resolves, the way an inherent Summon is. If that effect was Chain Link 1, the Chain is over when
 * the Summon happens: it is performed in an open game state and the opponent may negate it (Solemn Warning / Judgment /
 * Strike). If it was Chain Link 2 or higher, the Summon happens while the rest of the Chain is still resolving: no player
 * can respond, so it cannot be negated. Returns 'queued' (Chain Link 1: the Summon-negation window opens after the Chain)
 * or 'done' (the monster counts as Summoned now).
 */
export function summonAfterResolution(ctx: Ctx, uids: string[], kind: SummonKind, from: ZoneKind[], procedure?: string): 'queued' | 'done' {
  const s = ctx.s;
  if (!resolvingAsChainLink1(ctx)) {
    uids.forEach((u, i) => markSummon(s, u, kind, ctx.player, from[i] ?? from[0], procedure));
    return 'done';
  }
  s.summonQueue = [...(s.summonQueue ?? []), { uids: uids.slice(), player: ctx.player, kind, from: from.slice(), procedure }];
  log(s, `${uids.map((u) => currentName(s, u)).join(', ')} will be Summoned right after the Chain (your opponent may negate the Summon)`);
  return 'queued';
}
/** Is this effect resolving as Chain Link 1 (nothing left below it)? */
export function resolvingAsChainLink1(ctx: Ctx): boolean {
  const s = ctx.s;
  return !!ctx.link && s.resolvingLink === ctx.link.id && s.chain.length > 0 && s.chain[0].id === ctx.link.id;
}
/** Start the next Summon queued by `summonAfterResolution` (the Chain is over). */
function startQueuedSummon(s: GameState): void {
  const [next, ...rest] = s.summonQueue ?? [];
  s.summonQueue = rest.length ? rest : undefined;
  if (!next) return finishOpen(s, { offerQuick: true });
  const uids = next.uids.filter((u) => s.cards[u] && inMonsterZone(s.cards[u]));
  if (!uids.length) return s.summonQueue?.length ? startQueuedSummon(s) : finishOpen(s, { offerQuick: true });
  beginSummon(s, next.player, uids, next.kind, next.from, next.procedure);
}
/** Negate the Summon in progress ("negate the Summon, and if you do, destroy it"). Returns the monsters destroyed. */
export function negateSummon(s: GameState, by: string, destroyIt = true): string[] {
  const sm = s.summoning;
  if (!sm) return [];
  const out: string[] = [];
  for (const u of sm.uids) {
    if (sm.negated.includes(u)) continue;
    sm.negated.push(u);
    emit(s, { t: 'summonNegated', uid: u, player: sm.player, by });
    log(s, `The Summon of ${data(s, u).name} is negated by ${by}`);
    const c = s.cards[u];
    if (destroyIt && c && inMonsterZone(c)) { destroy(s, u, 'effect', { force: true }); out.push(u); }
  }
  return out;
}

// =================================================================================================================
// Activation
// =================================================================================================================
function inPrivateZone(z: ZoneKind): boolean { return z === 'hand' || z === 'gy' || z === 'banished' || z === 'extra' || z === 'deck'; }
/** Activation of a Spell/Trap CARD (from hand or Set) — as opposed to an effect of a card already face-up. */
export function isCardActivation(c: { loc: Location; faceUp: boolean }, eff: EffectDef): boolean {
  if (eff.kind !== 'spell' && eff.kind !== 'trap') return false;
  return c.loc.zone === 'hand' || ((c.loc.zone === 'stz' || c.loc.zone === 'field') && !c.faceUp);
}
/**
 * An effect of a monster card (in any location). Trap Monsters activate Trap effects. A card in a Pendulum Zone is a Spell
 * Card, so every effect activated there — `kind: 'pendulum'` or a Trigger/Quick Pendulum Effect registered with
 * `from: ['pzone']` (Junoldo) — is a Spell effect: pass the activation `zone` when it is known.
 */
export function isMonsterEffect(cardId: string, eff: EffectDef, zone?: ZoneKind): boolean {
  const d = getCard(cardId);
  if (d.cardType !== 'monster' || eff.kind === 'spell' || eff.kind === 'trap' || eff.kind === 'pendulum') return false;
  if (zone === 'pzone') return false;
  if (zone === undefined && eff.from.length > 0 && eff.from.every((f) => f === 'pzone')) return false;
  return true;
}
/** Damage Step rule (rulebook "Damage Step Rules"): what may be activated right now, or null when not in the Damage Step. */
function damageStepBlock(s: GameState, eff: EffectDef): string | null {
  if (eff.kind === 'trigger' || eff.speed >= 3) return null;
  if (s.battle?.stage === 'damage' && !eff.damageStep) return 'During the Damage Step only Counter Traps and cards that change ATK/DEF can be activated';
  if (s.damageStepAfterCalc) return 'After damage calculation only Counter Traps can be activated (Damage Step)';
  return null;
}

export function canActivate(s: GameState, uid: string, eff: EffectDef, player: PlayerId): string | null {
  const c = card(s, uid);
  const d = getCard(c.cardId);
  if (s.result) return 'The Duel is over';
  if (inPrivateZone(c.loc.zone) ? c.owner !== player : c.controller !== player) return 'Not your card';
  if ((c.loc.zone === 'mmz' || c.loc.zone === 'emz') && (c.loc.index ?? 0) < 0) return 'Xyz Material cannot activate effects';
  const from = zoneToFrom(c.loc.zone, c.faceUp);
  if (!eff.from.includes(from)) return 'Cannot activate from here';
  if (inMonsterZone(c) && !c.faceUp) return 'Face-down monsters cannot activate effects';
  const p = s.players[player];
  const name = d.name;
  if (eff.opt === 'hard' && p.hopt.includes(hoptKey(name, eff.optKey ?? eff.id))) return `You already used this effect of "${name}" this turn (hard once per turn)`;
  if (eff.opt === 'soft' && c.softOpt.includes(eff.optKey ?? eff.id)) return 'This card already used that effect this turn (once per turn)';
  if (eff.oncePerTurnCard && p.activatedNames.includes(name)) return `You can only activate 1 "${name}" per turn`;
  if (p.flags.bannedNamesThisTurn.includes(name)) return `Cards named "${name}" cannot be activated this turn`;
  if (c.cannotActivate && isOnField(c)) return 'This monster cannot activate its effects';
  const monsterEff = isMonsterEffect(c.cardId, eff, c.loc.zone);
  if (monsterEff) {
    const attr = attributeOf(s, uid);
    if (attr && p.flags.lockedAttributes.includes(attr)) return `You cannot activate the effects of ${attr} monsters for the rest of the Duel (Dominus drawback)`;
    if (p.flags.noSpecialSummonedFieldEffectsTurn === s.turn && inMonsterZone(c) && c.special) return 'You cannot activate the effects of Special Summoned monsters on the field this turn (Primite Lordly Lode)';
  }
  const forb = activationForbidden(s, player, c, eff);
  if (forb) return forb;
  if (from === 'set' && c.setTurn === s.turn) {
    if (d.cardType === 'trap' && c.canActivateSetTurn !== s.turn && !(eff.setTurnActivation && eff.setTurnActivation(s, c, player)) && !setTurnPermission(s, player, c)) return 'A Trap Card cannot be activated the turn it was Set';
    if (d.cardType === 'spell' && d.spellKind === 'quick-play') return 'A Quick-Play Spell cannot be activated the turn it was Set';
  }
  if (c.lockedTurn === s.turn && from === 'set') return 'That card cannot be activated this turn';
  if (eff.oppTurnOnly && s.turnPlayer === player) return "Only during your opponent's turn";
  if (eff.ownTurnOnly && s.turnPlayer !== player) return 'Only during your turn';
  if (eff.phases && !eff.phases.includes(s.phase)) return 'Wrong phase';
  const cardAct = isCardActivation(c, eff);
  if (cardAct && from === 'hand' && !(d.cardType === 'spell' && d.spellKind === 'field') && freeSpellTrapZones(s, player) === 0) return 'No free Spell & Trap Zone';
  if (cardAct && d.cardType === 'spell' && d.spellKind === 'quick-play' && from === 'hand' && s.turnPlayer !== player) return 'Quick-Play Spells can be activated from the hand only during your own turn';
  if (cardAct && d.cardType === 'trap' && from === 'hand' && !eff.from.includes('hand')) return 'Traps must be Set before they can be activated';
  const w = s.window;
  if (eff.kind === 'trigger') {
    const ref = s.triggers.find((t) => t.uid === uid && t.effectId === eff.id && t.player === player);
    if (!ref) return 'Trigger Effects are activated when they trigger';
    if (w && w.player !== player) return 'Not your priority';
    if (w && w.kind === 'summon') return 'Only effects that negate a Summon can be activated now';
    if (ref.armed) {
      const top = s.chain[s.chain.length - 1];
      if (top && top.speed === 3 && eff.speed < 3) return 'Only Spell Speed 3 can respond to a Counter Trap';
      if (top && top.noResponses) return `No card or effect can be activated in response to ${getCard(top.cardId).name}`;
    }
  } else {
    if (w) {
      if (w.player !== player) return 'Not your priority';
      if (w.kind === 'trigger') return 'Only Trigger Effects can be activated now';
      if (w.kind === 'summon' && !eff.negatesSummon) return 'Only effects that negate a Summon can be activated now';
      if (eff.speed < 2) return 'Spell Speed 1 effects cannot be activated in response';
      const top = s.chain[s.chain.length - 1];
      if (top && w.kind === 'response' && top.noResponses) return `No card or effect can be activated in response to ${getCard(top.cardId).name}`;
      if (top && top.speed === 3 && eff.speed < 3) return 'Only Spell Speed 3 (Counter Traps) can respond to a Counter Trap';
      if (top && top.data.forbidMonsterResponses && monsterEff) return 'Monster effects cannot be activated in response to this card';
      const ds = damageStepBlock(s, eff);
      if (ds) return ds;
    } else {
      if (s.chain.length) return 'A Chain is resolving';
      if (s.summoning) return 'A Summon is in progress';
      if (s.turnPlayer !== player) return 'Wait for priority: you can respond when your opponent acts';
      if (eff.speed === 1 && !eff.phases && s.phase !== 'main1' && s.phase !== 'main2') return 'Only during your Main Phase';
    }
    if (eff.speed === 1 && s.turnPlayer !== player) return 'Only during your own turn';
  }
  if (eff.condition && !eff.condition(s, c, player)) return 'Activation conditions are not met';
  return null;
}

/** Is there any effect `player` could activate right now if they held priority in the current window? */
export function anyActivation(s: GameState, player: PlayerId): boolean {
  const p = s.players[player];
  const uids = [...p.hand, ...fieldMonsters(s, player).map((m) => m.uid), ...p.stz.filter(Boolean) as string[], ...p.pzone.filter(Boolean) as string[], ...(p.field ? [p.field] : []), ...p.gy, ...p.banished, ...p.extra.filter((u) => s.cards[u].faceUp)];
  for (const uid of uids) for (const eff of effectsOf(s.cards[uid].cardId)) {
    if (eff.kind === 'ignition' || (eff.kind === 'spell' && eff.speed === 1)) continue;
    if (canActivate(s, uid, eff, player) === null) return true;
  }
  return false;
}

function activate(s: GameState, me: PlayerId, uid: string, effectId: string, stream: ChoiceStream) {
  if (s.result) throw new EngineError('The Duel is over');
  const eff = getEffect(effectId);
  const c = card(s, uid);
  const d = getCard(c.cardId);
  if (eff.cardId !== c.cardId) throw new EngineError('Effect does not belong to that card');
  const why = canActivate(s, uid, eff, me);
  if (why) throw new EngineError(why);
  const p = s.players[me];
  const fromZone = c.loc.zone;
  const cardAct = isCardActivation(c, eff);
  const trig = eff.kind === 'trigger' ? s.triggers.find((t) => t.uid === uid && t.effectId === effectId) : undefined;
  let setTurnSource: ReturnType<typeof setTurnPermission> = null;
  let setTurnSelf = false;
  if (cardAct && fromZone !== 'hand' && d.cardType === 'trap' && c.setTurn === s.turn && c.canActivateSetTurn !== s.turn) {
    if (eff.setTurnActivation && eff.setTurnActivation(s, c, me)) setTurnSelf = true;
    else setTurnSource = setTurnPermission(s, me, c);
  }
  const attribute = attributeOf(s, uid);
  const position = c.position;
  const monsterEff = isMonsterEffect(c.cardId, eff, fromZone);
  if (cardAct) {
    if (fromZone === 'hand') placeSpellTrap(s, uid, true); else c.faceUp = true;
    c.activatedTurn = s.turn;
    p.activatedNames.push(d.name);
  }
  if (setTurnSource) { setTurnSource.def.consumeSetTurnActivation?.(s, setTurnSource.source, me); log(s, `${currentName(s, setTurnSource.source.uid)} lets ${d.name} be activated the turn it was Set`); }
  // A card in a Pendulum Zone is a Spell Card: its effects are Spell effects.
  const cardType = fromZone === 'pzone' ? 'spell' : d.cardType;
  const link: ChainLink = {
    id: s.nextLinkId++, effectId, uid, cardId: c.cardId, controller: me, label: `${d.name}: ${eff.label}`, targets: [], data: {}, negated: false, tags: [],
    speed: eff.speed, fromZone, cardActivation: cardAct, cardType, monsterEffect: monsterEff, attribute, positionAtActivation: position, entryId: c.entryId,
  };
  if (eff.activationUnnegatable) link.activationUnnegatable = true;
  if (eff.noResponses) link.noResponses = true;
  if (setTurnSelf) link.data.setTurnSelf = true;
  const batch = trig ? s.events.slice(trig.eventIndex) : [];
  const ctx = makeCtx(s, me, c, stream, link, batch);
  if (eff.opt === 'hard') p.hopt.push(hoptKey(d.name, eff.optKey ?? eff.id));
  if (eff.opt === 'soft') c.softOpt.push(eff.optKey ?? eff.id);
  if (eff.activate) eff.activate(ctx);
  link.tags = typeof eff.tags === 'function' ? eff.tags(ctx) : eff.tags;
  if (s.cards[uid] && isOnField(s.cards[uid])) link.entryId = s.cards[uid].entryId;
  s.chain.push(link);
  // "the activated effects … of cards with the same original name are negated" (Called by the Grave, Crossout Designator)
  if (monsterEff && p.flags.calledByNames.some((x) => x.name === d.name && x.untilTurn >= s.turn)) negateLink(s, link.id, 'Called by the Grave', 'effect');
  if (p.flags.crossoutNames.includes(d.name)) negateLink(s, link.id, 'Crossout Designator', 'effect');
  p.flags.activatedCardOrEffectThisTurn = true;
  if (monsterEff) {
    p.flags.monsterEffectsActivated++;
    const op = s.players[other(me)].flags;
    op.oppMonsterEffectThisTurn = true;
    if (s.turnPlayer !== me && (s.phase === 'main1' || s.phase === 'main2')) op.oppMonsterEffectInMyMain = true;
    if (fromZone === 'hand' || fromZone === 'gy') op.oppHandOrGYMonsterEffectThisTurn = true;
  }
  notifyActivation(s, link);
  const ev: GameEvent = { t: 'activate', linkId: link.id, effectId, uid, player: me, label: link.label, cardActivation: cardAct, cardType, fromZone };
  emit(s, ev);
  const wasTriggerWindow = s.window?.kind === 'trigger';
  s.triggers = s.triggers.filter((t) => !(t.uid === uid && t.effectId === effectId));
  collectArmed(s, ev);
  if (wasTriggerWindow) {
    if (pendingSegoc(s, me).length) { s.window = { kind: 'trigger', player: me, passes: 0 }; return; }
    if (me === s.turnPlayer && pendingSegoc(s, other(me)).length) { s.window = { kind: 'trigger', player: other(me), passes: 0 }; return; }
    s.triggers = s.triggers.filter((t) => t.armed);
  }
  s.window = { kind: 'response', player: armedFor(s, me).length ? me : other(me), passes: 0 };
}

function pendingSegoc(s: GameState, p: PlayerId): TriggerRef[] { return s.triggers.filter((t) => t.player === p && !t.armed); }
function armedFor(s: GameState, p: PlayerId): TriggerRef[] {
  return s.triggers.filter((t) => t.player === p && t.armed && canActivate(s, t.uid, getEffect(t.effectId), p) === null);
}

function pass(s: GameState, me: PlayerId, stream: ChoiceStream) {
  if (s.result) throw new EngineError('The Duel is over');
  if (!s.window) throw new EngineError('Nothing to pass on');
  if (s.window.player !== me) throw new EngineError('Not your priority');
  const w = s.window;
  if (w.kind === 'trigger') {
    const mine = pendingSegoc(s, me).filter((t) => t.mandatory && canActivate(s, t.uid, getEffect(t.effectId), me) === null);
    if (mine.length) throw new EngineError(`Mandatory Trigger Effect: ${mine[0].label} must be activated`);
    s.triggers = s.triggers.filter((t) => t.player !== me || t.armed);
    if (me === s.turnPlayer && pendingSegoc(s, other(me)).length) { s.window = { kind: 'trigger', player: other(me), passes: 0 }; return; }
    s.triggers = s.triggers.filter((t) => t.armed);
    if (s.chain.length === 0) { s.window = null; s.triggers = []; return finishOpen(s, { offerQuick: true }); }
    s.window = { kind: 'response', player: other(me), passes: 0 };
    return;
  }
  if (w.kind === 'summon') { s.window = null; return completeSummon(s); }
  if (w.kind === 'quick') { s.window = null; s.quickOfferedAt = s.events.length; return; }
  w.passes++;
  if (w.passes >= 2) {
    s.triggers = [];
    s.window = null;
    if (s.chain.length) resolveChain(s, stream);
    return afterChain(s);
  }
  w.player = other(me);
}
/** Both players passed (the Chain, if any, resolved): finish a Summon in progress, start a queued Summon, continue the battle, or return to the open state. */
function afterChain(s: GameState): void {
  if (s.result) return;
  if (s.summoning) return completeSummon(s);
  if (s.summonQueue?.length) return startQueuedSummon(s);
  if (s.battle) return battleProceed(s);
  return finishOpen(s, { offerQuick: true });
}

/** After an open action or a Chain resolution: detect triggers, open trigger / attack / quick windows. */
export function finishOpen(s: GameState, opts: { offerQuick?: boolean } = {}): void {
  if (s.result) return;
  if (s.chain.length || s.summoning || s.window) return;
  applyStateEffects(s);
  collectTriggers(s);
  const tp = s.turnPlayer;
  if (pendingSegoc(s, tp).length) { s.window = { kind: 'trigger', player: tp, passes: 0 }; return; }
  if (pendingSegoc(s, other(tp)).length) { s.window = { kind: 'trigger', player: other(tp), passes: 0 }; return; }
  s.triggers = [];
  s.damageStepAfterCalc = false;
  if (s.battle) {
    if (s.battle.stage === 'damage') return battleProceed(s);
    s.window = { kind: 'attack', player: other(tp), passes: 0 };
    return;
  }
  if (opts.offerQuick) offerQuick(s);
}
/** Hand priority to the non-turn player in an open game state, if they have something they could activate. */
function offerQuick(s: GameState) {
  if (!isOpen(s)) return;
  if (s.phase === 'draw' || s.phase === 'standby') return;
  if (s.quickOfferedAt === s.events.length) return;
  s.quickOfferedAt = s.events.length;
  const nt = other(s.turnPlayer);
  s.window = { kind: 'quick', player: nt, passes: 0 };
  if (!anyActivation(s, nt)) s.window = null;
}

/** Scan events since the cursor for Trigger Effects of both players (SEGOC: turn player's first). */
export function collectTriggers(s: GameState) {
  const start = s.eventCursor;
  const evs = s.events.slice(start);
  s.eventCursor = s.events.length;
  if (evs.length === 0) return;
  for (const uid of Object.keys(s.cards)) {
    const c = s.cards[uid];
    const effs = effectsOf(c.cardId).filter((e) => e.kind === 'trigger' && e.trigger && !e.armed);
    if (!effs.length) continue;
    if ((c.loc.index ?? 0) < 0) continue;
    const p = inPrivateZone(c.loc.zone) ? c.owner : c.controller;
    const from = zoneToFrom(c.loc.zone, c.faceUp);
    for (const eff of effs) {
      if (!eff.from.includes(from)) continue;
      if (s.triggers.some((t) => t.uid === uid && t.effectId === eff.id)) continue;
      for (let i = 0; i < evs.length; i++) {
        if (!eff.trigger!(evs[i], c, s)) continue;
        const ref: TriggerRef = { uid, effectId: eff.id, label: `${getCard(c.cardId).name}: ${eff.label}`, player: p, eventIndex: start, mandatory: eff.mandatory };
        s.triggers.push(ref);
        const w = s.window; s.window = null;
        const ok = canActivate(s, uid, eff, p) === null;
        s.window = w;
        if (!ok) s.triggers.pop();
        break;
      }
    }
  }
}
/** Triggers that fire on an activation (e.g. "if a Trap Card is activated") are chained right away and stay usable for this Chain. */
function collectArmed(s: GameState, ev: GameEvent) {
  const idx = s.events.length - 1;
  for (const uid of Object.keys(s.cards)) {
    const c = s.cards[uid];
    for (const eff of effectsOf(c.cardId)) {
      if (eff.kind !== 'trigger' || !eff.armed || !eff.trigger) continue;
      if ((c.loc.index ?? 0) < 0) continue;
      if (!eff.from.includes(zoneToFrom(c.loc.zone, c.faceUp))) continue;
      if (s.triggers.some((t) => t.uid === uid && t.effectId === eff.id)) continue;
      if (!eff.trigger(ev, c, s)) continue;
      const p = inPrivateZone(c.loc.zone) ? c.owner : c.controller;
      s.triggers.push({ uid, effectId: eff.id, label: `${getCard(c.cardId).name}: ${eff.label}`, player: p, eventIndex: idx, armed: true });
    }
  }
}

// =================================================================================================================
// Chain resolution
// =================================================================================================================
export function resolveChain(s: GameState, stream: ChoiceStream) {
  let lastStart = s.events.length;
  let lastEnd = s.events.length;
  while (s.chain.length) {
    lastStart = s.events.length;
    const link = s.chain[s.chain.length - 1];
    const eff = getEffect(link.effectId);
    const c = s.cards[link.uid];
    let negated = link.negated;
    let why = link.negatedBy;
    const stillThere = c && isOnField(c) && c.entryId === link.entryId && link.fromZone !== 'hand' && link.fromZone !== 'gy' && link.fromZone !== 'banished';
    if (!negated && stillThere && eff.negatableOnField !== false && effectsNegated(s, c)) { negated = true; why = 'its effects are negated'; }
    if (!negated) { const by = negatedAtResolution(s, link); if (by) { negated = true; why = by; } }
    // Negated only now, by a continuous effect (Bagooska's Defense lock) or because the card's effects are negated:
    // emit the same `negate` event as an explicit negation, flagged `atResolution`, so reviews/coach/checks can see it.
    if (negated && !link.negated) emit(s, { t: 'negate', linkId: link.id, by: why ?? 'its effects are negated', kind: 'effect', atResolution: true });
    s.resolvingLink = link.id;
    if (!negated) {
      const ctx = makeCtx(s, link.controller, c, stream, link);
      eff.resolve(ctx);
    } else {
      log(s, `${link.label} — negated${why ? ` (${why})` : ''}, nothing happens`);
    }
    emit(s, { t: 'resolve', linkId: link.id, effectId: link.effectId, uid: link.uid, negated });
    s.chain.pop();
    runStateHooks(s);
    if (c && link.cardActivation && (c.loc.zone === 'stz' || c.loc.zone === 'field') && c.entryId === link.entryId) {
      const d = getCard(c.cardId);
      const oneShot = (d.cardType === 'spell' && (d.spellKind === 'normal' || d.spellKind === 'quick-play' || d.spellKind === 'ritual')) || (d.cardType === 'trap' && (d.trapKind === 'normal' || d.trapKind === 'counter'));
      const remains = !link.negated && link.data.remainOnField === true; // "After this card's activation, it remains on the field" (Swords of Revealing Light)
      if ((oneShot && !remains) || link.negatedKind === 'activation') toGY(s, c.uid);
    }
    lastEnd = s.events.length;
    if (s.result) break;
  }
  s.resolvingLink = null;
  // "When a monster is Summoned" (Torrential Tribute, Bottomless Trap Hole) after a Chain: only Summons performed by the
  // Chain Link that resolved last count (anything that resolved after a Summon makes it miss — judge call, RULES_SCOPE §4).
  const summoned: { uid: string; player: PlayerId; kind: SummonKind }[] = [];
  for (let i = lastStart; i < lastEnd; i++) {
    const e = s.events[i];
    if (e.t === 'summon' && s.cards[e.uid] && inMonsterZone(s.cards[e.uid])) summoned.push({ uid: e.uid, player: e.player, kind: e.kind });
  }
  if (summoned.length) s.summonMoment = { uids: summoned.map((x) => x.uid), player: summoned[0].player, kind: summoned[0].kind, at: s.events.length };
}

/** Events that do not move the game on (the activation of a Chain built right after a Summon / an attack, and its costs). */
const RESPONSE_EVENTS = new Set<GameEvent['t']>(['log', 'activate', 'negate', 'reveal', 'lp', 'toGY', 'banished', 'detach', 'toHand', 'toExtra']);
/**
 * "When a monster(s) is Summoned" (Torrential Tribute, Bottomless Trap Hole, Ring-style Traps): the monsters of the last
 * successful Summon, if the game is still at that moment — in the open game state right after it, or while building the
 * Chain that starts there (its Summon triggers, then your Trap). Null once anything else happened (a Chain resolved, a new
 * Summon, a phase change, an attack) and after a negated Summon. Only monsters still face-up on the field are returned.
 */
export function summonResponse(s: GameState): { uids: string[]; player: PlayerId; kind: SummonKind } | null {
  const m = s.summonMoment;
  if (!m || s.summoning) return null;
  for (let i = m.at; i < s.events.length; i++) if (!RESPONSE_EVENTS.has(s.events[i].t)) return null;
  if (s.chain.length && s.events.slice(m.at).filter((e) => e.t === 'activate').length !== s.chain.length) return null;
  const uids = m.uids.filter((u) => { const c = s.cards[u]; return !!c && inMonsterZone(c); });
  return uids.length ? { uids, player: m.player, kind: m.kind } : null;
}
/**
 * "When an opponent's monster declares an attack" (Storming Mirror Force, Magic Cylinder): the attacking monster while the
 * game is still at the attack declaration (the Battle Step window, including the Chain built there), else null.
 */
export function attackDeclaration(s: GameState): { attacker: string; target: string | null } | null {
  const b = s.battle;
  if (!b || b.stage !== 'declare') return null;
  for (let i = s.events.length - 1; i >= 0; i--) {
    const e = s.events[i];
    if (e.t === 'attack') return e.attacker === b.attacker ? { attacker: b.attacker, target: b.target } : null;
    if (e.t === 'resolve' || e.t === 'phase') return null;
  }
  return null;
}

// =================================================================================================================
// Battle
// =================================================================================================================
export function maxAttacks(s: GameState, uid: string): number {
  const c = card(s, uid);
  return 1 + (Number(c.mem?.extraAttacks ?? 0));
}
function attack(s: GameState, me: PlayerId, uid: string, target: string | null) {
  requireOpen(s, me);
  if (s.phase !== 'battle') throw new EngineError('Attacks are declared during the Battle Phase');
  if (s.turn === 1) throw new EngineError('The player who goes first cannot conduct a Battle Phase on turn 1');
  const c = card(s, uid);
  if (!inMonsterZone(c) || c.controller !== me || !c.faceUp || c.position !== 'attack') throw new EngineError('Choose a face-up Attack Position monster you control');
  if (c.cannotAttack) throw new EngineError('This monster cannot attack');
  const replay = isReplayAttacker(s, c);
  if (!replay && c.attacks >= maxAttacks(s, uid)) throw new EngineError('This monster has no attacks left this turn');
  const oppMonsters = fieldMonsters(s, other(me));
  if (target === null) {
    if (oppMonsters.length > 0) throw new EngineError('You cannot attack directly while your opponent controls a monster');
    if (s.players[me].flags.cannotAttackDirectly) throw new EngineError('Your monsters cannot attack directly this turn');
  } else if (!oppMonsters.some((m) => m.uid === target)) throw new EngineError('Target must be a monster your opponent controls');
  const forbidden = attackForbidden(s, c, target === null ? null : card(s, target));
  if (forbidden) throw new EngineError(forbidden);
  // A replayed attack is the same attack (it does not use another attack); declaring any attack ends the replay offer.
  if (!replay) c.attacks++;
  s.battleReplay = null;
  s.battle = { attacker: uid, target, stage: 'declare', oppCount: oppMonsters.length };
  emit(s, { t: 'attack', attacker: uid, target });
  log(s, `${currentName(s, uid)} attacks ${target ? currentName(s, target) : 'directly'}${replay ? ' (replay)' : ''}`);
  finishOpen(s);
}
/** The monster whose attack was replayed and that can declare it again (new target, same target, or directly). */
export function isReplayAttacker(s: GameState, c: { uid: string; entryId: number }): boolean {
  return !!s.battleReplay && s.battleReplay.uid === c.uid && s.battleReplay.entryId === c.entryId;
}
/**
 * Replay (rulebook "Replay Rules during the Battle Step"): the attack target left the field, or the number of monsters the
 * defender controls changed (a monster was Summoned — e.g. Paleozoic Olenoides out of the GY against a direct attack — or left)
 * before the Damage Step.
 */
function replayNeeded(s: GameState, b: NonNullable<GameState['battle']>): boolean {
  const a = s.cards[b.attacker];
  const defender = other(a.controller);
  if (b.target !== null) {
    const t = s.cards[b.target];
    if (!t || !inMonsterZone(t) || t.controller !== defender) return true;
  }
  return b.oppCount !== undefined && fieldMonsters(s, defender).length !== b.oppCount;
}
/** Is there something `p` could activate in a window of this kind right now? */
function canActIn(s: GameState, p: PlayerId, kind: 'attack' | 'response'): boolean {
  const w = s.window;
  s.window = { kind, player: p, passes: 0 };
  const ok = anyActivation(s, p);
  s.window = w;
  return ok;
}
/**
 * Damage Step, before damage calculation: the turn player, then the non-turn player, may activate Counter Traps and cards
 * that change ATK/DEF (`EffectDef.damageStep`). Opened only if one of them has such an activation.
 */
function openDamageStepWindow(s: GameState): boolean {
  const tp = s.turnPlayer;
  if (canActIn(s, tp, 'attack')) { s.window = { kind: 'attack', player: tp, passes: 0 }; return true; }
  if (canActIn(s, other(tp), 'attack')) { s.window = { kind: 'attack', player: other(tp), passes: 1 }; return true; }
  return false;
}
/**
 * The battle moves on (both players passed, a Chain resolved, or the Triggers were handled).
 * Battle Step: Trigger Effects first; then a replay if the defender's monsters changed; otherwise enter the Damage Step
 * (flip a face-down target, start-of-Damage-Step triggers), offer the Damage Step window, then calculate damage.
 */
function battleProceed(s: GameState): void {
  const b = s.battle!;
  const tp = s.turnPlayer;
  if (b.stage !== 'damage') {
    applyStateEffects(s);
    collectTriggers(s);
    if (pendingSegoc(s, tp).length) { s.window = { kind: 'trigger', player: tp, passes: 0 }; return; }
    if (pendingSegoc(s, other(tp)).length) { s.window = { kind: 'trigger', player: other(tp), passes: 0 }; return; }
    s.triggers = [];
    const a = s.cards[b.attacker];
    if (!a || !inMonsterZone(a) || !a.faceUp || a.controller !== tp) { log(s, 'The attacker left the field; the attack is cancelled'); s.battle = null; return finishOpen(s, { offerQuick: true }); }
    if (replayNeeded(s, b)) {
      s.battle = null;
      s.battleReplay = { uid: a.uid, entryId: a.entryId };
      log(s, `Replay: the monsters your opponent controls changed during the Battle Step. ${currentName(s, a.uid)} can attack again (a new target, or directly), or you can choose not to attack with it`);
      return finishOpen(s, { offerQuick: true });
    }
    b.stage = 'damage';
    if (b.target && s.cards[b.target] && inMonsterZone(s.cards[b.target]) && !s.cards[b.target].faceUp) { s.cards[b.target].faceUp = true; log(s, `${currentName(s, b.target)} is flipped face-up`); }
    emit(s, { t: 'damageStep', attacker: b.attacker, target: b.target });
    collectTriggers(s);
    if (pendingSegoc(s, tp).length) { s.window = { kind: 'trigger', player: tp, passes: 0 }; return; }
    if (pendingSegoc(s, other(tp)).length) { s.window = { kind: 'trigger', player: other(tp), passes: 0 }; return; }
    s.triggers = [];
  }
  if (!b.dsOffered) {
    b.dsOffered = true;
    if (openDamageStepWindow(s)) return;
  }
  resolveBattle(s);
  s.damageStepAfterCalc = true;
  finishOpen(s, { offerQuick: true });
}
function resolveBattle(s: GameState) {
  const b = s.battle!;
  s.battle = null;
  const a = s.cards[b.attacker];
  if (!a || !inMonsterZone(a) || !a.faceUp) { log(s, 'The attacker left the field; the attack is cancelled'); return; }
  const me = a.controller;
  const opp = other(me);
  const atk = currentAtk(s, a.uid);
  const destroyed: string[] = [];
  let damage = 0;
  const hurt = (p: PlayerId, n: number, why: string) => { const x = damageTaken(s, p, n); if (x > 0) lpChange(s, p, -x, why); return x; };
  if (b.target === null) {
    damage = hurt(opp, atk, `direct attack by ${currentName(s, a.uid)}`);
  } else {
    const t = s.cards[b.target];
    // Left the field during the Damage Step (e.g. banished at the start of the Damage Step): no damage calculation, no replay.
    if (!t || !inMonsterZone(t) || t.controller !== opp) { log(s, 'The attack target left the field during the Damage Step: no damage calculation'); return; }
    if (!t.faceUp) t.faceUp = true;
    const noDestroy = noBattleDestruction(s, a, t);
    const canDie = (x: typeof a) => !noDestroy && !cannotBeDestroyed(s, x, 'battle') && !consumeProtect(x);
    const tAtk = currentAtk(s, t.uid), tDef = currentDef(s, t.uid);
    if (t.position === 'attack') {
      if (atk > tAtk) { damage = hurt(opp, atk - tAtk, 'battle damage'); if (canDie(t)) destroyed.push(t.uid); }
      else if (atk < tAtk) { hurt(me, tAtk - atk, 'battle damage'); if (canDie(a)) destroyed.push(a.uid); }
      else if (atk > 0) { if (canDie(t)) destroyed.push(t.uid); if (canDie(a)) destroyed.push(a.uid); }
    } else {
      if (atk > tDef) { if (canDie(t)) destroyed.push(t.uid); if (a.mem?.piercing) damage = hurt(opp, atk - tDef, 'piercing battle damage'); }
      else if (atk < tDef) hurt(me, tDef - atk, 'battle damage');
    }
  }
  for (const u of destroyed) destroy(s, u, 'battle', { force: true });
  emit(s, { t: 'battleResult', attacker: a.uid, target: b.target, damage, destroyed });
}
function consumeProtect(t: { battleProtectOnce?: boolean }): boolean {
  if (t.battleProtectOnce) { t.battleProtectOnce = false; return true; }
  return false;
}

// =================================================================================================================
// Phases
// =================================================================================================================
function nextPhase(s: GameState, me: PlayerId) {
  requireOpen(s, me);
  const order: GameState['phase'][] = ['draw', 'standby', 'main1', 'battle', 'main2', 'end'];
  if (s.phase === 'end') return endTurn(s, me);
  let next = order[order.indexOf(s.phase) + 1];
  if (next === 'battle' && s.turn === 1) next = 'main2';
  setPhase(s, next);
  if (next === 'end') return enterEndPhase(s);
  finishOpen(s, { offerQuick: next === 'battle' || next === 'main2' });
}
function enterEndPhase(s: GameState) {
  for (const p of [0, 1] as PlayerId[]) for (const m of fieldMonsters(s, p)) if (m.destroyAtEnd) destroy(s, m.uid, 'effect', { force: true });
  const keep: GameState['delayed'] = [];
  for (const d of s.delayed) {
    if (d.kind === 'returnBanished') {
      const c = s.cards[d.uid];
      if (c && c.loc.zone === 'banished') {
        const owner = s.players[c.owner];
        const free = owner.mmz.indexOf(null);
        if (free >= 0) { c.controller = c.owner; placeMonster(s, d.uid, { zone: 'mmz', index: free }, d.position ?? 'attack'); log(s, `${getCard(c.cardId).name} returns to the field`); }
      }
    } else if (d.kind === 'endPhase') {
      if (d.turn !== undefined && d.turn !== s.turn) { keep.push(d); continue; }
      const fn = delayedActions.get(d.action ?? '');
      if (fn) fn(s, d);
    }
  }
  s.delayed = keep;
  finishOpen(s, { offerQuick: true });
}
function endTurn(s: GameState, me: PlayerId) {
  requireOpen(s, me);
  if (s.phase !== 'end') {
    setPhase(s, 'end');
    enterEndPhase(s);
    if (!isOpen(s)) { s.endTurnRequested = true; return; }
  }
  s.endTurnRequested = false;
  passTurn(s);
}
/** Standby Phase maintenance conditions of the turn player's face-up monsters (effects/registry registerMaintenance). */
function applyMaintenance(s: GameState) {
  for (const m of fieldMonsters(s, s.turnPlayer)) {
    const fn = maintenanceRules.get(m.cardId);
    if (fn && m.faceUp && isOnField(s.cards[m.uid])) fn(s, m.uid);
  }
}
function passTurn(s: GameState) {
  for (const uid of Object.keys(s.cards)) {
    const c = s.cards[uid];
    if (c.negated === 'turn' && (c.negatedUntilTurn === undefined || c.negatedUntilTurn <= s.turn)) { c.negated = undefined; c.negatedUntilTurn = undefined; }
    c.protectedThisTurn = undefined; c.attackedTargets = undefined; c.counters = undefined;
    c.atkMod = 0; c.defMod = undefined; c.attacks = 0; c.battleProtectOnce = undefined;
    if (c.mem) { delete c.mem.extraAttacks; }
  }
  for (const p of [0, 1] as PlayerId[]) {
    const ps = s.players[p];
    ps.normalSummonUsed = false; ps.pendulumSummonUsed = false; ps.summonsThisTurn = 0; ps.hopt = []; ps.activatedNames = [];
    const f = ps.flags;
    ps.flags = {
      ...f, noAddFromDeck: false, damageHalved: false, noEffectDraw: false, cannotAttackDirectly: false, activatedCardOrEffectThisTurn: false,
      fuwalos: false, purulia: false, meowls: false, crossoutNames: [], oppMonsterEffectThisTurn: false, oppMonsterEffectInMyMain: false,
      oppHandOrGYMonsterEffectThisTurn: false, monsterEffectsActivated: 0, bannedNamesThisTurn: [], turnMem: {},
      calledByNames: f.calledByNames.filter((x) => x.untilTurn > s.turn),
      ...(f.restrictions ? { restrictions: f.restrictions.filter((r) => r.untilTurn > s.turn) } : {}),
      damageShieldTurn: undefined,
    };
  }
  s.columnNegations = s.columnNegations.filter((n) => n.turn > s.turn);
  s.triggers = [];
  s.turn++;
  s.turnPlayer = other(s.turnPlayer);
  setPhase(s, 'draw');
  const np = s.players[s.turnPlayer];
  if (np.flags.skipNextDraw) np.flags.skipNextDraw = false; else draw(s, s.turnPlayer, 1, false);
  if (s.result) return;
  setPhase(s, 'standby');
  applyMaintenance(s);
  if (s.result) return;
  finishOpen(s);
  if (!isOpen(s)) return;
  setPhase(s, 'main1');
  finishOpen(s);
}

// =================================================================================================================
// Helpers used by effects
// =================================================================================================================
/**
 * Negate a Chain Link. kind 'activation' also sends a Continuous/Field card whose activation was negated to the GY.
 * Returns true if it was negated ("negate …, and if you do …" riders must check it). Negating the ACTIVATION fails when the
 * link is protected ("the activation … cannot be negated": `ChainLink.activationUnnegatable`, or a continuous
 * `protectActivation` such as Magical Meltdown); negating the EFFECT still works (Konami QA 23472). An activation whose effect
 * is already negated (Called by the Grave) can still have its activation negated.
 */
export function negateLink(s: GameState, linkId: number, by: string, kind: 'activation' | 'effect' = 'effect'): boolean {
  const l = s.chain.find((x) => x.id === linkId);
  if (!l) return false;
  if (kind === 'activation') {
    if (l.negated && l.negatedKind === 'activation') return false;
    const protectedBy = l.activationUnnegatable ? 'it cannot be negated' : activationProtectedBy(s, l);
    if (protectedBy) { log(s, `${by} cannot negate the activation of ${l.label.split(':')[0]} (${l.activationUnnegatable ? protectedBy : `protected by ${protectedBy}`})`); return false; }
  } else if (l.negated) return false;
  l.negated = true; l.negatedBy = by; l.negatedKind = kind;
  emit(s, { t: 'negate', linkId, by, kind });
  return true;
}
export function lastOpponentLink(s: GameState, me: PlayerId): ChainLink | null {
  const l = s.chain[s.chain.length - 1];
  return l && l.controller !== me ? l : null;
}
export function tagsOf(link: ChainLink): EffectTag[] { return link.tags; }
export function hasTag(link: ChainLink, ...tags: EffectTag[]): boolean { return tags.some((t) => link.tags.includes(t)); }
/** The Chain Link this effect responds to (the one directly below it). */
export function linkBelow(ctx: Ctx): ChainLink | undefined {
  const s = ctx.s;
  if (!ctx.link) return s.chain[s.chain.length - 1];
  const i = s.chain.findIndex((l) => l.id === ctx.link!.id);
  return i > 0 ? s.chain[i - 1] : undefined;
}
export function sourceOf(ctx: Ctx, targets = false): SourceInfo {
  return { player: ctx.player, uid: ctx.card.uid, cardId: ctx.card.cardId, activated: true, targets, cardType: getCard(ctx.card.cardId).cardType, monsterEffect: ctx.link?.monsterEffect, link: ctx.link };
}

export interface SpecialSummonOpts {
  position?: 'attack' | 'defense';
  /** Ask the controller for the battle position (face-up Attack or Defense). */
  choosePosition?: boolean;
  faceDown?: boolean;
  negate?: boolean;
  cannotAttack?: boolean;
  destroyAtEnd?: boolean;
  banishIfLeaves?: boolean;
  cannotActivate?: boolean;
  player?: PlayerId;
  zone?: Location;
  kind?: SummonKind;
  procedure?: string;
  /** ignore "Cannot be Special Summoned" style conditions (only for effects that say so) */
  ignoreConditions?: boolean;
}
/** Special Summon by a card effect (during resolution: no Summon-negation window). Returns false if it could not be Summoned. */
export function specialSummon(ctx: Ctx, uid: string, opts: SpecialSummonOpts = {}): boolean {
  const { s } = ctx;
  const player = opts.player ?? ctx.player;
  const c = card(s, uid);
  const d = getCard(c.cardId);
  const from = c.loc.zone;
  const kind = opts.kind ?? 'special';
  if (d.cardType !== 'monster') throw new IllegalChoice('Only monsters can be Special Summoned');
  if (!opts.ignoreConditions) { const why = summonForbidden(s, player, d.id, kind, true, from); if (why) { log(s, `${d.name} cannot be Special Summoned: ${why}`); return false; } }
  const fromExtra = from === 'extra';
  if (fromExtra && !isExtraDeckCard(d) && !d.isPendulum) throw new IllegalChoice('Cannot Special Summon that from the Extra Deck');
  const needsLink = fromExtra && (d.monsterKind === 'link' || (!!d.isPendulum && c.faceUp));
  const zones = summonableZones(s, player, { fromExtra, needsLink });
  if (!opts.zone && zones.length === 0) { log(s, `No Monster Zone available for ${d.name}`); return false; }
  const zone = opts.zone ?? ctx.chooseZone({ fromExtra, needsLink, player });
  const position = opts.position ?? (opts.choosePosition && d.monsterKind !== 'link' ? ctx.choose<'attack' | 'defense'>(`${d.name}: Special Summon in which position?`, [{ label: 'Attack Position', value: 'attack' }, { label: 'Defense Position', value: 'defense' }], { player }) : 'attack');
  c.controller = player;
  placeMonster(s, uid, zone, opts.faceDown ? 'defense' : position, !opts.faceDown);
  if (opts.negate) { c.negated = 'field'; emit(s, { t: 'negateCard', uid, by: getCard(ctx.card.cardId).name }); }
  if (opts.cannotAttack) c.cannotAttack = true;
  if (opts.destroyAtEnd) c.destroyAtEnd = true;
  if (opts.banishIfLeaves) c.banishIfLeavesField = true;
  if (opts.cannotActivate) c.cannotActivate = true;
  markSummon(s, uid, kind, player, from, opts.procedure);
  log(s, `Special Summon ${d.name}${opts.faceDown ? ' (face-down)' : ''}`);
  return true;
}
/** "Special Summon this card as a Normal Monster (…) (this card is also still a Trap)". */
export function summonSelfAsTrapMonster(ctx: Ctx, opts: { position?: 'attack' | 'defense' } = {}): boolean {
  const { s } = ctx;
  const c = ctx.card;
  const d = getCard(c.cardId);
  const stats = d.trapMonster;
  if (!stats) throw new Error(`${d.name} has no Trap Monster stats`);
  if (c.loc.zone !== 'stz' || !c.faceUp) { log(s, `${d.name} is no longer face-up in the Spell & Trap Zone: it cannot be Special Summoned`); return false; }
  const why = summonForbidden(s, ctx.player, d.id, 'special', true);
  if (why) { log(s, `${d.name} cannot be Special Summoned: ${why}`); return false; }
  const zones = freeMainZones(s, ctx.player);
  if (!zones.length) { log(s, 'No free Main Monster Zone'); return false; }
  const zone = zones.length === 1 ? zones[0] : ctx.choose<Location>(`${d.name}: choose a Main Monster Zone`, zones.map((z) => ({ label: zoneLabel(z), value: z })));
  const position = opts.position ?? ctx.choose<'attack' | 'defense'>(`${d.name}: Special Summon in which position?`, [{ label: `Attack Position (ATK ${stats.atk})`, value: 'attack' }, { label: `Defense Position (DEF ${stats.def})`, value: 'defense' }]);
  placeMonster(s, c.uid, zone, position, true);
  c.trapMonster = stats;
  markSummon(s, c.uid, 'special', ctx.player, 'stz');
  log(s, `${d.name} is Special Summoned as a Normal Monster (${stats.race}/${stats.attribute}/Level ${stats.level}/ATK ${stats.atk}/DEF ${stats.def}); it is still a Trap`);
  return true;
}
/** Can a trap monster Special Summon itself right now (used in activation conditions)? */
export function canSummonTrapMonster(s: GameState, player: PlayerId, cardId: string): boolean {
  return freeMainZones(s, player).length > 0 && summonForbidden(s, player, cardId, 'special', true) === null;
}
/** Pay Life Points as a cost. */
export function payLP(ctx: Ctx, n: number) {
  const p = ctx.s.players[ctx.player];
  if (p.lp < n) throw new IllegalChoice(`You need ${n} LP to pay this cost`);
  lpChange(ctx.s, ctx.player, -n, `cost: ${getCard(ctx.card.cardId).name}`);
}
export function canPayLP(s: GameState, player: PlayerId, n: number): boolean { return s.players[player].lp >= n; }
export { controlsNoCards, allFieldCards, freeMainZones, banish, draw, controlsNamed, isMonsterNow };

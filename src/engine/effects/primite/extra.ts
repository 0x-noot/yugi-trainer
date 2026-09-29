/**
 * Primite Traps' Extra Deck (the cards not already implemented generically): Odd-Eyes Absolute Dragon, Odd-Eyes Rebellion
 * Dragon, Castel the Skyblaster Musketeer, Daigusto Emeral, Raider's Knight, Arc Rebellion Xyz Dragon and Divine Arsenal
 * AA-ZEUS - Sky Thunder. (Bagooska, Time Thief Redoer, Dugares, I:P Masquerena, S:P Little Knight: generic/extra.ts;
 * A Bao A Qu: effects/opp/m1_ladr/links.ts.)
 */
import { getCard, inArchetype } from '../../../cards';
import { register, setSupport, IllegalChoice, type EffectDef } from '../types';
import { registerContinuous, registerRestriction, addRestriction, summonForbidden } from '../../continuous';
import { registerDelayed } from '../registry';
import { targetFrom, opts, hasTarget, canAffect, destroyBy, negateCardEffects, changeToFaceDown, canBeFaceDown, uniqueByCard, turnStart, faceUpCardsOnField } from '../helpers';
import { rememberTarget, sameTarget } from '../generic/handtraps';
import {
  log, other, toGY, toDeck, shuffleDeck, draw, fieldMonsters, faceUpMonsters, allFieldCards, originalAtk, currentName, inMonsterZone, isOnField, hasLevel, levelOf,
  destroy, freeMainZones, placeMonster, markSummon, placeScale, inflictDamage, data,
} from '../../state';
import { specialSummon, attackDeclaration } from '../../commands';
import { detachCost, attachMaterials, registerProcedure } from '../../summon';
import type { GameState, PlayerId } from '../../types';

const isOddEyes = (name: string) => inArchetype(name, 'Odd-Eyes');
const detachN = (n: number) => (ctx: Parameters<NonNullable<EffectDef['activate']>>[0]) => { detachCost(ctx, n); };

/** The card was destroyed (by battle or a card effect) as it left the Monster Zone for the Extra Deck just now. */
function destroyedFromMonsterZone(s: GameState, uid: string): boolean {
  let seen = false;
  for (let i = s.events.length - 1; i >= 0; i--) {
    const e = s.events[i];
    if (!seen) { if (e.t === 'toExtra' && e.uid === uid) { if (e.from !== 'mmz' && e.from !== 'emz') return false; seen = true; } continue; }
    if (e.t === 'destroy' && e.uid === uid) return true;
    if (e.t === 'toGY' || e.t === 'detach' || e.t === 'log') continue;
    return false;
  }
  return false;
}
/** Did an Xyz Monster (either player's) battle this turn (reach the Damage Step)? */
export function xyzBattledThisTurn(s: GameState): boolean {
  for (let i = turnStart(s); i < s.events.length; i++) {
    const e = s.events[i];
    if (e.t !== 'damageStep') continue;
    for (const u of [e.attacker, e.target]) if (u && s.cards[u] && getCard(s.cards[u].cardId).monsterKind === 'xyz') return true;
  }
  return false;
}
/** Xyz Summon `xyzUid` from the Extra Deck on top of `hostUid` (a face-up monster you control): its materials are transferred. */
function xyzOnTop(s: GameState, player: PlayerId, xyzUid: string, hostUid: string) {
  const host = s.cards[hostUid];
  const zone = { ...host.loc };
  const transferred = host.materials.slice();
  host.materials = [];
  const x = s.cards[xyzUid];
  attachMaterials(s, xyzUid, [hostUid]);
  for (const t of transferred) { s.cards[t].loc = { zone: 'mmz', index: -1 }; x.materials.push(t); }
  x.controller = player;
  x.summonMaterials = [host.cardId];
  return zone;
}

// ---------------------------------------------------------------- Odd-Eyes Absolute Dragon
const oddEyesHandGY = (s: GameState, p: PlayerId) => uniqueByCard(s, [...s.players[p].hand, ...s.players[p].gy].filter((u) => { const d = data(s, u); return d.cardType === 'monster' && isOddEyes(d.name) && d.monsterKind !== 'xyz' && d.monsterKind !== 'link' && summonForbidden(s, p, d.id, 'special', true, s.cards[u].loc.zone) === null; }));
const oddEyesExtra = (s: GameState, p: PlayerId) => uniqueByCard(s, s.players[p].extra.filter((u) => { const d = data(s, u); return isOddEyes(d.name) && d.id !== 'odd-eyes-absolute-dragon' && summonForbidden(s, p, d.id, 'special', true, 'extra') === null; }));
const absolute: EffectDef[] = [
  {
    id: 'absolute-negate', cardId: 'odd-eyes-absolute-dragon', label: "When any player's monster declares an attack: detach 1 material; negate the attack, then you can Special Summon 1 \"Odd-Eyes\" monster from your hand or GY", kind: 'quick', from: ['field'], opt: 'hard', tags: ['specialSummon', 'ssFromGY'], speed: 2,
    condition: (s, c) => c.materials.length > 0 && attackDeclaration(s) !== null,
    rule: 'At an attack declaration (yours or theirs). The Summon is optional; an Arc Pendulum in your hand is the usual pick.',
    activate: detachN(1),
    resolve: (ctx) => {
      const s = ctx.s;
      if (s.battle) { log(s, `Odd-Eyes Absolute Dragon negates the attack of ${currentName(s, s.battle.attacker)}`); s.battle = null; }
      const cands = oddEyesHandGY(s, ctx.player);
      if (!cands.length || !freeMainZones(s, ctx.player).length) return;
      const u = ctx.choose<string | null>('Then you can Special Summon 1 "Odd-Eyes" monster from your hand or GY', [...opts(s, cands, (x) => ({ group: s.cards[x].loc.zone })), { label: 'Do not Summon', value: null }]);
      if (u) specialSummon(ctx, u, { choosePosition: true });
    },
  },
  {
    id: 'absolute-gy', cardId: 'odd-eyes-absolute-dragon', label: 'This Xyz Summoned card was sent to the GY: Special Summon 1 "Odd-Eyes" monster from your Extra Deck (not Absolute Dragon)', kind: 'trigger', from: ['gy'], opt: 'hard', tags: ['specialSummon'], speed: 1,
    trigger: (ev, c) => ev.t === 'toGY' && ev.uid === c.uid && ev.fromField && c.lastSummonKind === 'xyz',
    condition: (s, _c, p) => oddEyesExtra(s, p).length > 0,
    rule: 'It can Summon Odd-Eyes Rebellion Dragon, or a face-up Odd-Eyes Arc Pendulum Dragon from your Extra Deck (that one needs your Extra Monster Zone or a zone a Link Monster points to).',
    resolve: (ctx) => {
      const cands = oddEyesExtra(ctx.s, ctx.player);
      if (!cands.length) return;
      const u = ctx.choose<string>('Special Summon 1 "Odd-Eyes" monster from your Extra Deck', opts(ctx.s, cands, (x) => ({ group: ctx.s.cards[x].faceUp ? 'face-up' : 'face-down' })));
      specialSummon(ctx, u, { choosePosition: true });
    },
  },
];

// ---------------------------------------------------------------- Odd-Eyes Rebellion Dragon
const REBELLION = 'odd-eyes-rebellion-dragon';
const rebellion: EffectDef[] = [
  {
    id: 'rebellion-wipe', cardId: REBELLION, label: 'Xyz Summoned using an Xyz Monster as material: destroy as many Level 7 or lower monsters your opponent controls as possible; 1000 damage each; 3 attacks this turn', kind: 'trigger', from: ['field'], opt: 'none', tags: ['destroy', 'burn'], speed: 1, mandatory: true,
    trigger: (ev, c) => ev.t === 'summon' && ev.uid === c.uid && ev.kind === 'xyz' && (c.summonMaterials ?? []).some((id) => getCard(id).monsterKind === 'xyz'),
    rule: 'Only if an Xyz Monster was one of its materials (not the case with 2 Arc Pendulum). Xyz and Link Monsters have no Level and are not destroyed.',
    resolve: (ctx) => {
      const s = ctx.s;
      let n = 0;
      for (const m of fieldMonsters(s, other(ctx.player)).slice()) if (m.faceUp && hasLevel(s, m.uid) && levelOf(s, m.uid) <= 7 && destroyBy(ctx, m.uid)) n++;
      if (n) inflictDamage(s, other(ctx.player), 1000 * n, 'Odd-Eyes Rebellion Dragon');
      if (inMonsterZone(ctx.card)) ctx.card.mem = { ...(ctx.card.mem ?? {}), extraAttacks: 2 };
    },
  },
  {
    id: 'rebellion-to-pzone', cardId: REBELLION, label: 'Destroyed in the Monster Zone: destroy the cards in your Pendulum Zones (min. 1), and if you do, place this card in your Pendulum Zone', kind: 'trigger', from: ['extra'], opt: 'none', tags: ['destroy'], speed: 1,
    trigger: (ev, c, s) => ev.t === 'toExtra' && ev.uid === c.uid && ev.faceUp && destroyedFromMonsterZone(s, c.uid),
    condition: (s, _c, p) => s.players[p].pzone.some(Boolean),
    resolve: (ctx) => {
      const s = ctx.s; const p = s.players[ctx.player];
      let n = 0;
      for (const u of p.pzone.slice()) if (u && destroyBy(ctx, u)) n++;
      if (!n || ctx.card.loc.zone !== 'extra' || !ctx.card.faceUp) return;
      const side = ([0, 1] as const).find((i) => p.pzone[i] === null && p.stz[i === 0 ? 0 : 4] === null);
      if (side === undefined) return;
      placeScale(s, ctx.card.uid, side);
      log(s, 'Odd-Eyes Rebellion Dragon is placed in the Pendulum Zone');
    },
  },
  {
    id: 'rebellion-pscale', cardId: REBELLION, label: 'Pendulum Effect: no card in your other Pendulum Zone: place 1 Pendulum Monster from your Deck in your Pendulum Zone', kind: 'pendulum', from: ['pzone'], opt: 'soft', tags: [], speed: 1,
    condition: (s, c, p) => { const i = s.players[p].pzone.indexOf(c.uid); const o = i === 0 ? 1 : 0; return i >= 0 && s.players[p].pzone[o] === null && s.players[p].stz[o === 0 ? 0 : 4] === null && s.players[p].deck.some((u) => !!data(s, u).isPendulum); },
    resolve: (ctx) => {
      const s = ctx.s; const p = s.players[ctx.player];
      const i = p.pzone.indexOf(ctx.card.uid); const o = (i === 0 ? 1 : 0) as 0 | 1;
      if (i < 0 || p.pzone[o] !== null || p.stz[o === 0 ? 0 : 4] !== null) return;
      const cands = uniqueByCard(s, p.deck.filter((u) => !!data(s, u).isPendulum));
      if (!cands.length) return;
      const u = ctx.choose<string>('Place 1 Pendulum Monster from your Deck in your Pendulum Zone', opts(s, cands));
      placeScale(s, u, o);
      log(s, `Placed ${data(s, u).name} in the Pendulum Zone`);
    },
  },
];

// ---------------------------------------------------------------- Castel, the Skyblaster Musketeer
const CASTEL = 'castel-the-skyblaster-musketeer';
const castel: EffectDef[] = [
  {
    id: 'castel-facedown', cardId: CASTEL, label: 'Detach 1: target 1 face-up monster on the field; change it to face-down Defense Position', kind: 'ignition', from: ['field'], opt: 'hard', optKey: 'castel', tags: [], speed: 1,
    condition: (s, c, p) => c.materials.length >= 1 && hasTarget(s, p, c.uid, [...fieldMonsters(s, 0), ...fieldMonsters(s, 1)].map((m) => m.uid).filter((u) => canBeFaceDown(s, u))),
    rule: 'Only 1 Castel effect per turn. Face-down, a monster\'s effects stop: a good way through a blocker that cannot be destroyed.',
    activate: (ctx) => { detachCost(ctx, 1); const t = targetFrom(ctx, [...fieldMonsters(ctx.s, 0), ...fieldMonsters(ctx.s, 1)].map((m) => m.uid).filter((u) => canBeFaceDown(ctx.s, u)), 'Target 1 face-up monster on the field'); rememberTarget(ctx, t); ctx.data.target = t; },
    resolve: (ctx) => { const t = ctx.data.target as string; if (sameTarget(ctx, t)) changeToFaceDown(ctx, t); },
  },
  {
    id: 'castel-shuffle', cardId: CASTEL, label: 'Detach 2: target 1 other face-up card on the field; shuffle it into the Deck', kind: 'ignition', from: ['field'], opt: 'hard', optKey: 'castel', tags: [], speed: 1,
    condition: (s, c, p) => c.materials.length >= 2 && hasTarget(s, p, c.uid, faceUpCardsOnField(s).filter((u) => u !== c.uid)),
    rule: 'Shuffling is not destroying or banishing: Extra Deck monsters go back to the Extra Deck.',
    activate: (ctx) => { detachCost(ctx, 2); const t = targetFrom(ctx, faceUpCardsOnField(ctx.s).filter((u) => u !== ctx.card.uid), 'Target 1 other face-up card on the field'); rememberTarget(ctx, t); ctx.data.target = t; },
    resolve: (ctx) => {
      const s = ctx.s; const t = ctx.data.target as string;
      if (!sameTarget(ctx, t) || !s.cards[t].faceUp || !canAffect(ctx, t, true)) return;
      const owner = s.cards[t].owner; const name = currentName(s, t);
      toDeck(s, t); shuffleDeck(s, owner);
      log(s, `Castel shuffles ${name} into the Deck`);
    },
  },
];

// ---------------------------------------------------------------- Daigusto Emeral
const EMERAL = 'daigusto-emeral';
const gyMonsters = (s: GameState, p: PlayerId) => s.players[p].gy.filter((u) => data(s, u).cardType === 'monster');
const nonEffectGY = (s: GameState, p: PlayerId) => gyMonsters(s, p).filter((u) => { const d = data(s, u); return (d.monsterKind === 'normal') && summonForbidden(s, p, d.id, 'special', true, 'gy') === null; });
const emeral: EffectDef = {
  id: 'emeral-effect', cardId: EMERAL, label: 'Detach 1: shuffle 3 monsters from your GY into the Deck and draw 1, or Special Summon 1 non-Effect Monster from your GY', kind: 'ignition', from: ['field'], opt: 'soft', tags: (ctx) => (ctx.data.mode === 'shuffle' ? ['gyToHand', 'draw'] : ['specialSummon', 'ssFromGY']), speed: 1,
  condition: (s, c, p) => c.materials.length > 0 && (gyMonsters(s, p).length >= 3 || (freeMainZones(s, p).length > 0 && nonEffectGY(s, p).length > 0)),
  rule: 'Once per turn (per copy). A non-Effect Monster is a Normal Monster here: Gil Garth, Gemini Elf, Dark Magician… (Arc Pendulum never reaches the GY from the field).',
  activate: (ctx) => {
    const s = ctx.s; const p = ctx.player;
    detachCost(ctx, 1);
    const modes: { label: string; value: string }[] = [];
    if (gyMonsters(s, p).length >= 3) modes.push({ label: 'Target 3 monsters in your GY; shuffle them into the Deck, then draw 1 card', value: 'shuffle' });
    if (freeMainZones(s, p).length > 0 && nonEffectGY(s, p).length > 0) modes.push({ label: 'Target 1 non-Effect Monster in your GY; Special Summon it', value: 'revive' });
    ctx.data.mode = ctx.choose<string>('Activate 1 of these effects', modes);
    if (ctx.data.mode === 'shuffle') {
      const picks = ctx.chooseMany<string>('Target 3 monsters in your GY', opts(s, gyMonsters(s, p)), 3, 3);
      ctx.link!.targets.push(...picks); ctx.data.targets = picks;
    } else ctx.data.target = targetFrom(ctx, nonEffectGY(s, p), 'Target 1 non-Effect Monster in your GY');
  },
  resolve: (ctx) => {
    const s = ctx.s;
    if (ctx.data.mode === 'shuffle') {
      const here = (ctx.data.targets as string[]).filter((u) => s.cards[u]?.loc.zone === 'gy');
      for (const u of here) toDeck(s, u);
      shuffleDeck(s, ctx.player);
      if (here.length === 3 && !s.players[ctx.player].flags.noEffectDraw) draw(s, ctx.player, 1);
      log(s, `Daigusto Emeral shuffles ${here.length} monster(s) into the Deck${here.length === 3 ? ' and draws 1' : ' (not all 3: no draw)'}`);
      return;
    }
    const t = ctx.data.target as string;
    if (s.cards[t]?.loc.zone === 'gy') specialSummon(ctx, t, { choosePosition: true });
  },
};

// ---------------------------------------------------------------- Raider's Knight
const RAIDER = 'raiders-knight';
const raiderTargets = (s: GameState, p: PlayerId, rank: number) => uniqueByCard(s, s.players[p].extra.filter((u) => {
  const d = data(s, u);
  if (s.cards[u].faceUp || d.monsterKind !== 'xyz' || Math.abs((d.rank ?? 0) - rank) !== 1) return false;
  if (!(inArchetype(d.name, 'The Phantom Knights') || inArchetype(d.name, 'Raidraptor') || inArchetype(d.name, 'Xyz Dragon'))) return false;
  return summonForbidden(s, p, d.id, 'xyz', true, 'extra') === null;
}));
const raider: EffectDef = {
  id: 'raiders-rankup', cardId: RAIDER, label: 'Detach 1: Special Summon 1 "The Phantom Knights"/"Raidraptor"/"Xyz Dragon" Xyz Monster 1 Rank higher or lower using this card as material (destroyed in your opponent\'s next End Phase)', kind: 'ignition', from: ['field'], opt: 'hard', tags: ['specialSummon'], speed: 1,
  condition: (s, c, p) => c.materials.length > 0 && raiderTargets(s, p, getCard(c.cardId).rank ?? 4).length > 0,
  rule: 'Rank 4 → Rank 5 Arc Rebellion Xyz Dragon (an "Xyz Dragon"). It counts as an Xyz Summon, so Arc Rebellion "cannot be destroyed by card effects" — including Raider\'s own End Phase destruction.',
  activate: detachN(1),
  resolve: (ctx) => {
    const s = ctx.s; const me = ctx.card;
    if (!inMonsterZone(me) || !me.faceUp || me.controller !== ctx.player) { log(s, "Raider's Knight is no longer on the field"); return; }
    const cands = raiderTargets(s, ctx.player, getCard(me.cardId).rank ?? 4);
    if (!cands.length) return;
    const u = ctx.choose<string>('Special Summon 1 Xyz Monster from your Extra Deck using Raider\'s Knight as material', opts(s, cands));
    const zone = xyzOnTop(s, ctx.player, u, me.uid);
    placeMonster(s, u, zone, 'attack');
    markSummon(s, u, 'xyz', ctx.player, 'extra');
    const oppTurn = s.turnPlayer === ctx.player ? s.turn + 1 : s.turn + 2;
    s.delayed.push({ kind: 'endPhase', action: 'raiders-destroy', uid: u, player: ctx.player, turn: oppTurn, data: { entry: s.cards[u].entryId } });
    log(s, `Raider's Knight ranks up into ${data(s, u).name} (treated as an Xyz Summon); it will be destroyed in your opponent's next End Phase`);
  },
};
registerDelayed('raiders-destroy', (s, d) => {
  const c = s.cards[d.uid];
  if (!c || !inMonsterZone(c) || c.entryId !== d.data?.entry) return;
  log(s, `Raider's Knight: ${currentName(s, d.uid)} is destroyed (End Phase)`);
  destroy(s, d.uid, 'effect', { src: { player: d.player ?? c.controller, cardId: RAIDER, activated: true, targets: false, cardType: 'monster', monsterEffect: true } });
});

// ---------------------------------------------------------------- Arc Rebellion Xyz Dragon
const ARC = 'arc-rebellion-xyz-dragon';
registerContinuous([{ id: 'arc-rebellion-protect', cardId: ARC, where: 'monsterZone', label: 'This Xyz Summoned card cannot be destroyed by card effects',
  active: (_s, self) => self.summonKind === 'xyz', cannotBeDestroyed: (_s, self, t, by) => t.uid === self.uid && by === 'effect' }]);
registerRestriction({ id: 'arc-rebellion-attacks', label: 'Arc Rebellion Xyz Dragon: you cannot declare attacks with other monsters this turn',
  forbidAttack: (_s, _p, attacker, _t, r) => (attacker.uid !== r.data?.uid ? 'Arc Rebellion Xyz Dragon: you cannot declare attacks with other monsters this turn' : null) });
const arc: EffectDef = {
  id: 'arc-rebellion-effect', cardId: ARC, label: 'Detach 1: gain ATK equal to the original ATK of all other monsters on the field; then, with a DARK Xyz Monster as material, negate all other face-up monsters (only this card can attack this turn)', kind: 'ignition', from: ['field'], opt: 'hard', tags: ['negate'], speed: 1,
  condition: (_s, c) => c.materials.length > 0,
  rule: 'The negation needs a DARK Xyz Monster as material (Raider\'s Knight after its rank-up). It hits your monsters too. Afterwards none of your other monsters can attack this turn.',
  activate: detachN(1),
  resolve: (ctx) => {
    const s = ctx.s; const me = ctx.card;
    if (!inMonsterZone(me) || !me.faceUp) return;
    const others = [...faceUpMonsters(s, 0), ...faceUpMonsters(s, 1)].filter((m) => m.uid !== me.uid);
    const gain = others.reduce((a, m) => a + originalAtk(s, m.uid), 0);
    me.permAtkMod = (me.permAtkMod ?? 0) + gain;
    log(s, `Arc Rebellion Xyz Dragon gains ${gain} ATK`);
    if (me.materials.some((m) => { const d = data(s, m); return d.monsterKind === 'xyz' && d.attribute === 'DARK'; })) {
      for (const m of others) if (inMonsterZone(m) && m.faceUp) negateCardEffects(ctx, m.uid, 'field');
    }
    addRestriction(s, ctx.player, 'arc-rebellion-attacks', { data: { uid: me.uid } });
  },
};

// ---------------------------------------------------------------- Divine Arsenal AA-ZEUS - Sky Thunder
const ZEUS = 'divine-arsenal-aa-zeus-sky-thunder';
registerProcedure([{
  id: 'zeus-alt', cardId: ZEUS, label: 'Xyz Summon using 1 Xyz Monster you control (an Xyz Monster battled this turn)', from: ['extra'], kind: 'xyz', oncePerTurn: true,
  condition: (s, p) => xyzBattledThisTurn(s) && faceUpMonsters(s, p).some((m) => getCard(m.cardId).monsterKind === 'xyz' && !m.trapMonster),
  perform: (ctx) => {
    const s = ctx.s;
    const xyz = faceUpMonsters(s, ctx.player).filter((m) => getCard(m.cardId).monsterKind === 'xyz' && !m.trapMonster).map((m) => m.uid);
    if (!xyz.length) throw new IllegalChoice('You control no face-up Xyz Monster');
    const m = xyz.length === 1 ? xyz[0] : ctx.choose<string>('Use which Xyz Monster as material?', opts(s, xyz));
    const zone = xyzOnTop(s, ctx.player, ctx.card.uid, m);
    return { zone, materials: [] };
  },
}]);
const zeus: EffectDef[] = [
  {
    id: 'zeus-wipe', cardId: ZEUS, label: '(Quick Effect) Detach 2: send all other cards on the field to the GY', kind: 'quick', from: ['field'], opt: 'none', tags: [], speed: 2,
    condition: (s, c) => c.materials.length >= 2 && faceUpCardsOnField(s).length + allFieldCards(s, 0).length + allFieldCards(s, 1).length > 1,
    rule: 'Sends (does not destroy) every other card on the field, yours included; "cannot be destroyed" does not help. No once per turn: with 4 materials it can do it twice.',
    activate: detachN(2),
    resolve: (ctx) => {
      const s = ctx.s;
      for (const p of [ctx.player, other(ctx.player)] as PlayerId[]) for (const c of allFieldCards(s, p).slice()) {
        if (c.uid === ctx.card.uid || !isOnField(c) || !canAffect(ctx, c.uid)) continue;
        toGY(s, c.uid, { byEffect: true, effectCard: ctx.card.uid, byPlayer: ctx.player });
      }
      log(s, 'Divine Arsenal AA-ZEUS sends all other cards on the field to the GY');
    },
  },
  {
    id: 'zeus-attach', cardId: ZEUS, label: 'Another card you control was destroyed by battle or an opponent\'s card effect: attach 1 card from your hand, Deck or Extra Deck to this card', kind: 'trigger', from: ['field'], opt: 'soft', tags: [], speed: 1,
    trigger: (ev, c) => ev.t === 'destroy' && ev.uid !== c.uid && ev.player === c.controller && (ev.by === 'battle' || (ev.byPlayer !== undefined && ev.byPlayer !== c.controller)),
    condition: (s, _c, p) => s.players[p].hand.length + s.players[p].deck.length + s.players[p].extra.length > 0,
    resolve: (ctx) => {
      const s = ctx.s; const p = s.players[ctx.player];
      if (!inMonsterZone(ctx.card)) return;
      const cands = [...p.hand, ...uniqueByCard(s, p.deck), ...uniqueByCard(s, p.extra)];
      if (!cands.length) return;
      const u = ctx.choose<string>('Attach 1 card from your hand, Deck or Extra Deck to AA-ZEUS', opts(s, cands, (x) => ({ group: s.cards[x].loc.zone })));
      attachMaterials(s, ctx.card.uid, [u]);
      log(s, `Attached ${data(s, u).name} to Divine Arsenal AA-ZEUS - Sky Thunder`);
    },
  },
];
register([...absolute, ...rebellion, ...castel, emeral, raider, arc, ...zeus]);
setSupport('odd-eyes-absolute-dragon', 'full');
setSupport(REBELLION, 'partial', 'Pendulum Summoning it from the face-up Extra Deck is not simulated (Pendulum Summons are out of scope, RULES_SCOPE §5). Its Xyz-material wipe, its move to the Pendulum Zone and its Pendulum Effect are implemented.');
setSupport(CASTEL, 'full');
setSupport(EMERAL, 'full', 'If not all 3 targets are still in the GY, the ones left are shuffled and you do not draw (engine reading).');
setSupport(RAIDER, 'full');
setSupport(ARC, 'full', 'The ATK gain counts face-up monsters only.');
setSupport(ZEUS, 'full');

/** Generic Extra Deck monsters (Odion's toolbox and common meta staples). */
import { getCard } from '../../../cards';
import { register, setSupport, IllegalChoice, type EffectDef, type Ctx } from '../types';
import { registerContinuous, registerSummonCondition } from '../../continuous';
import { registerDelayed } from '../registry';
import { targetFrom, opts, listCards, canAffect, hasTarget, negateCardEffects, destroyBy, setFromDeck, addFromDeck } from '../helpers';
import { rememberTarget, sameTarget } from './handtraps';
import {
  data, toGY, toHand, banish, log, other, fieldMonsters, faceUpMonsters, isOnField, draw, currentAtk, currentName, inMonsterZone,
  pointedZones, zoneOccupant, allFieldCards, spellTrapsControlled, toDeck, destroy, controlsNamed,
} from '../../state';
import { specialSummon, sourceOf, isMonsterEffect, summonAfterResolution } from '../../commands';
import { detach, detachCost, attachMaterials, performLink, validateLink, linkZones, linkReq, subsets, registerProcedure, registerMaterialHook, registerXyz, registerTributeRule } from '../../summon';
import type { GameState, Location, PlayerId } from '../../types';
import { zoneLabel } from '../../ctx';

// ---------------------------------------------------------------- S:P Little Knight
const sp: EffectDef[] = [
  {
    id: 'sp-banish', cardId: 'sp-little-knight', label: 'Link Summoned using a Fusion/Synchro/Xyz/Link Monster: banish 1 card on the field or in either GY', kind: 'trigger', from: ['field'], opt: 'hard', tags: ['banish'], speed: 1,
    trigger: (ev, c) => ev.t === 'summon' && ev.uid === c.uid && ev.kind === 'link' && !!c.linkMaterialFromExtra,
    activate: (ctx) => {
      const s = ctx.s; const cands: string[] = [];
      for (const p of [0, 1] as PlayerId[]) { for (const c of allFieldCards(s, p)) if (c.uid !== ctx.card.uid) cands.push(c.uid); cands.push(...s.players[p].gy); }
      ctx.data.target = targetFrom(ctx, cands, 'Target 1 card on the field or in either GY');
      ctx.data.zone = s.cards[ctx.data.target as string].loc.zone; rememberTarget(ctx, ctx.data.target as string);
    },
    resolve: (ctx) => {
      const t = ctx.data.target as string; const c = ctx.s.cards[t];
      ctx.s.players[ctx.player].flags.cannotAttackDirectly = true;
      if (!c) return;
      if (ctx.data.zone === 'gy' ? c.loc.zone === 'gy' : sameTarget(ctx, t)) { if (isOnField(c) && !canAffect(ctx, t, true)) return; banish(ctx.s, t, { byPlayer: ctx.player }); }
    },
  },
  {
    id: 'sp-quick', cardId: 'sp-little-knight', label: 'When your opponent activates a card or effect: banish 2 face-up monsters (one yours) until the End Phase', kind: 'quick', from: ['field'], opt: 'hard', tags: ['banish'], speed: 2,
    condition: (s, c, p) => { const l = s.chain[s.chain.length - 1]; return !!l && l.controller !== p && hasTarget(s, p, c.uid, faceUpMonsters(s, p).map((m) => m.uid)) && faceUpMonsters(s, 0).length + faceUpMonsters(s, 1).length >= 2; },
    activate: (ctx) => {
      const mine = faceUpMonsters(ctx.s, ctx.player).map((m) => m.uid);
      const all = [...mine, ...faceUpMonsters(ctx.s, other(ctx.player)).map((m) => m.uid)];
      const picks = ctx.chooseMany<string>('Target 2 face-up monsters on the field (at least 1 you control)', opts(ctx.s, all), 2, 2);
      if (!picks.some((u) => mine.includes(u))) throw new IllegalChoice('One target must be a monster you control');
      ctx.link!.targets.push(...picks); for (const u of picks) rememberTarget(ctx, u);
    },
    resolve: (ctx) => {
      for (const u of ctx.link!.targets) {
        if (!sameTarget(ctx, u) || !canAffect(ctx, u, true)) continue;
        const c = ctx.s.cards[u]; const pos = c.position ?? 'attack';
        banish(ctx.s, u, { byPlayer: ctx.player });
        if (ctx.s.cards[u].loc.zone === 'banished') ctx.s.delayed.push({ kind: 'returnBanished', uid: u, position: pos });
      }
    },
  },
];

// ---------------------------------------------------------------- I:P Masquerena
/**
 * "Immediately after this effect resolves, Link Summon 1 Link Monster using materials you control, including this card".
 * The Summon itself goes through `summonAfterResolution`: as Chain Link 1 it happens after the Chain and can be negated
 * (Solemn Warning / Strike / Judgment); chained to something else it happens mid-Chain and cannot.
 */
export function linkSummonByEffect(ctx: Ctx, mustInclude: string): string | null {
  const s = ctx.s; const me = ctx.player;
  const mons = faceUpMonsters(s, me).map((m) => m.uid);
  if (!mons.includes(mustInclude)) return null;
  const cands: string[] = [];
  for (const u of s.players[me].extra) {
    const c = s.cards[u];
    if (c.faceUp || getCard(c.cardId).monsterKind !== 'link' || cands.some((x) => s.cards[x].cardId === c.cardId)) continue;
    const r = linkReq(c.cardId); if (!r) continue;
    if (subsets(mons, r.min, r.max).some((combo) => combo.includes(mustInclude) && validateLink(s, me, u, combo) === null)) cands.push(u);
  }
  if (!cands.length) { log(s, 'No Link Monster can be Link Summoned with those materials'); return null; }
  const uid = ctx.choose<string>('Link Summon which Link Monster?', opts(s, cands, (u) => ({ hint: getCard(s.cards[u].cardId).materials })));
  const mats = ctx.chooseMany<string>(`Materials for ${getCard(s.cards[uid].cardId).name} (must include ${currentName(s, mustInclude)})`, opts(s, mons), 1, mons.length);
  if (!mats.includes(mustInclude)) throw new IllegalChoice(`The materials must include ${currentName(s, mustInclude)}`);
  const err = validateLink(s, me, uid, mats); if (err) throw new IllegalChoice(err);
  const zones = linkZones(s, me, mats);
  const zone = zones.length === 1 ? zones[0] : ctx.choose<Location>('Choose a zone', zones.map((z) => ({ label: zoneLabel(z), value: z })));
  performLink(s, me, uid, mats, zone);
  log(s, `Link Summon ${getCard(s.cards[uid].cardId).name}`);
  summonAfterResolution(ctx, [uid], 'link', ['extra']);
  return uid;
}
const masquerena: EffectDef = {
  id: 'masquerena-link', cardId: 'ip-masquerena', label: "Opponent's Main Phase: Link Summon 1 Link Monster using materials you control, including this card", kind: 'quick', from: ['field'], opt: 'hard', tags: ['specialSummon'], speed: 2, oppTurnOnly: true, phases: ['main1', 'main2'],
  rule: 'The Link Summon happens right after this effect resolves. As Chain Link 1 (the usual case) the Chain is over by then, so your opponent can negate that Link Summon with Solemn Warning / Strike / Judgment; if Masquerena\'s effect was chained to something, the Summon happens mid-Chain and cannot be negated.',
  condition: (s, c, p) => s.players[p].extra.some((u) => { const cc = s.cards[u]; if (cc.faceUp || getCard(cc.cardId).monsterKind !== 'link') return false; const r = linkReq(cc.cardId); return !!r && subsets(faceUpMonsters(s, p).map((m) => m.uid), r.min, r.max).some((combo) => combo.includes(c.uid) && validateLink(s, p, u, combo) === null); }),
  resolve: (ctx) => { if (inMonsterZone(ctx.card) && ctx.card.faceUp) linkSummonByEffect(ctx, ctx.card.uid); },
};
registerMaterialHook('ip-masquerena', (s, host, kind) => { if (kind === 'link') { const c = s.cards[host]; c.mem = { ...(c.mem ?? {}), immuneToOppDestroy: true }; } });

// ---------------------------------------------------------------- Link Spider
const linkSpider: EffectDef = {
  id: 'link-spider-ss', cardId: 'link-spider', label: 'Special Summon 1 Level 4 or lower Normal Monster from your hand to your zone this card points to', kind: 'ignition', from: ['field'], opt: 'soft', tags: ['specialSummon'], speed: 1,
  condition: (s, c, p) => freePointed(s, c.uid, p).length > 0 && s.players[p].hand.some((u) => { const d = data(s, u); return d.cardType === 'monster' && d.monsterKind === 'normal' && (d.level ?? 99) <= 4; }),
  resolve: (ctx) => {
    const zones = freePointed(ctx.s, ctx.card.uid, ctx.player);
    const cands = listCards(ctx.s, ctx.player, 'hand', (d) => d.cardType === 'monster' && d.monsterKind === 'normal' && (d.level ?? 99) <= 4);
    if (!zones.length || !cands.length) return;
    const u = ctx.choose<string>('Special Summon 1 Level 4 or lower Normal Monster from your hand', opts(ctx.s, cands));
    const zone = zones.length === 1 ? zones[0] : ctx.choose<Location>('Choose a zone this card points to', zones.map((z) => ({ label: zoneLabel(z), value: z })));
    specialSummon(ctx, u, { zone, choosePosition: true });
  },
};
function freePointed(s: GameState, uid: string, p: PlayerId): Location[] {
  return pointedZones(s, uid).filter((z) => z.zone === 'mmz' && zoneOccupant(s, p, z) === null);
}

// ---------------------------------------------------------------- PSY-Framelord Lambda
const lambda: EffectDef = {
  id: 'lambda-search', cardId: 'psy-framelord-lambda', label: 'A face-up Psychic monster you control is banished face-up: during the End Phase, add 1 "PSY-Frame" card from your Deck', kind: 'trigger', from: ['field'], opt: 'hard', tags: [], speed: 1,
  trigger: (ev, c, s) => ev.t === 'banished' && !ev.faceDown && (ev.from === 'mmz' || ev.from === 'emz') && s.cards[ev.uid] && getCard(s.cards[ev.uid].cardId).monsterType === 'Psychic' && s.cards[ev.uid].owner === c.controller,
  resolve: (ctx) => { ctx.s.delayed.push({ kind: 'endPhase', action: 'lambda-add', uid: ctx.card.uid, player: ctx.player, turn: ctx.s.turn }); log(ctx.s, 'PSY-Framelord Lambda: a PSY-Frame card will be added during the End Phase'); },
};
registerDelayed('lambda-add', (s, d) => {
  const p = d.player!;
  if (s.players[p].flags.noAddFromDeck) return;
  const u = s.players[p].deck.find((x) => getCard(s.cards[x].cardId).name.startsWith('PSY-Frame'));
  if (u) { toHand(s, u); log(s, `PSY-Framelord Lambda adds ${data(s, u).name}`); }
});

// ---------------------------------------------------------------- Silhouhatte Rabbit
const rabbit: EffectDef[] = [
  {
    id: 'rabbit-set', cardId: 'silhouhatte-rabbit', label: 'Link Summoned: Set 1 Continuous Trap that Special Summons itself as a monster from your Deck', kind: 'trigger', from: ['field'], opt: 'hard', tags: ['setFromDeck'], speed: 1,
    trigger: (ev, c) => ev.t === 'summon' && ev.uid === c.uid && ev.kind === 'link',
    resolve: (ctx) => {
      setFromDeck(ctx, (d) => d.cardType === 'trap' && d.trapKind === 'continuous' && !!d.trapMonster, 'Set 1 Continuous Trap that Special Summons itself as a monster');
      ctx.card.mem = { ...(ctx.card.mem ?? {}), 'no-link-material-turn': ctx.s.turn };
    },
  },
  {
    id: 'rabbit-destroy', cardId: 'silhouhatte-rabbit', label: 'A card in the Spell & Trap Zone is Special Summoned to the Monster Zone: destroy 1 Spell/Trap your opponent controls', kind: 'trigger', from: ['field'], opt: 'hard', tags: ['destroy'], speed: 1,
    trigger: (ev) => ev.t === 'summon' && ev.from === 'stz',
    condition: (s, c, p) => hasTarget(s, p, c.uid, spellTrapsControlled(s, other(p)).map((x) => x.uid)),
    activate: (ctx) => { const t = targetFrom(ctx, spellTrapsControlled(ctx.s, other(ctx.player)).map((x) => x.uid), 'Target 1 Spell/Trap your opponent controls'); rememberTarget(ctx, t); ctx.data.target = t; },
    resolve: (ctx) => { const t = ctx.data.target as string; if (sameTarget(ctx, t)) destroyBy(ctx, t); },
  },
];
registerContinuous([{ id: 'rabbit-battle', cardId: 'silhouhatte-rabbit', where: 'monsterZone', label: 'If this card battles a monster, neither can be destroyed by that battle', noBattleDestruction: (_s, self, a, t) => a.uid === self.uid || t.uid === self.uid }]);

// ---------------------------------------------------------------- Number 41: Bagooska
const bagooska: EffectDef = {
  id: 'bagooska-standby', cardId: 'number-41-bagooska-the-terribly-tired-tapir', label: 'Your Standby Phase: detach 1 material, or destroy this card', kind: 'trigger', from: ['field'], opt: 'soft', tags: [], speed: 1, mandatory: true,
  trigger: (ev, c) => ev.t === 'phase' && ev.phase === 'standby' && ev.turnPlayer === c.controller,
  resolve: (ctx) => { if (!inMonsterZone(ctx.card)) return; if (ctx.card.materials.length) detach(ctx.s, ctx.card.uid, 1); else destroy(ctx.s, ctx.card.uid, 'effect', { src: sourceOf(ctx) }); },
};
registerContinuous([
  { id: 'bagooska-atk-protect', cardId: 'number-41-bagooska-the-terribly-tired-tapir', where: 'monsterZone', label: 'In Attack Position: cannot be destroyed by, or targeted by, your opponent\'s card effects',
    cannotBeDestroyed: (_s, self, t, by, src) => t.uid === self.uid && self.position === 'attack' && by === 'effect' && !!src && src.player !== self.controller,
    cannotBeTargeted: (_s, self, t, src) => t.uid === self.uid && self.position === 'attack' && src.player !== self.controller },
  { id: 'bagooska-def-lock', cardId: 'number-41-bagooska-the-terribly-tired-tapir', where: 'monsterZone', label: 'In face-up Defense Position: all face-up monsters are changed to Defense Position; activated effects of monsters that were in Defense Position are negated',
    active: (_s, self) => self.position === 'defense',
    stateEffect: (s) => { for (const p of [0, 1] as PlayerId[]) for (const m of faceUpMonsters(s, p)) if (m.position === 'attack' && getCard(m.cardId).monsterKind !== 'link') m.position = 'defense'; },
    negateAtResolution: (_s, _self, link) => link.monsterEffect && link.positionAtActivation === 'defense' },
]);

// ---------------------------------------------------------------- Evolzar Lars
const larsCost = (s: GameState, c: { materials: string[] }) => (c.materials.length > 0 && c.materials.every((m) => { const d = getCard(s.cards[m].cardId); return d.cardType === 'monster' && (d.monsterType === 'Reptile' || d.monsterType === 'Dinosaur'); }) ? 1 : 2);
const lars: EffectDef = {
  id: 'lars-negate', cardId: 'evolzar-lars', label: 'When your opponent activates a card or effect: detach 2 (or 1 if all materials are Reptile/Dinosaur); negate the effects of 1 face-up card they control', kind: 'quick', from: ['field'], opt: 'none', tags: ['negate'], speed: 2,
  condition: (s, c, p) => { const l = s.chain[s.chain.length - 1]; return !!l && l.controller !== p && c.materials.length >= larsCost(s, c) && hasTarget(s, p, c.uid, allFieldCards(s, other(p)).filter((x) => x.faceUp).map((x) => x.uid)); },
  rule: 'No once per turn: it can negate again while it has materials. Judge call used here: a Trap Monster attached as material is a Trap Card, not a Reptile, so it costs 2 unless every material is a Reptile/Dinosaur monster card (e.g. 2 Divine Serpent Apophis).',
  activate: (ctx) => { detachCost(ctx, larsCost(ctx.s, ctx.card)); const t = targetFrom(ctx, allFieldCards(ctx.s, other(ctx.player)).filter((x) => x.faceUp).map((x) => x.uid), 'Target 1 face-up card your opponent controls'); rememberTarget(ctx, t); ctx.data.target = t; },
  resolve: (ctx) => { const t = ctx.data.target as string; if (sameTarget(ctx, t) && ctx.s.cards[t].faceUp) negateCardEffects(ctx, t, 'turn'); },
};
registerContinuous([{ id: 'lars-untargetable', cardId: 'evolzar-lars', where: 'monsterZone', label: 'While it has material, your opponent cannot target it with monster effects',
  cannotBeTargeted: (_s, self, t, src) => t.uid === self.uid && self.materials.length > 0 && src.player !== self.controller && !!src.monsterEffect }]);

// ---------------------------------------------------------------- Super Starslayer TY-PHON - Sky Crisis
const TYPHON = 'super-starslayer-ty-phon-sky-crisis';
registerProcedure([{
  id: 'typhon-alt', cardId: TYPHON, label: 'Xyz Summon using your highest-ATK monster (opponent Special Summoned 2+ from the Extra Deck this turn or last turn)', from: ['extra'], kind: 'xyz',
  condition: (s, p) => {
    const f = s.players[other(p)].flags.extraDeckSummonsByTurn;
    return ((f[s.turn] ?? 0) >= 2 || (f[s.turn - 1] ?? 0) >= 2) && faceUpMonsters(s, p).length > 0;
  },
  perform: (ctx) => {
    const s = ctx.s; const mons = faceUpMonsters(s, ctx.player);
    const hi = Math.max(...mons.map((m) => currentAtk(s, m.uid)));
    const tied = mons.filter((m) => currentAtk(s, m.uid) === hi).map((m) => m.uid);
    const m = tied.length === 1 ? tied[0] : ctx.choose<string>('Use which monster (highest ATK)?', opts(s, tied));
    const zone = { ...s.cards[m].loc };
    const transferred = s.cards[m].materials.slice();
    s.cards[m].materials = [];
    attachMaterials(s, ctx.card.uid, [m]);
    for (const t of transferred) { s.cards[t].loc = { zone: 'mmz', index: -1 }; ctx.card.materials.push(t); }
    s.players[ctx.player].flags.noSummonTurn = s.turn;
    return { zone, materials: [m] };
  },
}]);
const typhonBounce: EffectDef = {
  id: 'typhon-bounce', cardId: TYPHON, label: 'Detach 1: return 1 monster from the field to the hand', kind: 'ignition', from: ['field'], opt: 'soft', tags: ['bounce'], speed: 1,
  condition: (s, c) => c.materials.length > 0 && faceUpMonsters(s, 0).length + faceUpMonsters(s, 1).length + fieldMonsters(s, 0).length + fieldMonsters(s, 1).length > 0,
  activate: (ctx) => { detachCost(ctx, 1); },
  resolve: (ctx) => {
    const cands = [...fieldMonsters(ctx.s, 0), ...fieldMonsters(ctx.s, 1)].map((m) => m.uid);
    if (!cands.length) return;
    const u = ctx.choose<string>('Return 1 monster from the field to the hand', opts(ctx.s, cands));
    if (canAffect(ctx, u)) toHand(ctx.s, u);
  },
};
registerContinuous([{ id: 'typhon-3000', cardId: TYPHON, where: 'monsterZone', label: 'While this Xyz Summoned monster is on the field, neither player can activate the effects of monsters with 3000 or more ATK',
  active: (_s, self) => self.summonKind === 'xyz',
  forbidActivation: (s, _self, _p, c, eff) => {
    if (!isMonsterEffect(c.cardId, eff)) return null;
    const atk = inMonsterZone(c) && c.faceUp ? currentAtk(s, c.uid) : getCard(c.cardId).atk ?? 0;
    return atk >= 3000 ? 'Super Starslayer TY-PHON: monsters with 3000 or more ATK cannot activate their effects' : null;
  } }]);
registerXyz(TYPHON, { text: '2 Level 12 monsters', min: 2, max: 2, level: 12 });

// ---------------------------------------------------------------- Time Thief Redoer
const redoer: EffectDef[] = [
  {
    id: 'redoer-standby', cardId: 'time-thief-redoer', label: 'Standby Phase: attach the top card of your opponent\'s Deck to this card', kind: 'trigger', from: ['field'], opt: 'soft', tags: [], speed: 1,
    trigger: (ev) => ev.t === 'phase' && ev.phase === 'standby',
    condition: (s, _c, p) => s.players[other(p)].deck.length > 0,
    resolve: (ctx) => { const u = ctx.s.players[other(ctx.player)].deck[0]; if (u && inMonsterZone(ctx.card)) attachMaterials(ctx.s, ctx.card.uid, [u]); },
  },
  {
    id: 'redoer-quick', cardId: 'time-thief-redoer', label: 'Detach up to 3 different types of materials — Monster: banish this until the End Phase; Spell: draw 1; Trap: put 1 face-up card your opponent controls on top of the Deck', kind: 'quick', from: ['field'], opt: 'hard', tags: [], speed: 2,
    condition: (_s, c) => c.materials.length > 0,
    activate: (ctx) => {
      const byType: Record<string, string> = {};
      for (const u of ctx.card.materials) { const t = getCard(ctx.s.cards[u].cardId).cardType; if (!byType[t]) byType[t] = u; }
      const picks = ctx.chooseMany<string>('Detach up to 3 materials of different types', Object.values(byType).map((u) => ({ label: `${data(ctx.s, u).name} (${getCard(ctx.s.cards[u].cardId).cardType})`, value: u, uid: u })), 1, 3);
      ctx.data.types = picks.map((u) => getCard(ctx.s.cards[u].cardId).cardType);
      detach(ctx.s, ctx.card.uid, picks.length, picks);
    },
    resolve: (ctx) => {
      const types = ctx.data.types as string[];
      if (types.includes('monster') && isOnField(ctx.card)) { const pos = ctx.card.position ?? 'attack'; banish(ctx.s, ctx.card.uid, { byPlayer: ctx.player }); if (ctx.s.cards[ctx.card.uid].loc.zone === 'banished') ctx.s.delayed.push({ kind: 'returnBanished', uid: ctx.card.uid, position: pos }); }
      if (types.includes('spell') && !ctx.s.players[ctx.player].flags.noEffectDraw) draw(ctx.s, ctx.player, 1);
      if (types.includes('trap')) {
        const cands = allFieldCards(ctx.s, other(ctx.player)).filter((c) => c.faceUp).map((c) => c.uid);
        if (cands.length) { const u = ctx.choose<string>('Place 1 face-up card your opponent controls on the top of the Deck', opts(ctx.s, cands)); if (canAffect(ctx, u)) toDeck(ctx.s, u, true); }
      }
    },
  },
];

// ---------------------------------------------------------------- Ancient Fairy Life Dragon
const afld: EffectDef = {
  id: 'afld-draw', cardId: 'ancient-fairy-life-dragon', label: 'Synchro Summoned: draw 1 card (or, with "World of Spirits" on the field, add a LIGHT Beast/Plant/Fairy or "Eternal Sunshine")', kind: 'trigger', from: ['field'], opt: 'hard', tags: (ctx) => (ctx.data.spirits ? ['search'] : ['draw']), speed: 1,
  trigger: (ev, c) => ev.t === 'summon' && ev.uid === c.uid && ev.kind === 'synchro',
  activate: (ctx) => { ctx.data.spirits = controlsNamed(ctx.s, 0, 'World of Spirits') || controlsNamed(ctx.s, 1, 'World of Spirits'); },
  resolve: (ctx) => {
    if (ctx.data.spirits) { addFromDeck(ctx, (d) => (d.cardType === 'monster' && d.attribute === 'LIGHT' && ['Beast', 'Plant', 'Fairy'].includes(d.monsterType ?? '')) || d.name === 'Eternal Sunshine', 'Add 1 LIGHT Beast/Plant/Fairy monster or "Eternal Sunshine"'); return; }
    if (!ctx.s.players[ctx.player].flags.noEffectDraw) draw(ctx.s, ctx.player, 1);
  },
};

// ---------------------------------------------------------------- Cross-Sheep
const crossSheep: EffectDef = {
  id: 'cross-sheep-trigger', cardId: 'cross-sheep', label: 'A monster is Special Summoned to a zone this points to: apply effects by the card types it points to', kind: 'trigger', from: ['field'], opt: 'hard', tags: [], speed: 1,
  trigger: (ev, c, s) => ev.t === 'summon' && ev.kind !== 'normal' && ev.kind !== 'tribute' && ev.player === c.controller && pointedZones(s, c.uid).some((z) => z.zone === ev.zone.zone && z.index === ev.zone.index),
  resolve: (ctx) => {
    const s = ctx.s;
    const pointed = pointedZones(s, ctx.card.uid).map((z) => zoneOccupant(s, ctx.player, z)).filter((u): u is string => !!u).map((u) => getCard(s.cards[u].cardId));
    const kinds = new Set(pointed.map((d) => d.monsterKind));
    if (kinds.has('ritual') && !s.players[ctx.player].flags.noEffectDraw) { draw(s, ctx.player, 2); const hand = s.players[ctx.player].hand.slice(); const d2 = ctx.chooseMany<string>('Discard 2 cards', opts(s, hand), Math.min(2, hand.length), Math.min(2, hand.length)); for (const u of d2) toGY(s, u, { byEffect: true, byPlayer: ctx.player }); }
    if (kinds.has('fusion')) { const cands = listCards(s, ctx.player, 'gy', (d) => d.cardType === 'monster' && (d.level ?? 99) <= 4 && d.monsterKind !== 'xyz' && d.monsterKind !== 'link'); if (cands.length) { const u = ctx.choose<string | null>('Special Summon 1 Level 4 or lower monster from your GY', [...opts(s, cands), { label: 'Skip', value: null }]); if (u) specialSummon(ctx, u, { choosePosition: true }); } }
    if (kinds.has('synchro')) for (const m of faceUpMonsters(s, ctx.player)) m.permAtkMod = (m.permAtkMod ?? 0) + 700;
    if (kinds.has('xyz')) for (const m of faceUpMonsters(s, other(ctx.player))) if (canAffect(ctx, m.uid)) m.permAtkMod = (m.permAtkMod ?? 0) - 700;
  },
};

// ---------------------------------------------------------------- Number 60: Dugares
const dugares: EffectDef = {
  id: 'dugares-effect', cardId: 'number-60-dugares-the-timeless', label: 'Detach 2: draw 2 discard 1 / revive 1 in Defense / double 1 monster\'s ATK (skipping a later phase)', kind: 'ignition', from: ['field'], opt: 'hard', tags: (ctx) => (ctx.data.mode === 'draw' ? ['draw'] : ctx.data.mode === 'revive' ? ['specialSummon', 'ssFromGY'] : []), speed: 1,
  condition: (_s, c) => c.materials.length >= 2,
  activate: (ctx) => { detachCost(ctx, 2); ctx.data.mode = ctx.choose<string>('Activate 1 of these effects', [{ label: 'Skip your next Draw Phase; draw 2, then discard 1', value: 'draw' }, { label: 'Skip your next Main Phase 1; Special Summon 1 monster from your GY in Defense Position', value: 'revive' }, { label: 'Skip your next Battle Phase; double the ATK of 1 monster you control this turn', value: 'double' }]); },
  resolve: (ctx) => {
    const s = ctx.s; const p = s.players[ctx.player];
    if (ctx.data.mode === 'draw') { p.flags.skipNextDraw = true; if (!p.flags.noEffectDraw) draw(s, ctx.player, 2); const hand = p.hand.slice(); if (hand.length) { const d = ctx.choose<string>('Discard 1 card', opts(s, hand)); toGY(s, d, { byEffect: true, byPlayer: ctx.player }); } }
    else if (ctx.data.mode === 'revive') { const cands = listCards(s, ctx.player, 'gy', (d) => d.cardType === 'monster'); if (cands.length) { const u = ctx.choose<string>('Special Summon 1 monster from your GY in Defense Position', opts(s, cands)); specialSummon(ctx, u, { position: 'defense' }); } log(s, 'Your next Main Phase 1 is skipped (not enforced: flagged)'); }
    else { const mine = faceUpMonsters(s, ctx.player).map((m) => m.uid); if (mine.length) { const t = ctx.choose<string>('Double the ATK of 1 monster you control', opts(s, mine)); s.cards[t].atkMod += currentAtk(s, t); } log(s, 'Your next Battle Phase is skipped (not enforced: flagged)'); }
  },
};

register([...sp, masquerena, linkSpider, lambda, ...rabbit, bagooska, lars, typhonBounce, ...redoer, afld, crossSheep, dugares]);
setSupport('sp-little-knight', 'full');
setSupport('ip-masquerena', 'full', 'The Link Summon happens right after the effect resolves: negatable by Summon negation when the effect was Chain Link 1 (RULES_SCOPE §4).');
setSupport('link-spider', 'full');
setSupport('psy-framelord-lambda', 'partial', 'The End Phase search picks the first "PSY-Frame" card in the Deck.');
setSupport('silhouhatte-rabbit', 'full');
setSupport('number-41-bagooska-the-terribly-tired-tapir', 'full');
setSupport('evolzar-lars', 'full', 'Judge call: Trap Monsters attached as material count as Trap Cards, not Reptiles.');
setSupport(TYPHON, 'full', 'Alternative Xyz procedure, 3000+ ATK lock, bounce. The "your choice if tied" choice is offered.');
setSupport('time-thief-redoer', 'full');
setSupport('ancient-fairy-life-dragon', 'partial', 'The "Ancient Fairy Dragon can attack in Defense Position" clause is not simulated (no such card in the lists).');
setSupport('cross-sheep', 'full');
setSupport('number-60-dugares-the-timeless', 'partial', 'The skipped phase is not enforced.');

// ---------------------------------------------------------------- The Winged Dragon of Ra - Sphere Mode (Tribute permissions showcase)
const RA = 'the-winged-dragon-of-ra-sphere-mode';
registerTributeRule(RA, {
  count: 3, from: 'either', noSet: true,
  check: (s, uids) => new Set(uids.map((u) => s.cards[u].controller)).size === 1,
  fieldFor: (s, _p, uids) => s.cards[uids[0]].controller,
});
registerSummonCondition(RA, (_s, _p, _id, kind) => (kind !== 'normal' && kind !== 'tribute' ? 'The Winged Dragon of Ra - Sphere Mode cannot be Special Summoned' : null));
registerContinuous([{ id: 'ra-sphere-untargetable', cardId: RA, where: 'monsterZone', label: 'Your opponent cannot target this card for attacks or by card effects', cannotBeTargeted: (_s, self, t, src) => t.uid === self.uid && src.player !== self.controller }]);
setSupport(RA, 'partial', 'Tribute Summon from either side (3 Tributes from one side, Summoned to that side), "cannot be Special Summoned" and untargetable are implemented; it can still be attacked, it does not return to its owner in the End Phase of the next turn, and its Tribute effect is not simulated.');

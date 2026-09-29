/**
 * M1 — Dark Magician package and Branded tech: Magicians' Souls, Dark Magician of Destruction, The Fallen & The
 * Virtuous, Albion the Branded Dragon, Ecclesia and the Dark Dragon.
 */
import { getCard, mentions } from '../../../../cards';
import { register, setSupport, IllegalChoice, type EffectDef } from '../../types';
import { targetFrom, opts, listCards, uniqueByCard, addFromDeck, hasTarget, destroyBy, faceUpCardsOnField, setCard } from '../../helpers';
import { rememberTarget, sameTarget } from '../../generic/handtraps';
import { registerContinuous, registerSummonCondition, summonForbidden } from '../../../continuous';
import { registerProcedure, registerFusion, registerSynchro, performFusionSummon, fusionCandidates, type FusionOptions } from '../../../summon';
import { specialSummon } from '../../../commands';
import {
  log, toGY, toHand, toDeck, banish, shuffleDeck, allFieldCards, faceUpMonsters, freeMainZones, freeSpellTrapZones, levelOf, hasLevel,
  attributeOf, raceOf, currentName, draw, fieldSpellTraps, isTunerNow, inMonsterZone,
} from '../../../state';
import type { GameState, PlayerId } from '../../../types';
import { ID, E, T, cd, isSpecialKind, isBranded, spellActivatedThisTurn, claimed } from './common';

// ---------------------------------------------------------------- Magicians' Souls
const soulsSpellTraps = (s: GameState, p: PlayerId) => [...s.players[p].hand.filter((u) => cd(s, u).cardType !== 'monster'), ...fieldSpellTraps(s, p).map((c) => c.uid)];
const highSpellcasters = (s: GameState, p: PlayerId) => uniqueByCard(s, listCards(s, p, 'deck', (d) => d.cardType === 'monster' && d.monsterType === 'Spellcaster' && (d.level ?? 0) >= 6 && d.monsterKind !== 'xyz' && d.monsterKind !== 'link'));
const DM_NAMES = ['Dark Magician', 'Dark Magician Girl'];
const souls: EffectDef[] = [
  {
    id: E.soulsDraw, cardId: ID.SOULS, label: 'Send up to 2 Spells/Traps from your hand and/or field to the GY (cost); draw that many cards', kind: 'ignition', from: ['field'], opt: 'hard', tags: ['draw'], speed: 1,
    condition: (s, _c, p) => !s.players[p].flags.noEffectDraw && soulsSpellTraps(s, p).length > 0,
    activate: (ctx) => {
      const s = ctx.s;
      const pool = soulsSpellTraps(s, ctx.player);
      const picks = ctx.chooseMany<string>(T.soulsDrawCost, opts(s, pool, (u) => ({ group: s.cards[u].loc.zone === 'hand' ? 'hand' : 'field' })), 1, Math.min(2, pool.length));
      for (const u of picks) toGY(s, u, { byPlayer: ctx.player });
      ctx.data.n = picks.length;
    },
    resolve: (ctx) => { draw(ctx.s, ctx.player, ctx.data.n as number); },
  },
  {
    id: E.soulsSummon, cardId: ID.SOULS, label: 'In hand: send 1 Level 6+ Spellcaster from your Deck to the GY (cost), then Special Summon this card, or send it to the GY and Special Summon "Dark Magician"/"Dark Magician Girl" from your GY', kind: 'ignition', from: ['hand'], opt: 'hard',
    tags: (ctx) => (ctx.data.mode === 'self' ? ['specialSummon'] : ['specialSummon', 'ssFromGY']), speed: 1,
    condition: (s, _c, p) => highSpellcasters(s, p).length > 0,
    rule: 'Sending the Spellcaster from the Deck is the cost (it fuels Black Chaos\'s cost from the GY).',
    activate: (ctx) => {
      const s = ctx.s;
      const u = ctx.choose<string>(T.soulsCost, opts(s, highSpellcasters(s, ctx.player)));
      toGY(s, u, { byPlayer: ctx.player });
      log(s, `Sent ${cd(s, u).name} from the Deck to the GY (cost)`);
      const modes: { label: string; value: string }[] = [];
      if (freeMainZones(s, ctx.player).length) modes.push({ label: 'Special Summon this card', value: 'self' });
      modes.push({ label: 'Send this card to the GY, then you can Special Summon 1 "Dark Magician" or "Dark Magician Girl" from your GY', value: 'dm' });
      ctx.data.mode = ctx.choose<string>(T.soulsMode, modes);
    },
    resolve: (ctx) => {
      const s = ctx.s;
      if (ctx.card.loc.zone !== 'hand') return;
      if (ctx.data.mode === 'self') { specialSummon(ctx, ctx.card.uid, { choosePosition: true }); return; }
      toGY(s, ctx.card.uid, { byEffect: true, byPlayer: ctx.player });
      const cands = uniqueByCard(s, s.players[ctx.player].gy.filter((u) => cd(s, u).cardType === 'monster' && DM_NAMES.includes(currentName(s, u)) && !summonForbidden(s, ctx.player, s.cards[u].cardId, 'special', true)));
      if (!cands.length || !freeMainZones(s, ctx.player).length) return;
      const u = ctx.choose<string | null>(T.soulsDM, [...opts(s, cands), { label: 'Do not Summon', value: null }]);
      if (u) specialSummon(ctx, u, {});
    },
  },
];

// ---------------------------------------------------------------- Dark Magician of Destruction
const dmodCost = (s: GameState, p: PlayerId) => faceUpMonsters(s, p).filter((m) => hasLevel(s, m.uid) && levelOf(s, m.uid) >= 6 && attributeOf(s, m.uid) === 'DARK' && raceOf(s, m.uid) === 'Spellcaster').map((m) => m.uid);
registerProcedure([{
  id: E.dmodProc, cardId: ID.DMOD, label: 'Special Summon from your Extra Deck (a Spell Card or effect was activated this turn) by banishing 1 Level 6+ DARK Spellcaster you control as material', from: ['extra'], kind: 'special', oncePerTurn: true,
  condition: (s, p) => spellActivatedThisTurn(s) && dmodCost(s, p).length > 0,
  perform: (ctx) => {
    const s = ctx.s;
    const u = ctx.choose<string>(T.dmodCost, opts(s, dmodCost(s, ctx.player)));
    banish(s, u, { byPlayer: ctx.player });
    if (s.cards[u].loc.zone !== 'banished') throw new IllegalChoice('That monster cannot be banished');
    return { materials: [u] };
  },
}]);
registerSummonCondition(ID.DMOD, (_s, _p, _id, kind, byEffect) => (byEffect && kind !== 'fusion' ? 'Dark Magician of Destruction must be Fusion Summoned or Special Summoned by its own procedure' : null));
registerFusion(ID.DMOD, { text: '"Dark Magician" + 1 LIGHT or DARK monster', min: 2, max: 2, check: (s, [a, b]) => {
  const dm = (u: string) => currentName(s, u) === 'Dark Magician';
  const ld = (u: string) => attributeOf(s, u) === 'LIGHT' || attributeOf(s, u) === 'DARK';
  return (dm(a) && ld(b)) || (dm(b) && ld(a));
} });
registerContinuous([
  { id: 'm1-dmod-name-field', cardId: ID.DMOD, where: 'field', label: 'This card\'s name becomes "Dark Magician" while on the field or in the GY', nameOf: () => 'Dark Magician' },
  { id: 'm1-dmod-name-gy', cardId: ID.DMOD, where: 'gy', label: 'This card\'s name becomes "Dark Magician" while on the field or in the GY', nameOf: () => 'Dark Magician' },
]);
const dmodFilter = (d: ReturnType<typeof getCard>) => d.name === 'Dark Magician' || mentions(d, 'Dark Magician');
const dmod: EffectDef = {
  id: E.dmodSearch, cardId: ID.DMOD, label: 'Special Summoned: add 1 "Dark Magician" or 1 card that mentions it from your Deck', kind: 'trigger', from: ['field'], opt: 'none', tags: ['search'], speed: 1,
  trigger: (ev, c) => ev.t === 'summon' && ev.uid === c.uid && isSpecialKind(ev.kind),
  condition: (s, _c, p) => listCards(s, p, 'deck', dmodFilter).length > 0,
  rule: 'Its Special Summon from the Extra Deck is its own procedure (no Chain): Bottomless Trap Hole / Torrential Tribute answer it once it succeeds. The add is a search.',
  resolve: (ctx) => { addFromDeck(ctx, dmodFilter, T.dmodAdd); },
};

// ---------------------------------------------------------------- The Fallen & The Virtuous
const albazMentioners = (s: GameState, p: PlayerId) => uniqueByCard(s, s.players[p].extra.filter((u) => { const c = s.cards[u]; const d = getCard(c.cardId); return !c.faceUp && d.cardType === 'monster' && mentions(d, 'Fallen of Albaz'); }));
const fvFaceUp = (s: GameState, self: string) => faceUpCardsOnField(s).filter((u) => u !== self);
const hasEcclesia = (s: GameState, p: PlayerId) => [...faceUpMonsters(s, p).map((m) => m.uid), ...s.players[p].gy].some((u) => cd(s, u).cardType === 'monster' && cd(s, u).name.includes('Ecclesia'));
const fvRevivable = (s: GameState, p: PlayerId) => [...s.players[0].gy, ...s.players[1].gy].filter((u) => cd(s, u).cardType === 'monster' && !summonForbidden(s, p, s.cards[u].cardId, 'special', true));
const fv: EffectDef = {
  id: E.fv, cardId: ID.FV, label: 'Send 1 monster that mentions "Fallen of Albaz" from your Extra Deck to the GY, then target 1 face-up card on the field; destroy it (or, with an "Ecclesia" monster in your field/GY: Special Summon 1 monster from either GY)', kind: 'spell', from: ['hand', 'set'], opt: 'none', oncePerTurnCard: true,
  tags: (ctx) => (ctx.data.mode === 'destroy' ? ['destroy'] : ['specialSummon', 'ssFromGY']), speed: 2,
  condition: (s, c, p) => (albazMentioners(s, p).length > 0 && hasTarget(s, p, c.uid, fvFaceUp(s, c.uid))) || (hasEcclesia(s, p) && freeMainZones(s, p).length > 0 && hasTarget(s, p, c.uid, fvRevivable(s, p))),
  rule: 'Quick-Play Spell: from the hand only on its controller\'s own turn; Set, it can be used on your turn from the turn after. Sending Albion from the Extra Deck is the cost. It targets a FACE-UP card: a Set card is safe from it.',
  activate: (ctx) => {
    const s = ctx.s;
    const modes: { label: string; value: string }[] = [];
    if (albazMentioners(s, ctx.player).length && hasTarget(s, ctx.player, ctx.card.uid, fvFaceUp(s, ctx.card.uid))) modes.push({ label: 'Send 1 monster that mentions "Fallen of Albaz" from your Extra Deck to the GY, then destroy 1 face-up card', value: 'destroy' });
    if (hasEcclesia(s, ctx.player) && freeMainZones(s, ctx.player).length && hasTarget(s, ctx.player, ctx.card.uid, fvRevivable(s, ctx.player))) modes.push({ label: 'Special Summon 1 monster from either GY to your field', value: 'revive' });
    ctx.data.mode = ctx.choose<string>(T.fvMode, modes);
    if (ctx.data.mode === 'destroy') {
      const u = ctx.choose<string>(T.fvCost, opts(s, albazMentioners(s, ctx.player)));
      toGY(s, u, { byPlayer: ctx.player });
      log(s, `Sent ${cd(s, u).name} from the Extra Deck to the GY (cost)`);
      const t = targetFrom(ctx, fvFaceUp(s, ctx.card.uid), T.fvTarget);
      rememberTarget(ctx, t); ctx.data.target = t;
    } else {
      const t = targetFrom(ctx, fvRevivable(s, ctx.player), T.fvRevive);
      ctx.data.target = t;
    }
  },
  resolve: (ctx) => {
    const t = ctx.data.target as string;
    if (ctx.data.mode === 'destroy') { if (sameTarget(ctx, t)) destroyBy(ctx, t); return; }
    if (ctx.s.cards[t]?.loc.zone === 'gy' && freeMainZones(ctx.s, ctx.player).length) specialSummon(ctx, t, {});
  },
};

// ---------------------------------------------------------------- Albion the Branded Dragon
if (!claimed(ID.ALBION)) registerFusion(ID.ALBION, { text: '"Fallen of Albaz" + 1 LIGHT monster', min: 2, max: 2, check: (s, [a, b]) => {
  const albaz = (u: string) => currentName(s, u) === 'Fallen of Albaz';
  const light = (u: string) => attributeOf(s, u) === 'LIGHT';
  return (albaz(a) && light(b)) || (albaz(b) && light(a));
} });
const albionFusionOpts = (effectCard: string): FusionOptions => ({ sources: { hand: true, field: true, gy: true }, mode: 'banish', filter: (d) => d.id !== ID.ALBION && (d.level ?? 99) <= 8, effectCard, label: 'Albion the Branded Dragon' });
const brandedSpellTraps = (s: GameState, p: PlayerId) => uniqueByCard(s, listCards(s, p, 'deck', (d) => d.cardType !== 'monster' && isBranded(d)));
const albion: EffectDef[] = [
  {
    id: E.albionFusion, cardId: ID.ALBION, label: 'Fusion Summoned: Fusion Summon 1 Level 8 or lower Fusion Monster (not Albion) by banishing its materials from your hand, field and/or GY', kind: 'trigger', from: ['field'], opt: 'hard', tags: ['specialSummon', 'fusionSummon'], speed: 1,
    trigger: (ev, c) => ev.t === 'summon' && ev.uid === c.uid && ev.kind === 'fusion',
    condition: (s, c, p) => fusionCandidates(s, p, albionFusionOpts(c.uid)).length > 0,
    resolve: (ctx) => { if (fusionCandidates(ctx.s, ctx.player, albionFusionOpts(ctx.card.uid)).length) performFusionSummon(ctx, albionFusionOpts(ctx.card.uid)); },
  },
  {
    id: E.albionBranded, cardId: ID.ALBION, label: 'End Phase, sent to the GY this turn: add to your hand or Set 1 "Branded" Spell/Trap from your Deck', kind: 'trigger', from: ['gy'], opt: 'hard', tags: ['search', 'setFromDeck'], speed: 1,
    trigger: (ev, c, s) => ev.t === 'phase' && ev.phase === 'end' && c.sentToGYTurn === s.turn,
    condition: (s, _c, p) => brandedSpellTraps(s, p).length > 0,
    rule: 'The Fallen & The Virtuous is always treated as a "Branded" card: sending Albion for F&V fetches the next F&V in the End Phase.',
    resolve: (ctx) => {
      const s = ctx.s;
      const cands = brandedSpellTraps(s, ctx.player);
      if (!cands.length) return;
      const u = ctx.choose<string>(T.albionBranded, opts(s, cands));
      const how: { label: string; value: string }[] = [];
      if (!s.players[ctx.player].flags.noAddFromDeck) how.push({ label: 'Add it to your hand', value: 'hand' });
      if (freeSpellTrapZones(s, ctx.player) > 0) how.push({ label: 'Set it', value: 'set' });
      if (!how.length) return;
      const h = ctx.choose<string>(T.albionHow, how);
      if (h === 'hand') { toHand(s, u); log(s, `Added ${cd(s, u).name} from the Deck to the hand`); } else setCard(ctx, u);
    },
  },
];

// ---------------------------------------------------------------- Ecclesia and the Dark Dragon
if (!claimed(ID.ECCLESIA)) registerSynchro(ID.ECCLESIA, { text: '1 Tuner + 1+ non-Tuners', tuner: (s, u) => isTunerNow(s, u), nonTuner: (s, u) => !isTunerNow(s, u), tuners: [1, 1], nonTuners: [1, 99] });
const ecclesiaSummonable = (s: GameState, p: PlayerId) => [...s.players[p].deck, ...s.players[p].gy].filter((u) => { const d = cd(s, u); return d.cardType === 'monster' && (d.name === 'Fallen of Albaz' || ((d.level ?? 99) <= 4 && mentions(d, 'Fallen of Albaz'))) && !summonForbidden(s, p, d.id, 'special', true); });
const lv8Fusions = (s: GameState, p: PlayerId) => [...s.players[p].gy, ...s.players[p].banished.filter((u) => s.cards[u].faceUp)].filter((u) => { const d = cd(s, u); return d.monsterKind === 'fusion' && d.level === 8; });
const fieldCardsAll = (s: GameState) => [...allFieldCards(s, 0), ...allFieldCards(s, 1)].map((c) => c.uid);
const ecclesia: EffectDef[] = [
  {
    id: E.ecclesiaSummon, cardId: ID.ECCLESIA, label: 'Main Phase (Quick Effect): banish this card until the End Phase; Special Summon 1 "Fallen of Albaz" or 1 Level 4 or lower monster that mentions it from your Deck or GY', kind: 'quick', from: ['field'], opt: 'hard', tags: ['specialSummon', 'ssFromDeck', 'ssFromGY'], speed: 2, phases: ['main1', 'main2'],
    condition: (s, _c, p) => ecclesiaSummonable(s, p).length > 0,
    resolve: (ctx) => {
      const s = ctx.s;
      if (!inMonsterZone(ctx.card) || !ctx.card.faceUp) return;
      const pos = ctx.card.position ?? 'attack';
      banish(s, ctx.card.uid, { byPlayer: ctx.player });
      if (s.cards[ctx.card.uid].loc.zone !== 'banished') return;
      s.delayed.push({ kind: 'returnBanished', uid: ctx.card.uid, position: pos });
      const cands = uniqueByCard(s, ecclesiaSummonable(s, ctx.player));
      if (!cands.length) return;
      const u = ctx.choose<string>(T.ecclesiaSummon, opts(s, cands, (x) => ({ group: s.cards[x].loc.zone })));
      specialSummon(ctx, u, {});
    },
  },
  {
    id: E.ecclesiaShuffle, cardId: ID.ECCLESIA, label: 'In the GY: target 1 Level 8 Fusion Monster in your GY/banishment and 1 card on the field; shuffle both and this card into the Deck', kind: 'ignition', from: ['gy'], opt: 'hard', tags: ['bounce'], speed: 1,
    condition: (s, c, p) => hasTarget(s, p, c.uid, lv8Fusions(s, p)) && hasTarget(s, p, c.uid, fieldCardsAll(s)),
    activate: (ctx) => {
      const f = targetFrom(ctx, lv8Fusions(ctx.s, ctx.player), T.ecclesiaTargets);
      ctx.data.fusion = f; ctx.data.fusionZone = ctx.s.cards[f].loc.zone;
      const t = targetFrom(ctx, fieldCardsAll(ctx.s), T.ecclesiaTargets);
      rememberTarget(ctx, t); ctx.data.target = t;
    },
    resolve: (ctx) => {
      const s = ctx.s;
      const f = ctx.data.fusion as string; const t = ctx.data.target as string;
      if (s.cards[f]?.loc.zone === ctx.data.fusionZone) toDeck(s, f);
      if (sameTarget(ctx, t)) toDeck(s, t);
      if (ctx.card.loc.zone === 'gy') toDeck(s, ctx.card.uid);
      shuffleDeck(s, 0); shuffleDeck(s, 1);
    },
  },
];

register([...souls, dmod]);
setSupport(ID.SOULS, 'full');
setSupport(ID.DMOD, 'full', 'Own procedure from the Extra Deck (needs a Spell Card or effect activated this turn), name becomes "Dark Magician" on the field/in the GY, search on Special Summon.');
if (!claimed(ID.FV)) { register([fv]); setSupport(ID.FV, 'full'); }
if (!claimed(ID.ALBION)) { register(albion); setSupport(ID.ALBION, 'full', 'In this list it is only Extra Deck fodder for The Fallen & The Virtuous (End Phase Branded add/Set).'); }
if (!claimed(ID.ECCLESIA)) { register(ecclesia); setSupport(ID.ECCLESIA, 'full', 'Its Quick Effect needs "Fallen of Albaz" support (none in this list); its GY shuffle is the relevant effect (after Zenna\'s sends it).'); }


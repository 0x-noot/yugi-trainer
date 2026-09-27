/**
 * M1 — Link toolbox (mostly going-second extensions): Relinquished Anima, Firewall Dragon, Accesscode Talker,
 * Selene, Queen of the Master Magicians, Zenna's Deceiving Doll Maidens, Charmer Quartet in Bloom, Dharc the Dark
 * Charmer, Gloomy, A Bao A Qu, the Lightless Shadow. (S:P Little Knight and Cross-Sheep are generic.)
 */
import { getCard } from '../../../../cards';
import { register, setSupport, type EffectDef } from '../../types';
import { targetFrom, opts, listCards, uniqueByCard, addFromDeck, hasTarget, destroyBy, canAffect, discard, targetable } from '../../helpers';
import { registerContinuous, summonForbidden } from '../../../continuous';
import { registerLink } from '../../../summon';
import { specialSummon } from '../../../commands';
import {
  log, other, toGY, toHand, toDeck, banish, allFieldCards, fieldMonsters, faceUpMonsters, freeMainZones, levelOf, hasLevel, isTokenCard,
  attributeOf, raceOf, pointedZones, zoneOccupant, sameLoc, draw, inMonsterZone, spellTrapsControlled,
} from '../../../state';
import { zoneLabel } from '../../../ctx';
import type { GameState, Location, PlayerId } from '../../../types';
import { ID, E, T, cd, claimed } from './common';

const freePointed = (s: GameState, uid: string, p: PlayerId): Location[] => pointedZones(s, uid).filter((z) => z.zone === 'mmz' && zoneOccupant(s, p, z) === null);
const gyMonsters = (s: GameState, p: PlayerId) => s.players[p].gy.filter((u) => cd(s, u).cardType === 'monster');

// ---------------------------------------------------------------- Relinquished Anima
registerLink(ID.ANIMA, { text: '1 Level 1 monster, except a Token', min: 1, max: 1, each: (s, u) => hasLevel(s, u) && levelOf(s, u) === 1 && !isTokenCard(s, u) });

// ---------------------------------------------------------------- Firewall Dragon
function colinked(s: GameState, uid: string): number {
  const c = s.cards[uid];
  const mine = pointedZones(s, uid);
  let n = 0;
  for (const m of faceUpMonsters(s, c.controller)) {
    if (m.uid === uid || getCard(m.cardId).monsterKind !== 'link') continue;
    if (mine.some((z) => sameLoc(z, m.loc)) && pointedZones(s, m.uid).some((z) => sameLoc(z, c.loc))) n++;
  }
  return n;
}
const bounceTargets = (s: GameState) => [...fieldMonsters(s, 0), ...fieldMonsters(s, 1)].map((m) => m.uid).concat(gyMonsters(s, 0), gyMonsters(s, 1));
const firewall: EffectDef = {
  id: E.firewallBounce, cardId: ID.FIREWALL, label: 'Once while face-up (Quick Effect): target monsters on the field/in the GYs up to the number of monsters co-linked to this card; return them to the hand', kind: 'quick', from: ['field'], opt: 'hard', tags: ['bounce'], speed: 2,
  condition: (s, c, p) => !c.mem?.firewallUsed && colinked(s, c.uid) > 0 && hasTarget(s, p, c.uid, bounceTargets(s).filter((u) => u !== c.uid)),
  activate: (ctx) => {
    const s = ctx.s;
    const pool = targetable(ctx, bounceTargets(s).filter((u) => u !== ctx.card.uid));
    const n = Math.min(colinked(s, ctx.card.uid), pool.length);
    const picks = ctx.chooseMany<string>(T.firewallTargets, opts(s, pool, (u) => ({ group: s.cards[u].loc.zone === 'gy' ? 'GY' : 'field' })), 1, n);
    ctx.link!.targets.push(...picks);
    for (const u of picks) { ctx.data[`zone:${u}`] = s.cards[u].loc.zone; ctx.data[`entry:${u}`] = s.cards[u].entryId; }
    ctx.card.mem = { ...(ctx.card.mem ?? {}), firewallUsed: true };
  },
  resolve: (ctx) => {
    for (const u of ctx.link!.targets) {
      const c = ctx.s.cards[u];
      if (!c || c.loc.zone !== ctx.data[`zone:${u}`]) continue;
      if (c.loc.zone !== 'gy' && (c.entryId !== ctx.data[`entry:${u}`] || !canAffect(ctx, u, true))) continue;
      toHand(ctx.s, u);
    }
  },
};

// ---------------------------------------------------------------- Accesscode Talker
registerContinuous([{
  id: 'm1-access-no-response', cardId: ID.ACCESS, where: 'monsterZone', label: 'Your opponent cannot activate cards or effects in response to this card\'s effect activations',
  forbidActivation: (s, self, player) => { const l = s.chain[s.chain.length - 1]; return l && l.uid === self.uid && player !== self.controller ? 'Accesscode Talker: you cannot respond to its effects' : null; },
}]);
const accessMaterials = (s: GameState, c: { summonMaterials?: string[]; owner: PlayerId }) => s.players[c.owner].gy.filter((u) => cd(s, u).monsterKind === 'link' && (c.summonMaterials ?? []).includes(s.cards[u].cardId) && s.cards[u].sentToGYTurn === s.turn);
const accessCost = (s: GameState, p: PlayerId) => {
  const used = (s.players[p].flags.turnMem.accessAttrs as string[] | undefined) ?? [];
  return [...faceUpMonsters(s, p).map((m) => m.uid), ...s.players[p].gy].filter((u) => cd(s, u).monsterKind === 'link' && !used.includes(attributeOf(s, u) ?? ''));
};
const access: EffectDef[] = [
  {
    id: E.accessAtk, cardId: ID.ACCESS, label: 'Link Summoned: target 1 Link Monster used as its material; gain ATK equal to its Link Rating x 1000', kind: 'trigger', from: ['field'], opt: 'none', tags: [], speed: 1,
    trigger: (ev, c) => ev.t === 'summon' && ev.uid === c.uid && ev.kind === 'link',
    condition: (s, c, p) => hasTarget(s, p, c.uid, accessMaterials(s, c)),
    activate: (ctx) => { ctx.data.target = targetFrom(ctx, accessMaterials(ctx.s, ctx.card), T.accessAtk); },
    resolve: (ctx) => {
      const t = ctx.data.target as string;
      if (ctx.s.cards[t]?.loc.zone !== 'gy' || !inMonsterZone(ctx.card)) return;
      const gain = (cd(ctx.s, t).linkRating ?? 0) * 1000;
      ctx.card.permAtkMod = (ctx.card.permAtkMod ?? 0) + gain;
      log(ctx.s, `Accesscode Talker gains ${gain} ATK`);
    },
  },
  {
    id: E.accessDestroy, cardId: ID.ACCESS, label: 'Banish 1 Link Monster from your field or GY (cost); destroy 1 card your opponent controls (not again with that Attribute this turn)', kind: 'ignition', from: ['field'], opt: 'none', tags: ['destroy'], speed: 1,
    condition: (s, _c, p) => accessCost(s, p).length > 0 && allFieldCards(s, other(p)).length > 0,
    activate: (ctx) => {
      const s = ctx.s;
      const u = ctx.choose<string>(T.accessCost, opts(s, accessCost(s, ctx.player), (x) => ({ group: s.cards[x].loc.zone === 'gy' ? 'GY' : 'field' })));
      const attr = attributeOf(s, u) ?? '';
      banish(s, u, { byPlayer: ctx.player });
      const f = s.players[ctx.player].flags.turnMem;
      f.accessAttrs = [...((f.accessAttrs as string[] | undefined) ?? []), attr];
    },
    resolve: (ctx) => {
      const cands = allFieldCards(ctx.s, other(ctx.player)).map((c) => c.uid);
      if (!cands.length) return;
      const u = ctx.choose<string>(T.accessDestroy, opts(ctx.s, cands));
      destroyBy(ctx, u);
    },
  },
];

// ---------------------------------------------------------------- Selene, Queen of the Master Magicians
registerLink(ID.SELENE, { text: '2+ monsters, including a Spellcaster monster', min: 2, max: 3, check: (s, uids) => uids.some((u) => raceOf(s, u) === 'Spellcaster') });
const seleneCands = (s: GameState, p: PlayerId) => [...s.players[p].hand, ...s.players[p].gy].filter((u) => { const d = cd(s, u); return d.cardType === 'monster' && d.monsterType === 'Spellcaster' && !summonForbidden(s, p, d.id, 'special', true); });
const selene: EffectDef[] = [
  {
    id: E.seleneCounters, cardId: ID.SELENE, label: 'Link Summoned: place Spell Counters on this card equal to the number of Spells on the field and in the GYs', kind: 'trigger', from: ['field'], opt: 'none', tags: [], speed: 1, mandatory: true,
    trigger: (ev, c) => ev.t === 'summon' && ev.uid === c.uid && ev.kind === 'link',
    resolve: (ctx) => {
      const s = ctx.s;
      const n = [0, 1].reduce((a, p) => a + spellTrapsControlled(s, p as PlayerId).filter((c) => c.faceUp && getCard(c.cardId).cardType === 'spell').length + s.players[p as PlayerId].gy.filter((u) => cd(s, u).cardType === 'spell').length, 0);
      if (!inMonsterZone(ctx.card)) return;
      ctx.card.mem = { ...(ctx.card.mem ?? {}), spellCounters: n };
      log(s, `Selene: ${n} Spell Counter(s)`);
    },
  },
  {
    id: E.seleneSummon, cardId: ID.SELENE, label: 'Main Phase (Quick Effect): remove 3 Spell Counters; Special Summon 1 Spellcaster from your hand or GY in Defense Position to a zone this card points to', kind: 'quick', from: ['field'], opt: 'soft', tags: ['specialSummon', 'ssFromGY'], speed: 2, phases: ['main1', 'main2'],
    condition: (s, c, p) => Number(c.mem?.spellCounters ?? 0) >= 3 && freePointed(s, c.uid, p).length > 0 && seleneCands(s, p).length > 0,
    activate: (ctx) => { ctx.card.mem = { ...(ctx.card.mem ?? {}), spellCounters: Number(ctx.card.mem?.spellCounters ?? 0) - 3 }; },
    resolve: (ctx) => {
      const s = ctx.s;
      const zones = freePointed(s, ctx.card.uid, ctx.player);
      const cands = uniqueByCard(s, seleneCands(s, ctx.player));
      if (!zones.length || !cands.length) return;
      const u = ctx.choose<string>(T.seleneSummon, opts(s, cands, (x) => ({ group: s.cards[x].loc.zone })));
      const zone = zones.length === 1 ? zones[0] : ctx.choose<Location>(T.seleneZone, zones.map((z) => ({ label: zoneLabel(z), value: z })));
      specialSummon(ctx, u, { zone, position: 'defense' });
    },
  },
];

// ---------------------------------------------------------------- Zenna's Deceiving Doll Maidens
const zennaSendable = (s: GameState, p: PlayerId) => [
  ...uniqueByCard(s, s.players[p].deck.filter((u) => cd(s, u).cardType === 'monster')),
  ...uniqueByCard(s, s.players[p].extra.filter((u) => !s.cards[u].faceUp)),
];
/** First Standby Phase of the owner strictly after the turn it was sent from the field to the GY. */
function zennaReturnTurn(s: GameState, uid: string): number | null {
  const c = s.cards[uid];
  if (c.loc.zone !== 'gy' || c.sentToGYTurn === undefined) return null;
  let sentFromField = false;
  for (let i = s.events.length - 1; i >= 0; i--) { const e = s.events[i]; if (e.t === 'toGY' && e.uid === uid) { sentFromField = e.fromField; break; } }
  if (!sentFromField) return null;
  const ownerTurnParity = s.turnPlayer === c.owner ? s.turn % 2 : (s.turn + 1) % 2;
  let t = c.sentToGYTurn + 1;
  while (t % 2 !== ownerTurnParity) t++;
  return t;
}
const zenna: EffectDef[] = [
  {
    id: E.zennaSend, cardId: ID.ZENNA, label: 'Link Summoned: send 1 monster from your Deck to the GY (or from your Extra Deck, if all its materials were monsters you controlled)', kind: 'trigger', from: ['field'], opt: 'hard', tags: ['sendDeckToGY'], speed: 1,
    trigger: (ev, c) => ev.t === 'summon' && ev.uid === c.uid && ev.kind === 'link',
    condition: (s, _c, p) => zennaSendable(s, p).length > 0,
    resolve: (ctx) => {
      const s = ctx.s;
      const cands = zennaSendable(s, ctx.player);
      if (!cands.length) return;
      const u = ctx.choose<string>(T.zennaSend, opts(s, cands, (x) => ({ group: s.cards[x].loc.zone === 'extra' ? 'Extra Deck' : 'Deck' })));
      toGY(s, u, { byEffect: true, byPlayer: ctx.player, effectCard: ctx.card.uid });
    },
  },
  {
    id: E.zennaReturn, cardId: ID.ZENNA, label: 'Your next Standby Phase after this card was sent from the field to the GY: add 1 monster from your GY to your hand', kind: 'trigger', from: ['gy'], opt: 'hard', tags: ['gyToHand'], speed: 1,
    trigger: (ev, c, s) => ev.t === 'phase' && ev.phase === 'standby' && ev.turnPlayer === c.owner && zennaReturnTurn(s, c.uid) === s.turn,
    condition: (s, c, p) => s.players[p].gy.some((u) => u !== c.uid && cd(s, u).cardType === 'monster'),
    resolve: (ctx) => {
      const s = ctx.s;
      const cands = uniqueByCard(s, s.players[ctx.player].gy.filter((u) => cd(s, u).cardType === 'monster'));
      if (!cands.length) return;
      const u = ctx.choose<string>(T.zennaAdd, opts(s, cands));
      toHand(s, u);
    },
  },
];

// ---------------------------------------------------------------- Charmer Quartet in Bloom
registerContinuous([{
  id: 'm1-charmer-atk', cardId: ID.CHARMER, where: 'monsterZone', label: 'Gains 300 ATK for each different Attribute on the field',
  atkMod: (s, self, t) => (t.uid === self.uid ? 300 * new Set([...faceUpMonsters(s, 0), ...faceUpMonsters(s, 1)].map((m) => attributeOf(s, m.uid))).size : 0),
}]);
const charmerPair = (s: GameState, a: string, b: string) => {
  const sameA = attributeOf(s, a) === attributeOf(s, b); const sameT = raceOf(s, a) === raceOf(s, b);
  return (sameA && !sameT) || (sameT && !sameA);
};
const charmerPool = (s: GameState, p: PlayerId) => gyMonsters(s, p).filter((u) => !summonForbidden(s, p, s.cards[u].cardId, 'special', true));
const charmer: EffectDef = {
  id: E.charmerRevive, cardId: ID.CHARMER, label: 'Once while face-up, Main Phase (Quick Effect): target 2 monsters in your GY (same Attribute/different Types, or same Type/different Attributes); Special Summon both', kind: 'quick', from: ['field'], opt: 'hard', tags: ['specialSummon', 'ssFromGY'], speed: 2, phases: ['main1', 'main2'],
  condition: (s, c, p) => {
    if (c.mem?.charmerUsed || freeMainZones(s, p).length < 2) return false;
    const pool = targetable({ s, player: p, card: c }, charmerPool(s, p));
    return pool.some((a, i) => pool.slice(i + 1).some((b) => charmerPair(s, a, b)));
  },
  activate: (ctx) => {
    const s = ctx.s;
    const pool = targetable(ctx, charmerPool(s, ctx.player));
    const a = ctx.choose<string>(T.charmerTargets, opts(s, pool.filter((u) => pool.some((v) => v !== u && charmerPair(s, u, v)))));
    const b = ctx.choose<string>(T.charmerSecond, opts(s, pool.filter((v) => v !== a && charmerPair(s, a, v))));
    ctx.link!.targets.push(a, b);
    ctx.card.mem = { ...(ctx.card.mem ?? {}), charmerUsed: true };
  },
  resolve: (ctx) => {
    const s = ctx.s;
    const ok = ctx.link!.targets.filter((u) => s.cards[u]?.loc.zone === 'gy');
    if (ok.length !== 2 || freeMainZones(s, ctx.player).length < 2) { log(s, 'Charmer Quartet in Bloom: both monsters must be Summoned together'); return; }
    for (const u of ok) specialSummon(ctx, u, {});
  },
};

// ---------------------------------------------------------------- Dharc the Dark Charmer, Gloomy
const dharcMine = !claimed(ID.DHARC);
if (dharcMine) registerLink(ID.DHARC, { text: '2 monsters, including a DARK monster', min: 2, max: 2, check: (s, uids) => uids.some((u) => attributeOf(s, u) === 'DARK') });
const dharcTargets = (s: GameState, p: PlayerId) => gyMonsters(s, other(p)).filter((u) => cd(s, u).attribute === 'DARK' && !summonForbidden(s, p, s.cards[u].cardId, 'special', true));
const dharcSearch = (d: ReturnType<typeof getCard>) => d.cardType === 'monster' && d.attribute === 'DARK' && (d.def ?? 99999) <= 1500 && d.monsterKind !== 'link';
const dharc: EffectDef[] = [
  {
    id: E.dharcSummon, cardId: ID.DHARC, label: "Target 1 DARK monster in your opponent's GY; Special Summon it to your zone this card points to", kind: 'ignition', from: ['field'], opt: 'hard', tags: ['specialSummon', 'ssFromGY'], speed: 1,
    condition: (s, c, p) => freePointed(s, c.uid, p).length > 0 && hasTarget(s, p, c.uid, dharcTargets(s, p)),
    activate: (ctx) => { ctx.data.target = targetFrom(ctx, dharcTargets(ctx.s, ctx.player), T.dharcTarget); },
    resolve: (ctx) => {
      const s = ctx.s; const t = ctx.data.target as string;
      const zones = freePointed(s, ctx.card.uid, ctx.player);
      if (s.cards[t]?.loc.zone !== 'gy' || !zones.length || !inMonsterZone(ctx.card)) return;
      const zone = zones.length === 1 ? zones[0] : ctx.choose<Location>(T.dharcZone, zones.map((z) => ({ label: zoneLabel(z), value: z })));
      specialSummon(ctx, t, { zone });
    },
  },
  {
    id: E.dharcSearch, cardId: ID.DHARC, label: "Destroyed by battle, or by your opponent's card effect: add 1 DARK monster with 1500 or less DEF from your Deck", kind: 'trigger', from: ['gy', 'extra', 'banished'], opt: 'hard', tags: ['search'], speed: 1,
    trigger: (ev, c) => ev.t === 'destroy' && ev.uid === c.uid && (ev.by === 'battle' || ev.byPlayer === other(c.owner)),
    condition: (s, _c, p) => listCards(s, p, 'deck', dharcSearch).length > 0,
    resolve: (ctx) => { addFromDeck(ctx, dharcSearch, T.dharcSearch); },
  },
];

// ---------------------------------------------------------------- A Bao A Qu, the Lightless Shadow
registerLink(ID.ABAO, { text: '2+ monsters, including a Fiend monster', min: 2, max: 4, check: (s, uids) => uids.some((u) => raceOf(s, u) === 'Fiend') });
const lightDarkGY = (s: GameState, p: PlayerId) => gyMonsters(s, p).filter((u) => { const a = cd(s, u).attribute; return (a === 'LIGHT' || a === 'DARK') && !summonForbidden(s, p, s.cards[u].cardId, 'special', true); });
const abao: EffectDef[] = [
  {
    id: E.abaoQuick, cardId: ID.ABAO, label: 'Main Phase (Quick Effect): discard 1 card; destroy 1 card on the field, or banish this card until the End Phase and Special Summon 1 LIGHT/DARK monster from your GY', kind: 'quick', from: ['field'], opt: 'hard',
    tags: (ctx) => (ctx.data.mode === 'destroy' ? ['destroy'] : ['specialSummon', 'ssFromGY']), speed: 2, phases: ['main1', 'main2'],
    condition: (s, _c, p) => s.players[p].hand.length > 0,
    activate: (ctx) => {
      discard(ctx, 1, false, () => true, T.abaoDiscard);
      const modes = [{ label: 'Destroy 1 card on the field', value: 'destroy' }];
      if (lightDarkGY(ctx.s, ctx.player).length) modes.push({ label: 'Banish this card (until the End Phase) and Special Summon 1 LIGHT or DARK monster from your GY', value: 'revive' });
      ctx.data.mode = ctx.choose<string>(T.abaoMode, modes);
    },
    resolve: (ctx) => {
      const s = ctx.s;
      if (ctx.data.mode === 'destroy') {
        const cands = [...allFieldCards(s, 0), ...allFieldCards(s, 1)].map((c) => c.uid);
        if (!cands.length) return;
        const u = ctx.choose<string>(T.abaoDestroy, opts(s, cands, (x) => ({ group: s.cards[x].controller === ctx.player ? 'yours' : "opponent's" })));
        destroyBy(ctx, u);
        return;
      }
      if (!inMonsterZone(ctx.card) || !ctx.card.faceUp) return;
      const pos = ctx.card.position ?? 'attack';
      banish(s, ctx.card.uid, { byPlayer: ctx.player });
      if (s.cards[ctx.card.uid].loc.zone !== 'banished') return;
      s.delayed.push({ kind: 'returnBanished', uid: ctx.card.uid, position: pos });
      const cands = uniqueByCard(s, lightDarkGY(s, ctx.player));
      if (!cands.length || !freeMainZones(s, ctx.player).length) return;
      const u = ctx.choose<string>(T.abaoRevive, opts(s, cands));
      specialSummon(ctx, u, {});
    },
  },
  {
    id: E.abaoDraw, cardId: ID.ABAO, label: 'Your Standby Phase: draw 1 card per different Monster Type in your GY, then place that many cards from your hand on the bottom of the Deck', kind: 'trigger', from: ['field'], opt: 'hard', tags: ['draw'], speed: 1,
    trigger: (ev, c) => ev.t === 'phase' && ev.phase === 'standby' && ev.turnPlayer === c.controller,
    condition: (s, _c, p) => !s.players[p].flags.noEffectDraw && gyMonsters(s, p).length > 0,
    resolve: (ctx) => {
      const s = ctx.s; const p = ctx.player;
      const n = new Set(gyMonsters(s, p).map((u) => cd(s, u).monsterType)).size;
      const drawn = draw(s, p, n).length;
      if (!drawn) return;
      const hand = s.players[p].hand.slice();
      const k = Math.min(drawn, hand.length);
      const picks = ctx.chooseMany<string>(T.abaoBottom, opts(s, hand), k, k);
      for (const u of picks) toDeck(s, u, false);
    },
  },
];

register([firewall, ...access, ...selene, ...zenna, charmer, ...abao]);
if (dharcMine) register(dharc);
setSupport(ID.ANIMA, 'partial', 'Can be Link Summoned; its equip effect is not simulated (no equip support in the engine).');
setSupport(ID.FIREWALL, 'partial', 'Co-linked bounce implemented; "Special Summon 1 Cyberse monster from your hand" when a pointed-to monster leaves is not (no Cyberse monster in the list\'s Main Deck).');
setSupport(ID.ACCESS, 'full');
setSupport(ID.SELENE, 'partial', 'Spell Counters and the Special Summon are implemented; the "Endymion" clause is not (no Endymion card in the list).');
setSupport(ID.ZENNA, 'partial', 'Link Summon only with monsters you control (the "1 monster in your hand as material" option is not supported); both effects implemented.');
setSupport(ID.CHARMER, 'partial', 'ATK gain and the double revival are implemented; the "cannot be used as material until the end of the next turn" restriction is not.');
if (dharcMine) setSupport(ID.DHARC, 'partial', 'Both effects implemented; its search does not check that it was Link Summoned.');
setSupport(ID.ABAO, 'full');


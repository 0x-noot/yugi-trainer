/**
 * M1 — the Sinful Spoils / Azamina extension: Diabellstar the Black Witch, WANTED: Seeker of Sinful Spoils,
 * Deception of the Sinful Spoils, The Hallowed Azamina, Azamina Ilia Silvia, Azamina Mu Rcielago.
 */
import { getCard, inArchetype } from '../../../../cards';
import { register, setSupport, type EffectDef } from '../../types';
import { targetFrom, opts, listCards, uniqueByCard, addFromDeck, hasTarget, setFromDeck, setCard, reveal } from '../../helpers';
import { registerContinuous, summonForbidden, tributeForbidden } from '../../../continuous';
import { registerProcedure, registerFusion } from '../../../summon';
import { specialSummon, negateLink } from '../../../commands';
import {
  log, other, toGY, toHand, toDeck, banish, shuffleDeck, allFieldCards, fieldMonsters, faceUpMonsters, freeMainZones, freeSpellTrapZones,
  lpChange, placeMonster, markSummon, draw, raceOf, attributeOf, emit,
} from '../../../state';
import type { GameState, PlayerId, ChainLink } from '../../../types';
import { ID, E, T, isSinfulSpoils, isAzamina, cd, sentFaceUpFromSpellTrapZoneThisTurn } from './common';

const top = (s: GameState): ChainLink | undefined => s.chain[s.chain.length - 1];
const handAndField = (s: GameState, p: PlayerId, except?: string) => [...s.players[p].hand.filter((u) => u !== except), ...allFieldCards(s, p).map((c) => c.uid).filter((u) => u !== except)];

// ---------------------------------------------------------------- Diabellstar the Black Witch
registerProcedure([{
  id: E.diabellProc, cardId: ID.DIABELL, label: 'Special Summon from your hand by sending 1 card from your hand or field to the GY', from: ['hand'], kind: 'special', oncePerTurn: true,
  condition: (s, p, uid) => handAndField(s, p, uid).length > 0 && (freeMainZones(s, p).length > 0 || fieldMonsters(s, p).some((m) => m.loc.zone === 'mmz')),
  perform: (ctx) => {
    const s = ctx.s;
    const pool = handAndField(s, ctx.player, ctx.card.uid);
    const u = ctx.choose<string>(T.diabellCost, opts(s, pool, (x) => ({ group: s.cards[x].loc.zone === 'hand' ? 'hand' : 'field' })));
    toGY(s, u, { byPlayer: ctx.player });
    log(s, `Sent ${cd(s, u).name} to the GY (cost of Diabellstar)`);
    return {};
  },
}]);
const diabellstar: EffectDef[] = [
  {
    id: E.diabellSet, cardId: ID.DIABELL, label: 'Normal/Special Summoned: Set 1 "Sinful Spoils" Spell/Trap directly from your Deck', kind: 'trigger', from: ['field'], opt: 'hard', tags: ['setFromDeck'], speed: 1,
    trigger: (ev, c) => ev.t === 'summon' && ev.uid === c.uid && ev.kind !== 'flip',
    condition: (s, _c, p) => freeSpellTrapZones(s, p) > 0 && listCards(s, p, 'deck', (d) => d.cardType !== 'monster' && isSinfulSpoils(d)).length > 0,
    rule: 'A Set, not a search (Ash Blossom cannot stop it; Infinite Impermanence on Diabellstar can). Its own Special Summon from the hand is an inherent Summon: Bottomless Trap Hole (1800 ATK) and Torrential Tribute answer it once it succeeds.',
    resolve: (ctx) => { setFromDeck(ctx, (d) => d.cardType !== 'monster' && isSinfulSpoils(d), T.diabellSet); },
  },
  {
    id: E.diabellRevive, cardId: ID.DIABELL, label: "Opponent's turn, sent from the hand or field to the GY: send 1 card from your hand or field to the GY, and if you do, Special Summon this card", kind: 'trigger', from: ['gy'], opt: 'hard', tags: ['specialSummon', 'ssFromGY'], speed: 1,
    trigger: (ev, c, s) => ev.t === 'toGY' && ev.uid === c.uid && (ev.from === 'hand' || ev.fromField) && s.turnPlayer !== c.owner,
    condition: (s, _c, p) => handAndField(s, p).length > 0,
    resolve: (ctx) => {
      const s = ctx.s;
      const pool = handAndField(s, ctx.player);
      if (!pool.length || ctx.card.loc.zone !== 'gy') return;
      const u = ctx.choose<string>(T.diabellReviveSend, opts(s, pool, (x) => ({ group: s.cards[x].loc.zone === 'hand' ? 'hand' : 'field' })));
      toGY(s, u, { byEffect: true, byPlayer: ctx.player });
      if (s.cards[u].loc.zone !== 'gy') return;
      if (!freeMainZones(s, ctx.player).length) return;
      specialSummon(ctx, ctx.card.uid, {});
    },
  },
];

// ---------------------------------------------------------------- WANTED: Seeker of Sinful Spoils
const diabellCands = (s: GameState, p: PlayerId) => [
  ...(s.players[p].flags.noAddFromDeck ? [] : uniqueByCard(s, listCards(s, p, 'deck', (d) => d.cardType === 'monster' && inArchetype(d.name, 'Diabellstar')))),
  ...uniqueByCard(s, listCards(s, p, 'gy', (d) => d.cardType === 'monster' && inArchetype(d.name, 'Diabellstar'))),
];
const wantedTargets = (s: GameState, p: PlayerId) => [...s.players[p].gy, ...s.players[p].banished.filter((u) => s.cards[u].faceUp)].filter((u) => { const d = cd(s, u); return d.cardType !== 'monster' && isSinfulSpoils(d) && d.id !== ID.WANTED; });
const wanted: EffectDef[] = [
  {
    id: E.wantedAdd, cardId: ID.WANTED, label: 'Add 1 "Diabellstar" monster from your Deck or GY to your hand', kind: 'spell', from: ['hand', 'set'], opt: 'hard', tags: ['search', 'gyToHand'], speed: 2,
    condition: (s, _c, p) => diabellCands(s, p).length > 0,
    resolve: (ctx) => {
      const s = ctx.s;
      const cands = diabellCands(s, ctx.player);
      if (!cands.length) { log(s, 'No "Diabellstar" monster to add'); return; }
      const u = ctx.choose<string>(T.wantedAdd, opts(s, cands, (x) => ({ group: s.cards[x].loc.zone })));
      const from = s.cards[u].loc.zone;
      toHand(s, u);
      log(s, `Added ${cd(s, u).name} from the ${from === 'deck' ? 'Deck' : 'GY'} to the hand`);
    },
  },
  {
    id: E.wantedRecycle, cardId: ID.WANTED, label: 'Main Phase: banish this card from your GY, then target 1 "Sinful Spoils" Spell/Trap in your GY/banishment (not WANTED); place it on the bottom of the Deck, then draw 1', kind: 'ignition', from: ['gy'], opt: 'hard', tags: ['gyToHand', 'draw'], speed: 1,
    condition: (s, c, p) => !s.players[p].flags.noEffectDraw && hasTarget(s, p, c.uid, wantedTargets(s, p)),
    activate: (ctx) => {
      banish(ctx.s, ctx.card.uid, { byPlayer: ctx.player });
      const t = targetFrom(ctx, wantedTargets(ctx.s, ctx.player), T.wantedTarget);
      ctx.data.target = t; ctx.data.zone = ctx.s.cards[t].loc.zone;
    },
    resolve: (ctx) => {
      const s = ctx.s; const t = ctx.data.target as string;
      if (s.cards[t]?.loc.zone !== ctx.data.zone) return;
      toDeck(s, t, false);
      draw(s, ctx.player, 1);
    },
  },
];

// ---------------------------------------------------------------- Deception of the Sinful Spoils
const deceptionTributes = (s: GameState, p: PlayerId) => [...s.players[p].hand.filter((u) => cd(s, u).cardType === 'monster'), ...fieldMonsters(s, p).map((m) => m.uid)];
const controlsAzaminaMonster = (s: GameState, p: PlayerId) => faceUpMonsters(s, p).some((m) => isAzamina(getCard(m.cardId)) && getCard(m.cardId).cardType === 'monster');
const deception: EffectDef[] = [
  {
    id: E.deceptionActivate, cardId: ID.DECEPTION, label: 'Activate (Continuous Spell)', kind: 'spell', from: ['hand', 'set'], opt: 'none', tags: [], speed: 1,
    resolve: (ctx) => { log(ctx.s, 'Deception of the Sinful Spoils is face-up'); },
  },
  {
    id: E.deceptionSearch, cardId: ID.DECEPTION, label: 'Tribute 1 monster from your hand or field; add 1 "Azamina" card from your Deck to your hand', kind: 'ignition', from: ['field'], opt: 'hard', tags: ['search'], speed: 1,
    condition: (s, c, p) => c.loc.zone === 'stz' && !tributeForbidden(s, p) && !s.players[p].flags.noAddFromDeck && deceptionTributes(s, p).length > 0 && listCards(s, p, 'deck', isAzamina).length > 0,
    rule: 'The Tribute is the cost (Mask of Restrict stops it). The add is a search (Ash Blossom); Droll & Lock Bird is live here because Mind Shuffle usually searched earlier.',
    activate: (ctx) => {
      const s = ctx.s;
      const pool = deceptionTributes(s, ctx.player);
      const u = ctx.choose<string>(T.deceptionTribute, opts(s, pool, (x) => ({ group: s.cards[x].loc.zone === 'hand' ? 'hand' : 'field' })));
      toGY(s, u, { asMaterial: 'tribute', byPlayer: ctx.player });
      log(s, `Tributed ${cd(s, u).name} (cost)`);
    },
    resolve: (ctx) => { addFromDeck(ctx, isAzamina, T.deceptionAdd); },
  },
  {
    id: E.deceptionDrain, cardId: ID.DECEPTION, label: 'A monster is sent to your opponent\'s GY while you control an "Azamina" monster: your opponent loses 1500 LP and you gain 1500 LP', kind: 'trigger', from: ['field'], opt: 'hard', tags: [], speed: 1,
    trigger: (ev, c, s) => {
      if (ev.t !== 'toGY' || ev.player !== other(c.controller)) return false;
      const moved = s.cards[ev.uid];
      if (!moved) return false;
      if (getCard(moved.cardId).cardType !== 'monster' && ev.from !== 'mmz' && ev.from !== 'emz') return false;
      const i = s.events.indexOf(ev);
      const prev = i > 0 ? s.events[i - 1] : undefined;
      return !(prev && prev.t === 'destroy' && prev.by === 'battle' && prev.uid === ev.uid);
    },
    condition: (s, c, p) => c.loc.zone === 'stz' && c.faceUp && controlsAzaminaMonster(s, p),
    rule: 'Hard once per turn (not "each time"), and only while they control an Azamina monster — usually gone once Ilia Silvia Tributes itself. Not during the Damage Step (battle destruction does not trigger it).',
    resolve: (ctx) => {
      const s = ctx.s; const opp = other(ctx.player);
      const before = s.players[opp].lp;
      lpChange(s, opp, -1500, 'Deception of the Sinful Spoils');
      if (s.players[opp].lp < before) lpChange(s, ctx.player, 1500, 'Deception of the Sinful Spoils');
    },
  },
  {
    id: E.deceptionReset, cardId: ID.DECEPTION, label: 'End Phase: sent from the Spell & Trap Zone to the GY face-up this turn: Set this card', kind: 'trigger', from: ['gy'], opt: 'hard', tags: [], speed: 1,
    trigger: (ev, c, s) => ev.t === 'phase' && ev.phase === 'end' && sentFaceUpFromSpellTrapZoneThisTurn(s, c.uid),
    condition: (s, _c, p) => freeSpellTrapZones(s, p) > 0,
    resolve: (ctx) => { if (ctx.card.loc.zone === 'gy') setCard(ctx, ctx.card.uid); },
  },
];

// ---------------------------------------------------------------- The Hallowed Azamina
const spoilsFodder = (s: GameState, p: PlayerId, except: string) => handAndField(s, p, except).filter((u) => isSinfulSpoils(cd(s, u)));
function hallowedTargets(s: GameState, p: PlayerId, self: string): string[] {
  const fodder = spoilsFodder(s, p, self).length;
  return uniqueByCard(s, s.players[p].extra.filter((u) => {
    const c = s.cards[u]; const d = getCard(c.cardId);
    if (c.faceUp || d.monsterKind !== 'fusion' || !isAzamina(d)) return false;
    if (Math.floor((d.level ?? 0) / 4) > fodder) return false;
    return !summonForbidden(s, p, d.id, 'fusion', true);
  }));
}
const azaminaMonsters = (s: GameState, p: PlayerId) => [...faceUpMonsters(s, p).map((m) => m.uid), ...s.players[p].gy].filter((u) => { const d = cd(s, u); return d.cardType === 'monster' && isAzamina(d); });
const hallowed: EffectDef[] = [
  {
    id: E.hallowedSummon, cardId: ID.HALLOWED, label: 'Reveal 1 "Azamina" Fusion Monster in your Extra Deck, send 1 "Sinful Spoils" card from your hand/field to the GY per 4 of its Levels, then Special Summon it (treated as a Fusion Summon)', kind: 'spell', from: ['hand', 'set'], opt: 'none', tags: ['specialSummon', 'fusionSummon'], speed: 1,
    condition: (s, c, p) => hallowedTargets(s, p, c.uid).length > 0 && (freeMainZones(s, p).length > 0 || s.emz.some((u) => u === null)),
    rule: 'A Spell Card that Special Summons from the Extra Deck. Everything (reveal, send, Summon) happens on resolution; Torrential Tribute / Bottomless Trap Hole answer the Summon once the Chain has resolved.',
    resolve: (ctx) => {
      const s = ctx.s; const p = ctx.player;
      const targets = hallowedTargets(s, p, ctx.card.uid);
      if (!targets.length) { log(s, 'The Hallowed Azamina: no "Azamina" Fusion Monster can be Summoned'); return; }
      const f = ctx.choose<string>(T.hallowedReveal, opts(s, targets));
      reveal(ctx, [f]);
      const n = Math.floor((cd(s, f).level ?? 0) / 4);
      const fodder = spoilsFodder(s, p, ctx.card.uid);
      const picks = n === 0 ? [] : ctx.chooseMany<string>(T.hallowedSend, opts(s, fodder, (x) => ({ group: s.cards[x].loc.zone === 'hand' ? 'hand' : 'field' })), n, n);
      for (const u of picks) toGY(s, u, { byEffect: true, byPlayer: p, effectCard: ctx.card.uid });
      const zone = ctx.chooseZone({ fromExtra: true, needsLink: false });
      const c = s.cards[f];
      c.controller = p;
      c.summonMaterials = [];
      placeMonster(s, f, zone, 'attack');
      markSummon(s, f, 'fusion', p, 'extra');
      emit(s, { t: 'fusionSummonDone', uid: f, player: p, materials: [] });
      log(s, `The Hallowed Azamina: Special Summon ${cd(s, f).name} (treated as a Fusion Summon)`);
    },
  },
  {
    id: E.hallowedRecycle, cardId: ID.HALLOWED, label: 'In the GY: target 1 "Azamina" monster you control or in your GY; shuffle it into the Deck, and if you do, add this card to your hand', kind: 'ignition', from: ['gy'], opt: 'hard', tags: ['gyToHand'], speed: 1,
    condition: (s, c, p) => hasTarget(s, p, c.uid, azaminaMonsters(s, p)),
    activate: (ctx) => { const t = targetFrom(ctx, azaminaMonsters(ctx.s, ctx.player), T.hallowedTarget); ctx.data.target = t; ctx.data.zone = ctx.s.cards[t].loc.zone; ctx.data.entry = ctx.s.cards[t].entryId; },
    resolve: (ctx) => {
      const s = ctx.s; const t = ctx.data.target as string; const c = s.cards[t];
      if (!c || c.loc.zone !== ctx.data.zone || (c.loc.zone !== 'gy' && c.entryId !== ctx.data.entry)) return;
      toDeck(s, t); shuffleDeck(s, ctx.player);
      if (ctx.card.loc.zone === 'gy') toHand(s, ctx.card.uid);
    },
  },
];

// ---------------------------------------------------------------- Azamina Fusion Monsters
const azaminaFusion = { text: '1 Illusion monster + 1 LIGHT Spellcaster monster', min: 2, max: 2, check: (s: GameState, uids: string[]) => {
  const [a, b] = uids;
  const ill = (u: string) => raceOf(s, u) === 'Illusion';
  const ls = (u: string) => raceOf(s, u) === 'Spellcaster' && attributeOf(s, u) === 'LIGHT';
  return (ill(a) && ls(b)) || (ill(b) && ls(a));
} };
registerFusion(ID.ILIA, azaminaFusion);
registerFusion(ID.MU, azaminaFusion);
registerContinuous([{
  id: 'm1-mu-shrink', cardId: ID.MU, where: 'monsterZone', label: 'Monsters your opponent controls lose 500 ATK/DEF for each "Azamina" monster you control',
  atkMod: (s, self, t) => (t.controller !== self.controller ? -500 * faceUpMonsters(s, self.controller).filter((m) => isAzamina(getCard(m.cardId))).length : 0),
  defMod: (s, self, t) => (t.controller !== self.controller ? -500 * faceUpMonsters(s, self.controller).filter((m) => isAzamina(getCard(m.cardId))).length : 0),
}]);
const destroyedTrigger = (id: string, cardId: string, label: string, title: string, f: (d: ReturnType<typeof getCard>) => boolean): EffectDef => ({
  id, cardId, label, kind: 'trigger', from: ['gy', 'banished', 'extra'], opt: 'hard', tags: ['search'], speed: 1,
  trigger: (ev, c) => ev.t === 'destroy' && ev.uid === c.uid,
  condition: (s, _c, p) => listCards(s, p, 'deck', f).length > 0,
  resolve: (ctx) => { addFromDeck(ctx, f, title); },
});
const azamina: EffectDef[] = [
  {
    id: E.iliaNegate, cardId: ID.ILIA, label: 'When your opponent activates a card or effect (Quick Effect): Tribute this card; negate that effect', kind: 'quick', from: ['field'], opt: 'hard', tags: ['negate'], speed: 2,
    condition: (s, _c, p) => { const l = top(s); return !!l && l.controller !== p && !l.negated && !tributeForbidden(s, p); },
    rule: 'Spell Speed 2: it cannot respond to a Counter Trap. Tributing itself is the cost (not under Mask of Restrict), so it leaves the field even if negated. Primite Drillbeam, Book of Moon and Torrential Tribute can all be negated by it.',
    activate: (ctx) => { ctx.data.linkId = top(ctx.s)!.id; toGY(ctx.s, ctx.card.uid, { asMaterial: 'tribute', byPlayer: ctx.player }); },
    resolve: (ctx) => { negateLink(ctx.s, ctx.data.linkId as number, 'Azamina Ilia Silvia', 'effect'); },
  },
  destroyedTrigger(E.iliaDestroyed, ID.ILIA, 'Destroyed by battle or card effect: add 1 "Sinful Spoils" Trap from your Deck', T.iliaDestroyed, (d) => d.cardType === 'trap' && isSinfulSpoils(d)),
  {
    id: E.muSearch, cardId: ID.MU, label: 'Fusion Summoned: add 1 "Azamina" or "Sinful Spoils" card from your Deck', kind: 'trigger', from: ['field'], opt: 'hard', tags: ['search'], speed: 1,
    trigger: (ev, c) => ev.t === 'summon' && ev.uid === c.uid && ev.kind === 'fusion',
    condition: (s, _c, p) => listCards(s, p, 'deck', (d) => isAzamina(d) || isSinfulSpoils(d)).length > 0,
    resolve: (ctx) => { addFromDeck(ctx, (d) => isAzamina(d) || isSinfulSpoils(d), T.muSearch); },
  },
  destroyedTrigger(E.muDestroyed, ID.MU, 'Destroyed by battle or card effect: add 1 "Sinful Spoils" Spell from your Deck', T.muDestroyed, (d) => d.cardType === 'spell' && isSinfulSpoils(d)),
];

register([...diabellstar, ...wanted, ...deception, ...hallowed, ...azamina]);
setSupport(ID.DIABELL, 'full');
setSupport(ID.WANTED, 'full');
setSupport(ID.DECEPTION, 'full');
setSupport(ID.HALLOWED, 'full');
setSupport(ID.ILIA, 'partial', 'Negation and destroyed-search implemented; "battle damage of your other Azamina monsters is doubled" is not simulated (no damage-multiplier hook).');
setSupport(ID.MU, 'full');


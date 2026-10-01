/**
 * M7 Despia Branded — Lite card effects (see ../common.ts for the Lite contract).
 * Implemented: Aluber (search), Fallen of Albaz (discard; Fusion Summon with monsters on either field, including
 * itself), Fallen of the White Dragon (hand Summon + Ecclesia from hand/Deck/GY), Guiding Quem (Deck send + revive when
 * a card leaves the Extra Deck), Incredible Ecclesia (own procedure + Quick Effect Deck Summon), Blazing Cartesia (hand
 * Summon + Main Phase Quick Fusion), Branded Fusion, Branded Opening, Nadir Servant, Branded Retribution, Lubellion
 * (Fusion from field/GY by shuffling), Mirrorjade (Quick Effect banish + End Phase float), Titaniklad (End Phase Deck
 * Summon), The Three Champions of Swordsoul (search + negate), Albion the Shrouded Dragon (name only). Fusion bodies:
 * Despian Quaeritis, Granguignol, Rindbrumm, Borreload, Alba-Lenatus, Mixousia.
 */
import { getCard, inArchetype } from '../../../cards';
import type { CardData } from '../../../cards/types';
import { addFromDeck, targetFrom, negateCardEffects } from '../../../engine/effects/helpers';
import { specialSummon, negateLink } from '../../../engine/commands';
import {
  log, other, toGY, toExtraDeck, isOnField, inMonsterZone, fieldMonsters, freeMainZones, currentAtk, isTunerNow, levelOf, faceUpMonsters, toHand,
} from '../../../engine/state';
import type { GameState, PlayerId } from '../../../engine/types';
import { IllegalChoice, type Ctx } from '../../../engine/effects/types';
import { liteCard, inZone, optsOf, cd, top, fusionPlans, chooseAndFuse, monstersOf, destroyWith, banishWith, fieldCards, faceUpOf } from '../common';
import { assign, isAlbaz, attrIs, raceIs, kindIs, effectMon, nameHas, any, mentionsAlbaz, and } from '../shared';

export const M7 = {
  ALUBER: 'aluber-the-jester-of-despia', SHROUDED: 'albion-the-shrouded-dragon', WHITE: 'fallen-of-the-white-dragon', ALBAZ: 'fallen-of-albaz',
  CARTESIA: 'blazing-cartesia-the-virtuous', QUEM: 'guiding-quem-the-virtuous', INCREDIBLE: 'incredible-ecclesia-the-virtuous', DOGMATIKA: 'dogmatika-ecclesia-the-virtuous',
  BFUSION: 'branded-fusion', OPENING: 'branded-opening', HIGH: 'branded-in-high-spirits', NADIR: 'nadir-servant', FV: 'the-fallen-and-the-virtuous',
  SUPER: 'super-polymerization', RETRIBUTION: 'branded-retribution', QUAERITIS: 'despian-quaeritis', MIRRORJADE: 'mirrorjade-the-iceblade-dragon',
  LUBELLION: 'lubellion-the-searing-dragon', GRANGUIGNOL: 'granguignol-the-dusk-dragon', TITANIKLAD: 'titaniklad-the-ash-dragon', RINDBRUMM: 'rindbrumm-the-striking-dragon',
  BORRELOAD: 'borreload-furious-dragon', DOGMA: 'the-dragon-that-devours-the-dogma', AEON: 'hyperinvoked-aeon', MIXOUSIA: 'mixousia-the-confounder',
  CHAMPIONS: 'the-three-champions-of-swordsoul', ALBION: 'albion-the-branded-dragon',
} as const;
export const T7 = {
  aluber: 'Aluber the Jester of Despia: add which "Branded" Spell/Trap?',
  albazDiscard: 'Fallen of Albaz: discard 1 card (cost)',
  albazFuse: 'Fallen of Albaz: Fusion Summon (monsters on either field, including this card)',
  whiteCost: 'Fallen of the White Dragon: send which monster that mentions "Fallen of Albaz" from your Extra Deck?',
  whiteEcclesia: 'Fallen of the White Dragon: Special Summon which "Ecclesia" monster?',
  quemSend: 'Guiding Quem: send which card from your Deck to the GY?',
  quemRevive: 'Guiding Quem: Special Summon which monster from your GY?',
  incredible: 'Incredible Ecclesia: Special Summon which monster from your hand or Deck?',
  cartesiaFuse: 'Blazing Cartesia: Fusion Summon a Level 8+ Fusion Monster (hand/field materials)',
  bfusion: 'Branded Fusion: Fusion Summon (2 materials from hand, Deck or field)',
  openingDiscard: 'Branded Opening: discard 1 card (cost)',
  openingTake: 'Branded Opening: take which "Despia" monster from your Deck?',
  openingHow: 'Branded Opening: add it to your hand or Special Summon it in Defense Position?',
  nadirSend: 'Nadir Servant: send which monster from your Extra Deck to the GY?',
  nadirAdd: 'Nadir Servant: add which monster?',
  lubDiscard: 'Lubellion: discard 1 card (cost)',
  lubFuse: 'Lubellion: Fusion Summon by shuffling materials from your field/GY/banishment',
  mjCost: 'Mirrorjade: send which Fusion Monster from your Extra Deck to the GY (cost)?',
  mjBanish: 'Mirrorjade: banish which monster on the field?',
  titaniklad: 'Titaniklad: take which monster from your Deck?',
  titanikladHow: 'Titaniklad: add it to your hand or Special Summon it?',
  champions: 'The Three Champions of Swordsoul: add which Spellcaster?',
  championsNegate: 'The Three Champions of Swordsoul: negate which face-up card?',
  retribution: 'Branded Retribution: return which Fusion Monster to the Extra Deck (cost)?',
};

const albazFusion = (d: CardData) => d.cardType === 'monster' && d.monsterKind === 'fusion' && mentionsAlbaz(d);
const isDespia = (d: CardData) => inArchetype(d.name, 'Despia') || d.id === M7.QUEM;
const isEcclesia = (d: CardData) => d.cardType === 'monster' && d.name.includes('Ecclesia');
const discardCost = (ctx: Ctx, title: string) => {
  const hand = ctx.s.players[ctx.player].hand.filter((u) => u !== ctx.card.uid);
  if (!hand.length) throw new IllegalChoice('No card to discard');
  const u = ctx.choose<string>(title, optsOf(ctx.s, hand));
  toGY(ctx.s, u, { byPlayer: ctx.player });
  log(ctx.s, `Discarded ${cd(ctx.s, u).name} (cost)`);
};
const hasOtherHand = (s: GameState, p: PlayerId, self: string) => s.players[p].hand.some((u) => u !== self);
const bothFields = (s: GameState) => [...monstersOf(s, 0), ...monstersOf(s, 1)];
/** Remember which Mirrorjades were Fusion Summoned (its float needs "this Fusion Summoned card"). */
function markFusion(s: GameState, p: PlayerId, uid: string | null) {
  if (!uid) return;
  const dm = s.players[p].flags.duelMem;
  dm.m7Fused = [...((dm.m7Fused as string[] | undefined) ?? []), uid];
}
const fuse = (ctx: Ctx, title: string, plans: ReturnType<typeof fusionPlans>, mode: Parameters<typeof chooseAndFuse>[3]) => { const u = chooseAndFuse(ctx, title, plans, mode); markFusion(ctx.s, ctx.player, u); return u; };

// ---------------------------------------------------------------------------------------------- Main Deck monsters
liteCard({ cardId: M7.ALUBER, note: 'Search on Summon. Its GY float (revive + negate) is not simulated.', effects: [{
  id: 'm7-aluber-search', cardId: M7.ALUBER, label: 'Normal or Special Summoned: add 1 "Branded" Spell/Trap from your Deck', kind: 'trigger', from: ['field'], opt: 'hard', tags: ['search'], speed: 1,
  trigger: (ev, c) => ev.t === 'summon' && ev.uid === c.uid && ev.kind !== 'flip',
  condition: (s, _c, p) => inZone(s, p, 'deck', (d) => d.cardType !== 'monster' && inArchetype(d.name, 'Branded')).length > 0,
  resolve: (ctx) => { addFromDeck(ctx, (d) => d.cardType !== 'monster' && inArchetype(d.name, 'Branded'), T7.aluber); },
}] });
const albazPlans = (s: GameState, p: PlayerId, self: string, max = 12) => fusionPlans(s, p, { pool: [self, ...monstersOf(s, other(p))], must: self, maxPlans: max });
liteCard({ cardId: M7.ALBAZ, note: 'Summoned: discard 1; Fusion Summon using this card + monsters your opponent controls.', effects: [{
  id: 'm7-albaz-fuse', cardId: M7.ALBAZ, label: 'Normal or Special Summoned: discard 1 card; Fusion Summon 1 Fusion Monster using monsters on either field, including this card (not your other monsters)', kind: 'trigger', from: ['field'], opt: 'hard',
  tags: ['fusionSummon', 'specialSummon'], speed: 1,
  trigger: (ev, c) => ev.t === 'summon' && ev.uid === c.uid && ev.kind !== 'flip',
  condition: (s, c, p) => hasOtherHand(s, p, c.uid) && albazPlans(s, p, c.uid, 1).length > 0,
  rule: 'It fuses with YOUR monsters: no targeting, no destruction, so The Man with the Mark\'s protection does not help.',
  activate: (ctx) => discardCost(ctx, T7.albazDiscard),
  resolve: (ctx) => { if (inMonsterZone(ctx.card)) fuse(ctx, T7.albazFuse, albazPlans(ctx.s, ctx.player, ctx.card.uid), () => 'send'); },
}] });
const whiteCosts = (s: GameState, p: PlayerId) => inZone(s, p, 'extra', albazFusion, true);
const ecclesiaSources = (s: GameState, p: PlayerId) => [...inZone(s, p, 'hand', isEcclesia), ...inZone(s, p, 'deck', isEcclesia, true), ...inZone(s, p, 'gy', isEcclesia, true)];
liteCard({ cardId: M7.WHITE, note: 'Hand Summon (send an Albaz Fusion from the Extra Deck); Summoned: Special Summon an "Ecclesia" from hand/Deck/GY. Its Extra Deck lock is not enforced.', effects: [
  {
    id: 'm7-white-summon', cardId: M7.WHITE, label: 'Send 1 monster that mentions "Fallen of Albaz" from your Extra Deck to the GY; Special Summon this card from your hand', kind: 'ignition', from: ['hand'], opt: 'hard', optKey: 'white-1',
    tags: ['specialSummon'], speed: 1,
    condition: (s, _c, p) => freeMainZones(s, p).length > 0 && whiteCosts(s, p).length > 0,
    activate: (ctx) => { const u = ctx.choose<string>(T7.whiteCost, optsOf(ctx.s, whiteCosts(ctx.s, ctx.player))); toGY(ctx.s, u, { byPlayer: ctx.player }); log(ctx.s, `Sent ${cd(ctx.s, u).name} from the Extra Deck (cost)`); },
    resolve: (ctx) => { if (ctx.card.loc.zone === 'hand') specialSummon(ctx, ctx.card.uid, {}); },
  },
  {
    id: 'm7-white-ecclesia', cardId: M7.WHITE, label: 'Normal or Special Summoned: Special Summon 1 "Ecclesia" monster from your hand, Deck or GY', kind: 'trigger', from: ['field'], opt: 'hard', optKey: 'white-2',
    tags: ['specialSummon', 'ssFromDeck', 'ssFromGY'], speed: 1,
    trigger: (ev, c) => ev.t === 'summon' && ev.uid === c.uid && ev.kind !== 'flip',
    condition: (s, _c, p) => freeMainZones(s, p).length > 0 && ecclesiaSources(s, p).length > 0,
    resolve: (ctx) => {
      const pool = ecclesiaSources(ctx.s, ctx.player);
      if (!pool.length || !freeMainZones(ctx.s, ctx.player).length) return;
      const u = ctx.choose<string>(T7.whiteEcclesia, optsOf(ctx.s, pool, (x) => ({ group: ctx.s.cards[x].loc.zone })));
      specialSummon(ctx, u, {});
    },
  },
] });
const quemSendable = (s: GameState, p: PlayerId) => inZone(s, p, 'deck', (d) => d.name === 'Fallen of Albaz' || d.id === M7.WHITE || !!d.mentions?.includes('Fallen of Albaz'), true);
const quemTargets = (s: GameState, p: PlayerId) => inZone(s, p, 'gy', (d, u) => d.cardType === 'monster' && d.id !== M7.QUEM && (isAlbaz(s, u) || mentionsAlbaz(d)));
liteCard({ cardId: M7.QUEM, note: 'Summoned: send an Albaz card from the Deck; when a card leaves the Extra Deck: revive an Albaz monster.', effects: [
  {
    id: 'm7-quem-send', cardId: M7.QUEM, label: 'Normal or Special Summoned: send 1 "Fallen of Albaz" or 1 card that mentions it from your Deck to the GY', kind: 'trigger', from: ['field'], opt: 'hard', optKey: 'quem-1',
    tags: ['sendDeckToGY'], speed: 1,
    trigger: (ev, c) => ev.t === 'summon' && ev.uid === c.uid && ev.kind !== 'flip',
    condition: (s, _c, p) => quemSendable(s, p).length > 0,
    resolve: (ctx) => { const pool = quemSendable(ctx.s, ctx.player); if (!pool.length) return; const u = ctx.choose<string>(T7.quemSend, optsOf(ctx.s, pool)); toGY(ctx.s, u, { byEffect: true, byPlayer: ctx.player }); },
  },
  {
    id: 'm7-quem-revive', cardId: M7.QUEM, label: 'A card left the Extra Deck: target 1 "Fallen of Albaz" or a monster that mentions it in your GY; Special Summon it', kind: 'trigger', from: ['field'], opt: 'hard', optKey: 'quem-2',
    tags: ['specialSummon', 'ssFromGY'], speed: 1,
    trigger: (ev) => ev.t === 'summon' && ev.fromExtra === true,
    condition: (s, _c, p) => freeMainZones(s, p).length > 0 && quemTargets(s, p).length > 0,
    activate: (ctx) => { ctx.data.t = targetFrom(ctx, quemTargets(ctx.s, ctx.player), T7.quemRevive); },
    resolve: (ctx) => { const t = ctx.data.t as string; if (ctx.s.cards[t]?.loc.zone === 'gy') specialSummon(ctx, t, {}); },
  },
] });
const incredibleTargets = (s: GameState, p: PlayerId) => [...inZone(s, p, 'hand', (d) => d.name === 'Fallen of Albaz' || d.id === M7.WHITE || d.name.includes('Swordsoul')), ...inZone(s, p, 'deck', (d) => d.cardType === 'monster' && (d.name === 'Fallen of Albaz' || d.name.includes('Swordsoul')), true)];
liteCard({ cardId: M7.INCREDIBLE, note: 'Own procedure (opponent controls more monsters); Main Phase Quick Effect: Tribute itself, Special Summon Fallen of Albaz from hand/Deck. Its End Phase return is not simulated.',
  procedures: [{
    id: 'm7-incredible-proc', cardId: M7.INCREDIBLE, label: 'Special Summon from your hand (your opponent controls more monsters)', from: ['hand'], kind: 'special', oncePerTurn: true,
    condition: (s, p) => fieldMonsters(s, other(p)).length > fieldMonsters(s, p).length && freeMainZones(s, p).length > 0,
    perform: () => ({ position: 'attack' }),
  }],
  effects: [{
    id: 'm7-incredible-quick', cardId: M7.INCREDIBLE, label: 'Main Phase (Quick Effect): Tribute this card; Special Summon 1 "Swordsoul" monster or 1 "Fallen of Albaz" from your hand or Deck', kind: 'quick', from: ['field'], opt: 'hard',
    tags: ['specialSummon', 'ssFromDeck'], speed: 2, phases: ['main1', 'main2'],
    condition: (s, c, p) => inMonsterZone(c) && incredibleTargets(s, p).length > 0,
    activate: (ctx) => { toGY(ctx.s, ctx.card.uid, { asMaterial: 'tribute', byPlayer: ctx.player }); },
    resolve: (ctx) => { const pool = incredibleTargets(ctx.s, ctx.player); if (!pool.length) return; const u = ctx.choose<string>(T7.incredible, optsOf(ctx.s, pool, (x) => ({ group: ctx.s.cards[x].loc.zone }))); specialSummon(ctx, u, {}); },
  }],
});
const cartesiaPlans = (s: GameState, p: PlayerId, max = 12) => fusionPlans(s, p, { pool: [...s.players[p].hand, ...monstersOf(s, p)], filter: (d) => (d.level ?? 0) >= 8, maxPlans: max });
const controlsOrGYAlbaz = (s: GameState, p: PlayerId) => [...monstersOf(s, p), ...s.players[p].gy].some((u) => isAlbaz(s, u));
liteCard({ cardId: M7.CARTESIA, note: 'Hand Summon (Albaz on your field or in your GY); Main Phase Quick Effect Fusion (hand/field materials). Its End Phase return is not simulated.', effects: [
  {
    id: 'm7-cartesia-summon', cardId: M7.CARTESIA, label: 'You control "Fallen of Albaz" or it is in your GY: Special Summon this card from your hand', kind: 'ignition', from: ['hand'], opt: 'hard', optKey: 'cartesia-1',
    tags: ['specialSummon'], speed: 1,
    condition: (s, _c, p) => freeMainZones(s, p).length > 0 && controlsOrGYAlbaz(s, p),
    resolve: (ctx) => { if (ctx.card.loc.zone === 'hand') specialSummon(ctx, ctx.card.uid, {}); },
  },
  {
    id: 'm7-cartesia-fuse', cardId: M7.CARTESIA, label: 'Main Phase (Quick Effect): Fusion Summon 1 Level 8+ Fusion Monster using monsters from your hand or field', kind: 'quick', from: ['field'], opt: 'hard', optKey: 'cartesia-2',
    tags: ['fusionSummon', 'specialSummon'], speed: 2, phases: ['main1', 'main2'],
    condition: (s, _c, p) => cartesiaPlans(s, p, 1).length > 0,
    resolve: (ctx) => { fuse(ctx, T7.cartesiaFuse, cartesiaPlans(ctx.s, ctx.player), () => 'send'); },
  },
] });
liteCard({ cardId: M7.SHROUDED, note: 'Its name becomes "Fallen of Albaz" on the field and in the GY; its send/Summon effect is not simulated.', continuous: [
  { id: 'm7-shrouded-name-f', cardId: M7.SHROUDED, where: 'monsterZone', unnegatable: true, nameOf: () => 'Fallen of Albaz' },
  { id: 'm7-shrouded-name-g', cardId: M7.SHROUDED, where: 'gy', unnegatable: true, nameOf: () => 'Fallen of Albaz' },
] });

// ---------------------------------------------------------------------------------------------- Spells / Traps
const bfusionPlans = (s: GameState, p: PlayerId, max = 12) => fusionPlans(s, p, { pool: [...s.players[p].hand, ...monstersOf(s, p), ...inZone(s, p, 'deck', (d) => d.cardType === 'monster')], filter: albazFusion, count: 2, maxPlans: max });
liteCard({ cardId: M7.BFUSION, note: 'Fusion Summon an Albaz Fusion with 2 materials from hand/Deck/field. Its "only Fusion Monsters from the Extra Deck" lock is not enforced.', effects: [{
  id: 'm7-branded-fusion', cardId: M7.BFUSION, label: 'Fusion Summon 1 Fusion Monster that mentions "Fallen of Albaz", using 2 monsters from your hand, Deck or field', kind: 'spell', from: ['hand', 'set'], opt: 'none', oncePerTurnCard: true,
  tags: ['fusionSummon', 'specialSummon', 'sendDeckToGY'], speed: 1,
  condition: (s, _c, p) => bfusionPlans(s, p, 1).length > 0,
  rule: 'It can send Fusion Materials from the Deck: Ash Blossom can negate it, as can Verdict of Anubis, Dominus Impulse and Solemn Warning.',
  resolve: (ctx) => { fuse(ctx, T7.bfusion, bfusionPlans(ctx.s, ctx.player), () => 'send'); },
}] });
const despiaInDeck = (s: GameState, p: PlayerId) => inZone(s, p, 'deck', (d) => d.cardType === 'monster' && isDespia(d), true);
liteCard({ cardId: M7.OPENING, note: 'Discard 1; take a "Despia" monster from the Deck (add it or Special Summon it in Defense). Its GY protection is not simulated.', effects: [{
  id: 'm7-opening', cardId: M7.OPENING, label: 'Discard 1 card, then take 1 "Despia" monster from your Deck and either add it to your hand or Special Summon it in Defense Position', kind: 'spell', from: ['hand', 'set'], opt: 'hard',
  tags: ['search', 'specialSummon', 'ssFromDeck'], speed: 2,
  condition: (s, c, p) => hasOtherHand(s, p, c.uid) && despiaInDeck(s, p).length > 0,
  activate: (ctx) => discardCost(ctx, T7.openingDiscard),
  resolve: (ctx) => {
    const s = ctx.s; const p = ctx.player;
    const pool = despiaInDeck(s, p);
    if (!pool.length) return;
    const u = ctx.choose<string>(T7.openingTake, optsOf(s, pool));
    const canSS = freeMainZones(s, p).length > 0;
    const canAdd = !s.players[p].flags.noAddFromDeck;
    const how = canSS && canAdd ? ctx.choose<string>(T7.openingHow, [{ label: 'Special Summon it in Defense Position', value: 'ss' }, { label: 'Add it to your hand', value: 'add' }]) : canSS ? 'ss' : 'add';
    if (how === 'ss') specialSummon(ctx, u, { position: 'defense' });
    else if (canAdd) { toHand(s, u); log(s, `Added ${cd(s, u).name} from the Deck to the hand`); }
  },
}] });
const nadirTargets = (s: GameState, p: PlayerId, atk: number) => [...(s.players[p].flags.noAddFromDeck ? [] : inZone(s, p, 'deck', (d) => d.cardType === 'monster' && (d.name === 'Fallen of Albaz' || d.name.includes('Dogmatika')) && (d.atk ?? 0) <= atk, true)), ...inZone(s, p, 'gy', (d) => d.cardType === 'monster' && (d.name === 'Fallen of Albaz' || d.name.includes('Dogmatika')) && (d.atk ?? 0) <= atk, true)];
liteCard({ cardId: M7.NADIR, note: 'Send an Extra Deck monster, add Fallen of Albaz / a Dogmatika monster with ≤ ATK. The Extra Deck lock is not enforced.', effects: [{
  id: 'm7-nadir', cardId: M7.NADIR, label: 'Send 1 monster from your Extra Deck to the GY, then add 1 "Dogmatika" monster or "Fallen of Albaz" from your Deck or GY with ATK ≤ it', kind: 'spell', from: ['hand', 'set'], opt: 'none', oncePerTurnCard: true,
  tags: ['search', 'gyToHand'], speed: 1,
  condition: (s, _c, p) => inZone(s, p, 'extra', () => true).length > 0 && nadirTargets(s, p, 5000).length > 0,
  resolve: (ctx) => {
    const s = ctx.s; const p = ctx.player;
    const ed = inZone(s, p, 'extra', (d) => (d.atk ?? 0) >= 1800, true);
    if (!ed.length) return;
    const u = ctx.choose<string>(T7.nadirSend, optsOf(s, ed));
    toGY(s, u, { byEffect: true, byPlayer: p });
    const pool = nadirTargets(s, p, getCard(s.cards[u].cardId).atk ?? 0);
    if (!pool.length) return;
    const t = ctx.choose<string>(T7.nadirAdd, optsOf(s, pool, (x) => ({ group: s.cards[x].loc.zone })));
    if (s.cards[t].loc.zone === 'deck') addFromDeck(ctx, (_d, x) => x === t, T7.nadirAdd); else { toHand(s, t); log(s, `Added ${cd(s, t).name} from the GY`); }
  },
}] });
const retributionTarget = (s: GameState, p: PlayerId) => { const l = top(s); return l && !l.negated && l.controller !== p && l.tags.includes('specialSummon') && ((l.cardActivation && l.cardType !== 'monster') || l.monsterEffect) ? l : undefined; };
const retributionCosts = (s: GameState, p: PlayerId) => faceUpOf(s, p).filter((u) => albazFusion(cd(s, u)));
liteCard({ cardId: M7.RETRIBUTION, note: 'Counter Trap: return an Albaz Fusion you control to the Extra Deck; negate an activation that Special Summons and destroy it. The 2-in-GY cost and GY effect are not simulated.', effects: [{
  id: 'm7-retribution', cardId: M7.RETRIBUTION, label: 'When a Spell/Trap Card or monster effect that Special Summons is activated: return 1 face-up Albaz Fusion you control to the Extra Deck; negate the activation and destroy that card', kind: 'trap', from: ['set'], opt: 'hard',
  tags: ['negate', 'destroy'], speed: 3,
  condition: (s, _c, p) => !!retributionTarget(s, p) && retributionCosts(s, p).length > 0,
  activate: (ctx) => {
    const l = retributionTarget(ctx.s, ctx.player)!;
    ctx.data.link = l.id; ctx.data.uid = l.uid; ctx.data.entry = l.entryId;
    const u = ctx.choose<string>(T7.retribution, optsOf(ctx.s, retributionCosts(ctx.s, ctx.player)));
    toExtraDeck(ctx.s, u, false);
  },
  resolve: (ctx) => {
    const s = ctx.s; const l = s.chain.find((x) => x.id === ctx.data.link);
    if (!l || l.negated) return;
    negateLink(s, l.id, 'Branded Retribution', 'activation');
    const u = ctx.data.uid as string;
    if (s.cards[u] && isOnField(s.cards[u]) && s.cards[u].entryId === ctx.data.entry) destroyWith(ctx, u);
  },
}] });

// ---------------------------------------------------------------------------------------------- Extra Deck
const lubPlans = (s: GameState, p: PlayerId, self: string, max = 12) => fusionPlans(s, p, {
  pool: [...monstersOf(s, p), ...s.players[p].gy, ...s.players[p].banished.filter((u) => s.cards[u].faceUp)],
  filter: (d) => d.id !== M7.LUBELLION && (d.level ?? 0) <= 8, maxPlans: max,
});
liteCard({ cardId: M7.LUBELLION, note: 'Fusion Summoned: discard 1; Fusion Summon by shuffling materials from field/GY/banishment. It cannot attack that turn; the Extra Deck lock is not enforced.',
  fusion: { text: '1 DARK monster + "Fallen of Albaz"', min: 2, max: 2, check: (s, u) => assign(s, u, [isAlbaz, attrIs('DARK')]) },
  effects: [{
    id: 'm7-lubellion', cardId: M7.LUBELLION, label: 'Fusion Summoned: discard 1 card; Fusion Summon 1 Level 8 or lower Fusion Monster (not Lubellion) by shuffling its materials from your field, GY and/or banishment into the Deck', kind: 'trigger', from: ['field'], opt: 'hard',
    tags: ['fusionSummon', 'specialSummon'], speed: 1,
    trigger: (ev, c) => ev.t === 'summon' && ev.uid === c.uid && ev.kind === 'fusion',
    condition: (s, c, p) => hasOtherHand(s, p, c.uid) && lubPlans(s, p, c.uid, 1).length > 0,
    rule: 'Destroying Lubellion in response does not stop it: it can be a material from the GY. Stop it with Infinite Impermanence, Songs or Dominus Impulse.',
    activate: (ctx) => discardCost(ctx, T7.lubDiscard),
    resolve: (ctx) => { if (inMonsterZone(ctx.card)) ctx.card.cannotAttack = true; fuse(ctx, T7.lubFuse, lubPlans(ctx.s, ctx.player, ctx.card.uid), () => 'shuffle'); },
  }],
});
const mjUsable = (s: GameState, c: { mem?: Record<string, unknown> }) => c.mem?.mjTurn !== s.turn - 1;
liteCard({ cardId: M7.MIRRORJADE, note: 'Quick Effect banish (non-targeting; not the next turn) and the End Phase float when your card removes it. "Only 1 Mirrorjade" is not enforced.',
  fusion: { text: '"Fallen of Albaz" + 1 Fusion, Synchro, Xyz, or Link Monster', min: 2, max: 2, check: (s, u) => assign(s, u, [isAlbaz, kindIs('fusion', 'synchro', 'xyz', 'link')]) },
  effects: [
    {
      id: 'm7-mirrorjade-banish', cardId: M7.MIRRORJADE, label: '(Quick Effect) Send 1 Fusion Monster that mentions "Fallen of Albaz" from your Extra Deck to the GY; banish 1 monster on the field (this card cannot use this effect next turn)', kind: 'quick', from: ['field'], opt: 'soft',
      tags: ['banish'], speed: 2,
      condition: (s, c, p) => mjUsable(s, c) && inZone(s, p, 'extra', albazFusion).length > 0 && bothFields(s).some((u) => u !== c.uid),
      rule: 'Non-targeting: Primite Drillbeam-proof protections do not matter. If YOUR card removes a Fusion Summoned Mirrorjade, all your monsters are destroyed in the End Phase (The Man with the Mark + Temple save yours).',
      activate: (ctx) => { const u = ctx.choose<string>(T7.mjCost, optsOf(ctx.s, inZone(ctx.s, ctx.player, 'extra', albazFusion, true))); toGY(ctx.s, u, { byPlayer: ctx.player }); ctx.card.mem = { ...(ctx.card.mem ?? {}), mjTurn: ctx.s.turn }; },
      resolve: (ctx) => {
        const s = ctx.s; const p = ctx.player;
        const pool = [...monstersOf(s, other(p)), ...monstersOf(s, p).filter((u) => u !== ctx.card.uid)];
        if (!pool.length) return;
        const u = ctx.choose<string>(T7.mjBanish, optsOf(s, pool, (x) => ({ group: s.cards[x].controller === p ? 'your field' : "opponent's field" })));
        banishWith(ctx, u);
      },
    },
    {
      id: 'm7-mirrorjade-float', cardId: M7.MIRRORJADE, label: 'This Fusion Summoned card left the field because of your opponent\'s card: destroy all monsters your opponent controls during the End Phase', kind: 'trigger', from: ['gy', 'banished'], opt: 'none',
      tags: ['destroy'], speed: 1,
      trigger: (ev, c, s) => ((ev.t === 'toGY' && ev.fromField) || ev.t === 'banished') && ev.uid === c.uid && ev.byPlayer !== undefined && ev.byPlayer !== c.owner && (((s.players[c.owner].flags.duelMem.m7Fused as string[] | undefined) ?? []).includes(c.uid)),
      resolve: (ctx) => { ctx.s.delayed.push({ kind: 'endPhase', action: 'lite-destroy-all-opp-monsters', uid: ctx.card.uid, player: ctx.player, turn: ctx.s.turn }); log(ctx.s, 'Mirrorjade: all your monsters will be destroyed in the End Phase'); },
    },
  ],
});
const titanikladPool = (s: GameState, p: PlayerId) => inZone(s, p, 'deck', (d) => d.cardType === 'monster' && (d.name === 'Fallen of Albaz' || d.name.includes('Dogmatika')), true);
liteCard({ cardId: M7.TITANIKLAD, note: 'End Phase in the GY (sent this turn): add or Special Summon Fallen of Albaz / a Dogmatika monster from the Deck. No ATK gain or immunity.',
  fusion: { text: '"Fallen of Albaz" + 1 monster with 2500 or more ATK', min: 2, max: 2, check: (s, u) => assign(s, u, [isAlbaz, (st, x) => (isOnField(st.cards[x]) ? currentAtk(st, x) : getCard(st.cards[x].cardId).atk ?? 0) >= 2500]) },
  effects: [{
    id: 'm7-titaniklad', cardId: M7.TITANIKLAD, label: 'End Phase, sent to the GY this turn: add to your hand or Special Summon 1 "Fallen of Albaz" or "Dogmatika" monster from your Deck', kind: 'trigger', from: ['gy'], opt: 'hard',
    tags: ['search', 'specialSummon', 'ssFromDeck'], speed: 1,
    trigger: (ev, c, s) => ev.t === 'phase' && ev.phase === 'end' && c.sentToGYTurn === s.turn,
    condition: (s, _c, p) => titanikladPool(s, p).length > 0,
    resolve: (ctx) => {
      const s = ctx.s; const p = ctx.player;
      const pool = titanikladPool(s, p); if (!pool.length) return;
      const u = ctx.choose<string>(T7.titaniklad, optsOf(s, pool));
      const how = freeMainZones(s, p).length ? ctx.choose<string>(T7.titanikladHow, [{ label: 'Special Summon it', value: 'ss' }, { label: 'Add it to your hand', value: 'add' }]) : 'add';
      if (how === 'ss') specialSummon(ctx, u, {}); else addFromDeck(ctx, (_d, x) => x === u, T7.titaniklad);
    },
  }],
});
const championsAdd = (s: GameState, p: PlayerId) => [...inZone(s, p, 'deck', (d) => d.cardType === 'monster' && d.monsterType === 'Spellcaster' && (d.level === 4 || d.level === 8) && d.atk === d.def, true), ...inZone(s, p, 'gy', (d) => d.cardType === 'monster' && d.monsterType === 'Spellcaster' && (d.level === 4 || d.level === 8) && d.atk === d.def, true)];
liteCard({ cardId: M7.CHAMPIONS, note: 'Synchro Summoned: add a Level 4/8 Spellcaster with ATK = DEF; negate a face-up card (destroy it with Ecclesia/Albaz in the GY).',
  synchro: { text: '1 Level 4 Tuner + 1+ non-Tuners', tuner: (s, u) => isTunerNow(s, u) && levelOf(s, u) === 4, nonTuner: (s, u) => !isTunerNow(s, u), tuners: [1, 1], nonTuners: [1, 4] },
  effects: [
    {
      id: 'm7-champions-add', cardId: M7.CHAMPIONS, label: 'Synchro Summoned: add 1 Level 4 or 8 Spellcaster whose ATK equals its DEF from your Deck or GY', kind: 'trigger', from: ['field'], opt: 'hard', optKey: 'champ-1',
      tags: ['search', 'gyToHand'], speed: 1,
      trigger: (ev, c) => ev.t === 'summon' && ev.uid === c.uid && ev.kind === 'synchro',
      condition: (s, _c, p) => championsAdd(s, p).length > 0,
      resolve: (ctx) => { const pool = championsAdd(ctx.s, ctx.player); if (!pool.length) return; const u = ctx.choose<string>(T7.champions, optsOf(ctx.s, pool, (x) => ({ group: ctx.s.cards[x].loc.zone }))); if (ctx.s.cards[u].loc.zone === 'deck') addFromDeck(ctx, (_d, x) => x === u, T7.champions); else { toHand(ctx.s, u); } },
    },
    {
      id: 'm7-champions-negate', cardId: M7.CHAMPIONS, label: 'Target 1 face-up card on the field; negate its effects, then with an "Ecclesia" monster or "Fallen of Albaz" in your GY, you can destroy it', kind: 'ignition', from: ['field'], opt: 'hard', optKey: 'champ-2',
      tags: ['negate', 'destroy'], speed: 1,
      condition: (s, _c, p) => fieldCards(s, other(p)).some((u) => s.cards[u].faceUp),
      activate: (ctx) => { ctx.data.t = targetFrom(ctx, fieldCards(ctx.s, other(ctx.player)).filter((u) => ctx.s.cards[u].faceUp), T7.championsNegate); },
      resolve: (ctx) => {
        const s = ctx.s; const t = ctx.data.t as string;
        if (!s.cards[t] || !isOnField(s.cards[t])) return;
        negateCardEffects(ctx, t, 'turn');
        if (s.players[ctx.player].gy.some((u) => isAlbaz(s, u) || isEcclesia(cd(s, u)))) destroyWith(ctx, t);
      },
    },
  ],
});
// Fusion bodies usable with Super Polymerization / Branded Fusion.
liteCard({ cardId: M7.QUAERITIS, note: 'Fusion body (no ATK-to-0, no float).', fusion: { text: '1 "Despia" monster + 1 LIGHT or DARK monster', min: 2, max: 2, check: (s, u) => assign(s, u, [(st, x) => isDespia(cd(st, x)), attrIs('LIGHT', 'DARK')]) } });
liteCard({ cardId: M7.GRANGUIGNOL, note: 'Fusion body (no send, no float).', fusion: { text: '"Blazing Cartesia, the Virtuous" + 1 LIGHT or DARK monster', min: 2, max: 2, check: (s, u) => assign(s, u, [(st, x) => st.cards[x].cardId === M7.CARTESIA, attrIs('LIGHT', 'DARK')]) } });
liteCard({ cardId: M7.RINDBRUMM, note: 'Fusion body (no negate, no GY swap).', fusion: { text: '"Fallen of Albaz" + 1 Beast, Beast-Warrior, or Winged Beast monster', min: 2, max: 2, check: (s, u) => assign(s, u, [isAlbaz, raceIs('Beast', 'Beast-Warrior', 'Winged Beast')]) } });
liteCard({ cardId: M7.BORRELOAD, note: 'Fusion body (no destroy, no revive).', fusion: { text: '2 DARK Dragon monsters', min: 2, max: 2, check: (s, u) => u.every((x) => attrIs('DARK')(s, x) && raceIs('Dragon')(s, x)) } });
liteCard({ cardId: 'alba-lenatus-the-abyss-dragon', note: 'Fusion body (no multi-attack, no End Phase search).', fusion: { text: '1 "Fallen of Albaz" + 1+ Dragon monsters', min: 2, max: 3, check: (s, u) => assign(s, u, [isAlbaz, raceIs('Dragon')], raceIs('Dragon')) } });
liteCard({ cardId: M7.MIXOUSIA, note: 'Fusion body (no Attribute change, no Quick Fusion).', fusion: { text: '1 Spellcaster monster + 1 non-Spellcaster monster', min: 2, max: 2, check: (s, u) => assign(s, u, [raceIs('Spellcaster'), (st, x) => !raceIs('Spellcaster')(st, x)]) } });

export const despiaIds = M7;
export const m7Helpers = { albazFusion, bfusionPlans, cartesiaPlans, albazPlans, isEcclesia, nameHas, any, effectMon, and, faceUpMonsters };

/**
 * M6 Blitzclique — Lite card effects (see ../common.ts for the Lite contract).
 * Implemented: Surge, Grain, Emi, Whisker, Crackle (hand reveals: destroy + Special Summon a Thunder; field searches
 * when another card is destroyed by a card effect), Hideout in the Sky, Coulomb (the real Mech Beast Token to your
 * field, and if they do, a search), Blitzclique - Breakaway (both modes + GY
 * recursion), Blitzclique Alternator (−300 aura, search, GY search).
 * Not simulated: the "cannot Special Summon Effect Monsters except from the hand" lock (the Lite AI respects it),
 * Steppleader, Return Stroke.
 */
import { getCard, inArchetype } from '../../../cards';
import type { CardData } from '../../../cards/types';
import { addFromDeck, addFromZone, targetFrom, specialSummonToken } from '../../../engine/effects/helpers';
import { specialSummon, negateLink } from '../../../engine/commands';
import { log, other, emit, toHand, toDeck, shuffleDeck, placeSpellTrap, freeMainZones, freeSpellTrapZones, inMonsterZone, isOnField, raceOf, banish } from '../../../engine/state';
import type { GameState, PlayerId, GameEvent, CardInstance } from '../../../engine/types';
import type { Ctx, EffectDef } from '../../../engine/effects/types';
import { liteCard, inZone, optsOf, cd, top, destroyWith, fieldCards, monstersOf, presentAt, faceUpOf, pickMany } from '../common';

export const M6 = {
  SURGE: 'surge-blitzclique', WHISKER: 'whisker-blitzclique', GRAIN: 'grain-blitzclique', EMI: 'emi-blitzclique', CRACKLE: 'crackle-blitzclique',
  COULOMB: 'hideout-in-the-sky-coulomb', BREAKAWAY: 'blitzclique-breakaway', ALTERNATOR: 'blitzclique-alternator', PURGE: 'dominus-purge',
} as const;
export const T6 = {
  reveal: 'Blitzclique (reveal): destroy which card?',
  ssThunder: 'Special Summon which Thunder monster from your hand?',
  surgeAdd: 'Surge Blitzclique: add which "Blitzclique" monster?',
  grainAdd: 'Grain Blitzclique: add which "Blitzclique" Spell or Coulomb?',
  emiAdd: 'Emi Blitzclique: add which "Blitzclique" Trap?',
  whiskerSS: 'Whisker Blitzclique: Special Summon which Thunder monsters from your hand (up to 3)?',
  whiskerDestroy: 'Whisker Blitzclique: destroy up to that many cards on the field',
  whiskerCost: 'Whisker Blitzclique: return which other Thunder you control to the hand (cost)?',
  coulombAdd: 'Hideout in the Sky, Coulomb: add which "Blitzclique" monster?',
  breakPlace: 'Blitzclique - Breakaway: place which "Blitzclique" Continuous Trap face-up?',
  breakReturn: 'Blitzclique - Breakaway: return which Thunder you control to the hand?',
  breakTarget: 'Blitzclique - Breakaway: destroy which card?',
  altCost: 'Blitzclique Alternator: shuffle which other "Blitzclique" card into the Deck (cost)?',
  altAdd: 'Blitzclique Alternator: add which Thunder monster?',
  altGy: 'Blitzclique Alternator (GY): add which "Blitzclique" Spell or Coulomb?',
};

const isBlitz = (d: CardData) => inArchetype(d.name, 'Blitzclique');
const isThunderD = (d: CardData) => d.cardType === 'monster' && d.monsterType === 'Thunder';
const isThunder = (s: GameState, u: string) => raceOf(s, u) === 'Thunder';
const handThunders = (s: GameState, p: PlayerId) => s.players[p].hand.filter((u) => isThunderD(cd(s, u)));
/** Cards destroyed by a "Blitzclique" card effect this turn (for Coulomb/Breakaway recursion and Whisker's condition). */
const blitzDestroyed = (s: GameState, p: PlayerId): string[] => (s.players[p].flags.turnMem.m6Blitz as string[] | undefined) ?? [];
/** Destroy with a Blitzclique card's effect (records it). */
function blitzDestroy(ctx: Ctx, uid: string): boolean {
  const ok = destroyWith(ctx, uid);
  if (ok) { const tm = ctx.s.players[ctx.player].flags.turnMem; tm.m6Blitz = [...blitzDestroyed(ctx.s, ctx.player), uid]; }
  return ok;
}
function lock(s: GameState, p: PlayerId) { s.players[p].flags.turnMem.m6Lock = true; }
/** "destroy it, and if you do, Special Summon 1 Thunder monster from your hand" */
function destroyThenSummon(ctx: Ctx, target: string) {
  const s = ctx.s; const p = ctx.player;
  lock(s, p);
  if (!s.cards[target] || !isOnField(s.cards[target])) return;
  if (!blitzDestroy(ctx, target)) return;
  const pool = handThunders(s, p);
  if (!pool.length || !freeMainZones(s, p).length) return;
  const u = ctx.choose<string>(T6.ssThunder, optsOf(s, pool));
  specialSummon(ctx, u, {});
}
/** "If another card(s) is destroyed by card effect, while this card is in the Monster Zone" */
const destroyedOther = (ev: GameEvent, c: CardInstance, s: GameState) => ev.t === 'destroy' && ev.by === 'effect' && ev.uid !== c.uid && presentAt(s, c, ev);

function reveal(cardId: string, key: string, what: string, targets: (s: GameState, p: PlayerId) => string[], extra: Partial<EffectDef> = {}): EffectDef {
  return {
    id: `m6-${key}-reveal`, cardId, label: `Reveal this card in your hand, then target 1 ${what}; destroy it, and if you do, Special Summon 1 Thunder monster from your hand`, kind: 'ignition', from: ['hand'], opt: 'hard', optKey: `${key}-reveal`,
    tags: ['destroy', 'specialSummon'], speed: 1,
    condition: (s, _c, p) => targets(s, p).length > 0,
    rule: 'A monster effect activated in the hand that includes a Special Summon: Solemn Warning and Dominus Impulse negate it; Inspector Boarder\'s count stops it.',
    activate: (ctx) => { emit(ctx.s, { t: 'reveal', uids: [ctx.card.uid], player: ctx.player }); ctx.data.t = targetFrom(ctx, targets(ctx.s, ctx.player), T6.reveal); },
    resolve: (ctx) => destroyThenSummon(ctx, ctx.data.t as string),
    ...extra,
  };
}
function fieldSearch(cardId: string, key: string, title: string, what: (d: CardData) => boolean): EffectDef {
  return {
    id: `m6-${key}-search`, cardId, label: `Another card was destroyed by a card effect: add ${title.split('which ')[1]?.replace('?', '') ?? 'a card'} from your Deck`, kind: 'trigger', from: ['field'], opt: 'hard', optKey: `${key}-search`,
    tags: ['search'], speed: 1,
    trigger: destroyedOther,
    condition: (s, _c, p) => inZone(s, p, 'deck', what).length > 0,
    rule: 'An on-field monster effect that searches: Dominus Purge, Ash Blossom, Impermanence, Songs of the Dominators.',
    resolve: (ctx) => { addFromDeck(ctx, what, title); },
  };
}
const monstersOnField = (s: GameState) => [...monstersOf(s, 0), ...monstersOf(s, 1)];
const oppFirst = (s: GameState, p: PlayerId, uids: string[]) => [...uids.filter((u) => s.cards[u].controller !== p), ...uids.filter((u) => s.cards[u].controller === p)];
const spellTrapsOnField = (s: GameState) => [...fieldCards(s, 0), ...fieldCards(s, 1)].filter((u) => !inMonsterZone(s.cards[u]) || !!s.cards[u].trapMonster);

liteCard({ cardId: M6.SURGE, note: 'Hand reveal (destroy a monster, Special Summon a Thunder); field search. The Summon lock is not enforced.', effects: [
  reveal(M6.SURGE, 'surge', 'monster on the field', (s, p) => oppFirst(s, p, monstersOnField(s))),
  fieldSearch(M6.SURGE, 'surge', T6.surgeAdd, (d) => isBlitz(d) && d.cardType === 'monster' && d.id !== M6.SURGE),
] });
liteCard({ cardId: M6.GRAIN, note: 'Hand reveal (destroy a Spell/Trap, Special Summon a Thunder); field search.', effects: [
  reveal(M6.GRAIN, 'grain', 'Spell/Trap on the field', (s, p) => oppFirst(s, p, spellTrapsOnField(s))),
  fieldSearch(M6.GRAIN, 'grain', T6.grainAdd, (d) => (isBlitz(d) && d.cardType === 'spell') || d.id === M6.COULOMB),
] });
liteCard({ cardId: M6.EMI, note: 'Reveal when added to the hand (not by drawing): destroy 1 card, Special Summon a Thunder; field search for a Blitzclique Trap.', effects: [
  {
    id: 'm6-emi-reveal', cardId: M6.EMI, label: 'Added to your hand (not by drawing): reveal this card, then target 1 card on the field; destroy it, and if you do, Special Summon 1 Thunder monster from your hand', kind: 'trigger', from: ['hand'], opt: 'hard', optKey: 'emi-reveal',
    tags: ['destroy', 'specialSummon'], speed: 1,
    trigger: (ev, c) => ev.t === 'toHand' && ev.uid === c.uid,
    condition: (s) => fieldCards(s, 0).length + fieldCards(s, 1).length > 0,
    activate: (ctx) => { emit(ctx.s, { t: 'reveal', uids: [ctx.card.uid], player: ctx.player }); ctx.data.t = targetFrom(ctx, oppFirst(ctx.s, ctx.player, [...fieldCards(ctx.s, 0), ...fieldCards(ctx.s, 1)]), T6.reveal); },
    resolve: (ctx) => destroyThenSummon(ctx, ctx.data.t as string),
  },
  fieldSearch(M6.EMI, 'emi', T6.emiAdd, (d) => isBlitz(d) && d.cardType === 'trap'),
] });
const whiskerNegateTarget = (s: GameState, p: PlayerId) => { const l = top(s); return l && !l.negated && l.controller !== p && l.monsterEffect && l.fromZone !== 'hand' ? l : undefined; };
const otherThunders = (s: GameState, p: PlayerId, except: string) => faceUpOf(s, p).filter((u) => u !== except && isThunder(s, u));
liteCard({ cardId: M6.WHISKER, note: 'Hand Quick Effect after a Blitzclique destruction (Special Summon up to 3 Thunders, destroy up to that many cards); field negate (bounce another Thunder as cost).', effects: [
  {
    id: 'm6-whisker-hand', cardId: M6.WHISKER, label: 'This turn a card was destroyed by your "Blitzclique" effect: reveal; Special Summon up to 3 Thunder monsters from your hand, then destroy up to that many cards on the field', kind: 'quick', from: ['hand'], opt: 'hard', optKey: 'whisker-hand',
    tags: ['specialSummon', 'destroy'], speed: 2,
    condition: (s, _c, p) => blitzDestroyed(s, p).length > 0 && freeMainZones(s, p).length > 0,
    activate: (ctx) => { emit(ctx.s, { t: 'reveal', uids: [ctx.card.uid], player: ctx.player }); },
    resolve: (ctx) => {
      const s = ctx.s; const p = ctx.player;
      lock(s, p);
      const pool = handThunders(s, p);
      const max = Math.min(3, pool.length, freeMainZones(s, p).length);
      if (!max) return;
      const picks = pickMany(ctx, T6.whiskerSS, optsOf(s, pool), 1, max);
      let n = 0;
      for (const u of picks) if (s.cards[u]?.loc.zone === 'hand' && specialSummon(ctx, u, {})) n++;
      const field = oppFirst(s, p, [...fieldCards(s, 0), ...fieldCards(s, 1)]);
      if (!n || !field.length) return;
      const kill = pickMany(ctx, T6.whiskerDestroy, optsOf(s, field, (u) => ({ group: s.cards[u].controller === p ? 'your field' : "opponent's field" })), 0, Math.min(n, field.length));
      for (const u of kill) if (s.cards[u] && isOnField(s.cards[u])) blitzDestroy(ctx, u);
    },
  },
  {
    id: 'm6-whisker-negate', cardId: M6.WHISKER, label: 'When a monster effect is activated (not in the hand): return 1 other Thunder you control to the hand; negate the activation, and if you do, destroy that monster', kind: 'quick', from: ['field'], opt: 'hard', optKey: 'whisker-negate',
    tags: ['negate', 'destroy'], speed: 2,
    condition: (s, c, p) => !!whiskerNegateTarget(s, p) && otherThunders(s, p, c.uid).length > 0,
    activate: (ctx) => {
      const l = whiskerNegateTarget(ctx.s, ctx.player)!;
      ctx.data.link = l.id; ctx.data.uid = l.uid; ctx.data.entry = l.entryId;
      const u = ctx.choose<string>(T6.whiskerCost, optsOf(ctx.s, otherThunders(ctx.s, ctx.player, ctx.card.uid)));
      toHand(ctx.s, u);
    },
    resolve: (ctx) => {
      const s = ctx.s; const l = s.chain.find((x) => x.id === ctx.data.link);
      if (!l || l.negated) return;
      negateLink(s, l.id, 'Whisker Blitzclique', 'activation');
      const u = ctx.data.uid as string;
      if (s.cards[u] && inMonsterZone(s.cards[u]) && s.cards[u].entryId === ctx.data.entry) blitzDestroy(ctx, u);
    },
  },
] });
const crackleTarget = (s: GameState, p: PlayerId) => { const l = top(s); return l && !l.negated && l.controller !== p && l.monsterEffect && (l.fromZone === 'mmz' || l.fromZone === 'emz') ? l : undefined; };
liteCard({ cardId: M6.CRACKLE, note: 'Hand Quick Effect on your turn: destroy the monster that activated on the field, Special Summon a Thunder. Its field send is not simulated.', effects: [{
  id: 'm6-crackle', cardId: M6.CRACKLE, label: "Opponent's turn, they activate a monster effect on the field: reveal; destroy that monster, and if you do, Special Summon 1 Thunder monster from your hand", kind: 'quick', from: ['hand'], opt: 'hard',
  tags: ['destroy', 'specialSummon'], speed: 2, oppTurnOnly: true,
  condition: (s, _c, p) => !!crackleTarget(s, p),
  activate: (ctx) => { const l = crackleTarget(ctx.s, ctx.player)!; ctx.data.uid = l.uid; ctx.data.entry = l.entryId; emit(ctx.s, { t: 'reveal', uids: [ctx.card.uid], player: ctx.player }); },
  resolve: (ctx) => { const u = ctx.data.uid as string; if (ctx.s.cards[u]?.entryId === ctx.data.entry) destroyThenSummon(ctx, u); },
}] });

// ---------------------------------------------------------------------------------------------- Spells / Traps
/** "If a card(s) is destroyed by your Blitzclique card's effect, while this card is in your GY": add this card to your hand. */
function gyRecursion(cardId: string, key: string): EffectDef {
  return {
    id: `m6-${key}-gy`, cardId, label: 'A card was destroyed by your "Blitzclique" card\'s effect: add this card from your GY to your hand', kind: 'trigger', from: ['gy'], opt: 'hard', optKey: `${key}-gy`,
    tags: ['gyToHand'], speed: 1,
    trigger: (ev, c, s) => ev.t === 'destroy' && ev.uid !== c.uid && blitzDestroyed(s, c.owner).includes(ev.uid) && presentInGYAt(s, c, ev),
    resolve: (ctx) => { if (ctx.card.loc.zone === 'gy') addFromZone(ctx, 'gy', (_d, u) => u === ctx.card.uid, 'Add this card'); },
  };
}
/** The card was already in the GY when the event happened. */
function presentInGYAt(s: GameState, c: CardInstance, ev: GameEvent): boolean {
  const idx = s.events.lastIndexOf(ev);
  if (idx < 0) return true;
  // It must not have arrived in the GY at or after that event (cards destroyed together do not see each other).
  for (let i = s.events.length - 1; i >= idx; i--) { const e = s.events[i]; if (e.t === 'toGY' && e.uid === c.uid) return false; }
  return true;
}
liteCard({ cardId: M6.COULOMB, note: 'Mech Beast Token to your field + search; GY recursion. No +500 ATK/DEF for monsters Summoned from the hand.', effects: [
  { id: 'm6-coulomb-activate', cardId: M6.COULOMB, label: 'Activate (Field Spell)', kind: 'spell', from: ['hand', 'set'], opt: 'none', tags: [], speed: 1, resolve: (ctx) => log(ctx.s, 'Hideout in the Sky, Coulomb is face-up') },
  {
    id: 'm6-coulomb-search', cardId: M6.COULOMB, label: 'Main Phase: Special Summon 1 "Mech Beast Token" to your opponent\'s field, and if you do, add 1 "Blitzclique" monster from your Deck', kind: 'ignition', from: ['field'], opt: 'hard',
    tags: ['specialSummon', 'search'], speed: 1,
    condition: (s, c, p) => c.loc.zone === 'field' && freeMainZones(s, other(p)).length > 0 && inZone(s, p, 'deck', (d) => isBlitz(d) && d.cardType === 'monster').length > 0,
    rule: 'An effect of a face-up Field Spell (not a card activation): Verdict of Anubis cannot answer it; Dominus Purge / Ash negate it (no token, no search). The Mech Beast Token lands on YOUR field: their Blitzclique cards then destroy it to start their chain.',
    resolve: (ctx) => { if (specialSummonToken(ctx, 'mech-beast-token', { toOpponent: true })) addFromDeck(ctx, (d) => isBlitz(d) && d.cardType === 'monster', T6.coulombAdd); },
  },
  gyRecursion(M6.COULOMB, 'coulomb'),
] });
const breakReturnable = (s: GameState, p: PlayerId) => faceUpOf(s, p).filter((u) => isThunder(s, u));
liteCard({ cardId: M6.BREAKAWAY, note: 'Both modes (place a Blitzclique Continuous Trap from the Deck; bounce a Thunder to destroy 1 card) + GY recursion.', effects: [
  {
    id: 'm6-breakaway-place', cardId: M6.BREAKAWAY, label: 'Place 1 "Blitzclique" Continuous Trap from your Deck face-up on your field', kind: 'spell', from: ['hand', 'set'], opt: 'hard', optKey: 'breakaway-1',
    tags: [], speed: 2,
    condition: (s, _c, p) => freeSpellTrapZones(s, p) > 1 && inZone(s, p, 'deck', (d) => isBlitz(d) && d.cardType === 'trap' && d.trapKind === 'continuous').length > 0,
    rule: 'A placement, not a search or activation: Ash, Droll and Dominus Purge cannot touch it; Verdict of Anubis can negate Breakaway itself.',
    resolve: (ctx) => {
      const s = ctx.s; const p = ctx.player;
      const pool = inZone(s, p, 'deck', (d) => isBlitz(d) && d.cardType === 'trap' && d.trapKind === 'continuous', true);
      if (!pool.length || freeSpellTrapZones(s, p) === 0) return;
      const u = ctx.choose<string>(T6.breakPlace, optsOf(s, pool));
      placeSpellTrap(s, u, true);
      log(s, `Placed ${cd(s, u).name} face-up from the Deck`);
    },
  },
  {
    id: 'm6-breakaway-destroy', cardId: M6.BREAKAWAY, label: 'Return 1 Thunder monster you control to the hand, then target 1 card on the field; destroy it', kind: 'spell', from: ['hand', 'set'], opt: 'hard', optKey: 'breakaway-2',
    tags: ['destroy'], speed: 2,
    condition: (s, c, p) => breakReturnable(s, p).length > 0 && [...fieldCards(s, 0), ...fieldCards(s, 1)].some((u) => u !== c.uid),
    activate: (ctx) => {
      const u = ctx.choose<string>(T6.breakReturn, optsOf(ctx.s, breakReturnable(ctx.s, ctx.player)));
      toHand(ctx.s, u);
      ctx.data.t = targetFrom(ctx, oppFirst(ctx.s, ctx.player, [...fieldCards(ctx.s, 0), ...fieldCards(ctx.s, 1)].filter((x) => x !== ctx.card.uid)), T6.breakTarget);
    },
    resolve: (ctx) => { const t = ctx.data.t as string; if (ctx.s.cards[t] && isOnField(ctx.s.cards[t])) blitzDestroy(ctx, t); },
  },
  gyRecursion(M6.BREAKAWAY, 'breakaway'),
] });
const altCosts = (s: GameState, p: PlayerId, self: string) => [...s.players[p].hand, ...fieldCards(s, p).filter((u) => s.cards[u].faceUp)].filter((u) => u !== self && isBlitz(cd(s, u)));
liteCard({ cardId: M6.ALTERNATOR, note: '−300 ATK/DEF per Thunder aura; search by shuffling a Blitzclique card; GY search.', effects: [
  { id: 'm6-alternator-activate', cardId: M6.ALTERNATOR, label: 'Activate (Continuous Trap)', kind: 'trap', from: ['set'], opt: 'none', tags: [], speed: 2, resolve: (ctx) => log(ctx.s, 'Blitzclique Alternator is face-up') },
  {
    id: 'm6-alternator-search', cardId: M6.ALTERNATOR, label: 'Shuffle 1 other "Blitzclique" card from your hand or face-up field into the Deck; add 1 Thunder monster with a different name from your Deck', kind: 'ignition', from: ['field'], opt: 'hard', optKey: 'alt-1',
    tags: ['search'], speed: 1,
    condition: (s, c, p) => altCosts(s, p, c.uid).length > 0 && inZone(s, p, 'deck', isThunderD).length > 0,
    activate: (ctx) => {
      const u = ctx.choose<string>(T6.altCost, optsOf(ctx.s, altCosts(ctx.s, ctx.player, ctx.card.uid)));
      ctx.data.name = cd(ctx.s, u).name;
      toDeck(ctx.s, u); shuffleDeck(ctx.s, ctx.player);
    },
    resolve: (ctx) => { addFromDeck(ctx, (d) => isThunderD(d) && d.name !== ctx.data.name, T6.altAdd); },
  },
  {
    id: 'm6-alternator-gy', cardId: M6.ALTERNATOR, label: 'Banish this card from your GY; add 1 "Blitzclique" Spell or "Hideout in the Sky, Coulomb" from your Deck', kind: 'ignition', from: ['gy'], opt: 'hard', optKey: 'alt-2',
    tags: ['search'], speed: 1,
    condition: (s, _c, p) => inZone(s, p, 'deck', (d) => (isBlitz(d) && d.cardType === 'spell') || d.id === M6.COULOMB).length > 0,
    activate: (ctx) => { banish(ctx.s, ctx.card.uid, { byPlayer: ctx.player }); },
    resolve: (ctx) => { addFromDeck(ctx, (d) => (isBlitz(d) && d.cardType === 'spell') || d.id === M6.COULOMB, T6.altGy); },
  },
] , continuous: [{ id: 'm6-alternator-aura', cardId: M6.ALTERNATOR, where: 'spellTrapZone', label: 'Monsters your opponent controls lose 300 ATK/DEF for each Thunder monster you control.', atkMod: (s, self, t) => (t.controller !== self.controller ? -300 * faceUpOf(s, self.controller).filter((u) => isThunder(s, u)).length : 0), defMod: (s, self, t) => (t.controller !== self.controller ? -300 * faceUpOf(s, self.controller).filter((u) => isThunder(s, u)).length : 0) }] });

export const blitzIds = M6;
export const m6Helpers = { blitzDestroyed, handThunders, isThunder, getCard, other };

/**
 * Dominus Traps (Purge, Impulse, Spark, Spiral) and Songs of the Dominators.
 * They can be activated from the HAND under a condition; doing so applies a drawback for the rest of the Duel
 * (Songs: until the end of the next turn). The drawback is applied when the card is activated from the hand.
 */
import { getCard, inArchetype } from '../../../cards';
import { register, setSupport, type EffectDef, type Ctx } from '../types';
import { targetFrom, opts, hasTarget, hasTrapInGY, canAffect, addFromDeck, monstersInGY, playerName } from '../helpers';
import { rememberTarget, sameTarget } from '../generic/handtraps';
import { log, other, allFieldCards, fieldMonsters, isOnField, banish, toHand, emit, toGY, destroy } from '../../state';
import { negateLink, sourceOf, specialSummon } from '../../commands';
import type { ChainLink, GameState } from '../../types';

const top = (s: GameState): ChainLink | undefined => s.chain[s.chain.length - 1];
function lockAttributes(ctx: Ctx, attrs: string[], card: string) {
  const f = ctx.s.players[ctx.player].flags;
  for (const a of attrs) if (!f.lockedAttributes.includes(a)) f.lockedAttributes.push(a);
  log(ctx.s, `${card} was activated from the hand: ${playerName(ctx.player)} cannot activate the effects of ${attrs.join(', ')} monsters for the rest of the Duel`);
}
/** "Negate that effect, then if you have a Trap in your GY, destroy that card." */
function negateThenDestroy(ctx: Ctx, by: string) {
  const s = ctx.s;
  const l = s.chain.find((x) => x.id === ctx.data.linkId);
  if (!l) return;
  negateLink(s, l.id, by, 'effect');
  if (!hasTrapInGY(s, ctx.player)) return;
  const c = s.cards[l.uid];
  if (!c) return;
  if (isOnField(c) && c.entryId === l.entryId) { destroy(s, c.uid, 'effect', { src: sourceOf(ctx) }); return; }
  if (c.loc.zone === 'hand' && l.fromZone === 'hand') { emit(s, { t: 'destroy', uid: c.uid, by: 'effect', player: c.controller, byPlayer: ctx.player }); toGY(s, c.uid, { byEffect: true, byPlayer: ctx.player }); log(s, `${getCard(c.cardId).name} is destroyed in the hand`); }
}
function dominusNegate(id: string, cardId: string, name: string, tag: 'search' | 'specialSummon', attrs: string[], what: string): EffectDef {
  return {
    id, cardId, label: `When a card or effect that ${what} is activated: negate that effect, then destroy that card if you have a Trap in your GY (from hand if your opponent controls a card)`, kind: 'trap', from: ['set', 'hand'], opt: 'none', oncePerTurnCard: true, tags: ['negate', 'destroy'], speed: 2,
    condition: (s, c, p) => { const l = top(s); if (!l || l.negated || !l.tags.includes(tag)) return false; return c.loc.zone === 'hand' ? allFieldCards(s, other(p)).length > 0 : true; },
    rule: `From the hand it is legal only while your opponent controls a card, and it locks YOUR ${attrs.join('/')} monster effects for the rest of the Duel (applied on activation; judge call: it stays even if this card is negated). It negates the EFFECT (a Continuous Spell/Trap stays), then destroys that card only if a Trap is already in your GY.`,
    activate: (ctx) => { ctx.data.linkId = top(ctx.s)!.id; if (ctx.link!.fromZone === 'hand') lockAttributes(ctx, attrs, name); },
    resolve: (ctx) => negateThenDestroy(ctx, name),
  };
}
const purge = dominusNegate('dominus-purge', 'dominus-purge', 'Dominus Purge', 'search', ['DARK', 'WATER', 'FIRE'], 'adds a card from the Deck to the hand');
const impulse = dominusNegate('dominus-impulse', 'dominus-impulse', 'Dominus Impulse', 'specialSummon', ['LIGHT', 'EARTH', 'WIND'], 'Special Summons a monster');

const spark: EffectDef = {
  id: 'dominus-spark', cardId: 'dominus-spark', label: 'Target 1 monster your opponent controls; banish it (then, with no Trap in your GY, they may Special Summon 1 monster from their hand)', kind: 'trap', from: ['set', 'hand'], opt: 'none', oncePerTurnCard: true, tags: ['banish'], speed: 2,
  condition: (s, c, p) => (c.loc.zone === 'hand' ? !!s.players[p].flags.oppHandOrGYMonsterEffectThisTurn : true) && hasTarget(s, p, c.uid, fieldMonsters(s, other(p)).map((m) => m.uid)),
  rule: 'From the hand only during a turn in which your opponent activated a monster effect in the hand or GY (a hand trap counts). Drawback from hand: no EARTH/WATER/FIRE/WIND monster effects for the rest of the Duel — that includes all of Odion\'s EARTH monsters.',
  activate: (ctx) => { if (ctx.link!.fromZone === 'hand') lockAttributes(ctx, ['EARTH', 'WATER', 'FIRE', 'WIND'], 'Dominus Spark'); const t = targetFrom(ctx, fieldMonsters(ctx.s, other(ctx.player)).map((m) => m.uid), 'Target 1 monster your opponent controls'); rememberTarget(ctx, t); ctx.data.target = t; },
  resolve: (ctx) => {
    const t = ctx.data.target as string;
    if (!sameTarget(ctx, t) || !canAffect(ctx, t, true)) return;
    banish(ctx.s, t, { byPlayer: ctx.player });
    if (hasTrapInGY(ctx.s, ctx.player)) return;
    const opp = other(ctx.player);
    const hand = ctx.s.players[opp].hand.filter((u) => getCard(ctx.s.cards[u].cardId).cardType === 'monster');
    if (!hand.length || !ctx.s.players[opp].mmz.includes(null)) return;
    const u = ctx.choose<string | null>('You may Special Summon 1 monster from your hand', [...opts(ctx.s, hand), { label: 'Do not Summon', value: null }], { player: opp });
    if (u) specialSummon(ctx, u, { player: opp, choosePosition: true });
  },
};
const spiral: EffectDef = {
  id: 'dominus-spiral', cardId: 'dominus-spiral', label: 'Target 1 monster your opponent controls; return it to the hand/Extra Deck (then, with no Trap in your GY, they may Special Summon 1 monster from their GY)', kind: 'trap', from: ['set', 'hand'], opt: 'none', oncePerTurnCard: true, tags: ['bounce'], speed: 2,
  condition: (s, c, p) => (c.loc.zone === 'hand' ? !!s.players[p].flags.oppHandOrGYMonsterEffectThisTurn : true) && hasTarget(s, p, c.uid, fieldMonsters(s, other(p)).map((m) => m.uid)),
  rule: 'From the hand only during a turn in which your opponent activated a monster effect in the hand or GY. Drawback from hand: no LIGHT/DARK monster effects for the rest of the Duel (painless for Odion, which is EARTH).',
  activate: (ctx) => { if (ctx.link!.fromZone === 'hand') lockAttributes(ctx, ['LIGHT', 'DARK'], 'Dominus Spiral'); const t = targetFrom(ctx, fieldMonsters(ctx.s, other(ctx.player)).map((m) => m.uid), 'Target 1 monster your opponent controls'); rememberTarget(ctx, t); ctx.data.target = t; },
  resolve: (ctx) => {
    const t = ctx.data.target as string;
    if (!sameTarget(ctx, t) || !canAffect(ctx, t, true)) return;
    toHand(ctx.s, t);
    if (hasTrapInGY(ctx.s, ctx.player)) return;
    const opp = other(ctx.player);
    const gy = monstersInGY(ctx.s, opp);
    if (!gy.length || !ctx.s.players[opp].mmz.includes(null)) return;
    const u = ctx.choose<string | null>('You may Special Summon 1 monster from your GY', [...opts(ctx.s, gy), { label: 'Do not Summon', value: null }], { player: opp });
    if (u) specialSummon(ctx, u, { player: opp, choosePosition: true });
  },
};
const songs: EffectDef = {
  id: 'songs-of-the-dominators', cardId: 'songs-of-the-dominators', label: 'When your opponent activates a monster effect on the field: negate it; then with a Trap in your GY you may add 1 "Dominus" card', kind: 'trap', from: ['set', 'hand'], opt: 'none', oncePerTurnCard: true, tags: ['negate', 'search'], speed: 2,
  condition: (s, c, p) => {
    const l = top(s);
    if (!l || l.negated || l.controller === p || !l.monsterEffect || !(l.fromZone === 'mmz' || l.fromZone === 'emz')) return false;
    return c.loc.zone === 'hand' ? monstersInGY(s, p).length === 0 : true;
  },
  rule: 'From the hand only if you have no monsters in your GY; then you cannot activate effects of monsters in your hand, GY or banishment until the end of the NEXT turn (hand traps included).',
  activate: (ctx) => {
    ctx.data.linkId = top(ctx.s)!.id;
    if (ctx.link!.fromZone === 'hand') { ctx.s.players[ctx.player].flags.handGYBanishedLockUntilTurn = ctx.s.turn + 1; log(ctx.s, 'Songs of the Dominators from the hand: no effects of monsters in your hand, GY or banishment until the end of the next turn'); }
  },
  resolve: (ctx) => {
    const l = ctx.s.chain.find((x) => x.id === ctx.data.linkId);
    if (l) negateLink(ctx.s, l.id, 'Songs of the Dominators', 'effect');
    if (!hasTrapInGY(ctx.s, ctx.player)) return;
    addFromDeck(ctx, (d) => inArchetype(d.name, 'Dominus'), 'You may add 1 "Dominus" card from your Deck', true);
  },
};

register([purge, impulse, spark, spiral, songs]);
setSupport('dominus-purge', 'full');
setSupport('dominus-impulse', 'full');
setSupport('dominus-spark', 'full');
setSupport('dominus-spiral', 'full');
setSupport('songs-of-the-dominators', 'full');

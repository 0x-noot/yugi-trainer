/** Counter Traps (Spell Speed 3): the Solemn family. Only another Spell Speed 3 effect can be chained to them. */
import { getCard } from '../../../cards';
import { register, setSupport, type EffectDef, type Ctx } from '../types';
import { opts, reveal } from '../helpers';
import { banish, log, other, isOnField, toGY, emit, destroy } from '../../state';
import { negateLink, negateSummon, payLP, canPayLP, sourceOf } from '../../commands';
import type { ChainLink, GameState, PlayerId } from '../../types';

const top = (s: GameState): ChainLink | undefined => s.chain[s.chain.length - 1];
/** In the Summon-negation window, against the other player's Summon. */
export function summonWindowFor(s: GameState, p: PlayerId, specialOnly = false): boolean {
  if (s.window?.kind !== 'summon' || !s.summoning || s.summoning.player === p) return false;
  if (specialOnly && (s.summoning.kind === 'normal' || s.summoning.kind === 'tribute' || s.summoning.kind === 'flip')) return false;
  return true;
}
/**
 * "Negate the activation, and if you do, destroy it": negate the Chain Link's ACTIVATION and destroy the card that
 * activated it (wherever it still is). Returns null (nothing destroyed) when the activation cannot be negated
 * ("the activation cannot be negated", Magical Meltdown) — the "and if you do" part then does not happen.
 */
export function negateAndDestroy(ctx: Ctx, linkId: number, by: string, how: 'destroy' | 'banish' = 'destroy'): string | null {
  const s = ctx.s;
  const l = s.chain.find((x) => x.id === linkId);
  if (!l) return null;
  if (!negateLink(s, l.id, by, 'activation')) return null;
  const c = s.cards[l.uid];
  if (!c) return null;
  const same = isOnField(c) ? c.entryId === l.entryId : c.loc.zone === 'hand' && l.fromZone === 'hand';
  if (!same) return null;
  if (how === 'banish') { banish(s, c.uid, { byPlayer: ctx.player }); return c.uid; }
  if (isOnField(c)) return destroy(s, c.uid, 'effect', { src: sourceOf(ctx) }) ? c.uid : null;
  emit(s, { t: 'destroy', uid: c.uid, by: 'effect', player: c.controller, byPlayer: ctx.player });
  toGY(s, c.uid, { byEffect: true, byPlayer: ctx.player });
  return c.uid;
}
function summonOrActivation(ctx: Ctx, specialOnly = false) {
  if (summonWindowFor(ctx.s, ctx.player, specialOnly)) { ctx.data.mode = 'summon'; return; }
  ctx.data.mode = 'activation';
  ctx.data.linkId = top(ctx.s)!.id;
}
function resolveSummonOrActivation(ctx: Ctx, name: string) {
  if (ctx.data.mode === 'summon') { negateSummon(ctx.s, name); return; }
  negateAndDestroy(ctx, ctx.data.linkId as number, name);
}

const warning: EffectDef = {
  id: 'solemn-warning', cardId: 'solemn-warning', label: 'Pay 2000 LP: negate a Summon, or the activation of a card/monster effect that Special Summons, and destroy it', kind: 'trap', from: ['set'], opt: 'none', tags: ['negate', 'destroy'], speed: 3, negatesSummon: true,
  condition: (s, _c, p) => {
    if (!canPayLP(s, p, 2000)) return false;
    if (summonWindowFor(s, p)) return true;
    const l = top(s);
    return !!l && !l.negated && ((l.cardActivation && l.cardType !== 'monster') || l.monsterEffect) && l.tags.includes('specialSummon');
  },
  rule: 'It also negates Summons that start no Chain (Normal/Tribute Summons, Link/Xyz/Synchro Summons, "Special Summoned by its own procedure" like Black Chaos or Divine Serpent Apophis). A Summon made while an effect resolves cannot be negated: answer the activation instead.',
  activate: (ctx) => { payLP(ctx, 2000); summonOrActivation(ctx); },
  resolve: (ctx) => resolveSummonOrActivation(ctx, 'Solemn Warning'),
};
const judgment: EffectDef = {
  id: 'solemn-judgment', cardId: 'solemn-judgment', label: 'Pay half your LP: negate a Summon or a Spell/Trap Card activation, and destroy that card', kind: 'trap', from: ['set'], opt: 'none', tags: ['negate', 'destroy'], speed: 3, negatesSummon: true,
  condition: (s, _c, p) => { if (s.players[p].lp < 2) return false; if (summonWindowFor(s, p)) return true; const l = top(s); return !!l && !l.negated && l.cardActivation && l.cardType !== 'monster'; },
  activate: (ctx) => { payLP(ctx, Math.floor(ctx.s.players[ctx.player].lp / 2)); summonOrActivation(ctx); },
  resolve: (ctx) => resolveSummonOrActivation(ctx, 'Solemn Judgment'),
};
const strike: EffectDef = {
  id: 'solemn-strike', cardId: 'solemn-strike', label: 'Pay 1500 LP: negate a Special Summon or a monster effect activation, and destroy that card', kind: 'trap', from: ['set'], opt: 'none', tags: ['negate', 'destroy'], speed: 3, negatesSummon: true,
  condition: (s, _c, p) => { if (!canPayLP(s, p, 1500)) return false; if (summonWindowFor(s, p, true)) return true; const l = top(s); return !!l && !l.negated && l.monsterEffect; },
  activate: (ctx) => { payLP(ctx, 1500); summonOrActivation(ctx, true); },
  resolve: (ctx) => resolveSummonOrActivation(ctx, 'Solemn Strike'),
};
const faceDownTraps = (s: GameState, p: PlayerId, except: string) => s.players[p].stz.filter((u): u is string => !!u && u !== except && !s.cards[u].faceUp && getCard(s.cards[u].cardId).cardType === 'trap');
const accusation: EffectDef = {
  id: 'solemn-accusation', cardId: 'solemn-accusation', label: 'When a Spell/Trap Card is activated: pay 1500 LP (negate + destroy + name lock) or 3000 LP (negate + banish + banish that name from hand and Deck)', kind: 'trap', from: ['set'], opt: 'none', tags: ['negate'], speed: 3,
  setTurnActivation: (s, c, p) => faceDownTraps(s, p, c.uid).length > 0,
  condition: (s, _c, p) => { if (!canPayLP(s, p, 1500)) return false; const l = top(s); return !!l && !l.negated && l.cardActivation && l.cardType !== 'monster'; },
  rule: 'Can be activated the turn it was Set by revealing another face-down Trap you control. The 1500 LP mode stops every copy of that card for the rest of the turn.',
  activate: (ctx) => {
    if (ctx.data.setTurnSelf) {
      const cands = faceDownTraps(ctx.s, ctx.player, ctx.card.uid);
      const r = ctx.choose<string>('Reveal 1 other face-down Trap you control', opts(ctx.s, cands));
      reveal(ctx, [r]);
    }
    const modes = [{ label: 'Pay 1500 LP: negate, destroy, and lock that card name this turn', value: 1500 }];
    if (canPayLP(ctx.s, ctx.player, 3000)) modes.push({ label: 'Pay 3000 LP: negate, banish, and your opponent banishes every copy from hand and Deck', value: 3000 });
    const mode = ctx.choose<number>('Activate 1 of these effects', modes);
    payLP(ctx, mode);
    ctx.data.mode = mode;
    ctx.data.linkId = top(ctx.s)!.id;
  },
  resolve: (ctx) => {
    const l = ctx.s.chain.find((x) => x.id === ctx.data.linkId);
    if (!l) return;
    const name = getCard(l.cardId).name;
    if (ctx.data.mode === 1500) {
      const done = negateAndDestroy(ctx, l.id, 'Solemn Accusation');
      if (done) { for (const p of [0, 1] as PlayerId[]) ctx.s.players[p].flags.bannedNamesThisTurn.push(name); log(ctx.s, `Neither player can activate "${name}" for the rest of this turn`); }
      return;
    }
    const done = negateAndDestroy(ctx, l.id, 'Solemn Accusation', 'banish');
    if (done) {
      const opp = other(ctx.player);
      for (const u of [...ctx.s.players[opp].hand, ...ctx.s.players[opp].deck]) if (getCard(ctx.s.cards[u].cardId).name === name) banish(ctx.s, u, { byPlayer: ctx.player });
      log(ctx.s, `Your opponent banishes every "${name}" from their hand and Deck`);
    }
  },
};

register([warning, judgment, strike, accusation]);
setSupport('solemn-warning', 'full');
setSupport('solemn-judgment', 'full');
setSupport('solemn-strike', 'full');
setSupport('solemn-accusation', 'full');

/**
 * M7 side-deck cards the Lite AI sides in against Odion: Mistaken Arrest and Forbidden Droplet (Lite versions).
 */
import { getCard } from '../../../cards';
import { negateCardEffects } from '../../../engine/effects/helpers';
import { log, toGY, other, isEffectMonsterNow, currentAtk, inMonsterZone } from '../../../engine/state';
import type { GameState, PlayerId } from '../../../engine/types';
import { liteCard, optsOf, cd, top, faceUpOf, fieldCards, pickMany } from '../common';

liteCard({
  cardId: 'mistaken-arrest',
  note: 'Neither player can add cards from the Deck to the hand (except by drawing) until the end of the activator\'s next turn.',
  effects: [{
    id: 'm7-mistaken-arrest', cardId: 'mistaken-arrest', label: 'Until the end of your next turn, neither player can add cards from their Deck to their hand except by drawing them', kind: 'spell', from: ['hand', 'set'], opt: 'none',
    tags: [], speed: 2,
    rule: 'It stops Treasures of the Kings, The Man with the Mark and Primite Lordly Lode searches. It is a Quick-Play Spell Card: Verdict of Anubis can negate it.',
    resolve: (ctx) => {
      const s = ctx.s; const p = ctx.player;
      const until = s.turnPlayer === p ? s.turn + 2 : s.turn + 1;
      s.players[p].flags.duelMem.m7Arrest = Math.max(Number(s.players[p].flags.duelMem.m7Arrest ?? 0), until);
      for (const q of [0, 1] as PlayerId[]) s.players[q].flags.noAddFromDeck = true;
      log(s, `Mistaken Arrest: no adds from the Deck until the end of turn ${until}`);
    },
  }],
  continuous: [{
    id: 'm7-mistaken-arrest-lock', cardId: 'mistaken-arrest', where: 'gy', unnegatable: true,
    active: (s, self) => s.turn <= Number(s.players[self.owner].flags.duelMem.m7Arrest ?? 0),
    stateEffect: (s) => { for (const q of [0, 1] as PlayerId[]) s.players[q].flags.noAddFromDeck = true; },
  }],
});

const dropletPool = (s: GameState, p: PlayerId, self: string) => [...s.players[p].hand, ...fieldCards(s, p)].filter((u) => u !== self);
const dropletTargets = (s: GameState, p: PlayerId) => faceUpOf(s, other(p)).filter((u) => isEffectMonsterNow(s, u));
liteCard({
  cardId: 'forbidden-droplet',
  note: 'Send cards from your hand/field; that many of their Effect Monsters are halved and negated this turn (non-targeting). They cannot respond with cards of the sent types.',
  effects: [{
    id: 'm7-forbidden-droplet', cardId: 'forbidden-droplet', label: 'Send any number of other cards from your hand/field to the GY; that many Effect Monsters your opponent controls have their ATK halved and effects negated this turn', kind: 'spell', from: ['hand', 'set'], opt: 'none', oncePerTurnCard: true,
    tags: ['negate'], speed: 2,
    condition: (s, c, p) => dropletTargets(s, p).length > 0 && dropletPool(s, p, c.uid).length > 0,
    rule: 'In response, you cannot activate cards of the same original type as the cards they sent: if they sent only monsters and Spells, your Traps (Verdict of Anubis) can still respond.',
    activate: (ctx) => {
      const s = ctx.s; const n = Math.min(dropletTargets(s, ctx.player).length, dropletPool(s, ctx.player, ctx.card.uid).length);
      const pick = pickMany(ctx, 'Forbidden Droplet: send which cards to the GY (cost)?', optsOf(s, dropletPool(s, ctx.player, ctx.card.uid)), 1, n);
      ctx.data.types = [...new Set(pick.map((u) => cd(s, u).cardType))];
      ctx.data.n = pick.length;
      for (const u of pick) toGY(s, u, { byPlayer: ctx.player });
    },
    resolve: (ctx) => {
      const s = ctx.s; const pool = dropletTargets(s, ctx.player);
      if (!pool.length) return;
      const n = Math.min(Number(ctx.data.n ?? 1), pool.length);
      const picks = n >= pool.length ? pool : pickMany(ctx, 'Forbidden Droplet: choose which Effect Monsters', optsOf(s, pool), n, n);
      for (const u of picks) {
        const c = s.cards[u];
        if (!c || !inMonsterZone(c) || !c.faceUp) continue;
        if (negateCardEffects(ctx, u, 'turn')) c.atkMod -= Math.floor(currentAtk(s, u) / 2);
      }
    },
  }],
  continuous: [{
    id: 'm7-forbidden-droplet-lock', cardId: 'forbidden-droplet', where: 'spellTrapZone', unnegatable: true,
    forbidActivation: (s, self, player, card) => {
      const t = top(s);
      if (!t || t.uid !== self.uid || t.effectId !== 'm7-forbidden-droplet' || player === self.controller) return null;
      const types = (t.data.types as string[] | undefined) ?? [];
      return types.includes(getCard(card.cardId).cardType) ? 'You cannot respond to Forbidden Droplet with a card of the same type as the cards sent for it' : null;
    },
  }],
});

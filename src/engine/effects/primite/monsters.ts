/**
 * Primite Traps monsters: the Normal Monsters (no effects), Odd-Eyes Arc Pendulum Dragon (Pendulum Normal Monster: its
 * Pendulum Effect works in a Pendulum Zone) and Eldlich the Golden Lord.
 */
import { getCard, inArchetype } from '../../../cards';
import { register, setSupport, type EffectDef } from '../types';
import { addTimedMod } from '../../continuous';
import { targetFrom, opts, hasTarget, canAffect, uniqueByCard } from '../helpers';
import { rememberTarget, sameTarget } from '../generic/handtraps';
import { log, toGY, toHand, allFieldCards, spellTrapsControlled, freeMainZones, currentName, data, inMonsterZone } from '../../state';
import { specialSummon } from '../../commands';
import { summonForbidden } from '../../continuous';
import type { GameState, PlayerId } from '../../types';
import { untilOppTurnEnd } from './engine';

// ---------------------------------------------------------------- Normal Monsters
for (const id of ['dark-magician', 'gemini-elf', 'gil-garth', 'la-jinn-the-mystical-genie-of-the-lamp', 'opticlops']) setSupport(id, 'full', 'Normal Monster (no effect): Lordly Lode and Primite Roar Summon it; negation cannot touch it.');

// ---------------------------------------------------------------- Odd-Eyes Arc Pendulum Dragon (Pendulum Effect)
const isOddEyes = (name: string) => inArchetype(name, 'Odd-Eyes');
const oddEyesSources = (s: GameState, p: PlayerId) => uniqueByCard(s, [...s.players[p].hand, ...s.players[p].deck, ...s.players[p].gy].filter((u) => {
  const d = data(s, u);
  return d.cardType === 'monster' && isOddEyes(d.name) && d.monsterKind !== 'xyz' && d.monsterKind !== 'link' && summonForbidden(s, p, d.id, 'special', true, s.cards[u].loc.zone) === null;
}));
const arcPendulum: EffectDef = {
  id: 'arc-pendulum-pscale', cardId: 'odd-eyes-arc-pendulum-dragon', label: 'Pendulum Effect: an "Odd-Eyes" card you control was destroyed: Special Summon 1 "Odd-Eyes" monster from your hand, Deck or GY', kind: 'trigger', from: ['pzone'], opt: 'hard', tags: ['specialSummon', 'ssFromDeck', 'ssFromGY'], speed: 1,
  trigger: (ev, c, s) => ev.t === 'destroy' && ev.player === c.controller && ev.uid !== c.uid && isOddEyes(getCard(s.cards[ev.uid].cardId).name),
  condition: (s, _c, p) => freeMainZones(s, p).length > 0 && oddEyesSources(s, p).length > 0,
  rule: 'Only while this card is in your Pendulum Zone (a Spell Card there, so it is a Spell effect). As a monster it is a Normal Monster with no effect.',
  resolve: (ctx) => {
    const cands = oddEyesSources(ctx.s, ctx.player);
    if (!cands.length || !freeMainZones(ctx.s, ctx.player).length) return;
    const u = ctx.choose<string>('Special Summon 1 "Odd-Eyes" monster from your hand, Deck or GY', opts(ctx.s, cands, (x) => ({ group: ctx.s.cards[x].loc.zone })));
    specialSummon(ctx, u, { choosePosition: true });
  },
};
setSupport('odd-eyes-arc-pendulum-dragon', 'full', 'Pendulum Normal Monster. Its Pendulum Effect works in a Pendulum Zone; Pendulum Summoning is not simulated (RULES_SCOPE §5). When it would go from the field to the GY it goes face-up to the Extra Deck instead.');

// ---------------------------------------------------------------- Eldlich the Golden Lord
const spellTrapsInHand = (s: GameState, p: PlayerId, self: string) => s.players[p].hand.filter((u) => u !== self && getCard(s.cards[u].cardId).cardType !== 'monster');
const fieldTargets = (s: GameState) => [...allFieldCards(s, 0), ...allFieldCards(s, 1)].map((c) => c.uid);
const zombiesInHand = (s: GameState, p: PlayerId) => uniqueByCard(s, s.players[p].hand.filter((u) => { const d = data(s, u); return d.cardType === 'monster' && d.monsterType === 'Zombie' && summonForbidden(s, p, d.id, 'special', true, 'hand') === null; }));
const eldlich: EffectDef[] = [
  {
    id: 'eldlich-send', cardId: 'eldlich-the-golden-lord', label: 'Send this card and 1 Spell/Trap from your hand to the GY, then target 1 card on the field; send it to the GY', kind: 'ignition', from: ['hand'], opt: 'hard', tags: [], speed: 1,
    condition: (s, c, p) => spellTrapsInHand(s, p, c.uid).length > 0 && hasTarget(s, p, c.uid, fieldTargets(s)),
    rule: 'Sending to the GY is not destroying: it gets past "cannot be destroyed" (Arc Rebellion, Bagooska in Attack Position). Both cards from your hand are the cost.',
    activate: (ctx) => {
      const s = ctx.s;
      const st = ctx.choose<string>('Send 1 Spell/Trap from your hand to the GY (cost)', opts(s, spellTrapsInHand(s, ctx.player, ctx.card.uid)));
      toGY(s, ctx.card.uid, { byPlayer: ctx.player, effectCard: ctx.card.uid });
      toGY(s, st, { byPlayer: ctx.player, effectCard: ctx.card.uid });
      log(s, `Sent Eldlich the Golden Lord and ${getCard(s.cards[st].cardId).name} to the GY (cost)`);
      const t = targetFrom(ctx, fieldTargets(s), 'Target 1 card on the field');
      rememberTarget(ctx, t); ctx.data.target = t;
    },
    resolve: (ctx) => {
      const t = ctx.data.target as string;
      if (!sameTarget(ctx, t)) { log(ctx.s, 'Eldlich: the target is gone'); return; }
      if (!canAffect(ctx, t, true)) { log(ctx.s, `${currentName(ctx.s, t)} is unaffected`); return; }
      const name = currentName(ctx.s, t);
      toGY(ctx.s, t, { byEffect: true, effectCard: ctx.card.uid, byPlayer: ctx.player });
      log(ctx.s, `Eldlich sends ${name} to the GY`);
    },
  },
  {
    id: 'eldlich-return', cardId: 'eldlich-the-golden-lord', label: 'Send 1 Spell/Trap you control to the GY: add this card from the GY to your hand, then you can Special Summon 1 Zombie from your hand (+1000 ATK/DEF, cannot be destroyed by card effects until the end of your opponent\'s turn)', kind: 'ignition', from: ['gy'], opt: 'hard', tags: ['gyToHand', 'specialSummon'], speed: 1,
    condition: (s, _c, p) => spellTrapsControlled(s, p).length > 0,
    rule: 'The Spell/Trap you send is the cost (face-down ones too). Do not send a Call of the Haunted that holds a monster: when it leaves the field, that monster is destroyed. The Zombie can be Eldlich itself (or Ash Blossom).',
    activate: (ctx) => {
      const s = ctx.s;
      const u = ctx.choose<string>('Send 1 Spell/Trap you control to the GY (cost)', opts(s, spellTrapsControlled(s, ctx.player).map((c) => c.uid)));
      const name = s.cards[u].faceUp ? currentName(s, u) : 'a Set card';
      toGY(s, u, { byPlayer: ctx.player, effectCard: ctx.card.uid });
      log(s, `Sent ${name} to the GY (cost)`);
    },
    resolve: (ctx) => {
      const s = ctx.s;
      if (ctx.card.loc.zone !== 'gy') { log(s, 'Eldlich is no longer in the GY'); return; }
      toHand(s, ctx.card.uid);
      log(s, 'Eldlich the Golden Lord returns to the hand');
      const cands = zombiesInHand(s, ctx.player);
      if (!cands.length || !freeMainZones(s, ctx.player).length) return;
      const u = ctx.choose<string | null>('Then you can Special Summon 1 Zombie monster from your hand', [...opts(s, cands), { label: 'Do not Summon', value: null }]);
      if (!u) return;
      if (!specialSummon(ctx, u, { choosePosition: true })) return;
      const c = s.cards[u];
      if (!inMonsterZone(c)) return;
      addTimedMod(s, c, { atk: 1000, def: 1000, noEffectDestroy: true, untilTurn: untilOppTurnEnd(s, ctx.player), by: 'Eldlich the Golden Lord' });
      log(s, `${currentName(s, u)} gains 1000 ATK/DEF and cannot be destroyed by card effects until the end of your opponent's turn`);
    },
  },
];
register([arcPendulum, ...eldlich]);
setSupport('eldlich-the-golden-lord', 'full');

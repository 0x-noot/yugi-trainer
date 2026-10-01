/**
 * The "Apophis" Trap Monsters and Divine Serpent Apophis.
 * A Trap Monster Special Summons itself as a Normal Monster while remaining a Trap Card (it occupies a Main Monster
 * Zone, counts as a Continuous Trap you control, and goes to the GY as a Trap).
 */
import { getCard, inArchetype, mentions } from '../../../cards';
import { register, setSupport, type EffectDef } from '../types';
import { registerSummonCondition } from '../../continuous';
import { registerProcedure, registerFusion } from '../../summon';
import { setFromDeck, addFromDeck, targetFrom, opts, hasTarget, destroyBy, negateCardEffects, setCard, uniqueByCard } from '../helpers';
import { rememberTarget, sameTarget } from '../generic/handtraps';
import { TEMPLE } from './temple';
import { log, other, allFieldCards, fieldMonsters, spellTrapsControlled, currentName, inMonsterZone, toGY, freeSpellTrapZones } from '../../state';
import { summonSelfAsTrapMonster, canSummonTrapMonster } from '../../commands';
import type { GameState, PlayerId } from '../../types';

const isApophisTrap = (d: { name: string; cardType: string }) => d.cardType === 'trap' && inArchetype(d.name, 'Apophis');
/** Face-up Continuous Traps a player controls (Trap Monsters included). */
export function continuousTrapsControlled(s: GameState, p: PlayerId): string[] {
  return spellTrapsControlled(s, p).filter((c) => c.faceUp && getCard(c.cardId).cardType === 'trap' && getCard(c.cardId).trapKind === 'continuous').map((c) => c.uid);
}

// ---------------------------------------------------------------- Apophis the Serpent
const serpent: EffectDef[] = [
  {
    id: 'apophis-serpent-activate', cardId: 'apophis-the-serpent', label: 'Special Summon this card as a Normal Monster (Level 4, 1600/1800), then you can Set 1 "Apophis" Trap from your Deck (it can be activated this turn)', kind: 'trap', from: ['set'], opt: 'hard', tags: ['specialSummon', 'setFromDeck'], speed: 2,
    condition: (s, _c, p) => canSummonTrapMonster(s, p, 'apophis-the-serpent'),
    rule: 'The Trap Set by it "can be activated this turn": flip it in the same Chain window or later this turn. Setting from the Deck is not a search (Ash/Dominus Purge cannot stop it); the Special Summon can be answered by Dominus Impulse / Solemn Warning.',
    resolve: (ctx) => {
      if (!summonSelfAsTrapMonster(ctx)) return;
      if (freeSpellTrapZones(ctx.s, ctx.player) === 0) return;
      setFromDeck(ctx, (d) => isApophisTrap(d) && d.name !== 'Apophis the Serpent', 'Set 1 "Apophis" Trap from your Deck (it can be activated this turn)', { optional: true, canActivateThisTurn: true });
    },
  },
  {
    id: 'apophis-serpent-gy', cardId: 'apophis-the-serpent', label: 'Sent to the GY: add 1 "Embodiment of Apophis" from your Deck', kind: 'trigger', from: ['gy'], opt: 'hard', tags: ['search'], speed: 1,
    trigger: (ev, c) => ev.t === 'toGY' && ev.uid === c.uid,
    condition: (s, _c, p) => s.players[p].deck.some((u) => s.cards[u].cardId === 'embodiment-of-apophis'),
    resolve: (ctx) => { addFromDeck(ctx, (d) => d.name === 'Embodiment of Apophis', 'Add 1 "Embodiment of Apophis"'); },
  },
];

// ---------------------------------------------------------------- Apophis the Swamp Deity
const swamp: EffectDef = {
  id: 'apophis-swamp-activate', cardId: 'apophis-the-swamp-deity', label: 'Main Phase: Special Summon this card as a Normal Monster (Level 6, 2000/2200), then negate face-up cards your opponent controls, up to the number of your other Continuous Traps', kind: 'trap', from: ['set'], opt: 'none', tags: ['specialSummon', 'negate'], speed: 2, phases: ['main1', 'main2'],
  condition: (s, _c, p) => canSummonTrapMonster(s, p, 'apophis-the-swamp-deity'),
  rule: 'Count your OTHER face-up Continuous Traps when it resolves (face-up Apophis the Serpent monsters count: they are still Continuous Traps). Only during a Main Phase (either player\'s).',
  resolve: (ctx) => {
    if (!summonSelfAsTrapMonster(ctx)) return;
    const n = continuousTrapsControlled(ctx.s, ctx.player).filter((u) => u !== ctx.card.uid).length;
    const cands = allFieldCards(ctx.s, other(ctx.player)).filter((c) => c.faceUp).map((c) => c.uid);
    if (!n || !cands.length) { log(ctx.s, `Apophis the Swamp Deity: ${n} other Continuous Trap(s): nothing to negate`); return; }
    const picks = ctx.chooseMany<string>(`Negate the effects of up to ${n} face-up card(s) your opponent controls (this turn)`, opts(ctx.s, cands), 0, Math.min(n, cands.length));
    for (const u of picks) negateCardEffects(ctx, u, 'turn');
  },
};

// ---------------------------------------------------------------- Embodiment of Apophis
const embodiment: EffectDef = {
  id: 'embodiment-activate', cardId: 'embodiment-of-apophis', label: 'Either player\'s Main Phase: Special Summon this card as a Normal Monster (Level 4, 1600/1800)', kind: 'trap', from: ['set'], opt: 'none', tags: ['specialSummon'], speed: 2, phases: ['main1', 'main2'],
  condition: (s, _c, p) => canSummonTrapMonster(s, p, 'embodiment-of-apophis'),
  resolve: (ctx) => { summonSelfAsTrapMonster(ctx); },
};

// ---------------------------------------------------------------- Divine Serpent Apophis
const DIVINE = 'divine-serpent-apophis';
const apophisMonsters = (s: GameState, p: PlayerId) => fieldMonsters(s, p).filter((m) => m.faceUp && inArchetype(currentName(s, m.uid), 'Apophis')).map((m) => m.uid);
registerFusion(DIVINE, { text: '2 monsters that mention "Temple of the Kings"', min: 2, max: 2, check: (s, uids) => uids.every((u) => mentions(getCard(s.cards[u].cardId), TEMPLE) && getCard(s.cards[u].cardId).cardType === 'monster') });
registerSummonCondition(DIVINE, (_s, _p, _id, kind, byEffect) => (byEffect && kind !== 'fusion' ? 'Must be either Fusion Summoned, or Special Summoned by Tributing 2 "Apophis" monsters' : null));
registerProcedure([{
  id: 'divine-serpent-tribute', cardId: DIVINE, label: 'Special Summon by Tributing 2 "Apophis" monsters', from: ['extra'], kind: 'special',
  condition: (s, p) => apophisMonsters(s, p).length >= 2,
  perform: (ctx) => {
    const cands = apophisMonsters(ctx.s, ctx.player);
    const picks = cands.length === 2 ? cands : ctx.chooseMany<string>('Tribute 2 "Apophis" monsters', opts(ctx.s, cands), 2, 2);
    for (const u of picks) toGY(ctx.s, u, { asMaterial: 'tribute', byPlayer: ctx.player });
    return { materials: [] };
  },
}]);
const divine: EffectDef[] = [
  {
    id: 'divine-serpent-set', cardId: DIVINE, label: 'Target up to 3 "Apophis" Traps with different names in your GY; Set them', kind: 'ignition', from: ['field'], opt: 'soft', tags: [], speed: 1,
    condition: (s, c, p) => freeSpellTrapZones(s, p) > 0 && hasTarget(s, p, c.uid, s.players[p].gy.filter((u) => isApophisTrap(getCard(s.cards[u].cardId)))),
    activate: (ctx) => {
      const pool = uniqueByCard(ctx.s, ctx.s.players[ctx.player].gy.filter((u) => isApophisTrap(getCard(ctx.s.cards[u].cardId))));
      const max = Math.min(3, pool.length, freeSpellTrapZones(ctx.s, ctx.player));
      const picks = ctx.chooseMany<string>('Target up to 3 "Apophis" Traps with different names in your GY', opts(ctx.s, pool), 1, max);
      ctx.link!.targets.push(...picks);
    },
    resolve: (ctx) => { for (const u of ctx.link!.targets) if (ctx.s.cards[u]?.loc.zone === 'gy') setCard(ctx, u); },
  },
  {
    id: 'divine-serpent-destroy', cardId: DIVINE, label: 'A Trap Card is activated: target 1 card your opponent controls; destroy it', kind: 'trigger', armed: true, from: ['field'], opt: 'soft', tags: ['destroy'], speed: 2,
    trigger: (ev, c, s) => ev.t === 'activate' && ev.cardActivation && ev.cardType === 'trap' && inMonsterZone(c) && c.faceUp && s.battle?.stage !== 'damage',
    condition: (s, c, p) => hasTarget(s, p, c.uid, allFieldCards(s, other(p)).map((x) => x.uid)),
    rule: 'Any Trap Card activation (yours OR your opponent\'s) lets it destroy 1 card they control, once per turn. It is chained right after that Trap.',
    activate: (ctx) => { const t = targetFrom(ctx, allFieldCards(ctx.s, other(ctx.player)).map((x) => x.uid), 'Target 1 card your opponent controls'); rememberTarget(ctx, t); ctx.data.target = t; },
    resolve: (ctx) => { const t = ctx.data.target as string; if (sameTarget(ctx, t)) destroyBy(ctx, t); },
  },
];

register([...serpent, swamp, embodiment, ...divine]);
setSupport('apophis-the-serpent', 'full');
setSupport('apophis-the-swamp-deity', 'full');
setSupport('embodiment-of-apophis', 'full');
setSupport(DIVINE, 'full', 'Fusion Summon needs a Fusion Spell (none in the list); the Tribute procedure is its main way in.');

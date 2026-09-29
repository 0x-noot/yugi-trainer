/**
 * Paleozoic Olenoides: a Normal Trap (destroy 1 Spell/Trap) whose GY effect Special Summons it as a Normal Monster
 * (Aqua/WATER/Level 2/ATK 1200/DEF 0) when a Trap Card is activated. Summoned this way it is NOT a Trap Card, it is
 * unaffected by monster effects, and it is banished when it leaves the field.
 */
import { getCard } from '../../../cards';
import { register, setSupport, type EffectDef } from '../types';
import { registerContinuous, summonForbidden } from '../../continuous';
import { targetFrom, destroyBy, hasTarget } from '../helpers';
import { rememberTarget, sameTarget } from '../generic/handtraps';
import { log, spellTrapsControlled, freeMainZones, placeMonster, markSummon } from '../../state';
import { zoneLabel } from '../../ctx';
import type { GameState, Location } from '../../types';

const ID = 'paleozoic-olenoides';
const spellTrapTargets = (s: GameState, self: string) => [...spellTrapsControlled(s, 0), ...spellTrapsControlled(s, 1)].map((c) => c.uid).filter((u) => u !== self);
/** The Chain this Chain Link belongs to (id of its Chain Link 1). */
const chainKey = (s: GameState) => (s.chain.length ? s.chain[0].id : -1);

const paleozoic: EffectDef[] = [
  {
    id: 'paleozoic-destroy', cardId: ID, label: 'Target 1 Spell/Trap on the field; destroy it', kind: 'trap', from: ['set'], opt: 'none', tags: ['destroy'], speed: 2,
    condition: (s, c, p) => hasTarget(s, p, c.uid, spellTrapTargets(s, c.uid)),
    activate: (ctx) => { const t = targetFrom(ctx, spellTrapTargets(ctx.s, ctx.card.uid), 'Target 1 Spell/Trap on the field'); rememberTarget(ctx, t); ctx.data.target = t; },
    resolve: (ctx) => { const t = ctx.data.target as string; if (sameTarget(ctx, t)) destroyBy(ctx, t); },
  },
  {
    id: 'paleozoic-summon', cardId: ID, label: 'A Trap Card was activated: Special Summon this card from your GY as a Normal Monster (Aqua/WATER/Level 2/ATK 1200/DEF 0)', kind: 'trigger', from: ['gy'], opt: 'none', tags: ['specialSummon', 'ssFromGY'], speed: 2, armed: true,
    trigger: (ev, c) => ev.t === 'activate' && ev.cardActivation && ev.cardType === 'trap' && ev.uid !== c.uid,
    condition: (s, c, p) => freeMainZones(s, p).length > 0 && summonForbidden(s, p, ID, 'special', true, 'gy') === null && c.mem?.chainUsed !== chainKey(s) && s.players[p].flags.turnMem[`paleozoic:${c.uid}`] !== chainKey(s),
    rule: 'Once per Chain, when ANY player activates a Trap Card. It is a Trap effect (Ash Blossom cannot stop it; Ghost Belle can). As a monster it is a Normal Monster, not a Trap Card: Drillbeam needs no reveal, Harpie\'s Feather Duster does not hit it, monster effects do not affect it (Bagooska\'s lock included), and it is banished when it leaves the field.',
    activate: (ctx) => { ctx.s.players[ctx.player].flags.turnMem[`paleozoic:${ctx.card.uid}`] = chainKey(ctx.s); },
    resolve: (ctx) => {
      const s = ctx.s; const c = ctx.card;
      if (c.loc.zone !== 'gy') { log(s, 'Paleozoic Olenoides is no longer in the GY'); return; }
      const stats = getCard(ID).trapMonster;
      if (!stats) return;
      const zones = freeMainZones(s, ctx.player);
      if (!zones.length) { log(s, 'No free Main Monster Zone'); return; }
      if (summonForbidden(s, ctx.player, ID, 'special', true, 'gy')) { log(s, 'Paleozoic Olenoides cannot be Special Summoned'); return; }
      const zone = zones.length === 1 ? zones[0] : ctx.choose<Location>('Paleozoic Olenoides: choose a Main Monster Zone', zones.map((z) => ({ label: zoneLabel(z), value: z })));
      const position = ctx.choose<'attack' | 'defense'>('Paleozoic Olenoides: Special Summon in which position?', [{ label: `Attack Position (ATK ${stats.atk})`, value: 'attack' }, { label: `Defense Position (DEF ${stats.def})`, value: 'defense' }]);
      c.controller = ctx.player;
      placeMonster(s, c.uid, zone, position, true);
      c.trapMonster = { ...stats, notTrap: true };
      c.banishIfLeavesField = true;
      c.mem = { ...(c.mem ?? {}), paleozoic: true };
      markSummon(s, c.uid, 'special', ctx.player, 'gy');
      log(s, 'Paleozoic Olenoides is Special Summoned as a Normal Monster (Aqua/WATER/Level 2/ATK 1200/DEF 0); it is not a Trap Card, is unaffected by monster effects, and is banished when it leaves the field');
    },
  },
];
registerContinuous([{
  id: 'paleozoic-unaffected', cardId: ID, where: 'monsterZone', label: 'Summoned by its own effect: unaffected by monster effects',
  active: (_s, self) => !!self.mem?.paleozoic,
  unaffected: (_s, self, t, src) => t.uid === self.uid && (!!src.monsterEffect || (src.cardType === 'monster' && !src.activated)),
}]);

register(paleozoic);
setSupport(ID, 'full', 'The GY effect is optional (the OCG text says "you can"; the TCG print omits it).');

/** Inspector Boarder: the monster-effect activation counter. */
import { register, setSupport } from '../types';
import { registerContinuous, registerSummonCondition } from '../../continuous';
import { fieldMonsters, monsterCardTypesOnField } from '../../state';
import { isMonsterEffect } from '../../commands';

const BOARDER = 'inspector-boarder';
registerSummonCondition(BOARDER, (s, p, _id, kind) => (kind !== 'xyz' && kind !== 'link' && kind !== 'synchro' && kind !== 'fusion' && fieldMonsters(s, p).length > 0 ? 'Inspector Boarder cannot be Normal or Special Summoned if you control a monster' : null));
registerContinuous([{
  id: 'boarder-lock', cardId: BOARDER, where: 'monsterZone',
  label: 'Neither player can activate monster effects unless the number they already activated this turn (while this card was face-up) is less than the number of monster card types on the field (Ritual, Fusion, Synchro, Xyz, Pendulum, Link)',
  forbidActivation: (s, self, player, c, eff) => {
    if (!isMonsterEffect(c.cardId, eff)) return null;
    const used = self.counters?.[`p${player}`] ?? 0;
    const types = monsterCardTypesOnField(s);
    return used >= types ? `Inspector Boarder: you have activated ${used} monster effect(s) this turn and there ${types === 1 ? 'is 1 monster card type' : `are ${types} monster card types`} on the field` : null;
  },
  onActivation: (_s, self, link) => {
    if (!link.monsterEffect) return;
    self.counters = { ...(self.counters ?? {}), [`p${link.controller}`]: (self.counters?.[`p${link.controller}`] ?? 0) + 1 };
  },
}]);
register([]);
setSupport(BOARDER, 'full', 'Counts every monster effect activation per player while it is face-up (negated activations count too). The count resets at the end of the turn.');

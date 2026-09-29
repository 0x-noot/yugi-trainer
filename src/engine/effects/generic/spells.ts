/** Generic Spells: Book of Moon, Dark Hole, Galaxy Cyclone, Swords of Revealing Light. */
import { register, setSupport, type EffectDef } from '../types';
import { registerContinuous } from '../../continuous';
import { registerDelayed } from '../registry';
import { targetFrom, hasTarget, destroyBy, changeToFaceDown, canBeFaceDown } from '../helpers';
import { rememberTarget, sameTarget } from './handtraps';
import { log, other, fieldMonsters, spellTrapsControlled, destroy, isOnField, currentName, banish } from '../../state';
import type { GameState, PlayerId } from '../../types';

// ---------------------------------------------------------------- Book of Moon
const moonTargets = (s: GameState) => [...fieldMonsters(s, 0), ...fieldMonsters(s, 1)].map((m) => m.uid).filter((u) => canBeFaceDown(s, u));
const bookOfMoon: EffectDef = {
  id: 'book-of-moon', cardId: 'book-of-moon', label: 'Target 1 face-up monster on the field; change it to face-down Defense Position', kind: 'spell', from: ['hand', 'set'], opt: 'none', tags: [], speed: 2,
  condition: (s, c, p) => hasTarget(s, p, c.uid, moonTargets(s)),
  rule: 'A face-down monster has no effects on the field: its continuous effects stop and it cannot activate effects until it is flipped. Effects already applied to it (negation, ATK boosts) are gone. A Flip monster flipped face-down can use its Flip effect again when it is flipped face-up. Link Monsters cannot be targeted.',
  activate: (ctx) => { const t = targetFrom(ctx, moonTargets(ctx.s), 'Target 1 face-up monster on the field'); rememberTarget(ctx, t); ctx.data.target = t; },
  resolve: (ctx) => { const t = ctx.data.target as string; if (sameTarget(ctx, t)) changeToFaceDown(ctx, t); },
};

// ---------------------------------------------------------------- Dark Hole
const darkHole: EffectDef = {
  id: 'dark-hole', cardId: 'dark-hole', label: 'Destroy all monsters on the field', kind: 'spell', from: ['hand', 'set'], opt: 'none', tags: ['destroy'], speed: 1,
  condition: (s) => fieldMonsters(s, 0).length + fieldMonsters(s, 1).length > 0,
  resolve: (ctx) => { for (const p of [ctx.player, other(ctx.player)] as PlayerId[]) for (const m of fieldMonsters(ctx.s, p).slice()) destroyBy(ctx, m.uid); },
};

// ---------------------------------------------------------------- Galaxy Cyclone
const setSpellTraps = (s: GameState, self: string) => [...spellTrapsControlled(s, 0), ...spellTrapsControlled(s, 1)].filter((c) => !c.faceUp && c.uid !== self && (c.loc.zone === 'stz' || c.loc.zone === 'field')).map((c) => c.uid);
const faceUpSpellTraps = (s: GameState, self: string) => [...spellTrapsControlled(s, 0), ...spellTrapsControlled(s, 1)].filter((c) => c.faceUp && c.uid !== self).map((c) => c.uid);
const galaxy: EffectDef[] = [
  {
    id: 'galaxy-cyclone', cardId: 'galaxy-cyclone', label: 'Target 1 Set Spell/Trap on the field; destroy it', kind: 'spell', from: ['hand', 'set'], opt: 'none', tags: ['destroy'], speed: 1,
    condition: (s, c, p) => hasTarget(s, p, c.uid, setSpellTraps(s, c.uid)),
    activate: (ctx) => { const t = targetFrom(ctx, setSpellTraps(ctx.s, ctx.card.uid), 'Target 1 Set Spell/Trap on the field'); rememberTarget(ctx, t); ctx.data.target = t; },
    resolve: (ctx) => { const t = ctx.data.target as string; if (sameTarget(ctx, t)) destroyBy(ctx, t); },
  },
  {
    id: 'galaxy-cyclone-gy', cardId: 'galaxy-cyclone', label: 'Your Main Phase (not the turn it was sent to the GY): banish this card from your GY, then target 1 face-up Spell/Trap on the field; destroy it', kind: 'ignition', from: ['gy'], opt: 'hard', tags: ['destroy'], speed: 1,
    condition: (s, c, p) => c.sentToGYTurn !== s.turn && hasTarget(s, p, c.uid, faceUpSpellTraps(s, c.uid)),
    rule: 'Not the turn it was sent to the GY. Face-up Spells/Traps include Continuous cards and Pendulum Scales.',
    activate: (ctx) => {
      banish(ctx.s, ctx.card.uid, { byPlayer: ctx.player });
      const t = targetFrom(ctx, faceUpSpellTraps(ctx.s, ctx.card.uid), 'Target 1 face-up Spell/Trap on the field'); rememberTarget(ctx, t); ctx.data.target = t;
    },
    resolve: (ctx) => { const t = ctx.data.target as string; if (sameTarget(ctx, t)) destroyBy(ctx, t); },
  },
];

// ---------------------------------------------------------------- Swords of Revealing Light
const SWORDS = 'swords-of-revealing-light';
const swords: EffectDef = {
  id: 'swords-of-revealing-light', cardId: SWORDS, label: "Flip your opponent's monsters face-up; it stays on the field and they cannot declare attacks until the End Phase of their 3rd turn", kind: 'spell', from: ['hand', 'set'], opt: 'none', tags: [], speed: 1,
  rule: 'It stays on the field; your opponent\'s monsters cannot declare an attack while it is face-up. It is destroyed in the End Phase of your opponent\'s 3rd turn (counting from its activation). Removing it early (MST, Harpie\'s) ends the lock.',
  activate: (ctx) => { ctx.link!.data.remainOnField = true; },
  resolve: (ctx) => {
    const s = ctx.s; const opp = other(ctx.player);
    const fd = fieldMonsters(s, opp).filter((m) => !m.faceUp);
    if (fd.length) { for (const m of fieldMonsters(s, opp)) m.faceUp = true; log(s, 'Swords of Revealing Light flips your opponent\'s monsters face-up'); }
    const me = s.cards[ctx.card.uid];
    if (!isOnField(me)) return;
    // Activated during your turn T: your opponent's turns are T+1, T+3, T+5 — destroyed in the End Phase of T+5.
    const firstOpp = s.turnPlayer === ctx.player ? s.turn + 1 : s.turn;
    const endTurn = firstOpp + 4;
    me.mem = { ...(me.mem ?? {}), swordsEndTurn: endTurn, swordsFirstOppTurn: firstOpp };
    s.delayed.push({ kind: 'endPhase', action: 'swords-destroy', uid: me.uid, player: ctx.player, turn: endTurn, data: { entry: me.entryId } });
    log(s, `Swords of Revealing Light stays on the field until the End Phase of turn ${endTurn} (your opponent's 3rd turn)`);
  },
};
registerDelayed('swords-destroy', (s, d) => {
  const c = s.cards[d.uid];
  if (!c || !isOnField(c) || c.entryId !== d.data?.entry) return;
  log(s, 'Swords of Revealing Light is destroyed (End Phase of your opponent\'s 3rd turn)');
  destroy(s, d.uid, 'effect', { force: true, byPlayer: d.player });
});
registerContinuous([{
  id: 'swords-no-attack', cardId: SWORDS, where: 'spellTrapZone', label: "Your opponent's monsters cannot declare an attack",
  forbidAttack: (s, self, attacker) => (attacker.controller !== self.controller ? `Swords of Revealing Light: ${currentName(s, attacker.uid)} cannot declare an attack` : null),
}]);
/** Opponent's turns of Swords of Revealing Light still to come, counting the current one (UI / explain panels). */
export function swordsTurnsLeft(s: GameState, uid: string): number | null {
  const c = s.cards[uid];
  const end = c?.mem?.swordsEndTurn as number | undefined;
  if (end === undefined) return null;
  let n = 0;
  for (let t = Math.max(s.turn, (c.mem?.swordsFirstOppTurn as number) ?? s.turn); t <= end; t += 1) if ((end - t) % 2 === 0) n++;
  return n;
}

register([bookOfMoon, darkHole, ...galaxy, swords]);
setSupport('book-of-moon', 'full');
setSupport('dark-hole', 'full');
setSupport('galaxy-cyclone', 'full');
setSupport(SWORDS, 'full');

/**
 * M3 Elfnote — Extra Deck (all Synchro Monsters): Elfnote June Pride, Elfnote Seraphim Strelitzia, Crystal Wing Synchro
 * Dragon, Black Rose Dragon, Stardust Dragon, Accel Synchro Stardust Dragon, Wind Pegasus @Ignister*, Golden Cloud Beast -
 * Malong*, Ravenous Crocodragon Archethys, Junora the Power Patron of Tuning, T.G. Hyper Librarian, Chaos Angel, F.A. Dawn
 * Dragster, Arcanite Magician. (* shared with other meta decks: registered only if no other module did.)
 * Kewl Tune B2B belongs to the Kewl Tune module (M2); this module does not register it.
 */
import { getCard } from '../../../../cards';
import { register, setSupport, IllegalChoice, getEffect, type EffectDef } from '../../types';
import { registerContinuous, cannotBeDestroyed, effectsNegated, tributeForbidden } from '../../../continuous';
import { registerSynchro } from '../../../summon';
import { listCards, opts, uniqueByCard, canAffect, targetFrom, hasTarget, negateCardEffects, destroyBy, discard } from '../../helpers';
import { rememberTarget, sameTarget } from '../../generic/handtraps';
import { negateAndDestroy } from '../../generic/counters';
import {
  toGY, toHand, toDeck, toExtraDeck, banish, log, other, fieldMonsters, faceUpMonsters, allFieldCards, spellTrapsControlled, draw, data, inMonsterZone,
  isTunerNow, raceOf, attributeOf, originalAtk, currentAtk, columnOf, destroy, shuffleDeck,
} from '../../../state';
import { sourceOf } from '../../../commands';
import type { CardInstance, GameState, PlayerId } from '../../../types';
import {
  ID, isElfnoteMonster, isElfnoteName, isCenter, lvl, addLevel, ssWithZone, canSSFrom, setSynchroOnly, cardName, isSynchroCard,
  synchroSummonByEffect, registerPendingSummonHooks, claimed,
} from './util';

const top = (s: GameState) => s.chain[s.chain.length - 1];
/** Cards shared with other meta decks: this module registers them only if no other module did (decided before any hook is added). */
const FREE = { pegasus: !claimed(ID.pegasus), malong: !claimed(ID.malong), chaosAngel: !claimed(ID.chaosAngel) };
const synchroSummoned = (ev: { t: string; uid?: string; kind?: string }, c: CardInstance) => ev.t === 'summon' && ev.uid === c.uid && ev.kind === 'synchro';
const LD = (s: GameState, u: string) => { const a = attributeOf(s, u); return a === 'LIGHT' || a === 'DARK'; };

// ---------------------------------------------------------------------------------------------------------------- materials
registerSynchro(ID.june, { text: '1 Tuner + 1 non-Tuner Spellcaster monster', tuner: (s, u) => isTunerNow(s, u), nonTuner: (s, u) => !isTunerNow(s, u) && raceOf(s, u) === 'Spellcaster', tuners: [1, 1], nonTuners: [1, 1] });
registerSynchro(ID.strelitzia, { text: '1 Tuner + 1+ non-Tuners', tuner: (s, u) => isTunerNow(s, u), nonTuner: (s, u) => !isTunerNow(s, u), tuners: [1, 1], nonTuners: [1, 99] });
/** "For this card's Synchro Summon, you can treat 1 monster in your center Main Monster Zone as a Tuner." */
registerSynchro(ID.junora, {
  text: '1 Tuner + 2 non-Tuners (you can treat 1 monster in your center Main Monster Zone as a Tuner)', tuner: () => false, nonTuner: () => true, tuners: [0, 0], nonTuners: [3, 3],
  check: (s, mats) => mats.some((t) => (isTunerNow(s, t) || isCenter(s.cards[t])) && mats.filter((x) => x !== t).every((x) => !isTunerNow(s, x))),
});
/** "For this card's Synchro Summon, you can treat 1 LIGHT or DARK monster you control as a Tuner." (shared with M1-alt lists) */
if (FREE.chaosAngel) registerSynchro(ID.chaosAngel, {
  text: '1 Tuner + 1+ non-Tuner LIGHT or DARK monsters (you can treat 1 LIGHT or DARK monster you control as a Tuner)', tuner: () => false, nonTuner: () => true, tuners: [0, 0], nonTuners: [2, 99],
  check: (s, mats) => mats.some((t) => (isTunerNow(s, t) || LD(s, t)) && mats.filter((x) => x !== t).every((x) => !isTunerNow(s, x) && LD(s, x))),
});
const M3_SYNCHROS: string[] = [ID.june, ID.strelitzia, ID.blackRose, ID.crystalWing, ID.stardust, ID.accel, ID.archethys, ID.junora, ID.librarian, ID.dawn, ID.arcanite,
  ...(FREE.pegasus ? [ID.pegasus] : []), ...(FREE.malong ? [ID.malong] : []), ...(FREE.chaosAngel ? [ID.chaosAngel] : [])];
registerPendingSummonHooks(M3_SYNCHROS);

// ---------------------------------------------------------------------------------------------------------------- Elfnote June Pride
const june: EffectDef = {
  id: 'm3-june-pride', cardId: ID.june, label: 'In the center: return this card to the Extra Deck, and if you do, Special Summon up to 1 "Elfnote" monster each from your hand, Deck and GY', kind: 'quick', from: ['field'], opt: 'hard', tags: ['specialSummon', 'ssFromDeck', 'ssFromGY'], speed: 2, phases: ['main1', 'main2'],
  rule: 'A Quick Effect in either Main Phase while it is in the center. Returning itself is part of the effect (not a cost): negate it (Ash, Ghost Belle, Infinite Impermanence) and June Pride stays. Welcome Home protects it from destruction, not from negation or banishment.',
  condition: (s, c, p) => isCenter(c) && c.faceUp && (['hand', 'deck', 'gy'] as const).some((z) => listCards(s, p, z, (d) => isElfnoteMonster(d)).length > 0),
  resolve: (ctx) => {
    const s = ctx.s; const p = ctx.player; const c = s.cards[ctx.card.uid];
    if (!c || !isCenter(c) || !c.faceUp || c.entryId !== ctx.link!.entryId) return;
    if (!canAffect(ctx, c.uid)) return;
    toExtraDeck(s, c.uid, false);
    log(s, 'Elfnote June Pride returns to the Extra Deck');
    const where: Record<'hand' | 'deck' | 'gy', string> = { hand: 'hand', deck: 'Deck', gy: 'GY' };
    for (const z of ['hand', 'deck', 'gy'] as const) {
      if (s.players[p].mmz.every((x) => x !== null)) break;
      const cands = uniqueByCard(s, listCards(s, p, z, (d) => isElfnoteMonster(d))).filter((u) => canSSFrom(s, p, u));
      if (!cands.length) continue;
      const u = ctx.choose<string | null>(`Elfnote June Pride: Special Summon up to 1 "Elfnote" monster from your ${where[z]}`, [...opts(s, cands), { label: `None from the ${where[z]}`, value: null }]);
      if (u) ssWithZone(ctx, u);
    }
  },
};

// ---------------------------------------------------------------------------------------------------------------- Elfnote Seraphim Strelitzia
registerContinuous([{
  id: 'm3-strelitzia-atk', cardId: ID.strelitzia, where: 'monsterZone', unnegatable: true, label: 'Original ATK becomes 3000 while in the center Main Monster Zone',
  stateEffect: (s, self) => { const want = isCenter(self) && !effectsNegated(s, self) ? 3000 : 0; if (self.baseAtk !== want) self.baseAtk = want; },
}]);
const strelitziaCands = (s: GameState, p: PlayerId) => uniqueByCard(s, [...listCards(s, p, 'hand', (d) => isElfnoteMonster(d) && (d.level ?? 99) <= 6), ...listCards(s, p, 'gy', (d) => isElfnoteMonster(d) && (d.level ?? 99) <= 6)]);
const strelitzia: EffectDef = {
  id: 'm3-strelitzia', cardId: ID.strelitzia, label: 'Special Summon 1 Level 6 or lower "Elfnote" monster from your hand or GY, then you can reduce the Levels of all Level 4+ monsters on the field by 3 (Synchro-only lock)', kind: 'quick', from: ['field'], opt: 'hard', tags: ['specialSummon', 'ssFromGY'], speed: 2, phases: ['main1', 'main2'],
  rule: 'Not targeting: it picks the monster (hand or GY) on resolution, so banishing one GY card in response does not stop it. Ghost Belle does (it can Special Summon from the GY).',
  condition: (s, _c, p) => strelitziaCands(s, p).some((u) => canSSFrom(s, p, u)),
  resolve: (ctx) => {
    const s = ctx.s; const p = ctx.player;
    setSynchroOnly(s, p);
    const cands = strelitziaCands(s, p).filter((u) => canSSFrom(s, p, u));
    if (!cands.length) return;
    const u = ctx.choose<string>('Elfnote Seraphim Strelitzia: Special Summon 1 Level 6 or lower "Elfnote" monster from your hand or GY', opts(s, cands, (x) => ({ group: s.cards[x].loc.zone })));
    if (!ssWithZone(ctx, u)) return;
    const lv4 = [...faceUpMonsters(s, 0), ...faceUpMonsters(s, 1)].filter((m) => lvl(s, m.uid) >= 4);
    if (!lv4.length) return;
    const go = ctx.choose<boolean>('Elfnote Seraphim Strelitzia: reduce the Levels of all Level 4 or higher monsters on the field by 3?', [{ label: 'No', value: false }, { label: 'Yes: -3 Levels until the end of this turn', value: true }]);
    if (go) for (const m of lv4) if (canAffect(ctx, m.uid)) addLevel(s, m.uid, -3, true);
  },
};

// ---------------------------------------------------------------------------------------------------------------- Crystal Wing Synchro Dragon
let calcGuard = false;
/** The opponent's monster this card is battling during damage calculation (after "start of the Damage Step", before the result). */
function battlingInDamageCalc(s: GameState, self: CardInstance): string | null {
  if (s.phase !== 'battle' || !inMonsterZone(self)) return null;
  for (let i = s.events.length - 1; i >= 0; i--) {
    const e = s.events[i];
    if (e.t === 'battleResult' || e.t === 'attack' || e.t === 'phase') return null;
    if (e.t === 'damageStep') {
      if (!e.target) return null;
      if (e.attacker === self.uid) return e.target;
      if (e.target === self.uid) return e.attacker;
      return null;
    }
  }
  return null;
}
registerContinuous([{
  id: 'm3-crystal-wing-calc', cardId: ID.crystalWing, where: 'monsterZone', label: 'Battling an opponent\'s Level 5+ monster: gains ATK equal to its ATK during damage calculation',
  atkMod: (s, self, t) => {
    if (t.uid !== self.uid || calcGuard) return 0;
    const o = battlingInDamageCalc(s, self);
    if (!o || !s.cards[o] || s.cards[o].controller === self.controller || !inMonsterZone(s.cards[o]) || lvl(s, o) < 5) return 0;
    calcGuard = true;
    try { return currentAtk(s, o); } finally { calcGuard = false; }
  },
}]);
const crystalWing: EffectDef = {
  id: 'm3-crystal-wing', cardId: ID.crystalWing, label: 'When another monster\'s effect is activated: negate the activation, destroy that monster, and gain its original ATK', kind: 'quick', from: ['field'], opt: 'soft', tags: ['negate', 'destroy'], speed: 2,
  // It changes its own ATK (and negates an activation): usable in the Damage Step (engine Damage Step rule, RULES_SCOPE §3).
  damageStep: true,
  rule: 'Once per turn (soft: a second Crystal Wing could also use it). It negates hand traps too (the monster is already in the GY, so only the negation happens).',
  condition: (s, c) => { const l = top(s); return !!l && !l.negated && l.monsterEffect && l.uid !== c.uid; },
  activate: (ctx) => { ctx.data.linkId = top(ctx.s)!.id; },
  resolve: (ctx) => {
    const s = ctx.s; const l = s.chain.find((x) => x.id === ctx.data.linkId);
    if (!l) return;
    const atk = s.cards[l.uid] ? originalAtk(s, l.uid) : 0;
    const done = negateAndDestroy(ctx, l.id, 'Crystal Wing Synchro Dragon');
    const me = s.cards[ctx.card.uid];
    if (done && me && inMonsterZone(me) && me.faceUp && me.entryId === ctx.link!.entryId && atk > 0) { me.atkMod += atk; log(s, `Crystal Wing Synchro Dragon gains ${atk} ATK until the end of this turn`); }
  },
};

// ---------------------------------------------------------------------------------------------------------------- Black Rose Dragon
const blackRose: EffectDef[] = [
  {
    id: 'm3-black-rose-wipe', cardId: ID.blackRose, label: 'When Synchro Summoned: destroy all cards on the field', kind: 'trigger', from: ['field'], opt: 'none', tags: ['destroy'], speed: 1,
    rule: 'All cards are destroyed at the same time: protection that is on the field when it resolves (Welcome Home, Eldlich\'s return) still applies.',
    trigger: (ev, c) => synchroSummoned(ev, c),
    resolve: (ctx) => {
      const s = ctx.s; const src = sourceOf(ctx);
      const all = [...allFieldCards(s, 0), ...allFieldCards(s, 1)];
      const doomed = all.filter((c) => canAffect(ctx, c.uid) && !cannotBeDestroyed(s, c, 'effect', src)).map((c) => c.uid);
      for (const u of doomed) destroy(s, u, 'effect', { force: true, src });
      log(s, `Black Rose Dragon destroyed ${doomed.length} card(s)`);
    },
  },
  {
    id: 'm3-black-rose-atk0', cardId: ID.blackRose, label: 'Banish 1 Plant monster from your GY, then target 1 Defense Position monster your opponent controls: change it to face-up Attack Position; its ATK becomes 0 this turn', kind: 'ignition', from: ['field'], opt: 'soft', tags: [], speed: 1,
    condition: (s, c, p) => listCards(s, p, 'gy', (d) => d.cardType === 'monster' && d.monsterType === 'Plant').length > 0 && hasTarget(s, p, c.uid, fieldMonsters(s, other(p)).filter((m) => m.position === 'defense').map((m) => m.uid)),
    activate: (ctx) => {
      const s = ctx.s;
      const plants = listCards(s, ctx.player, 'gy', (d) => d.cardType === 'monster' && d.monsterType === 'Plant');
      const u = ctx.choose<string>('Black Rose Dragon: banish 1 Plant monster from your GY (cost)', opts(s, uniqueByCard(s, plants)));
      banish(s, u, { byPlayer: ctx.player });
      const t = targetFrom(ctx, fieldMonsters(s, other(ctx.player)).filter((m) => m.position === 'defense').map((m) => m.uid), 'Black Rose Dragon: target 1 Defense Position monster your opponent controls');
      rememberTarget(ctx, t); ctx.data.target = t;
    },
    resolve: (ctx) => {
      const s = ctx.s; const t = ctx.data.target as string;
      if (!sameTarget(ctx, t) || !canAffect(ctx, t, true)) return;
      const c = s.cards[t];
      c.faceUp = true; c.position = 'attack';
      c.atkMod -= currentAtk(s, t);
      log(s, `${cardName(s, t)} is changed to Attack Position and its ATK becomes 0 this turn`);
    },
  },
];

// ---------------------------------------------------------------------------------------------------------------- Stardust Dragon
const stardust: EffectDef[] = [
  {
    id: 'm3-stardust-negate', cardId: ID.stardust, label: 'When a card or effect that would destroy a card on the field is activated: Tribute this card; negate the activation and destroy it', kind: 'quick', from: ['field'], opt: 'none', tags: ['negate', 'destroy'], speed: 2,
    condition: (s, _c, p) => { const l = top(s); return !!l && !l.negated && l.tags.includes('destroy') && !tributeForbidden(s, p); },
    activate: (ctx) => {
      ctx.data.linkId = top(ctx.s)!.id;
      toGY(ctx.s, ctx.card.uid, { asMaterial: 'tribute', byPlayer: ctx.player });
      log(ctx.s, 'Tributed Stardust Dragon (cost)');
    },
    resolve: (ctx) => {
      negateAndDestroy(ctx, ctx.data.linkId as number, 'Stardust Dragon');
      const tm = ctx.s.players[ctx.player].flags.turnMem;
      tm.m3StardustRevive = [...((tm.m3StardustRevive as string[] | undefined) ?? []), ctx.card.uid];
    },
  },
  {
    id: 'm3-stardust-revive', cardId: ID.stardust, label: 'End Phase, if its negation effect resolved this turn: Special Summon this card from your GY', kind: 'trigger', from: ['gy'], opt: 'none', tags: ['specialSummon', 'ssFromGY'], speed: 1,
    trigger: (ev, c, s) => ev.t === 'phase' && ev.phase === 'end' && ((s.players[c.owner].flags.turnMem.m3StardustRevive as string[] | undefined) ?? []).includes(c.uid),
    condition: (s, c, p) => canSSFrom(s, p, c.uid),
    resolve: (ctx) => { if (ctx.card.loc.zone === 'gy') ssWithZone(ctx, ctx.card.uid); },
  },
];

// ---------------------------------------------------------------------------------------------------------------- Accel Synchro Stardust Dragon
registerContinuous(M3_SYNCHROS.map((cardId) => ({
  id: `m3-accel-immune-${cardId}`, cardId, where: 'monsterZone' as const, unnegatable: true,
  unaffected: (s: GameState, self: CardInstance, t: CardInstance, src: { player: PlayerId; activated: boolean }) => t.uid === self.uid && self.mem?.m3AccelImmune === s.turn && src.player !== self.controller && src.activated,
})));
const accel: EffectDef[] = [
  {
    id: 'm3-accel-tuner', cardId: ID.accel, label: 'If Synchro Summoned: Special Summon 1 Level 2 or lower Tuner from your GY', kind: 'trigger', from: ['field'], opt: 'hard', tags: ['specialSummon', 'ssFromGY'], speed: 1,
    trigger: (ev, c) => synchroSummoned(ev, c),
    condition: (s, _c, p) => s.players[p].gy.some((u) => { const d = data(s, u); return d.cardType === 'monster' && !!d.isTuner && (d.level ?? 99) <= 2 && canSSFrom(s, p, u); }),
    resolve: (ctx) => {
      const s = ctx.s; const p = ctx.player;
      const cands = uniqueByCard(s, s.players[p].gy.filter((u) => { const d = data(s, u); return d.cardType === 'monster' && !!d.isTuner && (d.level ?? 99) <= 2 && canSSFrom(s, p, u); }));
      if (!cands.length) return;
      const u = ctx.choose<string>('Accel Synchro Stardust Dragon: Special Summon 1 Level 2 or lower Tuner from your GY', opts(s, cands));
      ssWithZone(ctx, u);
    },
  },
  {
    id: 'm3-accel-quick', cardId: ID.accel, label: 'Main Phase: Tribute this card; Special Summon "Stardust Dragon" from your Extra Deck (treated as a Synchro Summon), then Synchro Summon using monsters you control', kind: 'quick', from: ['field'], opt: 'hard', tags: ['specialSummon', 'synchroSummon'], speed: 2, phases: ['main1', 'main2'],
    rule: 'The monsters Synchro Summoned by this effect are unaffected by your opponent\'s activated effects this turn.',
    condition: (s, _c, p) => !tributeForbidden(s, p) && s.players[p].extra.some((u) => s.cards[u].cardId === ID.stardust && !s.cards[u].faceUp),
    activate: (ctx) => { toGY(ctx.s, ctx.card.uid, { asMaterial: 'tribute', byPlayer: ctx.player }); log(ctx.s, 'Tributed Accel Synchro Stardust Dragon (cost)'); },
    resolve: (ctx) => {
      const s = ctx.s; const p = ctx.player;
      const sd = s.players[p].extra.find((u) => s.cards[u].cardId === ID.stardust && !s.cards[u].faceUp);
      if (!sd || !ssWithZone(ctx, sd, { kind: 'synchro' })) return;
      s.cards[sd].mem = { ...(s.cards[sd].mem ?? {}), m3AccelImmune: s.turn };
      const window = s.chain.length === 1 && s.chain[0].id === ctx.link!.id;
      const u = synchroSummonByEffect(ctx, () => true, 'Accel Synchro Stardust Dragon', { window, optional: false });
      if (u) s.cards[u].mem = { ...(s.cards[u].mem ?? {}), m3AccelImmune: s.turn };
    },
  },
];

// ---------------------------------------------------------------------------------------------------------------- Wind Pegasus @Ignister (shared)
const pegasus: EffectDef[] = [
  {
    id: 'm3-pegasus-destroy', cardId: ID.pegasus, label: 'Destroy Spells/Traps your opponent controls, up to the number of "@Ignister" monsters you control', kind: 'ignition', from: ['field'], opt: 'hard', tags: ['destroy'], speed: 1,
    rule: 'Not targeting: it can hit Set cards (flip your Traps in response).',
    condition: (s, _c, p) => spellTrapsControlled(s, other(p)).length > 0,
    resolve: (ctx) => {
      const s = ctx.s; const p = ctx.player;
      const n = faceUpMonsters(s, p).filter((m) => cardName(s, m.uid).includes('@Ignister')).length;
      const cands = spellTrapsControlled(s, other(p)).filter((c) => canAffect(ctx, c.uid)).map((c) => c.uid);
      if (!n || !cands.length) return;
      const picks = ctx.chooseMany<string>(`Wind Pegasus @Ignister: destroy up to ${n} Spell/Trap(s) your opponent controls`, opts(s, cands, (x) => ({ hint: s.cards[x].faceUp ? 'face-up' : 'Set' })), 1, Math.min(n, cands.length));
      for (const u of picks) destroyBy(ctx, u);
    },
  },
  {
    id: 'm3-pegasus-shuffle', cardId: ID.pegasus, label: 'Another card you control is destroyed by battle or an opponent\'s card effect: banish this card, then target 1 card your opponent controls; shuffle it into the Deck', kind: 'trigger', from: ['field', 'gy'], opt: 'hard', tags: ['bounce'], speed: 1,
    trigger: (ev, c, s) => ev.t === 'destroy' && ev.uid !== c.uid && ev.player === c.controller && (ev.by === 'battle' || (ev.byPlayer !== undefined && ev.byPlayer !== c.controller)) && !!s.cards[ev.uid],
    condition: (s, c, p) => hasTarget(s, p, c.uid, allFieldCards(s, other(p)).map((x) => x.uid)),
    activate: (ctx) => {
      const s = ctx.s;
      banish(s, ctx.card.uid, { byPlayer: ctx.player });
      const t = targetFrom(ctx, allFieldCards(s, other(ctx.player)).map((x) => x.uid), 'Wind Pegasus @Ignister: target 1 card your opponent controls');
      rememberTarget(ctx, t); ctx.data.target = t;
    },
    resolve: (ctx) => { const t = ctx.data.target as string; if (sameTarget(ctx, t) && canAffect(ctx, t, true)) { toDeck(ctx.s, t); shuffleDeck(ctx.s, ctx.s.cards[t].owner); } },
  },
];

// ---------------------------------------------------------------------------------------------------------------- Golden Cloud Beast - Malong (shared)
const malong: EffectDef[] = [
  {
    id: 'm3-malong-level', cardId: ID.malong, label: 'If Special Summoned: increase or decrease its Level by 1', kind: 'trigger', from: ['field'], opt: 'none', tags: [], speed: 1,
    trigger: (ev, c) => ev.t === 'summon' && ev.uid === c.uid && ev.kind !== 'normal' && ev.kind !== 'tribute' && ev.kind !== 'flip',
    resolve: (ctx) => {
      const c = ctx.s.cards[ctx.card.uid];
      if (!c || !inMonsterZone(c) || !c.faceUp) return;
      const d = ctx.choose<number>('Golden Cloud Beast - Malong: change its Level', [{ label: 'Level +1', value: 1 }, { label: 'Level -1', value: -1 }]);
      addLevel(ctx.s, c.uid, d, false);
    },
  },
  {
    id: 'm3-malong-bounce', cardId: ID.malong, label: 'If sent to the GY: target 1 face-up card your opponent controls; return it to the hand', kind: 'trigger', from: ['gy'], opt: 'hard', tags: ['bounce'], speed: 1,
    trigger: (ev, c) => ev.t === 'toGY' && ev.uid === c.uid,
    condition: (s, c, p) => hasTarget(s, p, c.uid, allFieldCards(s, other(p)).filter((x) => x.faceUp).map((x) => x.uid)),
    activate: (ctx) => { const t = targetFrom(ctx, allFieldCards(ctx.s, other(ctx.player)).filter((x) => x.faceUp).map((x) => x.uid), 'Golden Cloud Beast - Malong: target 1 face-up card your opponent controls'); rememberTarget(ctx, t); ctx.data.target = t; },
    resolve: (ctx) => { const t = ctx.data.target as string; if (sameTarget(ctx, t) && ctx.s.cards[t].faceUp && canAffect(ctx, t, true)) { toHand(ctx.s, t); log(ctx.s, `${cardName(ctx.s, t)} is returned to the hand`); } },
  },
];

// ---------------------------------------------------------------------------------------------------------------- Ravenous Crocodragon Archethys
registerContinuous([{
  id: 'm3-archethys-stats', cardId: ID.archethys, where: 'monsterZone', label: 'Gains 500 ATK/DEF for each card in your hand',
  atkMod: (s, self, t) => (t.uid === self.uid ? 500 * s.players[self.controller].hand.length : 0),
  defMod: (s, self, t) => (t.uid === self.uid ? 500 * s.players[self.controller].hand.length : 0),
}]);
const archethys: EffectDef[] = [
  {
    id: 'm3-archethys-draw', cardId: ID.archethys, label: 'If Synchro Summoned: draw cards equal to the number of non-Tuners used for its Synchro Summon', kind: 'trigger', from: ['field'], opt: 'hard', tags: ['draw'], speed: 1,
    trigger: (ev, c) => synchroSummoned(ev, c),
    resolve: (ctx) => { const n = (ctx.card.summonMaterials ?? []).filter((id) => !getCard(id).isTuner).length; if (n) draw(ctx.s, ctx.player, n); },
  },
  {
    id: 'm3-archethys-destroy', cardId: ID.archethys, label: 'Discard 2 cards, then target 1 card on the field; destroy it', kind: 'quick', from: ['field'], opt: 'hard', tags: ['destroy'], speed: 2,
    condition: (s, c, p) => s.players[p].hand.length >= 2 && hasTarget(s, p, c.uid, [...allFieldCards(s, 0), ...allFieldCards(s, 1)].map((x) => x.uid)),
    activate: (ctx) => {
      discard(ctx, 2, false, () => true, 'Ravenous Crocodragon Archethys: discard 2 cards (cost)');
      const t = targetFrom(ctx, [...allFieldCards(ctx.s, other(ctx.player)), ...allFieldCards(ctx.s, ctx.player)].map((x) => x.uid), 'Ravenous Crocodragon Archethys: target 1 card on the field');
      rememberTarget(ctx, t); ctx.data.target = t;
    },
    resolve: (ctx) => { const t = ctx.data.target as string; if (sameTarget(ctx, t)) destroyBy(ctx, t); },
  },
];

// ---------------------------------------------------------------------------------------------------------------- Junora the Power Patron of Tuning
const junora: EffectDef[] = [
  {
    id: 'm3-junora-negate', cardId: ID.junora, label: 'If Synchro Summoned: negate the effects of all face-up cards your opponent controls', kind: 'trigger', from: ['field'], opt: 'none', tags: ['negate'], speed: 1,
    rule: 'Not targeting, no end: the cards stay negated while they remain face-up. Junoldo\'s Summon counts as a Synchro Summon.',
    trigger: (ev, c) => synchroSummoned(ev, c),
    condition: (s, _c, p) => allFieldCards(s, other(p)).some((c) => c.faceUp),
    resolve: (ctx) => {
      const s = ctx.s;
      for (const c of allFieldCards(s, other(ctx.player))) if (c.faceUp) negateCardEffects(ctx, c.uid, 'field');
    },
  },
  {
    id: 'm3-junora-columns', cardId: ID.junora, label: 'Monsters your opponent controls in the same column as your "Elfnote" monsters cannot be used as Fusion/Synchro/Xyz/Link Material this turn', kind: 'quick', from: ['field'], opt: 'hard', tags: [], speed: 2,
    resolve: (ctx) => {
      const s = ctx.s;
      const cols = new Set(faceUpMonsters(s, ctx.player).filter((m) => isElfnoteName(cardName(s, m.uid))).map((m) => columnOf(s, m.uid)).filter((x): x is number => x !== null));
      for (const m of fieldMonsters(s, other(ctx.player))) {
        const col = columnOf(s, m.uid);
        if (col === null || !cols.has(col)) continue;
        m.mem = { ...(m.mem ?? {}), 'no-synchro-material-turn': s.turn, 'no-xyz-material-turn': s.turn, 'no-link-material-turn': s.turn, 'no-fusion-material-turn': s.turn };
        log(s, `${cardName(s, m.uid)} cannot be used as material this turn`);
      }
    },
  },
];

// ---------------------------------------------------------------------------------------------------------------- T.G. Hyper Librarian
const librarian: EffectDef = {
  id: 'm3-librarian', cardId: ID.librarian, label: 'If a monster is Synchro Summoned: draw 1 card (this card must be face-up on the field)', kind: 'trigger', from: ['field'], opt: 'none', mandatory: true, tags: ['draw'], speed: 1,
  trigger: (ev, c) => ev.t === 'summon' && ev.kind === 'synchro' && ev.uid !== c.uid,
  resolve: (ctx) => { const c = ctx.s.cards[ctx.card.uid]; if (c && inMonsterZone(c) && c.faceUp) draw(ctx.s, ctx.player, 1); },
};

// ---------------------------------------------------------------------------------------------------------------- Chaos Angel
const matAttrs = (self: CardInstance) => (self.summonKind === 'synchro' ? (self.summonMaterials ?? []).map((id) => getCard(id).attribute) : []);
if (FREE.chaosAngel) registerContinuous([
  {
    id: 'm3-chaos-angel-light', cardId: ID.chaosAngel, where: 'monsterZone', label: 'LIGHT material: Synchro Monsters you control are unaffected by monster effects activated by your opponent',
    active: (_s, self) => matAttrs(self).includes('LIGHT'),
    unaffected: (s, self, t, src) => t.controller === self.controller && inMonsterZone(t) && isSynchroCard(s, t.uid) && src.player !== self.controller && src.activated && !!src.monsterEffect,
  },
  {
    id: 'm3-chaos-angel-dark', cardId: ID.chaosAngel, where: 'monsterZone', label: 'DARK material: monsters you control cannot be destroyed by battle',
    active: (_s, self) => matAttrs(self).includes('DARK'),
    cannotBeDestroyed: (_s, self, t, by) => by === 'battle' && t.controller === self.controller && inMonsterZone(t),
  },
]);
const chaosAngel: EffectDef = {
  id: 'm3-chaos-angel-banish', cardId: ID.chaosAngel, label: 'If Special Summoned: target 1 card on the field; banish it', kind: 'trigger', from: ['field'], opt: 'none', tags: ['banish'], speed: 1,
  rule: 'Targets, and can hit Set cards.',
  trigger: (ev, c) => ev.t === 'summon' && ev.uid === c.uid && ev.kind !== 'normal' && ev.kind !== 'tribute' && ev.kind !== 'flip',
  condition: (s, c, p) => hasTarget(s, p, c.uid, [...allFieldCards(s, 0), ...allFieldCards(s, 1)].filter((x) => x.uid !== c.uid).map((x) => x.uid)),
  activate: (ctx) => {
    const cands = [...allFieldCards(ctx.s, other(ctx.player)), ...allFieldCards(ctx.s, ctx.player)].filter((x) => x.uid !== ctx.card.uid).map((x) => x.uid);
    const t = targetFrom(ctx, cands, 'Chaos Angel: target 1 card on the field to banish');
    rememberTarget(ctx, t); ctx.data.target = t;
  },
  resolve: (ctx) => { const t = ctx.data.target as string; if (sameTarget(ctx, t) && canAffect(ctx, t, true)) banish(ctx.s, t, { byPlayer: ctx.player }); },
};

// ---------------------------------------------------------------------------------------------------------------- F.A. Dawn Dragster
registerContinuous([{
  id: 'm3-dawn-stats', cardId: ID.dawn, where: 'monsterZone', unnegatable: true, label: 'Gains ATK equal to its Level x 300; piercing',
  atkMod: (s, self, t) => (t.uid === self.uid && !effectsNegated(s, self) ? lvl(s, self.uid) * 300 : 0),
  stateEffect: (s, self) => { const want = !effectsNegated(s, self); if (!!self.mem?.piercing !== want) self.mem = { ...(self.mem ?? {}), piercing: want }; },
}]);
const isSpellTrapLink = (l: { cardType: string; effectId: string }) => l.cardType !== 'monster' || getEffect(l.effectId).kind === 'pendulum';
const dawn: EffectDef = {
  id: 'm3-dawn-negate', cardId: ID.dawn, label: 'When your opponent activates a Spell/Trap Card or effect: reduce this card\'s Level by 2, and if you do, negate the activation and destroy that card', kind: 'quick', from: ['field'], opt: 'soft', tags: ['negate', 'destroy'], speed: 2,
  rule: 'Spell Speed 2: it cannot answer a Counter Trap. The Level reduction is part of the effect; at Level 2 or lower it cannot be used.',
  condition: (s, c, p) => { const l = top(s); return !!l && !l.negated && l.controller !== p && isSpellTrapLink(l) && lvl(s, c.uid) >= 3; },
  activate: (ctx) => { ctx.data.linkId = top(ctx.s)!.id; },
  resolve: (ctx) => {
    const s = ctx.s; const me = s.cards[ctx.card.uid];
    if (!me || !inMonsterZone(me) || !me.faceUp || me.entryId !== ctx.link!.entryId || lvl(s, me.uid) < 3) return;
    addLevel(s, me.uid, -2, false);
    negateAndDestroy(ctx, ctx.data.linkId as number, 'F.A. Dawn Dragster');
  },
};

// ---------------------------------------------------------------------------------------------------------------- Arcanite Magician
const counters = (c: CardInstance) => Number(c.mem?.m3SpellCounters ?? 0);
registerContinuous([{ id: 'm3-arcanite-atk', cardId: ID.arcanite, where: 'monsterZone', label: 'Gains 1000 ATK for each Spell Counter on it', atkMod: (_s, self, t) => (t.uid === self.uid ? 1000 * counters(self) : 0) }]);
const arcanite: EffectDef[] = [
  {
    id: 'm3-arcanite-counters', cardId: ID.arcanite, label: 'If Synchro Summoned: place 2 Spell Counters on it', kind: 'trigger', from: ['field'], opt: 'none', mandatory: true, tags: [], speed: 1,
    trigger: (ev, c) => synchroSummoned(ev, c),
    resolve: (ctx) => { const c = ctx.s.cards[ctx.card.uid]; if (c && inMonsterZone(c) && c.faceUp) { c.mem = { ...(c.mem ?? {}), m3SpellCounters: counters(c) + 2 }; log(ctx.s, 'Arcanite Magician: 2 Spell Counters'); } },
  },
  {
    id: 'm3-arcanite-destroy', cardId: ID.arcanite, label: 'Remove 1 Spell Counter from your field, then target 1 card your opponent controls; destroy it', kind: 'ignition', from: ['field'], opt: 'none', tags: ['destroy'], speed: 1,
    condition: (s, c, p) => counters(c) > 0 && hasTarget(s, p, c.uid, allFieldCards(s, other(p)).map((x) => x.uid)),
    activate: (ctx) => {
      const c = ctx.card; if (counters(c) <= 0) throw new IllegalChoice('No Spell Counter');
      c.mem = { ...(c.mem ?? {}), m3SpellCounters: counters(c) - 1 };
      const t = targetFrom(ctx, allFieldCards(ctx.s, other(ctx.player)).map((x) => x.uid), 'Arcanite Magician: target 1 card your opponent controls');
      rememberTarget(ctx, t); ctx.data.target = t;
    },
    resolve: (ctx) => { const t = ctx.data.target as string; if (sameTarget(ctx, t)) destroyBy(ctx, t); },
  },
];

// ---------------------------------------------------------------------------------------------------------------- register
register([june, strelitzia, crystalWing, ...blackRose, ...stardust, ...accel, ...archethys, ...junora, librarian, dawn, ...arcanite]);
if (FREE.chaosAngel) { register([chaosAngel]); setSupport(ID.chaosAngel, 'full'); }
setSupport(ID.june, 'full', '"Neither player can declare attacks, except with center monsters" is enforced with cannotAttack flags refreshed after every action.');
setSupport(ID.strelitzia, 'full', 'Summon + Synchro-only lock; its "-3 Levels" is an engine Level modifier (every Synchro/Xyz Summon sees it).');
setSupport(ID.crystalWing, 'full', 'The damage-calculation ATK gain is applied between the start of the Damage Step and the battle result.');
setSupport(ID.blackRose, 'full');
setSupport(ID.stardust, 'full');
setSupport(ID.accel, 'full');
setSupport(ID.archethys, 'full');
setSupport(ID.junora, 'full', 'Its column restriction does not cover Fusion Summons (engine: no Fusion material filter).');
setSupport(ID.librarian, 'full');
setSupport(ID.dawn, 'partial', 'Negate + Level loss, ATK = Level x 300 and piercing implemented. "Each time an F.A. card is activated: +1 Level" is not (no F.A. cards in the Elfnote list).');
setSupport(ID.arcanite, 'full');
if (FREE.pegasus) { register(pegasus); setSupport(ID.pegasus, 'full'); }
if (FREE.malong) { register(malong); setSupport(ID.malong, 'full', 'Its Level change is an engine Level modifier.'); }

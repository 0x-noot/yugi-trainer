/**
 * M3 Elfnote — Spells/Traps: Elfnotes: Welcome Home, Elfnotes: Rhapsodia of Madness, Prohibited Power Patron Portal -
 * Terminus; side deck: Pot of Sloth, Illusion Gate, Santa Claws.
 */
import { getCard } from '../../../../cards';
import { register, setSupport, IllegalChoice, type EffectDef } from '../../types';
import { registerContinuous, tributeForbidden } from '../../../continuous';
import { registerDelayed } from '../../registry';
import { listCards, opts, uniqueByCard, canAffect, targetFrom, negateCardEffects, addFromDeck, destroyBy } from '../../helpers';
import { rememberTarget, sameTarget } from '../../generic/handtraps';
import {
  toGY, toDeck, banish, log, other, fieldMonsters, faceUpMonsters, freeMainZones, allFieldCards, draw, data, inMonsterZone, currentName, isOnField,
} from '../../../state';
import { payLP } from '../../../commands';
import type { GameState, PlayerId } from '../../../types';
import { ID, claimed, isElfnoteMonster, isPowerPatron, origAttr, ssWithZone, canSSFrom, setSynchroOnly, cardName, isSynchroCard, isCenter } from './util';

// ---------------------------------------------------------------------------------------------------------------- Elfnotes: Welcome Home
registerContinuous([{
  id: 'm3-welcome-protect', cardId: ID.welcome, where: 'spellTrapZone', label: 'The monster in your center Main Monster Zone cannot be destroyed by card effects',
  cannotBeDestroyed: (_s, self, t, by) => by === 'effect' && t.controller === self.controller && isCenter(t),
}]);
/** Monsters that can pay Welcome Home's cost ("send 1 monster from your hand or field"). */
const monstersHandField = (s: GameState, p: PlayerId) => [
  ...s.players[p].hand.filter((u) => data(s, u).cardType === 'monster'),
  ...fieldMonsters(s, p).map((m) => m.uid),
];
const welcomeTargets = (s: GameState, p: PlayerId, attr: string | undefined) =>
  uniqueByCard(s, listCards(s, p, 'deck', (d) => isElfnoteMonster(d) && d.attribute !== attr));
const welcome: EffectDef[] = [
  {
    id: 'm3-welcome-activate', cardId: ID.welcome, label: 'Activate (Continuous Spell)', kind: 'spell', from: ['hand', 'set'], opt: 'none', tags: [], speed: 1,
    rule: 'Activating it from the hand is a Spell Card activation (Mystical Space Typhoon can destroy it in response). Tinia PLACES it instead, which gives you no activation to respond to.',
    resolve: (ctx) => { log(ctx.s, 'Elfnotes: Welcome Home is active: your center monster cannot be destroyed by card effects'); },
  },
  {
    id: 'm3-welcome-summon', cardId: ID.welcome, label: 'Send 1 monster from your hand or field to the GY; Special Summon 1 "Elfnote" monster with a different original Attribute from your Deck in Defense Position (Synchro-only lock)', kind: 'ignition', from: ['field'], opt: 'hard', tags: ['specialSummon', 'ssFromDeck'], speed: 1,
    rule: 'An effect of a face-up Continuous Spell (not a card activation): anything that answers a card activation cannot answer it; Ash Blossom can. The cost must be a MONSTER with a different original Attribute than the Summoned one.',
    condition: (s, _c, p) => {
      if (s.players[p].mmz.every((z) => z !== null) && !monstersHandField(s, p).some((u) => s.cards[u].loc.zone === 'mmz')) return false;
      return monstersHandField(s, p).some((u) => welcomeTargets(s, p, origAttr(s, u)).length > 0);
    },
    activate: (ctx) => {
      const s = ctx.s; const p = ctx.player;
      const full = freeMainZones(s, p).length === 0;
      const cands = monstersHandField(s, p).filter((u) => welcomeTargets(s, p, origAttr(s, u)).length > 0 && (!full || s.cards[u].loc.zone === 'mmz'));
      if (!cands.length) throw new IllegalChoice('No monster can be sent for this cost');
      const u = ctx.choose<string>('Elfnotes: Welcome Home: send 1 monster from your hand or field to the GY (cost)', opts(s, cands, (x) => ({ group: s.cards[x].loc.zone === 'hand' ? 'hand' : 'field', hint: origAttr(s, x) })));
      ctx.data.attr = origAttr(s, u);
      toGY(s, u, { byPlayer: p });
      log(s, `Sent ${cardName(s, u)} to the GY (cost)`);
    },
    resolve: (ctx) => {
      const s = ctx.s; const p = ctx.player;
      setSynchroOnly(s, p);
      const cands = welcomeTargets(s, p, ctx.data.attr as string | undefined).filter((u) => canSSFrom(s, p, u));
      if (!cands.length) { log(s, 'Elfnotes: Welcome Home: no "Elfnote" monster with a different Attribute can be Special Summoned'); return; }
      const u = ctx.choose<string>(`Elfnotes: Welcome Home: Special Summon 1 "Elfnote" monster that is not ${ctx.data.attr} from your Deck in Defense Position`, opts(s, cands, (x) => ({ hint: origAttr(s, x) })));
      ssWithZone(ctx, u, { position: 'defense' });
    },
  },
];

// ---------------------------------------------------------------------------------------------------------------- Elfnotes: Rhapsodia of Madness
registerContinuous([{
  id: 'm3-rhapsodia-lock', cardId: ID.rhapsodia, where: 'spellTrapZone',
  label: 'While you control a monster in your center Main Monster Zone, your opponent\'s monsters cannot attack, except to attack that monster (not enforced by the engine yet: docs/ENGINE_REQUESTS.md)',
}]);
const rhapsodiaCostOk = (s: GameState, p: PlayerId, costUid: string) => {
  const a = origAttr(s, costUid);
  return s.players[p].gy.some((u) => isElfnoteMonster(data(s, u)) && origAttr(s, u) !== a);
};
const rhapsodia: EffectDef[] = [
  {
    id: 'm3-rhapsodia-activate', cardId: ID.rhapsodia, label: 'Activate (Continuous Trap)', kind: 'trap', from: ['set'], opt: 'none', tags: [], speed: 2,
    resolve: (ctx) => { log(ctx.s, 'Elfnotes: Rhapsodia of Madness is active'); },
  },
  {
    id: 'm3-rhapsodia-revive', cardId: ID.rhapsodia, label: 'Send 1 monster from your hand or field to the GY, then target 1 "Elfnote" monster in your GY with a different original Attribute; Special Summon it, then if you control a Synchro Monster you can negate 1 face-up card your opponent controls until the end of this turn', kind: 'quick', from: ['field'], opt: 'hard', tags: ['specialSummon', 'ssFromGY', 'negate'], speed: 2,
    rule: 'A Trap effect (it survives monster-effect negation). The negation is not targeting and is chosen on resolution. Ghost Belle negates the activation (Special Summon from the GY).',
    condition: (s, _c, p) => {
      const cands = monstersHandField(s, p).filter((u) => rhapsodiaCostOk(s, p, u));
      return cands.length > 0 && (freeMainZones(s, p).length > 0 || cands.some((u) => s.cards[u].loc.zone === 'mmz'));
    },
    activate: (ctx) => {
      const s = ctx.s; const p = ctx.player;
      const full = freeMainZones(s, p).length === 0;
      const cands = monstersHandField(s, p).filter((u) => rhapsodiaCostOk(s, p, u) && (!full || s.cards[u].loc.zone === 'mmz'));
      if (!cands.length) throw new IllegalChoice('No monster can be sent for this cost');
      const u = ctx.choose<string>('Elfnotes: Rhapsodia of Madness: send 1 monster from your hand or field to the GY (cost)', opts(s, cands, (x) => ({ group: s.cards[x].loc.zone === 'hand' ? 'hand' : 'field', hint: origAttr(s, x) })));
      const attr = origAttr(s, u);
      toGY(s, u, { byPlayer: p });
      log(s, `Sent ${cardName(s, u)} to the GY (cost)`);
      const targets = s.players[p].gy.filter((x) => isElfnoteMonster(data(s, x)) && origAttr(s, x) !== attr);
      const t = targetFrom(ctx, uniqueByCard(s, targets), `Elfnotes: Rhapsodia of Madness: target 1 "Elfnote" monster in your GY that is not ${attr}`);
      ctx.data.target = t;
    },
    resolve: (ctx) => {
      const s = ctx.s; const p = ctx.player; const t = ctx.data.target as string;
      if (s.cards[t]?.loc.zone !== 'gy') return;
      if (!ssWithZone(ctx, t)) return;
      if (!faceUpMonsters(s, p).some((m) => isSynchroCard(s, m.uid))) return;
      const cands = allFieldCards(s, other(p)).filter((c) => c.faceUp && !c.negated && canAffect(ctx, c.uid)).map((c) => c.uid);
      if (!cands.length) return;
      const u = ctx.choose<string | null>('Elfnotes: Rhapsodia of Madness: you can negate the effects of 1 face-up card your opponent controls until the end of this turn', [...opts(s, cands), { label: 'Do not negate', value: null }]);
      if (u) negateCardEffects(ctx, u, 'turn');
    },
  },
];

// ---------------------------------------------------------------------------------------------------------------- Prohibited Power Patron Portal - Terminus
const terminusSend = (s: GameState, p: PlayerId) => [
  ...listCards(s, p, 'deck', (d) => d.cardType === 'monster' && isPowerPatron(d)),
  ...listCards(s, p, 'extra', (d) => d.cardType === 'monster' && isPowerPatron(d), { faceUp: false }),
];
const terminus: EffectDef[] = [
  {
    id: 'm3-terminus', cardId: ID.terminus, label: 'Send 1 "Power Patron" monster from your Deck/Extra Deck to the GY, then you can add 1 DARK Fairy monster from your Deck (only "Power Patron" monsters can attack this turn)', kind: 'spell', from: ['hand', 'set'], opt: 'hard', optKey: 'm3-terminus', tags: ['sendDeckToGY', 'search'], speed: 1,
    rule: 'A Normal Spell activation. It includes sending from the Deck and adding from the Deck (Ash Blossom).',
    condition: (s, _c, p) => terminusSend(s, p).length > 0,
    resolve: (ctx) => {
      const s = ctx.s; const p = ctx.player;
      s.players[p].flags.turnMem.m3TerminusLock = s.turn;
      const cands = uniqueByCard(s, terminusSend(s, p));
      if (!cands.length) return;
      const u = ctx.choose<string>('Terminus: send 1 "Power Patron" monster from your Deck or Extra Deck to the GY', opts(s, cands, (x) => ({ group: s.cards[x].loc.zone === 'extra' ? 'Extra Deck' : 'Deck' })));
      toGY(s, u, { byEffect: true, effectCard: ctx.card.uid, byPlayer: p });
      log(s, `Sent ${cardName(s, u)} to the GY`);
      addFromDeck(ctx, (d) => d.cardType === 'monster' && d.attribute === 'DARK' && d.monsterType === 'Fairy', 'Terminus: you can add 1 DARK Fairy monster from your Deck to your hand', true);
    },
  },
  {
    id: 'm3-terminus-gy', cardId: ID.terminus, label: 'Start of the Damage Step, your "Power Patron" monster battles: banish this card from your GY; banish that opponent\'s monster face-down', kind: 'trigger', from: ['gy'], opt: 'hard', optKey: 'm3-terminus-gy', tags: ['banish'], speed: 1,
    trigger: (ev, c, s) => {
      if (ev.t !== 'damageStep' || !ev.target) return false;
      const a = s.cards[ev.attacker]; const t = s.cards[ev.target];
      if (!a || !t) return false;
      const mine = a.controller === c.owner ? a : t.controller === c.owner ? t : null;
      const theirs = mine === a ? t : a;
      return !!mine && inMonsterZone(mine) && isPowerPatron(getCard(mine.cardId)) && theirs.controller !== c.owner;
    },
    activate: (ctx) => {
      const s = ctx.s; const ev = ctx.batch.find((e) => e.t === 'damageStep');
      if (!ev || ev.t !== 'damageStep') throw new IllegalChoice('No battle');
      const t = s.cards[ev.attacker].controller === ctx.player ? ev.target! : ev.attacker;
      ctx.data.target = t; rememberTarget(ctx, t);
      banish(s, ctx.card.uid, { byPlayer: ctx.player });
    },
    resolve: (ctx) => { const t = ctx.data.target as string; if (sameTarget(ctx, t) && canAffect(ctx, t)) banish(ctx.s, t, { faceUp: false, byPlayer: ctx.player }); },
  },
];

// ---------------------------------------------------------------------------------------------------------------- Side: Pot of Sloth
const sloth: EffectDef = {
  id: 'm3-pot-of-sloth', cardId: ID.sloth, label: 'Draw 1 card per card your opponent controls, then put (drawn - 1) cards from your hand on the bottom of the Deck', kind: 'spell', from: ['hand', 'set'], opt: 'none', tags: ['draw'], speed: 1,
  condition: (s, _c, p) => s.players[p].flags.turnMem.m3NoSloth !== s.turn && allFieldCards(s, other(p)).length > 0 && s.players[p].deck.length > 0,
  resolve: (ctx) => {
    const s = ctx.s; const p = ctx.player;
    const n = allFieldCards(s, other(p)).length;
    const drawn = draw(s, p, n);
    if (drawn.length >= 2) {
      const k = drawn.length - 1;
      const hand = s.players[p].hand.slice();
      const picks = ctx.chooseMany<string>(`Pot of Sloth: place ${k} card(s) from your hand on the bottom of the Deck`, opts(s, hand), Math.min(k, hand.length), Math.min(k, hand.length));
      for (const u of picks) toDeck(s, u, false);
      log(s, `Pot of Sloth: placed ${picks.length} card(s) on the bottom of the Deck`);
    }
    s.players[p].flags.turnMem.m3NoSloth = s.turn;
  },
};
// ---------------------------------------------------------------------------------------------------------------- Side: Illusion Gate
const illusionGate: EffectDef = {
  id: 'm3-illusion-gate', cardId: ID.illusionGate, label: 'Pay half your LP; destroy as many monsters your opponent controls as possible, then you can Special Summon 1 monster from their GY to your field (once per Duel)', kind: 'spell', from: ['hand', 'set'], opt: 'none', tags: ['destroy', 'specialSummon', 'ssFromGY'], speed: 1,
  rule: '"You can only apply this effect of Illusion Gate once per Duel": a second copy can be activated but does nothing.',
  condition: (s, _c, p) => s.players[p].lp >= 2 && fieldMonsters(s, other(p)).length > 0,
  activate: (ctx) => { payLP(ctx, Math.floor(ctx.s.players[ctx.player].lp / 2)); },
  resolve: (ctx) => {
    const s = ctx.s; const p = ctx.player; const dm = s.players[p].flags.duelMem;
    if (dm.m3IllusionGate) { log(s, 'Illusion Gate was already applied this Duel'); return; }
    dm.m3IllusionGate = true;
    for (const m of fieldMonsters(s, other(p)).slice()) destroyBy(ctx, m.uid);
    const gy = s.players[other(p)].gy.filter((u) => data(s, u).cardType === 'monster');
    if (!gy.length || !freeMainZones(s, p).length) return;
    const u = ctx.choose<string | null>("Illusion Gate: you can Special Summon 1 monster from your opponent's GY to your field", [...opts(s, uniqueByCard(s, gy)), { label: 'Do not Summon', value: null }]);
    if (u) ssWithZone(ctx, u, { ignoreConditions: true });
  },
};
// ---------------------------------------------------------------------------------------------------------------- Side: Santa Claws
registerDelayed('m3-santa-draw', (s, d) => {
  const c = s.cards[d.uid];
  if (!c || !isOnField(c) || c.entryId !== (d.data?.entry as number)) return;
  draw(s, c.controller, 1);
  log(s, `Santa Claws: its controller draws 1 card (End Phase)`);
});
const santa: EffectDef = {
  id: 'm3-santa-claws', cardId: ID.santa, label: "Tribute 1 monster your opponent controls: Special Summon this card from your hand to your opponent's field in Defense Position", kind: 'ignition', from: ['hand'], opt: 'none', tags: ['specialSummon'], speed: 1,
  rule: 'Approximation: the real card Summons itself by its own procedure (no Chain); the engine cannot place a procedure Summon on the opponent\'s field yet, so it is an activated effect here. Tributing ignores "cannot be destroyed/targeted". Its controller (your opponent) draws 1 in the End Phase.',
  condition: (s, _c, p) => fieldMonsters(s, other(p)).length > 0 && !tributeForbidden(s, p),
  activate: (ctx) => {
    const s = ctx.s; const opp = other(ctx.player);
    const cands = fieldMonsters(s, opp).map((m) => m.uid);
    const u = ctx.choose<string>('Santa Claws: Tribute 1 monster your opponent controls', opts(s, cands));
    toGY(s, u, { asMaterial: 'tribute', byPlayer: ctx.player });
    log(s, `Tributed ${currentName(s, u)}`);
  },
  resolve: (ctx) => {
    const s = ctx.s; const opp = other(ctx.player);
    if (ctx.card.loc.zone !== 'hand') return;
    if (!ssWithZone(ctx, ctx.card.uid, { player: opp, position: 'defense' })) return;
    s.delayed.push({ kind: 'endPhase', action: 'm3-santa-draw', uid: ctx.card.uid, player: opp, turn: s.turn, data: { entry: s.cards[ctx.card.uid].entryId } });
  },
};

register([...welcome, ...rhapsodia, ...terminus, illusionGate, santa]);
if (!claimed(ID.sloth)) { register([sloth]); setSupport(ID.sloth, 'full'); }
setSupport(ID.welcome, 'full', 'Its "Synchro Monsters only" Extra Deck lock is enforced through the Elfnote module\'s rule anchors.');
setSupport(ID.rhapsodia, 'partial', 'Revive + negate implemented. "Your opponent\'s monsters cannot attack, except the center monster" is not enforced yet (engine attack-restriction hook requested).');
setSupport(ID.terminus, 'full', '"Only Power Patron monsters can attack" is enforced with cannotAttack flags.');
setSupport(ID.illusionGate, 'full');
setSupport(ID.santa, 'partial', 'Modelled as an activated effect (the engine cannot place a procedure Summon on the opponent\'s field): your responses answer its activation instead of the Summon.');

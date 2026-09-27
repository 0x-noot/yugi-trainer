/**
 * M3 Elfnote — Main Deck monsters: Elfnote Lucina / Tinia / Regina / Fortuna, Elfnote Power Patron, Medius the Pure,
 * Vidolium, Junoldo, Fydraulis Harmonia (shared with other decks: registered only if no other module did).
 * Texts: src/cards/cardData.ts (official). Every effect quotes the clause it implements in its label/rule.
 */
import { getCard } from '../../../../cards';
import { register, setSupport, IllegalChoice, type EffectDef, type Ctx } from '../../types';
import { registerContinuous, registerSummonCondition, summonForbidden } from '../../../continuous';
import { registerProcedure, type SummonProcedure } from '../../../summon';
import { registerDelayed } from '../../registry';
import { addFromDeck, listCards, opts, uniqueByCard, canAffect, hasTarget, targetFrom, discard } from '../../helpers';
import { rememberTarget, sameTarget } from '../../generic/handtraps';
import {
  toGY, toHand, toDeck, banish, log, other, faceUpMonsters, fieldMonsters, freeMainZones, freeSpellTrapZones, placeSpellTrap, random, shuffleDeck,
  spellTrapsControlled, isOnField, destroy, draw, inMonsterZone, allFieldCards, emit, data,
} from '../../../state';
import { sourceOf } from '../../../commands';
import type { GameState, PlayerId } from '../../../types';
import {
  CENTER, ID, isElfnoteCard, isElfnoteMonster, isPowerPatron, canSwitchWithCenter, switchWithCenter, lvl, addLevel, ssWithZone, canSSFrom,
  synchroSummonByEffect, isElfnoteName, nonSynchroExtra, cardName, claimed, isCenter,
} from './util';

// ---------------------------------------------------------------------------------------------------------------- common
/** "You can Special Summon this card (from your hand) to your center Main Monster Zone. You can only Special Summon X once per turn this way." */
function centerProcedure(short: string, cardId: string): SummonProcedure {
  return {
    id: `m3-${short}-center`, cardId, label: 'Special Summon this card to your center Main Monster Zone', from: ['hand'], kind: 'special', oncePerTurn: true,
    condition: (s, p) => s.players[p].mmz[CENTER] === null,
    perform: () => ({ zone: { zone: 'mmz', index: CENTER }, position: 'attack' }),
  };
}
/** Opponent's-turn Quick Effect shared by Lucina / Tinia / Fortuna: "switch the locations of this card … and the monster in your center Main Monster Zone, then you can …" */
function switchEffect(short: string, cardId: string, label: string, tags: EffectDef['tags'], rule: string, then: (ctx: Ctx) => void): EffectDef {
  return {
    id: `m3-${short}-switch`, cardId, label, kind: 'quick', from: ['field'], opt: 'hard', tags, speed: 2, oppTurnOnly: true, rule,
    condition: (s, c) => canSwitchWithCenter(s, c),
    resolve: (ctx) => {
      const c = ctx.s.cards[ctx.card.uid];
      if (!c || !inMonsterZone(c) || !c.faceUp || c.entryId !== ctx.link!.entryId) return;
      if (!switchWithCenter(ctx.s, c.uid)) return;
      then(ctx);
    },
  };
}
/** "place 1 "Elfnote" Continuous Spell/Trap from your hand/Deck face-up on your field" — not an activation, not a search. */
function placeFaceUp(ctx: Ctx, kind: 'spell' | 'trap', zones: ('hand' | 'deck')[], title: string): string | null {
  const s = ctx.s; const p = ctx.player;
  if (freeSpellTrapZones(s, p) === 0) { log(s, 'No free Spell & Trap Zone'); return null; }
  const f = (d: ReturnType<typeof getCard>) => d.cardType === kind && (kind === 'spell' ? d.spellKind === 'continuous' : d.trapKind === 'continuous') && isElfnoteCard(d);
  const cands = uniqueByCard(s, zones.flatMap((z) => listCards(s, p, z, f)));
  if (!cands.length) { log(s, `No card to place for: ${title}`); return null; }
  const u = ctx.choose<string>(title, opts(s, cands, (x) => ({ group: s.cards[x].loc.zone })));
  const from = s.cards[u].loc.zone;
  s.cards[u].controller = p;
  placeSpellTrap(s, u, true);
  log(s, `${cardName(s, u)} is placed face-up from the ${from === 'deck' ? 'Deck' : 'hand'} (it is not activated)`);
  return u;
}
const placeable = (s: GameState, p: PlayerId, kind: 'spell' | 'trap', zones: ('hand' | 'deck')[]) =>
  freeSpellTrapZones(s, p) > 0 && zones.some((z) => listCards(s, p, z, (d) => d.cardType === kind && (kind === 'spell' ? d.spellKind === 'continuous' : d.trapKind === 'continuous') && isElfnoteCard(d)).length > 0);

// ---------------------------------------------------------------------------------------------------------------- Elfnote Lucina
registerProcedure([centerProcedure('lucina', ID.lucina), centerProcedure('tinia', ID.tinia), centerProcedure('fortuna', ID.fortuna)]);
const lucina: EffectDef[] = [
  {
    id: 'm3-lucina-search', cardId: ID.lucina, label: 'Add 1 "Elfnote" monster from your Deck to your hand, except "Elfnote Lucina"', kind: 'ignition', from: ['field'], opt: 'hard', tags: ['search'], speed: 1,
    rule: '"During your Main Phase: You can add 1 "Elfnote" monster from your Deck to your hand, except "Elfnote Lucina"." A search (Ash, Dominus Purge). Destroying Lucina in response does not stop it.',
    condition: (s, _c, p) => listCards(s, p, 'deck', (d) => isElfnoteMonster(d) && d.id !== ID.lucina).length > 0,
    resolve: (ctx) => { addFromDeck(ctx, (d) => isElfnoteMonster(d) && d.id !== ID.lucina, 'Elfnote Lucina: add 1 "Elfnote" monster from your Deck to your hand'); },
  },
  switchEffect('lucina', ID.lucina, "Opponent's turn: switch with your center monster, then you can return 1 Level 6 or lower monster your opponent controls to the hand", ['bounce'],
    'Only on your opponent\'s turn and only while this card is OFF center with a monster in the center. The return is not targeting (chosen when it resolves).',
    (ctx) => {
      const s = ctx.s;
      const cands = faceUpMonsters(s, other(ctx.player)).filter((m) => lvl(s, m.uid) > 0 && lvl(s, m.uid) <= 6 && canAffect(ctx, m.uid)).map((m) => m.uid);
      if (!cands.length) return;
      const u = ctx.choose<string | null>('Elfnote Lucina: you can return 1 Level 6 or lower monster your opponent controls to the hand', [...opts(s, cands), { label: 'Do not return a monster', value: null }]);
      if (u) { toHand(s, u); log(s, `${cardName(s, u)} is returned to the hand`); }
    }),
];

// ---------------------------------------------------------------------------------------------------------------- Elfnote Tinia
registerDelayed('m3-tinia-return', (s, d) => { const c = s.cards[d.uid]; if (c && c.loc.zone === 'banished' && c.faceUp) { toHand(s, d.uid); log(s, `${cardName(s, d.uid)} returns to the hand (Elfnote Tinia)`); } });
const tinia: EffectDef[] = [
  {
    id: 'm3-tinia-place', cardId: ID.tinia, label: 'Place 1 "Elfnote" Continuous Spell from your Deck face-up on your field', kind: 'ignition', from: ['field'], opt: 'hard', tags: [], speed: 1,
    rule: 'Placing is neither activating nor adding: Ash, Droll, Dominus Purge and Verdict of Anubis cannot stop it (negate Tinia\'s effect instead).',
    condition: (s, _c, p) => placeable(s, p, 'spell', ['deck']),
    resolve: (ctx) => { placeFaceUp(ctx, 'spell', ['deck'], 'Elfnote Tinia: place 1 "Elfnote" Continuous Spell from your Deck face-up'); },
  },
  switchEffect('tinia', ID.tinia, "Opponent's turn: switch with your center monster, then you can banish 1 random card from your opponent's hand face-up until the End Phase", ['banish'],
    'The banished card comes back to its owner\'s hand in the End Phase.',
    (ctx) => {
      const s = ctx.s; const opp = other(ctx.player);
      const hand = s.players[opp].hand;
      if (!hand.length) return;
      const go = ctx.choose<boolean>('Elfnote Tinia: banish 1 random card from your opponent\'s hand until the End Phase?', [{ label: 'Yes', value: true }, { label: 'No', value: false }]);
      if (!go) return;
      const u = hand[Math.floor(random(s) * hand.length)];
      banish(s, u, { byPlayer: ctx.player });
      if (s.cards[u].loc.zone === 'banished') s.delayed.push({ kind: 'endPhase', action: 'm3-tinia-return', uid: u, player: opp, turn: s.turn });
    }),
];

// ---------------------------------------------------------------------------------------------------------------- Elfnote Regina
const reginaCosts = (s: GameState, p: PlayerId, self: string): string[] => [
  ...s.players[p].hand.filter((u) => u !== self && isElfnoteCard(data(s, u))),
  ...allFieldCards(s, p).filter((c) => c.faceUp && c.uid !== self && isElfnoteCard(getCard(c.cardId))).map((c) => c.uid),
];
const regina: EffectDef[] = [
  {
    id: 'm3-regina-hand', cardId: ID.regina, label: 'Send 1 other "Elfnote" card from your hand or face-up field to the GY; Special Summon this card', kind: 'quick', from: ['hand'], opt: 'hard', tags: ['specialSummon'], speed: 2,
    rule: 'A Quick Effect from the hand (both turns). Sending the center monster as the cost lets Regina land in the center, which turns on her Deck summon.',
    condition: (s, c, p) => canSSFrom(s, p, c.uid) ? reginaCosts(s, p, c.uid).length > 0 : reginaCosts(s, p, c.uid).some((u) => s.cards[u].loc.zone === 'mmz'),
    activate: (ctx) => {
      const s = ctx.s;
      const free = freeMainZones(s, ctx.player).length > 0;
      const cands = reginaCosts(s, ctx.player, ctx.card.uid).filter((u) => free || s.cards[u].loc.zone === 'mmz');
      const u = ctx.choose<string>('Elfnote Regina: send 1 other "Elfnote" card from your hand or face-up field to the GY (cost)', opts(s, cands, (x) => ({ group: s.cards[x].loc.zone === 'hand' ? 'hand' : 'field' })));
      toGY(s, u, { byPlayer: ctx.player });
      log(s, `Sent ${cardName(s, u)} to the GY (cost)`);
    },
    resolve: (ctx) => { if (ctx.card.loc.zone === 'hand') ssWithZone(ctx, ctx.card.uid); },
  },
  {
    id: 'm3-regina-deck', cardId: ID.regina, label: 'Normal or Special Summoned to the center Main Monster Zone: Special Summon 1 "Elfnote" monster from your Deck, except "Elfnote Regina"', kind: 'trigger', from: ['field'], opt: 'hard', tags: ['specialSummon', 'ssFromDeck'], speed: 1,
    rule: 'Their biggest choke point: Ash, Dominus Impulse, Solemn Warning, Imperm/Veiler stop it. Destroying Regina in response does not (it does not need to stay on the field).',
    trigger: (ev, c) => ev.t === 'summon' && ev.uid === c.uid && ev.kind !== 'flip' && ev.zone.zone === 'mmz' && ev.zone.index === CENTER,
    condition: (s, _c, p) => freeMainZones(s, p).length > 0 && listCards(s, p, 'deck', (d) => isElfnoteMonster(d) && d.id !== ID.regina).length > 0,
    resolve: (ctx) => {
      const s = ctx.s;
      const cands = uniqueByCard(s, listCards(s, ctx.player, 'deck', (d) => isElfnoteMonster(d) && d.id !== ID.regina)).filter((u) => canSSFrom(s, ctx.player, u));
      if (!cands.length) { log(s, 'Elfnote Regina: no monster can be Special Summoned from the Deck'); return; }
      const u = ctx.choose<string>('Elfnote Regina: Special Summon 1 "Elfnote" monster from your Deck', opts(s, cands));
      ssWithZone(ctx, u);
    },
  },
  {
    id: 'm3-regina-return', cardId: ID.regina, label: 'Sent to the GY as Synchro Material: add this card to your hand', kind: 'trigger', from: ['gy'], opt: 'hard', tags: ['gyToHand'], speed: 1,
    trigger: (ev, c) => ev.t === 'toGY' && ev.uid === c.uid && ev.asMaterial === 'synchro',
    resolve: (ctx) => { if (ctx.card.loc.zone === 'gy') { toHand(ctx.s, ctx.card.uid); log(ctx.s, 'Elfnote Regina returns to the hand'); } },
  },
];

// ---------------------------------------------------------------------------------------------------------------- Elfnote Fortuna
const fortuna: EffectDef[] = [
  {
    id: 'm3-fortuna-place', cardId: ID.fortuna, label: 'Place 1 "Elfnote" Continuous Trap from your hand or Deck face-up on your field', kind: 'ignition', from: ['field'], opt: 'hard', tags: [], speed: 1,
    rule: 'Placing is not activating: Rhapsodia arrives face-up and its effect can be used right away (also on your turn).',
    condition: (s, _c, p) => placeable(s, p, 'trap', ['hand', 'deck']),
    resolve: (ctx) => { placeFaceUp(ctx, 'trap', ['hand', 'deck'], 'Elfnote Fortuna: place 1 "Elfnote" Continuous Trap from your hand or Deck face-up'); },
  },
  switchEffect('fortuna', ID.fortuna, "Opponent's turn: switch with your center monster, then you can return 1 face-up Spell/Trap on the field to the hand", ['bounce'],
    'Not targeting. Your face-up Field Spell, Continuous Spells/Traps and Apophis Trap Monsters (still Traps) can be returned.',
    (ctx) => {
      const s = ctx.s;
      const cands = [...spellTrapsControlled(s, other(ctx.player)), ...spellTrapsControlled(s, ctx.player)].filter((c) => c.faceUp && canAffect(ctx, c.uid)).map((c) => c.uid);
      if (!cands.length) return;
      const u = ctx.choose<string | null>('Elfnote Fortuna: you can return 1 face-up Spell/Trap on the field to the hand', [...opts(s, cands, (x) => ({ group: s.cards[x].controller === ctx.player ? 'your field' : "opponent's field" })), { label: 'Do not return a card', value: null }]);
      if (u) { toHand(s, u); log(s, `${cardName(s, u)} is returned to the hand`); }
    }),
];

// ---------------------------------------------------------------------------------------------------------------- Elfnote Power Patron
registerContinuous([{
  id: 'm3-epp-lock', cardId: ID.epp, where: 'monsterZone', label: 'You cannot Special Summon from the Extra Deck, except Synchro Monsters',
  forbidSummon: (_s, self, player, cardId) => (player === self.controller && nonSynchroExtra(cardId) ? 'Elfnote Power Patron: you can only Special Summon Synchro Monsters from the Extra Deck' : null),
}]);
const epp: EffectDef[] = [
  {
    id: 'm3-epp-level', cardId: ID.epp, label: 'Target the monster in your center Main Monster Zone: its Level +3, then you can Synchro Summon 1 "Elfnote" Synchro Monster or "Junora"', kind: 'quick', from: ['field'], opt: 'hard', tags: ['synchroSummon'], speed: 2, phases: ['main1', 'main2'],
    rule: 'A Quick Effect in either player\'s Main Phase. The Synchro Summon happens right after it resolves: as Chain Link 1 your opponent can still negate that Summon (Solemn Warning); chained to something else it cannot be negated. Its activation does not Special Summon (Dominus Impulse cannot answer it).',
    condition: (s, c, p) => { const t = s.players[p].mmz[CENTER]; return !!t && s.cards[t].faceUp && lvl(s, t) > 0 && hasTarget(s, p, c.uid, [t]); },
    activate: (ctx) => {
      const t = ctx.s.players[ctx.player].mmz[CENTER];
      if (!t) throw new IllegalChoice('No monster in your center Main Monster Zone');
      targetFrom(ctx, [t], 'Elfnote Power Patron: target the monster in your center Main Monster Zone');
      rememberTarget(ctx, t); ctx.data.target = t;
    },
    resolve: (ctx) => {
      const s = ctx.s; const t = ctx.data.target as string;
      if (!sameTarget(ctx, t) || !isCenter(s.cards[t]) || !s.cards[t].faceUp || !canAffect(ctx, t, true)) { log(s, 'Elfnote Power Patron: the target is no longer in the center — nothing happens'); return; }
      addLevel(s, t, 3, true);
      const window = s.chain.length === 1 && s.chain[0].id === ctx.link!.id;
      synchroSummonByEffect(ctx, (d) => (isElfnoteName(d.name) && d.monsterKind === 'synchro') || d.id === ID.junora, 'Elfnote Power Patron', { window, optional: true });
    },
  },
  {
    id: 'm3-epp-search', cardId: ID.epp, label: 'Sent to the GY as Synchro Material: add 1 "Elfnote" card from your Deck to your hand', kind: 'trigger', from: ['gy'], opt: 'hard', tags: ['search'], speed: 1,
    rule: 'It triggers even if the effects of EPP were negated on the field (the negation ends when it leaves).',
    trigger: (ev, c) => ev.t === 'toGY' && ev.uid === c.uid && ev.asMaterial === 'synchro',
    condition: (s, _c, p) => listCards(s, p, 'deck', (d) => isElfnoteCard(d)).length > 0,
    resolve: (ctx) => { addFromDeck(ctx, (d) => isElfnoteCard(d), 'Elfnote Power Patron: add 1 "Elfnote" card from your Deck to your hand'); },
  },
];

// ---------------------------------------------------------------------------------------------------------------- Medius the Pure
const ppMonstersInDeck = (s: GameState, p: PlayerId) => listCards(s, p, 'deck', (d) => d.cardType === 'monster' && isPowerPatron(d));
const mediusShuffleCands = (s: GameState, p: PlayerId) => [
  ...s.players[p].hand.filter((u) => data(s, u).cardType === 'monster'),
  ...faceUpMonsters(s, p).map((m) => m.uid),
];
const medius: EffectDef[] = [
  {
    id: 'm3-medius-pp', cardId: ID.medius, label: 'Normal or Special Summoned: add to your hand, or Special Summon, 1 "Power Patron" monster from your Deck', kind: 'trigger', from: ['field'], opt: 'hard', tags: ['search', 'ssFromDeck', 'specialSummon'], speed: 1,
    rule: 'The effect includes BOTH adding and Special Summoning from the Deck (chosen on resolution): Ash, Dominus Purge, Dominus Impulse and Solemn Warning can all answer it.',
    trigger: (ev, c) => ev.t === 'summon' && ev.uid === c.uid && ev.kind !== 'flip',
    condition: (s, _c, p) => ppMonstersInDeck(s, p).length > 0,
    resolve: (ctx) => {
      const s = ctx.s; const p = ctx.player;
      const canAdd = !s.players[p].flags.noAddFromDeck;
      const cands = uniqueByCard(s, ppMonstersInDeck(s, p)).filter((u) => canAdd || canSSFrom(s, p, u));
      if (!cands.length) { log(s, 'Medius the Pure: no "Power Patron" monster can be added or Special Summoned'); return; }
      const u = ctx.choose<string>('Medius the Pure: choose 1 "Power Patron" monster in your Deck', opts(s, cands));
      const modes = [...(canSSFrom(s, p, u) ? [{ label: 'Special Summon it', value: 'ss' }] : []), ...(canAdd ? [{ label: 'Add it to your hand', value: 'add' }] : [])];
      const mode = modes.length === 1 ? modes[0].value : ctx.choose<string>(`Medius the Pure: Special Summon ${cardName(s, u)} or add it to your hand?`, modes);
      if (mode === 'add') { toHand(s, u); log(s, `Medius the Pure added ${cardName(s, u)} from the Deck to the hand`); }
      else ssWithZone(ctx, u);
    },
  },
  {
    id: 'm3-medius-revive', cardId: ID.medius, label: 'In the GY: shuffle 1 monster from your hand or face-up field into the Deck, and if you do, Special Summon this card (banish it when it leaves the field)', kind: 'ignition', from: ['gy'], opt: 'hard', tags: ['specialSummon', 'ssFromGY'], speed: 1,
    rule: 'The shuffle is part of the effect (not a cost). Ghost Belle negates it (Special Summon from the GY).',
    condition: (s, c, p) => { const cands = mediusShuffleCands(s, p); return cands.length > 0 && (freeMainZones(s, p).length > 0 || cands.some((u) => s.cards[u].loc.zone === 'mmz')) && summonForbidden(s, p, c.cardId, 'special', true) === null; },
    resolve: (ctx) => {
      const s = ctx.s; const p = ctx.player;
      const cands = mediusShuffleCands(s, p);
      if (!cands.length || ctx.card.loc.zone !== 'gy') return;
      const u = ctx.choose<string>('Medius the Pure: shuffle 1 monster from your hand or face-up field into the Deck', opts(s, cands, (x) => ({ group: s.cards[x].loc.zone === 'hand' ? 'hand' : 'field' })));
      toDeck(s, u);
      shuffleDeck(s, p);
      if (s.cards[u].loc.zone !== 'deck' && s.cards[u].loc.zone !== 'extra') return;
      ssWithZone(ctx, ctx.card.uid, { banishIfLeaves: true });
    },
  },
];

// ---------------------------------------------------------------------------------------------------------------- Vidolium the Unstable Power Patron of Unity
registerSummonCondition(ID.vidolium, () => 'Vidolium must be Special Summoned by its own procedure (returning 1 Fusion, 1 Synchro and 1 Xyz Monster) — not supported');
registerContinuous([
  { id: 'm3-vidolium-unaffected', cardId: ID.vidolium, where: 'monsterZone', label: 'Unaffected by monster effects, except "Power Patron" monsters', unaffected: (_s, self, t, src) => t.uid === self.uid && !!src.monsterEffect && !!src.cardId && !isPowerPatron(getCard(src.cardId)) },
]);
const vidolium: EffectDef[] = [
  {
    id: 'm3-vidolium-pend', cardId: ID.vidolium, label: 'Pendulum Effect: destroy this card, and either Special Summon 1 "Power Patron" monster from your hand or GY, or give your original Level 12 "Power Patron" monsters 5000 ATK this turn', kind: 'pendulum', from: ['pzone'], opt: 'hard', speed: 1,
    tags: (ctx) => (ctx.data.mode === 'ss' ? ['destroy', 'specialSummon', 'ssFromGY'] : ['destroy']),
    rule: 'Destroyed in the Pendulum Zone it goes face-up to the Extra Deck, which triggers its monster effect: add 1 "Power Patron" card (usually Terminus).',
    activate: (ctx) => {
      const s = ctx.s; const p = ctx.player;
      const ssCands = [...s.players[p].hand, ...s.players[p].gy].filter((u) => { const d = data(s, u); return d.cardType === 'monster' && isPowerPatron(d) && canSSFrom(s, p, u); });
      const modes = [{ label: 'Destroy this card; your original Level 12 "Power Patron" monsters gain 5000 ATK this turn', value: 'atk' }];
      if (ssCands.length) modes.unshift({ label: 'Destroy this card, and if you do, Special Summon 1 "Power Patron" monster from your hand or GY', value: 'ss' });
      ctx.data.mode = ctx.choose<string>('Vidolium: activate 1 of these effects', modes);
    },
    resolve: (ctx) => {
      const s = ctx.s; const p = ctx.player; const c = s.cards[ctx.card.uid];
      if (!c || c.loc.zone !== 'pzone') return;
      if (!destroy(s, c.uid, 'effect', { src: sourceOf(ctx) })) return;
      if (ctx.data.mode === 'atk') { s.players[p].flags.turnMem.m3VidoliumAtk = s.turn; log(s, 'Original Level 12 "Power Patron" monsters you control gain 5000 ATK this turn'); return; }
      const cands = [...s.players[p].hand, ...s.players[p].gy].filter((u) => { const d = data(s, u); return d.cardType === 'monster' && isPowerPatron(d) && canSSFrom(s, p, u); });
      if (!cands.length) return;
      const u = ctx.choose<string>('Vidolium: Special Summon 1 "Power Patron" monster from your hand or GY', opts(s, uniqueByCard(s, cands), (x) => ({ group: s.cards[x].loc.zone })));
      ssWithZone(ctx, u);
    },
  },
  {
    id: 'm3-vidolium-search', cardId: ID.vidolium, label: 'Added to your Extra Deck face-up: add 1 "Power Patron" card from your Deck to your hand', kind: 'trigger', from: ['extra'], opt: 'hard', tags: ['search'], speed: 1,
    trigger: (ev, c) => ev.t === 'toExtra' && ev.uid === c.uid && ev.faceUp,
    condition: (s, _c, p) => listCards(s, p, 'deck', (d) => isPowerPatron(d)).length > 0,
    resolve: (ctx) => { addFromDeck(ctx, (d) => isPowerPatron(d), 'Vidolium: add 1 "Power Patron" card from your Deck to your hand'); },
  },
];
registerContinuous([{ id: 'm3-vidolium-atk', cardId: ID.vidolium, where: 'monsterZone', atkMod: (s, self, t) => (t.uid === self.uid && s.players[self.controller].flags.turnMem.m3VidoliumAtk === s.turn ? 5000 : 0) }]);

// ---------------------------------------------------------------------------------------------------------------- Junoldo the Shadespirit Power Patron
const junoldoAddCands = (s: GameState, p: PlayerId) => [
  ...s.players[p].extra.filter((u) => s.cards[u].faceUp),
  ...s.players[p].gy,
].filter((u) => { const d = data(s, u); return d.id !== ID.junoldo && (isPowerPatron(d) || isElfnoteCard(d)); });
const junoraInExtra = (s: GameState, p: PlayerId) => s.players[p].extra.find((u) => s.cards[u].cardId === ID.junora && !s.cards[u].faceUp);
const junoldo: EffectDef[] = [
  {
    id: 'm3-junoldo-junora', cardId: ID.junoldo, label: 'Banish the top 3 cards of your Deck face-down; destroy this card, and if you do, Special Summon "Junora the Power Patron of Tuning" from your Extra Deck (treated as a Synchro Summon)', kind: 'ignition', from: ['field'], opt: 'hard', tags: ['specialSummon', 'destroy'], speed: 1,
    rule: 'The going-second breaker: Junora is treated as Synchro Summoned, so its "negate the effects of all face-up cards your opponent controls" triggers. It Special Summons (Dominus Impulse, Solemn Warning answer it). If Junoldo cannot be destroyed (Welcome Home in the center), Junora is not Summoned.',
    condition: (s, _c, p) => s.players[p].deck.length >= 3 && !!junoraInExtra(s, p),
    activate: (ctx) => {
      const s = ctx.s; const p = ctx.player;
      const top3 = s.players[p].deck.slice(0, 3);
      if (top3.length < 3) throw new IllegalChoice('You need 3 cards in your Deck');
      for (const u of top3) banish(s, u, { faceUp: false, byPlayer: p });
      log(s, 'Junoldo: banished the top 3 cards of the Deck face-down (cost)');
    },
    resolve: (ctx) => {
      const s = ctx.s; const p = ctx.player; const c = s.cards[ctx.card.uid];
      if (!c || !isOnField(c) || c.entryId !== ctx.link!.entryId) return;
      if (!destroy(s, c.uid, 'effect', { src: sourceOf(ctx) })) return;
      const j = junoraInExtra(s, p);
      if (!j) return;
      ssWithZone(ctx, j, { kind: 'synchro' });
    },
  },
  {
    id: 'm3-junoldo-add', cardId: ID.junoldo, label: 'Added to your Extra Deck face-up: add 1 "Power Patron" or "Elfnote" card from your face-up Extra Deck or GY to your hand, except "Junoldo"', kind: 'trigger', from: ['extra'], opt: 'hard', tags: ['gyToHand'], speed: 1,
    trigger: (ev, c) => ev.t === 'toExtra' && ev.uid === c.uid && ev.faceUp,
    condition: (s, _c, p) => junoldoAddCands(s, p).length > 0,
    resolve: (ctx) => {
      const s = ctx.s; const cands = uniqueByCard(s, junoldoAddCands(s, ctx.player));
      if (!cands.length) return;
      const u = ctx.choose<string>('Junoldo: add 1 "Power Patron" or "Elfnote" card from your face-up Extra Deck or GY to your hand', opts(s, cands, (x) => ({ group: s.cards[x].loc.zone })));
      toHand(s, u); log(s, `Junoldo added ${cardName(s, u)} to the hand`);
    },
  },
  {
    id: 'm3-junoldo-pend', cardId: ID.junoldo, label: 'Pendulum Effect: a "Power Patron" or "Elfnote" monster is Special Summoned to your field: destroy this card, draw 2, then discard 1', kind: 'trigger', from: ['pzone'], opt: 'hard', tags: ['draw'], speed: 1,
    rule: 'Engine limitation: this Pendulum (Spell) effect is counted as a monster effect activation (Inspector Boarder, Dominus drawbacks).',
    trigger: (ev, c, s) => ev.t === 'summon' && ev.player === c.controller && ev.kind !== 'normal' && ev.kind !== 'tribute' && ev.kind !== 'flip' && !!s.cards[ev.uid] && (isPowerPatron(getCard(s.cards[ev.uid].cardId)) || isElfnoteCard(getCard(s.cards[ev.uid].cardId))),
    resolve: (ctx) => {
      const s = ctx.s; const c = s.cards[ctx.card.uid];
      if (!c || c.loc.zone !== 'pzone') return;
      if (!destroy(s, c.uid, 'effect', { src: sourceOf(ctx) })) return;
      const drawn = draw(s, ctx.player, 2);
      if (!drawn.length || !s.players[ctx.player].hand.length) return;
      discard(ctx, 1, true, () => true, 'Junoldo: discard 1 card');
    },
  },
];

// ---------------------------------------------------------------------------------------------------------------- Fydraulis Harmonia (shared: M2, M3, M6)
const topLink = (s: GameState) => s.chain[s.chain.length - 1];
const harmonia: EffectDef = {
  id: 'm3-harmonia', cardId: ID.harmonia, label: 'Opponent\'s monster activates its effect: reveal this and up to 5 Synchro Monsters; 2+: Special Summon this, 4+: send 1 revealed Synchro to the GY, 6: destroy 1 monster your opponent controls', kind: 'quick', from: ['hand'], opt: 'hard', tags: ['specialSummon', 'destroy'], speed: 2,
  rule: 'The reveal is part of the activation. With 5 Synchros revealed it Summons itself, dumps a Synchro (Golden Cloud Beast - Malong then bounces a face-up card) and destroys a monster. Afterwards non-Synchro Extra Deck monsters\' effects are locked (irrelevant for an all-Synchro Extra Deck).',
  condition: (s, _c, p) => {
    const l = topLink(s);
    if (!l || l.negated || l.controller === p || !l.monsterEffect) return false;
    const c = s.cards[l.uid];
    return !!c && inMonsterZone(c) && c.controller !== p && s.players[p].extra.some((u) => !s.cards[u].faceUp && data(s, u).monsterKind === 'synchro');
  },
  activate: (ctx) => {
    const s = ctx.s;
    const syn = uniqueByCard(s, s.players[ctx.player].extra.filter((u) => !s.cards[u].faceUp && data(s, u).monsterKind === 'synchro'));
    const max = Math.min(5, syn.length);
    const picks = ctx.chooseMany<string>('Fydraulis Harmonia: reveal up to 5 Synchro Monsters from your Extra Deck', opts(s, syn), 1, max);
    emit(s, { t: 'reveal', uids: [ctx.card.uid, ...picks], player: ctx.player });
    log(s, `Fydraulis Harmonia: revealed itself and ${picks.length} Synchro Monster(s)`);
    ctx.data.revealed = picks; ctx.data.n = picks.length + 1;
  },
  resolve: (ctx) => {
    const s = ctx.s; const p = ctx.player; const n = ctx.data.n as number;
    if (n >= 2 && ctx.card.loc.zone === 'hand') ssWithZone(ctx, ctx.card.uid);
    if (n >= 4) {
      const rev = (ctx.data.revealed as string[]).filter((u) => s.cards[u].loc.zone === 'extra' && !s.cards[u].faceUp);
      if (rev.length) { const u = ctx.choose<string>('Fydraulis Harmonia: send 1 revealed Synchro Monster to the GY', opts(s, rev)); toGY(s, u, { byEffect: true, byPlayer: p }); log(s, `Sent ${cardName(s, u)} from the Extra Deck to the GY`); }
    }
    if (n >= 6) {
      const cands = fieldMonsters(s, other(p)).filter((m) => canAffect(ctx, m.uid)).map((m) => m.uid);
      if (cands.length) { const u = ctx.choose<string>('Fydraulis Harmonia: destroy 1 monster your opponent controls', opts(s, cands)); destroy(s, u, 'effect', { src: sourceOf(ctx) }); }
    }
  },
};

// ---------------------------------------------------------------------------------------------------------------- register
register([...lucina, ...tinia, ...regina, ...fortuna, ...epp, ...medius, ...vidolium, ...junoldo]);
setSupport(ID.lucina, 'full');
setSupport(ID.tinia, 'full');
setSupport(ID.regina, 'full');
setSupport(ID.fortuna, 'full');
setSupport(ID.epp, 'full', 'The +3 Level is an engine Level modifier (every Synchro/Xyz Summon sees it). As Chain Link 1 the Synchro Summon can be negated by Summon negation; chained to something it cannot (RULES_SCOPE §4).');
setSupport(ID.medius, 'full');
setSupport(ID.vidolium, 'partial', 'Pendulum Effect and "added to the Extra Deck face-up" search implemented. Its own Summon procedure (returning a Fusion, a Synchro and an Xyz) and "banish all GYs" are not (the Elfnote deck never Summons it). Placing it in the Pendulum Zone is not treated as a Spell Card activation (engine).');
setSupport(ID.junoldo, 'full', 'Monster effect (Junora), Extra Deck add and Pendulum Effect (draw 2, discard 1). Activated in the Pendulum Zone it is a Spell effect (not a monster effect: Inspector Boarder and Dominus locks ignore it).');
if (!claimed(ID.harmonia)) {
  register([harmonia]);
  setSupport(ID.harmonia, 'partial', 'Reveal/Summon/send/destroy implemented. The follow-up lock on non-Synchro Extra Deck monsters\' effects is not simulated.');
}

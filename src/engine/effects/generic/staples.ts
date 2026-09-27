/** Generic Spells/Traps (draw/search staples, board breakers, negation) used across decks. */
import { getCard } from '../../../cards';
import { register, setSupport, type EffectDef } from '../types';
import { registerContinuous } from '../../continuous';
import { registerDelayed } from '../registry';
import { targetFrom, opts, uniqueByCard, listCards, addFromDeck, canAffect, hasTarget, oppFaceUpMonsters, negateCardEffects, destroyBy, setCard } from '../helpers';
import { rememberTarget, sameTarget } from './handtraps';
import {
  data, toHand, banish, log, other, fieldMonsters, isOnField, draw, random, spellTrapsControlled, allFieldCards,
  placeMonster, freeMainZones, currentName, shuffleDeck, toDeck, inMonsterZone, } from '../../state';
import { negateLink, payLP, canPayLP } from '../../commands';
import type { GameState, PlayerId } from '../../types';

const calledBy: EffectDef = {
  id: 'called-by', cardId: 'called-by-the-grave', label: "Target 1 monster in your opponent's GY; banish it, and negate that name's effects until the end of the next turn", kind: 'spell', from: ['hand', 'set'], opt: 'none', tags: ['negate', 'banishFromGY'], speed: 2,
  condition: (s, c, p) => hasTarget(s, p, c.uid, s.players[other(p)].gy.filter((u) => getCard(s.cards[u].cardId).cardType === 'monster')),
  rule: 'Chain it to a hand trap that is already in the GY (Ash, Ghost Belle…): it banishes it and negates that activation. Monsters with that name are also negated until the end of the NEXT turn.',
  activate: (ctx) => { ctx.data.target = targetFrom(ctx, ctx.s.players[other(ctx.player)].gy.filter((u) => getCard(ctx.s.cards[u].cardId).cardType === 'monster'), "Target 1 monster in your opponent's GY"); },
  resolve: (ctx) => {
    const t = ctx.data.target as string; const c = ctx.s.cards[t]; if (!c || c.loc.zone !== 'gy') return;
    const name = getCard(c.cardId).name;
    banish(ctx.s, t, { byPlayer: ctx.player });
    if (ctx.s.cards[t].loc.zone !== 'banished') return;
    const opp = other(ctx.player);
    ctx.s.players[opp].flags.calledByNames.push({ name, untilTurn: ctx.s.turn + 1 });
    for (const l of ctx.s.chain) if (l.monsterEffect && getCard(l.cardId).name === name) negateLink(ctx.s, l.id, 'Called by the Grave', 'effect');
    for (const m of [...fieldMonsters(ctx.s, 0), ...fieldMonsters(ctx.s, 1)]) if (getCard(m.cardId).name === name && m.faceUp) { m.negated = 'turn'; m.negatedUntilTurn = ctx.s.turn + 1; }
    log(ctx.s, `${name} is banished; monsters named "${name}" are negated until the end of the next turn`);
  },
};
const crossout: EffectDef = {
  id: 'crossout', cardId: 'crossout-designator', label: "Declare a card name; banish 1 from your Main Deck; negate that name's effects this turn", kind: 'spell', from: ['hand', 'set'], opt: 'none', oncePerTurnCard: true, tags: ['negate'], speed: 2,
  condition: (s, _c, p) => s.players[p].deck.length > 0,
  rule: 'You need a copy of the declared card in your OWN Main Deck. It negates every card with that original name (both players) until the end of the turn, including activations already on the Chain.',
  activate: (ctx) => { const names = [...new Set(ctx.s.players[ctx.player].deck.map((u) => getCard(ctx.s.cards[u].cardId).name))].sort(); ctx.data.name = ctx.choose<string>('Declare 1 card name (a copy must be in your Main Deck)', names.map((n) => ({ label: n, value: n }))); },
  resolve: (ctx) => {
    const name = ctx.data.name as string;
    const u = ctx.s.players[ctx.player].deck.find((x) => getCard(ctx.s.cards[x].cardId).name === name); if (!u) return;
    banish(ctx.s, u, { byPlayer: ctx.player });
    if (ctx.s.cards[u].loc.zone !== 'banished') return;
    for (const p of [0, 1] as PlayerId[]) ctx.s.players[p].flags.crossoutNames.push(name);
    for (const l of ctx.s.chain) if (getCard(l.cardId).name === name && l.id !== ctx.link!.id) negateLink(ctx.s, l.id, 'Crossout Designator', 'effect');
    for (const p of [0, 1] as PlayerId[]) for (const c of allFieldCards(ctx.s, p)) if (getCard(c.cardId).name === name && c.faceUp) c.negated = 'turn';
    log(ctx.s, `"${name}" is negated this turn`);
  },
};
const ttt: EffectDef = {
  id: 'ttt', cardId: 'triple-tactics-talent', label: 'Opponent activated a monster effect in your Main Phase: draw 2 / take control of 1 monster / look at the hand and shuffle 1', kind: 'spell', from: ['hand', 'set'], opt: 'none', oncePerTurnCard: true, tags: (ctx) => (ctx.data.mode === 'draw' ? ['draw'] : []), speed: 1,
  condition: (s, _c, p) => !!s.players[p].flags.oppMonsterEffectInMyMain,
  activate: (ctx) => {
    const s = ctx.s; const opp = other(ctx.player);
    const modes = [{ label: 'Draw 2 cards', value: 'draw' }];
    if (fieldMonsters(s, opp).length) modes.push({ label: 'Take control of 1 monster your opponent controls until the End Phase', value: 'control' });
    if (s.players[opp].hand.length) modes.push({ label: "Look at your opponent's hand and shuffle 1 card into the Deck", value: 'look' });
    ctx.data.mode = ctx.choose<string>('Activate 1 of these effects', modes);
  },
  resolve: (ctx) => {
    const s = ctx.s; const opp = other(ctx.player);
    if (ctx.data.mode === 'draw') { if (!s.players[ctx.player].flags.noEffectDraw) draw(s, ctx.player, 2); return; }
    if (ctx.data.mode === 'control') {
      const cands = fieldMonsters(s, opp).map((m) => m.uid).filter((u) => canAffect(ctx, u));
      if (!cands.length || !freeMainZones(s, ctx.player).length) return;
      const u = ctx.choose<string>('Take control of which monster?', opts(s, cands));
      const c = s.cards[u]; const pos = c.position ?? 'attack'; const faceUp = c.faceUp;
      const zone = freeMainZones(s, ctx.player)[0];
      if (c.loc.zone === 'mmz') s.players[opp].mmz[c.loc.index!] = null; else if (c.loc.zone === 'emz') s.emz[c.loc.index!] = null;
      c.loc = { zone: 'hand' }; c.controller = ctx.player;
      s.players[ctx.player].hand.push(u);
      placeMonster(s, u, zone, pos, faceUp);
      s.delayed.push({ kind: 'endPhase', action: 'ttt-return', uid: u, player: opp, turn: s.turn, data: { entry: c.entryId } });
      log(s, `You take control of ${currentName(s, u)} until the End Phase`);
      return;
    }
    const hand = s.players[opp].hand.slice();
    if (!hand.length) return;
    const u = ctx.choose<string>("Opponent's hand: choose 1 card to shuffle into the Deck", opts(s, hand));
    toDeck(s, u); shuffleDeck(s, opp);
  },
};
registerDelayed('ttt-return', (s, d) => {
  const c = s.cards[d.uid];
  if (!c || !inMonsterZone(c) || c.entryId !== d.data?.entry) return;
  const owner = d.player!;
  const free = freeMainZones(s, owner);
  if (!free.length) return;
  const pos = c.position ?? 'attack';
  if (c.loc.zone === 'mmz') s.players[c.controller].mmz[c.loc.index!] = null; else if (c.loc.zone === 'emz') s.emz[c.loc.index!] = null;
  c.loc = { zone: 'hand' }; c.controller = owner; s.players[owner].hand.push(d.uid);
  placeMonster(s, d.uid, free[0], pos, c.faceUp);
  log(s, `${currentName(s, d.uid)} returns to its owner's control`);
});
const thrust: EffectDef = {
  id: 'thrust', cardId: 'triple-tactics-thrust', label: 'Opponent activated a monster effect this turn: Set 1 Normal Spell/Trap from the Deck (or add it if they control a monster)', kind: 'spell', from: ['hand', 'set'], opt: 'none', oncePerTurnCard: true, tags: (ctx) => (ctx.data.canAdd ? ['search'] : []), speed: 1,
  condition: (s, _c, p) => !!s.players[p].flags.oppMonsterEffectThisTurn,
  activate: (ctx) => { ctx.data.canAdd = fieldMonsters(ctx.s, other(ctx.player)).length > 0; },
  resolve: (ctx) => {
    const s = ctx.s;
    const cands = uniqueByCard(s, listCards(s, ctx.player, 'deck', (d) => ((d.cardType === 'spell' && d.spellKind === 'normal') || (d.cardType === 'trap' && d.trapKind === 'normal')) && d.name !== 'Triple Tactics Thrust'));
    if (!cands.length) return;
    const uid = ctx.choose<string>('Choose 1 Normal Spell/Trap from your Deck', opts(s, cands));
    if (fieldMonsters(s, other(ctx.player)).length && !s.players[ctx.player].flags.noAddFromDeck) {
      const how = ctx.choose<string>('Set it, or add it to your hand?', [{ label: 'Add it to your hand', value: 'hand' }, { label: 'Set it', value: 'set' }]);
      if (how === 'hand') { toHand(s, uid); log(s, `Added ${data(s, uid).name} to the hand`); return; }
    }
    if (setCard(ctx, uid)) s.cards[uid].lockedTurn = s.turn;
  },
};
const prosperity: EffectDef = {
  id: 'prosperity', cardId: 'pot-of-prosperity', label: 'Banish 3 or 6 cards from your Extra Deck face-down; excavate that many, add 1 to your hand', kind: 'spell', from: ['hand', 'set'], opt: 'none', oncePerTurnCard: true, tags: ['search'], speed: 1,
  condition: (s, _c, p) => s.players[p].extra.filter((u) => !s.cards[u].faceUp).length >= 3 && s.players[p].deck.length >= 3 && !s.players[p].flags.turnMem.drewByEffect,
  rule: 'The banish is a COST. The excavated cards are still in the Deck, so it "adds a card from the Deck to the hand": Ash Blossom and Dominus Purge can negate it.',
  activate: (ctx) => {
    const p = ctx.s.players[ctx.player];
    const ed = p.extra.filter((u) => !ctx.s.cards[u].faceUp);
    const n = ctx.choose<number>('Banish how many cards from your Extra Deck (cost)?', [{ label: '3', value: 3 }, ...(ed.length >= 6 && p.deck.length >= 6 ? [{ label: '6', value: 6 }] : [])]);
    const picks = ctx.chooseMany<string>(`Banish ${n} cards from your Extra Deck face-down`, opts(ctx.s, ed), n, n);
    for (const u of picks) banish(ctx.s, u, { faceUp: false, byPlayer: ctx.player });
    ctx.data.n = n;
    p.flags.noEffectDraw = true;
  },
  resolve: (ctx) => {
    const p = ctx.s.players[ctx.player];
    p.flags.damageHalved = true;
    const n = ctx.data.n as number;
    if (p.flags.noAddFromDeck) { log(ctx.s, 'Cards cannot be added from the Deck (Droll & Lock Bird)'); return; }
    const top = p.deck.slice(0, n);
    if (!top.length) return;
    const pick = ctx.choose<string>('Excavated: add 1 card to your hand', opts(ctx.s, top));
    toHand(ctx.s, pick);
    const rest = top.filter((u) => u !== pick);
    for (const u of rest) { p.deck.splice(p.deck.indexOf(u), 1); p.deck.push(u); }
    log(ctx.s, `Added ${data(ctx.s, pick).name}; the other ${rest.length} went to the bottom of the Deck`);
  },
};
const extravagance: EffectDef = {
  id: 'extravagance', cardId: 'pot-of-extravagance', label: 'Start of Main Phase 1: banish 3 or 6 random face-down Extra Deck cards; draw 1 per 3 banished', kind: 'spell', from: ['hand', 'set'], opt: 'none', tags: ['draw'], speed: 1, phases: ['main1'],
  condition: (s, _c, p) => s.turnPlayer === p && s.players[p].extra.filter((u) => !s.cards[u].faceUp).length >= 3 && startOfMainPhase1(s) && !s.players[p].flags.noEffectDraw,
  rule: '"At the start of your Main Phase 1": it must be your first action of Main Phase 1. The banish is a random COST; afterwards you cannot draw by card effects for the rest of the turn.',
  activate: (ctx) => {
    const p = ctx.s.players[ctx.player];
    const ed = p.extra.filter((u) => !ctx.s.cards[u].faceUp);
    const n = ctx.choose<number>('Banish 3 or 6 random face-down cards from your Extra Deck?', [{ label: '3 (draw 1)', value: 3 }, ...(ed.length >= 6 ? [{ label: '6 (draw 2)', value: 6 }] : [])]);
    const pool = ed.slice();
    for (let i = 0; i < n; i++) { const j = Math.floor(random(ctx.s) * pool.length); banish(ctx.s, pool[j], { faceUp: false, byPlayer: ctx.player }); pool.splice(j, 1); }
    ctx.data.n = n;
  },
  resolve: (ctx) => { const p = ctx.s.players[ctx.player]; if (!p.flags.noEffectDraw) draw(ctx.s, ctx.player, (ctx.data.n as number) / 3); p.flags.noEffectDraw = true; },
};
/** "At the start of your Main Phase 1": nothing has happened yet in this Main Phase 1. */
export function startOfMainPhase1(s: GameState): boolean {
  if (s.phase !== 'main1') return false;
  return !s.events.slice(s.phaseStart).some((e) => e.t === 'activate' || e.t === 'summon' || e.t === 'set' || e.t === 'placeScale' || e.t === 'attack');
}
const terraforming: EffectDef = {
  id: 'terraforming', cardId: 'terraforming', label: 'Add 1 Field Spell from your Deck to your hand', kind: 'spell', from: ['hand', 'set'], opt: 'none', tags: ['search'], speed: 1,
  condition: (s, _c, p) => s.players[p].deck.some((u) => { const d = data(s, u); return d.cardType === 'spell' && d.spellKind === 'field'; }),
  resolve: (ctx) => { addFromDeck(ctx, (d) => d.cardType === 'spell' && d.spellKind === 'field', 'Add 1 Field Spell from your Deck'); },
};
const desires: EffectDef = {
  id: 'desires', cardId: 'pot-of-desires', label: 'Banish the top 10 cards of your Deck face-down; draw 2', kind: 'spell', from: ['hand', 'set'], opt: 'none', oncePerTurnCard: true, tags: ['draw'], speed: 1,
  condition: (s, _c, p) => s.players[p].deck.length >= 12 && !s.players[p].flags.noEffectDraw,
  activate: (ctx) => { for (const u of ctx.s.players[ctx.player].deck.slice(0, 10)) banish(ctx.s, u, { faceUp: false, byPlayer: ctx.player }); },
  resolve: (ctx) => { if (!ctx.s.players[ctx.player].flags.noEffectDraw) draw(ctx.s, ctx.player, 2); },
};
const harpies: EffectDef = {
  id: 'harpies', cardId: 'harpies-feather-duster', label: 'Destroy all Spells and Traps your opponent controls', kind: 'spell', from: ['hand', 'set'], opt: 'none', tags: ['destroy'], speed: 1,
  condition: (s, _c, p) => spellTrapsControlled(s, other(p)).length > 0,
  rule: 'Trap Monsters (Apophis) are still Trap Cards, so they are destroyed too (guide ruling; judge call if challenged).',
  resolve: (ctx) => { for (const c of spellTrapsControlled(ctx.s, other(ctx.player))) destroyBy(ctx, c.uid); },
};
const lightningStorm: EffectDef = {
  id: 'lightning-storm', cardId: 'lightning-storm', label: 'You control no face-up cards: destroy all Attack Position monsters OR all Spells/Traps your opponent controls', kind: 'spell', from: ['hand', 'set'], opt: 'none', oncePerTurnCard: true, tags: ['destroy'], speed: 1,
  condition: (s, c, p) => !allFieldCards(s, p).some((x) => x.faceUp && x.uid !== c.uid),
  activate: (ctx) => { ctx.data.mode = ctx.choose<string>('Activate 1 of these effects', [{ label: 'Destroy all Attack Position monsters your opponent controls', value: 'monsters' }, { label: 'Destroy all Spells and Traps your opponent controls', value: 'st' }]); },
  resolve: (ctx) => {
    const opp = other(ctx.player);
    if (ctx.data.mode === 'monsters') { for (const m of fieldMonsters(ctx.s, opp)) if (m.faceUp && m.position === 'attack') destroyBy(ctx, m.uid); }
    else for (const c of spellTrapsControlled(ctx.s, opp)) destroyBy(ctx, c.uid);
  },
};
const allSpellTraps = (s: GameState) => [...spellTrapsControlled(s, 0), ...spellTrapsControlled(s, 1)].map((c) => c.uid);
const cosmic: EffectDef = {
  id: 'cosmic-cyclone', cardId: 'cosmic-cyclone', label: 'Pay 1000 LP, then target 1 Spell/Trap on the field; banish it', kind: 'spell', from: ['hand', 'set'], opt: 'none', tags: ['banish'], speed: 2,
  condition: (s, c, p) => canPayLP(s, p, 1000) && hasTarget(s, p, c.uid, allSpellTraps(s).filter((u) => u !== c.uid)),
  activate: (ctx) => { payLP(ctx, 1000); const t = targetFrom(ctx, allSpellTraps(ctx.s).filter((u) => u !== ctx.card.uid), 'Target 1 Spell/Trap on the field'); rememberTarget(ctx, t); ctx.data.target = t; },
  resolve: (ctx) => { const t = ctx.data.target as string; if (sameTarget(ctx, t) && canAffect(ctx, t, true)) banish(ctx.s, t, { byPlayer: ctx.player }); },
};
const mst: EffectDef = {
  id: 'mst', cardId: 'mystical-space-typhoon', label: 'Target 1 Spell/Trap on the field; destroy it', kind: 'spell', from: ['hand', 'set'], opt: 'none', tags: ['destroy'], speed: 2,
  condition: (s, c, p) => hasTarget(s, p, c.uid, allSpellTraps(s).filter((u) => u !== c.uid)),
  activate: (ctx) => { const t = targetFrom(ctx, allSpellTraps(ctx.s).filter((u) => u !== ctx.card.uid), 'Target 1 Spell/Trap on the field'); rememberTarget(ctx, t); ctx.data.target = t; },
  resolve: (ctx) => { const t = ctx.data.target as string; if (sameTarget(ctx, t)) destroyBy(ctx, t); },
};
const drnm: EffectDef = {
  id: 'drnm', cardId: 'dark-ruler-no-more', label: "Negate the effects of all face-up monsters your opponent controls this turn; they take no damage", kind: 'spell', from: ['hand', 'set'], opt: 'none', tags: ['negate'], speed: 1,
  condition: (s, _c, p) => oppFaceUpMonsters(s, p).length > 0,
  rule: 'Neither player can activate monster effects in response to its activation, so hand traps cannot stop it.',
  activate: (ctx) => { ctx.link!.data.forbidMonsterResponses = true; },
  resolve: (ctx) => { for (const m of oppFaceUpMonsters(ctx.s, ctx.player)) negateCardEffects(ctx, m.uid, 'turn'); ctx.s.players[other(ctx.player)].flags.turnMem.noDamage = true; },
};
const evenlyMatched: EffectDef = {
  id: 'evenly-matched', cardId: 'evenly-matched', label: 'End of the Battle Phase: the opponent banishes face-down cards until they control as many as you', kind: 'trap', from: ['set', 'hand'], opt: 'none', tags: ['banish'], speed: 2, oppTurnOnly: true, phases: ['battle'],
  condition: (s, c, p) => (c.loc.zone === 'hand' ? allFieldCards(s, p).length === 0 : true) && !s.battle && allFieldCards(s, other(p)).length > allFieldCards(s, p).filter((x) => x.uid !== c.uid || c.loc.zone !== 'hand').length,
  rule: 'Timing is approximated: it can be used in any open moment of the opponent\'s Battle Phase (the real card waits for the end of the Battle Phase). The opponent chooses what to keep.',
  resolve: (ctx) => {
    const s = ctx.s; const opp = other(ctx.player);
    const mine = allFieldCards(s, ctx.player).filter((c) => c.uid !== ctx.card.uid || !isOnField(ctx.card)).length;
    const theirs = allFieldCards(s, opp).map((c) => c.uid);
    const excess = theirs.length - mine;
    if (excess <= 0) return;
    const keep = ctx.chooseMany<string>(`Choose the ${mine} card(s) you keep; the rest are banished face-down`, opts(s, theirs), mine, mine, { player: opp });
    // QA 21194 / 21243: cards banished this way are not banished "by a card effect" (protections do not apply).
    for (const u of theirs) if (!keep.includes(u)) banish(s, u, { faceUp: false, byPlayer: ctx.player, noProtect: true });
  },
};
const antiSpell: EffectDef = {
  id: 'anti-spell', cardId: 'anti-spell-fragrance', label: 'Activate (Continuous Trap): Spells must be Set first and wait until their controller\'s next turn', kind: 'trap', from: ['set'], opt: 'none', tags: [], speed: 2,
  resolve: (ctx) => { log(ctx.s, 'Anti-Spell Fragrance is active: Spell Cards must be Set, and cannot be activated until their controller\'s next turn'); },
};
registerContinuous([{
  id: 'anti-spell-lock', cardId: 'anti-spell-fragrance', label: 'Both players must Set Spells before activating them, and cannot activate them until their next turn',
  forbidActivation: (s, _self, player, c, eff) => {
    if (eff.kind !== 'spell') return null;
    if (c.loc.zone === 'hand') return 'Anti-Spell Fragrance: Spell Cards must be Set before they are activated';
    if (!c.faceUp && (c.loc.zone === 'stz' || c.loc.zone === 'field')) {
      const setTurn = c.setTurn ?? -99;
      const next = nextTurnOf(s, player, setTurn);
      if (s.turn < next) return "Anti-Spell Fragrance: a Set Spell cannot be activated until its controller's next turn";
    }
    return null;
  },
}]);
function turnPlayerAt(s: GameState, t: number): PlayerId { return (s.turn - t) % 2 === 0 ? s.turnPlayer : other(s.turnPlayer); }
function nextTurnOf(s: GameState, p: PlayerId, after: number): number { let t = after + 1; while (turnPlayerAt(s, t) !== p) t++; return t; }

register([calledBy, crossout, ttt, thrust, prosperity, extravagance, terraforming, desires, harpies, lightningStorm, cosmic, mst, drnm, evenlyMatched, antiSpell]);
setSupport('called-by-the-grave', 'full');
setSupport('crossout-designator', 'full', 'Continuous effects of cards with that name that arrive on the field later in the turn are not negated.');
setSupport('triple-tactics-talent', 'full');
setSupport('triple-tactics-thrust', 'full');
setSupport('pot-of-prosperity', 'full', 'The rest are placed on the bottom in excavation order (you do not choose the order).');
setSupport('pot-of-extravagance', 'full');
setSupport('terraforming', 'full');
setSupport('pot-of-desires', 'full');
setSupport('harpies-feather-duster', 'full');
setSupport('lightning-storm', 'full');
setSupport('cosmic-cyclone', 'full');
setSupport('mystical-space-typhoon', 'full');
setSupport('dark-ruler-no-more', 'full');
setSupport('evenly-matched', 'partial', 'Activation timing approximated: any open moment of the opponent\'s Battle Phase instead of "at the end of the Battle Phase".');
setSupport('anti-spell-fragrance', 'full');

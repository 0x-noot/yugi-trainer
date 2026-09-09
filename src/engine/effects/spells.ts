import { getCard, isLunalightCard } from '../../cards';
import { register, IllegalChoice, type EffectDef } from './types';
import { addFromDeck, listCards, opts, isLunaMonster, named, targetFrom, uniqueByCard, discard } from './helpers';
import { data, toHand, toGY, banish, log, other, fieldMonsters, placeSpellTrap, isOnField } from '../state';
import { specialSummon } from '../commands';
import { performFusionSummon, fusionCandidates } from '../summon';

const poly: EffectDef[] = [
  {
    id: 'polymerization', cardId: 'polymerization', label: 'Fusion Summon using monsters from your hand or field', kind: 'spell', from: ['hand', 'set'], opt: 'none', tags: ['fusionSummon', 'specialSummon'], speed: 1,
    condition: (s, c, p) => fusionCandidates(s, p, { sources: { hand: true, field: true }, mode: 'send', effectCard: c.uid, label: 'Polymerization' }).length > 0,
    rule: 'Materials are sent to the GY by Polymerization\'s EFFECT. That is why Black Sheep and Kaleido Chick "want" to be material: their GY triggers pay you back.',
    resolve: (ctx) => { performFusionSummon(ctx, { sources: { hand: true, field: true }, mode: 'send', effectCard: ctx.card.uid, label: 'Polymerization' }); },
  },
  {
    id: 'lunalight-fusion', cardId: 'lunalight-fusion', label: 'Fusion Summon a "Lunalight" Fusion Monster (+1 material from Deck/Extra Deck if the opponent controls an Extra Deck monster)', kind: 'spell', from: ['hand', 'set'], opt: 'hard', tags: ['fusionSummon', 'specialSummon'], speed: 1,
    condition: (s, c, p) => fusionCandidates(s, p, lfOpts(s, p, c.uid)).length > 0,
    rule: 'Going second, if the opponent controls a monster Special Summoned from the Extra Deck, you may use a "Lunalight" from your Deck or Extra Deck as material — e.g. Leo Dancer straight from the Extra Deck into Liger Dancer.',
    resolve: (ctx) => { performFusionSummon(ctx, lfOpts(ctx.s, ctx.player, ctx.card.uid)); },
  },
  {
    id: 'heavy-polymerization', cardId: 'heavy-polymerization', label: 'Fusion Summon using 3+ materials; may banish Extra Deck monsters as material (lose LP equal to their ATK)', kind: 'spell', from: ['hand', 'set'], opt: 'none', tags: ['fusionSummon', 'specialSummon'], speed: 1,
    condition: (s, c, p) => fusionCandidates(s, p, hpOpts(s, p, c.uid)).length > 0,
    resolve: (ctx) => { performFusionSummon(ctx, hpOpts(ctx.s, ctx.player, ctx.card.uid)); },
  },
];
function lfOpts(s: import('../types').GameState, p: import('../types').PlayerId, uid: string) {
  const oppExtra = fieldMonsters(s, other(p)).some((m) => m.fromExtra);
  return { archetypeOnly: true, sources: { hand: true, field: true, deckExtraOne: oppExtra }, mode: 'send' as const, effectCard: uid, label: 'Lunalight Fusion' };
}
function hpOpts(s: import('../types').GameState, p: import('../types').PlayerId, uid: string) {
  const n = fieldMonsters(s, other(p)).length;
  return { sources: { hand: true, field: true, extraBanishMax: n }, mode: 'send' as const, minMaterials: 3, effectCard: uid, label: 'Heavy Polymerization' };
}

const masquerade: EffectDef[] = [
  {
    id: 'masquerade-activate', cardId: 'lunalight-masquerade', label: 'Activate (Continuous Spell)', kind: 'spell', from: ['hand', 'set'], opt: 'none', tags: [], speed: 1,
    rule: 'Activating a Continuous Spell starts a Chain but has no effect by itself here. Once it resolves face-up, its own effects become available.',
    resolve: (ctx) => { log(ctx.s, 'Lunalight Masquerade is active'); },
  },
  {
    id: 'masquerade-send', cardId: 'lunalight-masquerade', label: 'Main Phase (the turn it was activated): send a "Lunalight" monster from Deck to GY', kind: 'ignition', from: ['field'], opt: 'hard', tags: ['sendDeckToGY'], speed: 1,
    condition: (s, c) => c.activatedTurn === s.turn,
    rule: 'This IS an effect that sends from the Deck to the GY — Ash Blossom can negate it. Silver Hound sent this way is "sent by a card effect" and triggers.',
    resolve: (ctx) => { const cands = uniqueByCard(ctx.s, listCards(ctx.s, ctx.player, 'deck', isLunaMonster)); if (!cands.length) return; const uid = ctx.choose<string>('Send 1 "Lunalight" monster from your Deck to the GY', opts(ctx.s, cands)); toGY(ctx.s, uid, { byEffect: true, effectCard: ctx.card.uid }); },
  },
  {
    id: 'masquerade-fusion', cardId: 'lunalight-masquerade', label: 'You Fusion Summoned a "Lunalight": add Polymerization from GY/banishment, then optionally discard 1 to allow banishing GY monsters as material once this turn', kind: 'trigger', from: ['field'], opt: 'hard', tags: ['addToHand'], speed: 1,
    trigger: (ev, c, s) => ev.t === 'fusionSummonDone' && ev.player === c.controller && isLunalightCard(getCard(s.cards[ev.uid].cardId)),
    resolve: (ctx) => {
      const gy = listCards(ctx.s, ctx.player, 'gy', named('Polymerization'));
      const ban = listCards(ctx.s, ctx.player, 'banished', named('Polymerization'));
      if (!gy.length && !ban.length) { log(ctx.s, 'No Polymerization to add'); return; }
      const uid = ctx.choose<string>('Add 1 "Polymerization" to your hand', [...opts(ctx.s, gy, () => ({ group: 'GY' })), ...opts(ctx.s, ban, () => ({ group: 'Banished' }))]);
      toHand(ctx.s, uid);
      const hand = ctx.s.players[ctx.player].hand.slice();
      if (!hand.length) return;
      const d = ctx.choose<string | null>('Then, you can discard 1 card: once this turn, banish monsters from your GY as Fusion Material', [...opts(ctx.s, hand), { label: 'Do not discard', value: null }]);
      if (d) { toGY(ctx.s, d, { byEffect: true, effectCard: ctx.card.uid }); ctx.s.players[ctx.player].flags.masqueradeGYMaterial = true; log(ctx.s, 'This turn you may also banish monsters from your GY as Fusion Material (once)'); }
    },
  },
];

const perfume: EffectDef[] = [
  {
    id: 'perfume-activate', cardId: 'luna-light-perfume', label: 'Special Summon a "Lunalight" monster from your GY', kind: 'spell', from: ['hand', 'set'], opt: 'none', tags: ['specialSummon'], speed: 1,
    condition: (s, _c, p) => listCards(s, p, 'gy', isLunaMonster).length > 0,
    activate: (ctx) => { ctx.data.target = targetFrom(ctx, listCards(ctx.s, ctx.player, 'gy', isLunaMonster), 'Target 1 "Lunalight" monster in your GY'); },
    resolve: (ctx) => { const t = ctx.data.target as string; if (ctx.s.cards[t].loc.zone === 'gy') specialSummon(ctx, t, {}); },
  },
  {
    id: 'perfume-gy', cardId: 'luna-light-perfume', label: 'Banish from GY + discard 1 (cost): add a "Lunalight" monster from Deck', kind: 'ignition', from: ['gy'], opt: 'none', tags: ['search', 'addToHand'], speed: 1,
    condition: (s, _c, p) => s.players[p].hand.length > 0,
    rule: 'No once-per-turn on Perfume! Both the banish and the discard are costs. The discarded card is "sent by a cost", so Yellow Marten/Silver Hound discarded here do NOT trigger.',
    activate: (ctx) => { banish(ctx.s, ctx.card.uid); discard(ctx, 1, false, () => true, 'Discard 1 card (cost)'); },
    resolve: (ctx) => { addFromDeck(ctx, isLunaMonster, 'Add 1 "Lunalight" monster from your Deck'); },
  },
];

const tenki: EffectDef[] = [
  {
    id: 'tenki-activate', cardId: 'fire-formation-tenki', label: 'Activate: add a Level 4 or lower Beast-Warrior from Deck', kind: 'spell', from: ['hand', 'set'], opt: 'none', tags: ['search', 'addToHand'], speed: 1,
    condition: (s, c, p) => !s.players[p].activatedNames.includes('Fire Formation - Tenki') || c.activatedTurn === s.turn,
    rule: '"When this card is activated: You can add..." — the search is part of the activation. If Ash negates it, Tenki still stays face-up (its +100 ATK still applies). Only 1 Tenki can be activated per turn.',
    resolve: (ctx) => { addFromDeck(ctx, (d) => d.cardType === 'monster' && d.monsterType === 'Beast-Warrior' && (d.level ?? 99) <= 4, 'Add 1 Level 4 or lower Beast-Warrior monster from your Deck', true); },
  },
];

const foolish: EffectDef[] = [
  { id: 'foolish-burial', cardId: 'foolish-burial', label: 'Send 1 monster from your Deck to the GY', kind: 'spell', from: ['hand', 'set'], opt: 'none', tags: ['sendDeckToGY'], speed: 1,
    resolve: (ctx) => { const cands = uniqueByCard(ctx.s, listCards(ctx.s, ctx.player, 'deck', (d) => d.cardType === 'monster')); if (!cands.length) return; const uid = ctx.choose<string>('Send 1 monster from your Deck to the GY', opts(ctx.s, cands)); toGY(ctx.s, uid, { byEffect: true, effectCard: ctx.card.uid }); } },
  { id: 'foolish-burial-goods', cardId: 'foolish-burial-goods', label: 'Send 1 Spell/Trap from your Deck to the GY', kind: 'spell', from: ['hand', 'set'], opt: 'hard', tags: ['sendDeckToGY'], speed: 1,
    rule: 'Luna Light Perfume in the GY is a live search (banish + discard). Foolish Burial Goods turns into "add a Lunalight monster" — at the price of a discard.',
    resolve: (ctx) => { const cands = uniqueByCard(ctx.s, listCards(ctx.s, ctx.player, 'deck', (d) => d.cardType !== 'monster')); if (!cands.length) return; const uid = ctx.choose<string>('Send 1 Spell/Trap from your Deck to the GY', opts(ctx.s, cands)); toGY(ctx.s, uid, { byEffect: true, effectCard: ctx.card.uid }); } },
];

const staples: EffectDef[] = [
  {
    id: 'called-by', cardId: 'called-by-the-grave', label: 'Quick-Play: banish a monster in the opponent\'s GY; negate its effects (and same-name effects) until the end of the next turn', kind: 'spell', from: ['hand', 'set'], opt: 'none', tags: ['negate'], speed: 2,
    condition: (s, _c, p) => s.players[other(p)].gy.some((u) => getCard(s.cards[u].cardId).cardType === 'monster'),
    rule: 'Chain it to Ash Blossom: Ash is in the GY (it was discarded as a cost), so Called by banishes it and negates the Ash link. Your search resolves.',
    activate: (ctx) => { ctx.data.target = targetFrom(ctx, ctx.s.players[other(ctx.player)].gy.filter((u) => getCard(ctx.s.cards[u].cardId).cardType === 'monster'), "Target 1 monster in your opponent's GY"); },
    resolve: (ctx) => {
      const t = ctx.data.target as string; const c = ctx.s.cards[t]; if (!c || c.loc.zone !== 'gy') return;
      const name = getCard(c.cardId).name;
      banish(ctx.s, t);
      ctx.s.players[other(ctx.player)].flags.calledByNames.push({ name, untilTurn: ctx.s.turn + 1 });
      for (const l of ctx.s.chain) if (l.controller !== ctx.player && getCard(l.cardId).name === name) { l.negated = true; l.negatedBy = 'Called by the Grave'; ctx.s.events.push({ t: 'negate', linkId: l.id, by: 'Called by the Grave' }); }
      for (const m of fieldMonsters(ctx.s, other(ctx.player))) if (getCard(m.cardId).name === name) { m.negated = 'turn'; m.negatedUntilTurn = ctx.s.turn + 1; }
      log(ctx.s, `${name} is banished and negated until the end of the next turn`);
    },
  },
  {
    id: 'crossout', cardId: 'crossout-designator', label: 'Quick-Play: declare a name; banish 1 from your Main Deck; negate that name\'s effects this turn', kind: 'spell', from: ['hand', 'set'], opt: 'hard', tags: ['negate'], speed: 2,
    rule: 'You need a copy of the declared card in your OWN Main Deck. Lunalight runs Ash, Veiler and Meowls — so you can Crossout the opponent\'s Ash Blossom or Effect Veiler.',
    activate: (ctx) => { const names = [...new Set(ctx.s.players[ctx.player].deck.map((u) => getCard(ctx.s.cards[u].cardId).name))].sort(); ctx.data.name = ctx.choose<string>('Declare 1 card name (must be in your Main Deck)', names.map((n) => ({ label: n, value: n }))); },
    resolve: (ctx) => {
      const name = ctx.data.name as string;
      const u = ctx.s.players[ctx.player].deck.find((x) => getCard(ctx.s.cards[x].cardId).name === name); if (!u) return;
      banish(ctx.s, u);
      ctx.s.players[other(ctx.player)].flags.crossoutNames.push(name);
      for (const l of ctx.s.chain) if (l.controller !== ctx.player && getCard(l.cardId).name === name) { l.negated = true; l.negatedBy = 'Crossout Designator'; ctx.s.events.push({ t: 'negate', linkId: l.id, by: 'Crossout Designator' }); }
      for (const m of fieldMonsters(ctx.s, other(ctx.player))) if (getCard(m.cardId).name === name) m.negated = 'turn';
      log(ctx.s, `${name} is negated this turn`);
    },
  },
  {
    id: 'ttt', cardId: 'triple-tactics-talent', label: 'Draw 2 cards (other modes unsupported in this trainer)', kind: 'spell', from: ['hand', 'set'], opt: 'hard', tags: ['draw'], speed: 1,
    condition: (s, _c, p) => !!s.players[p].flags.oppMonsterEffectInMyMain,
    resolve: (ctx) => { const mode = ctx.choose<string>('Choose 1 effect', [{ label: 'Draw 2 cards', value: 'draw' }, { label: 'Take control of 1 monster (unsupported)', value: 'control' }, { label: "Look at opponent's hand (unsupported)", value: 'look' }]); if (mode !== 'draw') throw new IllegalChoice('That mode is not simulated — unsupported / needs verification'); for (let i = 0; i < 2; i++) { const u = ctx.s.players[ctx.player].deck.shift(); if (u) { ctx.s.cards[u].loc = { zone: 'hand' }; ctx.s.players[ctx.player].hand.push(u); } } },
  },
  {
    id: 'thrust', cardId: 'triple-tactics-thrust', label: 'Set 1 Normal Spell/Trap from Deck (or add it if the opponent controls a monster)', kind: 'spell', from: ['hand', 'set'], opt: 'hard', tags: ['search'], speed: 1,
    condition: (s, _c, p) => !!s.players[p].flags.oppMonsterEffectThisTurn,
    resolve: (ctx) => {
      const cands = uniqueByCard(ctx.s, listCards(ctx.s, ctx.player, 'deck', (d) => (d.cardType === 'spell' && d.spellKind === 'normal') || (d.cardType === 'trap' && d.trapKind === 'normal')).filter((u) => data(ctx.s, u).name !== 'Triple Tactics Thrust'));
      if (!cands.length) return;
      const uid = ctx.choose<string>('Choose a Normal Spell/Trap', opts(ctx.s, cands));
      if (fieldMonsters(ctx.s, other(ctx.player)).length) { const add = ctx.choose<string>('Set it, or add it to your hand?', [{ label: 'Add to hand', value: 'hand' }, { label: 'Set it', value: 'set' }]); if (add === 'hand') { toHand(ctx.s, uid); return; } }
      ctx.s.cards[uid].controller = ctx.player; placeSpellTrap(ctx.s, uid, false); ctx.s.cards[uid].setTurn = ctx.s.turn; ctx.s.cards[uid].lockedTurn = ctx.s.turn;
    },
  },
  {
    id: 'prosperity', cardId: 'pot-of-prosperity', label: 'Banish 3 or 6 from Extra Deck face-down; excavate that many, add 1', kind: 'spell', from: ['hand', 'set'], opt: 'hard', tags: ['addToHand'], speed: 1,
    condition: (s, _c, p) => s.players[p].extra.length >= 3,
    resolve: (ctx) => {
      const p = ctx.s.players[ctx.player];
      const n = ctx.choose<number>('Banish how many cards from your Extra Deck?', [{ label: '3', value: 3 }, ...(p.extra.length >= 6 ? [{ label: '6', value: 6 }] : [])]);
      const picks = ctx.chooseMany<string>(`Banish ${n} cards from your Extra Deck face-down`, opts(ctx.s, p.extra.slice()), n, n);
      for (const u of picks) banish(ctx.s, u, { faceUp: false });
      p.flags.damageHalved = true; p.flags.noEffectDraw = true;
      const top = p.deck.slice(0, n);
      const pick = ctx.choose<string>('Excavated: add 1 card to your hand', opts(ctx.s, top));
      p.deck.splice(0, n);
      ctx.s.cards[pick].loc = { zone: 'hand' }; p.hand.push(pick);
      const rest = top.filter((u) => u !== pick);
      for (const u of rest) p.deck.push(u);
      log(ctx.s, `Added ${data(ctx.s, pick).name}; the rest went to the bottom of the Deck`);
    },
  },
  {
    id: 'serenade-activate', cardId: 'lunalight-serenade-dance', label: 'Activate (Continuous Trap)', kind: 'trap', from: ['set'], opt: 'none', tags: [], speed: 2,
    resolve: (ctx) => { log(ctx.s, 'Lunalight Serenade Dance is active'); },
  },
  {
    id: 'serenade-token', cardId: 'lunalight-serenade-dance', label: 'A Fusion Monster was Fusion Summoned: give the opponent a Lunalight Token; it gains 500 ATK per opponent\'s monster', kind: 'trigger', from: ['field'], opt: 'none', tags: ['specialSummon'], speed: 2,
    trigger: (ev, c) => ev.t === 'fusionSummonDone' && ev.player === c.controller,
    activate: (ctx) => { const cands = ctx.batch.filter((e) => e.t === 'fusionSummonDone').map((e) => (e as { uid: string }).uid).filter((u) => isOnField(ctx.s.cards[u])); ctx.data.target = targetFrom(ctx, cands, 'Target 1 of those Fusion Monsters'); },
    resolve: (ctx) => {
      const t = ctx.s.cards[ctx.data.target as string]; if (!t || !isOnField(t)) return;
      const opp = other(ctx.player);
      const free = ctx.s.players[opp].mmz.indexOf(null);
      if (free >= 0) { const tok = newToken(ctx.s, 'lunalight-token', opp); ctx.s.players[opp].mmz[free] = tok; ctx.s.cards[tok].loc = { zone: 'mmz', index: free }; ctx.s.cards[tok].faceUp = true; ctx.s.cards[tok].position = 'attack'; ctx.s.cards[tok].special = true; ctx.s.events.push({ t: 'summon', uid: tok, kind: 'special', player: opp, from: 'hand', zone: { zone: 'mmz', index: free } }); }
      t.permAtkMod = (t.permAtkMod ?? 0) + 500 * fieldMonsters(ctx.s, opp).length;
    },
  },
  {
    id: 'serenade-gy', cardId: 'lunalight-serenade-dance', label: 'Banish from GY: send 1 card from hand to GY; Special Summon a "Lunalight" from Deck', kind: 'ignition', from: ['gy'], opt: 'hard', tags: ['ssFromDeck', 'specialSummon'], speed: 1,
    condition: (s, _c, p) => s.players[p].hand.length > 0,
    activate: (ctx) => { banish(ctx.s, ctx.card.uid); },
    resolve: (ctx) => { const hand = ctx.s.players[ctx.player].hand.slice(); const u = ctx.choose<string>('Send 1 card from your hand to the GY', opts(ctx.s, hand)); toGY(ctx.s, u, { byEffect: true, effectCard: ctx.card.uid }); const cands = uniqueByCard(ctx.s, listCards(ctx.s, ctx.player, 'deck', isLunaMonster)); if (!cands.length) return; const m = ctx.choose<string>('Special Summon 1 "Lunalight" monster from your Deck', opts(ctx.s, cands)); specialSummon(ctx, m, {}); },
  },
  {
    id: 'fraktall-send', cardId: 'tri-brigade-fraktall', label: 'Send this card from hand/field to GY (cost): send a Level 3 or lower Beast/Beast-Warrior/Winged Beast from Deck to GY', kind: 'ignition', from: ['hand', 'field'], opt: 'hard', tags: ['sendDeckToGY'], speed: 1,
    rule: 'Fraktall is a hidden starter: send Silver Hound (Level 3 Beast-Warrior) to the GY and Hound Special Summons Kaleido Chick from the Deck.',
    activate: (ctx) => { toGY(ctx.s, ctx.card.uid, { byEffect: false }); },
    resolve: (ctx) => { const cands = uniqueByCard(ctx.s, listCards(ctx.s, ctx.player, 'deck', (d) => d.cardType === 'monster' && ['Beast', 'Beast-Warrior', 'Winged Beast'].includes(d.monsterType ?? '') && (d.level ?? 99) <= 3)); if (!cands.length) return; const uid = ctx.choose<string>('Send 1 Level 3 or lower Beast/Beast-Warrior/Winged Beast from your Deck to the GY', opts(ctx.s, cands)); toGY(ctx.s, uid, { byEffect: true, effectCard: ctx.card.uid }); },
  },
  {
    id: 'fraktall-link', cardId: 'tri-brigade-fraktall', label: 'Banish Beast-type monsters from GY: Special Summon a Beast-type Link Monster with equal Link Rating', kind: 'ignition', from: ['hand', 'field'], opt: 'hard', tags: ['specialSummon'], speed: 1,
    condition: (s, _c, p) => listCards(s, p, 'gy', (d) => d.cardType === 'monster' && ['Beast', 'Beast-Warrior', 'Winged Beast'].includes(d.monsterType ?? '')).length >= 1 && s.players[p].extra.some((u) => { const d = getCard(s.cards[u].cardId); return d.monsterKind === 'link' && ['Beast', 'Beast-Warrior', 'Winged Beast'].includes(d.monsterType ?? ''); }),
    activate: (ctx) => { const gy = listCards(ctx.s, ctx.player, 'gy', (d) => d.cardType === 'monster' && ['Beast', 'Beast-Warrior', 'Winged Beast'].includes(d.monsterType ?? '')); const picks = ctx.chooseMany<string>('Banish any number of Beast/Beast-Warrior/Winged Beast monsters from your GY (cost)', opts(ctx.s, gy), 1, gy.length); for (const u of picks) banish(ctx.s, u); ctx.data.n = picks.length; },
    resolve: (ctx) => { const n = ctx.data.n as number; const cands = ctx.s.players[ctx.player].extra.filter((u) => { const d = getCard(ctx.s.cards[u].cardId); return d.monsterKind === 'link' && d.linkRating === n && ['Beast', 'Beast-Warrior', 'Winged Beast'].includes(d.monsterType ?? ''); }); if (!cands.length) { log(ctx.s, `No Beast-type Link-${n} monster in the Extra Deck`); return; } const uid = ctx.choose<string>(`Special Summon 1 Link-${n} Beast-type Link Monster`, opts(ctx.s, cands)); specialSummon(ctx, uid, {}); ctx.s.players[ctx.player].flags.onlyBeastWarriorLinkMaterial = true; },
  },
];

import { newInstance } from '../state';
function newToken(s: import('../types').GameState, id: string, owner: import('../types').PlayerId): string {
  const c = newInstance(s, id, owner, { zone: 'mmz', index: -1 });
  return c.uid;
}
export { newToken };
register([...poly, ...masquerade, ...perfume, ...tenki, ...foolish, ...staples]);

import { getCard } from '../../cards';
import { register, IllegalChoice, type EffectDef } from './types';
import { targetFrom, opts, isUnaffected, oppFaceUpMonsters } from './helpers';
import { toGY, log, other, fieldMonsters, faceUpMonsters, controlsNoCards, data, placeMonster, markSummon, currentAtk, currentDef, isOnField, destroy } from '../state';
import { newToken } from './spells';

const ash: EffectDef = {
  id: 'ash', cardId: 'ash-blossom-and-joyous-spring', label: 'Discard (cost): negate an effect that searches, Special Summons from Deck, or sends from Deck to GY', kind: 'quick', from: ['hand'], opt: 'hard', tags: ['negate'], speed: 2,
  condition: (s, _c, p) => { const l = s.chain[s.chain.length - 1]; return !!l && l.controller !== p && !l.negated && l.tags.some((t) => t === 'search' || t === 'ssFromDeck' || t === 'sendDeckToGY'); },
  rule: 'Ash must be chained DIRECTLY to the activation. It negates the EFFECT: costs already paid stay paid, and a Continuous Spell (Tenki) stays on the field. Costs (Kaleido Chick\'s send) are not effects — Ash cannot respond to them.',
  activate: (ctx) => { ctx.data.linkId = ctx.s.chain[ctx.s.chain.length - 1].id; toGY(ctx.s, ctx.card.uid, { byEffect: false }); },
  resolve: (ctx) => { const l = ctx.s.chain.find((x) => x.id === ctx.data.linkId); if (l) { l.negated = true; l.negatedBy = 'Ash Blossom & Joyous Spring'; ctx.s.events.push({ t: 'negate', linkId: l.id, by: 'Ash Blossom & Joyous Spring' }); } },
};
const veiler: EffectDef = {
  id: 'veiler', cardId: 'effect-veiler', label: 'Opponent\'s Main Phase: send to GY; negate a face-up Effect Monster\'s effects this turn', kind: 'quick', from: ['hand'], opt: 'none', tags: ['negate'], speed: 2, oppTurnOnly: true, phases: ['main1', 'main2'],
  condition: (s, _c, p) => oppFaceUpMonsters(s, p).some((m) => getCard(m.cardId).monsterKind !== 'normal' && !isUnaffected(s, m.uid, 'effect-veiler')),
  rule: 'Veiler negates the MONSTER (all its effects while face-up), not a specific activation. A negated monster can still activate effects — they resolve with no effect — and costs are still paid.',
  activate: (ctx) => { toGY(ctx.s, ctx.card.uid, { byEffect: false }); ctx.data.target = targetFrom(ctx, oppFaceUpMonsters(ctx.s, ctx.player).filter((m) => getCard(m.cardId).monsterKind !== 'normal' && !isUnaffected(ctx.s, m.uid, 'effect-veiler')).map((m) => m.uid), 'Target 1 Effect Monster your opponent controls'); },
  resolve: (ctx) => { const c = ctx.s.cards[ctx.data.target as string]; if (c && isOnField(c) && c.faceUp) { c.negated = 'turn'; ctx.s.events.push({ t: 'negateCard', uid: c.uid, by: 'Effect Veiler' }); log(ctx.s, `${data(ctx.s, c.uid).name}'s effects are negated until the end of this turn`); } },
};
const imperm: EffectDef = {
  id: 'imperm', cardId: 'infinite-impermanence', label: 'Target a face-up monster the opponent controls; negate its effects this turn (from hand if you control no cards)', kind: 'trap', from: ['set', 'hand'], opt: 'none', tags: ['negate'], speed: 2,
  condition: (s, c, p) => (c.loc.zone === 'hand' ? controlsNoCards(s, p) : true) && oppFaceUpMonsters(s, p).some((m) => !isUnaffected(s, m.uid, 'infinite-impermanence')),
  rule: 'From the hand only while you control NO cards. Like Veiler it negates the monster on the field. The column-negation rider is not simulated (unsupported).',
  activate: (ctx) => { ctx.data.target = targetFrom(ctx, oppFaceUpMonsters(ctx.s, ctx.player).filter((m) => !isUnaffected(ctx.s, m.uid, 'infinite-impermanence')).map((m) => m.uid), 'Target 1 face-up monster your opponent controls'); },
  resolve: (ctx) => { const c = ctx.s.cards[ctx.data.target as string]; if (c && isOnField(c) && c.faceUp) { c.negated = 'turn'; ctx.s.events.push({ t: 'negateCard', uid: c.uid, by: 'Infinite Impermanence' }); log(ctx.s, `${data(ctx.s, c.uid).name}'s effects are negated until the end of this turn`); } },
};
const droll: EffectDef = {
  id: 'droll', cardId: 'droll-and-lock-bird', label: 'After the opponent adds a card from the Main Deck to hand: no more adds from the Main Deck this turn', kind: 'quick', from: ['hand'], opt: 'none', tags: [], speed: 2,
  condition: (s, _c, p) => s.phase !== 'draw' && s.events.slice(s.openCursor).some((e) => e.t === 'toHand' && e.from === 'deck' && e.player !== p),
  rule: 'Droll is used AFTER a search resolves. Gold Leo\'s search resolves, then Droll shuts off Yellow Marten\'s search and Black Sheep\'s Polymerization for the rest of the turn.',
  activate: (ctx) => { toGY(ctx.s, ctx.card.uid, { byEffect: false }); },
  resolve: (ctx) => { for (const p of [0, 1] as const) ctx.s.players[p].flags.noAddFromDeck = true; log(ctx.s, 'Cards cannot be added from the Main Deck to the hand this turn'); },
};
const nibiru: EffectDef = {
  id: 'nibiru', cardId: 'nibiru-the-primal-being', label: 'Main Phase, opponent Summoned 5+: Tribute all face-up monsters; Special Summon this; give the opponent a Token', kind: 'quick', from: ['hand'], opt: 'hard', tags: ['specialSummon'], speed: 2, phases: ['main1', 'main2'],
  condition: (s, _c, p) => s.players[other(p)].summonsThisTurn >= 5,
  rule: 'Count Summons. The 5th Normal/Special Summon opens Nibiru. Tributing is part of the EFFECT, so monsters tributed count as "sent to the GY by a card effect" (Kaleido Chick recovers Polymerization). Liger Dancer is unaffected and stays.',
  resolve: (ctx) => {
    const s = ctx.s; let atk = 0, def = 0;
    for (const p of [0, 1] as const) for (const m of faceUpMonsters(s, p).slice()) { if (isUnaffected(s, m.uid, 'nibiru-the-primal-being')) continue; atk += getCard(m.cardId).atk ?? 0; def += getCard(m.cardId).def ?? 0; toGY(s, m.uid, { byEffect: true, effectCard: ctx.card.uid }); }
    const p = s.players[ctx.player];
    const free = p.mmz.indexOf(null); if (free < 0) return;
    placeMonster(s, ctx.card.uid, { zone: 'mmz', index: free }, 'attack'); markSummon(s, ctx.card.uid, 'special', ctx.player, 'hand');
    const opp = other(ctx.player); const f2 = s.players[opp].mmz.indexOf(null);
    if (f2 >= 0) { const tok = newToken(s, 'primal-being-token', opp); s.players[opp].mmz[f2] = tok; const tc = s.cards[tok]; tc.loc = { zone: 'mmz', index: f2 }; tc.faceUp = true; tc.position = 'attack'; tc.special = true; tc.permAtkMod = atk; s.events.push({ t: 'summon', uid: tok, kind: 'special', player: opp, from: 'hand', zone: { zone: 'mmz', index: f2 } }); log(s, `Primal Being Token: ${atk} ATK / ${def} DEF`); }
  },
};
function mulcharmy(id: string, flag: 'fuwalos' | 'purulia' | 'meowls', label: string): EffectDef {
  return {
    id, cardId: `mulcharmy-${flag}`, label, kind: 'quick', from: ['hand'], opt: 'none', tags: [], speed: 2,
    condition: (s, _c, p) => controlsNoCards(s, p),
    activate: (ctx) => { toGY(ctx.s, ctx.card.uid, { byEffect: false }); },
    resolve: (ctx) => { ctx.s.players[ctx.player].flags[flag] = true; log(ctx.s, `${label} — draw accounting is now active this turn`); },
  };
}
const ghostOgre: EffectDef = {
  id: 'ghost-ogre', cardId: 'ghost-ogre-and-snow-rabbit', label: 'When a monster on the field or a face-up Spell/Trap activates: send this to GY; destroy that card', kind: 'quick', from: ['hand'], opt: 'hard', tags: ['destroy'], speed: 2,
  condition: (s, _c, p) => { const l = s.chain[s.chain.length - 1]; if (!l || l.controller === p) return false; const c = s.cards[l.uid]; return !!c && isOnField(c) && c.faceUp && (getCard(c.cardId).cardType === 'monster' ? l.fromZone !== 'hand' : (l.fromZone === 'stz' || l.fromZone === 'field') && c.faceUp) && !isUnaffected(s, c.uid, 'ghost-ogre-and-snow-rabbit'); },
  activate: (ctx) => { ctx.data.target = ctx.s.chain[ctx.s.chain.length - 1].uid; toGY(ctx.s, ctx.card.uid, { byEffect: false }); },
  resolve: (ctx) => { const c = ctx.s.cards[ctx.data.target as string]; if (c && isOnField(c) && !c.protectedThisTurn) destroy(ctx.s, c.uid, 'effect'); },
};

register([ash, veiler, imperm, droll, nibiru, mulcharmy('fuwalos', 'fuwalos', 'Mulcharmy Fuwalos'), mulcharmy('purulia', 'purulia', 'Mulcharmy Purulia'), mulcharmy('meowls', 'meowls', 'Mulcharmy Meowls'), ghostOgre]);
export const _k = { fieldMonsters, currentAtk, currentDef, opts, IllegalChoice };

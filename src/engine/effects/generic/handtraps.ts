/** Generic hand traps / on-field disruption used by every deck (the user's side decks and the meta opponents). */
import { getCard } from '../../../cards';
import { register, setSupport, type EffectDef } from '../types';
import { registerDelayed } from '../registry';
import { targetFrom, opts, oppFaceUpMonsters, negateCardEffects, canAffect, hasTarget, newToken, addFromDeck } from '../helpers';
import {
  toGY, log, other, faceUpMonsters, controlsNoCards, data, placeMonster, markSummon, isOnField, banish, originalAtk, originalDef, columnOf,
  isEffectMonsterNow, inMonsterZone, random, toDeck, shuffleDeck, allFieldCards, currentName, destroy, toHand,
} from '../../state';
import { negateLink, sourceOf } from '../../commands';
import type { ChainLink, GameState, PlayerId } from '../../types';

const top = (s: GameState): ChainLink | undefined => s.chain[s.chain.length - 1];
/** Record the target's identity so a card that left and came back is not "that card" anymore. */
export function rememberTarget(ctx: { data: Record<string, unknown>; s: GameState }, uid: string) { ctx.data[`entry:${uid}`] = ctx.s.cards[uid].entryId; }
export function sameTarget(ctx: { data: Record<string, unknown>; s: GameState }, uid: string): boolean {
  const c = ctx.s.cards[uid];
  return !!c && isOnField(c) && c.entryId === ctx.data[`entry:${uid}`];
}

const ash: EffectDef = {
  id: 'ash', cardId: 'ash-blossom-and-joyous-spring', label: 'Discard: negate an effect that searches, Special Summons from the Deck, or sends from the Deck to the GY', kind: 'quick', from: ['hand'], opt: 'hard', tags: ['negate'], speed: 2,
  condition: (s) => { const l = top(s); return !!l && !l.negated && l.tags.some((t) => t === 'search' || t === 'ssFromDeck' || t === 'sendDeckToGY'); },
  rule: 'Ash must be chained DIRECTLY to the activation. It negates the EFFECT: costs stay paid, and a Continuous Spell/Trap stays on the field. Placing or Setting a card from the Deck is not "adding" it.',
  activate: (ctx) => { ctx.data.linkId = top(ctx.s)!.id; toGY(ctx.s, ctx.card.uid, { byPlayer: ctx.player }); },
  resolve: (ctx) => { negateLink(ctx.s, ctx.data.linkId as number, 'Ash Blossom & Joyous Spring', 'effect'); },
};
const veiler: EffectDef = {
  id: 'veiler', cardId: 'effect-veiler', label: "Opponent's Main Phase: send this to the GY; negate a face-up Effect Monster's effects this turn", kind: 'quick', from: ['hand'], opt: 'none', tags: ['negate'], speed: 2, oppTurnOnly: true, phases: ['main1', 'main2'],
  condition: (s, c, p) => hasTarget(s, p, c.uid, oppFaceUpMonsters(s, p).filter((m) => isEffectMonsterNow(s, m.uid)).map((m) => m.uid)),
  rule: 'Veiler negates the MONSTER (all its effects while face-up) until the end of the turn. A negated monster can still activate effects — they resolve with no effect — and their costs are still paid.',
  activate: (ctx) => { toGY(ctx.s, ctx.card.uid, { byPlayer: ctx.player }); const t = targetFrom(ctx, oppFaceUpMonsters(ctx.s, ctx.player).filter((m) => isEffectMonsterNow(ctx.s, m.uid)).map((m) => m.uid), 'Target 1 Effect Monster your opponent controls'); rememberTarget(ctx, t); ctx.data.target = t; },
  resolve: (ctx) => { const t = ctx.data.target as string; if (sameTarget(ctx, t) && ctx.s.cards[t].faceUp) negateCardEffects(ctx, t, 'turn'); },
};
const imperm: EffectDef = {
  id: 'imperm', cardId: 'infinite-impermanence', label: 'Target a face-up monster your opponent controls; negate its effects this turn (+ column rider if it was Set)', kind: 'trap', from: ['set', 'hand'], opt: 'none', tags: ['negate'], speed: 2,
  condition: (s, c, p) => (c.loc.zone === 'hand' ? controlsNoCards(s, p) : true) && hasTarget(s, p, c.uid, oppFaceUpMonsters(s, p).map((m) => m.uid)),
  rule: 'From the hand only while you control NO cards. If it was Set before activation and is still on the field when it resolves, the other Spell/Trap effects in its column are negated for the rest of the turn.',
  activate: (ctx) => { ctx.data.wasSet = ctx.link!.fromZone === 'stz'; const t = targetFrom(ctx, oppFaceUpMonsters(ctx.s, ctx.player).map((m) => m.uid), 'Target 1 face-up monster your opponent controls'); rememberTarget(ctx, t); ctx.data.target = t; },
  resolve: (ctx) => {
    const t = ctx.data.target as string;
    if (sameTarget(ctx, t) && ctx.s.cards[t].faceUp) negateCardEffects(ctx, t, 'turn');
    const me = ctx.s.cards[ctx.card.uid];
    if (ctx.data.wasSet && me && me.loc.zone === 'stz' && me.faceUp) {
      const col = columnOf(ctx.s, me.uid);
      if (col !== null) { ctx.s.columnNegations.push({ col, turn: ctx.s.turn, except: me.uid }); log(ctx.s, `Infinite Impermanence: other Spell/Trap effects in column ${col + 1} are negated this turn`); }
    }
  },
};
const droll: EffectDef = {
  id: 'droll', cardId: 'droll-and-lock-bird', label: 'After the opponent adds a card from the Main Deck to the hand: no more adds from either Main Deck this turn', kind: 'quick', from: ['hand'], opt: 'none', tags: [], speed: 2,
  condition: (s, _c, p) => s.phase !== 'draw' && s.events.slice(s.openCursor).some((e) => e.t === 'toHand' && e.from === 'deck' && e.player !== p),
  rule: 'Droll is used AFTER a search resolves: the first search happens, then every later add from either Main Deck this turn is stopped.',
  activate: (ctx) => { toGY(ctx.s, ctx.card.uid, { byPlayer: ctx.player }); },
  resolve: (ctx) => { for (const p of [0, 1] as const) ctx.s.players[p].flags.noAddFromDeck = true; log(ctx.s, 'Cards cannot be added from either Main Deck to the hand this turn'); },
};
const nibiru: EffectDef = {
  id: 'nibiru', cardId: 'nibiru-the-primal-being', label: 'Main Phase, opponent Summoned 5+: Tribute all face-up monsters; Special Summon this; give the opponent a Primal Being Token', kind: 'quick', from: ['hand'], opt: 'hard', tags: ['specialSummon'], speed: 2, phases: ['main1', 'main2'],
  condition: (s, _c, p) => s.players[other(p)].summonsThisTurn >= 5,
  rule: 'Counts Normal and Special Summons of the opponent this turn. Tributing is part of the EFFECT (the monsters are sent to the GY by a card effect). Monsters unaffected by it stay.',
  resolve: (ctx) => {
    const s = ctx.s; let atk = 0, def = 0, any = false;
    for (const p of [0, 1] as const) for (const m of faceUpMonsters(s, p).slice()) {
      if (!canAffect(ctx, m.uid)) continue;
      atk += originalAtk(s, m.uid); def += originalDef(s, m.uid); any = true;
      toGY(s, m.uid, { byEffect: true, asMaterial: 'tribute', effectCard: ctx.card.uid, byPlayer: ctx.player });
    }
    if (!any) return;
    const me = s.players[ctx.player];
    const free = me.mmz.indexOf(null); if (free < 0 || ctx.card.loc.zone !== 'hand') return;
    placeMonster(s, ctx.card.uid, { zone: 'mmz', index: free }, 'attack'); markSummon(s, ctx.card.uid, 'special', ctx.player, 'hand');
    const opp = other(ctx.player); const f2 = s.players[opp].mmz.indexOf(null);
    if (f2 >= 0) {
      const tok = newToken(s, 'primal-being-token', opp);
      const tc = s.cards[tok];
      tc.baseAtk = atk; tc.baseDef = def; tc.controller = opp;
      placeMonster(s, tok, { zone: 'mmz', index: f2 }, 'attack');
      markSummon(s, tok, 'special', ctx.player, 'hand');
      log(s, `Primal Being Token: ${atk} ATK / ${def} DEF`);
    }
  },
};
function mulcharmy(id: string, flag: 'fuwalos' | 'purulia' | 'meowls'): EffectDef {
  const cardId = `mulcharmy-${flag}`;
  return {
    id, cardId, label: 'Control no cards: discard this; draw 1 each time the opponent Summons that way this turn', kind: 'quick', from: ['hand'], opt: 'none', tags: [], speed: 2,
    condition: (s, _c, p) => controlsNoCards(s, p) && !(s.players[p].flags.turnMem.mulcharmy && s.players[p].flags.turnMem.mulcharmy !== cardId),
    rule: 'Only while you control no cards. The draws are immediate; in the End Phase you shuffle back down to (cards the opponent controls + 6).',
    activate: (ctx) => { toGY(ctx.s, ctx.card.uid, { byPlayer: ctx.player }); ctx.s.players[ctx.player].flags.turnMem.mulcharmy = cardId; },
    resolve: (ctx) => {
      ctx.s.players[ctx.player].flags[flag] = true;
      ctx.s.delayed.push({ kind: 'endPhase', action: 'mulcharmy-shuffle', uid: ctx.card.uid, player: ctx.player, turn: ctx.s.turn });
      log(ctx.s, `${getCard(cardId).name}: draw accounting is active this turn`);
    },
  };
}
registerDelayed('mulcharmy-shuffle', (s, d) => {
  const p = d.player!;
  const limit = allFieldCards(s, other(p)).length + 6;
  const hand = s.players[p].hand;
  let n = 0;
  while (hand.length > limit) { const i = Math.floor(random(s) * hand.length); toDeck(s, hand[i]); n++; }
  if (n) { shuffleDeck(s, p); log(s, `Mulcharmy: shuffled ${n} card(s) from the hand into the Deck`); }
});
const ghostOgre: EffectDef = {
  id: 'ghost-ogre', cardId: 'ghost-ogre-and-snow-rabbit', label: 'When a monster on the field / a face-up Spell/Trap activates its effect: send this to the GY; destroy that card', kind: 'quick', from: ['hand', 'field'], opt: 'hard', tags: ['destroy'], speed: 2,
  condition: (s, _c, p) => {
    const l = top(s); if (!l || l.controller === p) return false;
    const c = s.cards[l.uid]; if (!c || !isOnField(c) || c.entryId !== l.entryId) return false;
    if (l.monsterEffect) return inMonsterZone(c) && (l.fromZone === 'mmz' || l.fromZone === 'emz');
    return !l.cardActivation && (l.fromZone === 'stz' || l.fromZone === 'field' || l.fromZone === 'pzone');
  },
  rule: 'Ghost Ogre does NOT negate: the effect still resolves. It answers a card that is already on the field (not a Spell/Trap Card being activated).',
  activate: (ctx) => { ctx.data.target = top(ctx.s)!.uid; ctx.data.entry = top(ctx.s)!.entryId; toGY(ctx.s, ctx.card.uid, { byPlayer: ctx.player }); },
  resolve: (ctx) => { const c = ctx.s.cards[ctx.data.target as string]; if (c && isOnField(c) && c.entryId === ctx.data.entry && canAffect(ctx, c.uid)) destroy(ctx.s, c.uid, 'effect', { src: sourceOf(ctx) }); },
};
const ghostBelle: EffectDef = {
  id: 'ghost-belle', cardId: 'ghost-belle-and-haunted-mansion', label: 'Discard: negate the activation of an effect that adds from the GY, Special Summons from the GY, or banishes from the GY', kind: 'quick', from: ['hand'], opt: 'hard', tags: ['negate'], speed: 2,
  condition: (s) => { const l = top(s); return !!l && !l.negated && l.tags.some((t) => t === 'gyToHand' || t === 'ssFromGY' || t === 'banishFromGY'); },
  rule: 'Ghost Belle negates the ACTIVATION (a Continuous Spell/Trap whose activation is negated goes to the GY).',
  activate: (ctx) => { ctx.data.linkId = top(ctx.s)!.id; toGY(ctx.s, ctx.card.uid, { byPlayer: ctx.player }); },
  resolve: (ctx) => { negateLink(ctx.s, ctx.data.linkId as number, 'Ghost Belle & Haunted Mansion', 'activation'); },
};
const ddCrow: EffectDef = {
  id: 'dd-crow', cardId: 'dd-crow', label: "Discard this, then target 1 card in your opponent's GY; banish it", kind: 'quick', from: ['hand'], opt: 'none', tags: ['banishFromGY'], speed: 2,
  condition: (s, _c, p) => s.players[other(p)].gy.length > 0,
  activate: (ctx) => { toGY(ctx.s, ctx.card.uid, { byPlayer: ctx.player }); ctx.data.target = targetFrom(ctx, ctx.s.players[other(ctx.player)].gy.slice(), "Target 1 card in your opponent's GY"); },
  resolve: (ctx) => { const t = ctx.data.target as string; if (ctx.s.cards[t]?.loc.zone === 'gy') banish(ctx.s, t, { byPlayer: ctx.player }); },
};
/** Bystial Magnamhut / Druiswurm: banish a LIGHT/DARK monster from either GY, Special Summon this from hand (Quick if the opponent controls a monster). */
function bystialSummon(id: string, cardId: string): EffectDef {
  const lightDark = (s: GameState) => [...s.players[0].gy, ...s.players[1].gy].filter((u) => { const d = data(s, u); return d.cardType === 'monster' && (d.attribute === 'LIGHT' || d.attribute === 'DARK'); });
  return {
    id, cardId, label: 'Target a LIGHT/DARK monster in either GY; banish it, and if you do, Special Summon this card from your hand', kind: 'quick', from: ['hand'], opt: 'hard', tags: ['banishFromGY', 'specialSummon'], speed: 2,
    condition: (s, c, p) => {
      if (!hasTarget(s, p, c.uid, lightDark(s))) return false;
      const quick = faceUpMonsters(s, other(p)).length + s.players[other(p)].mmz.filter(Boolean).length > 0;
      if (!quick) return s.turnPlayer === p && !s.chain.length && !s.window && (s.phase === 'main1' || s.phase === 'main2');
      return true;
    },
    rule: 'It is a Quick Effect only while the opponent controls a monster; otherwise it is an Ignition effect. Answers GY-based decks (Light and Darkness, Branded).',
    activate: (ctx) => { ctx.data.target = targetFrom(ctx, lightDark(ctx.s), 'Target 1 LIGHT or DARK monster in either GY'); },
    resolve: (ctx) => {
      const t = ctx.data.target as string;
      if (ctx.s.cards[t]?.loc.zone !== 'gy') return;
      banish(ctx.s, t, { byPlayer: ctx.player });
      if (ctx.card.loc.zone === 'hand') { const p = ctx.s.players[ctx.player]; const free = p.mmz.indexOf(null); if (free >= 0) { placeMonster(ctx.s, ctx.card.uid, { zone: 'mmz', index: free }, 'attack'); markSummon(ctx.s, ctx.card.uid, 'special', ctx.player, 'hand'); } }
    },
  };
}
const magnamhutEnd: EffectDef = {
  id: 'magnamhut-search', cardId: 'bystial-magnamhut', label: 'Special Summoned: during the End Phase, add 1 Dragon from Deck or GY', kind: 'trigger', from: ['field'], opt: 'hard', tags: [], speed: 1,
  trigger: (ev, c) => ev.t === 'summon' && ev.uid === c.uid && ev.kind !== 'normal' && ev.kind !== 'tribute',
  resolve: (ctx) => { ctx.s.delayed.push({ kind: 'endPhase', action: 'magnamhut-add', uid: ctx.card.uid, player: ctx.player, turn: ctx.s.turn }); log(ctx.s, 'Bystial Magnamhut will add a Dragon during the End Phase'); },
};
registerDelayed('magnamhut-add', (s, d) => {
  const p = d.player!;
  if (s.players[p].flags.noAddFromDeck) { log(s, 'Bystial Magnamhut: cannot add from the Deck (Droll & Lock Bird)'); }
  const pool = [...(s.players[p].flags.noAddFromDeck ? [] : s.players[p].deck), ...s.players[p].gy].filter((u) => { const dd = data(s, u); return dd.cardType === 'monster' && dd.monsterType === 'Dragon' && dd.name !== 'Bystial Magnamhut'; });
  if (!pool.length) return;
  const u = pool[0];
  toHand(s, u);
  log(s, `Bystial Magnamhut: added ${data(s, u).name} (AI picks the first legal Dragon)`);
});
const druiswurmSend: EffectDef = {
  id: 'druiswurm-send', cardId: 'bystial-druiswurm', label: 'Sent from the field to the GY: target 1 Special Summoned monster your opponent controls; send it to the GY', kind: 'trigger', from: ['gy'], opt: 'hard', tags: [], speed: 1,
  trigger: (ev, c) => ev.t === 'toGY' && ev.uid === c.uid && ev.fromField,
  condition: (s, c, p) => hasTarget(s, p, c.uid, faceUpMonsters(s, other(p)).filter((m) => m.special).map((m) => m.uid)),
  activate: (ctx) => { ctx.data.target = targetFrom(ctx, faceUpMonsters(ctx.s, other(ctx.player)).filter((m) => m.special).map((m) => m.uid), 'Target 1 Special Summoned monster your opponent controls'); rememberTarget(ctx, ctx.data.target as string); },
  resolve: (ctx) => { const t = ctx.data.target as string; if (sameTarget(ctx, t) && canAffect(ctx, t)) toGY(ctx.s, t, { byEffect: true, byPlayer: ctx.player }); },
};
const artifactLancea: EffectDef = {
  id: 'lancea', cardId: 'artifact-lancea', label: "Opponent's turn: Tribute this card; neither player can banish cards for the rest of this turn", kind: 'quick', from: ['hand', 'field'], opt: 'none', tags: [], speed: 2, oppTurnOnly: true,
  rule: 'The banish lock stops Called by the Grave, Drillbeam\'s banish, S:P Little Knight, Black Chaos and every "banish" cost for the rest of the turn.',
  activate: (ctx) => { toGY(ctx.s, ctx.card.uid, { asMaterial: 'tribute', byPlayer: ctx.player }); },
  resolve: (ctx) => { for (const p of [0, 1] as PlayerId[]) ctx.s.players[p].flags.turnMem.noBanish = true; log(ctx.s, 'Neither player can banish cards for the rest of this turn'); },
};
const retaliatingC: EffectDef = {
  id: 'retaliating-c', cardId: 'retaliating-c', label: 'When the opponent activates a Spell that Special Summons: Special Summon this card from your hand', kind: 'quick', from: ['hand'], opt: 'none', tags: ['specialSummon'], speed: 2,
  condition: (s, _c, p) => { const l = top(s); return !!l && l.controller !== p && l.cardType === 'spell' && l.cardActivation && l.tags.includes('specialSummon') && s.players[p].mmz.includes(null); },
  rule: 'Summoned this way, while it is face-up every card sent to the GY is banished instead (not simulated: flagged partial).',
  resolve: (ctx) => { if (ctx.card.loc.zone !== 'hand') return; const p = ctx.s.players[ctx.player]; const free = p.mmz.indexOf(null); if (free < 0) return; placeMonster(ctx.s, ctx.card.uid, { zone: 'mmz', index: free }, 'attack'); markSummon(ctx.s, ctx.card.uid, 'special', ctx.player, 'hand'); ctx.card.mem = { ...(ctx.card.mem ?? {}), retaliating: true }; },
};
const retaliatingSearch: EffectDef = {
  id: 'retaliating-c-search', cardId: 'retaliating-c', label: 'Sent from the field to the GY: add 1 EARTH Insect with 1500 or less ATK from Deck', kind: 'trigger', from: ['gy'], opt: 'none', tags: ['search'], speed: 1,
  trigger: (ev, c) => ev.t === 'toGY' && ev.uid === c.uid && ev.fromField,
  resolve: (ctx) => { addFromDeck(ctx, (d) => d.cardType === 'monster' && d.attribute === 'EARTH' && d.monsterType === 'Insect' && (d.atk ?? 0) <= 1500 && d.name !== 'Retaliating "C"', 'Add 1 EARTH Insect monster with 1500 or less ATK'); },
};
/** PSY-Framegear Gamma / Delta: Special Summon this + PSY-Frame Driver, negate the activation, destroy. */
function psyFramegear(id: string, cardId: string, what: 'monster' | 'spell'): EffectDef {
  return {
    id, cardId, label: `When the opponent activates a ${what === 'monster' ? 'monster effect' : 'Spell Card'} while you control no monsters: Special Summon this + PSY-Frame Driver; negate the activation and destroy that card`, kind: 'quick', from: ['hand'], opt: 'none', tags: ['negate', 'specialSummon', 'ssFromDeck'], speed: 2,
    condition: (s, _c, p) => {
      const l = top(s); if (!l || l.controller === p) return false;
      if (what === 'monster' ? !l.monsterEffect : !(l.cardType === 'spell' && l.cardActivation)) return false;
      const lambda = faceUpMonsters(s, p).some((m) => m.cardId === 'psy-framelord-lambda' && !m.negated);
      if (faceUpMonsters(s, p).length + s.players[p].mmz.filter(Boolean).length > 0 && !lambda) return false;
      if (s.players[p].mmz.filter((z) => z === null).length < 2) return false;
      return [...s.players[p].hand, ...s.players[p].deck, ...s.players[p].gy].some((u) => s.cards[u].cardId === 'psy-frame-driver');
    },
    rule: 'Both monsters are banished during the End Phase. The Driver can come from the hand, Deck or GY (Ash can negate it: it Special Summons from the Deck).',
    activate: (ctx) => { ctx.data.linkId = top(ctx.s)!.id; },
    resolve: (ctx) => {
      const s = ctx.s; const p = s.players[ctx.player];
      if (ctx.card.loc.zone !== 'hand') return;
      const drivers = [...p.hand, ...p.deck, ...p.gy].filter((u) => s.cards[u].cardId === 'psy-frame-driver');
      if (!drivers.length || p.mmz.filter((z) => z === null).length < 2) return;
      const driver = drivers.length === 1 ? drivers[0] : ctx.choose<string>('Special Summon PSY-Frame Driver from', opts(s, drivers, (u) => ({ group: s.cards[u].loc.zone })));
      const from1 = ctx.card.loc.zone; const from2 = s.cards[driver].loc.zone;
      let f = p.mmz.indexOf(null); placeMonster(s, ctx.card.uid, { zone: 'mmz', index: f }, 'attack');
      f = p.mmz.indexOf(null); placeMonster(s, driver, { zone: 'mmz', index: f }, 'attack');
      markSummon(s, ctx.card.uid, 'special', ctx.player, from1); markSummon(s, driver, 'special', ctx.player, from2);
      for (const u of [ctx.card.uid, driver]) s.delayed.push({ kind: 'endPhase', action: 'psy-banish', uid: u, player: ctx.player, turn: s.turn, data: { entry: s.cards[u].entryId } });
      const l = s.chain.find((x) => x.id === ctx.data.linkId);
      if (l && negateLink(s, l.id, getCard(cardId).name, 'activation')) { const c = s.cards[l.uid]; if (c && isOnField(c)) destroy(s, c.uid, 'effect', { src: sourceOf(ctx) }); else if (c && c.loc.zone === 'hand' && l.fromZone === 'hand') destroy(s, c.uid, 'effect'); }
    },
  };
}
registerDelayed('psy-banish', (s, d) => { const c = s.cards[d.uid]; if (c && isOnField(c) && c.faceUp && c.entryId === (d.data?.entry as number)) { banish(s, d.uid); log(s, `${currentName(s, d.uid)} is banished (End Phase)`); } });

register([ash, veiler, imperm, droll, nibiru, mulcharmy('fuwalos', 'fuwalos'), mulcharmy('purulia', 'purulia'), mulcharmy('meowls', 'meowls'), ghostOgre, ghostBelle, ddCrow,
  bystialSummon('magnamhut-summon', 'bystial-magnamhut'), magnamhutEnd, bystialSummon('druiswurm-summon', 'bystial-druiswurm'), druiswurmSend, artifactLancea, retaliatingC, retaliatingSearch,
  psyFramegear('psy-gamma', 'psy-framegear-gamma', 'monster'), psyFramegear('psy-delta', 'psy-framegear-delta', 'spell')]);

setSupport('ash-blossom-and-joyous-spring', 'full');
setSupport('effect-veiler', 'full');
setSupport('infinite-impermanence', 'full', 'Column rider negates Spell/Trap effects that resolve (and continuous Spell/Trap effects) in its column for the rest of the turn.');
setSupport('droll-and-lock-bird', 'full');
setSupport('nibiru-the-primal-being', 'full');
for (const m of ['fuwalos', 'purulia', 'meowls']) setSupport(`mulcharmy-${m}`, 'full');
setSupport('ghost-ogre-and-snow-rabbit', 'full');
setSupport('ghost-belle-and-haunted-mansion', 'full');
setSupport('dd-crow', 'full');
setSupport('bystial-magnamhut', 'partial', 'The End Phase Dragon search picks the first legal Dragon automatically.');
setSupport('bystial-druiswurm', 'full');
setSupport('artifact-lancea', 'partial', 'Quick Effect (banish lock) implemented; Setting it as a Spell and its destroyed-while-Set revive are not simulated.');
setSupport('retaliating-c', 'partial', 'Summon and search implemented; the "cards sent to the GY are banished instead" continuous effect is not simulated.');
setSupport('psy-framegear-gamma', 'full');
setSupport('psy-framegear-delta', 'full');

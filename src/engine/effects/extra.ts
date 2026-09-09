import { getCard, isLunalightCard } from '../../cards';
import { register, IllegalChoice, type EffectDef } from './types';
import { addFromDeck, listCards, opts, isLunaMonster, named, targetFrom, isUnaffected, oppFaceUpMonsters, uniqueByCard } from './helpers';
import { data, toGY, banish, log, returnToHandOrExtra, isOnField, other, fieldMonsters, faceUpMonsters, pointedZones, zoneOccupant, sameLoc, placeSpellTrap, destroy } from '../state';
import { specialSummon } from '../commands';
import { detach } from '../summon';

const L = (id: string) => `lunalight-${id}`;

function destroyOppSpecialSummoned(ctx: { s: import('../types').GameState; player: import('../types').PlayerId; card: { cardId: string } }) {
  const targets = fieldMonsters(ctx.s, other(ctx.player)).filter((m) => m.special && !isUnaffected(ctx.s, m.uid, ctx.card.cardId) && !m.protectedThisTurn);
  for (const m of targets) destroy(ctx.s, m.uid, 'effect');
  log(ctx.s, `Destroyed ${targets.length} Special Summoned monster(s)`);
}

const liger: EffectDef[] = [
  {
    id: 'liger-destroy', cardId: L('liger-dancer'), label: 'Quick: send a "Lunalight" from Extra Deck to GY; destroy all opponent\'s Special Summoned monsters', kind: 'quick', from: ['field'], opt: 'soft', tags: ['destroy'], speed: 2,
    rule: 'A Quick Effect: usable on either turn, even in response to the opponent. Sending from the Extra Deck is the cost — it also loads a "Lunalight" Fusion into the GY for Silver Hound\'s negate.',
    activate: (ctx) => {
      const cands = uniqueByCard(ctx.s, listCards(ctx.s, ctx.player, 'extra', isLunaMonster, { faceUp: false }));
      if (!cands.length) throw new IllegalChoice('No "Lunalight" monster in the Extra Deck to send');
      const uid = ctx.choose<string>('Send 1 "Lunalight" monster from your Extra Deck to the GY (cost)', opts(ctx.s, cands));
      toGY(ctx.s, uid, { byEffect: false, effectCard: ctx.card.uid });
    },
    resolve: (ctx) => destroyOppSpecialSummoned(ctx),
  },
];
const leo: EffectDef[] = [
  {
    id: 'leo-dancer-destroy', cardId: L('leo-dancer'), label: 'End of Damage Step after attacking a monster: destroy all opponent\'s Special Summoned monsters', kind: 'trigger', from: ['field'], opt: 'soft', tags: ['destroy'], speed: 1,
    trigger: (ev, c) => ev.t === 'battleResult' && ev.attacker === c.uid && ev.target !== null,
    resolve: (ctx) => destroyOppSpecialSummoned(ctx),
  },
];
const perfumeDancer: EffectDef[] = [
  {
    id: 'perfume-dancer-search', cardId: L('perfume-dancer'), label: 'Fusion Summoned: add "Luna Light Perfume" from Deck', kind: 'trigger', from: ['field'], opt: 'hard', tags: ['search', 'addToHand'], speed: 1,
    trigger: (ev, c) => ev.t === 'summon' && ev.uid === c.uid && ev.kind === 'fusion',
    resolve: (ctx) => { addFromDeck(ctx, named('Luna Light Perfume'), 'Add 1 "Luna Light Perfume" from your Deck'); },
  },
  {
    id: 'perfume-dancer-bounce', cardId: L('perfume-dancer'), label: 'Return another "Lunalight" card you control to hand/Extra Deck, then Special Summon a "Lunalight" from hand', kind: 'ignition', from: ['field'], opt: 'hard', tags: ['specialSummon'], speed: 1,
    rule: 'Returning a Pendulum scale (Tiger) to the hand lets you place it again and re-use its "Once per turn" effect — the card is a new object once it leaves the field.',
    condition: (s, c, p) => { const p_ = s.players[p]; return [...faceUpMonsters(s, p).map((m) => m.uid), ...p_.stz, ...p_.pzone, p_.field].some((u) => u && u !== c.uid && s.cards[u].faceUp && isLunalightCard(getCard(s.cards[u].cardId))); },
    activate: (ctx) => {
      const p = ctx.s.players[ctx.player];
      const cands = [...faceUpMonsters(ctx.s, ctx.player).map((m) => m.uid), ...p.stz, ...p.pzone, p.field].filter((u): u is string => !!u && u !== ctx.card.uid && ctx.s.cards[u].faceUp && isLunalightCard(getCard(ctx.s.cards[u].cardId)));
      ctx.data.target = targetFrom(ctx, cands, 'Target 1 other "Lunalight" card you control');
    },
    resolve: (ctx) => {
      const t = ctx.data.target as string;
      const c = ctx.s.cards[t];
      if (!c || !isOnField(c)) return;
      returnToHandOrExtra(ctx.s, t);
      log(ctx.s, `Returned ${data(ctx.s, t).name}`);
      const hand = listCards(ctx.s, ctx.player, 'hand', isLunaMonster);
      if (!hand.length) return;
      const uid = ctx.choose<string | null>('Special Summon 1 "Lunalight" monster from your hand?', [...opts(ctx.s, hand), { label: 'Do not Summon', value: null }]);
      if (uid) specialSummon(ctx, uid, {});
    },
  },
  {
    id: 'perfume-dancer-gy', cardId: L('perfume-dancer'), label: 'Banish from GY: opponent\'s monsters lose ATK equal to their original DEF this turn', kind: 'ignition', from: ['gy'], opt: 'hard', tags: [], speed: 1,
    activate: (ctx) => { banish(ctx.s, ctx.card.uid); },
    resolve: (ctx) => { ctx.s.players[ctx.player].flags.perfumeDancerDebuff = true; log(ctx.s, "Opponent's monsters lose ATK equal to their original DEF this turn"); },
  },
];
const sabre: EffectDef[] = [
  {
    id: 'sabre-gy', cardId: L('sabre-dancer'), label: 'Banish from GY: a Fusion Monster you control gains 3000 ATK this turn', kind: 'ignition', from: ['gy'], opt: 'hard', tags: [], speed: 1,
    condition: (s, c, p) => c.sentToGYTurn !== s.turn && faceUpMonsters(s, p).some((m) => getCard(m.cardId).monsterKind === 'fusion'),
    rule: 'Cannot be used the turn Sabre Dancer was sent to the GY. Lethal math: Liger Dancer 3800 + 3000 = 6800, attacking twice.',
    activate: (ctx) => { banish(ctx.s, ctx.card.uid); ctx.data.target = targetFrom(ctx, faceUpMonsters(ctx.s, ctx.player).filter((m) => getCard(m.cardId).monsterKind === 'fusion').map((m) => m.uid), 'Target 1 Fusion Monster you control'); },
    resolve: (ctx) => { const c = ctx.s.cards[ctx.data.target as string]; if (c && isOnField(c)) { c.atkMod += 3000; log(ctx.s, `${data(ctx.s, c.uid).name} gains 3000 ATK`); } },
  },
];
const cat: EffectDef[] = [
  {
    id: 'cat-dancer-tribute', cardId: L('cat-dancer'), label: 'Main Phase 1: Tribute another "Lunalight"; attack all opponent\'s monsters twice each', kind: 'ignition', from: ['field'], opt: 'soft', tags: [], speed: 1, phases: ['main1'],
    activate: (ctx) => { const cands = faceUpMonsters(ctx.s, ctx.player).filter((m) => m.uid !== ctx.card.uid && isLunalightCard(getCard(m.cardId))).map((m) => m.uid); if (!cands.length) throw new IllegalChoice('No other "Lunalight" monster to Tribute'); const t = ctx.choose<string>('Tribute 1 other "Lunalight" monster (cost)', opts(ctx.s, cands)); toGY(ctx.s, t, { byEffect: false }); },
    resolve: (ctx) => { ctx.card.attackAllTwice = true; for (const m of fieldMonsters(ctx.s, other(ctx.player))) m.battleProtectOnce = true; log(ctx.s, 'Cat Dancer can attack every opposing monster twice this turn'); },
  },
];
const panther: EffectDef[] = [
  {
    id: 'panther-dancer-attackall', cardId: L('panther-dancer'), label: 'Main Phase 1: attack all opponent\'s monsters twice each', kind: 'ignition', from: ['field'], opt: 'soft', tags: [], speed: 1, phases: ['main1'],
    resolve: (ctx) => { ctx.card.attackAllTwice = true; for (const m of fieldMonsters(ctx.s, other(ctx.player))) m.battleProtectOnce = true; },
  },
];
const tigerKing: EffectDef[] = [
  {
    id: 'tiger-king-set', cardId: 'brotherhood-of-the-fire-fist-tiger-king', label: 'Xyz Summoned: Set a "Fire Formation" from Deck', kind: 'trigger', from: ['field'], opt: 'none', tags: [], speed: 1,
    trigger: (ev, c) => ev.t === 'summon' && ev.uid === c.uid && ev.kind === 'xyz',
    rule: 'Setting from the Deck is NOT "adding to the hand", "Special Summoning" or "sending to the GY" — Ash Blossom cannot stop this. Tenki is a Continuous Spell, so you can flip it the same turn.',
    resolve: (ctx) => {
      const cands = uniqueByCard(ctx.s, listCards(ctx.s, ctx.player, 'deck', (d) => d.cardType !== 'monster' && d.name.startsWith('Fire Formation')));
      if (!cands.length) { log(ctx.s, 'No "Fire Formation" to Set'); return; }
      const uid = ctx.choose<string>('Set 1 "Fire Formation" Spell/Trap from your Deck', opts(ctx.s, cands));
      ctx.s.cards[uid].controller = ctx.player;
      placeSpellTrap(ctx.s, uid, false);
      ctx.s.cards[uid].setTurn = ctx.s.turn;
      log(ctx.s, `Set ${data(ctx.s, uid).name} from the Deck`);
    },
  },
  {
    id: 'tiger-king-negate', cardId: 'brotherhood-of-the-fire-fist-tiger-king', label: 'Detach 1: negate all non-Beast-Warrior Effect Monsters until the end of the opponent\'s turn', kind: 'ignition', from: ['field'], opt: 'soft', tags: ['negate'], speed: 1,
    activate: (ctx) => { if (!ctx.card.materials.length) throw new IllegalChoice('No Xyz Material to detach'); detach(ctx.s, ctx.card.uid, 1); },
    resolve: (ctx) => { for (const p of [0, 1] as const) for (const m of faceUpMonsters(ctx.s, p)) { const d = getCard(m.cardId); if (d.monsterType !== 'Beast-Warrior' && d.monsterKind !== 'normal' && !isUnaffected(ctx.s, m.uid, ctx.card.cardId)) { m.negated = 'turn'; m.negatedUntilTurn = ctx.s.turn + 1; } } log(ctx.s, 'Non-Beast-Warrior Effect Monsters are negated until the end of the next turn'); },
  },
];
const crossSheep: EffectDef[] = [
  {
    id: 'cross-sheep-trigger', cardId: 'cross-sheep', label: 'A monster was Special Summoned to a zone this points to: apply effects by pointed card types', kind: 'trigger', from: ['field'], opt: 'hard', tags: ['specialSummon'], speed: 1,
    trigger: (ev, c, s) => ev.t === 'summon' && ev.kind !== 'normal' && ev.kind !== 'set' && ev.player === c.controller && pointedZones(s, c.uid).some((z) => sameLoc(z, ev.zone)),
    rule: 'Placement matters: Cross-Sheep in the Extra Monster Zone points to the center column and one more zone. Summon INTO a pointed zone while it also points to a Fusion Monster to revive a Level 4 or lower monster from the GY.',
    resolve: (ctx) => {
      const pointed = pointedZones(ctx.s, ctx.card.uid).map((z) => zoneOccupant(ctx.s, ctx.player, z)).filter((u): u is string => !!u).map((u) => getCard(ctx.s.cards[u].cardId));
      const kinds = new Set(pointed.map((d) => d.monsterKind));
      if (kinds.has('fusion')) {
        const cands = listCards(ctx.s, ctx.player, 'gy', (d) => d.cardType === 'monster' && (d.level ?? 99) <= 4);
        if (cands.length) { const uid = ctx.choose<string | null>('Fusion: Special Summon 1 Level 4 or lower monster from your GY', [...opts(ctx.s, cands), { label: 'Skip', value: null }]); if (uid) specialSummon(ctx, uid, {}); }
      }
      if (kinds.has('xyz')) { for (const m of oppFaceUpMonsters(ctx.s, ctx.player)) if (!isUnaffected(ctx.s, m.uid, ctx.card.cardId)) m.atkMod -= 700; log(ctx.s, "Xyz: opponent's monsters lose 700 ATK"); }
      if (!kinds.has('fusion') && !kinds.has('xyz')) log(ctx.s, 'Cross-Sheep points to no Fusion/Xyz monster: no effect applied');
    },
  },
];
const sp: EffectDef[] = [
  {
    id: 'sp-banish', cardId: 'sp-little-knight', label: 'Link Summoned using an Extra Deck monster: banish 1 card on the field or in either GY', kind: 'trigger', from: ['field'], opt: 'hard', tags: [], speed: 1,
    trigger: (ev, c) => ev.t === 'summon' && ev.uid === c.uid && ev.kind === 'link' && !!c.linkMaterialFromExtra,
    activate: (ctx) => {
      const s = ctx.s;
      const cands: string[] = [];
      for (const p of [0, 1] as const) { for (const m of fieldMonsters(s, p)) if (m.uid !== ctx.card.uid && !isUnaffected(s, m.uid, 'sp-little-knight')) cands.push(m.uid); for (const u of [...s.players[p].stz, ...s.players[p].pzone, s.players[p].field]) if (u) cands.push(u); for (const u of s.players[p].gy) cands.push(u); }
      ctx.data.target = targetFrom(ctx, cands, 'Target 1 card on the field or in either GY');
    },
    resolve: (ctx) => { const t = ctx.data.target as string; if (ctx.s.cards[t]) { banish(ctx.s, t); ctx.s.players[ctx.player].flags.cannotAttackDirectly = true; } },
  },
  {
    id: 'sp-quick', cardId: 'sp-little-knight', label: 'Quick (when opponent activates): banish 2 face-up monsters including yours until the End Phase', kind: 'quick', from: ['field'], opt: 'hard', tags: [], speed: 2,
    condition: (s, c, p) => { const l = s.chain[s.chain.length - 1]; return !!l && l.controller !== p && faceUpMonsters(s, p).length >= 1 && faceUpMonsters(s, 0).length + faceUpMonsters(s, 1).length >= 2; },
    activate: (ctx) => {
      const mine = faceUpMonsters(ctx.s, ctx.player).map((m) => m.uid);
      const all = [...mine, ...faceUpMonsters(ctx.s, other(ctx.player)).filter((m) => !isUnaffected(ctx.s, m.uid, 'sp-little-knight')).map((m) => m.uid)];
      const picks = ctx.chooseMany<string>('Target 2 face-up monsters (at least 1 you control)', opts(ctx.s, all), 2, 2);
      if (!picks.some((u) => mine.includes(u))) throw new IllegalChoice('One target must be a monster you control');
      ctx.link!.targets.push(...picks);
    },
    resolve: (ctx) => { for (const u of ctx.link!.targets) { const c = ctx.s.cards[u]; if (c && isOnField(c)) { const pos = c.position ?? 'attack'; const zone = { ...c.loc }; banish(ctx.s, u); ctx.s.delayed.push({ kind: 'returnBanished', uid: u, zone, position: pos }); } } },
  },
];
const redoer: EffectDef[] = [
  {
    id: 'redoer-quick', cardId: 'time-thief-redoer', label: 'Quick: detach materials by type — Monster: banish this card until the End Phase; Spell: draw 1', kind: 'quick', from: ['field'], opt: 'hard', tags: [], speed: 2,
    condition: (_s, c) => c.materials.length > 0,
    activate: (ctx) => {
      const mats = ctx.card.materials.map((u) => ({ uid: u, type: getCard(ctx.s.cards[u].cardId).cardType }));
      const byType: Record<string, string> = {};
      for (const m of mats) if (!byType[m.type]) byType[m.type] = m.uid;
      const picks = ctx.chooseMany<string>('Detach up to 3 different types of materials', Object.values(byType).map((u) => ({ label: `${data(ctx.s, u).name} (${getCard(ctx.s.cards[u].cardId).cardType})`, value: u, uid: u })), 1, 3);
      ctx.data.types = picks.map((u) => getCard(ctx.s.cards[u].cardId).cardType);
      detach(ctx.s, ctx.card.uid, picks.length, picks);
    },
    resolve: (ctx) => {
      const types = ctx.data.types as string[];
      if (types.includes('monster') && isOnField(ctx.card)) { const zone = { ...ctx.card.loc }; banish(ctx.s, ctx.card.uid); ctx.s.delayed.push({ kind: 'returnBanished', uid: ctx.card.uid, zone, position: 'attack' }); }
      if (types.includes('spell') && !ctx.s.players[ctx.player].flags.noEffectDraw) { const u = ctx.s.players[ctx.player].deck.shift(); if (u) { ctx.s.cards[u].loc = { zone: 'hand' }; ctx.s.players[ctx.player].hand.push(u); ctx.s.events.push({ t: 'draw', player: ctx.player, uids: [u] }); } }
      if (types.includes('trap')) log(ctx.s, 'Trap detach: placing a card on top of the Deck is not supported in this trainer (unsupported)');
    },
  },
];
const almiraj: EffectDef[] = [
  {
    id: 'almiraj-protect', cardId: 'salamangreat-almiraj', label: 'Quick: Tribute this card; a monster you control cannot be destroyed by card effects this turn', kind: 'quick', from: ['field'], opt: 'none', tags: [], speed: 2,
    activate: (ctx) => { toGY(ctx.s, ctx.card.uid); ctx.data.target = targetFrom(ctx, faceUpMonsters(ctx.s, ctx.player).map((m) => m.uid), 'Target 1 monster you control'); },
    resolve: (ctx) => { const c = ctx.s.cards[ctx.data.target as string]; if (c && isOnField(c)) c.protectedThisTurn = true; },
  },
];
const dugares: EffectDef[] = [
  {
    id: 'dugares-effect', cardId: 'number-60-dugares-the-timeless', label: 'Detach 2: draw 2 discard 1 (skip next Draw Phase) / revive from GY (skip next Main Phase 1) / double ATK (skip next Battle Phase)', kind: 'ignition', from: ['field'], opt: 'hard', tags: [], speed: 1,
    activate: (ctx) => { if (ctx.card.materials.length < 2) throw new IllegalChoice('Needs 2 materials'); detach(ctx.s, ctx.card.uid, 2); ctx.data.mode = ctx.choose<string>('Choose 1 effect', [{ label: 'Skip your next Draw Phase, also draw 2 cards, then discard 1 card', value: 'draw' }, { label: 'Skip your next Main Phase 1, also Special Summon 1 monster from your GY in Defense Position', value: 'revive' }, { label: 'Skip the Battle Phase of your next turn, also double the ATK of 1 monster you control', value: 'double' }]); },
    resolve: (ctx) => {
      const p = ctx.s.players[ctx.player];
      if (ctx.data.mode === 'draw') { p.flags.skipNextDraw = true; for (let i = 0; i < 2; i++) { const u = p.deck.shift(); if (u) { ctx.s.cards[u].loc = { zone: 'hand' }; p.hand.push(u); } } const hand = p.hand.slice(); const d = ctx.choose<string>('Discard 1 card', opts(ctx.s, hand)); toGY(ctx.s, d, { byEffect: true }); }
      else if (ctx.data.mode === 'revive') { const cands = listCards(ctx.s, ctx.player, 'gy', (d) => d.cardType === 'monster'); const uid = ctx.choose<string>('Special Summon 1 monster from your GY in Defense Position', opts(ctx.s, cands)); specialSummon(ctx, uid, { position: 'defense' }); log(ctx.s, 'Your next Main Phase 1 will be skipped (not enforced in this trainer)'); }
      else { const t = ctx.choose<string>('Double the ATK of 1 monster you control', opts(ctx.s, faceUpMonsters(ctx.s, ctx.player).map((m) => m.uid))); const c = ctx.s.cards[t]; c.atkMod += (getCard(c.cardId).atk ?? 0) + c.atkMod; log(ctx.s, 'Your next Battle Phase will be skipped (not enforced in this trainer)'); }
    },
  },
];

register([...liger, ...leo, ...perfumeDancer, ...sabre, ...cat, ...panther, ...tigerKing, ...crossSheep, ...sp, ...redoer, ...almiraj, ...dugares]);
export const _k = { returnToHandOrExtra };

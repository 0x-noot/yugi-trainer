import { getCard, isLunalightCard } from '../../cards';
import { register, IllegalChoice, type EffectDef } from './types';
import { addFromDeck, addFromZone, discard, listCards, opts, isLunaMonster, isLunaSpellTrap, named, not, and, targetFrom, lunaOnField, uniqueByCard } from './helpers';
import { data, toHand, toGY, banish, log, returnToHandOrExtra, isOnField, other, fieldMonsters } from '../state';
import { specialSummon } from '../commands';
import { performFusionSummon } from '../summon';

const L = (id: string) => `lunalight-${id}`;

const goldLeo: EffectDef[] = [
  {
    id: 'gold-leo-search', cardId: L('gold-leo'), label: 'Search a "Lunalight" monster, then discard 1 card', kind: 'trigger', from: ['field'], opt: 'hard', tags: ['search', 'addToHand'], speed: 1,
    trigger: (ev, c) => ev.t === 'summon' && ev.uid === c.uid && ev.kind !== 'set',
    rule: '"If this card is Normal or Special Summoned:" is a Trigger Effect. The discard is AFTER the colon and joined with "then", so it is part of the effect — if Ash Blossom negates this, you do not discard.',
    resolve: (ctx) => {
      const got = addFromDeck(ctx, and(isLunaMonster, not(named('Lunalight Gold Leo'))), 'Add 1 "Lunalight" monster from your Deck to your hand');
      if (got) discard(ctx, 1, true, () => true, 'Then discard 1 card');
    },
  },
  {
    id: 'gold-leo-recover', cardId: L('gold-leo'), label: 'Return a "Lunalight" monster sent to the GY to the hand', kind: 'trigger', from: ['field'], opt: 'hard', tags: ['addToHand'], speed: 1,
    trigger: (ev, c, s) => ev.t === 'toGY' && ev.player === c.controller && ev.uid !== c.uid && isLunaMonster(getCard(s.cards[ev.uid].cardId), ev.uid, s) && s.cards[ev.uid].loc.zone === 'gy',
    rule: 'Works whenever a "Lunalight" monster is sent to your GY for ANY reason (cost, material, effect) while Gold Leo is in your Monster Zone. It targets, so the monster must still be in the GY when you activate.',
    activate: (ctx) => {
      const cands = ctx.batch.filter((ev) => ev.t === 'toGY' && ev.player === ctx.player && ctx.s.cards[ev.uid].loc.zone === 'gy' && ev.uid !== ctx.card.uid && isLunaMonster(data(ctx.s, ev.uid), ev.uid, ctx.s)).map((ev) => (ev as { uid: string }).uid);
      ctx.data.target = targetFrom(ctx, [...new Set(cands)], 'Target 1 "Lunalight" monster that was sent to the GY');
    },
    resolve: (ctx) => { const t = ctx.data.target as string; if (ctx.s.cards[t].loc.zone === 'gy') { toHand(ctx.s, t); log(ctx.s, `Gold Leo returns ${data(ctx.s, t).name} to the hand`); } },
  },
];

const kaleido: EffectDef[] = [
  {
    id: 'kaleido-send', cardId: L('kaleido-chick'), label: 'Send a "Lunalight" from Deck/Extra Deck (cost); treat this card as it for Fusion', kind: 'ignition', from: ['field'], opt: 'soft', tags: [], speed: 1,
    rule: 'The send is BEFORE the semicolon — it is a COST. Ash Blossom cannot respond (costs are not "effects"), and the card is sent even if the name-change part is negated. "Once per turn:" is a SOFT once per turn tied to this card while it stays on the field: leave and come back and it resets.',
    activate: (ctx) => {
      const { s, player } = ctx;
      const deck = uniqueByCard(s, listCards(s, player, 'deck', isLunaMonster));
      const extra = uniqueByCard(s, listCards(s, player, 'extra', isLunaMonster, { faceUp: false }));
      if (deck.length + extra.length === 0) throw new IllegalChoice('No "Lunalight" monster to send');
      const uid = ctx.choose<string>('Send 1 "Lunalight" monster from your Deck or Extra Deck to the GY (cost)', [...opts(s, deck, () => ({ group: 'Deck' })), ...opts(s, extra, () => ({ group: 'Extra Deck' }))]);
      ctx.data.sentName = data(s, uid).name;
      toGY(s, uid, { byEffect: false, effectCard: ctx.card.uid });
      log(s, `Kaleido Chick cost: sent ${data(s, uid).name} to the GY`);
    },
    resolve: (ctx) => { const c = ctx.card; if (isOnField(c) && c.faceUp) { c.treatedAsName = ctx.data.sentName as string; log(ctx.s, `Kaleido Chick is treated as "${c.treatedAsName}" for Fusion Summons this turn`); } },
  },
  {
    id: 'kaleido-poly', cardId: L('kaleido-chick'), label: 'Return a Polymerization from the GY to the hand', kind: 'trigger', from: ['gy'], opt: 'hard', tags: ['addToHand'], speed: 1,
    trigger: (ev, c) => ev.t === 'toGY' && ev.uid === c.uid && ev.byEffect,
    rule: 'Being used as Fusion Material by Polymerization counts as "sent to the GY by a card effect". Being sent as a COST (e.g. by another Kaleido Chick) does not.',
    activate: (ctx) => { ctx.data.target = targetFrom(ctx, listCards(ctx.s, ctx.player, 'gy', named('Polymerization')), 'Target 1 "Polymerization" in your GY'); },
    resolve: (ctx) => { const t = ctx.data.target as string; if (ctx.s.cards[t].loc.zone === 'gy') toHand(ctx.s, t); },
  },
  {
    id: 'kaleido-banished', cardId: L('kaleido-chick'), label: 'Opponent cannot activate cards/effects during the Battle Phase this turn', kind: 'trigger', from: ['banished'], opt: 'none', tags: [], speed: 1,
    trigger: (ev, c) => ev.t === 'banished' && ev.uid === c.uid,
    resolve: (ctx) => { ctx.s.players[other(ctx.player)].flags.noBattlePhaseActivations = true; log(ctx.s, 'Opponent cannot activate cards or effects during the Battle Phase this turn'); },
  },
];

const blackSheep: EffectDef[] = [
  {
    id: 'black-sheep-discard', cardId: L('black-sheep'), label: 'Discard (cost): add a "Lunalight" from GY, or Polymerization from Deck', kind: 'ignition', from: ['hand'], opt: 'none', speed: 1,
    tags: (ctx) => (ctx.data.mode === 'poly' ? ['search', 'addToHand'] : ['addToHand']),
    rule: 'Discarding is a COST (before the semicolon). If Ash negates the Polymerization search, Black Sheep is still in the GY — and it has NO once-per-turn clause, so a second Black Sheep can try again.',
    activate: (ctx) => {
      const { s, player } = ctx;
      const gy = listCards(s, player, 'gy', and(isLunaMonster, not(named('Lunalight Black Sheep'))));
      const poly = listCards(s, player, 'deck', named('Polymerization'));
      const modes = [] as { label: string; value: string }[];
      if (gy.length) modes.push({ label: 'Add 1 "Lunalight" monster from your GY to your hand', value: 'gy' });
      if (poly.length) modes.push({ label: 'Add 1 "Polymerization" from your Deck to your hand', value: 'poly' });
      if (!modes.length) throw new IllegalChoice('Neither effect can be applied right now');
      toGY(s, ctx.card.uid, { byEffect: false });
      log(s, 'Black Sheep discarded (cost)');
      ctx.data.mode = modes.length === 1 ? modes[0].value : ctx.choose<string>('Choose 1 effect', modes);
    },
    resolve: (ctx) => {
      if (ctx.data.mode === 'poly') addFromDeck(ctx, named('Polymerization'), 'Add "Polymerization" from your Deck');
      else addFromZone(ctx, 'gy', and(isLunaMonster, not(named('Lunalight Black Sheep'))), 'Add 1 "Lunalight" monster from your GY to your hand');
    },
  },
  {
    id: 'black-sheep-material', cardId: L('black-sheep'), label: 'Sent as Fusion Material: add a face-up Pendulum from Extra Deck or "Lunalight" from GY', kind: 'trigger', from: ['gy'], opt: 'none', tags: ['addToHand'], speed: 1,
    trigger: (ev, c) => ev.t === 'toGY' && ev.uid === c.uid && !!ev.asFusionMaterial,
    rule: 'Triggers ONLY when sent as Fusion Material. No once-per-turn: every Black Sheep that becomes material gets you a card back. Even if its effects were negated on the field (Tiger scale), the GY trigger works — it is a new card once it leaves the field.',
    resolve: (ctx) => {
      const { s, player } = ctx;
      const extra = listCards(s, player, 'extra', (d) => isLunalightCard(d) && !!d.isPendulum, { faceUp: true });
      const gy = listCards(s, player, 'gy', and(isLunaMonster, not(named('Lunalight Black Sheep'))));
      const all = [...extra, ...gy];
      if (!all.length) { log(s, 'Black Sheep: nothing to add'); return; }
      const uid = ctx.choose<string>('Add to your hand', [...opts(s, extra, () => ({ group: 'Extra Deck (face-up)' })), ...opts(s, gy, () => ({ group: 'GY' }))]);
      toHand(s, uid);
      log(s, `Black Sheep returns ${data(s, uid).name} to the hand`);
    },
  },
];

const marten: EffectDef[] = [
  {
    id: 'marten-summon', cardId: L('yellow-marten'), label: 'Return a "Lunalight" card you control to hand; Special Summon this card', kind: 'ignition', from: ['hand', 'gy'], opt: 'hard', tags: ['specialSummon'], speed: 1,
    condition: (s, c, p) => lunaOnField(s, p, c.uid).length > 0,
    rule: 'Bouncing a "Lunalight" card is not a cost — it is after the semicolon. Use it to reset a Kaleido Chick (and lift Silver Hound\'s Extra Deck lock) or to re-use a Pendulum scale. Marten is banished when it leaves the field — except when it becomes Xyz Material (2021 Rules Update: becoming Xyz Material is not "leaving the field").',
    activate: (ctx) => { ctx.data.target = targetFrom(ctx, lunaOnField(ctx.s, ctx.player, ctx.card.uid), 'Target 1 "Lunalight" card you control'); },
    resolve: (ctx) => {
      const t = ctx.data.target as string;
      const c = ctx.s.cards[t];
      if (!c || !isOnField(c)) { log(ctx.s, 'Target is gone; Marten is not Summoned'); return; }
      returnToHandOrExtra(ctx.s, t);
      log(ctx.s, `Returned ${data(ctx.s, t).name} to the hand`);
      specialSummon(ctx, ctx.card.uid, { position: 'defense', banishIfLeaves: true });
    },
  },
  {
    id: 'marten-search', cardId: L('yellow-marten'), label: 'Sent to GY by effect: add a "Lunalight" Spell/Trap from Deck', kind: 'trigger', from: ['gy'], opt: 'hard', tags: ['search', 'addToHand'], speed: 1,
    trigger: (ev, c) => ev.t === 'toGY' && ev.uid === c.uid && ev.byEffect,
    rule: 'Discarded by Gold Leo\'s effect = "sent to the GY by a card effect". Discarded as a COST would not trigger it.',
    resolve: (ctx) => { addFromDeck(ctx, isLunaSpellTrap, 'Add 1 "Lunalight" Spell/Trap from your Deck'); },
  },
];

const hound: EffectDef[] = [
  {
    id: 'hound-summon', cardId: L('silver-hound'), label: 'Sent to GY by effect: Special Summon a "Lunalight" from Deck', kind: 'trigger', from: ['gy'], opt: 'hard', tags: ['ssFromDeck', 'specialSummon'], speed: 1,
    trigger: (ev, c) => ev.t === 'toGY' && ev.uid === c.uid && ev.byEffect,
    rule: 'While the Summoned monster stays face-up you may only Special Summon "Lunalight" monsters from the Extra Deck. Bounce it (Yellow Marten) to lift the lock before making Tiger King or Cross-Sheep.',
    resolve: (ctx) => {
      const cands = uniqueByCard(ctx.s, listCards(ctx.s, ctx.player, 'deck', and(isLunaMonster, not(named('Lunalight Silver Hound')))));
      if (!cands.length) { log(ctx.s, 'No monster to Summon'); return; }
      const uid = ctx.choose<string>('Special Summon 1 "Lunalight" monster from your Deck', opts(ctx.s, cands));
      specialSummon(ctx, uid, {});
      const c = ctx.s.cards[uid];
      ctx.s.players[ctx.player].flags.extraDeckLunalightOnly.push({ uid, entryId: c.entryId });
      log(ctx.s, 'While that monster is face-up, you cannot Special Summon non-"Lunalight" monsters from the Extra Deck');
    },
  },
  {
    id: 'hound-negate', cardId: L('silver-hound'), label: 'Banish this + a "Lunalight" Fusion from GY: negate a Spell/Trap activation', kind: 'quick', from: ['gy'], opt: 'hard', tags: ['negate'], speed: 2,
    condition: (s, c, p) => { const l = s.chain[s.chain.length - 1]; if (!l || l.controller === p || l.negated) return false; const d = getCard(l.cardId); return d.cardType !== 'monster' && listCards(s, p, 'gy', (x) => x.monsterKind === 'fusion' && isLunalightCard(x)).some((u) => u !== c.uid); },
    activate: (ctx) => {
      const fus = listCards(ctx.s, ctx.player, 'gy', (x) => x.monsterKind === 'fusion' && isLunalightCard(x));
      const f = fus.length === 1 ? fus[0] : ctx.choose<string>('Banish 1 "Lunalight" Fusion Monster from your GY (cost)', opts(ctx.s, fus));
      ctx.data.linkId = ctx.s.chain[ctx.s.chain.length - 1].id;
      banish(ctx.s, ctx.card.uid); banish(ctx.s, f);
    },
    resolve: (ctx) => { const l = ctx.s.chain.find((x) => x.id === ctx.data.linkId); if (l) { l.negated = true; l.negatedBy = 'Lunalight Silver Hound'; ctx.s.events.push({ t: 'negate', linkId: l.id, by: 'Lunalight Silver Hound' }); } },
  },
];

const bird: EffectDef[] = [
  {
    id: 'bird-draw', cardId: L('emerald-bird'), label: 'Summoned: send a "Lunalight" card from hand to GY, draw 1', kind: 'trigger', from: ['field'], opt: 'hard', tags: ['draw'], speed: 1,
    trigger: (ev, c) => ev.t === 'summon' && ev.uid === c.uid && ev.kind !== 'set',
    rule: 'Sending from the hand is part of the effect ("and if you do" links the draw to it). Sending Silver Hound or Yellow Marten this way triggers THEM — it was sent by a card effect.',
    resolve: (ctx) => {
      const hand = listCards(ctx.s, ctx.player, 'hand', (d) => isLunalightCard(d));
      if (!hand.length) { log(ctx.s, 'No "Lunalight" card in hand'); return; }
      const uid = ctx.choose<string>('Send 1 "Lunalight" card from your hand to the GY', opts(ctx.s, hand));
      toGY(ctx.s, uid, { byEffect: true, effectCard: ctx.card.uid });
      if (!ctx.s.players[ctx.player].flags.noEffectDraw) { const { draw } = ctx as unknown as { draw?: undefined }; void draw; const d = (ctx.s.players[ctx.player].deck.length > 0); if (d) { const u = ctx.s.players[ctx.player].deck.shift()!; ctx.s.cards[u].loc = { zone: 'hand' }; ctx.s.players[ctx.player].hand.push(u); ctx.s.events.push({ t: 'draw', player: ctx.player, uids: [u] }); } }
    },
  },
  {
    id: 'bird-revive', cardId: L('emerald-bird'), label: 'Sent to GY by effect: Special Summon a Level 4 or lower "Lunalight" (negated)', kind: 'trigger', from: ['gy'], opt: 'hard', tags: ['specialSummon'], speed: 1,
    trigger: (ev, c) => ev.t === 'toGY' && ev.uid === c.uid && ev.byEffect,
    rule: 'The revived monster has its effects negated — but a negated Kaleido Chick can STILL activate its effect and pay the cost (sending a "Lunalight" from the Deck). Negated effects can be activated; they just do nothing on resolution.',
    activate: (ctx) => {
      const f = and(isLunaMonster, not(named('Lunalight Emerald Bird')), (d) => (d.level ?? 99) <= 4);
      ctx.data.target = targetFrom(ctx, [...listCards(ctx.s, ctx.player, 'gy', f), ...listCards(ctx.s, ctx.player, 'banished', f)], 'Target 1 Level 4 or lower "Lunalight" monster in your GY or banished');
    },
    resolve: (ctx) => { const t = ctx.data.target as string; const c = ctx.s.cards[t]; if (c.loc.zone === 'gy' || c.loc.zone === 'banished') specialSummon(ctx, t, { position: 'defense', negate: true }); },
  },
];

const scarlet: EffectDef[] = [
  {
    id: 'scarlet-summon', cardId: L('scarlet-tiger'), label: 'Special Summon from hand when a "Lunalight" effect is activated (+ Polymerization if opponent acted)', kind: 'trigger', from: ['hand'], opt: 'hard', speed: 1,
    tags: (ctx) => (ctx.s.players[other(ctx.player)].flags.activatedCardOrEffectThisTurn ? ['specialSummon', 'search'] : ['specialSummon']),
    trigger: (ev, c, s) => ev.t === 'activate' && ev.player === c.owner && ev.uid !== c.uid && getCard(s.cards[ev.uid].cardId).cardType === 'monster' && isLunalightCard(getCard(s.cards[ev.uid].cardId)),
    rule: 'Your backup Polymerization: if the opponent already used a card/effect this turn (e.g. Ash on Black Sheep), Scarlet Tiger swoops in and gets Polymerization from the Deck or GY.',
    resolve: (ctx) => {
      if (ctx.card.loc.zone !== 'hand') return;
      specialSummon(ctx, ctx.card.uid, {});
      if (ctx.s.players[other(ctx.player)].flags.activatedCardOrEffectThisTurn) {
        const deck = listCards(ctx.s, ctx.player, 'deck', named('Polymerization'));
        const gy = listCards(ctx.s, ctx.player, 'gy', named('Polymerization'));
        if (deck.length + gy.length) {
          const o = [...opts(ctx.s, uniqueByCard(ctx.s, deck), () => ({ group: 'Deck' })), ...opts(ctx.s, gy, () => ({ group: 'GY' })), { label: 'Do not add', value: null }];
          const uid = ctx.choose<string | null>('Add 1 "Polymerization" from your Deck or GY to your hand', o);
          if (uid) { if (ctx.s.players[ctx.player].flags.noAddFromDeck && deck.includes(uid)) log(ctx.s, 'Blocked by Droll & Lock Bird'); else toHand(ctx.s, uid); }
        }
      }
    },
  },
  {
    id: 'scarlet-gy', cardId: L('scarlet-tiger'), label: 'Sent to GY by effect: Special Summon a "Lunalight" from face-up Extra Deck or GY (cannot activate effects)', kind: 'trigger', from: ['gy'], opt: 'hard', tags: ['specialSummon'], speed: 1,
    trigger: (ev, c) => ev.t === 'toGY' && ev.uid === c.uid && ev.byEffect,
    resolve: (ctx) => {
      const f = and(isLunaMonster, (d) => d.level !== 5);
      const extra = listCards(ctx.s, ctx.player, 'extra', f, { faceUp: true });
      const gy = listCards(ctx.s, ctx.player, 'gy', f);
      if (!extra.length && !gy.length) { log(ctx.s, 'Nothing to Summon'); return; }
      const uid = ctx.choose<string>('Special Summon 1 "Lunalight" monster', [...opts(ctx.s, extra, () => ({ group: 'Extra Deck (face-up)' })), ...opts(ctx.s, gy, () => ({ group: 'GY' }))]);
      specialSummon(ctx, uid, { cannotActivate: true });
    },
  },
];

const tiger: EffectDef[] = [
  {
    id: 'tiger-scale', cardId: L('tiger'), label: 'Pendulum: Special Summon a "Lunalight" from GY (negated, cannot attack, destroyed in End Phase)', kind: 'pendulum', from: ['pzone'], opt: 'soft', tags: ['specialSummon'], speed: 1,
    rule: 'The Summoned monster is negated and dies in the End Phase — so use it as MATERIAL right away. Black Sheep summoned this way still triggers in the GY when it becomes Fusion Material. "Once per turn:" is soft: return Tiger to hand and re-place it to use it again.',
    activate: (ctx) => { ctx.data.target = targetFrom(ctx, listCards(ctx.s, ctx.player, 'gy', isLunaMonster), 'Target 1 "Lunalight" monster in your GY'); },
    resolve: (ctx) => { const t = ctx.data.target as string; if (ctx.s.cards[t].loc.zone === 'gy') specialSummon(ctx, t, { negate: true, cannotAttack: true, destroyAtEnd: true }); },
  },
  {
    id: 'tiger-destroyed', cardId: L('tiger'), label: 'Destroyed: Special Summon a "Lunalight" from GY', kind: 'trigger', from: ['extra', 'gy'], opt: 'hard', tags: ['specialSummon'], speed: 1,
    trigger: (ev, c) => ev.t === 'destroy' && ev.uid === c.uid,
    activate: (ctx) => { ctx.data.target = targetFrom(ctx, listCards(ctx.s, ctx.player, 'gy', isLunaMonster), 'Target 1 "Lunalight" monster in your GY'); },
    resolve: (ctx) => { const t = ctx.data.target as string; if (ctx.s.cards[t].loc.zone === 'gy') specialSummon(ctx, t, {}); },
  },
];

const wolf: EffectDef[] = [
  {
    id: 'wolf-fusion', cardId: L('wolf'), label: 'Pendulum: Fusion Summon by banishing materials from field/GY', kind: 'pendulum', from: ['pzone'], opt: 'soft', tags: ['fusionSummon'], speed: 1,
    rule: 'Wolf\'s scale turns your GY into a Fusion engine: banish "Lunalight Leo Dancer" + 3 "Lunalight" monsters from the GY to Fusion Summon Liger Dancer with no Polymerization. Banished cards are NOT sent to the GY, so GY triggers (Black Sheep, Kaleido Chick) do not fire — but Kaleido Chick\'s "if banished" effect does.',
    resolve: (ctx) => { performFusionSummon(ctx, { archetypeOnly: true, sources: { field: true, gy: true }, mode: 'banish', effectCard: ctx.card.uid, label: 'Lunalight Wolf' }); },
  },
];

register([...goldLeo, ...kaleido, ...blackSheep, ...marten, ...hound, ...bird, ...scarlet, ...tiger, ...wolf]);
export const _keep = { fieldMonsters };

/**
 * M4 Sky Striker — Lite card effects (src/opponents/lite/common.ts explains the Lite contract).
 * Implemented: Raye, Roze, Engage!, Linkage!, Widow Anchor, Reinforcement of the Army, Sky Striker Ace = Zero, Kagari,
 * Zeke (+ Azalea in ../shared.ts). Data only: Lemnisgate!, Shark Cannon, Radiant Typhoon Vision, Forbidden Crown,
 * Shizuku, Hayate, Amatsu (the Lite AI never needs them).
 */
import { getCard, inArchetype } from '../../../cards';
import { targetFrom, addFromDeck, addFromZone } from '../../../engine/effects/helpers';
import { registerSummonCondition } from '../../../engine/continuous';
import { specialSummon } from '../../../engine/commands';
import { negateCardEffects } from '../../../engine/effects/helpers';
import {
  log, draw, toGY, usableExtraZones, freeMainZones, isEffectMonsterNow, inMonsterZone, attributeOf, isOnField, other, banish,
} from '../../../engine/state';
import type { GameState, PlayerId } from '../../../engine/types';
import type { Ctx } from '../../../engine/effects/types';
import { liteCard, inZone, optsOf, cd, fieldCards, faceUpOf, destroyWith, takeControlUntilEnd, onceSS, tribute, isMain, canTribute } from '../common';
import { nameHas, assign, any } from '../shared';

export const M4 = {
  RAYE: 'sky-striker-ace-raye', ROZE: 'sky-striker-ace-roze', ENGAGE: 'sky-striker-mobilize-engage', LINKAGE: 'sky-striker-mobilize-linkage',
  WIDOW: 'sky-striker-mecha-widow-anchor', ROTA: 'reinforcement-of-the-army', ZERO: 'sky-striker-ace-zero', KAGARI: 'sky-striker-ace-kagari',
  ZEKE: 'sky-striker-ace-zeke', AZALEA: 'sky-striker-ace-azalea', LEMNIS: 'sky-striker-special-maneuver-lemnisgate',
} as const;
export const T4 = {
  raye: 'Sky Striker Ace - Raye: Special Summon which "Sky Striker Ace" monster?',
  zeroAdd: 'Sky Striker Ace = Zero: add which "Sky Striker" Spell?',
  zeroDestroy: 'Sky Striker Ace = Zero: destroy 1 card on the field?',
  engage: 'Sky Striker Mobilize - Engage!: add which "Sky Striker" card?',
  linkSend: 'Sky Striker Mobilize - Linkage!: send which card you control to the GY?',
  linkSummon: 'Sky Striker Mobilize - Linkage!: Special Summon which "Sky Striker Ace" monster?',
  widow: 'Sky Striker Mecha - Widow Anchor: target which face-up Effect Monster?',
  widowSteal: 'Sky Striker Mecha - Widow Anchor: take control of it until the End Phase?',
  rota: 'Reinforcement of the Army: add which Level 4 or lower Warrior?',
  kagari: 'Sky Striker Ace - Kagari: add which "Sky Striker" Spell from your GY?',
  zeke: 'Sky Striker Ace - Zeke: banish which face-up monster until the End Phase?',
};

const isSSA = (name: string) => name.includes('Sky Striker Ace');
const noMainMonsters = (s: GameState, p: PlayerId) => s.players[p].mmz.every((u) => u === null);
const spellsInGY = (s: GameState, p: PlayerId) => s.players[p].gy.filter((u) => cd(s, u).cardType === 'spell').length;
const ssaExtra = (s: GameState, p: PlayerId) => inZone(s, p, 'extra', (d) => isSSA(d.name) && d.monsterKind === 'link' && !['sky-striker-ace-zeke', 'sky-striker-ace-azalea', 'sky-striker-ace-camellia'].includes(d.id), true)
  .filter((u) => !(s.cards[u].cardId === M4.ZERO && summonedOnce(s, p, M4.ZERO)) && !(s.cards[u].cardId === M4.KAGARI && summonedOnce(s, p, M4.KAGARI)));
const summonedOnce = (s: GameState, p: PlayerId, id: string) => onceSS(id)(s, p, id, 'special') !== null;
const ssSpells = (d: ReturnType<typeof getCard>) => d.cardType === 'spell' && inArchetype(d.name, 'Sky Striker');

function ssToEMZ(ctx: Ctx, uid: string): boolean {
  const z = usableExtraZones(ctx.s, ctx.player);
  if (!z.length) { log(ctx.s, 'No Extra Monster Zone available'); return false; }
  return specialSummon(ctx, uid, { zone: z[0] });
}

// ---------------------------------------------------------------------------------------------- Raye / Roze
liteCard({
  cardId: M4.RAYE,
  note: 'Quick Effect: Tribute itself to Special Summon a "Sky Striker Ace" Link Monster to the Extra Monster Zone. Its GY revive is not simulated.',
  effects: [{
    id: 'm4-raye-summon', cardId: M4.RAYE, label: 'Tribute this card; Special Summon 1 "Sky Striker Ace" monster from your Extra Deck to the Extra Monster Zone', kind: 'quick', from: ['field'], opt: 'hard',
    tags: ['specialSummon'], speed: 2, phases: ['main1', 'main2'],
    condition: (s, c, p) => usableExtraZones(s, p).length > 0 && ssaExtra(s, p).length > 0 && inMonsterZone(c) && canTribute(s, p),
    rule: 'Raye is Tributed as a COST: Infinite Impermanence has nothing left to target (not under Mask of Restrict). Under the Bagooska lock the effect is negated (Raye in Defense Position). Bottomless Trap Hole / Torrential Tribute answer Zero once it is Summoned.',
    activate: (ctx) => { tribute(ctx.s, ctx.card.uid, ctx.player); },
    resolve: (ctx) => {
      const c = ssaExtra(ctx.s, ctx.player);
      if (!c.length) { log(ctx.s, 'No "Sky Striker Ace" monster can be Special Summoned'); return; }
      const u = ctx.choose<string>(T4.raye, optsOf(ctx.s, c));
      ssToEMZ(ctx, u);
    },
  }],
});
liteCard({
  cardId: M4.ROZE,
  note: 'Special Summons itself from the hand when another "Sky Striker Ace" is Summoned. Its GY effect is not simulated.',
  effects: [{
    id: 'm4-roze-summon', cardId: M4.ROZE, label: 'A "Sky Striker Ace" monster (not Roze) was Summoned: Special Summon this card from your hand', kind: 'trigger', from: ['hand'], opt: 'hard',
    tags: ['specialSummon'], speed: 1,
    trigger: (ev, _c, s) => ev.t === 'summon' && isSSA(getCard(s.cards[ev.uid].cardId).name) && s.cards[ev.uid].cardId !== M4.ROZE,
    condition: (s, _c, p) => freeMainZones(s, p).length > 0,
    resolve: (ctx) => { if (ctx.card.loc.zone === 'hand') specialSummon(ctx, ctx.card.uid, {}); },
  }],
});

// ---------------------------------------------------------------------------------------------- Spells
liteCard({
  cardId: M4.ENGAGE,
  note: 'Search + draw with 3+ Spells in the GY.',
  effects: [{
    id: 'm4-engage', cardId: M4.ENGAGE, label: 'No monsters in your Main Monster Zones: add 1 "Sky Striker" card from your Deck (not Engage!), then draw 1 with 3+ Spells in your GY', kind: 'spell', from: ['hand', 'set'], opt: 'none',
    tags: ['search', 'draw'], speed: 1,
    condition: (s, _c, p) => noMainMonsters(s, p) && inZone(s, p, 'deck', (d) => inArchetype(d.name, 'Sky Striker') && d.id !== M4.ENGAGE).length > 0,
    resolve: (ctx) => {
      const got = addFromDeck(ctx, (d) => inArchetype(d.name, 'Sky Striker') && d.id !== M4.ENGAGE, T4.engage);
      if (got && spellsInGY(ctx.s, ctx.player) >= 3) draw(ctx.s, ctx.player, 1);
    },
  }],
});
liteCard({
  cardId: M4.ROTA,
  note: 'Search.',
  effects: [{
    id: 'm4-rota', cardId: M4.ROTA, label: 'Add 1 Level 4 or lower Warrior monster from your Deck to your hand', kind: 'spell', from: ['hand', 'set'], opt: 'none', tags: ['search'], speed: 1,
    condition: (s, _c, p) => inZone(s, p, 'deck', (d) => d.cardType === 'monster' && d.monsterType === 'Warrior' && (d.level ?? 9) <= 4).length > 0,
    resolve: (ctx) => { addFromDeck(ctx, (d) => d.cardType === 'monster' && d.monsterType === 'Warrior' && (d.level ?? 9) <= 4, T4.rota); },
  }],
});
liteCard({
  cardId: M4.LINKAGE,
  note: 'Sends 1 other card you control, Special Summons a "Sky Striker Ace" to the Extra Monster Zone (+1000 ATK with LIGHT + DARK Aces). Its Extra Deck lock is not enforced.',
  effects: [{
    id: 'm4-linkage', cardId: M4.LINKAGE, label: 'No monsters in your Main Monster Zones: send 1 other card you control to the GY, and if you do, Special Summon 1 "Sky Striker Ace" monster from your Extra Deck to the Extra Monster Zone', kind: 'spell', from: ['hand', 'set'], opt: 'none',
    tags: ['specialSummon'], speed: 2,
    condition: (s, c, p) => noMainMonsters(s, p) && fieldCards(s, p).some((u) => u !== c.uid) && ssaExtra(s, p).length > 0 && (usableExtraZones(s, p).length > 0 || s.emz.some((u) => u && s.cards[u].controller === p)),
    resolve: (ctx) => {
      const s = ctx.s;
      const mine = fieldCards(s, ctx.player).filter((u) => u !== ctx.card.uid);
      if (!mine.length) return;
      const send = ctx.choose<string>(T4.linkSend, optsOf(s, mine));
      toGY(s, send, { byEffect: true, byPlayer: ctx.player });
      if (s.cards[send].loc.zone !== 'gy' && s.cards[send].loc.zone !== 'extra' && s.cards[send].loc.zone !== 'banished') return;
      const c = ssaExtra(s, ctx.player);
      if (!c.length) return;
      const u = ctx.choose<string>(T4.linkSummon, optsOf(s, c));
      if (!ssToEMZ(ctx, u)) return;
      const aces = [...s.players[ctx.player].gy, ...fieldCards(s, ctx.player)].filter((x) => isSSA(cd(s, x).name) && cd(s, x).cardType === 'monster');
      const attrs = new Set(aces.map((x) => getCard(s.cards[x].cardId).attribute));
      if (attrs.has('LIGHT') && attrs.has('DARK')) { s.cards[u].permAtkMod = (s.cards[u].permAtkMod ?? 0) + 1000; log(s, `${cd(s, u).name} gains 1000 ATK`); }
    },
  }],
});
const widowTargets = (s: GameState) => [...faceUpOf(s, 0), ...faceUpOf(s, 1)].filter((u) => isEffectMonsterNow(s, u));
liteCard({
  cardId: M4.WIDOW,
  note: 'Negates a face-up Effect Monster this turn; with 3+ Spells in the GY takes control of it until the End Phase.',
  effects: [{
    id: 'm4-widow', cardId: M4.WIDOW, label: 'No monsters in your Main Monster Zones: target 1 face-up Effect Monster; negate its effects this turn, then with 3+ Spells in your GY you can take control of it until the End Phase', kind: 'spell', from: ['hand', 'set'], opt: 'none',
    tags: ['negate'], speed: 2,
    condition: (s, _c, p) => noMainMonsters(s, p) && widowTargets(s).some((u) => s.cards[u].controller !== p),
    activate: (ctx) => { ctx.data.t = targetFrom(ctx, widowTargets(ctx.s).filter((u) => ctx.s.cards[u].controller !== ctx.player), T4.widow); },
    resolve: (ctx) => {
      const t = ctx.data.t as string; const c = ctx.s.cards[t];
      if (!c || !inMonsterZone(c) || !c.faceUp) return;
      negateCardEffects(ctx, t, 'turn');
      if (spellsInGY(ctx.s, ctx.player) >= 3 && c.controller !== ctx.player) {
        const yes = ctx.choose<boolean>(T4.widowSteal, [{ label: 'Take control until the End Phase', value: true }, { label: 'Do not', value: false }]);
        if (yes) takeControlUntilEnd(ctx, t);
      }
    },
  }],
});

// ---------------------------------------------------------------------------------------------- Links
registerSummonCondition(M4.ZERO, onceSS(M4.ZERO));
registerSummonCondition(M4.KAGARI, onceSS(M4.KAGARI));
const zeroQuickOk = (s: GameState, p: PlayerId) => inZone(s, p, 'deck', (d) => d.id === M4.RAYE || d.id === M4.ROZE).length + inZone(s, p, 'gy', (d) => d.id === M4.RAYE || d.id === M4.ROZE).length > 0;
liteCard({
  cardId: M4.ZERO,
  note: 'Search on Special Summon; Quick Effect: Tribute itself, Special Summon Raye + Roze from the Deck/GY, then destroy 1 card. "Cannot be Link Material" is not enforced.',
  link: { text: '2 "Sky Striker Ace" monsters', min: 2, max: 2, each: nameHas('Sky Striker Ace') },
  effects: [
    {
      id: 'm4-zero-add', cardId: M4.ZERO, label: 'Special Summoned: add 1 "Sky Striker" Spell from your Deck or GY', kind: 'trigger', from: ['field'], opt: 'hard', optKey: 'zero',
      tags: ['search', 'gyToHand'], speed: 1,
      trigger: (ev, c) => ev.t === 'summon' && ev.uid === c.uid,
      condition: (s, _c, p) => inZone(s, p, 'deck', ssSpells).length + inZone(s, p, 'gy', ssSpells).length > 0,
      rule: 'A search (Ash Blossom). Destroying Zero in response does not stop it. It shares Zero\'s once-per-turn with the Quick Effect: if it searched, Zero cannot use its destroy this turn.',
      resolve: (ctx) => {
        const s = ctx.s; const p = ctx.player;
        const pool = [...(s.players[p].flags.noAddFromDeck ? [] : inZone(s, p, 'deck', ssSpells, true)), ...inZone(s, p, 'gy', ssSpells, true)];
        if (!pool.length) return;
        const u = ctx.choose<string>(T4.zeroAdd, optsOf(s, pool, (x) => ({ group: s.cards[x].loc.zone === 'deck' ? 'Deck' : 'GY' })));
        if (s.cards[u].loc.zone === 'deck') addFromDeck(ctx, (d) => d.id === s.cards[u].cardId, T4.zeroAdd);
        else addFromZone(ctx, 'gy', (d) => d.id === s.cards[u].cardId, T4.zeroAdd);
      },
    },
    {
      id: 'm4-zero-quick', cardId: M4.ZERO, label: 'Tribute this card; Special Summon 1 "Sky Striker Ace - Raye" and 1 "Sky Striker Ace - Roze" from your Deck and/or GY, then you can destroy 1 card on the field', kind: 'quick', from: ['field'], opt: 'hard', optKey: 'zero',
      tags: ['specialSummon', 'ssFromDeck', 'ssFromGY', 'destroy'], speed: 2,
      condition: (s, c, p) => inMonsterZone(c) && zeroQuickOk(s, p) && canTribute(s, p),
      rule: 'Zero is Tributed as a cost (it dodges Primite Drillbeam, Book of Moon or Eldlich aimed at it); the destroy does not target ("cannot be destroyed" still protects: Eldlich after its GY return).',
      activate: (ctx) => { tribute(ctx.s, ctx.card.uid, ctx.player); },
      resolve: (ctx) => {
        const s = ctx.s; const p = ctx.player;
        for (const id of [M4.RAYE, M4.ROZE]) {
          if (!freeMainZones(s, p).length) break;
          const u = [...inZone(s, p, 'deck', (d) => d.id === id), ...inZone(s, p, 'gy', (d) => d.id === id)][0];
          if (u) specialSummon(ctx, u, {});
        }
        const all = [...fieldCards(s, other(p)), ...fieldCards(s, p)];
        if (!all.length) return;
        const pick = ctx.choose<string | null>(T4.zeroDestroy, [...optsOf(s, all, (u) => ({ group: s.cards[u].controller === p ? 'your field' : "opponent's field" })), { label: 'Do not destroy', value: null }]);
        if (pick && s.cards[pick] && isOnField(s.cards[pick])) destroyWith(ctx, pick);
      },
    },
  ],
});
liteCard({
  cardId: M4.KAGARI,
  note: 'Adds a "Sky Striker" Spell from the GY when Special Summoned; gains 100 ATK per Spell in the GY.',
  link: { text: '1 non-FIRE "Sky Striker Ace" monster', min: 1, max: 1, each: (s, u) => nameHas('Sky Striker Ace')(s, u) && attributeOf(s, u) !== 'FIRE' },
  continuous: [{ id: 'm4-kagari-atk', cardId: M4.KAGARI, where: 'monsterZone', atkMod: (s, self, t) => (t.uid === self.uid ? 100 * spellsInGY(s, self.controller) : 0) }],
  effects: [{
    id: 'm4-kagari-add', cardId: M4.KAGARI, label: 'Special Summoned: target 1 "Sky Striker" Spell in your GY; add it to your hand', kind: 'trigger', from: ['field'], opt: 'hard',
    tags: ['gyToHand'], speed: 1,
    trigger: (ev, c) => ev.t === 'summon' && ev.uid === c.uid,
    condition: (s, _c, p) => inZone(s, p, 'gy', ssSpells).length > 0,
    activate: (ctx) => { ctx.data.t = targetFrom(ctx, inZone(ctx.s, ctx.player, 'gy', ssSpells), T4.kagari); },
    resolve: (ctx) => { const t = ctx.data.t as string; if (ctx.s.cards[t]?.loc.zone === 'gy') addFromZone(ctx, 'gy', (_d, u) => u === t, T4.kagari); },
  }],
});
registerSummonCondition(M4.ZEKE, (s, p, id, kind) => (kind !== 'link' ? 'Must be Link Summoned' : onceSS(M4.ZEKE)(s, p, id, kind)));
liteCard({
  cardId: M4.ZEKE,
  note: 'Link Summoned: banish 1 face-up monster until your opponent\'s next End Phase. Its ATK/send effect is not simulated.',
  link: { text: '2 monsters, including a "Sky Striker Ace" monster', min: 2, max: 2, check: (s, u) => assign(s, u, [nameHas('Sky Striker Ace'), any]) },
  effects: [{
    id: 'm4-zeke-banish', cardId: M4.ZEKE, label: 'Link Summoned: target 1 face-up monster on the field; banish it until your opponent\'s next End Phase', kind: 'trigger', from: ['field'], opt: 'none',
    tags: ['banish'], speed: 1,
    trigger: (ev, c) => ev.t === 'summon' && ev.uid === c.uid && ev.kind === 'link',
    condition: (s, c) => [...faceUpOf(s, 0), ...faceUpOf(s, 1)].some((u) => u !== c.uid),
    activate: (ctx) => { ctx.data.t = targetFrom(ctx, [...faceUpOf(ctx.s, other(ctx.player)), ...faceUpOf(ctx.s, ctx.player).filter((u) => u !== ctx.card.uid)], T4.zeke); },
    resolve: (ctx) => {
      const s = ctx.s; const t = ctx.data.t as string; const c = s.cards[t];
      if (!c || !inMonsterZone(c) || !c.faceUp) return;
      const isMonsterCard = getCard(c.cardId).cardType === 'monster';
      banish(s, t, { byPlayer: ctx.player });
      if (s.cards[t]?.loc.zone === 'banished' && isMonsterCard) s.delayed.push({ kind: 'endPhase', action: 'lite-return-banished', uid: t, player: ctx.player, turn: s.turnPlayer === ctx.player ? s.turn + 1 : s.turn + 2 });
    },
  }],
});

export const skyStrikerIds = M4;
export const m4Helpers = { noMainMonsters, spellsInGY, isMain };

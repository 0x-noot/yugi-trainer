/**
 * Lite cards shared by several meta decks (Super Polymerization: M5/M7/M8; Sky Striker Ace - Azalea: M4/M5;
 * The Dragon that Devours the Dogma: M5/M6/M7; Hyperinvoked Aeon: M7/M8) + the delayed actions the Lite decks use.
 */
import { getCard } from '../../cards';
import type { CardData } from '../../cards/types';
import { registerDelayed } from '../../engine/effects/registry';
import { registerSummonCondition } from '../../engine/continuous';
import { targetFrom } from '../../engine/effects/helpers';
import {
  attributeOf, raceOf, isEffectMonsterNow, fieldMonsters, currentName, isOnField, faceUpMonsters, log, toGY, levelOf, other, destroy as destroyCard,
} from '../../engine/state';
import type { GameState, PlayerId } from '../../engine/types';
import {
  liteCard, top, cd, fusionPlans, chooseAndFuse, fieldCards, destroyWith, banishWith, optsOf, returnControl, returnToOwnerField, onceSS, isSpellD, pickMany,
} from './common';

// ------------------------------------------------------------------------------------------------ material matching
export type Pred = (s: GameState, uid: string) => boolean;
/** Can the materials be assigned one-to-one to the predicates (in any order)? `rest` matches every extra material. */
export function assign(s: GameState, uids: string[], preds: Pred[], rest?: Pred): boolean {
  if (!rest && uids.length !== preds.length) return false;
  if (uids.length < preds.length) return false;
  const used = new Array(uids.length).fill(false);
  const rec = (i: number): boolean => {
    if (i === preds.length) return uids.every((u, k) => used[k] || (!!rest && rest(s, u)));
    for (let k = 0; k < uids.length; k++) {
      if (used[k] || !preds[i](s, uids[k])) continue;
      used[k] = true;
      if (rec(i + 1)) return true;
      used[k] = false;
    }
    return false;
  };
  return rec(0);
}
const ALBAZ_IDS = ['fallen-of-albaz', 'fallen-of-the-white-dragon'];
/** "Fallen of Albaz" (Fallen of the White Dragon is always treated as it; Albion the Shrouded Dragon on the field/in the GY). */
export const isAlbaz: Pred = (s, u) => {
  const c = s.cards[u]; if (!c) return false;
  if (ALBAZ_IDS.includes(c.cardId)) return true;
  if (c.cardId === 'albion-the-shrouded-dragon' && (isOnField(c) || c.loc.zone === 'gy')) return true;
  return currentName(s, u) === 'Fallen of Albaz';
};
export const attrIs = (...a: string[]): Pred => (s, u) => a.includes(attributeOf(s, u) ?? '');
export const raceIs = (...r: string[]): Pred => (s, u) => r.includes(raceOf(s, u) ?? '');
export const effectMon: Pred = (s, u) => isEffectMonsterNow(s, u);
export const kindIs = (...k: string[]): Pred => (s, u) => { const c = s.cards[u]; return !c.trapMonster && k.includes(getCard(c.cardId).monsterKind ?? ''); };
export const nameHas = (x: string): Pred => (s, u) => currentName(s, u).includes(x) || getCard(s.cards[u].cardId).name.includes(x);
export const any: Pred = () => true;
export const and = (...ps: Pred[]): Pred => (s, u) => ps.every((p) => p(s, u));
export const mentionsAlbaz = (d: CardData) => !!d.materials?.includes('Fallen of Albaz') || !!d.mentions?.includes('Fallen of Albaz');

// ------------------------------------------------------------------------------------------------ Super Polymerization
export const SUPER_POLY = 'super-polymerization';
const superPool = (s: GameState) => [...fieldMonsters(s, 0), ...fieldMonsters(s, 1)].map((m) => m.uid);
export const superPlans = (s: GameState, p: PlayerId, max = 12) => fusionPlans(s, p, { pool: superPool(s), maxPlans: max });
liteCard({
  cardId: SUPER_POLY,
  note: 'Fusion Summon with monsters from either field; nobody can respond to its activation.',
  effects: [{
    id: 'lite-superpoly', cardId: SUPER_POLY, label: 'Discard 1 card; Fusion Summon 1 Fusion Monster using monsters from either field (no responses)', kind: 'spell', from: ['hand', 'set'], opt: 'none',
    tags: ['fusionSummon', 'specialSummon'], speed: 2,
    condition: (s, c, p) => s.players[p].hand.some((u) => u !== c.uid) && superPlans(s, p, 1).length > 0,
    rule: 'Neither player can activate cards or effects in response to its activation. Your monsters can be used as its Fusion Material: protection from destruction does not help.',
    activate: (ctx) => {
      const hand = ctx.s.players[ctx.player].hand.filter((u) => u !== ctx.card.uid);
      const u = ctx.choose<string>('Super Polymerization: discard 1 card (cost)', optsOf(ctx.s, hand));
      toGY(ctx.s, u, { byPlayer: ctx.player });
      log(ctx.s, `Discarded ${cd(ctx.s, u).name} (cost)`);
    },
    resolve: (ctx) => { chooseAndFuse(ctx, 'Super Polymerization: Fusion Summon', superPlans(ctx.s, ctx.player), () => 'send'); },
  }],
  continuous: [{
    id: 'lite-superpoly-lock', cardId: SUPER_POLY, where: 'spellTrapZone', unnegatable: true, label: 'Neither player can activate cards or effects in response to this card\'s activation.',
    forbidActivation: (s, self) => { const t = top(s); return t && t.uid === self.uid && t.effectId === 'lite-superpoly' ? 'Neither player can activate cards or effects in response to Super Polymerization' : null; },
  }],
});

// ------------------------------------------------------------------------------------------------ Sky Striker Ace - Azalea (M4, M5)
const AZALEA = 'sky-striker-ace-azalea';
registerSummonCondition(AZALEA, (s, p, id, kind) => (kind !== 'link' ? 'Must be Link Summoned' : onceSS(AZALEA)(s, p, id, kind)));
liteCard({
  cardId: AZALEA,
  note: 'Link Summon destroy (then it sends itself with 3 or fewer Spells in the GY); no Damage Step destroy.',
  link: { text: '2 LIGHT and/or DARK monsters', min: 2, max: 2, each: attrIs('LIGHT', 'DARK') },
  effects: [{
    id: 'lite-azalea-destroy', cardId: AZALEA, label: 'Special Summoned: target 1 card on the field; destroy it (then send this card to the GY with 3 or fewer Spells in your GY)', kind: 'trigger', from: ['field'], opt: 'none',
    tags: ['destroy'], speed: 1,
    trigger: (ev, c) => ev.t === 'summon' && ev.uid === c.uid,
    condition: (s) => fieldCards(s, 0).length + fieldCards(s, 1).length > 1,
    activate: (ctx) => { ctx.data.t = targetFrom(ctx, [...fieldCards(ctx.s, other(ctx.player)), ...fieldCards(ctx.s, ctx.player).filter((u) => u !== ctx.card.uid)], 'Sky Striker Ace - Azalea: destroy which card?'); },
    resolve: (ctx) => {
      const t = ctx.data.t as string;
      if (ctx.s.cards[t] && isOnField(ctx.s.cards[t])) destroyWith(ctx, t);
      const spells = ctx.s.players[ctx.player].gy.filter((u) => isSpellD(cd(ctx.s, u))).length;
      if (spells <= 3 && isOnField(ctx.card)) { toGY(ctx.s, ctx.card.uid, { byEffect: true, byPlayer: ctx.player }); log(ctx.s, 'Azalea sends itself to the GY (3 or fewer Spells in the GY)'); }
    },
  }],
});

// ------------------------------------------------------------------------------------------------ The Dragon that Devours the Dogma (M5, M6, M7)
liteCard({
  cardId: 'the-dragon-that-devours-the-dogma',
  note: 'Fusion body only (no immunity, no GY shuffle, no End Phase search).',
  fusion: { text: '"Fallen of Albaz" + 1 LIGHT or DARK monster + 1 Effect Monster', min: 3, max: 3, check: (s, u) => assign(s, u, [isAlbaz, attrIs('LIGHT', 'DARK'), effectMon]) },
});

// ------------------------------------------------------------------------------------------------ Hyperinvoked Aeon (M7, M8)
const AEON = 'hyperinvoked-aeon';
const diffAttrs = (s: GameState, u: string[]) => new Set(u.map((x) => attributeOf(s, x))).size === u.length;
liteCard({
  cardId: AEON,
  note: 'Fusion Summoned: banish cards from the field/GYs up to the number of materials (non-targeting). No Extra Deck banish, no Attribute change.',
  fusion: { text: '2+ Fusion Monsters with different Attributes', min: 2, max: 3, check: (s, u) => u.every((x) => kindIs('fusion')(s, x)) && diffAttrs(s, u) },
  effects: [{
    id: 'lite-aeon-banish', cardId: AEON, label: 'Fusion Summoned: banish cards from the field and/or GYs, up to the number of materials used', kind: 'trigger', from: ['field'], opt: 'hard',
    tags: ['banish', 'banishFromGY'], speed: 1,
    trigger: (ev, c) => ev.t === 'summon' && ev.uid === c.uid && ev.kind === 'fusion',
    rule: 'Non-targeting banish of face-down cards too. It is a separate trigger: Magical Meltdown does not protect it.',
    resolve: (ctx) => {
      const s = ctx.s; const n = Math.max(1, ctx.card.summonMaterials?.length ?? 2);
      const opp = other(ctx.player);
      const pool = [...fieldCards(s, opp), ...s.players[opp].gy, ...s.players[ctx.player].gy];
      if (!pool.length) return;
      const picks = pickMany(ctx, `Hyperinvoked Aeon: banish up to ${n} card(s)`, optsOf(s, pool, (u) => ({ group: isOnField(s.cards[u]) ? 'field' : 'GY' })), 0, Math.min(n, pool.length));
      for (const u of picks) banishWith(ctx, u);
    },
  }],
});

// ------------------------------------------------------------------------------------------------ delayed actions
registerDelayed('lite-return-control', (s, d) => returnControl(s, d.uid));
registerDelayed('lite-return-banished', (s, d) => returnToOwnerField(s, d.uid));
/** Mirrorjade's float: "destroy all monsters your opponent controls during the End Phase of this turn". */
registerDelayed('lite-destroy-all-opp-monsters', (s, d) => {
  const opp = other(d.player ?? 1);
  for (const m of fieldMonsters(s, opp)) destroyCard(s, m.uid, 'effect', { src: { player: d.player ?? 1, activated: true, targets: false } });
  log(s, 'End Phase: all monsters the opponent controls are destroyed (Mirrorjade)');
});

export { levelOf, faceUpMonsters };

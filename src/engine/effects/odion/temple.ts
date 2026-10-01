/**
 * "Temple of the Kings" family: Treasures of the Kings, Temple of the Kings, The Man with the Mark, Verdict of Anubis,
 * Anubis the Last Judge, Merciless Scorpion of Serket, Rainbow Bridge Bifrost.
 * Texts: src/cards/cardData.ts (official). Every clause below quotes the part of the text it implements.
 */
import { getCard, inArchetype, mentions } from '../../../cards';
import { register, setSupport, IllegalChoice, type EffectDef } from '../types';
import { registerContinuous } from '../../continuous';
import { registerProcedure } from '../../summon';
import { addFromDeck, setFromDeck, targetFrom, opts, listCards, hasTarget, destroyBy, hasTrapInGY, setCardsControlled, uniqueByCard } from '../helpers';
import { negateAndDestroy } from '../generic/counters';
import { rememberTarget, sameTarget } from '../generic/handtraps';
import {
  log, other, controlsNamed, spellTrapsControlled, fieldMonsters, originalAtk, inflictDamage, currentName, inMonsterZone, toDeck, banish, toGY,
  isOnField, allFieldCards, hoptKey, toHand,
} from '../../state';
import type { GameState, PlayerId } from '../../types';

export const TEMPLE = 'Temple of the Kings';
const templeFilter = (d: { name: string; cardType: string; mentions?: string[] }) => d.name === TEMPLE || (d.cardType !== 'monster' && !!d.mentions?.includes(TEMPLE));

// ---------------------------------------------------------------- Treasures of the Kings (Field Spell)
const treasures: EffectDef[] = [
  {
    id: 'treasures-activate', cardId: 'treasures-of-the-kings', label: 'Activate: you can Set 1 "Apophis" Trap from your Deck', kind: 'spell', from: ['hand', 'set'], opt: 'none', oncePerTurnCard: true, tags: ['setFromDeck'], speed: 1,
    rule: '"When this card is activated: You can Set 1 Apophis Trap from your Deck." Setting is not adding: Ash Blossom and Dominus Purge cannot negate it. Only 1 Treasures of the Kings can be activated per turn.',
    resolve: (ctx) => { setFromDeck(ctx, (d) => d.cardType === 'trap' && inArchetype(d.name, 'Apophis'), 'Set 1 "Apophis" Trap from your Deck', { optional: true }); },
  },
  {
    id: 'treasures-search', cardId: 'treasures-of-the-kings', label: 'You have 2+ Set cards or a Trap in your GY: add 1 monster that mentions "Temple of the Kings" from your Deck', kind: 'ignition', from: ['field'], opt: 'soft', tags: ['search'], speed: 1,
    condition: (s, c, p) => c.loc.zone === 'field' && (setCardsControlled(s, p).length >= 2 || hasTrapInGY(s, p)) && s.players[p].deck.some((u) => { const d = getCard(s.cards[u].cardId); return d.cardType === 'monster' && mentions(d, TEMPLE); }),
    rule: '"Once per turn, if you have 2 or more Set cards on your field, or a Trap in your GY": count face-down Spells/Traps and face-down monsters. Usually fetches The Man with the Mark.',
    resolve: (ctx) => { addFromDeck(ctx, (d) => d.cardType === 'monster' && mentions(d, TEMPLE), 'Add 1 monster that mentions "Temple of the Kings"'); },
  },
];
registerContinuous([{ id: 'treasures-name', cardId: 'treasures-of-the-kings', where: 'fieldZone', label: 'This card\'s name becomes "Temple of the Kings" while in the Field Zone', nameOf: () => TEMPLE }]);

// ---------------------------------------------------------------- Temple of the Kings (Continuous Spell)
const templeActivate: EffectDef = {
  id: 'temple-activate', cardId: 'temple-of-the-kings', label: 'Activate (Continuous Spell): once per turn you can activate 1 Trap Card the turn it was Set', kind: 'spell', from: ['hand', 'set'], opt: 'none', tags: [], speed: 1,
  resolve: (ctx) => { log(ctx.s, 'Temple of the Kings: you can activate 1 Trap Card the turn it was Set (once per turn)'); },
};
registerContinuous([{
  id: 'temple-set-turn', cardId: 'temple-of-the-kings', where: 'spellTrapZone', label: 'You can activate 1 Trap Card the turn it was Set (once per turn)',
  allowSetTurnActivation: (s, self, player, trap) => self.controller === player && trap.controller === player && !s.players[player].hopt.includes(hoptKey(TEMPLE, 'temple-set-turn')),
  consumeSetTurnActivation: (s, _self, player) => { s.players[player].hopt.push(hoptKey(TEMPLE, 'temple-set-turn')); },
}]);

// ---------------------------------------------------------------- The Man with the Mark
const manWithMark: EffectDef = {
  id: 'man-with-mark-take', cardId: 'the-man-with-the-mark', label: 'Normal/Special Summoned: take "Temple of the Kings" or a Spell/Trap that mentions it from your Deck; add it to your hand or send it to the GY', kind: 'trigger', from: ['field'], opt: 'hard', tags: ['search', 'sendDeckToGY'], speed: 1,
  trigger: (ev, c) => ev.t === 'summon' && ev.uid === c.uid,
  rule: 'The effect INCLUDES adding from the Deck, so Ash Blossom and Dominus Purge can negate it even if you plan to send the card to the GY.',
  resolve: (ctx) => {
    const s = ctx.s;
    const cands = uniqueByCard(s, listCards(s, ctx.player, 'deck', (d) => templeFilter(d)));
    if (!cands.length) { log(s, 'No "Temple of the Kings" card in the Deck'); return; }
    const u = ctx.choose<string>('Take "Temple of the Kings" or a Spell/Trap that mentions it', opts(s, cands));
    const canAdd = !s.players[ctx.player].flags.noAddFromDeck;
    const where = ctx.choose<string>(`${getCard(s.cards[u].cardId).name}: add it to your hand or send it to the GY?`, [...(canAdd ? [{ label: 'Add it to your hand', value: 'hand' }] : []), { label: 'Send it to the GY', value: 'gy' }]);
    if (where === 'hand') { toHand(s, u); log(s, `Added ${getCard(s.cards[u].cardId).name} to the hand`); }
    else { toGY(s, u, { byEffect: true, effectCard: ctx.card.uid, byPlayer: ctx.player }); log(s, `Sent ${getCard(s.cards[u].cardId).name} from the Deck to the GY`); }
  },
};
registerContinuous([{
  id: 'man-with-mark-protect', cardId: 'the-man-with-the-mark', where: 'monsterZone',
  label: 'While you control "Temple of the Kings": this card and your "Apophis" monsters cannot be destroyed by battle or card effects; your "Temple of the Kings" cannot be destroyed by card effects',
  active: (s, self) => controlsNamed(s, self.controller, TEMPLE),
  cannotBeDestroyed: (s, self, t, by) => {
    if (t.controller !== self.controller) return false;
    if (t.uid === self.uid) return true;
    if (inMonsterZone(t) && inArchetype(currentName(s, t.uid), 'Apophis')) return true;
    return by === 'effect' && t.faceUp && isOnField(t) && currentName(s, t.uid) === TEMPLE;
  },
}]);

// ---------------------------------------------------------------- Verdict of Anubis (Counter Trap)
const otherSpellTraps = (s: GameState, p: PlayerId, self: string) => spellTrapsControlled(s, p).filter((c) => c.uid !== self).length;
const verdict: EffectDef = {
  id: 'verdict-of-anubis', cardId: 'verdict-of-anubis', label: 'Opponent activates a Spell/Trap Card while you control 3+ other Spells/Traps: negate + destroy it; with Temple, destroy all their monsters and burn half their original ATK', kind: 'trap', from: ['set'], opt: 'none', oncePerTurnCard: true, tags: ['negate', 'destroy', 'burn'], speed: 3,
  condition: (s, c, p) => { const l = s.chain[s.chain.length - 1]; return !!l && !l.negated && l.controller !== p && l.cardActivation && l.cardType !== 'monster' && otherSpellTraps(s, p, c.uid) >= 3; },
  rule: '"3 or more OTHER Spells/Traps": Set cards, your Field Spell and Trap Monsters (Apophis is still a Trap) all count. It answers a Spell/Trap CARD activation (their Ritual Spell, Harpie\'s Feather Duster), not effects of cards already face-up. The burn is half the ORIGINAL ATK of the monsters actually destroyed.',
  activate: (ctx) => { ctx.data.linkId = ctx.s.chain[ctx.s.chain.length - 1].id; },
  resolve: (ctx) => {
    const s = ctx.s;
    const l = s.chain.find((x) => x.id === ctx.data.linkId);
    if (!l) return;
    const destroyed = negateAndDestroy(ctx, l.id, 'Verdict of Anubis');
    // "…and if you do, destroy that card, then …": the rest only happens if that card was destroyed (judge call noted in RULES_SCOPE.md).
    if (!destroyed) { log(s, 'Verdict of Anubis: the card was not destroyed, so the rest of the effect does not apply'); return; }
    if (!controlsNamed(s, ctx.player, TEMPLE)) { log(s, 'You do not control "Temple of the Kings": no board wipe'); return; }
    const opp = other(ctx.player);
    if (!fieldMonsters(s, opp).length) return;
    const go = ctx.choose<boolean>('You control "Temple of the Kings": destroy as many monsters your opponent controls as possible?', [{ label: 'Yes: destroy them and burn half their original ATK', value: true }, { label: 'No', value: false }]);
    if (!go) return;
    let total = 0;
    for (const m of fieldMonsters(s, opp).slice()) { const atk = originalAtk(s, m.uid); if (destroyBy(ctx, m.uid)) total += atk; }
    const dmg = Math.floor(total / 2);
    if (dmg > 0) inflictDamage(s, opp, dmg, 'Verdict of Anubis');
    log(s, `Verdict of Anubis: ${dmg} damage (half of ${total} original ATK)`);
  },
};

// ---------------------------------------------------------------- Anubis the Last Judge
const anubisPool = (s: GameState, p: PlayerId) => s.players[p].gy.filter((u) => { const d = getCard(s.cards[u].cardId); return d.name === TEMPLE || d.cardType === 'trap'; });
const distinctNames = (s: GameState, uids: string[]) => new Set(uids.map((u) => getCard(s.cards[u].cardId).name)).size;
registerProcedure([{
  id: 'anubis-summon', cardId: 'anubis-the-last-judge', label: 'Special Summon by placing 2 of your 3+ "Temple of the Kings"/Traps with different names on the bottom of the Deck', from: ['hand', 'gy'], kind: 'special',
  condition: (s, p) => distinctNames(s, anubisPool(s, p)) >= 3 && s.players[p].mmz.includes(null),
  perform: (ctx) => {
    const pool = uniqueByCard(ctx.s, anubisPool(ctx.s, ctx.player));
    const picks = ctx.chooseMany<string>('Place 2 of them on the bottom of the Deck', opts(ctx.s, pool), 2, 2);
    for (const u of picks) toDeck(ctx.s, u, false);
    return {};
  },
}]);
const anubis: EffectDef[] = [
  {
    id: 'anubis-search', cardId: 'anubis-the-last-judge', label: 'Send this card from your hand to the GY: add 1 "The Man with the Mark" from your Deck', kind: 'ignition', from: ['hand'], opt: 'hard', tags: ['search'], speed: 1,
    condition: (s, _c, p) => s.players[p].deck.some((u) => s.cards[u].cardId === 'the-man-with-the-mark'),
    activate: (ctx) => { toGY(ctx.s, ctx.card.uid, { byPlayer: ctx.player }); },
    resolve: (ctx) => { addFromDeck(ctx, (d) => d.name === 'The Man with the Mark', 'Add "The Man with the Mark"'); },
  },
  {
    id: 'anubis-destroy', cardId: 'anubis-the-last-judge', label: 'A Spell/Trap you control is destroyed by card effect: destroy 1 card your opponent controls', kind: 'trigger', from: ['field'], opt: 'hard', tags: ['destroy'], speed: 1,
    trigger: (ev, c, s) => ev.t === 'destroy' && ev.by === 'effect' && ev.player === c.controller && !!s.cards[ev.uid] && getCard(s.cards[ev.uid].cardId).cardType !== 'monster',
    condition: (s, c, p) => hasTarget(s, p, c.uid, allFieldCards(s, other(p)).map((x) => x.uid)),
    activate: (ctx) => { const t = targetFrom(ctx, allFieldCards(ctx.s, other(ctx.player)).map((x) => x.uid), 'Target 1 card your opponent controls'); rememberTarget(ctx, t); ctx.data.target = t; },
    resolve: (ctx) => { const t = ctx.data.target as string; if (sameTarget(ctx, t)) destroyBy(ctx, t); },
  },
];

// ---------------------------------------------------------------- Merciless Scorpion of Serket
const serketCost = (s: GameState, p: PlayerId) => [...s.players[p].hand, ...s.players[p].deck].filter((u) => { const d = getCard(s.cards[u].cardId); return d.cardType === 'monster' && (d.level ?? 0) >= 10; });
registerProcedure([{
  id: 'serket-summon', cardId: 'merciless-scorpion-of-serket', label: 'Special Summon by banishing 1 Level 10+ monster from your hand or Deck (while you control "Temple of the Kings")', from: ['hand'], kind: 'special', oncePerTurn: true,
  condition: (s, p) => controlsNamed(s, p, TEMPLE) && serketCost(s, p).length > 0 && s.players[p].mmz.includes(null),
  perform: (ctx) => { const u = ctx.choose<string>('Banish 1 Level 10 or higher monster from your hand or Deck', opts(ctx.s, uniqueByCard(ctx.s, serketCost(ctx.s, ctx.player)), (x) => ({ group: ctx.s.cards[x].loc.zone }))); banish(ctx.s, u, { byPlayer: ctx.player }); return {}; },
}]);
const serket: EffectDef[] = [
  {
    id: 'serket-search', cardId: 'merciless-scorpion-of-serket', label: 'Your Main Phase: add "Temple of the Kings" or a Spell that mentions it from your Deck', kind: 'ignition', from: ['field'], opt: 'soft', tags: ['search'], speed: 1,
    condition: (s, _c, p) => s.players[p].deck.some((u) => { const d = getCard(s.cards[u].cardId); return d.name === TEMPLE || (d.cardType === 'spell' && mentions(d, TEMPLE)); }),
    resolve: (ctx) => { addFromDeck(ctx, (d) => d.name === TEMPLE || (d.cardType === 'spell' && mentions(d, TEMPLE)), 'Add "Temple of the Kings" or a Spell that mentions it'); },
  },
  {
    id: 'serket-battle', cardId: 'merciless-scorpion-of-serket', label: 'Start of the Damage Step, battling an opponent\'s monster: destroy it; this card gains half its original ATK', kind: 'trigger', from: ['field'], opt: 'none', tags: ['destroy'], speed: 1,
    trigger: (ev, c, s) => ev.t === 'damageStep' && !!ev.target && (ev.attacker === c.uid || ev.target === c.uid) && s.cards[ev.attacker === c.uid ? ev.target : ev.attacker]?.controller !== c.controller,
    activate: (ctx) => {
      const ev = ctx.batch.find((e) => e.t === 'damageStep') as { attacker: string; target: string } | undefined;
      if (ev) ctx.data.foe = ev.attacker === ctx.card.uid ? ev.target : ev.attacker;
    },
    resolve: (ctx) => {
      const foe = ctx.data.foe as string | undefined;
      if (!foe || !ctx.s.cards[foe] || !inMonsterZone(ctx.s.cards[foe])) return;
      const atk = originalAtk(ctx.s, foe);
      if (destroyBy(ctx, foe) && inMonsterZone(ctx.card)) { ctx.card.permAtkMod = (ctx.card.permAtkMod ?? 0) + Math.floor(atk / 2); log(ctx.s, `Serket gains ${Math.floor(atk / 2)} ATK`); }
    },
  },
];

// ---------------------------------------------------------------- Rainbow Bridge Bifrost
const bifrostCost = (s: GameState, p: PlayerId) => s.players[p].extra.filter((u) => { const c = s.cards[u]; const d = getCard(c.cardId); return !c.faceUp && d.cardType === 'monster' && (d.level ?? 0) >= 10 && d.monsterKind !== 'xyz' && d.monsterKind !== 'link'; });
const bifrost: EffectDef = {
  id: 'bifrost', cardId: 'rainbow-bridge-bifrost', label: 'Banish 3 Level 10+ monsters from your Extra Deck (incl. a LIGHT Synchro): add 1 Field Spell from your Deck', kind: 'spell', from: ['hand', 'set'], opt: 'none', oncePerTurnCard: true, tags: ['search'], speed: 1,
  condition: (s, _c, p) => { const pool = bifrostCost(s, p); return pool.length >= 3 && pool.some((u) => { const d = getCard(s.cards[u].cardId); return d.monsterKind === 'synchro' && d.attribute === 'LIGHT'; }); },
  activate: (ctx) => {
    const pool = bifrostCost(ctx.s, ctx.player);
    const picks = ctx.chooseMany<string>('Banish 3 Level 10 or higher monsters from your Extra Deck, including a LIGHT Synchro Monster', opts(ctx.s, pool), 3, 3);
    if (!picks.some((u) => { const d = getCard(ctx.s.cards[u].cardId); return d.monsterKind === 'synchro' && d.attribute === 'LIGHT'; })) throw new IllegalChoice('Include a LIGHT Synchro Monster');
    for (const u of picks) banish(ctx.s, u, { byPlayer: ctx.player });
  },
  resolve: (ctx) => { addFromDeck(ctx, (d) => d.cardType === 'spell' && d.spellKind === 'field', 'Add 1 Field Spell from your Deck'); },
};

register([...treasures, templeActivate, manWithMark, verdict, ...anubis, ...serket, bifrost]);
setSupport('treasures-of-the-kings', 'full');
setSupport('temple-of-the-kings', 'partial', 'Its first effect (activate 1 Trap the turn it was Set) is implemented; the "send Mystical Beast of Serket + this card" effect is not (that card is not in any list).');
setSupport('the-man-with-the-mark', 'full');
setSupport('verdict-of-anubis', 'full');
setSupport('anubis-the-last-judge', 'partial', 'Summon procedure and both effects implemented; the "must first be Special Summoned" revival restriction is not enforced.');
setSupport('merciless-scorpion-of-serket', 'partial', 'Summon procedure and both effects implemented; the "must first be Special Summoned" revival restriction is not enforced.');
setSupport('rainbow-bridge-bifrost', 'full');

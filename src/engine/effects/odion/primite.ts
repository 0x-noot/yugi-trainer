/** The Primite engine: Primite Dragon Ether Beryl, Primite Drillbeam, Primite Lordly Lode (+ Normal Monsters). */
import { getCard, inArchetype } from '../../../cards';
import { register, setSupport, type EffectDef } from '../types';
import { registerContinuous } from '../../continuous';
import { setFromDeck, sendFromDeckToGY, targetFrom, opts, hasTarget, canAffect, setCard, reveal, faceUpCardsOnField } from '../helpers';
import { rememberTarget, sameTarget } from '../generic/handtraps';
import {
  log, toGY, toHand, banish, faceUpMonsters, fieldMonsters, isNormalMonsterNow, levelOf, currentName, isTokenCard, emit, hoptKey, inMonsterZone, freeSpellTrapZones,
} from '../../state';
import { specialSummon } from '../../commands';
import type { GameState, PlayerId } from '../../types';

const isPrimiteMonsterOnField = (s: GameState, uid: string) => inArchetype(currentName(s, uid), 'Primite') && inMonsterZone(s.cards[uid]);
const controlsNormal = (s: GameState, p: PlayerId) => faceUpMonsters(s, p).some((m) => isNormalMonsterNow(s, m.uid));

// ---------------------------------------------------------------- Primite Dragon Ether Beryl
const beryl: EffectDef[] = [
  {
    id: 'beryl-set', cardId: 'primite-dragon-ether-beryl', label: 'Normal Summoned: Set 1 "Primite" Spell/Trap from your Deck', kind: 'trigger', from: ['field'], opt: 'none', tags: ['setFromDeck'], speed: 1,
    trigger: (ev, c) => ev.t === 'summon' && ev.uid === c.uid && (ev.kind === 'normal' || ev.kind === 'tribute'),
    condition: (s, _c, p) => freeSpellTrapZones(s, p) > 0,
    rule: 'Setting is not adding: Ash Blossom cannot negate it. A Set Quick-Play Spell (Drillbeam) cannot be activated the turn it was Set.',
    resolve: (ctx) => { setFromDeck(ctx, (d) => d.cardType !== 'monster' && inArchetype(d.name, 'Primite'), 'Set 1 "Primite" Spell/Trap from your Deck'); },
  },
  {
    id: 'beryl-tribute', cardId: 'primite-dragon-ether-beryl', label: 'Tribute this card: send 1 Normal Monster from your Deck to the GY', kind: 'ignition', from: ['field'], opt: 'hard', tags: ['sendDeckToGY'], speed: 1,
    condition: (s, _c, p) => s.players[p].deck.some((u) => { const d = getCard(s.cards[u].cardId); return d.cardType === 'monster' && d.monsterKind === 'normal'; }),
    activate: (ctx) => { toGY(ctx.s, ctx.card.uid, { asMaterial: 'tribute', byPlayer: ctx.player }); },
    resolve: (ctx) => { sendFromDeckToGY(ctx, (d) => d.cardType === 'monster' && d.monsterKind === 'normal', 'Send 1 Normal Monster from your Deck to the GY', true); },
  },
  {
    id: 'beryl-return', cardId: 'primite-dragon-ether-beryl', label: 'Your Standby Phase, with a Normal Monster in your field or GY: add this card from the GY to your hand', kind: 'trigger', from: ['gy'], opt: 'hard', tags: ['gyToHand'], speed: 1,
    trigger: (ev, c) => ev.t === 'phase' && ev.phase === 'standby' && ev.turnPlayer === c.owner,
    condition: (s, _c, p) => controlsNormal(s, p) || s.players[p].gy.some((u) => { const d = getCard(s.cards[u].cardId); return d.cardType === 'monster' && d.monsterKind === 'normal'; }),
    resolve: (ctx) => { if (ctx.card.loc.zone === 'gy') { toHand(ctx.s, ctx.card.uid); log(ctx.s, 'Primite Dragon Ether Beryl returns to the hand'); } },
  },
];

// ---------------------------------------------------------------- Primite Drillbeam
const revealable = (s: GameState, p: PlayerId, self: string) => s.players[p].hand.filter((u) => { if (u === self) return false; const d = getCard(s.cards[u].cardId); return d.name !== 'Primite Drillbeam' && (inArchetype(d.name, 'Primite') || (d.cardType === 'monster' && d.monsterKind === 'normal')); });
const freeDrill = (s: GameState, p: PlayerId) => fieldMonsters(s, p).some((m) => m.faceUp && (isNormalMonsterNow(s, m.uid) || (isPrimiteMonsterOnField(s, m.uid) && levelOf(s, m.uid) >= 5 && !isTokenCard(s, m.uid))));
const drillTargets = (s: GameState, self: string) => faceUpCardsOnField(s).filter((u) => u !== self);
const drillbeam: EffectDef[] = [
  {
    id: 'drillbeam-activate', cardId: 'primite-drillbeam', label: 'Reveal a "Primite" card or Normal Monster (free if you control a Normal Monster): negate the effects of 1 face-up card and banish it', kind: 'spell', from: ['hand', 'set'], opt: 'hard', tags: ['negate', 'banish'], speed: 2,
    condition: (s, c, p) => (freeDrill(s, p) || revealable(s, p, c.uid).length > 0) && hasTarget(s, p, c.uid, drillTargets(s, c.uid)),
    rule: 'It TARGETS, so it hits monsters that are "unaffected unless targeted" (Black Luster Soldier, Magician of Dark Chaos). Your Apophis Trap Monsters are Normal Monsters: with one on the field you reveal nothing.',
    activate: (ctx) => {
      if (!freeDrill(ctx.s, ctx.player)) {
        const r = ctx.choose<string>('Reveal 1 "Primite" card or 1 Normal Monster in your hand', opts(ctx.s, revealable(ctx.s, ctx.player, ctx.card.uid)));
        reveal(ctx, [r]);
      }
      const t = targetFrom(ctx, drillTargets(ctx.s, ctx.card.uid), 'Target 1 face-up card on the field');
      rememberTarget(ctx, t); ctx.data.target = t;
    },
    resolve: (ctx) => {
      const t = ctx.data.target as string;
      const c = ctx.s.cards[t];
      if (!sameTarget(ctx, t) || !c.faceUp) { log(ctx.s, 'Primite Drillbeam: the target is gone'); return; }
      if (!canAffect(ctx, t, true)) { log(ctx.s, `${currentName(ctx.s, t)} is unaffected`); return; }
      c.negated = 'field';
      emit(ctx.s, { t: 'negateCard', uid: t, by: 'Primite Drillbeam' });
      if (banish(ctx.s, t, { byPlayer: ctx.player })) log(ctx.s, `Primite Drillbeam negates and banishes ${getCard(c.cardId).name}`);
      else log(ctx.s, `Primite Drillbeam negates ${getCard(c.cardId).name}; it stays on the field (it cannot be banished)`);
    },
  },
  {
    id: 'drillbeam-set', cardId: 'primite-drillbeam', label: 'Your Main Phase, controlling a "Primite" monster: Set this card from your GY', kind: 'ignition', from: ['gy'], opt: 'hard', tags: [], speed: 1,
    condition: (s, _c, p) => freeSpellTrapZones(s, p) > 0 && fieldMonsters(s, p).some((m) => m.faceUp && isPrimiteMonsterOnField(s, m.uid)),
    resolve: (ctx) => { if (ctx.card.loc.zone === 'gy') setCard(ctx, ctx.card.uid); },
  },
];

// ---------------------------------------------------------------- Primite Lordly Lode
const LODE_SEARCH = hoptKey('Primite Lordly Lode', 'lode-search');
const normalNamesAvailable = (s: GameState, p: PlayerId) => [...new Set([...s.players[p].hand, ...s.players[p].deck, ...s.players[p].gy].filter((u) => { const d = getCard(s.cards[u].cardId); return d.cardType === 'monster' && d.monsterKind === 'normal'; }).map((u) => getCard(s.cards[u].cardId).name))].sort();
const lode: EffectDef[] = [
  {
    id: 'lode-activate', cardId: 'primite-lordly-lode', label: 'Activate: add 1 "Primite" card from your Deck (once per turn)', kind: 'spell', from: ['hand', 'set'], opt: 'none', tags: (ctx) => (ctx.data.search ? ['search'] : []), speed: 1,
    condition: (s, _c, p) => !s.players[p].hopt.includes(LODE_SEARCH) && !s.players[p].flags.noAddFromDeck && s.players[p].deck.some(u => inArchetype(getCard(s.cards[u].cardId).name, 'Primite') && s.cards[u].cardId !== 'primite-lordly-lode'),
    rule: 'The activation search is mandatory and once per turn. Ash can negate the effect while the Continuous Spell stays on the field.',
    activate: (ctx) => { const p = ctx.s.players[ctx.player]; if (!p.hopt.includes(LODE_SEARCH)) { p.hopt.push(LODE_SEARCH); ctx.data.search = true; } },
    resolve: (ctx) => {
      if (!ctx.data.search) return;
      const s = ctx.s;
      if (s.players[ctx.player].flags.noAddFromDeck) { log(s, 'Cannot add from the Deck (Droll & Lock Bird)'); return; }
      const cands = s.players[ctx.player].deck.filter((u) => { const d = getCard(s.cards[u].cardId); return inArchetype(d.name, 'Primite') && d.name !== 'Primite Lordly Lode'; });
      if (!cands.length) { log(s, 'No other "Primite" card in the Deck'); return; }
      const seen = new Set<string>(); const uniq = cands.filter((u) => { const id = s.cards[u].cardId; if (seen.has(id)) return false; seen.add(id); return true; });
      const u = ctx.choose<string>('Add 1 "Primite" card from your Deck', opts(s, uniq));
      toHand(s, u); log(s, `Added ${getCard(s.cards[u].cardId).name} from the Deck to the hand`);
    },
  },
  {
    id: 'lode-summon', cardId: 'primite-lordly-lode', label: 'Declare a Normal Monster name; Special Summon 1 from your hand, Deck or GY in Defense Position (no further effects of Special Summoned monsters on the field this turn)', kind: 'ignition', from: ['field'], opt: 'hard', tags: ['specialSummon', 'ssFromDeck', 'ssFromGY'], speed: 1,
    condition: (s, _c, p) => normalNamesAvailable(s, p).length > 0 && s.players[p].mmz.includes(null),
    rule: '"also you cannot activate the effects of Special Summoned monsters on the field this turn" applies to YOUR Special Summoned monsters (incl. Divine Serpent Apophis) after this effect resolves, even if no monster was Summoned. Earlier activations do not prevent using Lode. If this effect is negated, the restriction is not applied.',
    activate: (ctx) => { ctx.data.name = ctx.choose<string>('Declare 1 Normal Monster Card name', normalNamesAvailable(ctx.s, ctx.player).map((n) => ({ label: n, value: n }))); },
    resolve: (ctx) => {
      const s = ctx.s; const p = s.players[ctx.player];
      p.flags.noSpecialSummonedFieldEffectsTurn = s.turn;
      const name = ctx.data.name as string;
      const cands = [...p.hand, ...p.deck, ...p.gy].filter((u) => getCard(s.cards[u].cardId).name === name);
      if (!cands.length) { log(s, `No "${name}" to Special Summon`); return; }
      const seenZ = new Set<string>(); const uniq = cands.filter((u) => { const z = s.cards[u].loc.zone; if (seenZ.has(z)) return false; seenZ.add(z); return true; });
      const u = uniq.length === 1 ? uniq[0] : ctx.choose<string>(`Special Summon "${name}" from`, opts(s, uniq, (x) => ({ group: s.cards[x].loc.zone, label: `${name} (${s.cards[x].loc.zone})` })));
      specialSummon(ctx, u, { position: 'defense' });
    },
  },
];
registerContinuous([{
  id: 'lode-atk', cardId: 'primite-lordly-lode', where: 'spellTrapZone', label: 'Your Normal Monsters and "Primite" monsters gain 300 ATK for each Normal Monster with a different name in your GY',
  atkMod: (s, self, t) => {
    if (t.controller !== self.controller) return 0;
    if (!isNormalMonsterNow(s, t.uid) && !inArchetype(currentName(s, t.uid), 'Primite')) return 0;
    const names = new Set(s.players[self.controller].gy.filter((u) => { const d = getCard(s.cards[u].cardId); return d.cardType === 'monster' && d.monsterKind === 'normal'; }).map((u) => getCard(s.cards[u].cardId).name));
    return 300 * names.size;
  },
}]);

register([...beryl, ...drillbeam, ...lode]);
setSupport('primite-dragon-ether-beryl', 'full');
setSupport('primite-drillbeam', 'full');
setSupport('primite-lordly-lode', 'full', 'Declaring a name is limited to Normal Monsters you actually have in your hand, Deck or GY (declaring anything else does nothing).');
setSupport('angel-trumpeter', 'full', 'Normal Tuner Monster (no effect).');
setSupport('gemini-elf', 'full', 'Normal Monster (no effect).');

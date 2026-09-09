import '../effects';
import { scenario } from '../scenario';
import { nameOf, currentAtk } from '../state';
import type { Check } from './index';
import { start, play, names, fieldNames, expectHand, expectEq, expectTrue, expectContains, expectNotContains } from './harness';
import { GOLD_LEO_COMBO, goldLeoStart } from '../../tutorials/goldLeoCombo';

/** Official Konami 2026 Legendary ARC-V Decks Lunalight guide: the Gold Leo one-card combo (docs/SOURCES.md S4). */
export const comboChecks: Check[] = [
  {
    id: 'combo-gold-leo-29', name: 'Gold Leo one-card combo — official 29 steps end with 2 Liger Dancer + S:P + Cross-Sheep + both scales', group: 'Official combo', source: 'S4',
    run: () => {
      let p = start(scenario({ me: { hand: ['lunalight-gold-leo'] }, seed: 3 }));
      p = play(p, 'Normal Summon Lunalight Gold Leo');
      p = play(p, 'Lunalight Gold Leo: Search', 'Lunalight Yellow Marten', 'Lunalight Yellow Marten');
      p = play(p, 'Lunalight Yellow Marten: Sent to GY', 'Lunalight Masquerade');
      expectHand(p.s, 'Lunalight Masquerade');
      p = play(p, 'Lunalight Masquerade: Activate');
      p = play(p, 'Lunalight Masquerade: Main Phase', 'Lunalight Silver Hound');
      p = play(p, 'Lunalight Silver Hound: Sent to GY', 'Lunalight Kaleido Chick', /Main Monster Zone 2/);
      expectContains(fieldNames(p.s), 'Lunalight Kaleido Chick');
      p = play(p, 'Lunalight Kaleido Chick: Send', 'Lunalight Tiger [Deck]');
      p = play(p, 'Lunalight Gold Leo: Return', 'Lunalight Tiger');
      expectHand(p.s, 'Lunalight Tiger');
      expectEq(p.s.players[0].flags.extraDeckLunalightOnly.length, 1, 'Silver Hound lock active');
      p = play(p, 'Lunalight Yellow Marten: Return', 'Lunalight Kaleido Chick', /Main Monster Zone 2/);
      expectHand(p.s, 'Lunalight Tiger', 'Lunalight Kaleido Chick');
      p = play(p, /Xyz Summon Brotherhood of the Fire Fist - Tiger King/, /Main Monster Zone 1/);
      const tk = p.s.players[0].mmz.findIndex((u) => u && nameOf(p.s, u).includes('Tiger King'));
      expectTrue(tk >= 0 && tk !== 2, 'Tiger King not in the center zone');
      p = play(p, 'Tiger King: Xyz Summoned', 'Fire Formation - Tenki');
      p = play(p, 'Fire Formation - Tenki: Activate', 'Lunalight Black Sheep');
      p = play(p, 'Lunalight Black Sheep: Discard', 'Add 1 "Polymerization" from your Deck to your hand', 'Polymerization');
      expectHand(p.s, 'Lunalight Tiger', 'Lunalight Kaleido Chick', 'Polymerization');
      p = play(p, 'Place Lunalight Tiger in a Pendulum Zone', 'Right Pendulum Zone');
      p = play(p, 'Lunalight Tiger: Pendulum', 'Lunalight Black Sheep', /Main Monster Zone 3/);
      p = play(p, 'Polymerization: Fusion Summon', 'Lunalight Perfume Dancer', ['Lunalight Kaleido Chick [hand]', 'Lunalight Black Sheep [field]'], /Main Monster Zone 3/);
      expectEq(nameOf(p.s, p.s.players[0].mmz[2]!), 'Lunalight Perfume Dancer', 'Perfume Dancer in the center');
      p = play(p, 'Lunalight Black Sheep: Sent as Fusion Material');
      p = play(p, 'Lunalight Kaleido Chick: Return a Polymerization', 'Polymerization');
      p = play(p, 'Lunalight Perfume Dancer: Fusion Summoned');
      p = play(p, 'Done', 'Luna Light Perfume', 'Lunalight Kaleido Chick');
      expectHand(p.s, 'Lunalight Kaleido Chick', 'Polymerization', 'Luna Light Perfume');
      p = play(p, 'Lunalight Perfume Dancer: Return another', 'Lunalight Tiger', 'Lunalight Kaleido Chick', /Main Monster Zone 2/);
      expectHand(p.s, 'Polymerization', 'Luna Light Perfume', 'Lunalight Tiger');
      p = play(p, 'Lunalight Kaleido Chick: Send', 'Lunalight Emerald Bird [Deck]');
      p = play(p, /Link Summon Cross-Sheep/, /Extra Monster Zone Left/);
      expectContains(names(p.s, p.s.players[0].gy), 'Lunalight Yellow Marten', 'Marten went to GY (Xyz material is not "leaving the field")');
      expectContains(names(p.s, p.s.players[0].gy), 'Lunalight Gold Leo');
      p = play(p, 'Place Lunalight Tiger in a Pendulum Zone', 'Right Pendulum Zone');
      p = play(p, 'Lunalight Tiger: Pendulum', 'Lunalight Emerald Bird', /Main Monster Zone 1/);
      p = play(p, 'Cross-Sheep: A monster was Special Summoned');
      p = play(p, 'Done', 'Lunalight Kaleido Chick', /Main Monster Zone/);
      expectContains(fieldNames(p.s), 'Lunalight Kaleido Chick');
      p = play(p, 'Lunalight Kaleido Chick: Send', 'Lunalight Leo Dancer [Extra Deck]');
      p = play(p, 'Luna Light Perfume: Special Summon', 'Lunalight Black Sheep', /Main Monster Zone/);
      p = play(p, 'Polymerization: Fusion Summon', 'Lunalight Liger Dancer', [/Lunalight Emerald Bird/, /Lunalight Black Sheep/, /Lunalight Perfume Dancer/, /Lunalight Kaleido Chick \(as Lunalight Leo Dancer\)/], /Main Monster Zone 4/);
      expectContains(fieldNames(p.s), 'Lunalight Liger Dancer');
      p = play(p, 'Lunalight Emerald Bird: Sent to GY', 'Lunalight Kaleido Chick');
      p = play(p, 'Lunalight Black Sheep: Sent as Fusion Material');
      p = play(p, 'Lunalight Masquerade: You Fusion Summoned', 'Polymerization', 'Do not discard', 'Lunalight Gold Leo', /Main Monster Zone/);
      expectHand(p.s, 'Lunalight Gold Leo', 'Polymerization');
      const chick = p.s.players[0].mmz.find((u) => u && nameOf(p.s, u) === 'Lunalight Kaleido Chick')!;
      expectEq(p.s.cards[chick].negated, 'field', 'revived Chick is negated');
      p = play(p, 'Lunalight Kaleido Chick: Send', 'Lunalight Gold Leo [Deck]');
      expectEq(p.s.cards[chick].treatedAsName, undefined, 'negated Chick gets no name treatment');
      p = play(p, 'Luna Light Perfume: Banish from GY', 'Polymerization', 'Lunalight Wolf');
      expectHand(p.s, 'Lunalight Gold Leo', 'Lunalight Wolf');
      p = play(p, 'Place Lunalight Wolf in a Pendulum Zone');
      p = play(p, 'Lunalight Wolf: Pendulum', 'Lunalight Liger Dancer', [/Lunalight Leo Dancer/, /Lunalight Perfume Dancer/, /Lunalight Black Sheep/, /Lunalight Gold Leo/], /Main Monster Zone 5/);
      expectEq(fieldNames(p.s).filter((n) => n === 'Lunalight Liger Dancer').length, 2, 'two Liger Dancers');
      p = play(p, 'Pendulum Summon', /Main Monster Zone 2/);
      expectContains(fieldNames(p.s), 'Lunalight Gold Leo');
      expectNotContains(p.s.triggers.map((t) => t.label), 'Lunalight Gold Leo: Search a "Lunalight" monster, then discard 1 card', 'hard OPT blocks 2nd Gold Leo search');
      if (p.s.window?.kind === 'trigger') p = play(p, 'Decline');
      p = play(p, /Link Summon S:P Little Knight/, /Main Monster Zone 3/);
      const field = fieldNames(p.s);
      expectEq(field.filter((n) => n === 'Lunalight Liger Dancer').length, 2, 'two Liger Dancers at the end');
      expectContains(field, 'S:P Little Knight'); expectContains(field, 'Cross-Sheep');
      expectEq(names(p.s, p.s.players[0].pzone).sort(), ['Lunalight Tiger', 'Lunalight Wolf'], 'scales');
      expectContains(names(p.s, p.s.players[0].stz), 'Lunalight Masquerade'); expectContains(names(p.s, p.s.players[0].stz), 'Fire Formation - Tenki');
      expectEq(p.s.players[0].hand.length, 0, 'empty hand');
      const liger = p.s.players[0].mmz.find((u) => u && nameOf(p.s, u) === 'Lunalight Liger Dancer')!;
      expectEq(currentAtk(p.s, liger), 3900, 'Liger ATK with Tenki');
    },
  },
  {
    id: 'combo-gold-leo-scripted', name: 'The guided Combo Lab step list replays to the same end board', group: 'Official combo', source: 'S4',
    run: () => {
      let p = start(goldLeoStart());
      for (const st of GOLD_LEO_COMBO) p = play(p, st.move.label, ...(st.move.picks ?? []));
      const field = fieldNames(p.s);
      expectEq(field.filter((n) => n === 'Lunalight Liger Dancer').length, 2, 'two Liger Dancers');
      expectContains(field, 'S:P Little Knight');
    },
  },
];

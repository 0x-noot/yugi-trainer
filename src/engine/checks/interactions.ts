import '../effects';
import { scenario, fieldUid } from '../scenario';
import { currentAtk } from '../state';
import { legalMoves } from '../legal';
import { canActivate } from '../commands';
import { getEffect } from '../effects/types';
import type { Check } from './index';
import { start, play, playHold, names, fieldNames, gyNames, expectHand, expectEq, expectTrue, expectContains, expectMatch } from './harness';
import { scripted, rules } from '../../opponents/policies';

export const interactionChecks: Check[] = [
  { id: 'ash-gold-leo', group: 'Ash Blossom', name: 'Ash negates Gold Leo: no search AND no discard (the discard is part of the effect)', run: () => {
    let p = start(scenario({ me: { hand: ['lunalight-gold-leo', 'lunalight-black-sheep'] }, opp: { hand: ['ash-blossom-and-joyous-spring'] } }), scripted('ash', [rules.ashOn(['Lunalight Gold Leo'])]));
    p = play(p, 'Normal Summon Lunalight Gold Leo');
    p = play(p, 'Lunalight Gold Leo: Search');
    expectHand(p.s, 'Lunalight Black Sheep');
    expectEq(gyNames(p.s, 1), ['Ash Blossom & Joyous Spring']);
    p = play(p, 'Lunalight Black Sheep: Discard', 'Polymerization');
    expectHand(p.s, 'Polymerization');
  } },
  { id: 'called-by-vs-ash', group: 'Ash Blossom', name: 'Called by the Grave chained to Ash lets the search resolve', run: () => {
    let p = start(scenario({ me: { hand: ['lunalight-gold-leo', 'called-by-the-grave'] }, opp: { hand: ['ash-blossom-and-joyous-spring'] } }), scripted('ash', [rules.ashOn('any')]));
    p = play(p, 'Normal Summon Lunalight Gold Leo');
    p = playHold(p, 'Lunalight Gold Leo: Search');
    expectEq(p.s.chain.length, 2, 'chain length');
    p = play(p, 'Called by the Grave', 'Ash Blossom & Joyous Spring', 'Lunalight Yellow Marten', 'Lunalight Yellow Marten');
    expectEq(names(p.s, p.s.players[1].banished), ['Ash Blossom & Joyous Spring']);
    expectContains(gyNames(p.s), 'Lunalight Yellow Marten');
  } },
  { id: 'black-sheep-cost', group: 'Costs vs effects', name: 'Black Sheep: the discard is a COST and stays paid when Ash negates; no OPT so a 2nd copy works', run: () => {
    let p = start(scenario({ me: { hand: ['lunalight-black-sheep', 'lunalight-black-sheep'] }, opp: { hand: ['ash-blossom-and-joyous-spring'] } }), scripted('ash', [rules.ashOn('any')]));
    p = play(p, 'Lunalight Black Sheep: Discard');
    expectEq(gyNames(p.s), ['Lunalight Black Sheep']);
    expectHand(p.s, 'Lunalight Black Sheep');
    p = play(p, 'Lunalight Black Sheep: Discard', 'Polymerization');
    expectHand(p.s, 'Polymerization');
  } },
  { id: 'kaleido-cost-no-ash', group: 'Costs vs effects', name: "Kaleido Chick's send is a COST: Ash has no legal activation", run: () => {
    let p = start(scenario({ me: { field: [{ id: 'lunalight-kaleido-chick' }] }, opp: { hand: ['ash-blossom-and-joyous-spring'] } }), scripted('ash', [rules.ashOn('any')]));
    p = play(p, 'Lunalight Kaleido Chick: Send', 'Lunalight Leo Dancer [Extra Deck]');
    expectEq(names(p.s, p.s.players[1].hand), ['Ash Blossom & Joyous Spring']);
    expectEq(p.s.cards[fieldUid(p.s, 0, 'lunalight-kaleido-chick')].treatedAsName, 'Lunalight Leo Dancer');
  } },
  { id: 'tiger-king-set-no-ash', group: 'Ash Blossom', name: 'Tiger King Setting Tenki from the Deck cannot be Ashed; activating Tenki can', run: () => {
    let p = start(scenario({ me: { field: [{ id: 'lunalight-gold-leo' }, { id: 'lunalight-kaleido-chick' }] }, opp: { hand: ['ash-blossom-and-joyous-spring'] } }), scripted('ash', [rules.ashOn('any')]));
    p = play(p, /Xyz Summon Brotherhood/, /Main Monster Zone 1/);
    p = play(p, 'Tiger King: Xyz Summoned', 'Fire Formation - Tenki');
    expectContains(names(p.s, p.s.players[0].stz), 'Fire Formation - Tenki');
    expectEq(names(p.s, p.s.players[1].hand), ['Ash Blossom & Joyous Spring']);
    p = play(p, 'Fire Formation - Tenki: Activate');
    expectEq(gyNames(p.s, 1), ['Ash Blossom & Joyous Spring']);
    expectTrue(p.s.cards[fieldUid(p.s, 0, 'fire-formation-tenki')].faceUp, 'Tenki stays face-up');
  } },
  { id: 'imperm-chick', group: 'Monster negation', name: 'Imperm on Kaleido Chick: it can still activate, the cost is paid, but no name treatment', run: () => {
    let p = start(scenario({ me: { field: [{ id: 'lunalight-kaleido-chick' }] }, opp: { hand: ['infinite-impermanence'] } }), scripted('imp', [rules.impermOn('Lunalight Kaleido Chick')]));
    p = play(p, 'Lunalight Kaleido Chick: Send', 'Lunalight Tiger [Deck]');
    const chick = fieldUid(p.s, 0, 'lunalight-kaleido-chick');
    expectEq(p.s.cards[chick].negated, 'turn');
    expectContains(gyNames(p.s), 'Lunalight Tiger');
    expectEq(p.s.cards[chick].treatedAsName, undefined);
  } },
  { id: 'veiler-gold-leo', group: 'Monster negation', name: 'Veiler negates Gold Leo on the field; Silver Hound (GY) still works', run: () => {
    let p = start(scenario({ me: { hand: ['lunalight-gold-leo', 'lunalight-masquerade'] }, opp: { hand: ['effect-veiler'] } }), scripted('v', [rules.veilerOn('Lunalight Gold Leo')]));
    p = play(p, 'Normal Summon Lunalight Gold Leo');
    p = play(p, 'Lunalight Gold Leo: Search');
    expectEq(p.s.cards[fieldUid(p.s, 0, 'lunalight-gold-leo')].negated, 'turn');
    expectHand(p.s, 'Lunalight Masquerade');
    p = play(p, 'Lunalight Masquerade: Activate');
    p = play(p, 'Lunalight Masquerade: Main Phase', 'Lunalight Silver Hound');
    p = play(p, 'Lunalight Silver Hound: Sent to GY', 'Lunalight Kaleido Chick', /Main Monster Zone 2/);
    expectContains(fieldNames(p.s), 'Lunalight Kaleido Chick');
  } },
  { id: 'droll', group: 'Droll & Nibiru', name: "Droll after Gold Leo's search stops Yellow Marten's search", run: () => {
    let p = start(scenario({ me: { hand: ['lunalight-gold-leo'] }, opp: { hand: ['droll-and-lock-bird'] } }), scripted('d', [rules.droll()]));
    p = play(p, 'Normal Summon Lunalight Gold Leo');
    p = play(p, 'Lunalight Gold Leo: Search', 'Lunalight Yellow Marten', 'Lunalight Yellow Marten');
    p = play(p, 'Lunalight Yellow Marten: Sent to GY');
    p = play(p, 'Done');
    expectEq(gyNames(p.s, 1), ['Droll & Lock Bird']);
    expectEq(p.s.players[0].hand.length, 0);
  } },
  { id: 'nibiru', group: 'Droll & Nibiru', name: 'Nibiru on the 5th Summon tributes all but Liger Dancer; Kaleido Chick recovers Polymerization', run: () => {
    let p = start(scenario({ me: { hand: ['lunalight-gold-leo'], field: [{ id: 'lunalight-kaleido-chick' }, { id: 'lunalight-liger-dancer' }], gy: ['polymerization'], summonsThisTurn: 4 }, opp: { hand: ['nibiru-the-primal-being'] } }), scripted('n', [rules.nibiru()]));
    p = play(p, 'Normal Summon Lunalight Gold Leo');
    p = play(p, 'Lunalight Gold Leo: Search', 'Lunalight Yellow Marten', 'Lunalight Yellow Marten');
    expectContains(fieldNames(p.s, 1), 'Nibiru, the Primal Being');
    expectContains(fieldNames(p.s), 'Lunalight Liger Dancer');
    expectContains(fieldNames(p.s), 'Primal Being Token');
    expectEq(currentAtk(p.s, fieldUid(p.s, 0, 'primal-being-token')), 2000, 'token ATK');
    expectContains(p.s.triggers.map((t) => t.label), 'Lunalight Kaleido Chick: Return a Polymerization from the GY to the hand');
    p = play(p, 'Lunalight Kaleido Chick: Return a Polymerization', 'Polymerization');
    p = play(p, 'Done');
    expectHand(p.s, 'Polymerization');
  } },
  { id: 'opt', group: 'Once per turn', name: 'Hard OPT is per card name; soft OPT resets when the card leaves the field', run: () => {
    let p = start(scenario({ me: { hand: ['lunalight-yellow-marten'], field: [{ id: 'lunalight-kaleido-chick' }] } }));
    p = play(p, 'Lunalight Kaleido Chick: Send', 'Lunalight Tiger [Deck]');
    expectMatch(canActivate(p.s, fieldUid(p.s, 0, 'lunalight-kaleido-chick'), getEffect('kaleido-send'), 0), /once per turn/);
    p = play(p, 'Lunalight Yellow Marten: Return', 'Lunalight Kaleido Chick', /Main Monster Zone/);
    expectContains(p.s.players[0].hopt, 'Lunalight Yellow Marten::marten-summon');
    expectHand(p.s, 'Lunalight Kaleido Chick');
  } },
  { id: 'liger-lethal', group: 'Battle', name: 'Liger Dancer attacks twice; Sabre Dancer GY pump gives +3000', run: () => {
    let p = start(scenario({ me: { field: [{ id: 'lunalight-liger-dancer' }], gy: ['lunalight-sabre-dancer'] }, opp: { lp: 7600 }, turn: 3 }));
    p.s.cards[p.s.players[0].gy[0]].sentToGYTurn = 1;
    p = play(p, 'Lunalight Sabre Dancer: Banish from GY', 'Lunalight Liger Dancer');
    expectEq(currentAtk(p.s, fieldUid(p.s, 0, 'lunalight-liger-dancer')), 6800);
    p = play(p, 'Go to Battle Phase');
    p = play(p, 'Lunalight Liger Dancer attacks directly');
    expectEq(p.s.players[1].lp, 800);
    p = play(p, 'Lunalight Liger Dancer attacks directly');
    expectEq(p.s.result?.winner, 0, 'winner');
  } },
  { id: 'wolf-piercing', group: 'Battle', name: 'Wolf (as a monster) grants piercing to Lunalight monsters', run: () => {
    let p = start(scenario({ me: { field: [{ id: 'lunalight-perfume-dancer' }, { id: 'lunalight-wolf' }] }, opp: { field: [{ id: 'lunalight-black-sheep', position: 'defense' }] }, turn: 3 }));
    p = play(p, 'Go to Battle Phase');
    p = play(p, 'Lunalight Perfume Dancer attacks Lunalight Black Sheep');
    expectEq(p.s.players[1].lp, 6600);
  } },
  { id: 'turn1-no-battle', group: 'Battle', name: 'Turn 1 has no Battle Phase', run: () => {
    const s = scenario({ me: { field: [{ id: 'lunalight-liger-dancer' }] }, turn: 1 });
    expectContains(legalMoves(s, 0).map((m) => m.label), 'Go to Main Phase 2 (no Battle Phase on turn 1)');
  } },
  { id: 'fbg-perfume', group: 'Resource engine', name: 'Foolish Burial Goods → Perfume in GY → banish + discard → search', run: () => {
    let p = start(scenario({ me: { hand: ['foolish-burial-goods', 'lunalight-tiger'] } }));
    p = play(p, 'Foolish Burial Goods: Send', 'Luna Light Perfume');
    p = play(p, 'Luna Light Perfume: Banish from GY', 'Lunalight Tiger', 'Lunalight Gold Leo');
    expectHand(p.s, 'Lunalight Gold Leo');
    expectEq(names(p.s, p.s.players[0].banished), ['Luna Light Perfume']);
  } },
  { id: 'fraktall', group: 'Resource engine', name: 'Fraktall → Silver Hound → Kaleido Chick', run: () => {
    let p = start(scenario({ me: { hand: ['tri-brigade-fraktall'] } }));
    p = play(p, 'Tri-Brigade Fraktall: Send this card', 'Lunalight Silver Hound');
    p = play(p, 'Lunalight Silver Hound: Sent to GY', 'Lunalight Kaleido Chick', /Main Monster Zone/);
    expectEq(fieldNames(p.s), ['Lunalight Kaleido Chick']);
  } },
  { id: 'scarlet', group: 'Resource engine', name: 'Scarlet Tiger jumps in after Ash and fetches Polymerization', run: () => {
    let p = start(scenario({ me: { hand: ['lunalight-black-sheep', 'lunalight-scarlet-tiger'] }, opp: { hand: ['ash-blossom-and-joyous-spring'] } }), scripted('ash', [rules.ashOn('any')]));
    p = playHold(p, 'Lunalight Black Sheep: Discard');
    expectEq(p.s.chain.length, 2, 'Ash is CL2');
    p = play(p, 'Lunalight Scarlet Tiger: Special Summon', /Main Monster Zone/, 'Polymerization [Deck]');
    expectContains(fieldNames(p.s), 'Lunalight Scarlet Tiger');
    expectHand(p.s, 'Polymerization');
  } },
  { id: 'pendulum', group: 'Pendulum', name: 'Scales 1 and 5 allow Level 2–4 Lunalights only; Wolf bars non-Lunalight', run: () => {
    let p = start(scenario({ me: { hand: ['lunalight-gold-leo', 'lunalight-scarlet-tiger', 'effect-veiler'], scales: { left: 'lunalight-wolf', right: 'lunalight-tiger' } } }));
    const pm = legalMoves(p.s, 0).find((m) => m.kind === 'pendulum')!;
    expectTrue(pm.label.includes('Lunalight Gold Leo') && !pm.label.includes('Scarlet') && !pm.label.includes('Veiler'), 'pendulum candidates');
    p = play(p, 'Pendulum Summon', /Main Monster Zone 1/);
    expectEq(fieldNames(p.s), ['Lunalight Gold Leo']);
  } },
  { id: 'lunalight-fusion-deck-material', group: 'Going second', name: 'Lunalight Fusion can use Leo Dancer from the Extra Deck when the opponent controls an Extra Deck monster', run: () => {
    let p = start(scenario({ me: { hand: ['lunalight-fusion', 'lunalight-kaleido-chick', 'lunalight-black-sheep', 'lunalight-gold-leo'] }, opp: { field: [{ id: 'lunalight-perfume-dancer' }] }, turn: 2 }));
    p = play(p, 'Lunalight Fusion: Fusion Summon', 'Lunalight Liger Dancer', [/Lunalight Leo Dancer \[extra\]/, /Kaleido Chick/, /Black Sheep/, /Gold Leo/], /Main Monster Zone/);
    expectContains(fieldNames(p.s), 'Lunalight Liger Dancer');
  } },
  { id: 'liger-quick', group: 'Going second', name: "Liger Dancer's Quick Effect destroys the opponent's Special Summoned monsters but not Normal Summoned ones", run: () => {
    let p = start(scenario({ me: { field: [{ id: 'lunalight-liger-dancer' }] }, opp: { field: [{ id: 'lunalight-perfume-dancer' }, { id: 'lunalight-gold-leo', special: false }] }, turn: 2 }));
    p = play(p, 'Lunalight Liger Dancer: Quick', 'Lunalight Cat Dancer');
    expectEq(fieldNames(p.s, 1), ['Lunalight Gold Leo']);
  } },
];

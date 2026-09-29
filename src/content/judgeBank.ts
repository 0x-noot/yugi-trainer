// Judge Trainer question bank (Primite Traps).
// Every answer is backed by the official card text, the rulebook / rules digest, a verified meta map, or the engine's
// rules scope (RULES_SCOPE.md) for the readings the engine picked. Anything unsettled is marked judgeCall and gives both
// readings, consistent with RULES_SCOPE.md §4. The "can I respond?" drills run on the real engine
// (src/judge/respond.ts): their answer keys are checked against the engine's legal moves and outcomes by the tests.
import type {
  BoardSpec,
  CardName,
  ChoiceOption,
  DeclaredAction,
  Difficulty,
  JudgeCallReadings,
  JudgeMultipleChoice,
  JudgeQuestion,
  JudgeRespondDrill,
  JudgeTopic,
  PlayerSetup,
  RespondCandidate,
  Source,
} from './types';
import { BAGOOSKA_UPKEEP, cardText, digest, guide, metaMap, psct, rulebook, scope } from './sources';

// ---------------------------------------------------------------------------------------------
// Builders
// ---------------------------------------------------------------------------------------------

type Opt = [text: string, correct: boolean, why: string];
const LETTERS = 'abcdefgh';
const opts = (list: Opt[]): ChoiceOption[] => list.map(([text, correct, why], i) => ({ id: LETTERS[i], text, correct, why }));

interface Extra {
  judgeCall?: JudgeCallReadings;
  tags?: string[];
  multi?: boolean;
}

const mc = (
  id: string,
  topic: JudgeTopic,
  difficulty: Difficulty,
  prompt: string,
  options: Opt[],
  explanation: string,
  sources: Source[],
  extra: Extra = {},
): JudgeMultipleChoice => ({
  kind: 'mc',
  id,
  topic,
  difficulty,
  prompt,
  options: opts(options),
  explanation,
  sources,
  multi: extra.multi,
  tags: extra.tags,
  judgeCall: extra.judgeCall ? true : undefined,
  judgeCallReadings: extra.judgeCall,
});

/** [card, location, canActivate, why, stopsIt?]: stopsIt defaults to canActivate. */
type Cand = [card: CardName, location: string, canActivate: boolean, why: string, stopsIt?: boolean];

const respond = (
  id: string,
  topic: JudgeTopic,
  difficulty: Difficulty,
  board: BoardSpec,
  declared: DeclaredAction,
  candidates: Cand[],
  explanation: string,
  sources: Source[],
  extra: Extra = {},
): JudgeRespondDrill => ({
  kind: 'respond',
  id,
  topic,
  difficulty,
  prompt: 'Which of your listed cards can be activated in response right now, and which of those actually stop it?',
  board,
  declared,
  candidates: candidates.map(([card, location, canActivate, why, stopsIt]): RespondCandidate => ({ card, location, canActivate, stopsIt: stopsIt ?? canActivate, why })),
  explanation,
  sources,
  tags: extra.tags,
  judgeCall: extra.judgeCall ? true : undefined,
  judgeCallReadings: extra.judgeCall,
});

const SET = 'Set (last turn)';
const HAND = 'hand';
const GY = 'GY';
const BLS = 'Black Luster Soldier - Soldier of Light and Darkness';
const MODC = 'Magician of Dark Chaos - Black Chaos';

/** Their turn; `you` = your side. */
const theirs = (you: PlayerSetup, opp: PlayerSetup, note?: string, turn = 2, phase: BoardSpec['phase'] = 'main1'): BoardSpec => ({ turn, turnPlayer: 'opp', phase, you, opp, note });
/** Going second on their turn 1: you control nothing. */
const goingSecond = (hand: CardName[], opp: PlayerSetup): BoardSpec => theirs({ lp: 8000, hand }, opp, 'You are going second and control no cards.', 1);
/** Your Traps Set on your last turn (all activatable now). */
const setTraps = (...cards: CardName[]) => cards.map((card, i) => ({ card, zone: (['S1', 'S2', 'S3', 'S4', 'S5'] as const)[i], faceUp: false }));

// ---------------------------------------------------------------------------------------------
// Reading card text (PSCT)
// ---------------------------------------------------------------------------------------------

const PSCT_QUESTIONS: JudgeQuestion[] = [
  mc('jb-psct-01', 'psct', 1,
    'Ash Blossom reads "…(Quick Effect): You can discard this card; negate that effect." Your Ash is negated in response. Where is Ash?',
    [
      ['In the GY: discarding it was the cost, paid before any response.', true, 'Costs sit before the semicolon and are never refunded.'],
      ['Back in your hand, because it was negated.', false, 'Negation never refunds a cost.'],
    ],
    'Before the semicolon = what you do to activate (the cost). After it = the effect.',
    [rulebook('Glossary: Colon and Semi-colon'), digest('Chains and speed', 'Costs (text before ";") are paid at activation and are NOT negated by negating the effect.')]),

  mc('jb-psct-02', 'psct', 2,
    'Called by the Grave: "Target 1 monster in your opponent\'s GY; banish it, and if you do, … its effects are negated". In response, the target leaves their GY. What does Called by the Grave do?',
    [
      ['Nothing: it cannot banish the target, so the "and if you do" part does not happen.', true, '"and if you do" needs the first part to succeed.'],
      ['It still negates that name until the end of the next turn.', false, 'The negation is tied to the banish.'],
    ],
    '"A, and if you do, B": B only happens if A was done.',
    [cardText('Called by the Grave'), psct('"A, and if you do, B": B only if A was done; simultaneous.')]),

  mc('jb-psct-03', 'psct', 1,
    'Primite Lordly Lode: "Special Summon 1 declared Normal Monster…, also you cannot activate the effects of Special Summoned monsters on the field this turn." Whom does the restriction bind?',
    [
      ['Only you (Lode\'s controller).', true, 'It says "you cannot activate".'],
      ['Both players.', false, 'The text says "you", not "neither player".'],
      ['Only the Normal Monster Lode summoned.', false, 'It says "Special Summoned monsters": every one on the field.'],
    ],
    'Read exactly who is restricted ("you" or "neither player") and what ("the effects of Special Summoned monsters on the field").',
    [cardText('Primite Lordly Lode', 'also you cannot activate the effects of Special Summoned monsters on the field this turn'), psct('"also": applied regardless of the rest of the effect.')]),

  mc('jb-psct-04', 'psct', 1,
    'Super Polymerization: "Neither player can activate cards or effects in response to this card\'s activation." Can anything answer it?',
    [
      ['Not in response. You can only act before it is activated, or after it resolves.', true, 'Even Counter Traps are forbidden.'],
      ['Your Set Traps can, because they are Spell Speed 2.', false, 'The card forbids every response, whatever its speed.'],
    ],
    'An unrespondable activation ignores Spell Speed.',
    [cardText('Super Polymerization')]),

  mc('jb-psct-05', 'psct', 1,
    'Which of these Primite Traps cards TARGET? (Pick all.)',
    [
      ['Primite Drillbeam', true, '"…then target 1 face-up card on the field".'],
      ['Book of Moon', true, '"Target 1 face-up monster on the field".'],
      ['Magic Cylinder', true, '"Target the attacking monster".'],
      ['Infinite Impermanence', true, '"Target 1 face-up monster your opponent controls".'],
      ['Torrential Tribute', false, '"Destroy all monsters on the field": no target.'],
      ['Storming Mirror Force', false, '"Return all your opponent\'s Attack Position monsters": no target.'],
    ],
    'Targeting is written on the card ("target"). It matters against "unaffected unless targeted" bosses such as Black Luster Soldier and Magician of Dark Chaos.',
    [psct('"target" is always explicit in the text.'), cardText('Primite Drillbeam'), cardText('Storming Mirror Force')],
    { multi: true }),

  mc('jb-psct-06', 'psct', 2,
    'Bottomless Trap Hole: "Destroy that monster(s) with 1500 or more ATK, and if you do, banish it." The monster cannot be destroyed by card effects. What happens?',
    [
      ['Nothing: it is not destroyed, so it is not banished either.', true, '"and if you do": the banish depends on the destruction.'],
      ['It is banished anyway.', false, 'The banish only happens if the destruction did.'],
    ],
    'Bottomless Trap Hole is a destroy first; protection from destruction stops the whole card.',
    [cardText('Bottomless Trap Hole'), psct('"A, and if you do, B"')]),

  mc('jb-psct-07', 'psct', 2,
    'Ring of Destruction: "destroy that face-up monster, and if you do, take damage equal to its original ATK, then inflict damage to your opponent, equal to the damage you took." In response, they flip the monster face-down. Result?',
    [
      ['Nothing happens: it is no longer a face-up monster, so it is not destroyed and nobody takes damage.', true, 'The damage depends on the destruction ("and if you do").'],
      ['It is destroyed but no damage is dealt.', false, 'Ring only destroys "that face-up monster".'],
    ],
    'Ring\'s damage is tied to the destruction; the second damage ("then") is tied to the first.',
    [cardText('Ring of Destruction')]),

  mc('jb-psct-08', 'psct', 3,
    'Eldlich the Golden Lord (GY): "add this card to your hand, then you can Special Summon 1 Zombie monster from your hand, and if you do, … it gains 1000 ATK/DEF and cannot be destroyed by card effects." Which monsters can you Special Summon with it?',
    [
      ['Any Zombie in your hand, including Ash Blossom & Joyous Spring (a Zombie).', true, 'The text says "1 Zombie monster from your hand", not "this card".'],
      ['Only Eldlich itself.', false, 'Read the words: "1 Zombie monster".'],
    ],
    'Usually you Summon Eldlich itself (3500 with the bonus). Reading the exact words helps you spot plays.',
    [cardText('Eldlich the Golden Lord'), cardText('Ash Blossom & Joyous Spring')]),

  mc('jb-psct-09', 'psct', 2,
    'Primite Roar: "…cannot be destroyed by battle (until the end of your opponent\'s turn), then if you control no monsters, you can Special Summon 1 declared Normal Monster from your Deck in Defense Position." You control Gil Garth. Can Roar Summon a second monster?',
    [
      ['No: the "then if you control no monsters" check fails.', true, '"then" = after the first part, and only if its condition is true at that moment.'],
      ['Yes, once per turn.', false, 'Only when you control no monsters.'],
    ],
    'Primite Roar is protection first; its Summon is a bonus for an empty field.',
    [cardText('Primite Roar')]),

  mc('jb-psct-10', 'psct', 2,
    'You activated Pot of Prosperity this turn. Your opponent activated a monster effect in your Main Phase. Which Triple Tactics Talent mode can you choose?',
    [
      ['Take control of a monster, or look at their hand; not "Draw 2 cards".', true, 'Pot of Prosperity: "You cannot draw cards by card effects the turn you activate this card."'],
      ['Draw 2 cards.', false, 'Drawing by a card effect is forbidden this turn.'],
    ],
    'Restrictions written after the effect ("You cannot… the turn you activate this card") last the whole turn.',
    [cardText('Pot of Prosperity'), cardText('Triple Tactics Talent')]),

  mc('jb-psct-11', 'psct', 2,
    'Castel: "You can only use 1 \'Castel, the Skyblaster Musketeer\' effect per turn, and only once that turn." You used its detach-1 effect. Can you use its detach-2 effect later this turn?',
    [
      ['No: only 1 Castel effect per turn.', true, 'The limit covers both effects together.'],
      ['Yes: each effect once per turn.', false, 'That would be "each effect once per turn"; Castel says "1 effect".'],
    ],
    'Compare "You can only use each effect of X once per turn" (Eldlich, Lordly Lode) with "only 1 X effect per turn" (Castel, The Black Goat Laughs).',
    [cardText('Castel, the Skyblaster Musketeer'), cardText('Eldlich the Golden Lord')]),

  mc('jb-psct-12', 'psct', 2,
    'Paleozoic Olenoides (GY): "Once per Chain, when a Trap Card is activated…: Special Summon this card as a Normal Monster". Two Paleozoic are in your GY and one Trap is activated. How many come out?',
    [
      ['One: the effect is once per Chain.', true, 'Per Chain.'],
      ['Both.', false, '"Once per Chain".'],
    ],
    'In a later Chain the second one can come out.',
    [cardText('Paleozoic Olenoides')]),
];

// ---------------------------------------------------------------------------------------------
// Chains, windows, battle
// ---------------------------------------------------------------------------------------------

const CHAIN_QUESTIONS: JudgeQuestion[] = [
  mc('jb-chain-01', 'chains', 2,
    'Two trigger effects happen at the same time: one mandatory trigger of the turn player and one optional trigger of each player. How is the Chain built?',
    [
      ['Turn player\'s mandatory, opponent\'s mandatory, turn player\'s optional, opponent\'s optional.', true, 'That is the simultaneous-trigger order (SEGOC).'],
      ['In the order the cards were played.', false, 'Simultaneous triggers use the fixed order.'],
    ],
    'Later links resolve first, so the opponent\'s optional trigger resolves first.',
    [rulebook('When multiple cards are activated simultaneously'), digest('Chains and speed')]),

  mc('jb-chain-02', 'chains', 1,
    'Their Set Trap is activated. Can you chain your Set Book of Moon (a Quick-Play Spell Set last turn) to it?',
    [
      ['Yes: Spell Speed 2 can respond to Spell Speed 2.', true, 'Quick-Play Spells, Traps and Quick Effects are Spell Speed 2.'],
      ['No: Spells cannot respond to Traps.', false, 'Only the Spell Speed matters.'],
    ],
    'A card can be chained to something of equal or lower Spell Speed.',
    [digest('Chains and speed')]),

  mc('jb-chain-03', 'chains', 2,
    'They activate a Counter Trap (Spell Speed 3). Can you chain Torrential Tribute or Infinite Impermanence to it?',
    [
      ['No: only Spell Speed 3 (another Counter Trap) can be chained to a Counter Trap.', true, 'Your deck has no Counter Traps.'],
      ['Yes, any Trap can.', false, 'Normal Traps are Spell Speed 2.'],
    ],
    'Spell Speed 3 can only be answered by Spell Speed 3.',
    [digest('Chains and speed'), scope('§2 Spell Speed')]),

  mc('jb-chain-04', 'chains', 2,
    'Their Normal Summon is negated by a Counter Trap. Can you now activate Torrential Tribute?',
    [
      ['No: a negated Summon never happened, so "when a monster is Summoned" has nothing to answer.', true, 'The negated monster is destroyed; it was never Summoned.'],
      ['Yes, the Summon was attempted.', false, 'Only a successful Summon opens Torrential / Bottomless.'],
    ],
    'Torrential Tribute and Bottomless Trap Hole need a SUCCESSFUL Summon.',
    [cardText('Torrential Tribute'), scope('§2 "When a monster is Summoned"')]),

  mc('jb-chain-05', 'chains', 2,
    'On their turn they activate Primite Lordly Lode (Chain Link 1) and it Summons Gil Garth when it resolves. Nothing else was on the Chain. Can you activate Torrential Tribute?',
    [
      ['Yes: once the Chain has resolved, you can respond to that Summon.', true, 'A Summon made by the last Chain Link to resolve opens the window.'],
      ['No: Summons made by effects cannot be answered.', false, 'They can, once the Chain is over.'],
    ],
    'A Summon during an effect\'s resolution is answered after the Chain resolves.',
    [scope('§2 "When a monster is Summoned"'), cardText('Torrential Tribute')]),

  mc('jb-chain-06', 'chains', 3,
    'Chain Link 2 Special Summons a monster; then Chain Link 1 resolves and does something else. Once the Chain is over, can you activate Bottomless Trap Hole on that monster?',
    [
      ['Judge call. The app\'s reading: no, Bottomless missed the timing because Chain Link 1 resolved after the Summon.', true, 'The engine counts only the Summons of the Chain Link that resolved last.'],
      ['Definitely yes.', false, 'Not settled: the other reading allows any Summon during the Chain.'],
    ],
    'Ask the judge. Engine reading: only the Summons made by the LAST Chain Link to resolve can be answered.',
    [scope('§4 Judge calls: "When a monster is Summoned" Traps after a Summon made during a Chain')],
    { judgeCall: { readingA: 'Only the Summons of the Chain Link that resolved last count; if another link resolved after the Summon, Torrential / Bottomless missed the timing (the engine\'s conservative reading).', readingB: 'Any Summon made during the Chain counts once the Chain is over.', practical: 'Ask the judge before relying on it; if you can, respond to a cleaner Summon.' } }),

  mc('jb-chain-07', 'chains', 2,
    'The Damage Step has started (their monster attacks yours). Can you activate Book of Moon or Infinite Impermanence now?',
    [
      ['No: in the Damage Step only Counter Traps and cards that directly change ATK/DEF (or say they can) can be activated.', true, 'Book of Moon changes position; Impermanence negates.'],
      ['Yes, any Quick-Play Spell or Trap.', false, 'The Damage Step is restricted.'],
    ],
    'Answer attacks at the attack declaration (Battle Step), not in the Damage Step.',
    [rulebook('Damage Step Rules'), digest('Effect types that matter', 'Damage step: only Counter Traps and effects that directly modify ATK/DEF…'), scope('§2 Damage Step')]),

  mc('jb-chain-08', 'chains', 3,
    'Their monster attacks you directly. You chain a Trap, and Paleozoic Olenoides jumps out of your GY as a monster. What happens to the attack?',
    [
      ['A replay: the number of your monsters changed, so they may attack again (the new monster or directly), or do something else.', true, 'Rulebook: Replay Rules during the Battle Step.'],
      ['The direct attack continues.', false, 'A change in the number of monsters causes a replay.'],
    ],
    'A replay is a new attack decision for them.',
    [rulebook('Replay Rules during the Battle Step'), scope('§3 Replay')]),

  mc('jb-chain-09', 'chains', 2,
    'Magic Cylinder and Storming Mirror Force say "When an opponent\'s monster declares an attack". A Chain already resolved in the Battle Step. Can you still activate them against that attack?',
    [
      ['No: the moment was the attack declaration.', true, 'They are activated in response to the declaration.'],
      ['Yes, any time before damage.', false, 'Only at the declaration.'],
    ],
    'Decide at the declaration. If you pass, the moment is gone.',
    [cardText('Magic Cylinder'), scope('§2 attack window')]),

  mc('jb-chain-10', 'chains', 3,
    'Mind Shuffle\'s search is Chain Link 1. You chain Ash Blossom (Link 2). They chain Called by the Grave (Link 3), targeting the Ash that is now in your GY. What resolves?',
    [
      ['Called by the Grave banishes Ash and negates its effects; Ash\'s negation does nothing; the search resolves.', true, 'Called by the Grave negates "the activated effects" of that name, including the one already on the Chain.'],
      ['Ash still negates the search.', false, 'Link 3 resolves first and negates Ash.'],
    ],
    'Called by the Grave is the standard answer to a hand trap: it works after the hand trap was activated, because the cost put it in the GY.',
    [cardText('Called by the Grave', 'its effects are negated, as well as the activated effects and effects on the field of monsters with the same original name'), digest('Chains and speed')]),
];

// ---------------------------------------------------------------------------------------------
// Trap timing
// ---------------------------------------------------------------------------------------------

const TRAP_TIMING_QUESTIONS: JudgeQuestion[] = [
  mc('jb-trap-01', 'trap-timing', 1,
    'You Set Torrential Tribute this turn. Your opponent Summons a monster on your turn (with a Quick Effect). Can you activate Torrential?',
    [
      ['No: a Trap cannot be activated the turn it was Set.', true, 'Unless a card says otherwise.'],
      ['Yes, it is their Summon.', false, 'The Set turn rule still applies.'],
    ],
    'Set your Traps, then wait a turn.',
    [digest('Effect types that matter', 'Traps (and Quick-Play Spells) cannot be activated the turn they are Set unless the card says otherwise.')]),

  mc('jb-trap-02', 'trap-timing', 1,
    'When can you activate Infinite Impermanence from your hand?',
    [
      ['Only while you control no cards.', true, '"If you control no cards, you can activate this card from your hand."'],
      ['Any time, like Ash Blossom.', false, 'It is a Trap Card with a special permission.'],
    ],
    'Going second on their first turn, it is a hand trap. Once you have cards on the field, Set it.',
    [cardText('Infinite Impermanence')]),

  mc('jb-trap-03', 'trap-timing', 1,
    'When can you activate Ring of Destruction?',
    [
      ['Only during your opponent\'s turn, on a face-up monster they control whose ATK is at most their LP.', true, 'Its first words: "During your opponent\'s turn".'],
      ['Any time, like other Traps.', false, 'It has a timing limit.'],
    ],
    'It is also "only 1 Ring of Destruction per turn".',
    [cardText('Ring of Destruction')]),

  mc('jb-trap-04', 'trap-timing', 1,
    'They Normal Summon Kewl Tune Reco (exactly 1500 ATK). Can you activate Bottomless Trap Hole?',
    [
      ['Yes: "1500 or more ATK" includes 1500.', true, 'Exactly 1500 counts.'],
      ['No: it needs more than 1500.', false, '"or more".'],
    ],
    'Bottomless: your opponent\'s Summon, 1500 ATK or more.',
    [cardText('Bottomless Trap Hole'), cardText('Kewl Tune Reco')]),

  mc('jb-trap-05', 'trap-timing', 2,
    'It is your turn. You Normal Summon Gil Garth. Which of your Set Traps (Set last turn) can you activate right now?',
    [
      ['Torrential Tribute.', true, '"When a monster(s) is Summoned", by anyone.'],
      ['Bottomless Trap Hole.', false, 'Only your opponent\'s Summons.'],
      ['Magic Cylinder.', false, 'Only when an opponent\'s monster declares an attack.'],
    ],
    'Torrential on your own Summon is a board wipe you trigger yourself.',
    [cardText('Torrential Tribute'), cardText('Bottomless Trap Hole')]),

  mc('jb-trap-06', 'trap-timing', 1,
    'Book of Moon is a Quick-Play Spell. When can you use it on your opponent\'s turn?',
    [
      ['Only if it was Set on an earlier turn: from the hand, Quick-Play Spells work only on your own turn.', true, 'Set it going first.'],
      ['Any time from the hand.', false, 'That is a hand trap (a monster effect), not a Spell.'],
    ],
    'Quick-Play Spells: from the hand during your turn; Set, during either turn (not the turn they were Set).',
    [rulebook('Quick-Play Spell Cards'), cardText('Book of Moon')]),

  mc('jb-trap-07', 'trap-timing', 2,
    'Call of the Haunted is a Continuous Trap. Can you activate it during your own turn to revive an attacker?',
    [
      ['Yes (if it was Set on an earlier turn): the monster comes back in Attack Position and can attack this turn.', true, 'It has no timing limit.'],
      ['Only on your opponent\'s turn.', false, 'That is Ring of Destruction.'],
    ],
    'Call of the Haunted revives in Attack Position.',
    [cardText('Call of the Haunted')]),

  mc('jb-trap-08', 'trap-timing', 2,
    'Paleozoic Olenoides is in your GY. Which activations let it come out?',
    [
      ['Any Trap Card activation: yours or your opponent\'s.', true, '"when a Trap Card is activated", by anyone.'],
      ['Only your own Traps.', false, 'The text does not say "you".'],
      ['Any card or effect.', false, 'Only Trap Cards.'],
    ],
    'Your Traps (and theirs, such as Mind Shuffle) bring it out, once per Chain.',
    [cardText('Paleozoic Olenoides')]),
];

// ---------------------------------------------------------------------------------------------
// Primite Traps' own cards (PRIMITE_PLAN §4 item 5)
// ---------------------------------------------------------------------------------------------

const DECK_QUESTIONS: JudgeQuestion[] = [
  // Pendulum rule
  mc('jb-deck-01', 'deck', 1,
    'Your Odd-Eyes Arc Pendulum Dragon on the field is destroyed. Where does it go?',
    [
      ['Face-up to your Extra Deck.', true, 'The Pendulum rule replaces the trip to the GY.'],
      ['To your GY.', false, 'Not from the field.'],
    ],
    'A Pendulum Monster Card that would be sent from the field to the GY is placed face-up on your Extra Deck instead: destroyed, Tributed, used as Link Material, sent by an effect. It does not count for Lordly Lode\'s GY bonus.',
    [rulebook('Pendulum Monsters', 'Whenever one of your Pendulum Monster Cards on the field … would be sent to the Graveyard, place it face-up on your Extra Deck instead'), scope('§3 Pendulum rule')]),

  mc('jb-deck-02', 'deck', 2,
    'Arc Pendulum is Xyz Material under Odd-Eyes Absolute Dragon, and you detach it. Where does it go?',
    [
      ['To the GY: attached Xyz Material is not on the field.', true, 'The Pendulum rule only covers cards on the field.'],
      ['Face-up to the Extra Deck.', false, 'Xyz Material is not "on the field".'],
    ],
    'Same for Arc Pendulum discarded or sent from the hand or Deck: GY.',
    [scope('§3 Pendulum rule', 'Detached Xyz Material is not on the field: it goes to the GY')]),

  mc('jb-deck-03', 'deck', 1,
    'Your opponent asks what is in your face-up Extra Deck. Must you show it?',
    [
      ['Yes: face-up cards in your Extra Deck are public knowledge.', true, 'Only the face-down part is hidden.'],
      ['No: the Extra Deck is hidden.', false, 'The face-up Pendulum part is public.'],
    ],
    'Your face-up Extra Deck count is also shown on the table in the app.',
    [rulebook('Pendulum Monsters: face-up Extra Deck'), rulebook('Public Knowledge')]),

  // Lordly Lode
  mc('jb-deck-04', 'deck', 1,
    'After Lordly Lode Summons Gil Garth, you Xyz Summon Bagooska in Defense Position. Does Bagooska\'s lock work this turn?',
    [
      ['Yes: it is a continuous effect; Lode only stops you from ACTIVATING effects of Special Summoned monsters.', true, 'Continuous effects are not activated.'],
      ['No: Lode negates Special Summoned monsters.', false, 'Lode forbids activations, it negates nothing.'],
    ],
    'Castel\'s effects, by contrast, are activated: locked this turn.',
    [cardText('Primite Lordly Lode'), scope('§3 Persistent restrictions')]),

  mc('jb-deck-05', 'deck', 2,
    'Lordly Lode is face-up. Your GY holds Gemini Elf, Gemini Elf, Opticlops and Eldlich. Your opponent\'s GY holds Gil Garth. How much ATK does your Dark Magician gain?',
    [
      ['600: 2 different Normal Monster names in YOUR GY.', true, 'Two Gemini Elf count once; Eldlich is not a Normal Monster; their GY does not count.'],
      ['900', false, 'Their Gil Garth is not in your GY.'],
      ['1200', false, 'Different names only; Eldlich is an Effect Monster.'],
    ],
    '+300 for each Normal Monster with a different name in your GY.',
    [cardText('Primite Lordly Lode', 'gain 300 ATK for each Normal Monster with different names in your GY')]),

  mc('jb-deck-06', 'deck', 2,
    'You activate Lordly Lode only to search, and do not use its declare effect. Can you use Castel\'s effect this turn?',
    [
      ['Yes: the restriction comes with the declare-and-Summon effect.', true, 'Activating the card and searching does not restrict you.'],
      ['No: activating Lode locks you.', false, 'The lock is part of the Summon effect.'],
    ],
    'When you need an Xyz effect, use it before Lode\'s Summon effect, or skip the Summon.',
    [cardText('Primite Lordly Lode'), scope('§3 Persistent restrictions')]),

  // Call of the Haunted
  mc('jb-deck-07', 'deck', 1,
    'Call of the Haunted revived Dark Magician. Your opponent destroys Call of the Haunted. What happens to Dark Magician?',
    [
      ['It is destroyed too.', true, '"When this card leaves the field, destroy that monster."'],
      ['It stays.', false, 'The link works both ways.'],
    ],
    'And if the monster is destroyed, Call of the Haunted is destroyed.',
    [cardText('Call of the Haunted')]),

  mc('jb-deck-08', 'deck', 2,
    'The monster revived by Call of the Haunted is shuffled into the Deck (not destroyed). What happens to Call of the Haunted?',
    [
      ['It stays on the field, empty: only destruction of the monster destroys it.', true, '"When that monster is destroyed, destroy this card."'],
      ['It is destroyed.', false, 'The monster was not destroyed.'],
    ],
    'Read the exact trigger word: "destroyed".',
    [cardText('Call of the Haunted'), scope('§5 Call of the Haunted')]),

  mc('jb-deck-09', 'deck', 2,
    'Eldlich\'s GY effect needs you to send a Spell/Trap you control to the GY. You send a Call of the Haunted that holds Dark Magician. What happens?',
    [
      ['Dark Magician is destroyed: Call of the Haunted left the field.', true, 'Choose another Spell/Trap for the cost.'],
      ['Nothing: it was sent, not destroyed.', false, 'Call of the Haunted\'s clause is "leaves the field".'],
    ],
    'The player guide\'s warning: never pay Eldlich\'s cost with a Call of the Haunted that holds a monster.',
    [cardText('Call of the Haunted'), cardText('Eldlich the Golden Lord'), guide('Gotchas (the fun part)')]),

  // Ring of Destruction
  mc('jb-deck-10', 'deck', 2,
    'Their monster (original ATK 1800) has 2300 ATK this turn. You Ring of Destruction it. How much damage?',
    [
      ['1800 to you, then 1800 to them: Ring uses the ORIGINAL ATK.', true, '"take damage equal to its original ATK, then inflict damage to your opponent, equal to the damage you took".'],
      ['2300 to each player.', false, 'Boosts do not count.'],
    ],
    'Magic Cylinder, by contrast, uses the attacker\'s current ATK.',
    [cardText('Ring of Destruction'), cardText('Magic Cylinder')]),

  mc('jb-deck-11', 'deck', 1,
    'You have 1800 LP, they have 1800 LP. You Ring of Destruction their 1800 ATK monster. Result?',
    [
      ['A draw: both players reach 0 at the same time.', true, 'Rulebook: Winning a Duel.'],
      ['You win: it was your card.', false, 'Both reach 0: draw.'],
    ],
    'Use Ring as a finisher only when you have more LP than they do.',
    [cardText('Ring of Destruction'), rulebook('Winning a Duel', 'If you and your opponent both reach 0 LP at the same time, the Duel is declared a draw.')]),

  // Storming Mirror Force
  mc('jb-deck-12', 'deck', 1,
    'Storming Mirror Force hits their Accesscode Talker (Link) and Opticlops, both in Attack Position. Where do they go?',
    [
      ['Accesscode Talker to the Extra Deck, Opticlops to the hand.', true, 'An Extra Deck monster returned to the hand goes to the Extra Deck.'],
      ['Both to the hand.', false, 'Extra Deck monsters cannot be in the hand.'],
    ],
    'Against Extra Deck bosses, returning them is as good as removal.',
    [cardText('Storming Mirror Force'), scope('§3 Battle; rulings check ruling-smf-extra')]),

  mc('jb-deck-13', 'deck', 1,
    'Storming Mirror Force: does it touch their Defense Position monsters?',
    [
      ['No: only Attack Position monsters.', true, '"Return all your opponent\'s Attack Position monsters".'],
      ['Yes, all their monsters.', false, 'Attack Position only.'],
    ],
    'The attacker is always in Attack Position, so it always goes (unless it is unaffected).',
    [cardText('Storming Mirror Force')]),

  // Torrential / Bottomless
  mc('jb-deck-14', 'deck', 1,
    'They Set a monster (face-down). Can you activate Torrential Tribute?',
    [
      ['No: a Set is not a Summon.', true, 'Torrential answers Summons.'],
      ['Yes.', false, 'Setting a monster is not Summoning it.'],
    ],
    'Normal, Tribute, Flip and Special Summons count; a Set does not.',
    [cardText('Torrential Tribute'), scope('§2 "When a monster is Summoned"')]),

  mc('jb-deck-15', 'deck', 2,
    'Black Chaos is Special Summoned by its own procedure ("Must be Special Summoned … by shuffling…"). No Chain was started. Can you activate Bottomless Trap Hole?',
    [
      ['Yes: it was still a successful Summon.', true, 'Inherent Summons are Summons.'],
      ['No: nothing was activated.', false, 'Bottomless answers the Summon, not an activation.'],
    ],
    'Hand traps cannot answer an inherent Summon; Summon Traps can answer the monster once it lands.',
    [cardText('Bottomless Trap Hole'), cardText('Black Chaos'), digest('Summoning windows')]),

  // Book of Moon
  mc('jb-deck-16', 'deck', 2,
    'You Book of Moon their face-up Flip monster. On their next turn they Flip Summon it. What happens?',
    [
      ['Its FLIP effect activates again: Book of Moon gave them another flip.', true, 'Flipping face-up (Flip Summon) triggers "FLIP:" effects.'],
      ['Nothing: it already flipped once.', false, 'Every flip face-up triggers it.'],
    ],
    'Do not Book of Moon a Flip monster unless you must.',
    [cardText('Book of Moon'), rulebook('Flip Summon / FLIP effects')]),

  mc('jb-deck-17', 'deck', 3,
    'You Book of Moon their monster during THEIR Main Phase. Can they Flip Summon it later the same turn?',
    [
      ['Judge call. The app\'s reading: no (treated like a position change this turn).', true, 'The engine picks the conservative reading.'],
      ['Definitely yes.', false, 'The other reading; not settled here.'],
    ],
    'Ask the judge if it matters.',
    [scope('§4 Judge calls: Book of Moon Flip Summon'), cardText('Book of Moon')],
    { judgeCall: { readingA: 'Not this turn: a monster changed to face-down this turn is treated like one whose position was changed (the engine\'s reading).', readingB: 'Allowed if it was not Summoned or Set this turn and its position was not changed by the player.', practical: 'Ask the judge. Using Book of Moon at the end of their turn avoids the question.' } }),

  mc('jb-deck-18', 'deck', 2,
    'Your opponent\'s Book of Moon flips your Bagooska (in Defense Position, 2 materials) face-down. What changes?',
    [
      ['It is face-down: its lock stops, its materials stay attached.', true, 'A face-down monster has no active effects; Xyz Materials stay.'],
      ['Its materials go to the GY.', false, 'They stay attached.'],
    ],
    'Face-down monsters have no effects: "unaffected" and "cannot be destroyed by battle" stop too.',
    [cardText('Book of Moon'), scope('rulings check ruling-book-of-moon')]),

  // Bagooska
  mc('jb-deck-19', 'deck', 2,
    'Your Bagooska is in face-up Defense Position. Which of their effects does it negate? (Pick all.)',
    [
      ['An on-field trigger of a monster that was in Defense Position when it activated.', true, 'Bagooska forces them to Defense Position first.'],
      ['Ash Blossom from the hand.', false, 'A monster in the hand is not in Defense Position.'],
      ['A monster\'s effect activated in the GY.', false, 'Not in Defense Position.'],
      ['An Ignition Effect of their Defense Position monster.', true, 'Any activated effect of a Defense Position monster.'],
    ],
    'Only activated effects of monsters that were in Defense Position on the field. Your Normal Monsters have no effects to negate: the lock only puts them in Defense Position, so they cannot attack while it is up.',
    [cardText('Number 41: Bagooska the Terribly Tired Tapir', 'negate the activated effects of monsters that were in Defense Position when that effect was activated'), guide('Gotchas (the fun part)')],
    { multi: true }),

  mc('jb-deck-20', 'deck', 2,
    'Bagooska: "Once per turn, during your Standby Phase, detach 1 material from this card. If you cannot, destroy it." It has 2 materials. How long does it stay?',
    [
      ['Your next two Standby Phases take a material; the third time it has none and is destroyed.', true, 'It must detach, and is destroyed when it cannot.'],
      ['Forever, as long as it stays in Defense Position.', false, 'Its lock does not stop the upkeep: it detaches in Defense Position too.'],
      ['Forever.', false, 'It uses up its materials.'],
    ],
    'Plan to replace it (or to trade it) within three turns. The detach happens in Attack or Defense Position alike.',
    [cardText('Number 41: Bagooska the Terribly Tired Tapir'), BAGOOSKA_UPKEEP]),

  mc('jb-deck-20b', 'deck', 3,
    'Your Bagooska is in face-up Defense Position, so its lock negates activated effects of Defense Position monsters. In your Standby Phase, does the lock stop Bagooska\'s own "detach 1 material from this card. If you cannot, destroy it"? Can your opponent chain to it?',
    [
      ['No and no: the upkeep is not an effect. It builds no Chain Block, so nothing negates it and nobody can respond to it. Bagooska detaches (or is destroyed) anyway.', true, 'Konami database: it is a condition for keeping the monster on the field, not an effect.'],
      ['Yes: the lock negates it, so Bagooska keeps its materials in Defense Position.', false, 'The lock negates activated effects; the upkeep is not an effect at all.'],
      ['The lock does not stop it, but your opponent can chain to it like any mandatory trigger.', false, 'No Chain Block is made: there is nothing to chain to.'],
    ],
    'Konami\'s OCG database (supplementary ruling, 2021-04-28) says the Standby Phase detach "is not treated as an effect: it is a condition for keeping this monster on the field", and no Chain Block is made. So it cannot be responded to or negated, and Bagooska\'s own Defense lock does not stop it: 2 materials = 2 more of your turns.',
    [cardText('Number 41: Bagooska the Terribly Tired Tapir', 'Once per turn, during your Standby Phase, detach 1 material from this card. If you cannot, destroy it.'), BAGOOSKA_UPKEEP]),

  mc('jb-deck-21', 'deck', 2,
    'Bagooska in ATTACK Position: what does it do?',
    [
      ['It cannot be destroyed by your opponent\'s card effects and cannot be targeted by their card effects; no lock.', true, 'The lock needs face-up Defense Position.'],
      ['The same lock.', false, 'Only in Defense Position.'],
    ],
    'Summon it in Defense Position for the lock.',
    [cardText('Number 41: Bagooska the Terribly Tired Tapir')]),

  // Eldlich
  mc('jb-deck-22', 'deck', 1,
    'Their center-zone monster "cannot be destroyed by card effects" (Elfnotes: Welcome Home). Can Eldlich\'s hand effect remove it?',
    [
      ['Yes: Eldlich SENDS it to the GY; that is not destruction.', true, '"send it to the GY".'],
      ['No, it is protected.', false, 'Protection from destruction does not stop sending.'],
    ],
    'Destroy, banish, send, return and Tribute are different verbs; protection names one of them.',
    [cardText('Eldlich the Golden Lord'), cardText('Elfnotes: Welcome Home'), digest('Effect types that matter', '"cannot be destroyed" does not stop banish/bounce/send/tribute')]),

  mc('jb-deck-23', 'deck', 2,
    'Eldlich returns from your GY and you Special Summon it. Until when is it 3500/3800 and indestructible by card effects?',
    [
      ['Until the end of your opponent\'s turn.', true, 'The text says so.'],
      ['Until the end of this turn.', false, 'It lasts through their turn.'],
      ['Forever.', false, 'It is temporary.'],
    ],
    'It is not protected from battle, banishing or sending.',
    [cardText('Eldlich the Golden Lord')]),

  // Paleozoic
  mc('jb-deck-24', 'deck', 2,
    'Paleozoic Olenoides was Special Summoned from your GY. Their Harpie\'s Feather Duster destroys "all Spells and Traps your opponent controls". Is Paleozoic destroyed?',
    [
      ['No: Summoned this way it is NOT treated as a Trap Card.', true, 'It is a Normal Monster (Aqua, Level 2).'],
      ['Yes, it is a Trap Card.', false, 'The text says it is not.'],
    ],
    'Unlike other Trap Monsters, Paleozoic stops being a Trap.',
    [cardText('Paleozoic Olenoides', '(This card is NOT treated as a Trap Card.)'), scope('§4 Trap Monsters / Paleozoic')]),

  mc('jb-deck-25', 'deck', 2,
    'Black Luster Soldier\'s trigger targets your Paleozoic Olenoides (Summoned from the GY) to banish it. What happens?',
    [
      ['Nothing: Paleozoic is unaffected by monster effects.', true, '"this card is unaffected by monster effects".'],
      ['It is banished.', false, 'Monster effects do not affect it.'],
    ],
    'Spells and Traps still affect it, and it is banished when it leaves the field.',
    [cardText('Paleozoic Olenoides')]),

  mc('jb-deck-26', 'deck', 1,
    'Your Summoned Paleozoic Olenoides is destroyed by battle. Where does it go?',
    [
      ['Banished.', true, '"banish it when it leaves the field".'],
      ['Your GY (so it can come back again).', false, 'It is banished.'],
    ],
    'One use from the GY, then it is gone.',
    [cardText('Paleozoic Olenoides')]),

  mc('jb-deck-27', 'deck', 3,
    'A Trap Card is activated. Must your Paleozoic Olenoides in the GY come out?',
    [
      ['Judge call. The app treats it as optional (the OCG text says "can").', true, 'The TCG print omits "you can".'],
      ['Definitely mandatory.', false, 'Not settled.'],
    ],
    'Ask the judge. It rarely hurts you to Summon it.',
    [scope('§4 Judge calls: Paleozoic Olenoides'), cardText('Paleozoic Olenoides')],
    { judgeCall: { readingA: 'Optional: you may leave it in the GY (the OCG text says "can"; the engine\'s reading).', readingB: 'Mandatory: the TCG text has no "you can", so it must be Summoned if possible.', practical: 'Ask the judge; plan as if it might be mandatory.' } }),

  // Mask of Restrict, TTT, Nibiru
  mc('jb-deck-28', 'deck', 3,
    'Mask of Restrict is face-up. They activate Light and Darkness Ritual and want to banish two Level 4 monsters from their GY "instead of" Tributing. Can they?',
    [
      ['Judge call. The app\'s reading: yes, banishing from the GY is not a Tribute; Tributes from the hand or field are forbidden.', true, 'Both readings are explained below.'],
      ['Definitely not.', false, 'Not settled: the other reading.'],
    ],
    'Mask always stops Tributes from the hand or field. Ask the judge about GY banishes before the match.',
    [scope('§4 Judge calls: Mask of Restrict vs a Ritual Summon'), cardText('Mask of Restrict'), cardText('Light and Darkness Ritual')],
    { judgeCall: { readingA: 'GY banishes are not Tributes: that part of the Ritual Summon is allowed (the engine\'s reading).', readingB: 'The whole Ritual Summon counts as Tributing and cannot be performed.', practical: 'Ask the judge before game 2. Either way, Mask stops the Ritual Summons that Tribute from the hand or field.' } }),

  mc('jb-deck-29', 'deck', 2,
    'Mask of Restrict is face-up on your field. Which of these are stopped? (Pick all.)',
    [
      ['Your own Tribute Summon of Eldlich.', true, 'Neither player can Tribute.'],
      ['Nibiru, the Primal Being (yours or theirs).', true, 'Nibiru Tributes the monsters.'],
      ['Azamina Ilia Silvia\'s negation (cost: Tribute this card).', true, 'A Tribute cost cannot be paid.'],
      ['An Xyz Summon.', false, 'Xyz Material is not Tributed.'],
    ],
    '"Neither player can Tribute cards" covers costs, Tribute Summons, Ritual Tributes and Nibiru.',
    [cardText('Mask of Restrict'), cardText('Azamina Ilia Silvia'), scope('§3 Tribute ban')],
    { multi: true }),

  mc('jb-deck-30', 'deck', 2,
    'When can you activate Triple Tactics Talent?',
    [
      ['After your opponent activated a monster effect during YOUR Main Phase this turn (for example Ash Blossom on your Lode).', true, 'The condition is on the card.'],
      ['After they activated any card this turn.', false, 'A monster effect, during your Main Phase.'],
      ['Any time in your Main Phase.', false, 'It needs the condition.'],
    ],
    'Their hand trap on your turn powers it up: draw 2, steal a monster, or look at their hand.',
    [cardText('Triple Tactics Talent'), scope('rulings check ruling-ttt')]),

  mc('jb-deck-31', 'deck', 2,
    'Nibiru, the Primal Being: when can you activate it?',
    [
      ['During the Main Phase, after your opponent has Normal or Special Summoned 5 or more monsters this turn.', true, 'A Quick Effect from your hand.'],
      ['After their 5th activation.', false, 'Summons, not activations.'],
    ],
    'It Tributes every face-up monster on the field (yours too), Summons itself, and gives them a Token with the combined original ATK/DEF.',
    [cardText('Nibiru, the Primal Being')]),

  // Drillbeam, Roar
  mc('jb-deck-32', 'deck', 1,
    'Primite Drillbeam: when do you NOT need to reveal a card?',
    [
      ['When you control a Normal Monster (or a Level 5+ "Primite" monster).', true, 'Then it can be activated without revealing.'],
      ['Never: you always reveal.', false, 'Controlling a Normal Monster waives the reveal.'],
    ],
    'Otherwise reveal a "Primite" card or a Normal Monster from your hand.',
    [cardText('Primite Drillbeam')]),

  mc('jb-deck-33', 'deck', 3,
    'Primite Roar resolves with Arc Pendulum on your field (declared). Later that turn, Lordly Lode Summons another Arc Pendulum. Is the new one protected from battle destruction?',
    [
      ['Judge call. The app\'s reading: no, Roar covers the monsters you controlled when it resolved.', true, 'Both readings below.'],
      ['Definitely yes.', false, 'Not settled.'],
    ],
    'Activate Roar after your monsters are on the field.',
    [scope('§4 Judge calls: Primite Roar\'s protection scope'), cardText('Primite Roar')],
    { judgeCall: { readingA: 'The protection applies to the monsters you control when Roar resolves (the engine\'s conservative reading).', readingB: 'It is a floating effect for the whole period, so monsters with that name Summoned later are covered too.', practical: 'Summon first, then Roar. Ask the judge if you must rely on it.' } }),

  mc('jb-deck-34', 'deck', 3,
    'You control monsters and activate Primite Roar (its Summon from the Deck cannot happen). Can your opponent chain Ash Blossom to it?',
    [
      ['Judge call. The app lets them: the effect includes a Special Summon from the Deck.', true, 'Both readings below.'],
      ['Definitely not.', false, 'Not settled.'],
    ],
    'Assume Ash can hit Roar.',
    [scope('§4 Judge calls: Primite Roar vs Ash Blossom'), cardText('Primite Roar'), cardText('Ash Blossom & Joyous Spring')],
    { judgeCall: { readingA: 'Ash can be chained: Roar\'s effect includes "Special Summon … from your Deck" (the engine\'s reading).', readingB: 'Ash cannot, because the Summon cannot happen when you control monsters.', practical: 'Play as if Ash can hit it.' } }),

  mc('jb-deck-35', 'deck', 2,
    'Primite Roar\'s GY effect: which opponent action lets you use it?',
    [
      ['A Normal Summon.', true, '"If your opponent Normal Summons a monster".'],
      ['Any Special Summon.', false, 'Normal Summons only.'],
    ],
    'Banish it from the GY, target your Normal Monster, banish 1 monster with less ATK.',
    [cardText('Primite Roar')]),

  // Damage numbers, Extra Deck
  mc('jb-deck-36', 'deck', 1,
    'Their monster (original 2500, currently 3000 ATK) attacks. Magic Cylinder deals how much?',
    [
      ['3000: its ATK now.', true, '"equal to its ATK".'],
      ['2500.', false, 'That is Ring of Destruction\'s rule (original ATK).'],
    ],
    'Cylinder: current ATK. Ring: original ATK.',
    [cardText('Magic Cylinder'), cardText('Ring of Destruction')]),

  mc('jb-deck-37', 'deck', 2,
    'Divine Arsenal AA-ZEUS: when can you Xyz Summon it on top of your Xyz Monster?',
    [
      ['In your Main Phase of a turn in which an Xyz Monster battled (once per turn).', true, 'Battle first, then Main Phase 2.'],
      ['Only if the Xyz Monster you stack it on attacked this turn.', false, '"If an Xyz Monster battled this turn": any Xyz Monster, yours or theirs, attacking or being attacked.'],
      ['Any time.', false, 'It needs an Xyz Monster to have battled this turn.'],
      ['During the Battle Phase.', false, 'Xyz Summons need your Main Phase.'],
    ],
    'Any Xyz Monster that battled counts (their Xyz attacked by your monster, too); you then stack AA-ZEUS on an Xyz Monster you control. Its wipe (detach 2) sends every other card to the GY, ignoring destruction protection.',
    [cardText('Divine Arsenal AA-ZEUS - Sky Thunder', 'if an Xyz Monster battled this turn, you can also Xyz Summon "Divine Arsenal AA-ZEUS - Sky Thunder" by using 1 Xyz Monster you control as material'), scope('§3 Summon procedures')]),

  mc('jb-deck-38', 'deck', 2,
    'Raider\'s Knight ranks up into Arc Rebellion Xyz Dragon: "destroy it during your opponent\'s next End Phase". What happens then?',
    [
      ['Nothing: Arc Rebellion (Xyz Summoned) cannot be destroyed by card effects.', true, 'The rank-up counts as an Xyz Summon.'],
      ['Arc Rebellion is destroyed.', false, 'It is protected.'],
    ],
    'Raider\'s Knight\'s drawback does nothing to Arc Rebellion.',
    [cardText('Raider\'s Knight'), cardText('Arc Rebellion Xyz Dragon'), scope('rulings check raiders-arc-rebellion')]),

  mc('jb-deck-39', 'deck', 1,
    'You activate Dark Ruler No More. Can you still win with battle damage this turn?',
    [
      ['No: for the rest of the turn after it resolves, your opponent takes no damage.', true, 'It is a going-second breaker, not a finisher.'],
      ['Yes, if you negate their monsters first.', false, 'No damage at all.'],
    ],
    'Neither player can activate monster effects in response to its activation.',
    [cardText('Dark Ruler No More')]),

  mc('jb-deck-40', 'deck', 3,
    'Daigusto Emeral: "Target 3 monsters in your GY; shuffle all 3 into the Deck, then draw 1 card." In response, one target leaves your GY. What happens?',
    [
      ['Judge call. The app shuffles the 2 that remain and you do not draw.', true, 'Both readings below.'],
      ['Definitely: shuffle 2 and draw.', false, 'Not settled.'],
    ],
    'Ask the judge if it matters.',
    [scope('§4 Judge calls: Daigusto Emeral'), cardText('Daigusto Emeral')],
    { judgeCall: { readingA: 'The remaining targets are shuffled and you do not draw (the engine\'s reading).', readingB: 'Shuffle what remains and draw anyway, or nothing happens at all.', practical: 'Ask the judge.' } }),
];

// ---------------------------------------------------------------------------------------------
// Primite Traps vs the meta decks
// ---------------------------------------------------------------------------------------------

const META_QUESTIONS: JudgeQuestion[] = [
  mc('jb-meta-01', 'meta', 2,
    'Black Luster Soldier is "unaffected by your opponent\'s activated effects, unless they target this card, also cannot be destroyed by battle". Which of your cards deal with it? (Pick all.)',
    [
      ['Primite Drillbeam', true, 'It targets: negate and banish.'],
      ['Magic Cylinder when it attacks', true, 'It targets the attacker (the attack is negated, they take 3000).'],
      ['Torrential Tribute', false, 'No target: unaffected.'],
      ['Attacking it with a bigger monster', false, 'It cannot be destroyed by battle.'],
    ],
    'Against M1\'s bosses, targeting is everything.',
    [cardText(BLS), metaMap('M1_map §1 Deck identity')],
    { multi: true }),

  mc('jb-meta-02', 'meta', 2,
    'Black Chaos with a Ritual Spell in their GY is "unaffected by your opponent\'s activated effects". How can you deal with it? (Pick all.)',
    [
      ['Destroy it in battle (it has no battle protection).', true, 'Arc Pendulum with Lordly Lode\'s bonus.'],
      ['Bagooska\'s lock stops its banish (a continuous effect).', true, 'Continuous effects are not activated.'],
      ['Primite Drillbeam (it targets).', false, 'Targeting does not help: every activated effect.'],
      ['Banish the Ritual Spell from their GY first (D.D. Crow, Side Deck).', true, 'Then the immunity is off.'],
    ],
    'Know the difference between BLS ("unless they target") and Black Chaos (every activated effect).',
    [cardText('Black Chaos'), metaMap('M1_map §6 note (h)')],
    { multi: true }),

  mc('jb-meta-03', 'meta', 2,
    'Magician of Dark Chaos is up. You Drillbeam their face-up Mind Shuffle. Result?',
    [
      ['Mind Shuffle is negated but not banished: the Magician protects their Spells/Traps from banishing.', true, '"and if you do, banish it": the negation happens, the banish cannot.'],
      ['Nothing happens.', false, 'Mind Shuffle itself is not unaffected.'],
      ['It is banished.', false, 'Protected.'],
    ],
    'Hit the Magician (it can be targeted) instead.',
    [cardText(MODC), cardText('Primite Drillbeam'), scope('§3 Banish protection')]),

  mc('jb-meta-04', 'meta', 2,
    'M3 controls Elfnotes: Welcome Home and Lucina in the center zone. You activate Torrential Tribute. What happens?',
    [
      ['Every monster is destroyed except Lucina (center, protected from card-effect destruction).', true, 'Welcome Home protects the center monster only.'],
      ['All monsters are destroyed.', false, 'The center one survives.'],
    ],
    'Eldlich (send) or Drillbeam (banish) remove the center monster.',
    [cardText('Elfnotes: Welcome Home'), metaMap('M3_map §5 Choke points')]),

  mc('jb-meta-05', 'meta', 2,
    'You Infinite Impermanence Kewl Tune Cue on their turn. What else stops besides its current effect?',
    [
      ['Its "a Tuner in your hand can be used as material" clause, for the rest of the turn.', true, 'Impermanence negates all its effects this turn.'],
      ['Nothing else.', false, 'Negation covers every effect of the card this turn.'],
    ],
    'M2\'s Synchro Summons with a hand Tuner depend on that clause.',
    [cardText('Kewl Tune Cue'), cardText('Infinite Impermanence'), metaMap('M2_map §6 (h)')]),

  mc('jb-meta-06', 'meta', 2,
    'Super Polymerization can use monsters from EITHER field as material. What does that mean for your Bagooska?',
    [
      ['They can fuse it away, and you cannot respond to Super Polymerization.', true, 'It is their going-second breaker (M5, M7, M8).'],
      ['Nothing: they can only use their own monsters.', false, '"either field".'],
    ],
    'Respond earlier (to what they do before it) or answer the Fusion Monster once it lands.',
    [cardText('Super Polymerization'), metaMap('M7_map §1 Deck identity')]),

  mc('jb-meta-07', 'meta', 2,
    'M8\'s Aiwass banishes itself as the cost to search. Can you answer the search with Infinite Impermanence?',
    [
      ['No: Aiwass has left the field, there is nothing to target. Use Ash Blossom.', true, 'The cost was paid before you could respond.'],
      ['Yes, target Aiwass.', false, 'It is no longer on the field.'],
    ],
    'Costs happen first: check what is still there to target.',
    [cardText('Aiwass, Divine Spirit of the Law'), rulebook('Glossary: Pay a Cost')]),

  mc('jb-meta-08', 'meta', 2,
    'M5\'s Mitsurugi no Miko, Wousu Special Summons itself by Tributing 1 of their Reptiles and 1 monster YOU control. Your Mask of Restrict is face-up. Can they?',
    [
      ['No: neither player can Tribute.', true, 'Its procedure Tributes.'],
      ['Yes: a procedure is not an effect.', false, 'Mask stops all Tributes.'],
    ],
    'Mask of Restrict is the best Side Deck card against Mitsurugi.',
    [cardText('Mask of Restrict'), cardText('Mitsurugi no Miko, Wousu'), metaMap('M5_map §1 Deck identity')]),

  mc('jb-meta-09', 'meta', 2,
    'Accesscode Talker: "Your opponent cannot activate cards or effects in response to this card\'s effect activations." It activates its destroy. Can you chain Infinite Impermanence?',
    [
      ['No: nothing can be chained to it. Answer it before (right after its Summon) or when it attacks.', true, 'Unrespondable.'],
      ['Yes, Imperm is a Trap.', false, 'No responses at all.'],
    ],
    'Torrential or Bottomless right after its Link Summon, or Storming Mirror Force when it attacks.',
    [cardText('Accesscode Talker')]),

  mc('jb-meta-10', 'meta', 2,
    'M1\'s Griffoh discards itself to Set Mind Shuffle from the Deck. What can your hand traps do?',
    [
      ['Nothing: a Set is not an add, a Special Summon or a send.', true, 'Wait for Mind Shuffle\'s search.'],
      ['Ash Blossom negates it.', false, 'Not one of Ash\'s categories.'],
    ],
    'Setting from the Deck is not searching.',
    [metaMap('M1_map §4 Line A step 2'), cardText('Ash Blossom & Joyous Spring')]),
];

// ---------------------------------------------------------------------------------------------
// Tournament procedure
// ---------------------------------------------------------------------------------------------

const TOURNAMENT_QUESTIONS: JudgeQuestion[] = [
  mc('jb-tourn-01', 'tournament', 1,
    'You won game 1. Who chooses first or second in game 2?',
    [
      ['Your opponent (the loser of game 1).', true, 'The loser of the previous Duel decides.'],
      ['You.', false, 'The loser decides.'],
    ],
    'Rulebook: Preparing to Duel.',
    [rulebook('Preparing to Duel'), digest('Deck construction')]),

  mc('jb-tourn-02', 'tournament', 1,
    'Deck size limits?',
    [
      ['Main 40–60, Extra up to 15, Side up to 15.', true, 'Standard limits.'],
      ['Main exactly 40.', false, '40 is the minimum.'],
    ],
    'Primite Traps plays exactly 40: every extra card makes your best cards rarer.',
    [digest('Deck construction'), rulebook('Things you need to Duel')]),

  mc('jb-tourn-03', 'tournament', 2,
    'Called by the Grave is Limited. You play 1 in the Main Deck. Can you add a second copy in the Side Deck?',
    [
      ['No: Limited means 1 copy across Main, Extra and Side combined.', true, 'The copy limit counts all three.'],
      ['Yes: the Side Deck is separate.', false, 'It counts.'],
    ],
    'Your list plays 1 Nibiru in the Main Deck and 1 in the Side: fine, Nibiru is not Limited.',
    [digest('Deck construction', 'Max 3 copies of a card by name across Main+Extra+Side, lowered by the Forbidden & Limited list')]),

  mc('jb-tourn-04', 'tournament', 1,
    'After game 1 you side in Mask of Restrict and D.D. Crow. What must stay the same?',
    [
      ['The number of cards in your Side Deck (so 2 cards come out of your deck).', true, 'Siding is card-for-card.'],
      ['Nothing.', false, 'Side Deck count is checked.'],
    ],
    'Keep your Main Deck at 40.',
    [rulebook('Preparing to Duel'), digest('Deck construction', 'Side decking is 1-for-1 between games')]),

  mc('jb-tourn-05', 'tournament', 1,
    'Your opponent asks how many cards you hold and your LP. Must you answer?',
    [
      ['Yes, truthfully: hand size, GYs and LP are public knowledge.', true, 'You may also look at their GY with permission, without reordering it.'],
      ['No.', false, 'Public knowledge.'],
    ],
    'Rulebook: Public Knowledge.',
    [rulebook('Public Knowledge')]),

  mc('jb-tourn-06', 'tournament', 1,
    'Lordly Lode adds Primite Roar from your Deck. What must you do afterwards?',
    [
      ['Shuffle your Deck and let your opponent shuffle or cut.', true, 'After any search of the Deck.'],
      ['Nothing.', false, 'Always shuffle after looking through the Deck.'],
    ],
    'Same after Lode or Roar Summons from the Deck.',
    [rulebook('Glossary: Search your Deck', 'You must shuffle your Deck after any time you search it and let your opponent shuffle or cut.')]),

  mc('jb-tourn-07', 'tournament', 1,
    'You declare "Gil Garth" for Lordly Lode. What must your opponent be able to see?',
    [
      ['The declared name, clearly (say it out loud), and the card you Summon.', true, 'Declarations are public.'],
      ['Nothing, you just Summon.', false, 'Declare the name.'],
    ],
    'Say the name, then show the card you take from the Deck.',
    [cardText('Primite Lordly Lode', 'You can declare 1 Normal Monster Card name'), rulebook('Public Knowledge')]),
];

// ---------------------------------------------------------------------------------------------
// "Can I respond?" drills (run on the real engine: src/judge/respond.ts)
// ---------------------------------------------------------------------------------------------

const RESPOND_DRILLS: JudgeQuestion[] = [
  respond('jb-resp-01', 'meta', 1,
    goingSecond(['Ash Blossom & Joyous Spring', 'Infinite Impermanence', 'Droll & Lock Bird'], { lp: 8000, handHidden: 4, spellTraps: [{ card: 'Mind Shuffle', zone: 'S3', faceUp: true }], deck: ['Skull Archfiend of Chaos'] }),
    { by: 'opp', card: 'Mind Shuffle', action: 'Mind Shuffle\'s effect: add Skull Archfiend of Chaos from the Deck, then discard 1.', tags: ['faceUpSpellTrapEffect', 'search'] },
    [
      ['Ash Blossom & Joyous Spring', HAND, true, 'It adds from the Deck to the hand.'],
      ['Infinite Impermanence', HAND, false, 'You control no cards, but they control no face-up monster to target.'],
      ['Droll & Lock Bird', HAND, false, 'Nothing has been added yet: Droll comes after an add.'],
    ],
    'Ash negates the search now; Droll could stop the NEXT add once this one resolves.',
    [cardText('Mind Shuffle'), cardText('Ash Blossom & Joyous Spring'), cardText('Droll & Lock Bird')]),

  respond('jb-resp-02', 'meta', 1,
    goingSecond(['Ash Blossom & Joyous Spring', 'Infinite Impermanence', 'Droll & Lock Bird'], { lp: 8000, handHidden: 4, hand: ['Griffoh'], deck: ['Mind Shuffle'] }),
    { by: 'opp', card: 'Griffoh', action: 'Griffoh (Quick Effect, discarded as the cost): Set Mind Shuffle from the Deck.', tags: ['handEffect', 'setFromDeck'] },
    [
      ['Ash Blossom & Joyous Spring', HAND, false, 'A Set from the Deck is not one of its categories.'],
      ['Infinite Impermanence', HAND, false, 'No face-up monster to target.'],
      ['Droll & Lock Bird', HAND, false, 'Nothing was added.'],
    ],
    'Sometimes the right answer is "nothing can". Wait for the search.',
    [metaMap('M1_map §4 Line A step 2'), cardText('Griffoh')]),

  respond('jb-resp-03', 'meta', 1,
    theirs({ lp: 8000, hand: ['Ash Blossom & Joyous Spring'], spellTraps: setTraps('Bottomless Trap Hole', 'Torrential Tribute') }, { lp: 8000, handHidden: 2, hand: ['Black Chaos', MODC] }),
    { by: 'opp', card: 'Black Chaos', action: 'Special Summons Black Chaos by its own procedure (shuffling Magician of Dark Chaos into the Deck). No Ritual Spell is in their GY.', tags: ['inherentSummon', 'ssFromHand'] },
    [
      ['Bottomless Trap Hole', SET, true, 'Their successful Summon of a 3000 ATK monster.'],
      ['Torrential Tribute', SET, true, 'Any successful Summon.'],
      ['Ash Blossom & Joyous Spring', HAND, false, 'Nothing was activated, and it is not from the Deck.'],
    ],
    'Inherent Summons start no Chain: hand traps have nothing to negate, Summon Traps answer the monster.',
    [cardText('Black Chaos'), cardText('Bottomless Trap Hole'), digest('Summoning windows')]),

  respond('jb-resp-04', 'meta', 2,
    theirs({ lp: 8000, spellTraps: setTraps('Bottomless Trap Hole', 'Torrential Tribute') }, { lp: 8000, handHidden: 2, hand: ['Black Chaos', MODC], gy: ['Light and Darkness Ritual'] }, 'Light and Darkness Ritual is in their GY.'),
    { by: 'opp', card: 'Black Chaos', action: 'Special Summons Black Chaos by its own procedure. A Ritual Spell is in their GY.', tags: ['inherentSummon', 'ssFromHand'] },
    [
      ['Bottomless Trap Hole', SET, true, 'Legal (the Summon succeeded), but Black Chaos is unaffected.', false],
      ['Torrential Tribute', SET, true, 'Legal, but Black Chaos is unaffected.', false],
    ],
    'Legal is not the same as useful: read the boss\'s protection first.',
    [cardText('Black Chaos', 'While you have a Ritual Spell in your GY, this card is unaffected by your opponent\'s activated effects.')]),

  respond('jb-resp-05', 'meta', 2,
    theirs({ lp: 8000, hand: ['Ash Blossom & Joyous Spring'], spellTraps: setTraps('Infinite Impermanence', 'Torrential Tribute') }, { lp: 8000, handHidden: 3, hand: ['Kewl Tune Cue'], deck: ['Kewl Tune Reco'] }),
    { by: 'opp', card: 'Kewl Tune Cue', action: 'Normal Summons Kewl Tune Cue; its trigger Special Summons Kewl Tune Reco from the Deck.', tags: ['normalSummon', 'monsterEffectOnField', 'ssFromDeck'] },
    [
      ['Ash Blossom & Joyous Spring', HAND, true, 'A Special Summon from the Deck.'],
      ['Infinite Impermanence', SET, true, 'Target Cue: its effect is negated.'],
      ['Torrential Tribute', SET, true, 'Legal (Cue was just Summoned), but destroying Cue does not stop its effect: Reco still arrives.', false],
    ],
    'An effect already on the Chain resolves even if its monster is gone. Negate it instead.',
    [cardText('Kewl Tune Cue'), cardText('Torrential Tribute'), scope('§2 "When a monster is Summoned"')]),

  respond('jb-resp-06', 'meta', 2,
    goingSecond(['Ash Blossom & Joyous Spring', 'Droll & Lock Bird'], { lp: 8000, handHidden: 3, monsters: [{ card: 'Kewl Tune Reco', zone: 'M3', position: 'atk', summonedBy: 'normal', summonedThisTurn: true }], deck: ['Kewl Tune Mix'] }),
    { by: 'opp', card: 'Kewl Tune Reco', action: 'Reco\'s trigger: add Kewl Tune Mix from the Deck (their first search this turn).', tags: ['monsterEffectOnField', 'search'] },
    [
      ['Ash Blossom & Joyous Spring', HAND, true, 'It adds from the Deck.'],
      ['Droll & Lock Bird', HAND, false, 'Only after a card has been added.'],
    ],
    'Droll is for the second search: let the first resolve, then Droll.',
    [cardText('Droll & Lock Bird'), cardText('Kewl Tune Reco')]),

  respond('jb-resp-07', 'meta', 3,
    theirs({ lp: 8000, hand: ['Book of Moon'], spellTraps: setTraps('Infinite Impermanence', 'Torrential Tribute', 'Bottomless Trap Hole') }, { lp: 8000, handHidden: 2, hand: ['Light and Darkness Ritual', BLS] }),
    { by: 'opp', card: BLS, action: 'Light and Darkness Ritual Ritual Summons Black Luster Soldier; its trigger targets one of your Set cards to banish it.', tags: ['ritualSummon', 'monsterEffectOnField', 'banish'] },
    [
      ['Infinite Impermanence', SET, true, 'It targets BLS: its trigger is negated.'],
      ['Torrential Tribute', SET, true, 'Legal (BLS was just Summoned), but BLS is unaffected by it.', false],
      ['Bottomless Trap Hole', SET, true, 'Legal, but BLS is unaffected by it.', false],
      ['Book of Moon', HAND, false, 'A Quick-Play Spell from the hand works only on your own turn.'],
    ],
    'Against "unless they target this card", only your targeting cards work.',
    [cardText(BLS), cardText('Infinite Impermanence'), cardText('Book of Moon')]),

  respond('jb-resp-08', 'meta', 1,
    theirs({ lp: 8000, hand: ['Ash Blossom & Joyous Spring'], spellTraps: setTraps('Torrential Tribute', 'Storming Mirror Force') }, { lp: 8000, handHidden: 2, hand: ['Light and Darkness Ritual', BLS] }),
    { by: 'opp', card: 'Light and Darkness Ritual', action: 'activates Light and Darkness Ritual (Ritual Spell): Ritual Summon Black Luster Soldier from the hand.', tags: ['spellActivation', 'ritualSpell', 'ritualSummon'] },
    [
      ['Ash Blossom & Joyous Spring', HAND, false, 'It Summons from the hand, not the Deck.'],
      ['Torrential Tribute', SET, false, 'Nothing has been Summoned yet.'],
      ['Storming Mirror Force', SET, false, 'No attack.'],
    ],
    'Your deck cannot negate a Ritual Spell. Answer the monster after it lands (with a targeting card for BLS).',
    [cardText('Light and Darkness Ritual'), cardText('Torrential Tribute')]),

  respond('jb-resp-09', 'meta', 1,
    theirs({ lp: 8000, spellTraps: setTraps('Storming Mirror Force', 'Magic Cylinder', 'Ring of Destruction', 'Bottomless Trap Hole') },
      { lp: 8000, handHidden: 2, monsters: [{ card: 'Kewl Tune B2B', zone: 'M3', position: 'atk', summonedBy: 'synchro' }] }, undefined, 4, 'battle-step'),
    { by: 'opp', card: 'Kewl Tune B2B', action: 'Kewl Tune B2B (3200 ATK) declares a direct attack.', tags: ['attack'] },
    [
      ['Storming Mirror Force', SET, true, 'Returns it to the Extra Deck.'],
      ['Magic Cylinder', SET, true, 'Negates the attack; they take 3200.'],
      ['Ring of Destruction', SET, true, 'Their turn, 3200 ≤ their LP: destroyed (you take 3200, then they take 3200).'],
      ['Bottomless Trap Hole', SET, false, 'No Summon.'],
    ],
    'Three answers; the best one depends on the LP and what else they have.',
    [cardText('Storming Mirror Force'), cardText('Magic Cylinder'), cardText('Ring of Destruction')]),

  respond('jb-resp-10', 'meta', 2,
    theirs({ lp: 8000, spellTraps: setTraps('Storming Mirror Force', 'Magic Cylinder', 'Ring of Destruction') },
      { lp: 8000, handHidden: 2, monsters: [{ card: BLS, zone: 'M3', position: 'atk', summonedBy: 'ritual' }] }, undefined, 4, 'battle-step'),
    { by: 'opp', card: BLS, action: 'Black Luster Soldier (3000 ATK) declares a direct attack.', tags: ['attack'] },
    [
      ['Storming Mirror Force', SET, true, 'Legal, but it does not target: BLS is unaffected.', false],
      ['Magic Cylinder', SET, true, 'It targets the attacker: negated, 3000 to them.'],
      ['Ring of Destruction', SET, true, 'It targets: BLS is destroyed (it is only protected from battle).'],
    ],
    'Against BLS, choose the Trap that targets.',
    [cardText(BLS), cardText('Magic Cylinder'), cardText('Storming Mirror Force')]),

  respond('jb-resp-11', 'meta', 2,
    theirs({ lp: 8000, hand: ['Ash Blossom & Joyous Spring'], spellTraps: setTraps('Infinite Impermanence', 'Bottomless Trap Hole', 'Torrential Tribute') },
      { lp: 8000, handHidden: 2, monsters: [{ card: 'Elfnote Lucina', zone: 'M3', position: 'atk', summonedBy: 'special' }], spellTraps: [{ card: 'Elfnotes: Welcome Home', zone: 'S2', faceUp: true }], deck: ['Elfnote Power Patron'] }),
    { by: 'opp', card: 'Elfnotes: Welcome Home', action: 'Welcome Home\'s effect: Special Summon Elfnote Power Patron from the Deck in Defense Position.', tags: ['faceUpSpellTrapEffect', 'ssFromDeck'] },
    [
      ['Ash Blossom & Joyous Spring', HAND, true, 'A Special Summon from the Deck.'],
      ['Infinite Impermanence', SET, true, 'Legal on Lucina, but Welcome Home is a Spell: its effect goes on.', false],
      ['Bottomless Trap Hole', SET, false, 'Nothing has been Summoned yet.'],
      ['Torrential Tribute', SET, false, 'Nothing has been Summoned yet.'],
    ],
    'The effect of a face-up Spell is answered by Ash (Deck Summon), not by a monster negation.',
    [cardText('Elfnotes: Welcome Home'), cardText('Ash Blossom & Joyous Spring')]),

  respond('jb-resp-12', 'meta', 1,
    theirs({ lp: 8000, hand: ['Ash Blossom & Joyous Spring', 'Infinite Impermanence'], spellTraps: setTraps('Bottomless Trap Hole') }, { lp: 8000, handHidden: 3, hand: ['Elfnote Lucina'] }),
    { by: 'opp', card: 'Elfnote Lucina', action: 'Special Summons Elfnote Lucina (2500 ATK) to the center Main Monster Zone by its own procedure.', tags: ['inherentSummon', 'ssFromHand'] },
    [
      ['Bottomless Trap Hole', SET, true, 'Their successful Summon of a 2500 ATK monster.'],
      ['Ash Blossom & Joyous Spring', HAND, false, 'An inherent Summon from the hand: nothing to negate.'],
      ['Infinite Impermanence', HAND, false, 'You control a card (the Set Bottomless): not from the hand.'],
    ],
    'Impermanence from the hand needs an empty field on your side.',
    [cardText('Elfnote Lucina'), cardText('Infinite Impermanence')]),

  respond('jb-resp-13', 'meta', 1,
    goingSecond(['Ash Blossom & Joyous Spring', 'Infinite Impermanence', 'Droll & Lock Bird'], {
      lp: 8000, handHidden: 3, monsters: [{ card: 'Aiwass, Divine Spirit of the Law', zone: 'M3', position: 'atk', summonedBy: 'special', summonedThisTurn: true }], deck: ['Aleister the Reminiscent'],
    }),
    { by: 'opp', card: 'Aiwass, Divine Spirit of the Law', action: 'Aiwass\'s effect (cost: banish itself): add Aleister the Reminiscent from the Deck.', tags: ['monsterEffectOnField', 'search', 'banish'] },
    [
      ['Ash Blossom & Joyous Spring', HAND, true, 'It adds from the Deck.'],
      ['Infinite Impermanence', HAND, false, 'Aiwass banished itself as the cost: no monster to target.'],
      ['Droll & Lock Bird', HAND, false, 'Nothing added yet.'],
    ],
    'Costs are paid before you can respond.',
    [cardText('Aiwass, Divine Spirit of the Law'), rulebook('Glossary: Pay a Cost')]),

  respond('jb-resp-14', 'meta', 2,
    goingSecond(['Ash Blossom & Joyous Spring', 'Infinite Impermanence', 'Droll & Lock Bird'], {
      lp: 8000, handHidden: 3, hand: ['Branded Fusion'], monsters: [{ card: 'Aluber the Jester of Despia', zone: 'M3', position: 'atk', summonedBy: 'normal', summonedThisTurn: true }],
      deck: ['Fallen of Albaz'], extra: ['Albion the Branded Dragon'], normalSummonUsed: true,
    }),
    { by: 'opp', card: 'Branded Fusion', action: 'activates Branded Fusion: Fusion Summon Albion using Fallen of Albaz from the Deck and a monster.', tags: ['spellActivation', 'fusionSummon', 'sendFromDeck'] },
    [
      ['Ash Blossom & Joyous Spring', HAND, true, 'It sends a card from the Deck to the GY.'],
      ['Infinite Impermanence', HAND, true, 'Legal on Aluber (you control no cards), but it does not stop the Spell.', false],
      ['Droll & Lock Bird', HAND, false, 'Nothing was added from the Deck this turn.'],
    ],
    'Ash has three categories: add from the Deck, Special Summon from the Deck, send from the Deck to the GY.',
    [cardText('Branded Fusion'), cardText('Ash Blossom & Joyous Spring')]),

  respond('jb-resp-15', 'meta', 2,
    goingSecond(['Ash Blossom & Joyous Spring', 'Infinite Impermanence'], {
      lp: 8000, handHidden: 3, monsters: [{ card: 'Sky Striker Ace - Raye', zone: 'M3', position: 'atk', summonedBy: 'normal', summonedThisTurn: true }], extra: ['Sky Striker Ace = Zero'], normalSummonUsed: true,
    }),
    { by: 'opp', card: 'Sky Striker Ace - Raye', action: 'Raye (Quick Effect, cost: Tribute itself): Special Summon Sky Striker Ace = Zero from the Extra Deck.', tags: ['monsterEffectOnField', 'tribute', 'ssFromExtra'] },
    [
      ['Ash Blossom & Joyous Spring', HAND, false, 'From the Extra Deck, not the Main Deck.'],
      ['Infinite Impermanence', HAND, false, 'Raye was Tributed as the cost: no monster to target.'],
    ],
    '"Special Summon from the Deck" never includes the Extra Deck.',
    [cardText('Sky Striker Ace - Raye'), cardText('Ash Blossom & Joyous Spring')]),

  respond('jb-resp-16', 'meta', 2,
    theirs({ lp: 8000, monsters: [{ card: 'Gil Garth', zone: 'M3', position: 'atk' }], spellTraps: setTraps('Infinite Impermanence', 'Torrential Tribute') },
      { lp: 8000, handHidden: 2, hand: ['Super Polymerization'], monsters: [{ card: 'Fallen of Albaz', zone: 'M3', position: 'atk', summonedBy: 'normal' }] }),
    { by: 'opp', card: 'Super Polymerization', action: 'activates Super Polymerization (discarding 1): Fusion Summon using Fallen of Albaz and your Gil Garth.', tags: ['quickPlayActivation', 'fusionSummon', 'unrespondable'] },
    [
      ['Infinite Impermanence', SET, false, 'Neither player can respond to Super Polymerization\'s activation.'],
      ['Torrential Tribute', SET, false, 'No response is allowed (and nothing was Summoned yet).'],
    ],
    'Wait for the Fusion Monster to land, then answer it.',
    [cardText('Super Polymerization')]),

  respond('jb-resp-17', 'deck', 2,
    theirs({ lp: 8000, hand: ['Ash Blossom & Joyous Spring'], gy: ['Paleozoic Olenoides'] }, { lp: 8000, handHidden: 2, spellTraps: [{ card: 'Mind Shuffle', zone: 'S3', faceUp: false }], deck: [BLS, 'Skull Archfiend of Chaos'] }),
    { by: 'opp', card: 'Mind Shuffle', action: 'activates their Set Mind Shuffle (a Trap Card activation).', tags: ['trapActivation'] },
    [
      ['Paleozoic Olenoides', GY, true, 'A Trap Card was activated (theirs counts): Special Summon it from your GY. It does not stop Mind Shuffle.', false],
      ['Ash Blossom & Joyous Spring', HAND, false, 'Activating Mind Shuffle adds nothing; its search is a later effect.'],
    ],
    'Their Traps feed your Paleozoic too.',
    [cardText('Paleozoic Olenoides'), cardText('Mind Shuffle')]),

  respond('jb-resp-18', 'meta', 1,
    theirs({ lp: 8000, hand: ['Ash Blossom & Joyous Spring'], spellTraps: setTraps('Bottomless Trap Hole', 'Torrential Tribute') }, { lp: 8000, handHidden: 2, hand: ['Diabellstar the Black Witch'], deck: ['Deception of the Sinful Spoils'] }),
    { by: 'opp', card: 'Diabellstar the Black Witch', action: 'Special Summons Diabellstar (2500 ATK) from the hand by sending 1 card to the GY (its own procedure).', tags: ['inherentSummon', 'ssFromHand'] },
    [
      ['Bottomless Trap Hole', SET, true, 'Their successful Summon of a 2500 ATK monster.'],
      ['Torrential Tribute', SET, true, 'Any successful Summon.'],
      ['Ash Blossom & Joyous Spring', HAND, false, 'No activation to negate.'],
    ],
    'Answer the Summon before Diabellstar\'s trigger Sets a Sinful Spoils card.',
    [cardText('Diabellstar the Black Witch'), cardText('Bottomless Trap Hole')]),

  respond('jb-resp-19', 'meta', 1,
    theirs({ lp: 8000, spellTraps: setTraps('Bottomless Trap Hole', 'Torrential Tribute') }, { lp: 8000, handHidden: 2, hand: ['Kewl Tune Reco'] }),
    { by: 'opp', card: 'Kewl Tune Reco', action: 'Normal Summons Kewl Tune Reco (1500 ATK).', tags: ['normalSummon'] },
    [
      ['Bottomless Trap Hole', SET, true, '1500 is "1500 or more".'],
      ['Torrential Tribute', SET, true, 'Any successful Summon.'],
    ],
    'Exactly 1500 counts for Bottomless.',
    [cardText('Bottomless Trap Hole'), cardText('Kewl Tune Reco')]),

  respond('jb-resp-20', 'meta', 1,
    theirs({ lp: 8000, spellTraps: setTraps('Bottomless Trap Hole', 'Torrential Tribute') }, { lp: 8000, handHidden: 2, hand: ['Kewl Tune Cue'] }),
    { by: 'opp', card: 'Kewl Tune Cue', action: 'Normal Summons Kewl Tune Cue (900 ATK).', tags: ['normalSummon'] },
    [
      ['Bottomless Trap Hole', SET, false, '900 ATK is less than 1500.'],
      ['Torrential Tribute', SET, true, 'Any successful Summon.'],
    ],
    'Bottomless checks the Summoned monster\'s ATK; Torrential does not care.',
    [cardText('Bottomless Trap Hole'), cardText('Torrential Tribute')]),

  respond('jb-resp-21', 'meta', 2,
    theirs({ lp: 8000, hand: ['Ash Blossom & Joyous Spring'], spellTraps: setTraps('Infinite Impermanence', 'Bottomless Trap Hole') },
      { lp: 8000, handHidden: 2, monsters: [{ card: 'Elfnote Lucina', zone: 'M3', position: 'atk', summonedBy: 'special' }, { card: 'Elfnote Power Patron', zone: 'M2', position: 'def', summonedBy: 'special' }], extra: ['Elfnote June Pride'] }),
    { by: 'opp', card: 'Elfnote Power Patron', action: 'Power Patron (Quick Effect) targets Lucina in the center zone: its Level +3, then a Synchro Summon.', tags: ['monsterEffectOnField', 'synchroSummon'] },
    [
      ['Infinite Impermanence', SET, true, 'Target Power Patron: its effect is negated.'],
      ['Ash Blossom & Joyous Spring', HAND, false, 'Nothing from the Deck.'],
      ['Bottomless Trap Hole', SET, false, 'Nothing has been Summoned yet.'],
    ],
    'Monster-effect negation is your answer to on-field Quick Effects.',
    [cardText('Elfnote Power Patron'), cardText('Infinite Impermanence')]),

  respond('jb-resp-22', 'meta', 1,
    goingSecond(['Ash Blossom & Joyous Spring', 'Infinite Impermanence', 'Droll & Lock Bird'], { lp: 8000, handHidden: 4, hand: ['Ragged Records of Rites'], deck: ['Griffoh'] }),
    { by: 'opp', card: 'Ragged Records of Rites', action: 'activates Ragged Records of Rites: reveal Light and Darkness Ritual, add Griffoh from the Deck.', tags: ['spellActivation', 'search'] },
    [
      ['Ash Blossom & Joyous Spring', HAND, true, 'It adds from the Deck.'],
      ['Infinite Impermanence', HAND, false, 'No face-up monster to target.'],
      ['Droll & Lock Bird', HAND, false, 'Nothing was added yet.'],
    ],
    'Ash answers searches whether they come from a Spell, a Trap or a monster.',
    [cardText('Ragged Records of Rites'), cardText('Ash Blossom & Joyous Spring')]),
];

export const JUDGE_BANK: JudgeQuestion[] = [
  ...PSCT_QUESTIONS,
  ...CHAIN_QUESTIONS,
  ...TRAP_TIMING_QUESTIONS,
  ...DECK_QUESTIONS,
  ...META_QUESTIONS,
  ...TOURNAMENT_QUESTIONS,
  ...RESPOND_DRILLS,
];

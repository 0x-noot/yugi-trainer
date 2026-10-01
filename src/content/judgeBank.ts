// Judge Trainer question bank.
// Every answer is backed by card text, the rulebook / rules digest, a Konami FAQ/QA id cited in the verified
// research, or a verified meta map. Anything unsettled is marked judgeCall with both readings.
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
  RespondCandidate,
  Source,
} from './types';
import { cardText, digest, faq, guide, metaMap, psct, qa, rulebook } from './sources';
import { templeBoard } from './boards';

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

// ---------------------------------------------------------------------------------------------
// PSCT
// ---------------------------------------------------------------------------------------------

const PSCT_QUESTIONS: JudgeQuestion[] = [
  mc('jb-psct-01', 'psct', 1,
    'Ash Blossom reads "…(Quick Effect): You can discard this card; negate that effect." The opponent\'s Crystal Wing Synchro Dragon negates Ash\'s activation. Where is Ash?',
    [
      ['In the GY: discarding it was the cost, paid before any response.', true, 'Costs sit before the semicolon and are never refunded.'],
      ['Back in your hand, because the activation was negated.', false, 'Negation never refunds a cost.'],
    ],
    'Before the semicolon = what you do to activate (costs). After it = the effect.',
    [rulebook('Glossary: Colon and Semi-colon'), rulebook('Glossary: Pay a Cost', 'you cannot get a refund of the cost that you have paid.')]),

  mc('jb-psct-02', 'psct', 1,
    'Dominus Impulse: "Negate that effect, then if you have a Trap in your GY, destroy that card." You have Solemn Warning in your GY and Impulse\'s negation succeeds. What happens?',
    [
      ['The effect is negated, then the card is destroyed.', true, 'The "then" part happens after the negation, and its condition (a Trap in your GY) is met.'],
      ['Only the negation: Impulse itself is still on the field, so the check fails.', false, 'Solemn Warning is already in your GY; that satisfies it.'],
    ],
    '"then": B happens after A, and only if A happened.',
    [cardText('Dominus Impulse'), psct('"A, then B": B happens after A, only if A was done.')]),

  mc('jb-psct-03', 'psct', 2,
    'Called by the Grave: "Target 1 monster in your opponent\'s GY; banish it, and if you do, … its effects are negated". In response, the targeted monster leaves their GY. What does Called by the Grave do?',
    [
      ['Nothing: it cannot banish the target, so the "and if you do" part does not happen.', true, '"and if you do" needs the first part to succeed.'],
      ['It still negates that name until the end of next turn.', false, 'The negation is tied to the banish.'],
    ],
    '"A, and if you do, B": B only if A was done; A and B happen together.',
    [cardText('Called by the Grave'), psct('"A, and if you do, B": B only if A was done; simultaneous.')]),

  mc('jb-psct-04', 'psct', 1,
    'Primite Lordly Lode: "Special Summon 1 declared Normal Monster…, also you cannot activate the effects of Special Summoned monsters on the field this turn." Whom does the restriction bind?',
    [
      ['Only you (Lode\'s controller), for every Special Summoned monster you would activate this turn.', true, '"you cannot activate".'],
      ['Both players.', false, 'The text says "you", not "neither player".'],
      ['Only the Normal Monster Lode summoned.', false, 'It says "Special Summoned monsters", plural and general.'],
    ],
    'Read exactly who is restricted ("you" vs "neither player") and what ("Special Summoned monsters").',
    [cardText('Primite Lordly Lode', 'also you cannot activate the effects of Special Summoned monsters on the field this turn')]),

  mc('jb-psct-05', 'psct', 2,
    'M5 controls Mudragon of the Swamp (WATER: "Your opponent cannot target this card, or monsters on the field with the same Attribute as this card") and Ame no Murakumo no Mitsurugi (DARK). Your Divine Serpent Apophis\'s destroy triggers. What can you target?',
    [
      ['Murakumo (DARK) but not Mudragon.', true, 'Mudragon protects itself and other WATER monsters from targeting.'],
      ['Neither.', false, 'Murakumo is DARK, so Mudragon does not protect it.'],
      ['Mudragon: Divine Serpent\'s destroy does not target.', false, 'It does: "You can target 1 card your opponent controls; destroy it."'],
    ],
    '"Cannot be targeted" only stops effects that use the word "target".',
    [cardText('Mudragon of the Swamp'), cardText('Divine Serpent Apophis')]),

  mc('jb-psct-06', 'psct', 2,
    'Same board (Mudragon of the Swamp, WATER). Your Apophis the Swamp Deity resolves with 1 other Continuous Trap counted. Can it negate Mudragon?',
    [
      ['Yes: the Swamp Deity\'s negate does not target.', true, '"negate the effects of face-up cards your opponent controls, up to the number…" has no "target".'],
      ['No: Mudragon cannot be targeted.', false, 'Non-targeting effects ignore "cannot be targeted".'],
    ],
    'Targeting protection vs non-targeting effects.',
    [cardText('Apophis the Swamp Deity'), cardText('Mudragon of the Swamp')]),

  mc('jb-psct-07', 'psct', 1,
    'Their Magician of Dark Chaos - Black Chaos is "unaffected by your opponent\'s activated effects, unless they target this card". Your Verdict of Anubis resolves its wipe. Is MoDC destroyed?',
    [
      ['No: the wipe does not target, so MoDC is unaffected.', true, '"destroy as many monsters your opponent controls as possible" never targets.'],
      ['Yes: Verdict is a Counter Trap.', false, 'Speed does not matter; targeting does.'],
    ],
    'Unaffected-unless-targeted monsters shrug off non-targeting wipes.',
    [cardText('Magician of Dark Chaos - Black Chaos'), cardText('Verdict of Anubis')]),

  mc('jb-psct-08', 'psct', 2,
    'Verdict of Anubis burns "half the total original ATK of those destroyed monsters". Their Kewl Tune Crackle (original ATK 800) gained ATK and is now 3300. Verdict destroys only Crackle. Damage?',
    [
      ['400.', true, 'Original ATK is the printed 800.'],
      ['1650.', false, 'That uses current ATK.'],
    ],
    'Original ATK = the number printed on the card, not changed by effects.',
    [cardText('Verdict of Anubis'), rulebook('Glossary: Original ATK (or DEF)'), cardText('Kewl Tune Crackle')]),

  mc('jb-psct-09', 'psct', 2,
    'Primite Drillbeam: "You can only use each effect of Primite Drillbeam once per turn." You activated it from your hand this turn. Later in your Main Phase, you control Primite Dragon Ether Beryl. Can you Set Drillbeam from your GY this turn?',
    [
      ['Yes: the GY Set is a different effect with its own once-per-turn.', true, '"each effect" gives each effect its own limit.'],
      ['No: Drillbeam was already used this turn.', false, 'Only its first effect was used.'],
    ],
    'A Quick-Play Set this way still cannot be activated until next turn.',
    [cardText('Primite Drillbeam'), rulebook('Quick-Play Spell Cards')]),

  mc('jb-psct-10', 'psct', 1,
    'Mitsurugi no Miko, Wousu Special Summons itself by Tributing a Reptile from their hand and one of YOUR monsters. You control The Man with the Mark and Temple; they pick your Apophis the Serpent monster. Is it protected?',
    [
      ['No: Tributing is not destruction.', true, 'The Man protects only from destruction by battle or card effects.'],
      ['Yes: the Man protects Apophis monsters from all card effects.', false, 'Only destruction.'],
    ],
    'Tributed or sent as a cost is not "destroyed".',
    [cardText('Mitsurugi no Miko, Wousu'), cardText('The Man with the Mark'), rulebook('Glossary: Tribute', 'A monster sent to the Graveyard by Tributing is not treated as "destroyed."')]),

  mc('jb-psct-11', 'psct', 2,
    'Elfnote Lucina (your turn) returns your Divine Serpent Apophis to the "hand". Where does it go, and does The Man with the Mark stop it?',
    [
      ['To your Extra Deck; the Man does not stop bounces.', true, 'Extra Deck monsters go back to the Extra Deck, and protection from destruction does not cover returning to the hand.'],
      ['To your hand; the Man does not stop it.', false, 'Extra Deck monsters cannot be held in your hand.'],
      ['Nowhere: the Man protects it.', false, 'Bounce is not destruction.'],
    ],
    'Dominus Spiral\'s wording ("return it to the hand/Extra Deck") shows the convention.',
    [cardText('Elfnote Lucina', 'return 1 Level 6 or lower monster your opponent controls to the hand'), cardText('Dominus Spiral', 'return it to the hand/Extra Deck'), digest('Effect types')]),

  mc('jb-psct-12', 'psct', 1,
    'Their Griffoh discards itself to Set Mind Shuffle from the Deck. Which of your cards can negate that?',
    [
      ['None of Ash Blossom, Droll, or Dominus Purge: Setting is not adding to the hand.', true, 'Wait for Mind Shuffle\'s search.'],
      ['Dominus Purge: it takes a card from the Deck.', false, 'Purge needs "adds a card from the Deck to the hand".'],
      ['Ash Blossom: it moves a card from the Deck.', false, 'Ash\'s categories are add / Special Summon / send to GY.'],
    ],
    'Set and place are not add.',
    [metaMap('M1_map Line A step 2', 'This is a Set, not an add, so Ash and Droll cannot stop it.'), cardText('Dominus Purge')]),

  mc('jb-psct-13', 'psct', 2,
    'Elfnote Tinia places Elfnotes: Welcome Home face-up from the Deck. Can your Verdict of Anubis negate Welcome Home?',
    [
      ['No: a placed card is not activated.', true, 'Verdict needs "your opponent activates a Spell/Trap Card".'],
      ['Yes: a Spell Card appeared on their field.', false, 'Appearing is not activating.'],
    ],
    'Placement is not activation and not a search.',
    [metaMap('M3_map §5 choke 7', 'Not stopped by search-negation or deck-add locks (placement isn\'t adding/SS).'), cardText('Verdict of Anubis')]),

  mc('jb-psct-14', 'psct', 3,
    'Their face-up Hideout in the Sky, Coulomb activates its effect to Special Summon a Mech Beast Token to your field and search. Can Solemn Warning negate it?',
    [
      ['No: Warning covers Spell/Trap CARD activations and monster effects; this is an effect of a face-up Field Spell.', true, 'Use Dominus Impulse or Dominus Purge.'],
      ['Yes: it includes a Special Summon.', false, 'The effect type is what fails, not the summon part.'],
    ],
    'Same wording logic as Konami FAQ 10962 (Imperial Tombs): card activations vs effects of face-up Spells/Traps.',
    [cardText('Solemn Warning'), cardText('Hideout in the Sky, Coulomb'), faq('10962', 'triage_b.md R11')]),

  mc('jb-psct-15', 'psct', 1,
    'Super Polymerization: "Neither player can activate cards or effects in response to this card\'s activation." Can anything answer it?',
    [
      ['Not in response. You can only act before it is activated, or after it resolves.', true, 'Even Counter Traps are forbidden.'],
      ['Counter Traps can, because they are Spell Speed 3.', false, 'The card forbids every response.'],
    ],
    'Unrespondable activations ignore Spell Speed.',
    [cardText('Super Polymerization')]),
];

// ---------------------------------------------------------------------------------------------
// Chains, speed, summons, battle
// ---------------------------------------------------------------------------------------------

const CHAIN_QUESTIONS: JudgeQuestion[] = [
  mc('jb-chain-01', 'chains', 1,
    'Chain: CL1 their Ragged Records of Rites, CL2 your Dominus Purge, CL3 their Set Infinite Impermanence targeting your The Man with the Mark. Resolution order?',
    [
      ['Impermanence, then Purge, then Ragged Records.', true, 'Last in, first out.'],
      ['Ragged Records, then Purge, then Impermanence.', false, 'That is activation order.'],
    ],
    'Chains resolve backwards.',
    [rulebook('How a Chain Works')]),

  mc('jb-chain-02', 'chains', 1,
    'You chain Verdict of Anubis to their Light and Darkness Ritual. Can their Azamina Ilia Silvia (Quick Effect) negate Verdict?',
    [
      ['No: only Spell Speed 3 can respond to a Counter Trap.', true, 'Quick Effects are Speed 2.'],
      ['Yes: Ilia negates any card or effect.', false, 'Its text is fine, but it is too slow.'],
    ],
    'Counter Traps are only answered by Counter Traps.',
    [rulebook('Spell Speed 3'), cardText('Azamina Ilia Silvia')]),

  mc('jb-chain-03', 'chains', 2,
    'They activate Evenly Matched. You control Divine Serpent Apophis. Can you chain its destroy effect to Evenly Matched?',
    [
      ['No: it is a trigger (Spell Speed 1). It activates after the chain has resolved.', true, 'Triggers cannot be chained in.'],
      ['Yes: it says "if a Trap Card is activated".', false, 'The condition is met, but it waits for the chain to finish.'],
    ],
    'Trigger effects wait until the current chain resolves.',
    [cardText('Divine Serpent Apophis'), rulebook('Spell Speed 1', 'These cards cannot be activated in response to any other effects.')]),

  mc('jb-chain-04', 'chains', 1,
    'The opponent Link Summons S:P Little Knight. Can you chain Dominus Impulse to the Link Summon?',
    [
      ['No: a summon by procedure is not an activation; nothing can be chained to it.', true, 'Only summon negation (Solemn Warning) stops it.'],
      ['Yes: it is a Special Summon.', false, 'Impulse needs a card or effect activation.'],
    ],
    'Summoning is not an activation.',
    [rulebook('Actions which cannot be Chained to'), digest('Summoning windows')]),

  mc('jb-chain-05', 'chains', 1,
    'They Synchro Summon Kewl Tune B2B by procedure. Which card stops it?',
    [
      ['Solemn Warning (negate the Summon).', true, '"When a monster(s) would be Summoned".'],
      ['Dominus Impulse.', false, 'Nothing is activated.'],
      ['Infinite Impermanence.', false, 'Impermanence cannot stop a summon; it could negate B2B afterwards.'],
    ],
    'Inherent summons: only summon negation.',
    [cardText('Solemn Warning'), metaMap('M2_map §5 choke 6', 'the summons are inherent, so only summon negation works')]),

  mc('jb-chain-06', 'chains', 2,
    'Light and Darkness Ritual resolved and Ritual Summoned Black Luster Soldier. Can you now Solemn Warning that Ritual Summon?',
    [
      ['No: it happened during the Spell\'s resolution. Negate the Spell next time.', true, 'Summon negation does not work on a summon performed inside a resolving effect.'],
      ['Yes, before BLS\'s trigger resolves.', false, 'The summon is complete.'],
    ],
    'Negate the Ritual Spell when it is activated.',
    [metaMap('M5_map §5 choke 4', 'summon-negation does NOT work, you must negate the Spell')]),

  mc('jb-chain-07', 'chains', 3,
    'A Tribute Summon is performed by an effect resolving at Chain Link 2. Can Solemn Warning negate that Tribute Summon?',
    [
      ['No.', true, 'Konami QA 16986: summon negation cannot be used on a Tribute Summon caused by an effect resolving at Chain Link 2 or later.'],
      ['Yes, it is a Normal Summon.', false, 'See QA 16986.'],
    ],
    'Summons performed by resolving effects are generally out of reach of summon negation.',
    [qa('16986', 'triage_b.md', 'Summon negation can\'t be used on a Tribute Summon caused by an effect resolving at Chain Link 2 or later')]),

  mc('jb-chain-08', 'chains', 2,
    'During the Damage Step, which of these can you activate (if its own condition is met)?',
    [
      ['Verdict of Anubis (Counter Trap), if they activate a Spell/Trap Card there.', true, 'Counter Traps are allowed in the Damage Step.'],
      ['Apophis the Serpent.', false, 'Not a Counter Trap, no ATK/DEF change.'],
      ['Infinite Impermanence.', false, 'Not allowed in the Damage Step.'],
      ['Dominus Impulse.', false, 'Not allowed in the Damage Step.'],
    ],
    'Damage Step: only Counter Traps and effects that directly change ATK/DEF (or say they can), until damage calculation.',
    [rulebook('Damage Step Rules')]),

  mc('jb-chain-09', 'chains', 2,
    'You activate Solemn Warning during the Damage Step against a summon effect. Does Divine Serpent Apophis\'s destroy trigger?',
    [
      ['No: "(except during the Damage Step)".', true, 'Its trigger has that exception.'],
      ['Yes: a Trap Card was activated.', false, 'Not in the Damage Step.'],
    ],
    'Read the parentheses.',
    [cardText('Divine Serpent Apophis', 'Once per turn, if a Trap Card is activated (except during the Damage Step)')]),

  mc('jb-chain-10', 'chains', 1,
    'Their monster attacks. In the Battle Step you flip Apophis the Serpent and Special Summon it. What happens to the attack?',
    [
      ['A replay: they may attack a monster, pick another attacker, or not attack.', true, 'A new monster on the defender\'s side before the Damage Step causes a replay.'],
      ['The attack continues at the original target.', false, 'The monsters changed, so it replays.'],
      ['The attack is cancelled and that monster cannot attack again.', false, 'They may attack again with it.'],
    ],
    'Replay rule.',
    [rulebook('Replay Rules during the Battle Step')]),

  mc('jb-chain-11', 'chains', 3,
    'It is the very start of the opponent\'s Main Phase 1; they have not done anything yet. Can you flip Apophis the Swamp Deity right now?',
    [
      ['No: the turn player has priority. You get a window when they activate something, or before their Main Phase ends.', true, 'The opponent cannot activate while the turn player holds priority.'],
      ['Yes: any time during their Main Phase.', false, 'Only once they pass priority or open a chain.'],
    ],
    'Plan to flip it in response to their first activation.',
    [rulebook("Turn Player's Priority", 'As long as the turn player has Priority, the opponent cannot activate cards or effects')]),

  mc('jb-chain-12', 'chains', 2,
    'Two trigger effects happen at the same time: one mandatory trigger of the turn player and one optional trigger of each player. How is the chain built?',
    [
      ['Turn player\'s mandatory, opponent\'s mandatory, turn player\'s optional, opponent\'s optional.', true, 'That is the simultaneous-trigger order (SEGOC).'],
      ['In the order the cards were played.', false, 'Simultaneous triggers use the fixed order.'],
    ],
    'Later links resolve first, so the opponent\'s optional trigger resolves first.',
    [rulebook('When multiple cards are activated simultaneously')]),

  mc('jb-chain-13', 'chains', 2,
    'Chaos Hunter: "When your opponent Special Summons a monster…: You can discard 1 card; Special Summon this card". Your Apophis the Serpent summons itself at Chain Link 2. Can they use Chaos Hunter?',
    [
      ['No: the summon happened mid-chain, so this "When… you can" trigger misses the timing.', true, 'Konami FAQ 9454: only right after a summon with nothing else following.'],
      ['Yes: any Special Summon counts.', false, 'Timing matters for "When" triggers.'],
    ],
    'Missing the timing.',
    [faq('9454', 'triage_b.md R17', 'A summon made at Chain Link 2 or later, or with more resolution after it, misses.')]),

  mc('jb-chain-14', 'chains', 2,
    'Their Elfnote Lucina activates its search on the field. You chain Apophis the Swamp Deity and negate Lucina. Does the search resolve?',
    [
      ['No: Lucina is face-up with its effects negated when its effect resolves, so the effect is not performed.', true, 'Negating a monster\'s effects stops its already-activated on-field effect if the monster is still face-up at resolution.'],
      ['Yes: the search was already activated.', false, 'That is true for "cannot activate" locks, not for negating the monster.'],
    ],
    'Compare QA 8449 (a lock flipped in response does not stop an activated effect) with effect negation (FAQ 11105).',
    [faq('11105', 'triage_b.md R7', 'An effect is not performed if its monster is face-up and negated at resolution'), qa('8449', 'triage_b.md R6')]),

  mc('jb-chain-15', 'chains', 3,
    'Your turn: you activate Primite Drillbeam targeting their Magician of Dark Chaos. They chain Mind Shuffle\'s swap (return MoDC to hand, Special Summon Black Luster Soldier from hand). What happens?',
    [
      ['Drillbeam resolves with no target (MoDC left); then BLS\'s summon trigger can banish 1 of your cards.', true, 'The swap answers any activation of yours, and BLS\'s trigger activates after the chain.'],
      ['Drillbeam hits BLS instead.', false, 'Targets are fixed at activation.'],
    ],
    'Against a face-up Mind Shuffle, count on the swap: bait it or hit Mind Shuffle\'s swap with Dominus Impulse.',
    [cardText('Mind Shuffle'), faq('23014', 'red-team S1_rt_a.md', 'the swap "can be activated multiple times, even in the same Chain"')]),

  mc('jb-chain-16', 'chains', 2,
    'Going second, their turn 1. You hold Dominus Purge and Infinite Impermanence and control no cards. They activate a monster\'s on-field search. You activate Purge from hand. Can you now chain Impermanence from hand in the same chain?',
    [
      ['No: Purge is now on your field, so you control a card.', true, 'Impermanence from hand requires you to control no cards.'],
      ['Yes: Purge will go to the GY anyway.', false, 'Not until it resolves.'],
    ],
    'Lead with Impermanence.',
    [cardText('Infinite Impermanence', 'If you control no cards, you can activate this card from your hand.'), rulebook('Normal Spell Cards (activation places the card face-up on the field)')]),

  mc('jb-chain-17', 'chains', 2,
    'You used Ash Blossom earlier this turn (it is in your GY). Now Elfnote Power Patron activates its Quick Effect. Can you activate Songs of the Dominators from your hand?',
    [
      ['No: you have a monster in your GY (Ash).', true, 'Songs from hand needs no monsters in your GY.'],
      ['Yes: Songs can always be activated from hand.', false, 'Only with no monsters in your GY.'],
    ],
    'Order your hand traps.',
    [cardText('Songs of the Dominators', 'If you have no monsters in your GY, you can activate this card from your hand.')]),

  mc('jb-chain-18', 'chains', 3,
    'They activate Harpie\'s Feather Duster (CL1); you chain Verdict of Anubis (CL2); they chain Solemn Judgment (CL3). Which of your cards can you chain now?',
    [
      ['A Counter Trap that answers a Trap Card activation (your side-deck Solemn Judgment).', true, 'Only Speed 3 can respond, and it must fit Judgment\'s activation.'],
      ['Solemn Warning.', false, 'Judgment does not include a Special Summon.'],
      ['Apophis the Serpent.', false, 'Speed 2 cannot respond to a Counter Trap.'],
    ],
    'Counter-Trap battles are decided by who has the last Counter Trap.',
    [rulebook('Spell Speed 3'), cardText('Solemn Judgment'), cardText('Solemn Warning')]),

  mc('jb-chain-19', 'chains', 2,
    'Black Chaos has just been Special Summoned (Light and Darkness Ritual in their GY). You did not stop the summon. Can Infinite Impermanence now negate Black Chaos?',
    [
      ['No: with a Ritual Spell in their GY it is unaffected by your activated effects, targeting included.', true, 'Only its summon was stoppable.'],
      ['Yes: Impermanence targets.', false, 'Black Chaos has no "unless targeted" exception.'],
    ],
    'Stop Black Chaos on summon (Solemn Warning).',
    [cardText('Black Chaos')]),
];

// ---------------------------------------------------------------------------------------------
// Trap timing
// ---------------------------------------------------------------------------------------------

const TRAP_TIMING_QUESTIONS: JudgeQuestion[] = [
  mc('jb-trap-01', 'trap-timing', 1,
    'You Set Solemn Warning during your turn. When can you activate it?',
    [
      ['From your opponent\'s next turn (any time after this turn).', true, 'Traps cannot be activated the turn they are Set unless a card allows it.'],
      ['Right away.', false, 'Not the turn it was Set.'],
    ],
    'Set Traps wait one turn.',
    [rulebook('Normal Trap Cards', 'You cannot activate a Trap in the same turn that you Set it')]),

  mc('jb-trap-02', 'trap-timing', 1,
    'Treasures of the Kings Sets Apophis the Serpent from your Deck on your turn 1. Can you activate that Serpent on turn 1?',
    [
      ['No: Treasures does not allow it.', true, 'Only the card Apophis the Serpent Sets "can be activated this turn".'],
      ['Yes: it came from the Deck.', false, 'Where it came from does not matter.'],
    ],
    'Normal Trap timing applies.',
    [cardText('Treasures of the Kings'), cardText('Apophis the Serpent', 'It can be activated this turn.')]),

  mc('jb-trap-03', 'trap-timing', 1,
    'On their turn, your Serpent Sets Apophis the Swamp Deity. It is their Battle Phase. Can you activate the Swamp Deity?',
    [
      ['Not now: it can be activated this turn, but only during a Main Phase (their Main Phase 2).', true, 'Both rules apply.'],
      ['Yes, right now.', false, 'The Swamp Deity is Main Phase only.'],
    ],
    'Two separate permissions: "this turn" (Serpent) and "Main Phase" (Swamp Deity).',
    [cardText('Apophis the Swamp Deity', 'During the Main Phase:')]),

  mc('jb-trap-04', 'trap-timing', 1,
    'It is their End Phase. Can you flip Apophis the Serpent (Set last turn)?',
    [
      ['Yes: it has no phase restriction.', true, 'Flip it in the End Phase to keep a blocker for your turn, or to have 2 Apophis monsters for Divine Serpent.'],
      ['No: Apophis Traps are Main Phase only.', false, 'Only the Swamp Deity (and Embodiment) say that.'],
    ],
    'Read each Apophis separately.',
    [cardText('Apophis the Serpent')]),

  mc('jb-trap-05', 'trap-timing', 1,
    'Going second, their turn 1, before they have any card on the field. Can you activate Dominus Purge from your hand?',
    [
      ['No: "If your opponent controls a card".', true, 'Wait until they control something (a monster, a face-up Spell/Trap).'],
      ['Yes: it is a hand trap.', false, 'Only under its condition.'],
    ],
    'Dominus from hand needs the opponent to control a card.',
    [cardText('Dominus Purge', 'If your opponent controls a card, you can activate this card from your hand.')]),

  mc('jb-trap-06', 'trap-timing', 3,
    'Going second, their first action is Ragged Records of Rites (Normal Spell); they control nothing else. Can you activate Dominus Purge from your hand in response?',
    [
      ['Most likely yes: the Spell being activated is face-up on their field, so they control a card.', true, 'An activated Spell is placed face-up on the field.'],
      ['No: a card being activated does not count.', false, 'See the judge-call note.'],
    ],
    'Judge call: the rulebook places an activated Spell face-up on the field, which supports "yes".',
    [rulebook('Normal Spell Cards', 'announce its activation to your opponent, placing it face-up on the field'), cardText('Dominus Purge')],
    {
      judgeCall: {
        readingA: 'The Normal Spell is face-up on their field while it is activated and resolves, so "your opponent controls a card" is true.',
        readingB: 'Some players argue the condition should ignore the card being activated. No Konami ruling in our sources settles it.',
        practical: 'Ask the head judge at the start of the event; if in doubt, wait for their next card (usually the search you want to hit anyway).',
      },
    }),

  mc('jb-trap-07', 'trap-timing', 2,
    'You have Apophis the Serpent and Apophis the Swamp Deity Traps in your GY (not monsters). Can you activate Songs of the Dominators from your hand?',
    [
      ['Yes: they are Trap cards in the GY, not monsters.', true, 'Only monsters in your GY stop Songs from hand.'],
      ['No: they were monsters on the field.', false, 'In the GY they are Trap cards.'],
    ],
    'Trap monsters return to being Trap cards when they leave the field.',
    [cardText('Songs of the Dominators'), cardText('Apophis the Serpent', '(this card is also still a Trap)')]),

  mc('jb-trap-08', 'trap-timing', 1,
    'Primite Dragon Ether Beryl Sets Primite Drillbeam from your Deck on your turn. When can you activate Drillbeam?',
    [
      ['From the next turn (their turn).', true, 'A Quick-Play Set this turn cannot be activated this turn.'],
      ['Right away, it is a Spell.', false, 'Quick-Play Spells follow the Trap rule once Set.'],
    ],
    'Set Quick-Plays wait a turn.',
    [rulebook('Quick-Play Spell Cards', 'then you cannot activate the card in the same turn you Set it.')]),

  mc('jb-trap-09', 'trap-timing', 2,
    'Solemn Accusation (upgrade): can you activate it the turn you Set it?',
    [
      ['Yes, by revealing 1 other face-down Trap you control.', true, 'Its own permission.'],
      ['No, like any Trap.', false, 'Its text overrides the rule.'],
    ],
    'Cards that allow same-turn activation say so.',
    [cardText('Solemn Accusation', 'You can activate this card the turn it was Set, by revealing 1 other face-down Trap you control.')]),

  mc('jb-trap-10', 'trap-timing', 2,
    'Your own Anti-Spell Fragrance is face-up. You draw Treasures of the Kings. How do you use it?',
    [
      ['Set it in the Field Zone now; activate it on your next turn.', true, 'Fragrance binds both players: Set first, activate from your next turn.'],
      ['Activate it normally: Fragrance only binds your opponent.', false, '"Both players".'],
    ],
    'Flip Fragrance after your own key Spells are face-up.',
    [cardText('Anti-Spell Fragrance'), rulebook('Field Spell Cards', 'These cards may be placed face-down in the Field Zone')]),

  mc('jb-trap-11', 'trap-timing', 2,
    'You activate Dominus Impulse from your hand and the opponent negates Impulse with Mannadium Reframing. Does Impulse\'s drawback still apply to you?',
    [
      ['Yes: you activated it from your hand; the lock applies even if it is negated.', true, 'Konami FAQ 20555 (Dominus Impulse).'],
      ['No: a negated card has no drawback.', false, 'See FAQ 20555.'],
    ],
    'Only activate a Dominus from hand if the play is worth the permanent drawback, even when it fails.',
    [faq('20555', 'red-team S1_rt_a.md', 'the lock applies even if the negate fails')]),

  mc('jb-trap-12', 'trap-timing', 1,
    'You activated Dominus Purge this turn. Can you activate your second Dominus Purge this turn?',
    [
      ['No: "You can only activate 1 Dominus Purge per turn".', true, 'Different names (Impulse, Songs) are fine.'],
      ['Yes, if the first one resolved.', false, 'It is a limit per turn.'],
    ],
    'Card limits are per name.',
    [cardText('Dominus Purge')]),

  mc('jb-trap-13', 'trap-timing', 3,
    'On their turn you flip one Apophis the Serpent. Later that turn, can you flip your second Apophis the Serpent (also Set last turn)?',
    [
      ['Treat it as no: "each effect … once per turn" also covers the effect of the card\'s activation.', true, 'Standard reading; confirm with the judge.'],
      ['Yes: it is a different copy.', false, 'The limit is by name.'],
    ],
    'Judge call. Plan for one Serpent per turn.',
    [cardText('Apophis the Serpent', 'You can only use each effect of "Apophis the Serpent" once per turn.')],
    {
      judgeCall: {
        readingA: 'The Special Summon is an effect of Apophis the Serpent, so a second copy cannot use it this turn (only one Serpent activation per turn).',
        readingB: 'The limit is on effects "used"; a second card activation is separate.',
        practical: 'Build your turns around one Serpent per turn; ask the judge before relying on two.',
      },
    }),
];

// ---------------------------------------------------------------------------------------------
// Odion cards
// ---------------------------------------------------------------------------------------------

const ODION_QUESTIONS: JudgeQuestion[] = [
  mc('jb-odion-01', 'odion', 1,
    'Treasures of the Kings\' search needs what?',
    [
      ['2 or more Set cards on your field, or a Trap in your GY.', true, 'Either condition.'],
      ['A face-up Apophis monster.', false, 'Not a condition.'],
      ['The Man with the Mark on the field.', false, 'The Man is what it searches.'],
    ],
    'Face-down monsters are Set cards too.',
    [cardText('Treasures of the Kings'), rulebook('Glossary: Set')]),

  mc('jb-odion-02', 'odion', 1,
    'You control The Man with the Mark, Treasures of the Kings (Temple), a Set Verdict of Anubis (conditions met) and a Set Solemn Warning. The opponent activates Harpie\'s Feather Duster. Which statements are true? (Pick all that apply.)',
    [
      ['If Harpie\'s resolves, Treasures of the Kings is not destroyed.', true, '"Temple of the Kings you control cannot be destroyed by card effects."'],
      ['If Harpie\'s resolves, your Set Solemn Warning is protected too.', false, 'Only Temple is protected; Set cards are not.'],
      ['Chaining Verdict of Anubis negates Harpie\'s before it resolves.', true, 'It is a Spell Card activation.'],
    ],
    'Harpie\'s is a Spell Card: Verdict answers it.',
    [cardText('The Man with the Mark'), cardText('Verdict of Anubis'), cardText("Harpie's Feather Duster")],
    { multi: true }),

  mc('jb-odion-03', 'odion', 1,
    'Is Divine Serpent Apophis protected by The Man with the Mark?',
    [
      ['Yes: it is an "Apophis" monster.', true, 'Its name contains "Apophis".'],
      ['No: only Apophis Traps turned into monsters.', false, 'The text says "Apophis" monsters.'],
    ],
    'The Man protects "this card and \'Apophis\' monsters you control".',
    [cardText('The Man with the Mark'), cardText('Divine Serpent Apophis')]),

  mc('jb-odion-04', 'odion', 1,
    'When can you perform Divine Serpent Apophis\'s summon by Tributing 2 Apophis monsters?',
    [
      ['In your Main Phase, like other summons by procedure.', true, 'Summons are Main Phase actions of the turn player.'],
      ['Any time, even on the opponent\'s turn.', false, 'It is not a Quick Effect.'],
    ],
    'Flip your Apophis on their turn; summon Divine Serpent on yours.',
    [cardText('Divine Serpent Apophis'), rulebook('Main Phase 1: Summon or Set a Monster')]),

  mc('jb-odion-05', 'odion', 1,
    'How many Apophis Traps can Divine Serpent Apophis\'s Set effect Set with this list?',
    [
      ['Up to 2: only Apophis the Serpent and Apophis the Swamp Deity have different names here.', true, '"up to 3 with different names".'],
      ['Up to 3: any 3 Apophis Traps.', false, 'They must have different names.'],
    ],
    'Embodiment of Apophis (upgrade) would be the third name.',
    [cardText('Divine Serpent Apophis')]),

  mc('jb-odion-06', 'odion', 2,
    'The opponent activates Solemn Judgment against your summon. You control Divine Serpent Apophis. What happens with Divine Serpent?',
    [
      ['After that chain resolves, it can destroy 1 card they control (if not already used this turn).', true, 'Any Trap Card activation counts, including theirs.'],
      ['Nothing: only your Traps count.', false, '"if a Trap Card is activated".'],
    ],
    'Their Traps feed your serpent too.',
    [cardText('Divine Serpent Apophis')]),

  mc('jb-odion-07', 'odion', 2,
    'Their field: Black Chaos (Light and Darkness Ritual in their GY), Magician of Dark Chaos, and a face-up Mind Shuffle. Divine Serpent Apophis\'s destroy triggers. Best target?',
    [
      ['Magician of Dark Chaos.', true, 'Targeted, so it is affected; removing it also ends its Spell/Trap protection.'],
      ['Black Chaos.', false, 'Unaffected by all your activated effects.'],
      ['Mind Shuffle.', false, 'MoDC stops your effects destroying their Spells/Traps.'],
    ],
    'Check each protection.',
    [cardText('Magician of Dark Chaos - Black Chaos'), cardText('Black Chaos'), cardText('Divine Serpent Apophis')]),

  mc('jb-odion-08', 'odion', 1,
    'Verdict of Anubis needs "3 or more other Spells/Traps". You control Treasures of the Kings (Field Zone), 2 Set cards and the Set Verdict. Enough?',
    [
      ['Yes: Treasures + 2 Set cards = 3 others.', true, 'Field Spells and Set cards count; Verdict does not count itself.'],
      ['No: the Field Spell does not count.', false, 'It is a Spell you control.'],
    ],
    '"other" excludes Verdict itself.',
    [cardText('Verdict of Anubis')]),

  mc('jb-odion-09', 'odion', 1,
    'Your Treasures of the Kings was destroyed. Verdict of Anubis negates their Spell. What else happens?',
    [
      ['Their card is destroyed, but no wipe and no burn: you do not control Temple.', true, 'The wipe needs Temple of the Kings.'],
      ['The full wipe and burn.', false, 'Only "if you control Temple of the Kings".'],
    ],
    'Protect Treasures (The Man with the Mark).',
    [cardText('Verdict of Anubis')]),

  mc('jb-odion-10', 'odion', 2,
    'Verdict negates their Light and Darkness Ritual. They control Diabellstar the Black Witch (2500), Azamina Ilia Silvia (1900) and Magician of Dark Chaos (2800). Damage?',
    [
      ['2200.', true, 'MoDC is unaffected; (2500 + 1900) / 2.'],
      ['3600.', false, 'MoDC is not destroyed, so it adds nothing.'],
      ['1250.', false, 'Ilia is destroyed too.'],
    ],
    'Only destroyed monsters count, at original ATK.',
    [cardText('Verdict of Anubis'), cardText('Magician of Dark Chaos - Black Chaos')]),

  mc('jb-odion-11', 'odion', 1,
    'Primite Drillbeam: which lets you activate it without revealing a card?',
    [
      ['Controlling an Apophis monster (a Normal Monster).', true, '"if you control a Normal Monster … you can activate this effect without revealing a card".'],
      ['Having Treasures of the Kings on the field.', false, 'Not a condition.'],
      ['Having Angel Trumpeter in your GY.', false, 'It must be on your field (or in hand to reveal).'],
    ],
    'Trap monsters are Normal Monsters on the field.',
    [cardText('Primite Drillbeam')]),

  mc('jb-odion-12', 'odion', 2,
    'Primite Lordly Lode is face-up. Angel Trumpeter and PSY-Frame Driver are in your GY. How much ATK does your Apophis the Serpent monster have?',
    [
      ['2200 (1600 + 600).', true, '+300 for each Normal Monster with a different name in your GY; Apophis monsters are Normal Monsters.'],
      ['1600.', false, 'Normal Monsters you control get the boost.'],
      ['1900.', false, 'Two different names: +600.'],
    ],
    'Lode boosts Normal and Primite monsters.',
    [cardText('Primite Lordly Lode'), cardText('PSY-Frame Driver')]),

  mc('jb-odion-13', 'odion', 2,
    'Primite Dragon Ether Beryl is in your GY. Your GY also holds 2 Apophis Traps; your field has no monsters. In your Standby Phase, can it return to your hand?',
    [
      ['No: it needs a Normal Monster on your field or in your GY; Apophis Traps in the GY are Traps.', true, 'Angel Trumpeter in the GY, or an Apophis monster on your field, would do.'],
      ['Yes: Apophis cards count as Normal Monsters.', false, 'Only while they are monsters on the field.'],
    ],
    'Trap monsters are Normal Monsters only on the field.',
    [cardText('Primite Dragon Ether Beryl'), cardText('Apophis the Serpent')]),

  mc('jb-odion-14', 'odion', 1,
    'You activate Dominus Purge from your hand. Which of your cards can no longer activate its effect for the rest of the Duel?',
    [
      ['Ash Blossom & Joyous Spring (FIRE).', true, 'Purge from hand: no DARK, WATER or FIRE monster effects.'],
      ['The Man with the Mark (EARTH).', false, 'EARTH is not in Purge\'s list.'],
      ['Apophis the Serpent.', false, 'A Trap; its effects are not monster effects.'],
    ],
    'The player guide calls Purge "free" from hand; it costs your Ashes and your DARK/FIRE Extra Deck monsters.',
    [cardText('Dominus Purge'), guide('§4')]),

  mc('jb-odion-15', 'odion', 2,
    'You activated Dominus Impulse from your hand earlier this Duel. Does Inspector Boarder\'s lock (LIGHT monster) still apply?',
    [
      ['Yes: Boarder\'s lock is continuous; Impulse only stops activated effects.', true, 'Continuous effects are not "activated".'],
      ['No: you cannot use LIGHT monster effects.', false, 'That covers activations only.'],
    ],
    'Drawbacks say "cannot activate the effects".',
    [cardText('Dominus Impulse', 'you cannot activate the effects of LIGHT, EARTH, and WIND monsters for the rest of this Duel'), cardText('Inspector Boarder')]),

  mc('jb-odion-16', 'odion', 1,
    'Songs of the Dominators negates a monster effect. When can you add a Dominus card from your Deck?',
    [
      ['If a Trap is already in your GY.', true, '"then if you have a Trap in your GY, you can add 1 Dominus card".'],
      ['Always.', false, 'Conditional.'],
    ],
    'Use a Trap earlier in the Duel and Songs becomes a +1.',
    [cardText('Songs of the Dominators')]),

  mc('jb-odion-17', 'odion', 2,
    'Inspector Boarder is face-up. The field has their Kewl Tune Remix and Kewl Tune Crackle (Synchro) and your Divine Serpent Apophis (Fusion). They have activated 1 monster effect since Boarder came out. How many more?',
    [
      ['1: 2 types (Synchro, Fusion), 1 used.', true, 'Types, not monsters.'],
      ['2: 3 Extra Deck monsters, 1 used.', false, 'Two Synchros count once.'],
      ['0.', false, '1 < 2.'],
    ],
    'Your own Fusion raises their limit too.',
    [cardText('Inspector Boarder')]),

  mc('jb-odion-18', 'odion', 2,
    'Inspector Boarder is face-up. You activate 3 Traps this turn (Apophis, Dominus Purge, Solemn Warning). Do they count toward your limit?',
    [
      ['No: Boarder only counts monster effects.', true, 'Traps are free under Boarder.'],
      ['Yes: every activation counts.', false, 'Only "monster effects".'],
    ],
    'Boarder + Traps is the point.',
    [cardText('Inspector Boarder')]),

  mc('jb-odion-19', 'odion', 2,
    'Inspector Boarder: an opponent\'s monster effect activation was negated by your Songs. Does it count toward their limit?',
    [
      ['Yes.', true, '"If an effect\'s activation was negated, it still counts toward the total for that turn."'],
      ['No.', false, 'Boarder says otherwise.'],
    ],
    'Negated attempts still use up their count.',
    [cardText('Inspector Boarder')]),

  mc('jb-odion-20', 'odion', 2,
    'Their board: Kewl Tune B2B, after 4 Synchro Summons on their last turn. On your turn you Normal Summon The Man with the Mark and Xyz Summon Super Starslayer TY-PHON - Sky Crisis using it. Which is true?',
    [
      ['B2B (3200 ATK) cannot activate its effects while TY-PHON is on the field, and you cannot Normal or Special Summon again this turn.', true, 'Both clauses of TY-PHON.'],
      ['TY-PHON needs two Level 12 monsters.', false, 'Its alternate summon uses 1 monster after their 2+ Extra Deck summons.'],
      ['B2B is destroyed.', false, 'It is locked, not destroyed.'],
    ],
    'Make TY-PHON last in your turn.',
    [cardText('Super Starslayer TY-PHON - Sky Crisis'), cardText('Kewl Tune B2B')]),

  mc('jb-odion-21', 'odion', 2,
    'You need 3000 damage this turn. Should you open with Pot of Prosperity?',
    [
      ['No: for the rest of the turn after it resolves, all damage your opponent takes is halved.', true, 'Battle and effect damage.'],
      ['Yes: it only affects draws.', false, 'It also halves damage.'],
    ],
    'Prosperity is a turn-1 dig card.',
    [cardText('Pot of Prosperity', 'any damage your opponent takes is halved')]),

  mc('jb-odion-22', 'odion', 1,
    'When must Pot of Extravagance be activated?',
    [
      ['At the start of your Main Phase 1, before anything else.', true, 'Its activation timing.'],
      ['Any time in your Main Phase.', false, 'Only at the start of Main Phase 1.'],
    ],
    'The banish is random: 3 Divine Serpent Apophis among 15 cards can be hit.',
    [cardText('Pot of Extravagance')]),

  mc('jb-odion-23', 'odion', 2,
    'Evolzar Lars has two Apophis the Swamp Deity (Reptile) as material. How many times can it negate this turn?',
    [
      ['Up to twice: each use detaches 1 when all materials are Reptile, and it has no once-per-turn.', true, 'Its text has no OPT.'],
      ['Once: 2 materials per use.', false, 'Only 1 per use with all-Reptile materials.'],
    ],
    'It negates face-up cards\' effects until end of turn, not activations.',
    [cardText('Evolzar Lars')]),

  mc('jb-odion-24', 'odion', 2,
    'You control Silhouhatte Rabbit. On their turn you flip Apophis the Serpent from your Spell & Trap Zone. What can Rabbit do?',
    [
      ['Target and destroy 1 Spell/Trap they control (once per turn).', true, '"If a card in the Spell & Trap Zone is Special Summoned to the Monster Zone".'],
      ['Nothing: it only works on your turn.', false, 'No turn restriction.'],
    ],
    'Rabbit turns every Apophis flip into backrow removal.',
    [cardText('Silhouhatte Rabbit')]),

  mc('jb-odion-25', 'odion', 2,
    'Retaliating "C" (your side card) is face-up after summoning itself. You activate Dominus Impulse. Does Impulse\'s destroy clause work?',
    [
      ['Only if a Trap was already in your GY before Retaliating "C" came out: your used Traps are now banished instead of going to the GY.', true, 'Retaliating "C" banishes every card that would go to the GY, yours included.'],
      ['Always.', false, 'Your GY stops filling with Traps.'],
    ],
    'It also stops Divine Serpent Apophis from re-Setting Traps (they are banished).',
    [cardText('Retaliating "C"'), cardText('Dominus Impulse')]),

  mc('jb-odion-26', 'odion', 2,
    'You activated Songs of the Dominators from your hand last turn. On the opponent\'s turn (the "next turn"), can you use Artifact Lancea from your hand?',
    [
      ['No: until the end of the next turn you cannot activate monster effects in your hand.', true, 'Songs\' drawback.'],
      ['Yes: Lancea is a Quick Effect.', false, 'The drawback covers it.'],
    ],
    'Plan hand traps around Songs.',
    [cardText('Songs of the Dominators'), cardText('Artifact Lancea')]),

  mc('jb-odion-27', 'odion', 2,
    'Swamp Deity count: you control a face-up Apophis the Serpent monster and a Set (face-down) Anti-Spell Fragrance. How many face-up cards can the Swamp Deity negate?',
    [
      ['Plan on 1 (the Serpent monster); the face-down card is doubtful. Confirm with the judge.', true, 'See the judge-call note.'],
      ['2.', false, 'Relies on counting a face-down card.'],
      ['0: trap monsters never count.', false, 'The player guide and the engine plan count them.'],
    ],
    'Judge call.',
    [cardText('Apophis the Swamp Deity'), guide('§1')],
    {
      judgeCall: {
        readingA: 'A face-up Apophis the Serpent monster is still a Continuous Trap Card, so it counts. A face-down card\'s type is hidden and it is safer not to count it.',
        readingB: 'Only face-up Continuous Traps in the Spell & Trap Zone count (then the answer is 0 here), or face-down ones count too (then 2).',
        practical: 'Count face-up Apophis monsters; never count face-down cards; confirm at your first locals.',
      },
    }),

  mc('jb-odion-28', 'odion', 3,
    'Verdict count: you control Treasures of the Kings, 1 Set card, an Apophis the Serpent monster and a Set Verdict. Is Verdict live?',
    [
      ['Doubtful: it depends on whether the Apophis monster counts as a Trap you control.', true, 'See the judge-call note.'],
      ['Yes, clearly.', false, 'Not settled by our sources.'],
      ['No, clearly.', false, 'Not settled either.'],
    ],
    'Judge call. Build to 3 with Spell & Trap Zone cards when you can.',
    [cardText('Verdict of Anubis'), guide('§4', 'A trap monster is still a Trap card, so it can be counted and targeted as either.')],
    {
      judgeCall: {
        readingA: 'The Apophis monster is "also still a Trap", so it is one of the Spells/Traps you control (the player guide\'s reading): Treasures + Set card + Serpent = 3.',
        readingB: 'Only cards in the Spell & Trap Zone and Field Zone count as your Spells/Traps: only 2.',
        practical: 'Set an extra card to reach 3 without the monster; ask the judge.',
      },
    }),

  mc('jb-odion-29', 'odion', 3,
    'Verdict of Anubis negates their Ritual Spell while their Magician of Dark Chaos is face-up (their Spells/Traps "cannot be destroyed … by your card effects"). The negated Spell is not destroyed. Does the "then" wipe still happen?',
    [
      ['Unsettled: "then" may require the destroy to have happened.', true, 'See the judge-call note.'],
      ['Yes, always.', false, 'Not settled.'],
    ],
    'Judge call.',
    [cardText('Verdict of Anubis', 'Negate the activation, and if you do, destroy that card, then if you control "Temple of the Kings", you can destroy'), psct('"then" requires the previous action to have been performed.')],
    {
      judgeCall: {
        readingA: 'The wipe follows "then" after "destroy that card"; if the card was not destroyed, the wipe does not happen.',
        readingB: 'The activation was negated ("and if you do" succeeded); the failed destroy does not block the wipe.',
        practical: 'Against MoDC, remove MoDC first (Drillbeam, Divine Serpent) or ask the judge before counting on the wipe.',
      },
    }),

  mc('jb-odion-30', 'odion', 3,
    'Their Kewl Tune B2B stands after a big turn. Your hand: The Man with the Mark. If you Normal Summon it and activate its search, what can B2B do?',
    [
      ['Respond: B2B triggers when you activate a monster effect.', true, 'Skip the optional search if you want to deny the window, then make TY-PHON.'],
      ['Nothing: B2B only works on its own turn.', false, 'It is a Quick Effect on your activations.'],
    ],
    'Your Traps never give B2B a window; your monster effects do.',
    [cardText('Kewl Tune B2B', 'When your opponent activates a monster effect (Quick Effect)'), metaMap('M2_map §9 weakness 2')]),
];

// ---------------------------------------------------------------------------------------------
// Meta interactions
// ---------------------------------------------------------------------------------------------

const META_QUESTIONS: JudgeQuestion[] = [
  mc('jb-meta-01', 'meta', 3,
    'On your turn, their face-up Mind Shuffle activates its swap (return a Level 7+ monster, Special Summon a Light and Darkness Ritual monster from hand). Which of your cards can negate it?',
    [
      ['Dominus Impulse.', true, '"a card or effect is activated that includes an effect that Special Summons".'],
      ['Solemn Warning.', false, 'An effect of a face-up Trap is not a Spell/Trap Card activation or a monster effect.'],
      ['Verdict of Anubis.', false, 'Not a card activation.'],
    ],
    'Impulse is your answer to summoning effects of face-up Spells/Traps.',
    [cardText('Mind Shuffle'), cardText('Dominus Impulse'), metaMap('M1_map §5 choke 9')]),

  mc('jb-meta-02', 'meta', 2,
    'Sky Striker Ace - Raye Tributes itself to Special Summon Sky Striker Ace = Zero. Which of your cards work? (Pick all that apply.)',
    [
      ['Dominus Impulse.', true, 'Negates the effect.'],
      ['Solemn Warning.', true, 'Negates the activation (a monster effect that includes a Special Summon).'],
      ['Infinite Impermanence.', false, 'Raye is already Tributed as the cost: nothing to target.'],
    ],
    'Costs can remove the source before you respond.',
    [metaMap('M4_map §5 choke 3'), cardText('Sky Striker Ace - Raye')],
    { multi: true }),

  mc('jb-meta-03', 'meta', 2,
    'Your Dominus Purge negates Hideout in the Sky, Coulomb\'s effect (token to your field + search). Do you still get the Mech Beast Token?',
    [
      ['No: the whole effect is negated, token included.', true, 'The token and the search are one effect ("and if you do").'],
      ['Yes, only the search is negated.', false, 'Negation hits the whole effect.'],
    ],
    'Blitzclique needs that token as a destruction target going first.',
    [metaMap('M6_map verifier corrections', 'Ash on Coulomb negates the whole effect, so there is no leftover token.'), cardText('Hideout in the Sky, Coulomb')]),

  mc('jb-meta-04', 'meta', 3,
    'Kewl Tune Cue\'s Normal Summon trigger (Special Summon a Tuner). You answer with Dominus Impulse (no Trap in your GY). What stays on their field?',
    [
      ['Cue: its effect is negated, but Cue can still be Synchro Material with a Tuner from their hand.', true, 'Impulse negates the effect, not the monster.'],
      ['Nothing: Impulse destroys Cue.', false, 'Only with a Trap already in your GY.'],
    ],
    'Solemn Warning (destroys Cue) or Impermanence (negates Cue and its hand-material clause) leave less behind.',
    [cardText('Kewl Tune Cue', 'If this card on the field would be used as Synchro Material, 1 Tuner in your hand can be used'), metaMap('M2_map §5 choke 1')]),

  mc('jb-meta-05', 'meta', 2,
    'Fydraulis Harmonia (M2/M3) triggers "When a monster your opponent controls activates its effect". Which of your plays gives it a window?',
    [
      ['The Man with the Mark\'s search.', true, 'An on-field monster effect of yours.'],
      ['Flipping Apophis the Serpent.', false, 'A Trap activation.'],
      ['Your Ash Blossom from hand.', false, 'Not a monster on the field.'],
    ],
    'Harmonia and B2B punish your monster effects only.',
    [cardText('Fydraulis Harmonia'), metaMap('M2_map verifier corrections')]),

  mc('jb-meta-06', 'meta', 2,
    'Their center monster is protected by Elfnotes: Welcome Home ("cannot be destroyed by card effects"). Can Primite Drillbeam remove it?',
    [
      ['Yes: Drillbeam banishes.', true, 'Banish is not destruction.'],
      ['No: it is protected.', false, 'Only from destruction.'],
    ],
    'Pick removal that fits the protection.',
    [cardText('Elfnotes: Welcome Home'), cardText('Primite Drillbeam')]),

  mc('jb-meta-07', 'meta', 1,
    'Ame no Murakumo no Mitsurugi is Special Summoned on your turn and destroys all your monsters. You control The Man with the Mark, an Apophis the Serpent monster and Temple. What survives?',
    [
      ['Both: the Man and your Apophis monster cannot be destroyed by card effects.', true, 'Destruction wipes miss your protected monsters.'],
      ['Nothing.', false, 'They are protected.'],
    ],
    'Odion\'s protection turns Murakumo\'s wipe into a blank.',
    [cardText('Ame no Murakumo no Mitsurugi'), cardText('The Man with the Mark')]),

  mc('jb-meta-08', 'meta', 2,
    'You activate Primite Drillbeam. Their Murakumo responds: "your opponent can discard 1 card, or that effect is negated". What are your options?',
    [
      ['Discard 1 card to keep Drillbeam\'s effect, or let it be negated.', true, 'It is a soft negate.'],
      ['Nothing: Drillbeam is negated.', false, 'You choose.'],
    ],
    'Keep a spare card in hand against Mitsurugi.',
    [cardText('Ame no Murakumo no Mitsurugi')]),

  mc('jb-meta-09', 'meta', 2,
    'Your card makes their Mirrorjade the Iceblade Dragon leave the field. What happens in the End Phase, and what protects you?',
    [
      ['Mirrorjade\'s effect destroys all your monsters; The Man with the Mark + Temple keep your Man and Apophis monsters alive.', true, 'The nuke is destruction.'],
      ['Nothing: only battle destruction triggers it.', false, 'Any removal by your card while they control it.'],
    ],
    'Taking control (not removing) avoids the nuke entirely.',
    [cardText('Mirrorjade the Iceblade Dragon'), metaMap('M7_map §5 choke 10')]),

  mc('jb-meta-10', 'meta', 1,
    'Super Polymerization uses your Divine Serpent Apophis as Fusion Material. Does The Man with the Mark stop it?',
    [
      ['No: being used as material is not destruction.', true, 'And nobody can respond to Super Polymerization.'],
      ['Yes.', false, 'Protection covers destruction only.'],
    ],
    'Their going-second breakers ignore destruction protection.',
    [cardText('Super Polymerization'), cardText('The Man with the Mark')]),

  mc('jb-meta-11', 'meta', 3,
    'Magical Meltdown is face-up. They activate Invocation to Fusion Summon. Which of your cards can stop it?',
    [
      ['Dominus Impulse (negates the effect).', true, 'Meltdown only stops activation negation (QA 23472).'],
      ['Verdict of Anubis.', false, 'Its job is negating the activation, which Meltdown forbids.'],
      ['Solemn Warning.', false, 'Same: activation negation.'],
    ],
    'Effect negation vs activation negation.',
    [cardText('Magical Meltdown'), qa('23472', 'red-team S2_notes_real.md')]),

  mc('jb-meta-12', 'meta', 3,
    'They activate Magical Meltdown itself. Can Verdict of Anubis negate that activation?',
    [
      ['Yes: Meltdown does not include a Fusion Summon, so its own activation is not protected.', true, 'Its protection covers their Fusion-summoning cards and effects.'],
      ['No: Meltdown protects everything.', false, 'Read what it protects.'],
    ],
    'Hit the Field Spell before it protects their Fusions.',
    [cardText('Magical Meltdown')]),

  mc('jb-meta-13', 'meta', 2,
    'M3 uses Santa Claws: Tributes one of your monsters and Special Summons Santa Claws to your field. Who gets its End Phase draw?',
    [
      ['You: its controller activates it.', true, 'Konami QA 13037.'],
      ['The Elfnote player.', false, 'Santa Claws sits on your field.'],
    ],
    'Tributing ignores your protection, but you get a card back.',
    [qa('13037', 'triage_b.md R4', 'Its controller activates it, and it sits on the opponent\'s field.'), cardText('Santa Claws')]),

  mc('jb-meta-14', 'meta', 2,
    'Their Evenly Matched resolves (they control 1 card). Who chooses which of your cards stay?',
    [
      ['You: you banish your own cards face-down until you have as many as they do.', true, 'Konami FAQ 13293 / QA 21194.'],
      ['They do.', false, 'You banish your own cards.'],
    ],
    'Keep Treasures or your best Set card; the Man\'s protection does not stop banishing.',
    [cardText('Evenly Matched'), faq('13293', 'triage_b.md R5'), qa('21194', 'triage_b.md R5')]),

  mc('jb-meta-15', 'meta', 3,
    'They Normal Summon The Winged Dragon of Ra - Sphere Mode by Tributing 3 of your monsters. You Solemn Warning the summon. What happens?',
    [
      ['Ra is negated and destroyed, but your 3 monsters stay Tributed (the Tributes were paid to summon).', true, 'Summon costs are not refunded.'],
      ['Your monsters return to the field.', false, 'Costs are never refunded.'],
    ],
    'Keep 2 or fewer monsters on the field when they might have Ra.',
    [cardText('The Winged Dragon of Ra - Sphere Mode'), rulebook('Glossary: Pay a Cost'), qa('16178', 'triage/red-team', 'Ra Sphere Mode needs 3 of our monsters')]),

  mc('jb-meta-16', 'meta', 2,
    'Forbidden Droplet: they send a Trap and a monster from hand as cost. Can you chain Verdict of Anubis?',
    [
      ['No: you cannot respond with cards of the same original type as the cost (Trap).', true, 'Droplet\'s text.'],
      ['Yes: Verdict is a Counter Trap.', false, 'Type, not speed.'],
    ],
    'If they only send Spells/monsters, your Traps can respond.',
    [cardText('Forbidden Droplet')]),

  mc('jb-meta-17', 'meta', 2,
    'Mannadium Reframing (M2 side) negates your Trap activation. When can they use it?',
    [
      ['Only while they control a Synchro Monster.', true, 'Its condition.'],
      ['Any time.', false, 'It needs a Synchro.'],
    ],
    'Verdict of Anubis can chain to Reframing (a Trap Card activation).',
    [cardText('Mannadium Reframing')]),

  mc('jb-meta-18', 'meta', 3,
    'F.A. Dawn Dragster (M3) activates to negate your Dominus Impulse. What can you chain?',
    [
      ['Songs of the Dominators: Dawn Dragster\'s effect is a monster effect on the field.', true, 'Songs negates it; your Impulse then resolves.'],
      ['Verdict of Anubis.', false, 'Dawn Dragster is a monster effect, not a Spell/Trap Card.'],
    ],
    'Monster negates are answered by monster-effect negation.',
    [cardText('F.A. Dawn Dragster'), cardText('Songs of the Dominators')]),

  mc('jb-meta-19', 'meta', 3,
    'Chaos Angel was Synchro Summoned with a LIGHT material ("Synchro Monsters you control are unaffected by monster effects activated by your opponent"). Which of your effects can still remove their Synchros?',
    [
      ['Primite Drillbeam and Verdict of Anubis\'s wipe (Spell/Trap effects).', true, 'Only monster effects are blocked.'],
      ['Divine Serpent Apophis\'s destroy.', false, 'A monster effect: their Synchros are unaffected.'],
    ],
    'Read "monster effects" vs "activated effects".',
    [cardText('Chaos Angel')]),

  mc('jb-meta-20', 'meta', 3,
    'Titaniklad the Ash Dragon was Fusion Summoned this turn ("unaffected by the activated effects of any other monsters Special Summoned from the Extra Deck" for the rest of the turn). Can Divine Serpent Apophis destroy it this turn?',
    [
      ['No: Divine Serpent was Special Summoned from the Extra Deck.', true, 'Use a Spell/Trap instead, or wait until next turn.'],
      ['Yes: it targets.', false, 'Targeting does not matter here.'],
    ],
    'Timing-limited immunity.',
    [cardText('Titaniklad the Ash Dragon')]),

  mc('jb-meta-21', 'meta', 2,
    'The Dragon that Devours the Dogma is "unaffected by other cards\' effects" while an Ecclesia monster is on the field or in either GY. Can Drillbeam remove it?',
    [
      ['Not while that condition holds.', true, 'Unaffected by all other cards.'],
      ['Yes: it targets.', false, 'No targeting exception.'],
    ],
    'Remove the Ecclesia first, or go around it.',
    [cardText('The Dragon that Devours the Dogma')]),

  mc('jb-meta-22', 'meta', 3,
    'Their Crossout Designator declares a card name. Which of your cards can they shut off with it?',
    [
      ['Only cards they also have in their own Main Deck (e.g. Ash Blossom): they must banish a copy from their Main Deck.', true, 'The declared card is banished from the Crossout player\'s Main Deck.'],
      ['Any card: they just name it.', false, 'They need a copy in their Main Deck.'],
    ],
    'Invoked players name Ash against you; your Dominus cards are safe.',
    [cardText('Crossout Designator')]),

  mc('jb-meta-23', 'meta', 1,
    'Thunder King Rai-Oh (Blitzclique family option) is face-up. What stops working for you?',
    [
      ['All adds from the Deck: Treasures\' search, the Man\'s search, Lode\'s search, Songs\' Dominus add, Terraforming.', true, '"Neither player can add cards from their Deck to their hand except by drawing them."'],
      ['Nothing: it only affects them.', false, 'Neither player.'],
    ],
    'Drillbeam or Divine Serpent\'s destroy handles it.',
    [cardText('Thunder King Rai-Oh')]),

  mc('jb-meta-24', 'meta', 2,
    'The Hallowed Azamina Special Summons Azamina Ilia Silvia from the Extra Deck. Can Ash Blossom negate it?',
    [
      ['No: Ash covers Special Summons from the Deck, not the Extra Deck.', true, 'Use Verdict, Impulse or Warning.'],
      ['Yes.', false, 'The Extra Deck is not the Deck for Ash.'],
    ],
    'Read the zone.',
    [cardText('Ash Blossom & Joyous Spring'), cardText('The Hallowed Azamina')]),

  mc('jb-meta-25', 'meta', 3,
    'Their Kewl Tune Remix activates on your turn: it Tributes itself (cost) to recycle Tuners and Synchro Summon. Which of your cards can negate it?',
    [
      ['Dominus Impulse (it Special Summons) or side-deck Ghost Belle (it summons from the GY).', true, 'They negate the effect/activation regardless of where Remix went.'],
      ['Infinite Impermanence.', false, 'Remix is gone as the cost: no target.'],
    ],
    'Remix dodges targeted negation.',
    [metaMap('M2_map verifier corrections', 'Remix Tributes itself as the cost, so Veiler/Impermanence cannot be chained to it.'), cardText('Kewl Tune Remix')]),

  mc('jb-meta-26', 'meta', 3,
    'Their Sky Striker Ace = Zero Tributes itself (cost) for its Quick Effect. Can Songs of the Dominators ("When your opponent activates a monster effect on the field") negate it?',
    [
      ['Unsettled: it was activated on the field, but Zero left as the cost.', true, 'See the judge-call note.'],
      ['Clearly yes.', false, 'Not settled by our sources.'],
      ['Clearly no.', false, 'Not settled either.'],
    ],
    'Use Dominus Impulse or Solemn Warning, which clearly work.',
    [cardText('Songs of the Dominators'), cardText('Sky Striker Ace = Zero')],
    {
      judgeCall: {
        readingA: 'The effect was activated by a monster on the field (location at activation), so Songs can negate it.',
        readingB: 'After the cost, no monster is on the field; the effect is treated as not "on the field".',
        practical: 'Prefer Dominus Impulse or Solemn Warning against Zero and Raye; ask the judge before relying on Songs.',
      },
    }),

  mc('jb-meta-27', 'meta', 3,
    'Black Chaos (Ritual Spell in their GY, unaffected by your activated effects) activates its "banish 2 cards" effect. Can Songs of the Dominators negate that effect?',
    [
      ['Unsettled: Songs negates the effect rather than affecting the monster, but Black Chaos is unaffected by your activated effects.', true, 'See the judge-call note.'],
      ['Clearly no.', false, 'Not settled.'],
      ['Clearly yes.', false, 'Not settled.'],
    ],
    'The safe answer is Solemn Warning on its summon, or Artifact Lancea (side) before it activates.',
    [cardText('Black Chaos'), cardText('Songs of the Dominators')],
    {
      judgeCall: {
        readingA: 'Negating an activated effect does not apply an effect to the monster itself, so "unaffected" does not stop Songs.',
        readingB: '"Unaffected by your opponent\'s activated effects" extends to effects that negate its own effects.',
        practical: 'Stop Black Chaos\'s summon with Solemn Warning; ask the judge before counting on Songs.',
      },
    }),

  mc('jb-meta-28', 'meta', 3,
    'Harpie\'s Feather Duster ("Destroy all Spell and Trap Cards your opponent controls") resolves while you control an Apophis the Serpent monster and The Man with the Mark + Temple. Is the Apophis monster destroyed?',
    [
      ['No either way: the Man protects it from destruction.', true, 'Whether a trap monster counts as a Trap for Harpie\'s is unsettled, but here it does not matter.'],
      ['Yes.', false, 'Protected by the Man.'],
    ],
    'Without the Man, whether Harpie\'s hits a trap monster in the Monster Zone is a judge call.',
    [cardText("Harpie's Feather Duster"), cardText('The Man with the Mark')],
    {
      judgeCall: {
        readingA: 'A trap monster is "also still a Trap", so Harpie\'s destroys it (when unprotected).',
        readingB: 'Harpie\'s only destroys cards in the Spell & Trap Zone.',
        practical: 'Keep The Man with the Mark + Temple up; then the question never arises.',
      },
    }),

  mc('jb-meta-29', 'meta', 3,
    'You remove their Mirrorjade with Primite Drillbeam ("negate its effects, and if you do, banish it"). Does its End Phase nuke still happen?',
    [
      ['Assume yes: the nuke triggers from leaving the field, after the on-field negation stopped applying.', true, 'See the judge-call note.'],
      ['No, it was negated.', false, 'Not settled.'],
    ],
    'Have The Man with the Mark + Temple up before removing Mirrorjade.',
    [cardText('Mirrorjade the Iceblade Dragon'), cardText('Primite Drillbeam')],
    {
      judgeCall: {
        readingA: 'Negation applied only while Mirrorjade was face-up on the field; once banished, its "leaves the field" trigger can activate.',
        readingB: 'Because Drillbeam negated its effects as part of the same effect, the trigger does not activate.',
        practical: 'Plan for the nuke; your protected monsters survive it anyway.',
      },
    }),

  mc('jb-meta-30', 'meta', 3,
    'Kewl Tune Synchro: "Add 1 Kewl Tune card…, then immediately after this effect resolves, you can Synchro Summon 1 Tuner Synchro Monster." Can Solemn Warning negate its activation as a card "that includes an effect that Special Summons"?',
    [
      ['Unsettled.', true, 'See the judge-call note.'],
      ['Clearly yes.', false, 'Not settled.'],
    ],
    'Clear answers: Verdict of Anubis (a Quick-Play Spell Card), Dominus Purge (the search), Ash (negates both parts).',
    [cardText('Kewl Tune Synchro'), cardText('Solemn Warning'), metaMap('M2_map §5 choke 3', 'Ash on it negates both the search and the Synchro.')],
    {
      judgeCall: {
        readingA: 'The Synchro Summon is part of what the card does (Ash negates both), so it "includes an effect that Special Summons".',
        readingB: 'The Synchro Summon happens after the effect resolves, so the effect itself only searches.',
        practical: 'Use Verdict or Purge on it; if you need Warning, it can also negate the Synchro Summon itself when it would happen.',
      },
    }),

  mc('jb-meta-31', 'meta', 2,
    'M1 uses Diabellstar the Black Witch\'s own summon ("by sending 1 card from your hand or field to the GY") while your Retaliating "C" is face-up. Can they?',
    [
      ['No: under a "sent to the GY is banished instead" effect, that send cost cannot be paid.', true, 'Konami QA 6878 (Diabellstar\'s procedure).'],
      ['Yes: the card is just banished instead.', false, 'The cost cannot be paid at all.'],
    ],
    'Retaliating "C" also shuts down send-to-GY costs.',
    [qa('6878', 'red-team S2_notes_real.md', 'The same applies to Diabellstar\'s summoning procedure'), cardText('Retaliating "C"')]),

  mc('jb-meta-32', 'meta', 2,
    'Artifact Lancea (your side card) is Tributed on their turn. They then try Aiwass, Divine Spirit of the Law\'s search ("banish this card…; add 1 Aleister"). Can they?',
    [
      ['No: nobody can banish for the rest of the turn, so the banish cost cannot be paid.', true, 'Same logic as Chaos Hunter\'s "cannot banish" in the research (Aiwass\'s search became illegal).'],
      ['Yes: only effect banishes are stopped.', false, 'Costs count.'],
    ],
    'Lancea blanks most of Invoked\'s engine for a turn.',
    [cardText('Artifact Lancea'), cardText('Aiwass, Divine Spirit of the Law'), { kind: 'research', ref: 'red-team S2_notes_real.md', quote: "Aiwass's banish-search, Reminiscent's cost and Swamp are now illegal." }]),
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
    [rulebook('Preparing to Duel')]),

  mc('jb-tourn-02', 'tournament', 1,
    'Deck size limits?',
    [
      ['Main 40–60, Extra up to 15, Side up to 15.', true, 'Standard limits.'],
      ['Main exactly 40.', false, '40 is the minimum.'],
    ],
    'Stay at 40 for consistency.',
    [digest('Deck construction'), rulebook('Things you need to Duel')]),

  mc('jb-tourn-03', 'tournament', 2,
    'Called by the Grave is Limited. You play 1 in the Main Deck. Can you add a second copy in the Side Deck?',
    [
      ['No: Limited means 1 copy across Main, Extra and Side combined.', true, 'The copy limit counts all three.'],
      ['Yes: the Side Deck is separate.', false, 'It counts.'],
    ],
    'Check the 2026-09-21 list: Called by the Grave, Terraforming, Pot of Prosperity, PSY-Framegear Gamma, Anti-Spell Fragrance and Solemn Judgment are Limited.',
    [digest('Deck construction', 'Max 3 copies of a card by name across Main+Extra+Side, lowered by the Forbidden & Limited list')]),

  mc('jb-tourn-04', 'tournament', 1,
    'After game 1 you side in 2 Ghost Belle. What must stay the same?',
    [
      ['The number of cards in your Side Deck (so 2 cards come out).', true, 'You show the count again.'],
      ['Nothing.', false, 'Side Deck count is checked.'],
    ],
    '1-for-1.',
    [rulebook('Preparing to Duel')]),

  mc('jb-tourn-05', 'tournament', 1,
    'Your opponent asks how many cards you hold and your LP. Must you answer?',
    [
      ['Yes, truthfully: hand size, GYs and LP are public knowledge.', true, 'You may also look at their GY with permission, without reordering it.'],
      ['No.', false, 'Public knowledge.'],
    ],
    'Rulebook: Public Knowledge.',
    [rulebook('Public Knowledge')]),

  mc('jb-tourn-06', 'tournament', 1,
    'Treasures of the Kings Sets Apophis the Serpent from your Deck. What must you do after searching the Deck?',
    [
      ['Shuffle it and let your opponent shuffle or cut.', true, 'After any search of the Deck.'],
      ['Nothing.', false, 'Always shuffle after looking through the Deck.'],
    ],
    'Rulebook: Search your Deck.',
    [rulebook('Glossary: Search your Deck', 'You must shuffle your Deck after any time you search it and let your opponent shuffle or cut.')]),

  mc('jb-tourn-07', 'tournament', 1,
    'Which two cards from the original Greenville list are Forbidden on the 2026-09-21 list, and what replaced them?',
    [
      ['Dimension Shifter → Inspector Boarder; PSY-Framelord Omega → I:P Masquerena.', true, 'The legal version of the list.'],
      ['Ash Blossom → Effect Veiler.', false, 'Ash is unlimited.'],
    ],
    'Player guide intro.',
    [guide('intro'), { kind: 'research', ref: 'konami_tcg_list_2026-09-21.json', quote: 'Dimension Shifter: Forbidden (Was Limited); PSY-Framelord Omega: Forbidden (Was Limited)' }]),

  mc('jb-tourn-08', 'tournament', 1,
    'Both players reach 0 LP at the same time (Verdict\'s burn and a simultaneous effect). Result?',
    [
      ['A draw.', true, 'Rulebook: Winning a Duel.'],
      ['The turn player wins.', false, 'It is a draw.'],
    ],
    'Then a new coin toss decides who chooses for the next Duel.',
    [rulebook('Winning a Duel', 'If you and your opponent both reach 0 LP at the same time, the Duel is declared a draw.')]),
];

// ---------------------------------------------------------------------------------------------
// "Can I respond?" drills
// ---------------------------------------------------------------------------------------------

const RESPOND_DRILLS: JudgeQuestion[] = [
  respond('jb-resp-01', 'meta', 1,
    templeBoard({ lp: 8000, handHidden: 4 }),
    { by: 'opp', card: 'Ragged Records of Rites', action: 'activates Ragged Records of Rites: reveal Light and Darkness Ritual, add Griffoh from the Deck.', tags: ['spellActivation', 'search'] },
    [
      ['Verdict of Anubis', SET, true, 'They activated a Spell Card; conditions met.'],
      ['Dominus Purge', SET, true, 'The effect adds from the Deck to the hand.'],
      ['Solemn Warning', SET, false, 'No Special Summon.'],
      ['Ash Blossom & Joyous Spring', HAND, true, 'Add from the Deck.'],
      ['Apophis the Serpent', SET, true, 'Legal to activate (it has no timing limit), but it does not stop the search.', false],
    ],
    'Verdict wipes nothing here (no monsters), so Purge or Ash is the thrift play; Verdict is best saved for the Ritual Spell.',
    [cardText('Ragged Records of Rites'), cardText('Verdict of Anubis'), cardText('Dominus Purge')]),

  respond('jb-resp-02', 'meta', 2,
    templeBoard({ lp: 8000, handHidden: 3, spellTraps: [{ card: 'Mind Shuffle', zone: 'S3', faceUp: true }] }, { hand: ['Ash Blossom & Joyous Spring'], spellTraps: [
      { card: 'Verdict of Anubis', zone: 'S1', faceUp: false },
      { card: 'Dominus Purge', zone: 'S2', faceUp: false },
      { card: 'Songs of the Dominators', zone: 'S3', faceUp: false },
      { card: 'Solemn Warning', zone: 'S4', faceUp: false },
    ] }),
    { by: 'opp', card: 'Mind Shuffle', action: 'activates Mind Shuffle\'s search effect (it is already face-up): add Skull Archfiend of Chaos, then discard 1.', tags: ['faceUpSpellTrapEffect', 'search'] },
    [
      ['Verdict of Anubis', SET, false, 'Not a Spell/Trap Card activation: an effect of a face-up Trap.'],
      ['Dominus Purge', SET, true, '"a card or effect is activated that includes an effect that adds…".'],
      ['Ash Blossom & Joyous Spring', HAND, true, 'Add from the Deck.'],
      ['Songs of the Dominators', SET, false, 'Not a monster effect.'],
      ['Solemn Warning', SET, false, 'No Special Summon, and not a card activation.'],
    ],
    'Card activation vs effect of a face-up card.',
    [cardText('Mind Shuffle'), faq('10962', 'triage_b.md R11'), metaMap('M1_map §5 choke 2')]),

  respond('jb-resp-03', 'meta', 1,
    templeBoard({ lp: 8000, handHidden: 3, hand: ['Black Chaos', 'Black Luster Soldier - Soldier of Light and Darkness'], gy: ['Light and Darkness Ritual'] }),
    { by: 'opp', card: 'Black Chaos', action: 'Special Summons Black Chaos from the hand by shuffling Black Luster Soldier from the hand into the Deck.', tags: ['inherentSummon', 'ssFromHand'] },
    [
      ['Solemn Warning', SET, true, 'Negates the Summon itself.'],
      ['Dominus Impulse', SET, false, 'Nothing was activated.'],
      ['Verdict of Anubis', SET, false, 'Not a Spell/Trap Card.'],
      ['Ash Blossom & Joyous Spring', HAND, false, 'Not an activation, not from the Deck.'],
    ],
    'Only summon negation stops inherent summons.',
    [cardText('Black Chaos'), cardText('Solemn Warning')]),

  respond('jb-resp-04', 'meta', 2,
    templeBoard({ lp: 8000, handHidden: 4, monsters: [{ card: 'Kewl Tune Cue', zone: 'M1', position: 'atk', summonedBy: 'normal', summonedThisTurn: true }] }, { spellTraps: [
      { card: 'Solemn Warning', zone: 'S1', faceUp: false },
      { card: 'Dominus Impulse', zone: 'S2', faceUp: false },
      { card: 'Songs of the Dominators', zone: 'S3', faceUp: false },
      { card: 'Infinite Impermanence', zone: 'S4', faceUp: false },
    ], hand: ['Ash Blossom & Joyous Spring', 'Dominus Purge'] }),
    { by: 'opp', card: 'Kewl Tune Cue', action: 'Cue\'s trigger: Special Summon 1 Tuner from hand, Deck or GY.', tags: ['monsterEffectOnField', 'ssFromDeck'] },
    [
      ['Solemn Warning', SET, true, 'A monster effect that includes a Special Summon.'],
      ['Dominus Impulse', SET, true, 'An effect that Special Summons.'],
      ['Songs of the Dominators', SET, true, 'A monster effect activated on the field.'],
      ['Infinite Impermanence', SET, true, 'Target Cue; negated at resolution.'],
      ['Ash Blossom & Joyous Spring', HAND, true, 'The effect can Special Summon from the Deck.'],
      ['Dominus Purge', HAND, false, 'Nothing is added to the hand.'],
    ],
    'Five answers: pick the one that leaves the least (Warning destroys Cue; Impermanence also kills its hand-material clause).',
    [cardText('Kewl Tune Cue'), metaMap('M2_map §5 choke 1')]),

  respond('jb-resp-05', 'meta', 1,
    templeBoard({ lp: 8000, handHidden: 3, monsters: [{ card: 'Fallen of Albaz', zone: 'M2', position: 'atk', summonedBy: 'normal' }] }, { spellTraps: [
      { card: 'Verdict of Anubis', zone: 'S1', faceUp: false },
      { card: 'Solemn Warning', zone: 'S2', faceUp: false },
      { card: 'Dominus Impulse', zone: 'S3', faceUp: false },
      { card: 'Apophis the Serpent', zone: 'S4', faceUp: false },
    ] }),
    { by: 'opp', card: 'Super Polymerization', action: 'activates Super Polymerization (discard 1) to fuse Fallen of Albaz with your The Man with the Mark.', tags: ['quickPlayActivation', 'fusionSummon', 'unrespondable'] },
    [
      ['Verdict of Anubis', SET, false, 'Nothing can respond to Super Polymerization.'],
      ['Solemn Warning', SET, false, 'Same.'],
      ['Dominus Impulse', SET, false, 'Same.'],
      ['Apophis the Serpent', SET, false, 'Same.'],
    ],
    'Act before it is activated (their Normal Summon window), or accept it.',
    [cardText('Super Polymerization')]),

  respond('jb-resp-06', 'meta', 3,
    templeBoard({ lp: 8000, handHidden: 3, fieldSpell: { card: 'Magical Meltdown', faceUp: true }, monsters: [{ card: 'Aleister the Reminiscent', zone: 'M2', position: 'atk', summonedBy: 'normal' }] }),
    { by: 'opp', card: 'Invocation - "Sword"', action: 'activates Invocation - "Sword" to Fusion Summon Invoked Sorath.', tags: ['quickPlayActivation', 'fusionSummon', 'unrespondable'] },
    [
      ['Dominus Impulse', SET, true, 'It negates the effect, which Meltdown does not prevent (QA 23472).'],
      ['Dominus Purge', SET, false, 'Nothing is added from the Deck.'],
      ['Ash Blossom & Joyous Spring', HAND, false, 'The Fusion Summon is from the Extra Deck and the materials come from the field/banishment: no Ash category.'],
    ],
    'Effect negation beats Meltdown. Verdict of Anubis and Solemn Warning only negate activations, which Meltdown forbids: whatever their legality, they cannot stop it.',
    [cardText('Magical Meltdown'), qa('23472', 'red-team S2_notes_real.md')]),

  respond('jb-resp-07', 'meta', 2,
    {
      ...templeBoard({ lp: 8000, handHidden: 3, monsters: [{ card: 'Sky Striker Ace = Zero', zone: 'EMZ-L', position: 'atk', summonedBy: 'special' }] }, {}, 'Your turn 3, Main Phase 2. Their Zero activates its Quick Effect.'),
      turn: 3,
      turnPlayer: 'you',
      phase: 'main2',
    },
    { by: 'opp', card: 'Sky Striker Ace = Zero', action: 'Zero\'s Quick Effect: Tribute itself (cost), Special Summon Raye and Roze from Deck/GY, then destroy 1 card.', tags: ['monsterEffectOnField', 'ssFromDeck', 'ssFromGy', 'destroy'] },
    [
      ['Dominus Impulse', SET, true, 'Negates the summon effect.'],
      ['Solemn Warning', SET, true, 'A monster effect that includes a Special Summon.'],
      ['Ash Blossom & Joyous Spring', HAND, true, 'It can Special Summon from the Deck.'],
      ['Verdict of Anubis', SET, false, 'Not a Spell/Trap Card.'],
    ],
    'Zero is gone as the cost: targeted negation (Impermanence) would have nothing to target.',
    [cardText('Sky Striker Ace = Zero'), metaMap('M4_map §5 choke 7')]),

  respond('jb-resp-08', 'meta', 1,
    templeBoard({ lp: 8000, handHidden: 3 }, { hand: ['Solemn Judgment'] }),
    { by: 'opp', card: "Harpie's Feather Duster", action: "activates Harpie's Feather Duster.", tags: ['spellActivation', 'destroy'] },
    [
      ['Verdict of Anubis', SET, true, 'A Spell Card; conditions met.'],
      ['Apophis the Serpent', SET, true, 'It can be chained; as a monster it leaves the Spell & Trap Zone (and the Man protects it). It does not stop Harpie\'s.', false],
      ['Solemn Warning', SET, false, 'No Special Summon.'],
      ['Dominus Purge', SET, false, 'Nothing is added from the Deck.'],
    ],
    'Verdict is the real answer. Solemn Judgment in hand cannot be used: Traps must be Set first.',
    [cardText("Harpie's Feather Duster"), cardText('Verdict of Anubis')]),

  respond('jb-resp-09', 'meta', 2,
    { ...templeBoard({ lp: 8000, handHidden: 2, monsters: [{ card: 'Diabellstar the Black Witch', zone: 'M3', position: 'atk', summonedBy: 'special' }], spellTraps: [{ card: 'Evenly Matched', zone: 'S3', faceUp: false }] }), phase: 'battle-end' },
    { by: 'opp', card: 'Evenly Matched', action: 'at the end of their Battle Phase, activates their Set Evenly Matched (you control more cards than they do).', tags: ['trapActivation', 'banish'] },
    [
      ['Verdict of Anubis', SET, true, 'A Trap Card activation.'],
      ['Apophis the Serpent', SET, true, 'Can be chained (it is Speed 2 against a Normal Trap), but does not stop Evenly Matched.', false],
      ['Dominus Impulse', SET, false, 'No Special Summon.'],
      ['Solemn Warning', SET, false, 'No Special Summon.'],
    ],
    'After the chain, Divine Serpent Apophis (if you had one) would get its destroy: a Trap Card was activated.',
    [cardText('Evenly Matched'), cardText('Verdict of Anubis')]),

  respond('jb-resp-10', 'meta', 2,
    templeBoard({ lp: 8000, handHidden: 4, monsters: [{ card: 'Aluber the Jester of Despia', zone: 'M2', position: 'atk', summonedBy: 'normal' }] }),
    { by: 'opp', card: 'Branded Fusion', action: 'activates Branded Fusion: Fusion Summon Lubellion using Fallen of Albaz from the Deck + Aluber.', tags: ['spellActivation', 'fusionSummon', 'sendFromDeck'] },
    [
      ['Verdict of Anubis', SET, true, 'A Spell Card.'],
      ['Dominus Impulse', SET, true, 'A Fusion Summon is a Special Summon.'],
      ['Solemn Warning', SET, true, 'A Spell Card that includes a Special Summon.'],
      ['Ash Blossom & Joyous Spring', HAND, true, 'It can send Fusion Materials from the Deck to the GY.'],
      ['Dominus Purge', SET, false, 'Nothing is added to the hand.'],
    ],
    'Verdict also wipes Aluber (1800 original ATK: 900 burn).',
    [cardText('Branded Fusion'), metaMap('M7_map verifier corrections', 'Ash CAN negate it')]),

  respond('jb-resp-11', 'meta', 1,
    templeBoard({ lp: 8000, handHidden: 4, monsters: [{ card: 'Aluber the Jester of Despia', zone: 'M2', position: 'atk', summonedBy: 'normal', summonedThisTurn: true }] }, { spellTraps: [
      { card: 'Dominus Purge', zone: 'S1', faceUp: false },
      { card: 'Infinite Impermanence', zone: 'S2', faceUp: false },
      { card: 'Songs of the Dominators', zone: 'S3', faceUp: false },
      { card: 'Solemn Warning', zone: 'S4', faceUp: false },
      { card: 'Dominus Impulse', zone: 'S5', faceUp: false },
    ] }),
    { by: 'opp', card: 'Aluber the Jester of Despia', action: 'Aluber\'s trigger: add Branded Fusion from the Deck.', tags: ['monsterEffectOnField', 'search'] },
    [
      ['Dominus Purge', SET, true, 'A search.'],
      ['Infinite Impermanence', SET, true, 'Target Aluber.'],
      ['Songs of the Dominators', SET, true, 'On-field monster effect.'],
      ['Ash Blossom & Joyous Spring', HAND, true, 'Add from the Deck.'],
      ['Solemn Warning', SET, false, 'No Special Summon (you could have negated the Normal Summon itself earlier).'],
      ['Dominus Impulse', SET, false, 'No Special Summon.'],
    ],
    'Choke point 1 of the Branded map.',
    [cardText('Aluber the Jester of Despia'), metaMap('M7_map §5 choke 1')]),

  respond('jb-resp-12', 'meta', 3,
    templeBoard({ lp: 8000, handHidden: 3, fieldSpell: { card: 'Hideout in the Sky, Coulomb', faceUp: true }, monsters: [{ card: 'Surge Blitzclique', zone: 'M2', position: 'atk', summonedBy: 'normal' }] }),
    { by: 'opp', card: 'Hideout in the Sky, Coulomb', action: 'Coulomb\'s effect: Special Summon a Mech Beast Token to your field, and if they do, add Emi Blitzclique.', tags: ['faceUpSpellTrapEffect', 'search'] },
    [
      ['Dominus Purge', SET, true, 'It adds from the Deck: the whole effect is negated.'],
      ['Dominus Impulse', SET, true, 'It Special Summons (a token).'],
      ['Ash Blossom & Joyous Spring', HAND, true, 'It adds from the Deck.'],
      ['Solemn Warning', SET, false, 'An effect of a face-up Field Spell is neither a card activation nor a monster effect.'],
      ['Verdict of Anubis', SET, false, 'Not a card activation.'],
    ],
    'Face-up Spell effects: Dominus territory.',
    [cardText('Hideout in the Sky, Coulomb'), cardText('Solemn Warning'), metaMap('M6_map verifier corrections')]),

  respond('jb-resp-13', 'meta', 2,
    templeBoard({ lp: 8000, handHidden: 4 }, { spellTraps: [
      { card: 'Dominus Purge', zone: 'S1', faceUp: false },
      { card: 'Infinite Impermanence', zone: 'S2', faceUp: false },
      { card: 'Solemn Warning', zone: 'S3', faceUp: false },
    ] }, 'Aiwass, Divine Spirit of the Law was on their field; it has just banished itself as the cost.'),
    { by: 'opp', card: 'Aiwass, Divine Spirit of the Law', action: 'Aiwass banished itself from the field (cost): add Aleister the Reminiscent, then Normal Summon a Spellcaster.', tags: ['monsterEffectOnField', 'search', 'banish'] },
    [
      ['Dominus Purge', SET, true, 'Negates the search; Aiwass is already gone, so their starter is spent.'],
      ['Ash Blossom & Joyous Spring', HAND, true, 'Add from the Deck.'],
      ['Infinite Impermanence', SET, false, 'No face-up monster to target: Aiwass left as the cost.'],
      ['Solemn Warning', SET, false, 'No Special Summon (the granted Normal Summon comes after).'],
    ],
    'Choke point 2 of the Invoked map.',
    [metaMap('M8_map §5 CP2'), cardText('Aiwass, Divine Spirit of the Law')]),

  respond('jb-resp-14', 'chains', 2,
    { ...templeBoard({ lp: 8000, handHidden: 2, monsters: [{ card: 'Diabellstar the Black Witch', zone: 'M3', position: 'atk', summonedBy: 'special' }] }, { spellTraps: [
      { card: 'Verdict of Anubis', zone: 'S1', faceUp: false },
      { card: 'Apophis the Serpent', zone: 'S2', faceUp: false },
      { card: 'Infinite Impermanence', zone: 'S3', faceUp: false },
      { card: 'Dominus Impulse', zone: 'S4', faceUp: false },
    ] }), phase: 'damage-step' },
    { by: 'opp', action: 'during the Damage Step (before damage calculation) activates a Quick-Play Spell Card that changes your monster\'s ATK.', tags: ['quickPlayActivation'] },
    [
      ['Verdict of Anubis', SET, true, 'A Counter Trap may be activated in the Damage Step; they activated a Spell Card.'],
      ['Apophis the Serpent', SET, false, 'Not allowed in the Damage Step.'],
      ['Infinite Impermanence', SET, false, 'Not allowed in the Damage Step.'],
      ['Dominus Impulse', SET, false, 'Not allowed in the Damage Step.'],
    ],
    'Damage Step: Counter Traps and ATK/DEF changers only.',
    [rulebook('Damage Step Rules')]),

  respond('jb-resp-15', 'chains', 2,
    templeBoard({ lp: 8000, handHidden: 3 }, {}, 'You just activated Apophis the Serpent (Chain Link 1); they chain Solemn Judgment (Chain Link 2).'),
    { by: 'opp', card: 'Solemn Judgment', action: 'chains Solemn Judgment to your Apophis the Serpent.', tags: ['trapActivation', 'negate', 'lpCost'] },
    [
      ['Verdict of Anubis', SET, true, 'Counter Trap vs a Trap Card activation.'],
      ['Solemn Warning', SET, false, 'Judgment does not Special Summon.'],
      ['Dominus Impulse', SET, false, 'Spell Speed 2 cannot respond to a Counter Trap.'],
      ['Dominus Purge', SET, false, 'Speed 2, and no search.'],
    ],
    'Verdict also wipes their monsters (Temple is up).',
    [rulebook('Spell Speed 3'), cardText('Verdict of Anubis')]),

  respond('jb-resp-16', 'meta', 2,
    templeBoard({ lp: 8000, handHidden: 4 }, { spellTraps: [
      { card: 'Solemn Warning', zone: 'S1', faceUp: false },
      { card: 'Dominus Impulse', zone: 'S2', faceUp: false },
      { card: 'Songs of the Dominators', zone: 'S3', faceUp: false },
      { card: 'Infinite Impermanence', zone: 'S4', faceUp: false },
    ] }),
    { by: 'opp', card: 'Elfnote Lucina', action: 'Special Summons Elfnote Lucina from the hand to the center zone (its own procedure).', tags: ['inherentSummon', 'ssFromHand'] },
    [
      ['Solemn Warning', SET, true, 'Negates the Summon.'],
      ['Dominus Impulse', SET, false, 'Nothing was activated.'],
      ['Songs of the Dominators', SET, false, 'Nothing was activated.'],
      ['Infinite Impermanence', SET, false, 'Not against the summon itself (once Lucina is on the field you could target it before it searches).'],
    ],
    'Usually better: let it land and stop its search or Regina\'s Deck summon.',
    [cardText('Elfnote Lucina'), digest('Summoning windows')]),

  respond('jb-resp-17', 'meta', 2,
    templeBoard({ lp: 8000, handHidden: 3, monsters: [{ card: 'Elfnote Lucina', zone: 'M3', position: 'atk', summonedBy: 'special' }] }, { spellTraps: [
      { card: 'Solemn Warning', zone: 'S1', faceUp: false },
      { card: 'Dominus Impulse', zone: 'S2', faceUp: false },
      { card: 'Songs of the Dominators', zone: 'S3', faceUp: false },
      { card: 'Infinite Impermanence', zone: 'S4', faceUp: false },
    ] }),
    { by: 'opp', card: 'Elfnote Regina', action: 'Elfnote Regina\'s Quick Effect from the hand: send Lucina from the field (cost), Special Summon Regina.', tags: ['handEffect', 'ssFromHand'] },
    [
      ['Solemn Warning', SET, true, 'A monster effect that includes a Special Summon.'],
      ['Dominus Impulse', SET, true, 'An effect that Special Summons.'],
      ['Songs of the Dominators', SET, false, 'Activated in the hand, not on the field.'],
      ['Infinite Impermanence', SET, false, 'Regina is not face-up on the field; Lucina left as the cost.'],
      ['Ash Blossom & Joyous Spring', HAND, false, 'The summon is from the hand, not the Deck.'],
    ],
    'Their next step (Regina\'s Deck summon) is the bigger choke point.',
    [cardText('Elfnote Regina')]),

  respond('jb-resp-18', 'meta', 2,
    templeBoard({ lp: 8000, handHidden: 3, monsters: [{ card: 'Elfnote June Pride', zone: 'M3', position: 'atk', summonedBy: 'synchro' }] }, { spellTraps: [
      { card: 'Dominus Impulse', zone: 'S1', faceUp: false },
      { card: 'Songs of the Dominators', zone: 'S2', faceUp: false },
      { card: 'Infinite Impermanence', zone: 'S3', faceUp: false },
      { card: 'Solemn Warning', zone: 'S4', faceUp: false },
      { card: 'Verdict of Anubis', zone: 'S5', faceUp: false },
    ] }),
    { by: 'opp', card: 'Elfnote June Pride', action: 'June Pride\'s Quick Effect: return itself to the Extra Deck, and if it does, Special Summon up to 1 Elfnote each from hand, Deck and GY.', tags: ['monsterEffectOnField', 'ssFromDeck', 'ssFromHand', 'ssFromGy'] },
    [
      ['Dominus Impulse', SET, true, 'An effect that Special Summons.'],
      ['Songs of the Dominators', SET, true, 'On-field monster effect.'],
      ['Infinite Impermanence', SET, true, 'Target June Pride; its effect is negated if it is still face-up at resolution.'],
      ['Solemn Warning', SET, true, 'A monster effect that includes a Special Summon.'],
      ['Ash Blossom & Joyous Spring', HAND, true, 'It can Special Summon from the Deck.'],
      ['Verdict of Anubis', SET, false, 'A monster effect.'],
    ],
    'Choke point 4 of the Elfnote map.',
    [metaMap('M3_map §5 choke 4'), cardText('Elfnote June Pride')]),

  respond('jb-resp-19', 'meta', 3,
    templeBoard({ lp: 8000, handHidden: 3, monsters: [
      { card: 'Elfnote Power Patron', zone: 'M4', position: 'def', summonedBy: 'special' },
      { card: 'Elfnote Regina', zone: 'M3', position: 'atk', summonedBy: 'special' },
    ] }, { spellTraps: [
      { card: 'Songs of the Dominators', zone: 'S1', faceUp: false },
      { card: 'Infinite Impermanence', zone: 'S2', faceUp: false },
      { card: 'Dominus Purge', zone: 'S3', faceUp: false },
      { card: 'Verdict of Anubis', zone: 'S4', faceUp: false },
    ] }),
    { by: 'opp', card: 'Elfnote Power Patron', action: 'EPP\'s Quick Effect: target the center Regina, Level +3, then Synchro Summon June Pride.', tags: ['monsterEffectOnField', 'synchroSummon'] },
    [
      ['Songs of the Dominators', SET, true, 'On-field monster effect.'],
      ['Infinite Impermanence', SET, true, 'Target EPP.'],
      ['Dominus Purge', SET, false, 'No search.'],
      ['Verdict of Anubis', SET, false, 'A monster effect.'],
    ],
    'If it resolves, Solemn Warning can still negate the June Pride Synchro Summon itself.',
    [cardText('Elfnote Power Patron'), metaMap('M3_map §5 choke 3')]),

  respond('jb-resp-20', 'meta', 2,
    templeBoard({ lp: 8000, handHidden: 3, monsters: [
      { card: 'Ame no Murakumo no Mitsurugi', zone: 'M3', position: 'atk', summonedBy: 'special' },
      { card: 'Ame no Habakiri no Mitsurugi', zone: 'M2', position: 'atk', summonedBy: 'ritual' },
    ] }, {}, 'They activated Mitsurugi Prayers (Chain Link 1); you chained Dominus Impulse (Chain Link 2); they chain Mitsurugi Great Purification (Chain Link 3), Tributing Murakumo.'),
    { by: 'opp', card: 'Mitsurugi Great Purification', action: 'chains Mitsurugi Great Purification: negate your Dominus Impulse and destroy it.', tags: ['trapActivation', 'negate', 'tribute'] },
    [
      ['Verdict of Anubis', SET, true, 'Counter Trap vs a Trap Card activation.'],
      ['Solemn Warning', SET, false, 'Great Purification does not Special Summon (Murakumo\'s revive is its own later trigger).'],
      ['Dominus Purge', SET, false, 'No search in Great Purification itself.'],
    ],
    'Murakumo was Tributed as the cost: its search-and-revive trigger (and wipe) still follows.',
    [cardText('Mitsurugi Great Purification'), cardText('Ame no Murakumo no Mitsurugi')]),

  respond('jb-resp-21', 'meta', 2,
    templeBoard({ lp: 8000, handHidden: 3, spellTraps: [{ card: 'Deception of the Sinful Spoils', zone: 'S2', faceUp: false, note: 'Being sent as the cost.' }] }),
    { by: 'opp', card: 'The Hallowed Azamina', action: 'activates The Hallowed Azamina: Special Summon Azamina Ilia Silvia from the Extra Deck (treated as a Fusion Summon).', tags: ['spellActivation', 'ssFromExtra', 'fusionSummon'] },
    [
      ['Verdict of Anubis', SET, true, 'A Spell Card.'],
      ['Dominus Impulse', SET, true, 'It Special Summons.'],
      ['Solemn Warning', SET, true, 'A Spell Card that includes a Special Summon.'],
      ['Ash Blossom & Joyous Spring', HAND, false, 'The summon is from the Extra Deck, not the Deck.'],
      ['Dominus Purge', SET, false, 'No search.'],
    ],
    'Stopping it leaves them without Ilia Silvia\'s negate.',
    [cardText('The Hallowed Azamina'), cardText('Ash Blossom & Joyous Spring')]),

  respond('jb-resp-22', 'meta', 2,
    templeBoard({ lp: 8000, handHidden: 3, hand: ['Diabellstar the Black Witch'] }),
    { by: 'opp', card: 'Diabellstar the Black Witch', action: 'Special Summons Diabellstar from the hand by sending 1 card from the hand to the GY (its own procedure).', tags: ['inherentSummon', 'ssFromHand'] },
    [
      ['Solemn Warning', SET, true, 'Negates the Summon.'],
      ['Dominus Impulse', SET, false, 'Nothing activated.'],
      ['Ash Blossom & Joyous Spring', HAND, false, 'Not an activation.'],
    ],
    'Its Set trigger afterwards is a monster effect (Songs, Impermanence).',
    [cardText('Diabellstar the Black Witch')]),

  respond('jb-resp-23', 'meta', 2,
    templeBoard({ lp: 8000, handHidden: 3, monsters: [{ card: 'Kewl Tune Cue', zone: 'M1', position: 'atk', summonedBy: 'normal' }] }),
    { by: 'opp', card: 'Kewl Tune Synchro', action: 'activates Kewl Tune Synchro: add 1 Kewl Tune card from the Deck, then it may Synchro Summon.', tags: ['quickPlayActivation', 'search', 'synchroSummon'] },
    [
      ['Verdict of Anubis', SET, true, 'A Quick-Play Spell Card.'],
      ['Dominus Purge', SET, true, 'It adds from the Deck.'],
      ['Ash Blossom & Joyous Spring', HAND, true, 'Negates both the search and the Synchro.'],
    ],
    'Whether Solemn Warning can negate the activation is a judge call (see jb-meta-30).',
    [cardText('Kewl Tune Synchro'), metaMap('M2_map §5 choke 3')]),

  respond('jb-resp-24', 'meta', 2,
    templeBoard({ lp: 8000, handHidden: 3, hand: ['Mitsurugi no Miko, Wousu', 'Mitsurugi no Mikoto, Aramasa'] }, {
      monsters: [
        { card: 'The Man with the Mark', zone: 'M3', position: 'def', summonedBy: 'normal' },
        { card: 'Divine Serpent Apophis', zone: 'M2', position: 'atk', summonedBy: 'special' },
      ],
    }),
    { by: 'opp', card: 'Mitsurugi no Miko, Wousu', action: 'Special Summons Wousu from the hand by Tributing Aramasa from the hand and your Divine Serpent Apophis (its own procedure).', tags: ['inherentSummon', 'tribute'] },
    [
      ['Solemn Warning', SET, true, 'Negates the Summon; the Tributes are already paid, so Divine Serpent is still gone.'],
      ['Dominus Impulse', SET, false, 'Nothing activated.'],
    ],
    'Aramasa\'s "if Tributed" search still triggers. Protection from destruction never helps against Tributes.',
    [cardText('Mitsurugi no Miko, Wousu'), rulebook('Glossary: Pay a Cost')]),

  respond('jb-resp-25', 'meta', 1,
    templeBoard({ lp: 8000, handHidden: 3, hand: ['Light and Darkness Ritual', 'Magician of Dark Chaos - Black Chaos', 'Griffoh'] }, {
      hand: ['Retaliating "C"', 'PSY-Framegear Delta'],
    }, 'Game 2: you sided in Retaliating "C" and PSY-Framegear Delta. You control The Man with the Mark.'),
    { by: 'opp', card: 'Light and Darkness Ritual', action: 'activates Light and Darkness Ritual to Ritual Summon Magician of Dark Chaos with Griffoh as the Tribute.', tags: ['spellActivation', 'ritualSpell', 'ritualSummon'] },
    [
      ['Verdict of Anubis', SET, true, 'A Spell Card; conditions met.'],
      ['Dominus Impulse', SET, true, 'The Ritual Summon is a Special Summon.'],
      ['Solemn Warning', SET, true, 'A Spell Card that includes a Special Summon.'],
      ['Retaliating "C"', HAND, true, 'They activated a Spell Card that includes a Special Summon, so it can be Special Summoned in response. It does not stop the Ritual Summon: it punishes their GY plays afterwards (cards sent to the GY are banished instead).', false],
      ['PSY-Framegear Delta', HAND, false, 'You control a monster (The Man with the Mark).'],
    ],
    'Delta needs an empty Monster Zone on your side (or PSY-Framelord Lambda).',
    [cardText('Retaliating "C"'), cardText('PSY-Framegear Delta'), cardText('Light and Darkness Ritual')]),
];

export const JUDGE_BANK: JudgeQuestion[] = [
  ...PSCT_QUESTIONS,
  ...CHAIN_QUESTIONS,
  ...TRAP_TIMING_QUESTIONS,
  ...ODION_QUESTIONS,
  ...META_QUESTIONS,
  ...TOURNAMENT_QUESTIONS,
  ...RESPOND_DRILLS,
];

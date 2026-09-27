// Matchup Lab + opponent-AI data for the 8 meta decks.
// Lines are transcribed from the verified maps /Users/noot/ygo-meta-breaker/work/meta/M#_map.md
// (including the verifier corrections). Shares: data/meta_field.json (fieldShare = count / 504).
// Side plans are suggestions built from the maps' weaknesses and the Odion side deck: editable.
import type { CardName, InteractionKind, LineStep, MatchupEntry } from './types';
import { cardText, faq, metaMap, qa, research } from './sources';

type Answer = { card: CardName; how: string };
const a = (card: CardName, how: string): Answer => ({ card, how });

const step = (
  n: number,
  action: string,
  tags: InteractionKind[],
  chainable: boolean,
  extra: Partial<Omit<LineStep, 'n' | 'action' | 'tags' | 'chainable'>> = {},
): LineStep => ({ n, action, tags, chainable, ...extra });

// Frequently reused answers
const PURGE = a('Dominus Purge', 'negate the search (destroy the card if a Trap is already in your GY)');
const ASH_SEARCH = a('Ash Blossom & Joyous Spring', 'negate the add from the Deck');
const ASH_SSDECK = a('Ash Blossom & Joyous Spring', 'negate the Special Summon from the Deck');
const IMPULSE = a('Dominus Impulse', 'negate the summon effect (destroy the card if a Trap is already in your GY)');
const WARN_ACT = a('Solemn Warning', 'negate the activation (it includes a Special Summon) and destroy it; 2000 LP');
const WARN_SUMMON = a('Solemn Warning', 'negate the Summon itself; 2000 LP');
const VERDICT = a('Verdict of Anubis', 'negate the Spell/Trap Card, destroy it, then wipe their monsters and burn (needs 3 other Spells/Traps + Temple)');
const IMPERM = a('Infinite Impermanence', 'target the monster: its effect is negated if it is still face-up at resolution');
const SONGS = a('Songs of the Dominators', 'negate the on-field monster effect');
const BOARDER = a('Inspector Boarder', 'if face-up and they have used up their count, the monster effect cannot be activated at all');
const BELLE = a('Ghost Belle & Haunted Mansion', '(side) negate the GY activation');

export const MATCHUPS: MatchupEntry[] = [
  // ===========================================================================================
  {
    id: 'M1',
    name: 'Light and Darkness Ritual',
    fidelity: 'full',
    fieldShare: 153 / 504,
    topCutShare: 0.2390625,
    representative: { event: 'Vancouver WCQ Regional', date: '2026-09-12', placement: '1st Place' },
    identity: [
      'A Ritual deck built around three Level 8 bosses: Black Luster Soldier and Magician of Dark Chaos (unaffected by your activated effects unless they target them) and Black Chaos (unaffected by all of them while a Ritual Spell is in its controller\'s GY).',
      'One card (Griffoh, Ragged Records of Rites or Black Chaos) runs a single-thread engine, Mind Shuffle → Skull Archfiend of Chaos → Light and Darkness Ritual, backed by about 13 hand traps and 3 Dominus Impulse.',
      'It is 30% of the field and wins by beating down with 2800–3000 ATK bosses while banishing your cards (about 60% of its removal banishes).',
    ],
    lines: [
      {
        id: 'M1-A',
        name: 'Line A: one-card core (Griffoh, or Ragged Records → Griffoh)',
        needs: ['Griffoh'],
        steps: [
          step(1, '(Optional, if the starter is Ragged Records) Ragged Records of Rites: reveal Light and Darkness Ritual in the Deck, add Griffoh.', ['spellActivation', 'search'], true, {
            card: 'Ragged Records of Rites',
            odionAnswers: [VERDICT, PURGE, ASH_SEARCH],
            ifStopped: 'Falls back to Griffoh/Black Chaos if held; bricks if Ragged was the only starter.',
          }),
          step(2, 'Griffoh (Quick Effect, discards itself as cost): Set Mind Shuffle from the Deck; it can be activated this turn.', ['handEffect', 'setFromDeck'], true, {
            card: 'Griffoh',
            odionAnswers: [BOARDER],
            note: 'A Set, not an add: Ash, Droll and Dominus Purge cannot stop it.',
          }),
          step(3, 'Activate Mind Shuffle (Continuous Trap card activation).', ['trapActivation'], true, {
            card: 'Mind Shuffle',
            odionAnswers: [VERDICT, a('Solemn Judgment', '(side) negate the Trap Card activation')],
            note: 'Magician of Dark Chaos is not on the field yet, so the Trap is unprotected. Black Chaos\'s "place" route is not an activation.',
          }),
          step(4, 'Mind Shuffle search effect: add Skull Archfiend of Chaos, then discard 1 card (Skull).', ['faceUpSpellTrapEffect', 'search', 'discard'], true, {
            card: 'Mind Shuffle',
            odionAnswers: [PURGE, ASH_SEARCH],
            ifStopped: 'Without the Skull add they need Light and Darkness Ritual + BLS/MoDC in hand; usually the board is hand traps only.',
            note: 'An effect of a face-up Trap: Verdict of Anubis cannot answer it.',
          }),
          step(5, 'Skull Archfiend of Chaos GY trigger: send Light and Darkness Ritual from the Deck (cost); add Magician of Dark Chaos - Black Chaos.', ['gyEffect', 'sendFromDeck', 'search'], true, {
            card: 'Skull Archfiend of Chaos',
            odionAnswers: [ASH_SEARCH, PURGE],
            ifStopped: 'LaDR is still in the GY (cost) but no Ritual monster: a weak board.',
          }),
          step(6, 'Light and Darkness Ritual GY effect: add itself and Griffoh from the GY.', ['gyEffect', 'addFromGy'], true, {
            card: 'Light and Darkness Ritual',
            odionAnswers: [BELLE],
          }),
          step(7, 'Activate Light and Darkness Ritual: Ritual Summon Magician of Dark Chaos, Griffoh from hand as the entire Tribute.', ['spellActivation', 'ritualSpell', 'ritualSummon'], true, {
            card: 'Light and Darkness Ritual',
            ssCount: 1,
            odionAnswers: [VERDICT, IMPULSE, WARN_ACT, a('Retaliating "C"', '(side) Special Summon itself in response; the Tributes and LaDR are then banished instead of going to the GY')],
            ifStopped: 'No Ritual boss; at best Black Chaos if a Ritual monster is in hand.',
            note: 'The Ritual Summon happens inside the Spell\'s resolution: summon negation cannot touch it; negate the Spell.',
          }),
          step(8, 'Magician of Dark Chaos trigger: add 1 Spell from the GY (Ragged Records, or keep LaDR in the GY).', ['monsterEffectOnField', 'addFromGy'], true, {
            card: 'Magician of Dark Chaos - Black Chaos',
            odionAnswers: [SONGS, a('Infinite Impermanence', 'targets it, so MoDC is affected'), BELLE],
          }),
        ],
        endBoard: {
          monsters: ['Magician of Dark Chaos - Black Chaos'],
          spellTraps: ['Mind Shuffle'],
          handAfter: '4 cards, typically hand traps (Ash, Droll & Lock Bird, Dominus Impulse); Mulcharmys are dead because they control cards.',
          interruptions: [
            'Mind Shuffle on your turn: its search (adds Black Luster Soldier), then its swap: "When your opponent activates a card or effect" return MoDC to the hand and Special Summon BLS, which banishes 1 of your cards (targeted).',
            'Magician of Dark Chaos: their Spells/Traps cannot be destroyed or banished by your effects; it is unaffected by your non-targeting activated effects.',
            'Hand traps.',
          ],
        },
      },
      {
        id: 'M1-B',
        name: 'Line B: core + Sinful Spoils / Azamina extension',
        needs: ['Griffoh', 'WANTED: Seeker of Sinful Spoils'],
        steps: [
          step(1, 'Line A steps 2–5: Griffoh → Mind Shuffle → search Skull → Skull adds MoDC (LaDR in the GY).', ['handEffect', 'setFromDeck', 'trapActivation', 'faceUpSpellTrapEffect', 'search', 'gyEffect'], true, {
            odionAnswers: [PURGE, ASH_SEARCH, VERDICT],
          }),
          step(2, 'WANTED: Seeker of Sinful Spoils (Quick-Play): add Diabellstar the Black Witch.', ['quickPlayActivation', 'search'], true, {
            card: 'WANTED: Seeker of Sinful Spoils',
            odionAnswers: [VERDICT, PURGE, ASH_SEARCH],
          }),
          step(3, 'Normal Summon Diabellstar (or Special Summon it from hand by sending 1 card: inherent).', ['normalSummon', 'inherentSummon'], false, {
            card: 'Diabellstar the Black Witch',
            odionAnswers: [WARN_SUMMON],
            note: 'While Retaliating "C" is face-up, its send cost cannot be paid (QA 6878 logic).',
          }),
          step(4, 'Diabellstar trigger: Set Deception of the Sinful Spoils from the Deck.', ['monsterEffectOnField', 'setFromDeck'], true, {
            card: 'Diabellstar the Black Witch',
            odionAnswers: [SONGS, IMPERM],
          }),
          step(5, 'Activate Deception; its effect Tributes Diabellstar (cost) and adds The Hallowed Azamina.', ['spellActivation', 'faceUpSpellTrapEffect', 'search', 'tribute'], true, {
            card: 'Deception of the Sinful Spoils',
            odionAnswers: [VERDICT, PURGE, ASH_SEARCH],
            note: 'Droll is live here (Mind Shuffle already searched).',
          }),
          step(6, 'The Hallowed Azamina: send the face-up Deception, Special Summon Azamina Ilia Silvia from the Extra Deck (treated as a Fusion Summon).', ['spellActivation', 'ssFromExtra', 'fusionSummon', 'extraDeckSummon'], true, {
            card: 'The Hallowed Azamina',
            ssCount: 1,
            odionAnswers: [VERDICT, IMPULSE, WARN_ACT],
          }),
          step(7, 'LaDR GY effect adds LaDR + Griffoh; LaDR Ritual Summons MoDC (Griffoh as Tribute); MoDC adds a Spell from the GY.', ['gyEffect', 'addFromGy', 'ritualSpell', 'ritualSummon', 'monsterEffectOnField'], true, {
            ssCount: 2,
            odionAnswers: [VERDICT, IMPULSE, WARN_ACT, BELLE],
          }),
          step(8, 'End Phase: Deception Sets itself from the GY.', ['gyEffect'], true, { card: 'Deception of the Sinful Spoils' }),
        ],
        endBoard: {
          monsters: ['Magician of Dark Chaos - Black Chaos', 'Azamina Ilia Silvia'],
          spellTraps: ['Mind Shuffle', 'Deception of the Sinful Spoils'],
          handAfter: '2–3 hand traps.',
          interruptions: [
            'Azamina Ilia Silvia: when you activate a card or effect, Tribute itself to negate that effect (hard OPT). It cannot respond to your Counter Traps.',
            'Mind Shuffle search, then swap into BLS (1 targeted banish).',
            'Deception: 1500 LP drain (hard OPT) if a monster goes to your GY while they control an Azamina.',
          ],
        },
      },
      {
        id: 'M1-C',
        name: 'Line C: Black Chaos board',
        needs: ['Griffoh', 'Black Chaos'],
        steps: [
          step(1, 'Griffoh Sets Mind Shuffle; Mind Shuffle is activated.', ['handEffect', 'setFromDeck', 'trapActivation'], true, { odionAnswers: [BOARDER, VERDICT] }),
          step(2, 'Mind Shuffle search: add Black Luster Soldier, discard Skull Archfiend.', ['faceUpSpellTrapEffect', 'search', 'discard'], true, { card: 'Mind Shuffle', odionAnswers: [PURGE, ASH_SEARCH] }),
          step(3, 'Skull trigger: LaDR to the GY (cost), add Magician of Dark Chaos.', ['gyEffect', 'sendFromDeck', 'search'], true, { card: 'Skull Archfiend of Chaos', odionAnswers: [ASH_SEARCH, PURGE] }),
          step(4, 'LaDR GY adds LaDR + Griffoh; LaDR Ritual Summons MoDC using Griffoh. LaDR is back in the GY.', ['gyEffect', 'addFromGy', 'ritualSpell', 'ritualSummon'], true, {
            ssCount: 1,
            odionAnswers: [VERDICT, IMPULSE, WARN_ACT, BELLE],
          }),
          step(5, 'Black Chaos: Special Summon from hand by shuffling Black Luster Soldier from the hand into the Deck (its own procedure).', ['inherentSummon', 'ssFromHand'], false, {
            card: 'Black Chaos',
            ssCount: 2,
            odionAnswers: [WARN_SUMMON],
            ifStopped: 'They lose the unaffected beater.',
            note: 'Only summon negation stops this step. Once it lands with LaDR in their GY, none of your activated effects can touch it.',
          }),
          step(6, '(Optional) Diabellstar (inherent) → Sets WANTED/Deception → banished for Dark Magician of Destruction (inherent, from the Extra Deck) → search Magicians\' Souls → Souls Special Summons itself → Relinquished Anima.', ['inherentSummon', 'setFromDeck', 'extraDeckSummon', 'search', 'ssFromHand', 'linkSummon'], false, {
            ssCount: 6,
            odionAnswers: [WARN_SUMMON, PURGE, ASH_SEARCH],
            note: 'Extra bodies, no extra interruption.',
          }),
        ],
        endBoard: {
          monsters: ['Magician of Dark Chaos - Black Chaos', 'Black Chaos'],
          spellTraps: ['Mind Shuffle'],
          handAfter: 'Hand traps.',
          interruptions: [
            'Mind Shuffle: search (re-adds BLS), then swap Black Chaos or MoDC for BLS (targeted banish).',
            'Next turn: Black Chaos banishes 2 (non-targeting), BLS 1, MoDC 1 face-down.',
          ],
        },
      },
    ],
    goingSecondPlan: [
      step(1, 'Hand traps on your turn: Ash Blossom, Droll & Lock Bird, Mulcharmy Fuwalos/Purulia (only while they control no cards), Dominus Impulse.', ['handEffect'], true, {
        note: 'Their Dominus Impulse can negate your Apophis activations and Primite Lordly Lode\'s summon.',
      }),
      step(2, 'Skull Archfiend puts LaDR in the GY (cost) and adds a Ritual monster: cost and protection for Black Chaos.', ['gyEffect', 'sendFromDeck', 'search'], true, { odionAnswers: [ASH_SEARCH, PURGE] }),
      step(3, 'Black Chaos: inherent Special Summon, shuffling BLS/MoDC from hand or GY.', ['inherentSummon'], false, { card: 'Black Chaos', odionAnswers: [WARN_SUMMON] }),
      step(4, 'Black Chaos (Main Phase): banish 2 cards you control, no targeting.', ['monsterEffectOnField', 'banish'], true, {
        card: 'Black Chaos',
        odionAnswers: [a('Artifact Lancea', '(side) Tribute it earlier in their turn: nobody can banish this turn')],
        note: 'The Man with the Mark\'s protection does not stop banishing.',
      }),
      step(5, 'Light and Darkness Ritual → Black Luster Soldier; BLS trigger banishes 1 of your cards (targeted).', ['ritualSpell', 'ritualSummon', 'monsterEffectOnField', 'banish'], true, {
        odionAnswers: [VERDICT, IMPULSE, WARN_ACT, a('Infinite Impermanence', 'target BLS in response to its trigger (targeting gets through)'), SONGS],
      }),
      step(6, 'Magician of Dark Chaos ignition: banish 1 of your cards face-down (targeted).', ['monsterEffectOnField', 'banish'], true, { odionAnswers: [SONGS, IMPERM] }),
      step(7, 'The Fallen & The Virtuous: send Albion from the Extra Deck (cost), destroy 1 face-up card (targeted).', ['quickPlayActivation', 'destroy'], true, {
        card: 'The Fallen & The Virtuous',
        odionAnswers: [VERDICT],
        note: 'Your Temple, Man with the Mark and Apophis monsters are protected from it when the Man is up.',
      }),
      step(8, 'Link Monsters from spare bodies: S:P Little Knight (banish), Accesscode Talker (destroy), Firewall Dragon (bounce).', ['linkSummon', 'inherentSummon', 'banish', 'destroy', 'bounce'], false, { odionAnswers: [WARN_SUMMON] }),
      step(9, 'Attack with 2800–3000 ATK bosses; BLS can gain 1500 ATK and attack again after destroying a monster.', ['attack'], false),
    ],
    chokePoints: [
      { step: 'Mind Shuffle card activation (after Griffoh Sets it)', why: 'No Mind Shuffle, no Skull search, no Ritual.', odionAnswers: [VERDICT, a('Solemn Judgment', '(side)')], playThrough: 'Black Chaos can place Mind Shuffle without activating it; a second engine card is needed.' },
      { step: 'Mind Shuffle search', why: 'Their one-card lines all pass through it.', odionAnswers: [PURGE, ASH_SEARCH], playThrough: 'Ragged Records or Skull if held.' },
      { step: 'Skull Archfiend\'s GY add', why: 'One of the best single stops: LaDR sits in the GY with no Ritual monster.', odionAnswers: [ASH_SEARCH, PURGE], playThrough: 'Mind Shuffle can fetch the Ritual monster directly if its search is unused.' },
      { step: 'Light and Darkness Ritual activation', why: 'No Ritual boss.', odionAnswers: [VERDICT, IMPULSE, WARN_ACT], playThrough: 'Second LaDR, or LaDR\'s GY recursion next turn.' },
      { step: 'Black Chaos\'s summon', why: 'Once it lands with a Ritual Spell in their GY, your activated effects cannot touch it.', odionAnswers: [WARN_SUMMON], playThrough: '3 copies but only 2 Ritual monsters to shuffle.' },
      { step: 'Mind Shuffle swap on your turn', why: 'It brings BLS, which banishes a card of yours.', odionAnswers: [IMPULSE, a('Infinite Impermanence', 'on BLS\'s trigger')], playThrough: 'They keep the boss either way.' },
    ],
    odionGoingFirst: {
      set: ['Verdict of Anubis', 'Solemn Warning', 'Dominus Purge', 'Dominus Impulse', 'Apophis the Serpent'],
      hold: ['Ash Blossom & Joyous Spring'],
      plan: [
        'Standard Temple turn with Verdict of Anubis: Ragged Records, WANTED, Deception, The Hallowed Azamina and Light and Darkness Ritual are all Spell Cards.',
        'Save Solemn Warning for Black Chaos (and Diabellstar) summoned by their own procedures: nothing else stops them.',
        'Purge or Ash the Mind Shuffle search or Skull\'s add, never Griffoh\'s Set (not a search).',
        'On your own turn, Dominus Impulse answers Mind Shuffle\'s swap; Solemn Warning cannot (it is an effect of a face-up Trap).',
        'Inspector Boarder is also strong here: Griffoh, Skull and Black Chaos\'s discard are hand/GY monster effects.',
        'They run 3 Dominus Impulse: flip a lesser Apophis first, and do not rely on Lode\'s summon.',
      ],
    },
    odionGoingSecond: {
      handTrapTargets: [
        'Mind Shuffle\'s search (Dominus Purge from hand once they control Mind Shuffle, or Ash).',
        'Skull Archfiend\'s add (Ash, Purge).',
        'Ragged Records (Ash, Purge).',
        'Deception\'s search in the Ilia line (Purge, Ash).',
      ],
      breakers: ['Primite Drillbeam', 'Divine Serpent Apophis', 'Super Starslayer TY-PHON - Sky Crisis'],
      plan: [
        'Primite Drillbeam targets, so it removes Black Luster Soldier or Magician of Dark Chaos. It cannot touch Black Chaos while a Ritual Spell is in their GY.',
        'Divine Serpent Apophis\'s destroy also targets (fine on BLS/MoDC); MoDC protects their Spells/Traps from it.',
        'TY-PHON is only live if they made 2+ Extra Deck summons (Line B/C with Links): then BLS and Black Chaos (3000) cannot activate effects.',
        'Build the Temple board with Verdict: their next turn will start with a Spell.',
      ],
    },
    sidePlan: {
      in: [
        { card: 'Artifact Lancea', count: 3, why: 'About 60% of their removal banishes (Black Chaos, BLS, MoDC); Lancea stops all of it for a turn.' },
        { card: 'Retaliating "C"', count: 2, why: 'Answers LaDR and The Hallowed Azamina, then turns their GY engine off (LaDR recursion, Skull\'s trigger, Diabellstar\'s send-cost summon).' },
      ],
      out: [
        { card: 'Pot of Extravagance', count: 2, why: 'Slow dig; you want interaction.' },
        { card: 'Songs of the Dominators', count: 2, why: 'Their key steps are Spells, a face-up Trap\'s effects and hand/GY effects; Songs only hits on-field monster effects.' },
        { card: 'Infinite Impermanence', count: 1, why: 'Overlaps with Songs; Black Chaos ignores it.' },
      ],
      notes: 'Retaliating "C" also banishes your own used Traps while it is face-up (no Dominus destroy bonus, no Divine Serpent reload). Going first, Lancea is the safer half.',
    },
    theirSideIns: [
      { card: "Harpie's Feather Duster", count: 1, threat: 'Destroys all your Spells/Traps.', answer: 'Verdict of Anubis (a Spell Card) or Solemn Judgment; with The Man with the Mark up your Temple survives.' },
      { card: 'Solemn Accusation', count: 3, threat: 'Negates your Trap activations; usable the turn it is Set.', answer: 'Verdict of Anubis can chain to it (Counter Trap vs a Trap Card activation). Bait it with a lesser Trap.' },
      { card: 'Solemn Judgment', count: 1, threat: 'Negates a summon or a Spell/Trap activation.', answer: 'Verdict of Anubis chains to it.' },
      { card: 'The Winged Dragon of Ra - Sphere Mode', count: 3, threat: 'Tributes 3 of your monsters to Normal Summon itself to your side; Tributing ignores the Man\'s protection.', answer: 'Keep 2 or fewer monsters when you can; Solemn Warning stops Ra landing but the Tributes are already paid.' },
      { card: 'Ghost Ogre & Snow Rabbit', count: 2, threat: 'Destroys a face-up card that activates an effect (Primite Lordly Lode\'s summon).', answer: 'Temple, the Man and Apophis monsters are indestructible with the Man up.' },
      { card: 'Evenly Matched', threat: 'At the end of their Battle Phase, you banish down to their card count (you choose what stays).', answer: 'Verdict of Anubis; Divine Serpent Apophis\'s destroy triggers off it.' },
      { card: 'Lava Golem', threat: 'Tributes 2 of your monsters (ignores protection).', answer: 'Solemn Warning stops it landing (Tributes are still paid).' },
      { card: 'Pot of Sloth', threat: 'Draws 1 per card you control.', answer: 'Verdict of Anubis.' },
    ],
    dangerCards: [
      { card: 'Black Chaos', why: 'Inherent summon, unaffected by your activated effects with a Ritual Spell in their GY, banishes 2 of your cards a turn.' },
      { card: 'Mind Shuffle', why: 'Its swap answers any of your activations with a BLS targeted banish.' },
      { card: 'Dominus Impulse', why: '3 main deck: negates your Apophis flips and Lordly Lode\'s summon.' },
      { card: 'Azamina Ilia Silvia', why: 'Negates one of your effects (not your Counter Traps).' },
    ],
    sources: [metaMap('M1_map.md (all sections + verifier corrections)'), research('meta_field.json field[0]'), qa('6878', 'red-team S2_notes_real.md'), qa('16178', 'triage/red-team', 'Ra Sphere Mode needs 3 of our monsters')],
  },

  // ===========================================================================================
  {
    id: 'M2',
    name: 'Kewl Tune',
    fidelity: 'full',
    fieldShare: 102 / 504,
    topCutShare: 0.159375,
    representative: { event: 'London WCQ Regional', date: '2026-09-05', placement: 'Top 8' },
    identity: [
      'An interactive Synchro deck where almost every monster is a Tuner: a Kewl Tune on the field lets a Tuner in hand be one of the Synchro Materials, so its own hand traps become combo fuel.',
      'One Normal Summoned Kewl Tune and its trigger start almost every line; its removal comes from Synchro Materials hitting the GY (Mix destroys a monster, Reco destroys a Spell/Trap, Track Maker bounces a card).',
      'It runs about 18 interaction cards and ends on Kewl Tune B2B and a Set Kewl Tune Synchro, whose board interaction only triggers when you activate monster effects.',
    ],
    lines: [
      {
        id: 'M2-A',
        name: 'Line A: Cue + JJ → B2B + Set Kewl Tune Synchro',
        needs: ['Kewl Tune Cue', 'JJ "Kewl Tune"'],
        steps: [
          step(1, 'Activate JJ "Kewl Tune" (Field Spell).', ['fieldSpellActivation', 'spellActivation'], true, { card: 'JJ "Kewl Tune"', odionAnswers: [VERDICT] }),
          step(2, 'Normal Summon Kewl Tune Cue.', ['normalSummon'], false, { card: 'Kewl Tune Cue', odionAnswers: [WARN_SUMMON] }),
          step(3, 'Cue trigger: Special Summon Kewl Tune Reco from the Deck. Tuner-only lock for the turn.', ['monsterEffectOnField', 'ssFromDeck'], true, {
            card: 'Kewl Tune Cue',
            ssCount: 1,
            odionAnswers: [IMPULSE, WARN_ACT, ASH_SSDECK, a('Infinite Impermanence', 'negates Cue\'s effect AND its hand-material clause for the turn'), SONGS],
            ifStopped: 'Only a 2nd body source (JJ\'s extra Normal Summon, Synchro Overtake, Over Tuning) saves it: about 30–40% of hands. Otherwise nothing, or a lone Level 5.',
          }),
          step(4, 'Reco trigger: add Kewl Tune Mix.', ['monsterEffectOnField', 'search'], true, { card: 'Kewl Tune Reco', odionAnswers: [PURGE, ASH_SEARCH, IMPERM, SONGS] }),
          step(5, 'JJ\'s extra Tuner Normal Summon: Mix.', ['normalSummon'], false, { card: 'Kewl Tune Mix', odionAnswers: [WARN_SUMMON] }),
          step(6, 'Mix trigger: add Reco #2.', ['monsterEffectOnField', 'search'], true, { card: 'Kewl Tune Mix', odionAnswers: [PURGE, ASH_SEARCH, IMPERM, SONGS] }),
          step(7, 'JJ ignition: Tribute Reco #1 (cost), add Kewl Tune Clip.', ['faceUpSpellTrapEffect', 'tribute', 'search'], true, { card: 'JJ "Kewl Tune"', odionAnswers: [PURGE, ASH_SEARCH] }),
          step(8, 'Synchro Summon Kewl Tune Track Maker (Level 4): Mix on the field + Clip from the hand.', ['synchroSummon', 'inherentSummon', 'extraDeckSummon'], false, {
            card: 'Kewl Tune Track Maker',
            ssCount: 2,
            odionAnswers: [WARN_SUMMON],
          }),
          step(9, 'Triggers: Track Maker adds Kewl Tune Synchro; Clip (GY) banishes a random face-down card from your Extra Deck; Mix whiffs.', ['monsterEffectOnField', 'search', 'gyEffect', 'banish'], true, { odionAnswers: [PURGE, ASH_SEARCH] }),
          step(10, 'Synchro Summon Zalen the Shackled Dragon (Level 7): Track Maker + Reco #2 from the hand.', ['synchroSummon', 'inherentSummon', 'extraDeckSummon'], false, {
            card: 'Zalen the Shackled Dragon',
            ssCount: 3,
            odionAnswers: [WARN_SUMMON],
          }),
          step(11, 'Synchro Summon Kewl Tune B2B (Level 10): Cue + Zalen. Cue (GY) excavates 2 of your cards and banishes 1.', ['synchroSummon', 'inherentSummon', 'extraDeckSummon', 'gyEffect', 'banish'], false, {
            card: 'Kewl Tune B2B',
            ssCount: 4,
            odionAnswers: [WARN_SUMMON],
          }),
          step(12, 'Set Kewl Tune Synchro for your turn.', [], false, { card: 'Kewl Tune Synchro' }),
        ],
        endBoard: {
          monsters: ['Kewl Tune B2B'],
          spellTraps: ['Kewl Tune Synchro', 'JJ "Kewl Tune"'],
          handAfter: '3 hand traps (Ash, Veiler, Impermanence, Belle, Droll, Ogre, Harmonia...).',
          interruptions: [
            'Kewl Tune B2B (twice per turn): when you activate a monster effect, add or Special Summon a Tuner from their GY/banishment, then Synchro Summon; material triggers destroy a monster (Mix), a Spell/Trap (Reco) or bounce (Track Maker).',
            'Set Kewl Tune Synchro: search + instant Synchro on your turn (Ash-able).',
            'Hand traps.',
          ],
        },
      },
      {
        id: 'M2-B',
        name: 'Line B: Cue + Kewl Tune Synchro → B2B + Crackle',
        needs: ['Kewl Tune Cue', 'Kewl Tune Synchro'],
        steps: [
          step(1, 'Normal Summon Cue.', ['normalSummon'], false, { card: 'Kewl Tune Cue', odionAnswers: [WARN_SUMMON] }),
          step(2, 'Cue trigger: Special Summon Reco from the Deck.', ['monsterEffectOnField', 'ssFromDeck'], true, { card: 'Kewl Tune Cue', ssCount: 1, odionAnswers: [IMPULSE, WARN_ACT, ASH_SSDECK, IMPERM, SONGS] }),
          step(3, 'Reco trigger: add Mix.', ['monsterEffectOnField', 'search'], true, { card: 'Kewl Tune Reco', odionAnswers: [PURGE, ASH_SEARCH, IMPERM, SONGS] }),
          step(4, 'Kewl Tune Synchro (Quick-Play): add Clip, then Synchro Summon Kewl Tune Remix (Reco + Mix from hand).', ['quickPlayActivation', 'search', 'synchroSummon', 'extraDeckSummon'], true, {
            card: 'Kewl Tune Synchro',
            ssCount: 2,
            odionAnswers: [VERDICT, PURGE, a('Ash Blossom & Joyous Spring', 'negates both the search and the Synchro')],
          }),
          step(5, 'Synchro Summon Kewl Tune Crackle (Cue + Clip from hand). Crackle banishes 1 of your Extra Deck cards until the End Phase; Clip (GY) banishes a random face-down one; Cue (GY) excavates and banishes 1.', ['synchroSummon', 'inherentSummon', 'monsterEffectOnField', 'gyEffect', 'banish'], false, {
            card: 'Kewl Tune Crackle',
            ssCount: 3,
            odionAnswers: [WARN_SUMMON],
          }),
          step(6, 'Synchro Summon B2B (Remix + Crackle). Crackle (GY) Special Summons itself and banishes 2 of your Extra Deck cards until the End Phase.', ['synchroSummon', 'inherentSummon', 'gyEffect', 'ssFromGy'], false, {
            card: 'Kewl Tune B2B',
            ssCount: 5,
            odionAnswers: [WARN_SUMMON, BELLE],
          }),
        ],
        endBoard: {
          monsters: ['Kewl Tune B2B', 'Kewl Tune Crackle'],
          spellTraps: [],
          handAfter: '3 hand traps.',
          interruptions: ['B2B as in Line A (recursion into material-trigger removal when you activate monster effects).', 'Crackle: a body for your-turn Synchros.'],
        },
      },
      {
        id: 'M2-C',
        name: 'Line C: Cue alone → Remix + Cue',
        needs: ['Kewl Tune Cue'],
        steps: [
          step(1, 'Normal Summon Cue.', ['normalSummon'], false, { card: 'Kewl Tune Cue', odionAnswers: [WARN_SUMMON] }),
          step(2, 'Cue trigger: Special Summon Mix from the Deck.', ['monsterEffectOnField', 'ssFromDeck'], true, { card: 'Kewl Tune Cue', ssCount: 1, odionAnswers: [IMPULSE, WARN_ACT, ASH_SSDECK, IMPERM, SONGS] }),
          step(3, 'Mix trigger: add Reco.', ['monsterEffectOnField', 'search'], true, { card: 'Kewl Tune Mix', odionAnswers: [PURGE, ASH_SEARCH, IMPERM, SONGS] }),
          step(4, 'Synchro Summon Kewl Tune Remix (Mix + Reco from hand).', ['synchroSummon', 'inherentSummon', 'extraDeckSummon'], false, { card: 'Kewl Tune Remix', ssCount: 2, odionAnswers: [WARN_SUMMON] }),
        ],
        endBoard: {
          monsters: ['Kewl Tune Remix', 'Kewl Tune Cue'],
          spellTraps: [],
          handAfter: '4 cards, usually hand traps.',
          interruptions: [
            'Kewl Tune Remix (your turn, Quick Effect): Tribute itself (cost), add 1 and Special Summon 1 non-Synchro Tuner from their GY, then Synchro Summon (Mix destroys a monster, Reco a Spell/Trap).',
            'Optional Loudness War from Cue + a Level 3 hand trap.',
          ],
        },
      },
    ],
    goingSecondPlan: [
      step(1, '5–6 hand traps on your turn (Ash, Veiler, Impermanence, Ghost Belle, Ghost Ogre, Droll, Harmonia).', ['handEffect'], true, {
        note: 'Fydraulis Harmonia only answers monster effects activated on your field; Veiler only in your Main Phase.',
      }),
      step(2, 'Normal Summon a Kewl Tune and chain Synchros; material triggers remove your cards: Mix destroys a monster (target), Reco destroys a Spell/Trap (target), Track Maker bounces (no target), Cue excavate-banishes, Clip/Crackle banish your Extra Deck.', ['normalSummon', 'monsterEffectOnField', 'synchroSummon', 'gyEffect', 'destroy', 'bounce'], true, {
        odionAnswers: [IMPULSE, WARN_ACT, WARN_SUMMON, PURGE],
        note: 'The Man with the Mark + Temple make your Man, Apophis monsters and Temple immune to Mix/Reco destruction; Set cards are not protected; Track Maker\'s bounce ignores protection.',
      }),
      step(3, 'The Fallen & The Virtuous: destroy 1 face-up card (targeted).', ['quickPlayActivation', 'destroy'], true, { card: 'The Fallen & The Virtuous', odionAnswers: [VERDICT] }),
      step(4, 'Kewl Tune RS: negate 1 face-up card (Main Phase, targeted).', ['monsterEffectOnField', 'negate'], true, { card: 'Kewl Tune RS', odionAnswers: [SONGS, IMPERM] }),
      step(5, 'Attack: B2B 3200 (Tuners attack twice), Remix 3000 while you have a Tuner in field/GY, RS 1700 + 300 per Tuner in the GYs.', ['attack'], false),
    ],
    chokePoints: [
      { step: 'Cue\'s Normal Summon trigger (Special Summon from the Deck)', why: 'Almost every line starts here.', odionAnswers: [IMPULSE, WARN_ACT, ASH_SSDECK, IMPERM, SONGS], playThrough: 'Only with a 2nd body source (30–40% of hands).' },
      { step: 'The first search (Reco / Mix / Kewl Tune Synchro / Duelist Genesis)', why: 'Six search effects are the engine.', odionAnswers: [PURGE, ASH_SEARCH], playThrough: 'Two field bodies still make Loudness War or a Level 5.' },
      { step: 'Kewl Tune Synchro resolution', why: 'Ash on it stops both the search and the Synchro.', odionAnswers: [VERDICT, ASH_SEARCH, PURGE], playThrough: 'A second copy (up to 2 per turn).' },
      { step: 'Extra Deck Synchro Summons (3–5 per line)', why: 'They are summons by procedure: only summon negation works.', odionAnswers: [WARN_SUMMON], playThrough: 'Bait with the smaller Synchro first.' },
      { step: 'Your-turn engine: B2B / Remix / Kewl Tune Synchro', why: 'Their board only reacts to your monster effects (B2B) or on your turn.', odionAnswers: [IMPULSE, a('Infinite Impermanence', 'chained to B2B\'s activation'), BELLE], playThrough: 'Loudness War reacts to any card.' },
    ],
    odionGoingFirst: {
      set: ['Dominus Impulse', 'Solemn Warning', 'Dominus Purge', 'Songs of the Dominators', 'Infinite Impermanence'],
      hold: ['Ash Blossom & Joyous Spring'],
      plan: [
        'Inspector Boarder is excellent: every search, Deck summon, hand trap, B2B and Remix is a monster effect (their sensitivity is 5/5).',
        'Stop Cue\'s Deck summon or the first search: one stop usually collapses the hand.',
        'Solemn Warning a key Synchro Summon (their summons are by procedure).',
        'Verdict has fewer targets in game 1 (Kewl Tune Synchro, Duelist Genesis, JJ, Synchro Overtake, F&V) but in games 2–3 they side Harpie\'s Feather Duster and Lightning Storm.',
      ],
    },
    odionGoingSecond: {
      handTrapTargets: ['Cue\'s Deck summon (Ash; Infinite Impermanence from hand, which also turns off Cue\'s hand-material clause).', 'The first search (Dominus Purge, Ash).'],
      breakers: ['Super Starslayer TY-PHON - Sky Crisis', 'Primite Drillbeam', 'Apophis the Swamp Deity'],
      plan: [
        'Play your turn through Spells and Traps: B2B and Harmonia only react to your monster effects. The Man with the Mark\'s search is a monster effect and gives B2B a window.',
        'After 2+ Extra Deck summons from them, TY-PHON from your highest-ATK monster stops B2B (3200) from activating.',
        'Drillbeam B2B (negate + banish) if TY-PHON is not available.',
      ],
    },
    sidePlan: {
      in: [
        { card: 'Ghost Belle & Haunted Mansion', count: 2, why: 'Remix, B2B and Crackle recycle Tuners from the GY.' },
        { card: 'PSY-Framegear Gamma', count: 1, why: 'Their whole turn is monster effects; going second you control no monsters.' },
        { card: 'PSY-Frame Driver', count: 1, why: 'Gamma needs it.' },
      ],
      out: [
        { card: 'Pot of Extravagance', count: 2, why: 'Slow dig.' },
        { card: 'Called by the Grave', count: 1, why: 'Few single-name GY threats.' },
        { card: 'Pot of Prosperity', count: 1, why: 'Its add is exposed to their 3 Ash and 2 Droll.' },
      ],
      notes: 'Keep Verdict: their game-2 side is Spell-based (Harpie\'s, Lightning Storm).',
    },
    theirSideIns: [
      { card: "Harpie's Feather Duster", count: 1, threat: 'Destroys all your Spells/Traps.', answer: 'Verdict of Anubis.' },
      { card: 'Lightning Storm', count: 2, threat: 'If they control no face-up cards: destroy all your Spells/Traps or all your Attack Position monsters.', answer: 'Verdict of Anubis; the Man + Temple protect your Temple and Apophis monsters from the destroy.' },
      { card: 'Mannadium Reframing', count: 1, threat: 'Counter Trap: negates your Spell/Trap/monster-effect activation while they control a Synchro.', answer: 'Verdict of Anubis chains to it (a Trap Card activation).' },
      { card: 'Solemn Accusation', count: 1, threat: 'Negates your Trap activation.', answer: 'Verdict of Anubis.' },
      { card: 'Solemn Judgment', count: 1, threat: 'Negates a summon or Spell/Trap activation.', answer: 'Verdict of Anubis.' },
      { card: 'Bystial Magnamhut', count: 1, threat: 'Hand Special Summon by banishing a LIGHT/DARK monster in a GY.', answer: 'Solemn Warning (monster effect that includes a Special Summon).' },
      { card: 'Pot of Sloth', threat: 'Draws 1 per card you control (29% of lists).', answer: 'Verdict of Anubis.' },
    ],
    dangerCards: [
      { card: 'Kewl Tune B2B', why: 'Twice-per-turn recursion into removal whenever you activate a monster effect.' },
      { card: 'Fydraulis Harmonia', why: 'Destroys one of your monsters (no target) when your on-field monster effect activates: the Man with the Mark\'s search, Divine Serpent\'s effects. Your Man + Temple protect your Apophis monsters.' },
      { card: 'Kewl Tune Track Maker', why: 'Its material trigger bounces a card without targeting: ignores your protection.' },
      { card: 'Effect Veiler', why: 'Negates the Man with the Mark (search + protection) during your Main Phase.' },
    ],
    sources: [metaMap('M2_map.md (all sections + verifier corrections)'), research('meta_field.json field[1]')],
  },

  // ===========================================================================================
  {
    id: 'M3',
    name: 'Elfnote',
    fidelity: 'full',
    fieldShare: 102 / 504,
    topCutShare: 0.159375,
    representative: { event: 'Alajuela WCQ Regional', date: '2026-08-09', placement: 'Top 8' },
    identity: [
      'A Synchro deck built around its center Main Monster Zone: Level 6 Elfnote Spellcasters summon themselves into the center, and Elfnote Power Patron (EPP) raises the center monster\'s Level by 3 to Synchro Summon mid-chain.',
      'Nearly every step is an on-field monster effect or a Deck summon, and its once-per-turn Quick Effects refresh on your turn (Lucina\'s monster bounce, Fortuna\'s Spell/Trap bounce, June Pride, Crystal Wing, Rhapsodia).',
      'It runs about 16 hand traps and wins a grind with 2500–3500 ATK Synchros.',
    ],
    lines: [
      {
        id: 'M3-1',
        name: 'Line 1: Lucina alone (Normal Summon unused)',
        needs: ['Elfnote Lucina'],
        steps: [
          step(1, 'Elfnote Lucina Special Summons itself to the center zone (its own procedure).', ['inherentSummon', 'ssFromHand'], false, { card: 'Elfnote Lucina', ssCount: 1, odionAnswers: [WARN_SUMMON] }),
          step(2, 'Lucina (Main Phase): add Elfnote Regina.', ['monsterEffectOnField', 'search'], true, {
            card: 'Elfnote Lucina',
            odionAnswers: [PURGE, ASH_SEARCH, IMPERM, SONGS, BOARDER],
            note: 'Ghost Ogre destroying Lucina does not stop the search. Droll cannot stop it (first add of the turn).',
          }),
          step(3, 'Elfnote Regina (hand, Quick Effect): send Lucina (cost), Special Summon itself to the center.', ['handEffect', 'ssFromHand'], true, { card: 'Elfnote Regina', ssCount: 2, odionAnswers: [WARN_ACT, IMPULSE, BOARDER] }),
          step(4, 'Regina trigger: Special Summon Elfnote Tinia from the Deck.', ['monsterEffectOnField', 'ssFromDeck'], true, {
            card: 'Elfnote Regina',
            ssCount: 3,
            odionAnswers: [IMPULSE, WARN_ACT, ASH_SSDECK, IMPERM, SONGS],
            ifStopped: 'Without a 2nd engine card: Regina alone plus hand traps.',
            note: 'Their biggest choke point. Destroying Regina does not stop it.',
          }),
          step(5, 'Tinia: place Elfnotes: Welcome Home face-up from the Deck (not an activation, not a search).', ['monsterEffectOnField', 'placeFromDeck'], true, { card: 'Elfnote Tinia', odionAnswers: [IMPERM, SONGS] }),
          step(6, 'Welcome Home effect: send a monster from hand (cost), Special Summon Elfnote Power Patron from the Deck in Defense.', ['faceUpSpellTrapEffect', 'ssFromDeck'], true, {
            card: 'Elfnotes: Welcome Home',
            ssCount: 4,
            odionAnswers: [IMPULSE, ASH_SSDECK],
            note: 'An effect of a face-up Spell: Solemn Warning and Verdict of Anubis cannot answer it.',
          }),
          step(7, 'EPP Quick Effect: target the center Regina, Level +3, then Synchro Summon Elfnote June Pride into the center.', ['monsterEffectOnField', 'synchroSummon', 'extraDeckSummon'], true, {
            card: 'Elfnote Power Patron',
            ssCount: 5,
            odionAnswers: [SONGS, IMPERM, a('Solemn Warning', 'negate the June Pride Synchro Summon itself')],
          }),
          step(8, 'Triggers: EPP (GY) adds Elfnote Fortuna; Regina (GY) adds itself.', ['gyEffect', 'search', 'addFromGy'], true, { odionAnswers: [PURGE, ASH_SEARCH, BELLE] }),
          step(9, 'June Pride Quick Effect: return itself to the Extra Deck, Special Summon Fortuna (hand) to the center, EPP #2 (Deck), Lucina (GY).', ['monsterEffectOnField', 'ssFromHand', 'ssFromDeck', 'ssFromGy'], true, {
            card: 'Elfnote June Pride',
            ssCount: 8,
            odionAnswers: [IMPULSE, SONGS, IMPERM, ASH_SSDECK, a('Apophis the Swamp Deity', 'negate June Pride in their Main Phase'), BELLE],
            note: 'Welcome Home makes the center monster indestructible, not un-negatable.',
          }),
          step(10, 'Fortuna: place Elfnotes: Rhapsodia of Madness face-up from the Deck.', ['monsterEffectOnField', 'placeFromDeck'], true, { card: 'Elfnote Fortuna', odionAnswers: [IMPERM, SONGS] }),
          step(11, 'Synchro Summon Elfnote Seraphim Strelitzia (EPP #2 + Tinia).', ['synchroSummon', 'inherentSummon'], false, { card: 'Elfnote Seraphim Strelitzia', ssCount: 9, odionAnswers: [WARN_SUMMON] }),
          step(12, 'Strelitzia Quick Effect: Special Summon EPP #1 from the GY.', ['monsterEffectOnField', 'ssFromGy'], true, { card: 'Elfnote Seraphim Strelitzia', ssCount: 10, odionAnswers: [IMPULSE, SONGS, BELLE] }),
          step(13, 'Synchro Summon Crystal Wing Synchro Dragon (EPP #1 + Strelitzia).', ['synchroSummon', 'inherentSummon'], false, { card: 'Crystal Wing Synchro Dragon', ssCount: 11, odionAnswers: [WARN_SUMMON] }),
        ],
        endBoard: {
          monsters: ['Elfnote Fortuna', 'Elfnote Lucina', 'Crystal Wing Synchro Dragon'],
          spellTraps: ['Elfnotes: Welcome Home', 'Elfnotes: Rhapsodia of Madness'],
          handAfter: 'Regina + 3 hand traps.',
          interruptions: [
            'Crystal Wing Synchro Dragon: negate another monster\'s effect activation and destroy it (soft OPT).',
            'Lucina (your turn): switch with the center, bounce 1 of your Level 6 or lower monsters (your Apophis monsters, Divine Serpent Apophis).',
            'Fortuna (your turn): switch with the center, bounce 1 face-up Spell/Trap (Treasures of the Kings, Lordly Lode).',
            'Rhapsodia: revive an Elfnote, then negate 1 of your face-up cards until end of turn (non-targeting).',
            'Welcome Home: their center monster cannot be destroyed by card effects.',
            'Regina from hand re-deploys on your turn.',
          ],
        },
      },
      {
        id: 'M3-2',
        name: 'Line 2: Regina + a second Elfnote card (Regina summons itself)',
        needs: ['Elfnote Regina', 'Elfnote Regina'],
        steps: [
          step(1, 'Elfnote Regina (hand, Quick Effect): send a second Elfnote card from the hand (cost: another Regina, Welcome Home, Fortuna…), Special Summon itself to the center.', ['handEffect', 'ssFromHand'], true, {
            card: 'Elfnote Regina', ssCount: 1, odionAnswers: [WARN_ACT, IMPULSE, BOARDER],
            note: 'Rules correction to the map: Regina is Level 6, so she cannot be Normal Summoned on an empty field (that needs a Tribute). "Regina alone" needs a second Elfnote card as the cost of her hand Quick Effect.',
          }),
          step(2, 'Regina trigger: Special Summon Tinia from the Deck.', ['monsterEffectOnField', 'ssFromDeck'], true, { card: 'Elfnote Regina', ssCount: 2, odionAnswers: [IMPULSE, WARN_ACT, ASH_SSDECK, IMPERM, SONGS] }),
          step(3, 'Tinia places Welcome Home.', ['monsterEffectOnField', 'placeFromDeck'], true, { card: 'Elfnote Tinia', odionAnswers: [IMPERM, SONGS] }),
          step(4, 'Welcome Home: send a non-FIRE monster from hand (cost), Special Summon EPP from the Deck.', ['faceUpSpellTrapEffect', 'ssFromDeck'], true, { card: 'Elfnotes: Welcome Home', ssCount: 3, odionAnswers: [IMPULSE, ASH_SSDECK] }),
          step(5, 'EPP: Regina Level 9, Synchro Summon June Pride to the center.', ['monsterEffectOnField', 'synchroSummon'], true, { card: 'Elfnote Power Patron', ssCount: 4, odionAnswers: [SONGS, IMPERM, WARN_SUMMON] }),
          step(6, 'Triggers: EPP searches Lucina; Regina adds itself.', ['gyEffect', 'search', 'addFromGy'], true, { odionAnswers: [PURGE, ASH_SEARCH, BELLE] }),
          step(7, 'June Pride: return itself, Special Summon Lucina (hand) to the center, Fortuna (Deck), EPP (GY).', ['monsterEffectOnField', 'ssFromHand', 'ssFromDeck', 'ssFromGy'], true, { card: 'Elfnote June Pride', ssCount: 7, odionAnswers: [IMPULSE, SONGS, IMPERM, ASH_SSDECK] }),
          step(8, 'Lucina adds EPP #2; Fortuna places Rhapsodia.', ['monsterEffectOnField', 'search', 'placeFromDeck'], true, { odionAnswers: [PURGE, ASH_SEARCH, SONGS] }),
          step(9, 'Synchro Strelitzia; Strelitzia revives EPP; Synchro Crystal Wing.', ['synchroSummon', 'inherentSummon', 'monsterEffectOnField', 'ssFromGy'], false, { ssCount: 10, odionAnswers: [WARN_SUMMON, SONGS] }),
        ],
        endBoard: {
          monsters: ['Elfnote Lucina', 'Elfnote Fortuna', 'Crystal Wing Synchro Dragon'],
          spellTraps: ['Elfnotes: Welcome Home', 'Elfnotes: Rhapsodia of Madness'],
          handAfter: 'Regina + EPP #2 + 2 cards.',
          interruptions: ['As Line 1 (Fortuna switches first for the Spell/Trap bounce, then Lucina for the monster bounce).'],
        },
      },
      {
        id: 'M3-3',
        name: 'Line 3: Medius (or Terminus / Vidolium → Medius): the long one',
        needs: ['Medius the Pure'],
        steps: [
          step(1, '(Optional) Vidolium in the Pendulum Zone destroys itself → face-up in the Extra Deck → adds Prohibited Power Patron Portal - Terminus → Terminus sends a Power Patron and adds Medius.', ['spellActivation', 'search', 'sendFromDeck'], true, { odionAnswers: [VERDICT, PURGE, ASH_SEARCH] }),
          step(2, 'Normal Summon Medius the Pure; trigger: Special Summon EPP from the Deck.', ['normalSummon', 'monsterEffectOnField', 'ssFromDeck'], true, { card: 'Medius the Pure', ssCount: 1, odionAnswers: [IMPULSE, WARN_ACT, ASH_SSDECK, IMPERM, SONGS] }),
          step(3, 'Synchro Summon T.G. Hyper Librarian (EPP + Medius); EPP (GY) adds Lucina.', ['synchroSummon', 'inherentSummon', 'gyEffect', 'search'], false, { ssCount: 2, odionAnswers: [WARN_SUMMON, PURGE, ASH_SEARCH] }),
          step(4, 'Lucina to the center, adds Regina; Regina (cost Lucina) to the center, Special Summons Tinia; Tinia places Welcome Home; Welcome Home (cost Tinia) summons EPP #2.', ['inherentSummon', 'monsterEffectOnField', 'search', 'handEffect', 'ssFromDeck', 'placeFromDeck', 'faceUpSpellTrapEffect'], true, {
            ssCount: 6,
            odionAnswers: [PURGE, IMPULSE, ASH_SSDECK, SONGS],
          }),
          step(5, 'EPP #2 → June Pride (Librarian draws; Regina adds itself); Medius revives itself from the GY; June Pride summons Regina, Fortuna (Deck) to the center, EPP #1 (GY).', ['monsterEffectOnField', 'synchroSummon', 'gyEffect', 'ssFromGy', 'ssFromDeck', 'draw'], true, {
            ssCount: 11,
            odionAnswers: [SONGS, IMPULSE, BELLE, IMPERM],
          }),
          step(6, 'Fortuna places Rhapsodia; Synchro Strelitzia → revive EPP #2 → Synchro Crystal Wing → Synchro Chaos Angel (Fortuna + Medius) into the center. Librarian draws on each Synchro.', ['placeFromDeck', 'synchroSummon', 'inherentSummon', 'ssFromGy', 'draw'], false, {
            ssCount: 15,
            odionAnswers: [WARN_SUMMON, SONGS],
          }),
        ],
        endBoard: {
          monsters: ['Chaos Angel', 'Crystal Wing Synchro Dragon', 'T.G. Hyper Librarian'],
          spellTraps: ['Elfnotes: Welcome Home', 'Elfnotes: Rhapsodia of Madness'],
          handAfter: '5–6 cards (Librarian draws), mostly hand traps.',
          interruptions: [
            'Chaos Angel (LIGHT + DARK materials): their Synchros are unaffected by your activated MONSTER effects; their monsters cannot be destroyed by battle.',
            'Crystal Wing negate; Rhapsodia revive + negate.',
          ],
        },
      },
    ],
    goingSecondPlan: [
      step(1, 'Mulcharmy Fuwalos/Purulia draw off your summons; Ash, Ghost Belle, Ghost Ogre, Harmonia, Veiler on your plays.', ['handEffect'], true),
      step(2, 'Junora line: Normal Summon Medius → Special Summon Junoldo from the Deck → Junoldo banishes their top 3 (cost), destroys itself, Special Summons Junora the Power Patron of Tuning (treated as a Synchro Summon) → negate the effects of all your face-up cards.', ['normalSummon', 'monsterEffectOnField', 'ssFromDeck', 'ssFromExtra', 'synchroSummon', 'negate'], true, {
        odionAnswers: [IMPULSE, SONGS, IMPERM, ASH_SSDECK, WARN_ACT],
        note: 'Only 1 Junoldo in the deck. Junora\'s negate turns off The Man with the Mark\'s protection and your Lordly Lode.',
      }),
      step(3, 'Follow-ups: Chaos Angel banishes 1 card (targeted); Black Rose Dragon destroys all cards on Synchro Summon; Rhapsodia negates 1 face-up card; Golden Cloud Beast - Malong bounces 1 face-up card; Ravenous Crocodragon Archethys destroys 1.', ['synchroSummon', 'monsterEffectOnField', 'banish', 'destroy', 'bounce'], true, {
        odionAnswers: [WARN_SUMMON, SONGS],
        note: 'Black Rose Dragon\'s destroy-all: with the Man + Temple up, your Man, Apophis monsters and Temple survive; flip your Set Traps in response.',
      }),
      step(4, 'Beat down with 2500–3500 ATK Synchros. Lucina/Fortuna bounces only work on your turn, not theirs.', ['attack'], false),
    ],
    chokePoints: [
      { step: 'Regina\'s "summoned to the center → Special Summon from the Deck"', why: 'Their biggest choke point.', odionAnswers: [IMPULSE, WARN_ACT, ASH_SSDECK, IMPERM, SONGS], playThrough: 'Only with EPP or Medius as a 2nd card (40–50%).' },
      { step: 'Lucina\'s search', why: 'First add of Lines 1–2.', odionAnswers: [PURGE, ASH_SEARCH, IMPERM, SONGS], playThrough: '~85% hold another starter.' },
      { step: 'EPP\'s Quick Effect (+3 → June Pride)', why: 'Stops June Pride and its +3 bodies.', odionAnswers: [SONGS, IMPERM, a('Solemn Warning', 'on the June Pride Synchro Summon')], playThrough: 'A negated EPP can still be Synchro Material by procedure (Strelitzia).' },
      { step: 'June Pride\'s return-and-summon-3', why: 'Their reload.', odionAnswers: [IMPULSE, SONGS, IMPERM, a('Apophis the Swamp Deity', 'negate in their Main Phase')], playThrough: 'June Pride stays as a 3100 center body.' },
      { step: 'Welcome Home\'s Deck summon', why: 'Feeds EPP.', odionAnswers: [IMPULSE, ASH_SSDECK], playThrough: 'Normal Summon a hand EPP instead (Line 1).' },
    ],
    odionGoingFirst: {
      set: ['Dominus Impulse', 'Songs of the Dominators', 'Solemn Warning', 'Infinite Impermanence', 'Dominus Purge'],
      hold: ['Ash Blossom & Joyous Spring'],
      plan: [
        'Inspector Boarder over The Man with the Mark: almost every engine step is a monster effect (5/5). Lucina/Regina/Tinia summons by procedure still happen, but their effects do not.',
        'Stop Regina\'s Deck summon or Lucina\'s search: without a 2nd engine card they end on one body.',
        'Solemn Warning the June Pride Synchro Summon if EPP\'s effect got through.',
        'Verdict has few targets in game 1 (Welcome Home is usually placed, not activated).',
        'Their Lucina/Fortuna switches bounce your Level 6-or-lower monsters and face-up Spells/Traps on your turn: expect to rebuild.',
      ],
    },
    odionGoingSecond: {
      handTrapTargets: ['Regina\'s Deck summon (Ash, Infinite Impermanence from hand).', 'Lucina\'s search (Purge, Ash).', 'EPP\'s Quick Effect (Infinite Impermanence).'],
      breakers: ['Primite Drillbeam', 'Super Starslayer TY-PHON - Sky Crisis', 'Apophis the Swamp Deity'],
      plan: [
        'Drillbeam banishes, so it removes the Welcome Home center monster (protected only from destruction).',
        'After their big Synchro turn, TY-PHON stops Crystal Wing (3000), June Pride (3100) and Chaos Angel (3500) from activating effects.',
        'Chaos Angel with LIGHT material makes their Synchros unaffected by your MONSTER effects only: your Spells and Traps still work.',
      ],
    },
    sidePlan: {
      in: [
        { card: 'Ghost Belle & Haunted Mansion', count: 2, why: 'Strelitzia, Rhapsodia and Medius revive from the GY; Regina adds itself from the GY.' },
        { card: 'PSY-Framegear Gamma', count: 1, why: 'Their first monster effect on their turn 1 when you control no monsters.' },
        { card: 'PSY-Frame Driver', count: 1, why: 'Gamma needs it.' },
      ],
      out: [
        { card: 'Pot of Extravagance', count: 2, why: 'Slow dig.' },
        { card: 'Called by the Grave', count: 1, why: 'Their GY pieces are many and redundant.' },
        { card: 'Pot of Prosperity', count: 1, why: 'Its add is exposed to Ash and Droll.' },
      ],
      notes: 'Keep Verdict: their game-2 side has Harpie\'s Feather Duster, Illusion Gate, Pot of Sloth and 3 Solemn Warning (a Trap Card it can negate).',
    },
    theirSideIns: [
      { card: 'Solemn Warning', count: 3, threat: 'Negates your Apophis activations (they include a Special Summon) and Divine Serpent Apophis\'s summon.', answer: 'Verdict of Anubis chains to it (Counter Trap vs a Trap Card activation).' },
      { card: 'Solemn Judgment', count: 1, threat: 'Negates a summon or Spell/Trap activation.', answer: 'Verdict of Anubis.' },
      { card: "Harpie's Feather Duster", count: 1, threat: 'Destroys all your Spells/Traps.', answer: 'Verdict of Anubis.' },
      { card: 'Illusion Gate', count: 1, threat: 'Pay half LP: destroy all your monsters, then take a monster from your GY ignoring its conditions.', answer: 'Verdict of Anubis; the Man + Temple keep your Man and Apophis monsters.' },
      { card: 'Pot of Sloth', count: 3, threat: 'Draws 1 per card you control: your Set-heavy board feeds it.', answer: 'Verdict of Anubis.' },
      { card: 'Santa Claws', count: 2, threat: 'Tributes 1 of your monsters to Special Summon itself to your field (Tributing ignores protection).', answer: 'You control Santa Claws, so you get its End Phase draw (QA 13037).' },
      { card: 'Triple Tactics Talent', count: 1, threat: 'Needs you to have activated a monster effect during their Main Phase.', answer: 'Rarely live: your interaction is Traps.' },
    ],
    dangerCards: [
      { card: 'Crystal Wing Synchro Dragon', why: 'Negates your monster-effect activations (Man with the Mark, Divine Serpent) and destroys the monster.' },
      { card: 'F.A. Dawn Dragster', why: 'Negates your Spell/Trap Card activations (Level −2 each time).' },
      { card: 'Elfnote Lucina', why: 'Bounces your Level 6 or lower monsters on your turn (Apophis monsters, Divine Serpent).' },
      { card: 'Junora the Power Patron of Tuning', why: 'Negates all your face-up cards on its Synchro Summon.' },
      { card: 'Black Rose Dragon', why: 'Destroys all cards on the field when Synchro Summoned.' },
    ],
    sources: [metaMap('M3_map.md (all sections + verifier corrections)'), research('meta_field.json field[2]'), qa('13037', 'triage_b.md R4')],
  },

  // ===========================================================================================
  {
    id: 'M4',
    name: 'Sky Striker',
    fidelity: 'lite',
    fieldShare: 35 / 504,
    topCutShare: 0.0546875,
    representative: { event: 'London WCQ Regional', date: '2026-09-13', placement: 'Top 8' },
    identity: [
      'A Spell-based control deck: 27 of its 40 cards are Spells (19 Quick-Plays) and none are Traps.',
      'It keeps its Main Monster Zones empty on purpose, because most Sky Striker Spells need that, and fights with one Sky Striker Ace Link in the Extra Monster Zone, usually Sky Striker Ace = Zero.',
      'It wins slowly by card advantage: it steals with Widow Anchor, destroys with The Fallen & The Virtuous and chips with 1500-ATK Links.',
    ],
    lines: [
      {
        id: 'M4-A',
        name: 'Line A: Raye → Zero → Engage! → Lemnisgate! into the GY',
        needs: ['Sky Striker Ace - Raye'],
        steps: [
          step(1, '(If opened Engage! or Reinforcement of the Army) Sky Striker Mobilize - Engage!: add Raye (needs an empty Main Monster Zone).', ['spellActivation', 'search'], true, { card: 'Sky Striker Mobilize - Engage!', odionAnswers: [VERDICT, PURGE, ASH_SEARCH] }),
          step(2, 'Normal Summon Raye.', ['normalSummon'], false, { card: 'Sky Striker Ace - Raye', odionAnswers: [WARN_SUMMON] }),
          step(3, 'Raye Quick Effect: Tribute itself (cost), Special Summon Sky Striker Ace = Zero from the Extra Deck to the Extra Monster Zone.', ['monsterEffectOnField', 'tribute', 'ssFromExtra', 'extraDeckSummon'], true, {
            card: 'Sky Striker Ace - Raye',
            ssCount: 1,
            odionAnswers: [IMPULSE, WARN_ACT, BOARDER],
            note: 'Raye is Tributed as a cost: Infinite Impermanence has no target.',
          }),
          step(4, 'Zero trigger: add Engage! (or Lemnisgate!).', ['monsterEffectOnField', 'search'], true, {
            card: 'Sky Striker Ace = Zero',
            odionAnswers: [PURGE, ASH_SEARCH, IMPERM, SONGS],
            note: 'Destroying Zero in response does not stop the search.',
          }),
          step(5, 'Engage!: add Lemnisgate! (or Widow Anchor).', ['spellActivation', 'search'], true, { card: 'Sky Striker Mobilize - Engage!', odionAnswers: [VERDICT, PURGE, ASH_SEARCH] }),
          step(6, 'Lemnisgate! (Quick-Play) targeting Raye + Engage! in the GY: shuffle them; Lemnisgate lands in the GY (its GY trigger is now live).', ['quickPlayActivation'], true, {
            card: 'Sky Striker Special Maneuver - Lemnisgate!',
            odionAnswers: [VERDICT],
            note: 'Even negated, Lemnisgate! still goes to the GY: only banishing it stops the set-up.',
          }),
          step(7, 'Set Quick-Plays, hold hand traps.', [], false),
        ],
        endBoard: {
          monsters: ['Sky Striker Ace = Zero'],
          spellTraps: [],
          handAfter: '3–4 cards: 1–2 Widow Anchor / F&V / Forbidden Crown + 1–2 hand traps.',
          interruptions: [
            'Zero (Quick Effect): Tribute itself (cost), Special Summon Raye + Roze from Deck/GY, then destroy 1 card (non-targeting).',
            'Lemnisgate! (GY): when a Sky Striker is Special Summoned, banish it to Link Summon Zeke (banish 1 face-up monster) or Azalea (destroy 1 card).',
            'Widow Anchor: negate a face-up Effect Monster; steal it with 3+ Spells in their GY.',
            'The Fallen & The Virtuous, Forbidden Crown, hand traps.',
          ],
        },
      },
      {
        id: 'M4-B',
        name: 'Line B: Linkage! loop',
        needs: ['Sky Striker Mobilize - Linkage!'],
        steps: [
          step(1, 'Set any card as Linkage! fodder.', [], false),
          step(2, 'Linkage! (Quick-Play): send the Set card, Special Summon Sky Striker Ace - Kagari to the Extra Monster Zone.', ['quickPlayActivation', 'ssFromExtra', 'extraDeckSummon'], true, { card: 'Sky Striker Mobilize - Linkage!', ssCount: 1, odionAnswers: [VERDICT, IMPULSE, WARN_ACT] }),
          step(3, 'Kagari trigger: add Linkage! back from the GY.', ['monsterEffectOnField', 'addFromGy'], true, { card: 'Sky Striker Ace - Kagari', odionAnswers: [IMPERM, SONGS, BELLE] }),
          step(4, 'Linkage! again: send Kagari, Special Summon Zero.', ['quickPlayActivation', 'ssFromExtra'], true, { card: 'Sky Striker Mobilize - Linkage!', ssCount: 2, odionAnswers: [VERDICT, IMPULSE, WARN_ACT] }),
          step(5, 'Zero adds Engage!; Engage! adds Raye or Lemnisgate! and draws 1 with 3+ Spells in the GY.', ['monsterEffectOnField', 'spellActivation', 'search', 'draw'], true, { odionAnswers: [PURGE, ASH_SEARCH, VERDICT] }),
        ],
        endBoard: {
          monsters: ['Sky Striker Ace = Zero'],
          spellTraps: [],
          handAfter: '+1 card of advantage (Raye or the next card).',
          interruptions: ['As Line A.'],
        },
      },
      {
        id: 'M4-C',
        name: 'Line C: Raye + Roze → Camellia',
        needs: ['Sky Striker Ace - Raye', 'Sky Striker Ace - Roze'],
        steps: [
          step(1, 'Normal Summon Raye.', ['normalSummon'], false, { card: 'Sky Striker Ace - Raye', odionAnswers: [WARN_SUMMON] }),
          step(2, 'Roze (hand trigger): Special Summon itself.', ['handEffect', 'ssFromHand'], true, { card: 'Sky Striker Ace - Roze', ssCount: 1, odionAnswers: [IMPULSE, WARN_ACT] }),
          step(3, 'Link Summon Sky Striker Ace - Camellia (Raye + Roze).', ['linkSummon', 'inherentSummon'], false, { card: 'Sky Striker Ace - Camellia', ssCount: 2, odionAnswers: [WARN_SUMMON] }),
          step(4, 'Camellia: send Lemnisgate! from the Deck to the GY.', ['monsterEffectOnField', 'sendFromDeck'], true, { card: 'Sky Striker Ace - Camellia', odionAnswers: [a('Ash Blossom & Joyous Spring', 'negate the send from the Deck'), IMPERM, SONGS] }),
          step(5, '(With Linkage!) Linkage! sends Camellia, Special Summons Zero with +1000 ATK; Zero searches.', ['quickPlayActivation', 'ssFromExtra', 'search'], true, { ssCount: 3, odionAnswers: [VERDICT, IMPULSE, WARN_ACT, PURGE] }),
        ],
        endBoard: {
          monsters: ['Sky Striker Ace = Zero'],
          spellTraps: [],
          handAfter: 'Quick-Plays + hand traps.',
          interruptions: ['As Line A; without Linkage!, Camellia stays with its GY steal effect.'],
        },
      },
    ],
    goingSecondPlan: [
      step(1, 'Normal Summon Raye → Zero → Zero Quick Effect right away (skip the search): Tribute Zero, Special Summon Raye + Roze, destroy 1 card.', ['normalSummon', 'monsterEffectOnField', 'ssFromExtra', 'ssFromDeck', 'destroy'], true, {
        odionAnswers: [IMPULSE, WARN_ACT, ASH_SSDECK],
        note: 'The Man with the Mark + Temple make your Man, Apophis monsters and Temple immune to Zero\'s destroy.',
      }),
      step(2, 'Link Summon Azalea (destroy 1 card, targeted) or Zeke (banish 1 face-up monster, targeted) with Raye + Roze.', ['linkSummon', 'inherentSummon', 'destroy', 'banish'], false, { odionAnswers: [WARN_SUMMON] }),
      step(3, 'Widow Anchor: negate a face-up Effect Monster and steal it with 3+ Spells in the GY (your Divine Serpent Apophis, The Man with the Mark).', ['quickPlayActivation', 'negate'], true, { card: 'Sky Striker Mecha - Widow Anchor', odionAnswers: [VERDICT] }),
      step(4, 'The Fallen & The Virtuous, Mystical Space Typhoon, Lemnisgate! bounce, Triple Tactics Talent.', ['quickPlayActivation', 'spellActivation', 'destroy', 'bounce'], true, { odionAnswers: [VERDICT] }),
    ],
    chokePoints: [
      { step: 'Engage! / Reinforcement of the Army search for Raye', why: 'Their only 1-card starts besides Raye in hand.', odionAnswers: [VERDICT, PURGE, ASH_SEARCH], playThrough: 'A 2nd starter or Linkage!.' },
      { step: 'Raye\'s Quick Effect → Zero', why: 'No Zero, no Link body.', odionAnswers: [IMPULSE, WARN_ACT, BOARDER], playThrough: 'Linkage! (also from the Extra Deck).' },
      { step: 'Linkage! activation', why: 'Their other route to Zero.', odionAnswers: [VERDICT, IMPULSE, WARN_ACT], playThrough: 'Raye line.' },
      { step: 'Zero\'s Quick Effect on your turn', why: 'Their whole your-turn engine.', odionAnswers: [IMPULSE, WARN_ACT, ASH_SSDECK, BELLE], playThrough: 'None: Zero is gone as the cost.' },
    ],
    odionGoingFirst: {
      set: ['Verdict of Anubis', 'Dominus Impulse', 'Solemn Warning', 'Dominus Purge', 'Apophis the Serpent'],
      hold: ['Ash Blossom & Joyous Spring'],
      plan: [
        'Verdict of Anubis everywhere: Engage!, Linkage!, Widow Anchor, F&V, Lemnisgate!, Pot of Desires are all Spell Cards.',
        'Impulse or Warning Raye\'s summon of Zero (Raye is Tributed as a cost: Impermanence does nothing).',
        'Zero\'s Quick Effect on your turn is their only board interruption: Impulse it.',
        'Inspector Boarder stops Raye while no Link is on the field; Linkage! (a Spell) still gets them a Link.',
      ],
    },
    odionGoingSecond: {
      handTrapTargets: ['Engage!\'s search (Purge, Ash).', 'Zero\'s search (Purge, Ash).'],
      breakers: ['Primite Drillbeam', 'Apophis the Swamp Deity'],
      plan: [
        'Their board is one Link plus Spells in hand. Drillbeam on Zero invites its Quick Effect in response: accept it, your protected cards survive its destroy.',
        'Build the Temple board: their breakers are Spells, and Verdict answers the first one.',
      ],
    },
    sidePlan: {
      in: [
        { card: 'Anti-Spell Fragrance', count: 1, why: '27 Spells, 0 Traps: every Spell must be Set and wait a turn.' },
        { card: 'PSY-Framegear Delta', count: 3, why: 'Negates their Spells while you control no monsters (going second, or with Lambda).' },
        { card: 'PSY-Frame Driver', count: 1, why: 'Delta needs it.' },
        { card: 'Ghost Belle & Haunted Mansion', count: 2, why: 'Zero\'s Quick Effect (Special Summon from the GY), Kagari\'s add, Raye\'s revive.' },
      ],
      out: [
        { card: 'Infinite Impermanence', count: 3, why: 'Raye and Zero Tribute themselves as costs; targeted negation misses.' },
        { card: 'Pot of Extravagance', count: 2, why: 'Slow dig.' },
        { card: 'Songs of the Dominators', count: 2, why: 'Few clean on-field monster effects (Zero\'s search, Kagari\'s add).' },
      ],
      notes: 'Activate Treasures of the Kings and Lordly Lode before flipping Anti-Spell Fragrance: it binds your Spells too.',
    },
    theirSideIns: [
      { card: 'Evenly Matched', count: 3, threat: 'At the end of their Battle Phase, you banish down to their card count.', answer: 'Verdict of Anubis; Divine Serpent Apophis\'s destroy triggers off it.' },
      { card: 'Solemn Accusation', count: 3, threat: 'Negates your Trap; usable the turn it is Set (revealing Evenly Matched).', answer: 'Verdict of Anubis.' },
      { card: 'Solemn Judgment', count: 1, threat: 'Negates a summon or Spell/Trap.', answer: 'Verdict of Anubis.' },
      { card: 'The Winged Dragon of Ra - Sphere Mode', count: 2, threat: 'Tributes 3 of your monsters.', answer: 'Keep 2 or fewer monsters.' },
      { card: 'Pot of Sloth', count: 3, threat: 'Draws 1 per card you control.', answer: 'Verdict of Anubis.' },
    ],
    dangerCards: [
      { card: 'Sky Striker Mecha - Widow Anchor', why: 'Negates and steals your monster (Divine Serpent Apophis) with 3+ Spells in their GY.' },
      { card: 'Sky Striker Ace = Zero', why: 'Non-targeting destroy on your turn (your protected cards survive; Set cards do not).' },
      { card: 'Mystical Space Typhoon', why: 'Targets one of your Set cards.' },
    ],
    sources: [metaMap('M4_map.md (all sections + verifier corrections)'), research('meta_field.json field[3]')],
  },

  // ===========================================================================================
  {
    id: 'M5',
    name: 'Mitsurugi',
    fidelity: 'lite',
    fieldShare: 30 / 504,
    topCutShare: 0.046875,
    representative: { event: 'Tegucigalpa WCQ Regional', date: '2026-08-16', placement: '2nd Place' },
    identity: [
      'A Ritual toolbox: every Mitsurugi Ritual monster that is Tributed, from anywhere, searches a Mitsurugi card and Special Summons itself, so paying Ritual costs is card advantage.',
      'Nearly every step is an add from the Deck (no-search sensitivity 5/5), and its Ritual Spells can Tribute straight from the Deck.',
      'Its boss Ame no Murakumo no Mitsurugi (3200) destroys all your monsters whenever it is Special Summoned, even on your turn, and the deck main-decks 3 Dominus Impulse.',
    ],
    lines: [
      {
        id: 'M5-A',
        name: 'Line A: Aramasa (uses the Normal Summon)',
        needs: ['Mitsurugi no Mikoto, Aramasa'],
        steps: [
          step(1, 'Normal Summon Aramasa.', ['normalSummon'], false, { card: 'Mitsurugi no Mikoto, Aramasa', odionAnswers: [WARN_SUMMON] }),
          step(2, 'Aramasa trigger: add Ame no Habakiri no Mitsurugi.', ['monsterEffectOnField', 'search'], true, { card: 'Mitsurugi no Mikoto, Aramasa', odionAnswers: [PURGE, ASH_SEARCH, IMPERM, SONGS] }),
          step(3, 'Reveal Habakiri (once per Duel): Special Summon Mitsurugi no Mikoto, Saji from the Deck, then Tribute Aramasa.', ['handEffect', 'ssFromDeck', 'tribute'], true, { card: 'Ame no Habakiri no Mitsurugi', ssCount: 1, odionAnswers: [IMPULSE, WARN_ACT, ASH_SSDECK] }),
          step(4, 'Saji trigger: add Mitsurugi Ritual.', ['monsterEffectOnField', 'search'], true, { card: 'Mitsurugi no Mikoto, Saji', odionAnswers: [PURGE, ASH_SEARCH, IMPERM, SONGS] }),
          step(5, 'Mitsurugi Ritual (effect 2): Ritual Summon Habakiri from the hand by Tributing Ame no Murakumo no Mitsurugi from the Deck.', ['spellActivation', 'ritualSpell', 'ritualSummon'], true, {
            card: 'Mitsurugi Ritual',
            ssCount: 2,
            odionAnswers: [VERDICT, IMPULSE, WARN_ACT],
            note: 'The Ritual Summon happens inside the Spell\'s resolution: negate the Spell, not the summon.',
          }),
          step(6, 'Murakumo "Tributed" trigger (GY): add Mitsurugi Great Purification (or Prayers), then Special Summon itself.', ['gyEffect', 'search', 'ssFromGy'], true, {
            card: 'Ame no Murakumo no Mitsurugi',
            ssCount: 3,
            odionAnswers: [PURGE, ASH_SEARCH, BELLE, IMPULSE],
          }),
          step(7, 'Set Mitsurugi Great Purification.', [], false),
        ],
        endBoard: {
          monsters: ['Ame no Murakumo no Mitsurugi', 'Ame no Habakiri no Mitsurugi', 'Mitsurugi no Mikoto, Saji'],
          spellTraps: ['Mitsurugi Great Purification'],
          handAfter: '4 cards (hand traps and/or Dominus Impulse).',
          interruptions: [
            'Murakumo (Quick Effect): when you activate a card or effect, you may discard 1 card, or that effect is negated (soft negate).',
            'Mitsurugi Great Purification: Tribute a Level 5+ Reptile: negate + destroy any effect; Tributing Murakumo searches, revives it, and it destroys all your monsters.',
            'Habakiri: your monsters lose 800 ATK. Saji: Tributes itself to protect another Reptile (and searches).',
          ],
        },
      },
      {
        id: 'M5-B',
        name: 'Line B: Pre-Preparation of Rites (Normal Summon stays free)',
        needs: ['Pre-Preparation of Rites'],
        steps: [
          step(1, 'Pre-Preparation of Rites: add Mitsurugi Mirror + Habakiri.', ['spellActivation', 'search'], true, { card: 'Pre-Preparation of Rites', odionAnswers: [VERDICT, PURGE, ASH_SEARCH] }),
          step(2, 'Reveal Habakiri: Special Summon Aramasa from the Deck, Tribute it; Aramasa adds Saji.', ['handEffect', 'ssFromDeck', 'tribute', 'search'], true, { ssCount: 1, odionAnswers: [IMPULSE, ASH_SSDECK, PURGE] }),
          step(3, 'Normal Summon Saji: add Mitsurugi Ritual.', ['normalSummon', 'monsterEffectOnField', 'search'], true, { card: 'Mitsurugi no Mikoto, Saji', odionAnswers: [WARN_SUMMON, PURGE, ASH_SEARCH, SONGS] }),
          step(4, 'Mitsurugi Ritual (effect 2): Habakiri from hand, Tributing Murakumo from the Deck.', ['spellActivation', 'ritualSpell', 'ritualSummon'], true, { card: 'Mitsurugi Ritual', ssCount: 2, odionAnswers: [VERDICT, IMPULSE, WARN_ACT] }),
          step(5, 'Murakumo trigger: add Great Purification (or Prayers), Special Summon itself.', ['gyEffect', 'search', 'ssFromGy'], true, { card: 'Ame no Murakumo no Mitsurugi', ssCount: 3, odionAnswers: [PURGE, ASH_SEARCH, BELLE] }),
          step(6, 'Set Great Purification (or hold Prayers); hold Mirror.', [], false),
        ],
        endBoard: {
          monsters: ['Ame no Murakumo no Mitsurugi', 'Ame no Habakiri no Mitsurugi', 'Mitsurugi no Mikoto, Saji'],
          spellTraps: ['Mitsurugi Great Purification'],
          handAfter: 'Mirror + 3 cards.',
          interruptions: ['As Line A; with Prayers instead of Great Purification: on your turn Prayers Tributes Murakumo (search + revive + monster wipe).'],
        },
      },
      {
        id: 'M5-C',
        name: 'Line C: Aramasa + Pre-Preparation (max board)',
        needs: ['Mitsurugi no Mikoto, Aramasa', 'Pre-Preparation of Rites'],
        steps: [
          step(1, 'Normal Summon Aramasa: add Habakiri. Reveal Habakiri: Saji from the Deck, Tribute Aramasa; Saji adds Prayers.', ['normalSummon', 'search', 'handEffect', 'ssFromDeck'], true, { ssCount: 1, odionAnswers: [PURGE, ASH_SEARCH, IMPULSE] }),
          step(2, 'Pre-Preparation: add Mitsurugi Mirror + Futsu no Mitama no Mitsurugi.', ['spellActivation', 'search'], true, { card: 'Pre-Preparation of Rites', odionAnswers: [VERDICT, PURGE, ASH_SEARCH] }),
          step(3, 'Mirror: Ritual Summon Habakiri from hand by Tributing Futsu from hand; Futsu adds Mitsurugi Ritual and Special Summons itself.', ['spellActivation', 'ritualSpell', 'ritualSummon', 'gyEffect', 'search', 'ssFromGy'], true, { card: 'Mitsurugi Mirror', ssCount: 3, odionAnswers: [VERDICT, IMPULSE, WARN_ACT] }),
          step(4, 'Mitsurugi Ritual (effect 1): Ritual Summon Murakumo from the Deck by Tributing Habakiri; Habakiri adds Great Purification and Special Summons itself.', ['spellActivation', 'ritualSpell', 'ritualSummon', 'ssFromDeck', 'gyEffect', 'search'], true, { card: 'Mitsurugi Ritual', ssCount: 5, odionAnswers: [VERDICT, IMPULSE, WARN_ACT, ASH_SSDECK] }),
          step(5, 'Set Great Purification; hold Prayers.', [], false),
        ],
        endBoard: {
          monsters: ['Ame no Murakumo no Mitsurugi', 'Futsu no Mitama no Mitsurugi', 'Ame no Habakiri no Mitsurugi', 'Mitsurugi no Mikoto, Saji'],
          spellTraps: ['Mitsurugi Great Purification'],
          handAfter: 'Prayers + 1–2 cards.',
          interruptions: ['Soft negate (Murakumo), hard negate (Great Purification), one monster wipe per turn (Prayers/Futsu revive), Futsu\'s once-per-chain revive when you Special Summon.'],
        },
      },
    ],
    goingSecondPlan: [
      step(1, 'Hand traps and 3 Dominus Impulse on your turn (from hand if you control a card).', ['handEffect', 'trapActivation'], true),
      step(2, 'Murakumo Special Summon = destroy all your monsters (via a Ritual Spell, or Mitsurugi no Miko, Wousu Tributing Murakumo from hand + 1 of your monsters).', ['ritualSpell', 'inherentSummon', 'tribute', 'destroy'], true, {
        odionAnswers: [VERDICT, WARN_SUMMON, SONGS],
        note: 'With The Man with the Mark + Temple up, the wipe misses your Man, Apophis monsters and Divine Serpent. Wousu\'s Tribute is not destruction.',
      }),
      step(3, 'Super Polymerization (discard 1): fuse your monsters away; nobody can respond.', ['quickPlayActivation', 'fusionSummon', 'unrespondable'], false, { card: 'Super Polymerization' }),
      step(4, 'Extra Deck breakers: Evilswarm Exciton Knight (destroy all other cards), Sky Striker Ace - Azalea, S:P Little Knight, Dyna Mondo, TY-PHON.', ['xyzSummon', 'linkSummon', 'destroy', 'banish'], true, { odionAnswers: [WARN_SUMMON] }),
      step(5, 'Beat down: Murakumo 3200, Habakiri 2400, Futsu/Wousu 2000; Habakiri\'s −800 aura.', ['attack'], false),
    ],
    chokePoints: [
      { step: 'Level 4 searcher trigger (Aramasa → Habakiri; Saji → Ritual Spell)', why: '~90% of their actions add from the Deck.', odionAnswers: [PURGE, ASH_SEARCH, IMPERM, SONGS], playThrough: '~60% hold a 2nd engine card.' },
      { step: 'Habakiri\'s reveal (once per Duel)', why: 'Its loss is permanent.', odionAnswers: [IMPULSE, ASH_SSDECK], playThrough: 'Habakiri can still be Ritual Summoned later.' },
      { step: 'Search Spells (Pre-Preparation, Ragged Records, Prayers)', why: 'Starters.', odionAnswers: [VERDICT, PURGE, ASH_SEARCH], playThrough: 'Another starter.' },
      { step: 'The Ritual Spell', why: 'Summon negation does not work; negate the Spell.', odionAnswers: [VERDICT, IMPULSE, WARN_ACT], playThrough: '2 Mitsurugi Ritual + 2 Mirror.' },
      { step: 'Tributed Ritual trigger (search + self-revive)', why: 'The engine\'s heart.', odionAnswers: [PURGE, ASH_SEARCH, BELLE, a('Called by the Grave', 'banish the name from their GY in advance')], playThrough: 'Each Ritual name has its own hard OPT.' },
      { step: 'Mitsurugi Great Purification (their only hard negate)', why: 'A Trap Card activation.', odionAnswers: [VERDICT], playThrough: 'Single copy.' },
    ],
    odionGoingFirst: {
      set: ['Dominus Purge', 'Verdict of Anubis', 'Dominus Impulse', 'Solemn Warning', 'Songs of the Dominators'],
      hold: ['Ash Blossom & Joyous Spring'],
      plan: [
        'Dominus Purge is your best card: their engine is almost all adds from the Deck.',
        'Verdict of Anubis on Pre-Preparation, Mitsurugi Ritual, Mitsurugi Mirror, Prayers, or their Great Purification.',
        'The Man with the Mark + Temple make Murakumo\'s "destroy all your monsters" miss your protected monsters.',
        'Murakumo\'s soft negate lets you keep your effect by discarding 1 card: keep a spare card in hand.',
        'Their 3 Dominus Impulse can negate your Apophis flips and Lordly Lode\'s summon.',
        'Do not destroy their Reptiles while Saji/Aramasa/Kusanagi are on the field: they Tribute themselves instead, and that searches.',
      ],
    },
    odionGoingSecond: {
      handTrapTargets: ['Aramasa\'s or Saji\'s search (Purge, Ash).', 'Pre-Preparation of Rites (Purge, Ash).', 'Habakiri\'s reveal (Ash).'],
      breakers: ['Primite Drillbeam', 'Verdict of Anubis'],
      plan: [
        'Drillbeam banishes Murakumo: banishing is not Tributing, so its search-and-revive does not trigger. Keep a spare card to discard to Murakumo\'s soft negate.',
        'Their board holds one soft negate and one hard negate: lead with a lesser card to draw Great Purification.',
      ],
    },
    sidePlan: {
      in: [
        { card: 'Ghost Belle & Haunted Mansion', count: 2, why: 'Their Tributed Ritual monsters Special Summon themselves from the GY.' },
        { card: 'Solemn Judgment', count: 1, why: 'Another answer to their Ritual Spell or Great Purification.' },
      ],
      out: [
        { card: 'Pot of Extravagance', count: 2, why: 'Slow dig.' },
        { card: 'Songs of the Dominators', count: 1, why: 'Their key steps are searches and Spells.' },
      ],
      notes: 'Retaliating "C" is weak here: their Tributed triggers work from anywhere and Kusanagi recovers from banishment.',
    },
    theirSideIns: [
      { card: 'Evenly Matched', count: 3, threat: 'Banish down to their card count at the end of their Battle Phase.', answer: 'Verdict of Anubis.' },
      { card: 'Solemn Accusation', count: 2, threat: 'Negates your Trap activation.', answer: 'Verdict of Anubis.' },
      { card: 'Dominus Spark', count: 2, threat: 'After you use a hand/GY monster effect (your Ash), banishes one of your monsters.', answer: 'Solemn Judgment; avoid spending Ash on minor plays.' },
      { card: 'Pot of Sloth', count: 1, threat: 'Draws 1 per card you control.', answer: 'Verdict of Anubis.' },
      { card: 'Triple Tactics Thrust', count: 1, threat: 'Sets a Normal Spell (Pre-Preparation) from the Deck after you activate a monster effect.', answer: 'Verdict on the Set Spell later.' },
      { card: 'Artifact Lancea', count: 1, threat: 'Tributed during YOUR turn (their opponent\'s turn): nobody can banish for the rest of that turn, so Drillbeam cannot banish.', answer: 'Make them use it first, or remove the target with Divine Serpent Apophis\'s destroy instead.' },
    ],
    dangerCards: [
      { card: 'Ame no Murakumo no Mitsurugi', why: 'Monster wipe on every Special Summon; soft negate.' },
      { card: 'Mitsurugi Great Purification', why: 'Hard negate + destroy.' },
      { card: 'Mitsurugi no Miko, Wousu', why: 'Tributes one of your monsters (ignores protection).' },
      { card: 'Super Polymerization', why: 'Fuses your monsters; cannot be responded to.' },
      { card: 'Dominus Impulse', why: '3 main deck.' },
    ],
    sources: [metaMap('M5_map.md (all sections + verifier corrections)'), research('meta_field.json field[4]')],
  },

  // ===========================================================================================
  {
    id: 'M6',
    name: 'Blitzclique',
    fidelity: 'lite',
    fieldShare: 28 / 504,
    topCutShare: 0.04375,
    representative: { event: 'Newcastle upon Tyne WCQ Regional', date: '2026-09-13', placement: 'Top 8' },
    identity: [
      'A Thunder midrange deck whose engine is "destroy a card, and if you do, Special Summon a Thunder from the hand": each Blitzclique monster reveals itself in hand to destroy something, and searches from the field whenever any card is destroyed.',
      'Every Blitzclique hand effect locks it out of Extra Deck Effect Monsters for the turn, so its boards are small: usually one Whisker negate, a Set Quick-Play destroy and hand traps.',
      'It depends on searching (5/5), hand monster effects (5/5) and destruction, and main-decks 3 Dominus Purge.',
    ],
    lines: [
      {
        id: 'M6-1',
        name: 'Line 1: Coulomb + Surge',
        needs: ['Hideout in the Sky, Coulomb', 'Surge Blitzclique'],
        steps: [
          step(1, 'Activate Hideout in the Sky, Coulomb (Field Spell).', ['fieldSpellActivation', 'spellActivation'], true, { card: 'Hideout in the Sky, Coulomb', odionAnswers: [VERDICT] }),
          step(2, 'Normal Summon Surge Blitzclique (2300 under Coulomb).', ['normalSummon'], false, { card: 'Surge Blitzclique', odionAnswers: [WARN_SUMMON] }),
          step(3, 'Coulomb ignition: Special Summon a Mech Beast Token to your field, and if they do, add Emi Blitzclique.', ['faceUpSpellTrapEffect', 'search'], true, {
            card: 'Hideout in the Sky, Coulomb',
            ssCount: 1,
            odionAnswers: [PURGE, IMPULSE, ASH_SEARCH],
            note: 'An effect of a face-up Field Spell: Verdict and Solemn Warning cannot answer it. Purge/Ash negate the whole effect (no token either).',
          }),
          step(4, 'Emi (hand, reveal): target the token, destroy it, Special Summon Emi. Blitzclique lock applies.', ['handEffect', 'destroy', 'ssFromHand'], true, { card: 'Emi Blitzclique', ssCount: 2, odionAnswers: [WARN_ACT, IMPULSE, BOARDER] }),
          step(5, 'Surge (field trigger): add Whisker Blitzclique.', ['monsterEffectOnField', 'search'], true, { card: 'Surge Blitzclique', odionAnswers: [PURGE, ASH_SEARCH, IMPERM, SONGS] }),
          step(6, 'Whisker (hand, Quick Effect): Special Summon itself, destroy up to 1 card (their spent Coulomb); Emi (field trigger) adds Blitzclique Alternator.', ['handEffect', 'ssFromHand', 'destroy', 'monsterEffectOnField', 'search'], true, { card: 'Whisker Blitzclique', ssCount: 3, odionAnswers: [WARN_ACT, IMPULSE, PURGE] }),
          step(7, 'Set Alternator.', [], false),
        ],
        endBoard: {
          monsters: ['Whisker Blitzclique', 'Surge Blitzclique', 'Emi Blitzclique'],
          spellTraps: ['Blitzclique Alternator'],
          handAfter: '3 cards (hand traps / Dominus Purge); Coulomb in the GY returns when a Blitzclique effect destroys a card.',
          interruptions: [
            'Whisker: negate the activation of a monster effect not in the hand, bounce another Thunder as cost, destroy it (hard OPT).',
            'Field searches refresh on your turn: any card destroyed by any effect lets Surge/Emi search.',
            'Hand traps (Ash, Droll, Dominus Purge).',
          ],
        },
      },
      {
        id: 'M6-2',
        name: 'Line 2: Breakaway + any spare Blitzclique card',
        needs: ['Blitzclique - Breakaway'],
        steps: [
          step(1, 'Blitzclique - Breakaway (Quick-Play), effect 1: place Blitzclique Alternator face-up from the Deck.', ['quickPlayActivation', 'placeFromDeck'], true, {
            card: 'Blitzclique - Breakaway',
            odionAnswers: [VERDICT],
            note: 'A placement: Ash, Droll and Dominus Purge cannot touch it.',
          }),
          step(2, 'Alternator: shuffle a spare Blitzclique card from hand (cost), add Emi.', ['faceUpSpellTrapEffect', 'search'], true, { card: 'Blitzclique Alternator', odionAnswers: [PURGE, ASH_SEARCH] }),
          step(3, 'Emi: destroy the spent Alternator, Special Summon itself; Breakaway returns to hand from the GY.', ['handEffect', 'destroy', 'ssFromHand', 'gyEffect', 'addFromGy'], true, { card: 'Emi Blitzclique', ssCount: 1, odionAnswers: [WARN_ACT, IMPULSE, BOARDER] }),
          step(4, 'Alternator (GY): banish itself, add Coulomb.', ['gyEffect', 'search'], true, { card: 'Blitzclique Alternator', odionAnswers: [PURGE, ASH_SEARCH, BELLE] }),
          step(5, 'Coulomb: token to your field + add Surge; Surge destroys the token and Special Summons itself; Emi adds Alternator #2.', ['fieldSpellActivation', 'faceUpSpellTrapEffect', 'search', 'handEffect', 'destroy', 'ssFromHand'], true, { ssCount: 3, odionAnswers: [VERDICT, PURGE, IMPULSE, WARN_ACT] }),
          step(6, 'Set Breakaway and Alternator #2 (Normal Summon unused).', [], false),
        ],
        endBoard: {
          monsters: ['Surge Blitzclique', 'Emi Blitzclique'],
          spellTraps: ['Hideout in the Sky, Coulomb', 'Blitzclique - Breakaway', 'Blitzclique Alternator'],
          handAfter: '3 cards.',
          interruptions: [
            'On your turn: Breakaway effect 2 (bounce Emi as cost, destroy 1 card, targeted) → Surge searches Whisker → Whisker Special Summons + destroys up to 2 (non-targeting) → Whisker\'s negate is still available.',
          ],
        },
      },
      {
        id: 'M6-3',
        name: 'Line 3: Grain + Surge + any Spell/Trap',
        needs: ['Grain Blitzclique', 'Surge Blitzclique'],
        steps: [
          step(1, 'Normal Summon Surge; Set any Spell/Trap.', ['normalSummon'], false, { odionAnswers: [WARN_SUMMON] }),
          step(2, 'Grain (hand): destroy their own Set card, Special Summon Grain; Surge adds Emi.', ['handEffect', 'destroy', 'ssFromHand', 'search'], true, { ssCount: 1, odionAnswers: [WARN_ACT, IMPULSE, PURGE, BOARDER] }),
          step(3, 'Emi: destroy Surge, Special Summon Emi; Grain adds Coulomb.', ['handEffect', 'destroy', 'ssFromHand', 'search'], true, { ssCount: 2, odionAnswers: [WARN_ACT, IMPULSE, PURGE] }),
          step(4, 'Coulomb: token + add Whisker; Whisker Special Summons, destroys the token; Emi adds Alternator.', ['fieldSpellActivation', 'faceUpSpellTrapEffect', 'search', 'handEffect', 'destroy'], true, { ssCount: 4, odionAnswers: [VERDICT, PURGE, IMPULSE] }),
        ],
        endBoard: {
          monsters: ['Whisker Blitzclique', 'Grain Blitzclique', 'Emi Blitzclique'],
          spellTraps: ['Hideout in the Sky, Coulomb', 'Blitzclique Alternator'],
          handAfter: '2 cards.',
          interruptions: ['Whisker negate + refreshed field searches on your turn.'],
        },
      },
    ],
    goingSecondPlan: [
      step(1, 'Mulcharmy Fuwalos on your turn 1 (only while they control no cards); Ash, Droll, Dominus Purge on your searches.', ['handEffect', 'trapActivation'], true, {
        note: 'Their Dominus Purge targets your Treasures search and The Man with the Mark\'s search.',
      }),
      step(2, 'Destruction avalanche: Grain destroys a Spell/Trap from hand (targeted), Surge a monster; field searches; Emi (any card); Whisker (Special Summon up to 3, destroy up to 3, non-targeting); Breakaway; F&V.', ['handEffect', 'destroy', 'ssFromHand', 'search', 'quickPlayActivation'], true, {
        odionAnswers: [WARN_ACT, IMPULSE, PURGE, BOARDER],
        note: 'The Man with the Mark + Temple: your Man, Apophis monsters and Temple cannot be destroyed, so "destroy it, and if you do, Special Summon" fails on them (no summon, no search). Your Set cards are exposed: flip them in response.',
      }),
      step(3, 'Pre-lock Extra Deck breakers (before any reveal): TY-PHON (bounce), S:P Little Knight (banish).', ['xyzSummon', 'linkSummon', 'bounce', 'banish'], true, { odionAnswers: [WARN_SUMMON] }),
    ],
    chokePoints: [
      { step: 'Coulomb\'s search (Line 1)', why: 'The first add of the turn.', odionAnswers: [PURGE, IMPULSE, ASH_SEARCH], playThrough: 'Breakaway, Grain + Set card, or Called by the Grave (~40% of Coulomb hands).' },
      { step: 'First Blitzclique destruction (hand reveal)', why: 'No summon, no search triggers; Whisker stays dead in hand.', odionAnswers: [WARN_ACT, IMPULSE, BOARDER], playThrough: 'Multiple reveal names.' },
      { step: 'Field-half searches', why: 'Each is a card of the chain.', odionAnswers: [PURGE, ASH_SEARCH, IMPERM, SONGS], playThrough: 'Other on-field triggers.' },
      { step: 'Breakaway activation', why: 'Line 2 does not start.', odionAnswers: [VERDICT], playThrough: 'Coulomb route.' },
    ],
    odionGoingFirst: {
      set: ['Solemn Warning', 'Dominus Impulse', 'Dominus Purge', 'Verdict of Anubis', 'Songs of the Dominators'],
      hold: ['Ash Blossom & Joyous Spring'],
      plan: [
        'Inspector Boarder shuts off every reveal (hand monster effects are 5/5 for them).',
        'The Man with the Mark + Temple leave them nothing to destroy on your field except Set cards.',
        'Their 3 Dominus Purge hit your Treasures and Man with the Mark searches: lead with Terraforming to draw one out.',
        'Warning or Impulse the first reveal (they include a Special Summon); Purge Coulomb\'s search.',
      ],
    },
    odionGoingSecond: {
      handTrapTargets: ['Coulomb\'s search (Purge, Ash).', 'The first field search (Purge, Ash).'],
      breakers: ['Primite Drillbeam', 'Super Starslayer TY-PHON - Sky Crisis'],
      plan: ['Drillbeam Whisker (3000); or TY-PHON after 2+ Extra Deck summons from them (rare: their engine locks the Extra Deck).'],
    },
    sidePlan: {
      in: [
        { card: 'PSY-Framegear Gamma', count: 1, why: 'Their reveals are monster effects; going second you control no monsters.' },
        { card: 'PSY-Frame Driver', count: 1, why: 'Gamma needs it.' },
        { card: 'Solemn Judgment', count: 1, why: 'Another answer to the key Spell or summon.' },
      ],
      out: [
        { card: 'Pot of Extravagance', count: 2, why: 'Slow dig.' },
        { card: 'Called by the Grave', count: 1, why: 'Their GY cards return themselves to hand; few single targets.' },
      ],
      notes: 'Keep all 3 Solemn Warning: every reveal includes a Special Summon.',
    },
    theirSideIns: [
      { card: 'Lava Golem', count: 2, threat: 'Tributes 2 of your monsters (ignores protection).', answer: 'Solemn Warning stops it landing (Tributes are still paid).' },
      { card: 'Pot of Sloth', count: 2, threat: 'Draws 1 per card you control.', answer: 'Verdict of Anubis.' },
      { card: 'Solemn Accusation', count: 2, threat: 'Negates your Trap.', answer: 'Verdict of Anubis.' },
      { card: 'Blitzclique Return Stroke', count: 1, threat: 'Their Blitzclique monsters cannot be destroyed by your effects; it negates a Spell effect (your Drillbeam).', answer: 'Divine Serpent\'s destroy fails on them; use Drillbeam\'s banish when Return Stroke is gone.' },
      { card: 'Fydraulis Harmonia', count: 3, threat: 'Destroys a monster when your on-field monster effect activates.', answer: 'Your protected monsters survive; keep your turn to Spells/Traps.' },
      { card: "Harpie's Feather Duster", threat: '50% of the family.', answer: 'Verdict of Anubis.' },
      { card: 'Thunder King Rai-Oh', threat: '71% of the family: no one can add cards from the Deck (your searches too).', answer: 'Drillbeam or Divine Serpent\'s destroy.' },
    ],
    dangerCards: [
      { card: 'Dominus Purge', why: '3 main deck: your Treasures and Man with the Mark searches.' },
      { card: 'Whisker Blitzclique', why: 'Negates your monster effects activated on the field or in the GY.' },
      { card: 'Blitzclique - Breakaway', why: 'Destroys any card (targeted), repeatedly.' },
      { card: 'The Fallen & The Virtuous', why: '3 copies: destroy a face-up card.' },
    ],
    sources: [metaMap('M6_map.md (all sections + verifier corrections)'), research('meta_field.json field[5]')],
  },

  // ===========================================================================================
  {
    id: 'M7',
    name: 'Despia Branded',
    fidelity: 'lite',
    fieldShare: 28 / 504,
    topCutShare: 0.04375,
    representative: { event: 'Bern WCQ Regional', date: '2026-09-12', placement: 'Top 8' },
    identity: [
      'A Fusion toolbox: Aluber the Jester of Despia and Branded Fusion make Mirrorjade the Iceblade Dragon, which banishes a monster each turn without targeting and destroys all your monsters in the End Phase if your card removes it.',
      'Going second it uses YOUR monsters as Fusion Material (Fallen of Albaz, 3 Super Polymerization) and destroys face-up cards with The Fallen & The Virtuous.',
      'It grinds with End Phase recursion and 11 hand traps; its main-deck Spell/Trap answers are few (F&V, once per turn).',
    ],
    lines: [
      {
        id: 'M7-A',
        name: 'Line A: Aluber / Branded Opening / Branded Fusion → Mirrorjade',
        needs: ['Aluber the Jester of Despia'],
        steps: [
          step(1, 'Normal Summon Aluber the Jester of Despia (or Branded Opening: discard 1, Special Summon Aluber from the Deck).', ['normalSummon'], false, {
            card: 'Aluber the Jester of Despia',
            odionAnswers: [WARN_SUMMON],
            note: 'Opening version: it is a Quick-Play Spell that includes an add/Special Summon from the Deck (Verdict, Impulse, Purge, Ash).',
          }),
          step(2, 'Aluber trigger: add Branded Fusion.', ['monsterEffectOnField', 'search'], true, { card: 'Aluber the Jester of Despia', odionAnswers: [PURGE, ASH_SEARCH, IMPERM, SONGS] }),
          step(3, 'Branded Fusion: Fusion Summon Lubellion the Searing Dragon using Fallen of Albaz from the Deck + Aluber.', ['spellActivation', 'fusionSummon', 'sendFromDeck', 'extraDeckSummon'], true, {
            card: 'Branded Fusion',
            ssCount: 1,
            odionAnswers: [VERDICT, IMPULSE, WARN_ACT, a('Ash Blossom & Joyous Spring', 'it can send Fusion Materials from the Deck'), a('Retaliating "C"', '(side)')],
          }),
          step(4, 'Lubellion trigger: discard 1 (cost); Fusion Summon Mirrorjade by shuffling Lubellion + Albaz (GY).', ['monsterEffectOnField', 'fusionSummon', 'extraDeckSummon'], true, {
            card: 'Lubellion the Searing Dragon',
            ssCount: 2,
            odionAnswers: [IMPERM, SONGS, IMPULSE, WARN_ACT],
            note: 'Their highest-value choke going first. Destroying Lubellion in response does NOT work (it can be material from the GY).',
          }),
        ],
        endBoard: {
          monsters: ['Mirrorjade the Iceblade Dragon'],
          spellTraps: [],
          handAfter: '3 cards; Aluber in the GY.',
          interruptions: [
            'Mirrorjade (Quick Effect): send an Albaz Fusion from the Extra Deck; banish 1 monster on the field, non-targeting (once per turn; not usable next turn).',
            'Mirrorjade float: if your card makes it leave the field while its owner controls it, destroy all your monsters in the End Phase.',
            'Aluber float (GY): if their Fusion leaves by your effect, it revives and negates 1 of your Effect Monsters.',
          ],
        },
      },
      {
        id: 'M7-Aplus',
        name: 'Line A+: Aluber + Branded Opening (the common good hand)',
        needs: ['Aluber the Jester of Despia', 'Branded Opening'],
        steps: [
          step(1, 'Normal Summon Aluber: add Branded Fusion.', ['normalSummon', 'monsterEffectOnField', 'search'], true, { odionAnswers: [WARN_SUMMON, PURGE, ASH_SEARCH, IMPERM, SONGS] }),
          step(2, 'Branded Opening: discard 1, Special Summon Guiding Quem, the Virtuous from the Deck in Defense.', ['quickPlayActivation', 'ssFromDeck'], true, { card: 'Branded Opening', ssCount: 1, odionAnswers: [VERDICT, IMPULSE, WARN_ACT, ASH_SSDECK, PURGE] }),
          step(3, 'Quem trigger: send Fallen of the White Dragon from the Deck to the GY.', ['monsterEffectOnField', 'sendFromDeck'], true, { card: 'Guiding Quem, the Virtuous', odionAnswers: [a('Ash Blossom & Joyous Spring', 'negate the send from the Deck'), IMPERM, SONGS] }),
          step(4, 'Branded Fusion → Lubellion; Quem\'s "a card left the Extra Deck" trigger chains with Lubellion\'s trigger.', ['spellActivation', 'fusionSummon', 'monsterEffectOnField'], true, { ssCount: 2, odionAnswers: [VERDICT, IMPULSE, WARN_ACT] }),
          step(5, 'Chain resolves: Quem revives Fallen of the White Dragon from the GY; Lubellion makes Mirrorjade.', ['ssFromGy', 'fusionSummon'], true, { ssCount: 4, odionAnswers: [BELLE, SONGS, IMPERM] }),
          step(6, 'Fallen of the White Dragon trigger: Special Summon Incredible Ecclesia, the Virtuous from the Deck.', ['monsterEffectOnField', 'ssFromDeck'], true, { card: 'Fallen of the White Dragon', ssCount: 5, odionAnswers: [IMPULSE, WARN_ACT, ASH_SSDECK, IMPERM, SONGS] }),
        ],
        endBoard: {
          monsters: ['Mirrorjade the Iceblade Dragon', 'Incredible Ecclesia, the Virtuous', 'Fallen of the White Dragon', 'Guiding Quem, the Virtuous'],
          spellTraps: [],
          handAfter: '1 card.',
          interruptions: [
            'Mirrorjade banish; Mirrorjade and Aluber floats.',
            'Incredible Ecclesia (Quick Effect, Main Phase): Tribute itself (cost), Special Summon Fallen of Albaz from the Deck; Albaz fuses with YOUR monsters (no target, no destroy).',
          ],
        },
      },
      {
        id: 'M7-B',
        name: 'Line B: Fallen of the White Dragon (Synchro-enabled)',
        needs: ['Fallen of the White Dragon'],
        steps: [
          step(1, 'Fallen of the White Dragon (hand): send Titaniklad the Ash Dragon from the Extra Deck (cost), Special Summon itself.', ['handEffect', 'ssFromHand'], true, { card: 'Fallen of the White Dragon', ssCount: 1, odionAnswers: [WARN_ACT, IMPULSE, BOARDER] }),
          step(2, 'Its trigger: Special Summon Incredible Ecclesia from the Deck.', ['monsterEffectOnField', 'ssFromDeck'], true, { ssCount: 2, odionAnswers: [IMPULSE, WARN_ACT, ASH_SSDECK, IMPERM, SONGS] }),
          step(3, 'Synchro Summon The Three Champions of Swordsoul: add Blazing Cartesia, the Virtuous.', ['synchroSummon', 'inherentSummon', 'monsterEffectOnField', 'search'], true, { card: 'The Three Champions of Swordsoul', ssCount: 3, odionAnswers: [WARN_SUMMON, PURGE, ASH_SEARCH] }),
          step(4, 'Blazing Cartesia (hand): Special Summon itself.', ['handEffect', 'ssFromHand'], true, { card: 'Blazing Cartesia, the Virtuous', ssCount: 4, odionAnswers: [WARN_ACT, IMPULSE] }),
          step(5, 'End Phase: Titaniklad (GY) Special Summons Fallen of Albaz from the Deck; Incredible Ecclesia returns to hand.', ['gyEffect', 'ssFromDeck', 'addFromGy'], true, { ssCount: 5, odionAnswers: [IMPULSE, ASH_SSDECK, BELLE] }),
        ],
        endBoard: {
          monsters: ['The Three Champions of Swordsoul', 'Blazing Cartesia, the Virtuous', 'Fallen of Albaz'],
          spellTraps: [],
          handAfter: 'Incredible Ecclesia + the rest.',
          interruptions: ['Blazing Cartesia (Quick Effect, either Main Phase): Fusion Summon a Level 8+ Fusion (Albaz + Three Champions → Mirrorjade, which can banish at once).'],
        },
      },
    ],
    goingSecondPlan: [
      step(1, '11 hand traps on your turn (6 Mulcharmys, Ash, Droll).', ['handEffect'], true),
      step(2, 'Super Polymerization (discard): fuse your monsters with theirs; nobody can respond.', ['quickPlayActivation', 'fusionSummon', 'unrespondable'], false, { card: 'Super Polymerization', note: 'Your protection does not stop being used as material.' }),
      step(3, 'Fallen of Albaz (Normal Summon, or via Incredible Ecclesia/Quem): fuse with 1–2 of your monsters.', ['normalSummon', 'monsterEffectOnField', 'fusionSummon'], true, { card: 'Fallen of Albaz', odionAnswers: [SONGS, IMPERM, IMPULSE, WARN_ACT] }),
      step(4, 'Mirrorjade banish, The Fallen & The Virtuous destroy, Three Champions negate/destroy, Hyperinvoked Aeon banish.', ['monsterEffectOnField', 'banish', 'quickPlayActivation', 'destroy'], true, { odionAnswers: [VERDICT, SONGS] }),
    ],
    chokePoints: [
      { step: 'Aluber\'s search', why: 'Their 1-card line runs through it.', odionAnswers: [PURGE, ASH_SEARCH, IMPERM, SONGS], playThrough: '~60% hold another starter.' },
      { step: 'Branded Fusion', why: '1 copy; no Mirrorjade without it.', odionAnswers: [VERDICT, IMPULSE, WARN_ACT, ASH_SEARCH], playThrough: 'Fallen of the White Dragon line, Cartesia, Super Polymerization.' },
      { step: 'Lubellion\'s on-summon Fusion', why: 'The only path to Mirrorjade.', odionAnswers: [IMPERM, SONGS, IMPULSE], playThrough: 'None: they keep a 2500 Lubellion that cannot attack.' },
      { step: 'Deck summons (Fallen of the White Dragon, Incredible Ecclesia, Quem)', why: 'A+ becomes A.', odionAnswers: [IMPULSE, ASH_SSDECK], playThrough: 'Choosing hand/GY does not dodge Ash.' },
      { step: 'Cartesia\'s your-turn Quick Fusion', why: 'Line B\'s whole interaction.', odionAnswers: [IMPERM, SONGS, IMPULSE], playThrough: 'None on the field.' },
    ],
    odionGoingFirst: {
      set: ['Verdict of Anubis', 'Dominus Impulse', 'Solemn Warning', 'Dominus Purge', 'Songs of the Dominators'],
      hold: ['Ash Blossom & Joyous Spring'],
      plan: [
        'Verdict or Impulse Branded Fusion; Purge Aluber\'s search.',
        'Stop Lubellion\'s on-summon Fusion with Impermanence or Songs: destroying Lubellion does not work.',
        'The Man with the Mark + Temple make Mirrorjade\'s End Phase nuke miss your protected monsters; its banish still works.',
        'Super Polymerization cannot be answered: do not overcommit monsters when they hold cards.',
        'Inspector Boarder is strong: every Branded step except the Spells is a monster effect (5/5).',
      ],
    },
    odionGoingSecond: {
      handTrapTargets: ['Aluber\'s search (Purge, Ash).', 'Branded Fusion (Ash).', 'Lubellion\'s trigger (Infinite Impermanence from hand).'],
      breakers: ['Super Starslayer TY-PHON - Sky Crisis', 'Primite Drillbeam'],
      plan: [
        'TY-PHON after Lubellion + Mirrorjade (2 Extra Deck summons): Mirrorjade (3000) cannot activate its banish.',
        'If you remove Mirrorjade with your card, expect the End Phase nuke: have The Man with the Mark + Temple up first.',
      ],
    },
    sidePlan: {
      in: [
        { card: 'Artifact Lancea', count: 3, why: 'Mirrorjade\'s banish, Albion\'s banished materials, Hyperinvoked Aeon.' },
        { card: 'Retaliating "C"', count: 2, why: 'Branded Fusion and Branded Opening\'s summon; then no End Phase GY recursion.' },
      ],
      out: [
        { card: 'Pot of Extravagance', count: 2, why: 'Slow dig.' },
        { card: 'Called by the Grave', count: 1, why: 'Their GY floats are many.' },
        { card: 'Songs of the Dominators', count: 1, why: 'Overlaps with Impermanence.' },
        { card: 'Infinite Impermanence', count: 1, why: 'Overlaps with Songs.' },
      ],
      notes: 'Keep one Songs and two Impermanence for Lubellion\'s trigger.',
    },
    theirSideIns: [
      { card: 'Mistaken Arrest', count: 3, threat: 'No adds from the Deck until the end of their next turn: your Treasures, Man and Lode searches, Songs\' Dominus add.', answer: 'Verdict of Anubis (a Quick-Play Spell Card).' },
      { card: 'Evenly Matched', count: 2, threat: 'Banish down to their card count.', answer: 'Verdict of Anubis.' },
      { card: 'Forbidden Droplet', count: 3, threat: 'Halves and negates your monsters; you cannot respond with cards of the same type as the cards they sent as cost.', answer: 'If they sent a Trap, Verdict cannot respond; if only monsters/Spells, it can.' },
      { card: 'Ghost Ogre & Snow Rabbit', count: 2, threat: 'Destroys your face-up card that activates (Lordly Lode).', answer: 'Your Man + Temple protect the Man, Apophis monsters and Temple.' },
      { card: 'Infinite Impermanence', count: 2, threat: 'Negates The Man with the Mark (search + protection).', answer: 'Sequence: protection matters most on their turn.' },
      { card: 'Solemn Judgment', count: 1, threat: 'Negates your summon or Spell/Trap.', answer: 'Verdict of Anubis.' },
    ],
    dangerCards: [
      { card: 'Mirrorjade the Iceblade Dragon', why: 'Non-targeting banish each turn; End Phase nuke if your card removes it.' },
      { card: 'Super Polymerization', why: '3 copies; fuses your monsters; cannot be responded to.' },
      { card: 'Branded Retribution', why: 'Counter Trap: negates your activations that Special Summon (your Apophis flips).' },
      { card: 'The Fallen & The Virtuous', why: '3 copies: destroy a face-up card.' },
    ],
    sources: [metaMap('M7_map.md (all sections + verifier corrections)'), research('meta_field.json field[6]'), cardText('Forbidden Droplet')],
  },

  // ===========================================================================================
  {
    id: 'M8',
    name: 'Invoked',
    fidelity: 'lite',
    fieldShare: 26 / 504,
    topCutShare: 0.040625,
    representative: { event: 'Brežice WCQ Regional', date: '2026-09-05', placement: 'Top 8' },
    identity: [
      'A Fusion toolbox: Aiwass and the Aleister monsters fetch Fusion Spells that use hand, field, GY and banished monsters as material.',
      'It ends on Invoked Mechaba (negate + banish), a Set Invocation - "Sword" that makes Hyperinvoked Aeon on your turn (banish 2–3 cards of any kind, face-down included), and S:P Little Knight.',
      'Every payoff is in the Extra Deck, and Magical Meltdown makes its Fusion card activations impossible to negate: answer the effect instead.',
    ],
    lines: [
      {
        id: 'M8-A',
        name: 'Line A: Sacred Spirit Sword Aiwass (1 card)',
        needs: ['Sacred Spirit Sword Aiwass'],
        steps: [
          step(1, 'Sacred Spirit Sword Aiwass (Normal Spell): Special Summon Aiwass, Divine Spirit of the Law from the Deck.', ['spellActivation', 'ssFromDeck'], true, { card: 'Sacred Spirit Sword Aiwass', ssCount: 1, odionAnswers: [VERDICT, IMPULSE, WARN_ACT, ASH_SSDECK] }),
          step(2, 'Aiwass (field): banish itself (cost), add Aleister the Reminiscent; then Normal Summon Reminiscent (granted extra Normal Summon).', ['monsterEffectOnField', 'banish', 'search', 'normalSummon'], true, {
            card: 'Aiwass, Divine Spirit of the Law',
            odionAnswers: [PURGE, ASH_SEARCH, a('Artifact Lancea', '(side) with Lancea used earlier this turn, the banish cost cannot be paid')],
            note: 'Aiwass is gone as the cost: Infinite Impermanence and Veiler cannot target it. An Ash/Purge here kills the combo.',
          }),
          step(3, 'Reminiscent trigger: banish Invoked Oceanus from the Extra Deck (cost), add Invocation - "Sword".', ['monsterEffectOnField', 'search'], true, { card: 'Aleister the Reminiscent', odionAnswers: [PURGE, ASH_SEARCH, IMPERM, SONGS] }),
          step(4, 'Invocation - "Sword" (Quick-Play): Reminiscent + banished Aiwass → Invoked Sorath.', ['quickPlayActivation', 'fusionSummon', 'extraDeckSummon'], true, { card: 'Invocation - "Sword"', ssCount: 2, odionAnswers: [VERDICT, IMPULSE, WARN_ACT] }),
          step(5, 'Sword (GY): shuffle it into the Deck, add Reminiscent from the GY.', ['gyEffect', 'addFromGy'], true, { odionAnswers: [BELLE] }),
          step(6, 'Reminiscent (hand): target Sorath, Special Summon itself.', ['handEffect', 'ssFromHand'], true, { card: 'Aleister the Reminiscent', ssCount: 3, odionAnswers: [WARN_ACT, IMPULSE, BOARDER] }),
          step(7, 'Link Summon Aleister the Invoker of Madness (Sorath + Reminiscent).', ['linkSummon', 'inherentSummon'], false, { card: 'Aleister the Invoker of Madness', ssCount: 4, odionAnswers: [WARN_SUMMON] }),
          step(8, 'Aiwass (GY): Special Summon itself (a face-up Fusion went to the GY).', ['gyEffect', 'ssFromGy'], true, { card: 'Aiwass, Divine Spirit of the Law', ssCount: 5, odionAnswers: [BELLE, IMPULSE] }),
          step(9, 'Sorath (GY): banish Sorath + Reminiscent as material → Invoked Baybarron; Madness (discard) adds Invocation; Baybarron adds Virakam.', ['gyEffect', 'fusionSummon', 'banish', 'search'], true, { ssCount: 6, odionAnswers: [BELLE, PURGE, ASH_SEARCH] }),
          step(10, 'Virakam, the Divine Spirit of Artifice Special Summons itself; its trigger Sets Invocation - "Sword" from the Deck.', ['handEffect', 'ssFromHand', 'monsterEffectOnField', 'setFromDeck'], true, { card: 'Virakam, the Divine Spirit of Artifice', ssCount: 7, odionAnswers: [IMPERM, SONGS] }),
          step(11, 'Invocation: Madness + Virakam → Invoked Mechaba.', ['spellActivation', 'fusionSummon'], true, { card: 'Invocation', ssCount: 8, odionAnswers: [VERDICT, IMPULSE, WARN_ACT] }),
          step(12, 'Link Summon S:P Little Knight (Aiwass + Baybarron).', ['linkSummon', 'inherentSummon'], false, { card: 'S:P Little Knight', ssCount: 9, odionAnswers: [WARN_SUMMON] }),
        ],
        endBoard: {
          monsters: ['Invoked Mechaba', 'S:P Little Knight'],
          spellTraps: ['Invocation - "Sword"'],
          handAfter: '3 non-engine cards (Ash, Droll, Crossout Designator).',
          interruptions: [
            'Invoked Mechaba: negate the activation of a Spell, Trap or monster effect and banish it; cost: send the same card type from hand (they usually hold only monsters).',
            'S:P Little Knight: banish 2 face-up monsters (one theirs) until the End Phase.',
            'Set Invocation - "Sword": on your turn, Fusion into Hyperinvoked Aeon from banished Sorath + Oceanus: banish up to 2 cards on the field/GYs, non-targeting, face-down included.',
            'Aiwass (GY): revives itself and Fusions when a face-up Fusion goes to their GY.',
          ],
        },
      },
      {
        id: 'M8-B',
        name: 'Line B: Line A + Magical Meltdown',
        needs: ['Sacred Spirit Sword Aiwass', 'Magical Meltdown'],
        steps: [
          step(1, 'Magical Meltdown (Field Spell): add Aleister the Invoker. From now on their Fusion-summoning card/effect activations cannot be negated, and you cannot respond at the moment of those Fusion Summons.', ['fieldSpellActivation', 'search'], true, {
            card: 'Magical Meltdown',
            odionAnswers: [VERDICT, PURGE, ASH_SEARCH],
            note: 'Meltdown\'s own activation does not Fusion Summon, so Verdict can negate it.',
          }),
          step(2, 'Line A steps 1–12 (Fusion activations are now protected from Verdict/Warning; Dominus Impulse still negates the effect).', ['spellActivation', 'fusionSummon', 'search'], true, {
            ssCount: 9,
            odionAnswers: [a('Dominus Impulse', 'negates the Fusion effect even under Meltdown (QA 23472)'), PURGE, ASH_SEARCH],
          }),
          step(3, 'Normal Summon Aleister the Invoker: add Invocation #2.', ['normalSummon', 'monsterEffectOnField', 'search'], true, { odionAnswers: [WARN_SUMMON, PURGE, ASH_SEARCH] }),
          step(4, 'Invocation #2: Aleister the Invoker + Baybarron (GY) → Invoked Augoeides (destroys 1 of your monsters when you Special Summon).', ['spellActivation', 'fusionSummon'], true, { ssCount: 10, odionAnswers: [IMPULSE] }),
        ],
        endBoard: {
          monsters: ['Invoked Mechaba', 'Invoked Augoeides', 'S:P Little Knight'],
          spellTraps: ['Invocation - "Sword"', 'Magical Meltdown'],
          handAfter: '2 hand traps.',
          interruptions: ['As Line A, plus Augoeides (destroy 1 of your monsters, targeted, when you Special Summon) and a 3-material Aeon (banish 3 + 3 from your Extra Deck).'],
        },
      },
      {
        id: 'M8-C',
        name: 'Line C: Aleister the Invoker / Meltdown + Reminiscent',
        needs: ['Aleister the Invoker', 'Aleister the Reminiscent'],
        steps: [
          step(1, 'Normal Summon Aleister the Invoker: add Invocation.', ['normalSummon', 'monsterEffectOnField', 'search'], true, { odionAnswers: [WARN_SUMMON, PURGE, ASH_SEARCH, SONGS] }),
          step(2, 'Reminiscent (hand) targets Aleister the Invoker and Special Summons itself; its trigger banishes Sorath from the Extra Deck, adds Sword.', ['handEffect', 'ssFromHand', 'search'], true, { ssCount: 1, odionAnswers: [WARN_ACT, IMPULSE, PURGE, ASH_SEARCH] }),
          step(3, 'Sword: Aleister the Invoker + banished Sorath → Mechaba.', ['quickPlayActivation', 'fusionSummon'], true, { ssCount: 2, odionAnswers: [VERDICT, IMPULSE, WARN_ACT] }),
          step(4, 'Invocation: Reminiscent + Sorath (GY) → Baybarron; Baybarron adds Virakam; Virakam Special Summons itself and Sets Sword #2.', ['spellActivation', 'fusionSummon', 'search', 'setFromDeck'], true, { ssCount: 4, odionAnswers: [VERDICT, IMPULSE, PURGE, ASH_SEARCH] }),
        ],
        endBoard: {
          monsters: ['Invoked Mechaba', 'Virakam, the Divine Spirit of Artifice', 'Invoked Baybarron'],
          spellTraps: ['Invocation - "Sword"'],
          handAfter: 'Hand traps.',
          interruptions: ['Mechaba; Virakam (negate + banish any response to their Fusion Monster\'s effect); Set Sword.'],
        },
      },
    ],
    goingSecondPlan: [
      step(1, 'Mulcharmys draw off your summons; Ash, Droll, Crossout Designator on your plays.', ['handEffect'], true),
      step(2, 'Super Polymerization: fuse 1–2 of your monsters away; nobody can respond.', ['quickPlayActivation', 'fusionSummon', 'unrespondable'], false, { card: 'Super Polymerization' }),
      step(3, 'Hyperinvoked Aeon (banish 2–3 cards, non-targeting, face-down included), Invoked Elysium (banish all your monsters sharing an Attribute: your EARTH board), Augoeides, Little Knight, Raidjin.', ['fusionSummon', 'monsterEffectOnField', 'banish', 'destroy'], true, {
        odionAnswers: [IMPULSE, SONGS, a('Artifact Lancea', '(side) no banishing this turn')],
        note: 'Aeon\'s on-summon banish is a separate trigger: Meltdown does not protect it.',
      }),
      step(4, 'Baybarron (GY) shrinks your monsters by a Fusion\'s ATK; Oceanus (GY) grants a direct attack: OTK.', ['gyEffect', 'attack'], true),
    ],
    chokePoints: [
      { step: 'Sacred Spirit Sword Aiwass activation', why: 'Their main starter.', odionAnswers: [VERDICT, IMPULSE, WARN_ACT, ASH_SSDECK], playThrough: 'A 2nd starter (72%).' },
      { step: 'Aiwass\'s search', why: 'Aiwass is already banished as the cost: stopping the search costs them the starter.', odionAnswers: [PURGE, ASH_SEARCH], playThrough: 'Only with a 2nd starter.' },
      { step: 'Reminiscent\'s search', why: 'The 2nd add.', odionAnswers: [PURGE, ASH_SEARCH, IMPERM, SONGS], playThrough: 'A natural Sword/Invocation/Super Poly (~62%).' },
      { step: 'The first Fusion (Sword)', why: 'Everything after needs it.', odionAnswers: [VERDICT, IMPULSE, WARN_ACT], playThrough: 'Meltdown blocks Verdict/Warning; Impulse still works.' },
      { step: 'Sorath\'s GY Fusion / Aiwass\'s revive', why: 'Without Baybarron there is no Invocation, no Virakam, no Set Sword.', odionAnswers: [BELLE], playThrough: 'Poorly.' },
    ],
    odionGoingFirst: {
      set: ['Dominus Impulse', 'Dominus Purge', 'Verdict of Anubis', 'Solemn Warning', 'Apophis the Serpent'],
      hold: ['Ash Blossom & Joyous Spring'],
      plan: [
        'Purge or Ash the Aiwass search: Aiwass is already banished as the cost, so the combo dies.',
        'Dominus Impulse beats Magical Meltdown: Meltdown stops activation negation (Verdict, Warning), not effect negation (QA 23472).',
        'Verdict on Sacred Spirit Sword Aiwass (it summons but does not Fusion Summon) or on Meltdown\'s own activation.',
        'Super Polymerization cannot be answered; Aeon\'s on-summon banish can.',
        'Their Mechaba needs a matching card type in hand: they usually hold monsters, so your Traps are rarely negated by it.',
        'Invoked Elysium can banish every EARTH monster you control: do not rely on a board of monsters alone.',
      ],
    },
    odionGoingSecond: {
      handTrapTargets: ['Aiwass\'s search (Purge, Ash).', 'Reminiscent\'s search (Purge, Ash, Impermanence).'],
      breakers: ['Super Starslayer TY-PHON - Sky Crisis', 'Primite Drillbeam'],
      plan: [
        'They make 5–6 Extra Deck summons: TY-PHON is live and stops Aeon (3800) and Oceanus (3000). Mechaba (2500) is not covered.',
        'Drillbeam Mechaba (a Spell: Mechaba needs a Spell in hand to negate it).',
      ],
    },
    sidePlan: {
      in: [
        { card: 'Artifact Lancea', count: 3, why: 'Their costs and materials are banishes (Aiwass, Reminiscent, Invocation, Sword, Sorath) and Aeon banishes your cards.' },
        { card: 'Ghost Belle & Haunted Mansion', count: 2, why: 'Aiwass\'s revive, Sorath\'s GY Fusion, Sword/Invocation recursion.' },
      ],
      out: [
        { card: 'Infinite Impermanence', count: 2, why: 'Aiwass\'s cost dodges it (monster negation is worse than usual here).' },
        { card: 'Pot of Extravagance', count: 2, why: 'Slow dig.' },
        { card: 'Songs of the Dominators', count: 1, why: 'Aiwass is banished as a cost before you can respond.' },
      ],
      notes: 'Lancea from hand is a LIGHT monster effect: do not use Dominus Impulse from your hand before it.',
    },
    theirSideIns: [
      { card: "Harpie's Feather Duster", count: 1, threat: 'Destroys all your Spells/Traps.', answer: 'Verdict of Anubis.' },
      { card: 'Pot of Sloth', count: 3, threat: 'Draws 1 per card you control.', answer: 'Verdict of Anubis.' },
      { card: 'Ghost Ogre & Snow Rabbit', count: 3, threat: 'Destroys your face-up card that activates (Lordly Lode).', answer: 'Your protected cards survive.' },
      { card: 'Gamma Summon', count: 1, threat: 'A Trap that Special Summons an Invoked from the Extra Deck ignoring conditions.', answer: 'Verdict of Anubis, Solemn Warning, Dominus Impulse.' },
      { card: 'Dimensional Fissure', count: 2, threat: 'Monsters sent to the GY are banished instead.', answer: 'Drillbeam (face-up Continuous Spell).' },
      { card: 'Triple Tactics Talent', count: 1, threat: 'Needs you to activate a monster effect in their Main Phase.', answer: 'Rarely live.' },
    ],
    dangerCards: [
      { card: 'Hyperinvoked Aeon', why: 'Banishes 2–3 of your cards (face-down included), plus Extra Deck cards with 3 materials.' },
      { card: 'Invoked Mechaba', why: 'Negate + banish (needs a matching card type in hand).' },
      { card: 'Super Polymerization', why: '3 copies; fuses your monsters; cannot be responded to.' },
      { card: 'Magical Meltdown', why: 'Your Verdict/Warning cannot negate their Fusion activations.' },
      { card: 'Invoked Elysium', why: 'Banishes all your monsters sharing an Attribute (your deck is EARTH).' },
    ],
    sources: [metaMap('M8_map.md (all sections + verifier corrections)'), research('meta_field.json field[7]'), qa('23472', 'red-team S2_notes_real.md'), faq('20555', 'red-team S1_rt_a.md')],
  },
];

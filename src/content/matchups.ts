// Matchup Lab + opponent-AI data for the 8 meta decks, from the Primite Traps side of the table.
// Their lines are transcribed from the verified maps ygo-meta-breaker/work/meta/M#_map.md (including the verifier
// corrections). Shares: data/meta_field.json (fieldShare = count / 504). Your answers, Set/hold plans and side plans are
// Primite Traps suggestions (Main 40 / Side 15, 1-for-1 so the deck stays at 40): editable in the Locals Simulator.
import type { CardName, InteractionKind, LineStep, MatchupEntry, PlayerSetup } from './types';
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

// Frequently reused answers (your Primite Traps cards)
const ASH_SEARCH = a('Ash Blossom & Joyous Spring', 'negate the add from the Deck');
const ASH_SSDECK = a('Ash Blossom & Joyous Spring', 'negate the Special Summon from the Deck');
const ASH_SEND = a('Ash Blossom & Joyous Spring', 'negate the send from the Deck to the GY');
const DROLL = a('Droll & Lock Bird', 'once their first add has resolved: no more adds from either Main Deck this turn');
const IMPERM = a('Infinite Impermanence', 'target the monster: its effects are negated this turn (from the hand while you control no cards)');
const BAGOOSKA = a('Number 41: Bagooska the Terribly Tired Tapir', 'your going-first lock: their monster is in Defense Position, so its activated effect is negated');
const SUMMON_TRAPS = a('Bottomless Trap Hole', 'right after the Summon succeeds (1500+ ATK: destroy and banish); Torrential Tribute for a wider board');
const CROW = a('D.D. Crow', '(side) banish the card from their GY in response');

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
            answers: [ASH_SEARCH, DROLL],
            ifStopped: 'Falls back to Griffoh/Black Chaos if held; bricks if Ragged was the only starter.',
          }),
          step(2, 'Griffoh (Quick Effect, discards itself as cost): Set Mind Shuffle from the Deck; it can be activated this turn.', ['handEffect', 'setFromDeck'], true, {
            card: 'Griffoh',
            answers: [],
            note: 'A Set, not an add: Ash Blossom and Droll & Lock Bird cannot stop it.',
          }),
          step(3, 'Activate Mind Shuffle (Continuous Trap card activation).', ['trapActivation'], true, {
            card: 'Mind Shuffle',
            answers: [a('Paleozoic Olenoides', 'not a stop: their Trap Card activation lets it come out of your GY')],
            note: 'Magician of Dark Chaos is not on the field yet, so the Trap is unprotected. Black Chaos\'s "place" route is not an activation.',
          }),
          step(4, 'Mind Shuffle search effect: add Skull Archfiend of Chaos, then discard 1 card (Skull).', ['faceUpSpellTrapEffect', 'search', 'discard'], true, {
            card: 'Mind Shuffle',
            answers: [ASH_SEARCH, DROLL],
            ifStopped: 'Without the Skull add they need Light and Darkness Ritual + BLS/MoDC in hand; usually the board is hand traps only.',
            note: 'An effect of a face-up Trap, not a card activation.',
          }),
          step(5, 'Skull Archfiend of Chaos GY trigger: send Light and Darkness Ritual from the Deck (cost); add Magician of Dark Chaos - Black Chaos.', ['gyEffect', 'sendFromDeck', 'search'], true, {
            card: 'Skull Archfiend of Chaos',
            answers: [ASH_SEARCH, DROLL],
            ifStopped: 'LaDR is still in the GY (cost) but no Ritual monster: a weak board.',
          }),
          step(6, 'Light and Darkness Ritual GY effect: add itself and Griffoh from the GY.', ['gyEffect', 'addFromGy'], true, {
            card: 'Light and Darkness Ritual',
            answers: [CROW],
          }),
          step(7, 'Activate Light and Darkness Ritual: Ritual Summon Magician of Dark Chaos, Griffoh from hand as the entire Tribute.', ['spellActivation', 'ritualSpell', 'ritualSummon'], true, {
            card: 'Light and Darkness Ritual',
            ssCount: 1,
            answers: [a('Mask of Restrict', '(side) face-up before it: no Tributes from the hand or field (GY banishes: judge call)')],
            ifStopped: 'No Ritual boss; at best Black Chaos if a Ritual monster is in hand.',
            note: 'The Ritual Summon happens inside the Spell\'s resolution: summon negation cannot touch it; negate the Spell.',
          }),
          step(8, 'Magician of Dark Chaos trigger: add 1 Spell from the GY (Ragged Records, or keep LaDR in the GY).', ['monsterEffectOnField', 'addFromGy'], true, {
            card: 'Magician of Dark Chaos - Black Chaos',
            answers: [BAGOOSKA, CROW, a('Infinite Impermanence', 'targets it, so MoDC is affected')],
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
            answers: [ASH_SEARCH, DROLL],
          }),
          step(2, 'WANTED: Seeker of Sinful Spoils (Quick-Play): add Diabellstar the Black Witch.', ['quickPlayActivation', 'search'], true, {
            card: 'WANTED: Seeker of Sinful Spoils',
            answers: [ASH_SEARCH, DROLL],
          }),
          step(3, 'Normal Summon Diabellstar (or Special Summon it from hand by sending 1 card: inherent).', ['normalSummon', 'inherentSummon'], false, {
            card: 'Diabellstar the Black Witch',
            answers: [SUMMON_TRAPS],
          }),
          step(4, 'Diabellstar trigger: Set Deception of the Sinful Spoils from the Deck.', ['monsterEffectOnField', 'setFromDeck'], true, {
            card: 'Diabellstar the Black Witch',
            answers: [IMPERM, BAGOOSKA],
          }),
          step(5, 'Activate Deception; its effect Tributes Diabellstar (cost) and adds The Hallowed Azamina.', ['spellActivation', 'faceUpSpellTrapEffect', 'search', 'tribute'], true, {
            card: 'Deception of the Sinful Spoils',
            answers: [ASH_SEARCH, DROLL],
            note: 'Droll is live here (Mind Shuffle already searched).',
          }),
          step(6, 'The Hallowed Azamina: send the face-up Deception, Special Summon Azamina Ilia Silvia from the Extra Deck (treated as a Fusion Summon).', ['spellActivation', 'ssFromExtra', 'fusionSummon', 'extraDeckSummon'], true, {
            card: 'The Hallowed Azamina',
            ssCount: 1,
            answers: [],
          }),
          step(7, 'LaDR GY effect adds LaDR + Griffoh; LaDR Ritual Summons MoDC (Griffoh as Tribute); MoDC adds a Spell from the GY.', ['gyEffect', 'addFromGy', 'ritualSpell', 'ritualSummon', 'monsterEffectOnField'], true, {
            ssCount: 2,
            answers: [CROW],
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
          step(1, 'Griffoh Sets Mind Shuffle; Mind Shuffle is activated.', ['handEffect', 'setFromDeck', 'trapActivation'], true, { answers: [] }),
          step(2, 'Mind Shuffle search: add Black Luster Soldier, discard Skull Archfiend.', ['faceUpSpellTrapEffect', 'search', 'discard'], true, { card: 'Mind Shuffle', answers: [ASH_SEARCH, DROLL] }),
          step(3, 'Skull trigger: LaDR to the GY (cost), add Magician of Dark Chaos.', ['gyEffect', 'sendFromDeck', 'search'], true, { card: 'Skull Archfiend of Chaos', answers: [ASH_SEARCH, DROLL] }),
          step(4, 'LaDR GY adds LaDR + Griffoh; LaDR Ritual Summons MoDC using Griffoh. LaDR is back in the GY.', ['gyEffect', 'addFromGy', 'ritualSpell', 'ritualSummon'], true, {
            ssCount: 1,
            answers: [CROW],
          }),
          step(5, 'Black Chaos: Special Summon from hand by shuffling Black Luster Soldier from the hand into the Deck (its own procedure).', ['inherentSummon', 'ssFromHand'], false, {
            card: 'Black Chaos',
            ssCount: 2,
            answers: [SUMMON_TRAPS],
            ifStopped: 'They lose the unaffected beater.',
            note: 'Only summon negation stops this step. Once it lands with LaDR in their GY, none of your activated effects can touch it.',
          }),
          step(6, '(Optional) Diabellstar (inherent) → Sets WANTED/Deception → banished for Dark Magician of Destruction (inherent, from the Extra Deck) → search Magicians\' Souls → Souls Special Summons itself → Relinquished Anima.', ['inherentSummon', 'setFromDeck', 'extraDeckSummon', 'search', 'ssFromHand', 'linkSummon'], false, {
            ssCount: 6,
            answers: [ASH_SEARCH, DROLL, SUMMON_TRAPS],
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
        note: 'Their Dominus Impulse can negate Primite Lordly Lode\'s and Primite Roar\'s Summons from the Deck.',
      }),
      step(2, 'Skull Archfiend puts LaDR in the GY (cost) and adds a Ritual monster: cost and protection for Black Chaos.', ['gyEffect', 'sendFromDeck', 'search'], true, { answers: [ASH_SEARCH, DROLL] }),
      step(3, 'Black Chaos: inherent Special Summon, shuffling BLS/MoDC from hand or GY.', ['inherentSummon'], false, { card: 'Black Chaos', answers: [SUMMON_TRAPS] }),
      step(4, 'Black Chaos (Main Phase): banish 2 cards you control, no targeting.', ['monsterEffectOnField', 'banish'], true, {
        card: 'Black Chaos',
        answers: [BAGOOSKA, a('Primite Drillbeam', 'on your turn, only while no Ritual Spell is in their GY; otherwise beat Black Chaos in battle')],
        note: 'Black Chaos is unaffected by your activated effects while a Ritual Spell is in their GY; Bagooska\'s lock is continuous, so it still negates the banish.',
      }),
      step(5, 'Light and Darkness Ritual → Black Luster Soldier; BLS trigger banishes 1 of your cards (targeted).', ['ritualSpell', 'ritualSummon', 'monsterEffectOnField', 'banish'], true, {
        answers: [BAGOOSKA, a('Infinite Impermanence', 'target BLS in response to its trigger (targeting gets through)')],
      }),
      step(6, 'Magician of Dark Chaos ignition: banish 1 of your cards face-down (targeted).', ['monsterEffectOnField', 'banish'], true, { answers: [IMPERM, BAGOOSKA] }),
      step(7, 'The Fallen & The Virtuous: send Albion from the Extra Deck (cost), destroy 1 face-up card (targeted).', ['quickPlayActivation', 'destroy'], true, {
        card: 'The Fallen & The Virtuous',
        answers: [],
        note: 'It destroys: Eldlich returned from the GY cannot be destroyed by card effects until the end of their turn.',
      }),
      step(8, 'Link Monsters from spare bodies: S:P Little Knight (banish), Accesscode Talker (destroy), Firewall Dragon (bounce).', ['linkSummon', 'inherentSummon', 'banish', 'destroy', 'bounce'], false, { answers: [SUMMON_TRAPS] }),
      step(9, 'Attack with 2800–3000 ATK bosses; BLS can gain 1500 ATK and attack again after destroying a monster.', ['attack'], false),
    ],
    chokePoints: [
      { step: 'Mind Shuffle card activation (after Griffoh Sets it)', why: 'No Mind Shuffle, no Skull search, no Ritual.', answers: [a('Paleozoic Olenoides', 'not a stop: it comes out of your GY on their Trap Card activation')], playThrough: 'Black Chaos can place Mind Shuffle without activating it; a second engine card is needed.' },
      { step: 'Mind Shuffle search', why: 'Their one-card lines all pass through it.', answers: [ASH_SEARCH, DROLL], playThrough: 'Ragged Records or Skull if held.' },
      { step: 'Skull Archfiend\'s GY add', why: 'One of the best single stops: LaDR sits in the GY with no Ritual monster.', answers: [ASH_SEARCH, DROLL], playThrough: 'Mind Shuffle can fetch the Ritual monster directly if its search is unused.' },
      { step: 'Light and Darkness Ritual activation', why: 'No Ritual boss.', answers: [], playThrough: 'Second LaDR, or LaDR\'s GY recursion next turn.' },
      { step: 'Black Chaos\'s summon', why: 'Once it lands with a Ritual Spell in their GY, your activated effects cannot touch it.', answers: [SUMMON_TRAPS], playThrough: '3 copies but only 2 Ritual monsters to shuffle.' },
      { step: 'Mind Shuffle swap on your turn', why: 'It brings BLS, which banishes a card of yours.', answers: [a('Infinite Impermanence', 'on BLS\'s trigger')], playThrough: 'They keep the boss either way.' },
    ],
    goingFirst: {
      set: ['Infinite Impermanence', 'Bottomless Trap Hole', 'Magic Cylinder', 'Book of Moon', 'Storming Mirror Force'],
      hold: ['Ash Blossom & Joyous Spring', 'Droll & Lock Bird'],
      plan: [
        'Core turn: Lordly Lode → Gil Garth → Normal Summon → Bagooska in Defense Position. Bagooska\'s lock negates the on-Summon triggers of Black Luster Soldier and Magician of Dark Chaos and Black Chaos\'s banish: it is a continuous effect, so their "unaffected" clauses do not stop it.',
        'Ash the Mind Shuffle search or Skull Archfiend\'s add, never Griffoh\'s Set (not a search). Droll after the first add stops the next one.',
        'Bottomless Trap Hole their Black Chaos only while no Ritual Spell is in their GY; after that it is unaffected by every activated effect.',
        'Against Black Luster Soldier and Magician of Dark Chaos only targeting cards work: Impermanence, Magic Cylinder, Book of Moon, Drillbeam. Torrential and Storming Mirror Force do nothing to them.',
        'Set Book of Moon: face-down, a boss loses its protection until it is flipped back.',
      ],
    },
    goingSecond: {
      handTrapTargets: [
        'Mind Shuffle\'s search (Ash).',
        'Skull Archfiend\'s add from the Deck (Ash, or Droll once the first search has resolved).',
        'Ragged Records of Rites (Ash).',
        'Deception of the Sinful Spoils\' search in the Azamina line (Ash, Droll).',
      ],
      breakers: ['Primite Drillbeam', 'Book of Moon', 'Castel, the Skyblaster Musketeer', 'Eldlich the Golden Lord'],
      plan: [
        'Drillbeam Black Luster Soldier or Magician of Dark Chaos (it targets). Remove the Magician first: it protects their Spells/Traps.',
        'Black Chaos with a Ritual Spell in their GY ignores every activated effect, but not battle: run it over with Arc Pendulum and Lordly Lode\'s bonus (3000 ATK, no battle protection).',
        'Dark Ruler No More negates their bosses (and their immunity) for the turn, but your opponent takes no damage after it: use it to clear, not to win.',
        'Castel\'s detach 2 shuffles a boss into the Deck (it targets): use it before Lordly Lode\'s Summon effect.',
      ],
    },
    saveRemoval: [
      { card: 'Primite Drillbeam', why: 'For Black Luster Soldier or Magician of Dark Chaos: it targets. Black Chaos is a battle target.' },
      { card: 'Bottomless Trap Hole', why: 'For Black Chaos\'s own Summon before a Ritual Spell reaches their GY, or for Diabellstar.' },
      { card: 'Magic Cylinder', why: 'For Black Luster Soldier\'s attack: it targets, and BLS cannot be destroyed by battle.' },
    ],
    sidePlan: {
      in: [
        { card: 'Mask of Restrict', count: 1, why: 'Light and Darkness Ritual cannot Tribute from the hand or field; Azamina Ilia Silvia cannot Tribute itself to negate; Deception cannot Tribute Diabellstar.' },
        { card: 'D.D. Crow', count: 1, why: 'Banish Light and Darkness Ritual from their GY: Black Chaos loses its immunity and LaDR cannot come back.' },
      ],
      out: [
        { card: 'Nibiru, the Primal Being', count: 1, why: 'They Special Summon only 1–3 times a turn.' },
        { card: 'Torrential Tribute', count: 1, why: 'It does not target: their bosses are unaffected by it.' },
      ],
      notes: 'Mask of Restrict vs banishing from the GY "instead of" Tributing is a judge call (ask before game 2). Mask also stops your own Tribute Summons and Nibiru.',
    },
    theirSideIns: [
      { card: "Harpie's Feather Duster", count: 1, threat: 'Destroys all your Spells/Traps.', answer: 'Chain what you can (Impermanence on a monster, Book of Moon); a Trap activation also brings Paleozoic Olenoides out of your GY.' },
      { card: 'Solemn Accusation', count: 3, threat: 'Negates your Trap activations; usable the turn it is Set.', answer: 'Bait it with a lesser Trap. Their Trap activation lets Paleozoic Olenoides come out of your GY.' },
      { card: 'Solemn Judgment', count: 1, threat: 'Negates a Summon or a Spell/Trap activation.', answer: 'Lead with the card you care least about (Lordly Lode first, Drillbeam later).' },
      { card: 'The Winged Dragon of Ra - Sphere Mode', count: 3, threat: 'Tributes 3 of your monsters to Normal Summon itself to your side.', answer: 'Keep 2 or fewer monsters when you can; Mask of Restrict stops it.' },
      { card: 'Ghost Ogre & Snow Rabbit', count: 2, threat: 'Destroys a face-up card that activates an effect (Lordly Lode\'s Summon).', answer: 'Lead with the Summon you need least; Lode\'s Continuous ATK bonus is lost with it.' },
      { card: 'Evenly Matched', threat: 'At the end of their Battle Phase, you banish down to their card count (you choose what stays).', answer: 'Keep Bagooska and your best Set Trap.' },
      { card: 'Lava Golem', threat: 'Tributes 2 of your monsters.', answer: 'Mask of Restrict stops it; Torrential after it lands.' },
      { card: 'Pot of Sloth', threat: 'Draws 1 per card you control.', answer: 'A full backrow feeds it; Set what you will use.' },
    ],
    dangerCards: [
      { card: 'Black Chaos', why: 'Inherent Summon, unaffected by all your activated effects with a Ritual Spell in their GY, banishes 2 of your cards a turn (no targeting).' },
      { card: 'Black Luster Soldier - Soldier of Light and Darkness', why: 'Unaffected unless targeted and cannot be destroyed by battle; banishes 1 of your cards when Summoned.' },
      { card: 'Magician of Dark Chaos - Black Chaos', why: 'Their Spells/Traps cannot be destroyed or banished by your effects while it is up.' },
      { card: 'Mind Shuffle', why: 'Its swap answers any of your activations with a Black Luster Soldier banish.' },
      { card: 'Azamina Ilia Silvia', why: 'Tributes itself to negate one of your effects (Mask of Restrict stops the cost).' },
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
          step(1, 'Activate JJ "Kewl Tune" (Field Spell).', ['fieldSpellActivation', 'spellActivation'], true, { card: 'JJ "Kewl Tune"', answers: [] }),
          step(2, 'Normal Summon Kewl Tune Cue.', ['normalSummon'], false, { card: 'Kewl Tune Cue', answers: [SUMMON_TRAPS] }),
          step(3, 'Cue trigger: Special Summon Kewl Tune Reco from the Deck. Tuner-only lock for the turn.', ['monsterEffectOnField', 'ssFromDeck'], true, {
            card: 'Kewl Tune Cue',
            ssCount: 1,
            answers: [ASH_SSDECK, BAGOOSKA, a('Infinite Impermanence', 'negates Cue\'s effect AND its hand-material clause for the turn')],
            ifStopped: 'Only a 2nd body source (JJ\'s extra Normal Summon, Synchro Overtake, Over Tuning) saves it: about 30–40% of hands. Otherwise nothing, or a lone Level 5.',
          }),
          step(4, 'Reco trigger: add Kewl Tune Mix.', ['monsterEffectOnField', 'search'], true, { card: 'Kewl Tune Reco', answers: [ASH_SEARCH, IMPERM, DROLL, BAGOOSKA] }),
          step(5, 'JJ\'s extra Tuner Normal Summon: Mix.', ['normalSummon'], false, { card: 'Kewl Tune Mix', answers: [SUMMON_TRAPS] }),
          step(6, 'Mix trigger: add Reco #2.', ['monsterEffectOnField', 'search'], true, { card: 'Kewl Tune Mix', answers: [ASH_SEARCH, IMPERM, DROLL, BAGOOSKA] }),
          step(7, 'JJ ignition: Tribute Reco #1 (cost), add Kewl Tune Clip.', ['faceUpSpellTrapEffect', 'tribute', 'search'], true, { card: 'JJ "Kewl Tune"', answers: [ASH_SEARCH, DROLL] }),
          step(8, 'Synchro Summon Kewl Tune Track Maker (Level 4): Mix on the field + Clip from the hand.', ['synchroSummon', 'inherentSummon', 'extraDeckSummon'], false, {
            card: 'Kewl Tune Track Maker',
            ssCount: 2,
            answers: [SUMMON_TRAPS],
          }),
          step(9, 'Triggers: Track Maker adds Kewl Tune Synchro; Clip (GY) banishes a random face-down card from your Extra Deck; Mix whiffs.', ['monsterEffectOnField', 'search', 'gyEffect', 'banish'], true, { answers: [ASH_SEARCH, DROLL] }),
          step(10, 'Synchro Summon Zalen the Shackled Dragon (Level 7): Track Maker + Reco #2 from the hand.', ['synchroSummon', 'inherentSummon', 'extraDeckSummon'], false, {
            card: 'Zalen the Shackled Dragon',
            ssCount: 3,
            answers: [SUMMON_TRAPS],
          }),
          step(11, 'Synchro Summon Kewl Tune B2B (Level 10): Cue + Zalen. Cue (GY) excavates 2 of your cards and banishes 1.', ['synchroSummon', 'inherentSummon', 'extraDeckSummon', 'gyEffect', 'banish'], false, {
            card: 'Kewl Tune B2B',
            ssCount: 4,
            answers: [SUMMON_TRAPS],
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
          step(1, 'Normal Summon Cue.', ['normalSummon'], false, { card: 'Kewl Tune Cue', answers: [SUMMON_TRAPS] }),
          step(2, 'Cue trigger: Special Summon Reco from the Deck.', ['monsterEffectOnField', 'ssFromDeck'], true, { card: 'Kewl Tune Cue', ssCount: 1, answers: [ASH_SSDECK, IMPERM, BAGOOSKA] }),
          step(3, 'Reco trigger: add Mix.', ['monsterEffectOnField', 'search'], true, { card: 'Kewl Tune Reco', answers: [ASH_SEARCH, IMPERM, DROLL, BAGOOSKA] }),
          step(4, 'Kewl Tune Synchro (Quick-Play): add Clip, then Synchro Summon Kewl Tune Remix (Reco + Mix from hand).', ['quickPlayActivation', 'search', 'synchroSummon', 'extraDeckSummon'], true, {
            card: 'Kewl Tune Synchro',
            ssCount: 2,
            answers: [DROLL, a('Ash Blossom & Joyous Spring', 'negates both the search and the Synchro')],
          }),
          step(5, 'Synchro Summon Kewl Tune Crackle (Cue + Clip from hand). Crackle banishes 1 of your Extra Deck cards until the End Phase; Clip (GY) banishes a random face-down one; Cue (GY) excavates and banishes 1.', ['synchroSummon', 'inherentSummon', 'monsterEffectOnField', 'gyEffect', 'banish'], false, {
            card: 'Kewl Tune Crackle',
            ssCount: 3,
            answers: [SUMMON_TRAPS],
          }),
          step(6, 'Synchro Summon B2B (Remix + Crackle). Crackle (GY) Special Summons itself and banishes 2 of your Extra Deck cards until the End Phase.', ['synchroSummon', 'inherentSummon', 'gyEffect', 'ssFromGy'], false, {
            card: 'Kewl Tune B2B',
            ssCount: 5,
            answers: [SUMMON_TRAPS, CROW],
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
          step(1, 'Normal Summon Cue.', ['normalSummon'], false, { card: 'Kewl Tune Cue', answers: [SUMMON_TRAPS] }),
          step(2, 'Cue trigger: Special Summon Mix from the Deck.', ['monsterEffectOnField', 'ssFromDeck'], true, { card: 'Kewl Tune Cue', ssCount: 1, answers: [ASH_SSDECK, IMPERM, BAGOOSKA] }),
          step(3, 'Mix trigger: add Reco.', ['monsterEffectOnField', 'search'], true, { card: 'Kewl Tune Mix', answers: [ASH_SEARCH, IMPERM, DROLL, BAGOOSKA] }),
          step(4, 'Synchro Summon Kewl Tune Remix (Mix + Reco from hand).', ['synchroSummon', 'inherentSummon', 'extraDeckSummon'], false, { card: 'Kewl Tune Remix', ssCount: 2, answers: [SUMMON_TRAPS] }),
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
        answers: [DROLL, SUMMON_TRAPS],
        note: 'Mix destroys a monster and Reco a Spell/Trap (both target); Track Maker\'s bounce does not target. Chain your Set Traps in response when they are the target.',
      }),
      step(3, 'The Fallen & The Virtuous: destroy 1 face-up card (targeted).', ['quickPlayActivation', 'destroy'], true, { card: 'The Fallen & The Virtuous', answers: [] }),
      step(4, 'Kewl Tune RS: negate 1 face-up card (Main Phase, targeted).', ['monsterEffectOnField', 'negate'], true, { card: 'Kewl Tune RS', answers: [IMPERM, BAGOOSKA] }),
      step(5, 'Attack: B2B 3200 (Tuners attack twice), Remix 3000 while you have a Tuner in field/GY, RS 1700 + 300 per Tuner in the GYs.', ['attack'], false),
    ],
    chokePoints: [
      { step: 'Cue\'s Normal Summon trigger (Special Summon from the Deck)', why: 'Almost every line starts here.', answers: [ASH_SSDECK, IMPERM, BAGOOSKA], playThrough: 'Only with a 2nd body source (30–40% of hands).' },
      { step: 'The first search (Reco / Mix / Kewl Tune Synchro / Duelist Genesis)', why: 'Six search effects are the engine.', answers: [ASH_SEARCH, DROLL], playThrough: 'Two field bodies still make Loudness War or a Level 5.' },
      { step: 'Kewl Tune Synchro resolution', why: 'Ash on it stops both the search and the Synchro.', answers: [ASH_SEARCH, DROLL], playThrough: 'A second copy (up to 2 per turn).' },
      { step: 'Extra Deck Synchro Summons (3–5 per line)', why: 'They are summons by procedure: only summon negation works.', answers: [SUMMON_TRAPS], playThrough: 'Bait with the smaller Synchro first.' },
      { step: 'Your-turn engine: B2B / Remix / Kewl Tune Synchro', why: 'Their board only reacts to your monster effects (B2B) or on your turn.', answers: [CROW, a('Infinite Impermanence', 'chained to B2B\'s activation')], playThrough: 'Loudness War reacts to any card.' },
    ],
    goingFirst: {
      set: ['Infinite Impermanence', 'Torrential Tribute', 'Bottomless Trap Hole', 'Storming Mirror Force', 'Book of Moon'],
      hold: ['Ash Blossom & Joyous Spring', 'Droll & Lock Bird'],
      plan: [
        'Bagooska is excellent here: their Normal Summoned Kewl Tunes turn to Defense Position and their search and Deck-Summon triggers are negated (their sensitivity to on-field monster negation is 4/5).',
        'Stop Cue\'s Deck Summon or the first search; Droll after the first search stops the rest of their adds.',
        'Torrential Tribute after a Synchro Summon when they have 2+ monsters.',
        'Bottomless needs 1500+ ATK: Cue (900) is too small, Reco (1500) counts, every Synchro Monster qualifies.',
      ],
    },
    goingSecond: {
      handTrapTargets: [
        'Cue\'s Deck Summon (Ash; Infinite Impermanence from the hand also turns off Cue\'s hand-material clause).',
        'The first search (Ash), then Droll & Lock Bird for the rest of the turn.',
      ],
      breakers: ['Primite Drillbeam', 'Book of Moon', 'Dark Ruler No More', 'Divine Arsenal AA-ZEUS - Sky Thunder'],
      plan: [
        'Play your turn through Spells and Traps: B2B, Harmonia and Crackle react to your MONSTER effects. Lordly Lode, Drillbeam and Book of Moon are Spells.',
        'Drillbeam Kewl Tune B2B (negate and banish) before you use Castel or any other monster effect.',
        'Dark Ruler No More shuts B2B off for the turn (neither player can respond with monster effects), but they take no damage afterwards.',
      ],
    },
    saveRemoval: [
      { card: 'Primite Drillbeam', why: 'For Kewl Tune B2B (3200): it reacts to monster effects, and Drillbeam is a Spell.' },
      { card: 'Storming Mirror Force', why: 'Their Synchro Monsters go back to the Extra Deck and must be made again.' },
    ],
    sidePlan: {
      in: [
        { card: 'Effect Veiler', count: 2, why: 'Their Main Phase: negate Cue, Reco or Mix on the field, including the "a Tuner in your hand can be material" clause.' },
        { card: 'Nibiru, the Primal Being', count: 1, why: 'Their lines make 4–5 Special Summons.' },
      ],
      out: [
        { card: 'Magic Cylinder', count: 1, why: 'They win by attrition; the attack comes late.' },
        { card: 'Call of the Haunted', count: 1, why: 'Their Mix and Reco material triggers destroy it (and its monster).' },
        { card: 'Pot of Prosperity', count: 1, why: 'Its add is exposed to their 3 Ash Blossom and 2 Droll & Lock Bird.' },
      ],
      notes: 'Effect Veiler only works during their Main Phase and needs a face-up Effect Monster.',
    },
    theirSideIns: [
      { card: "Harpie's Feather Duster", count: 1, threat: 'Destroys all your Spells/Traps.', answer: 'Chain what you can; keep Ash and Droll in your hand.' },
      { card: 'Lightning Storm', count: 2, threat: 'If they control no face-up cards: destroy all your Spells/Traps or all your Attack Position monsters.', answer: 'Keep Bagooska in Defense Position; do not over-Set.' },
      { card: 'Mannadium Reframing', count: 1, threat: 'Counter Trap: negates your activations while they control a Synchro Monster.', answer: 'Bait it with a lesser Trap first.' },
      { card: 'Solemn Accusation', count: 1, threat: 'Negates your Trap activation.', answer: 'Bait it; Paleozoic Olenoides comes out of your GY on their Trap.' },
      { card: 'Solemn Judgment', count: 1, threat: 'Negates a Summon or a Spell/Trap activation.', answer: 'Lead with the card you need least.' },
      { card: 'Bystial Magnamhut', count: 1, threat: 'Special Summons itself from the hand by banishing a LIGHT/DARK monster from a GY.', answer: 'Bottomless Trap Hole after it lands.' },
      { card: 'Pot of Sloth', threat: 'Draws 1 per card you control (29% of lists).', answer: 'Set only what you will use.' },
    ],
    dangerCards: [
      { card: 'Kewl Tune B2B', why: 'Twice per turn, when you activate a monster effect, it recurs a Tuner and Synchro Summons.' },
      { card: 'Fydraulis Harmonia', why: 'Destroys one of your monsters (no target) when your on-field monster effect activates (Castel, A Bao A Qu).' },
      { card: 'Kewl Tune Track Maker', why: 'Its material trigger returns a card to the hand without targeting.' },
      { card: 'Effect Veiler', why: 'Negates your Castel or Absolute Dragon during your Main Phase.' },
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
          step(1, 'Elfnote Lucina Special Summons itself to the center zone (its own procedure).', ['inherentSummon', 'ssFromHand'], false, { card: 'Elfnote Lucina', ssCount: 1, answers: [SUMMON_TRAPS] }),
          step(2, 'Lucina (Main Phase): add Elfnote Regina.', ['monsterEffectOnField', 'search'], true, {
            card: 'Elfnote Lucina',
            answers: [ASH_SEARCH, IMPERM, DROLL, BAGOOSKA],
            note: 'Ghost Ogre destroying Lucina does not stop the search. Droll cannot stop it (first add of the turn).',
          }),
          step(3, 'Elfnote Regina (hand, Quick Effect): send Lucina (cost), Special Summon itself to the center.', ['handEffect', 'ssFromHand'], true, { card: 'Elfnote Regina', ssCount: 2, answers: [] }),
          step(4, 'Regina trigger: Special Summon Elfnote Tinia from the Deck.', ['monsterEffectOnField', 'ssFromDeck'], true, {
            card: 'Elfnote Regina',
            ssCount: 3,
            answers: [ASH_SSDECK, IMPERM, BAGOOSKA],
            ifStopped: 'Without a 2nd engine card: Regina alone plus hand traps.',
            note: 'Their biggest choke point. Destroying Regina does not stop it.',
          }),
          step(5, 'Tinia: place Elfnotes: Welcome Home face-up from the Deck (not an activation, not a search).', ['monsterEffectOnField', 'placeFromDeck'], true, { card: 'Elfnote Tinia', answers: [IMPERM, BAGOOSKA] }),
          step(6, 'Welcome Home effect: send a monster from hand (cost), Special Summon Elfnote Power Patron from the Deck in Defense.', ['faceUpSpellTrapEffect', 'ssFromDeck'], true, {
            card: 'Elfnotes: Welcome Home',
            ssCount: 4,
            answers: [ASH_SSDECK],
            note: 'An effect of a face-up Spell, not a card activation: Ash Blossom answers the Special Summon from the Deck.',
          }),
          step(7, 'EPP Quick Effect: target the center Regina, Level +3, then Synchro Summon Elfnote June Pride into the center.', ['monsterEffectOnField', 'synchroSummon', 'extraDeckSummon'], true, {
            card: 'Elfnote Power Patron',
            ssCount: 5,
            answers: [IMPERM, BAGOOSKA, a('Bottomless Trap Hole', 'June Pride (3100) after its Synchro Summon, unless Welcome Home protects the center')],
          }),
          step(8, 'Triggers: EPP (GY) adds Elfnote Fortuna; Regina (GY) adds itself.', ['gyEffect', 'search', 'addFromGy'], true, { answers: [ASH_SEARCH, DROLL, CROW] }),
          step(9, 'June Pride Quick Effect: return itself to the Extra Deck, Special Summon Fortuna (hand) to the center, EPP #2 (Deck), Lucina (GY).', ['monsterEffectOnField', 'ssFromHand', 'ssFromDeck', 'ssFromGy'], true, {
            card: 'Elfnote June Pride',
            ssCount: 8,
            answers: [ASH_SSDECK, IMPERM, BAGOOSKA, CROW],
            note: 'Welcome Home makes the center monster indestructible, not un-negatable.',
          }),
          step(10, 'Fortuna: place Elfnotes: Rhapsodia of Madness face-up from the Deck.', ['monsterEffectOnField', 'placeFromDeck'], true, { card: 'Elfnote Fortuna', answers: [IMPERM, BAGOOSKA] }),
          step(11, 'Synchro Summon Elfnote Seraphim Strelitzia (EPP #2 + Tinia).', ['synchroSummon', 'inherentSummon'], false, { card: 'Elfnote Seraphim Strelitzia', ssCount: 9, answers: [SUMMON_TRAPS] }),
          step(12, 'Strelitzia Quick Effect: Special Summon EPP #1 from the GY.', ['monsterEffectOnField', 'ssFromGy'], true, { card: 'Elfnote Seraphim Strelitzia', ssCount: 10, answers: [BAGOOSKA, CROW] }),
          step(13, 'Synchro Summon Crystal Wing Synchro Dragon (EPP #1 + Strelitzia).', ['synchroSummon', 'inherentSummon'], false, { card: 'Crystal Wing Synchro Dragon', ssCount: 11, answers: [SUMMON_TRAPS] }),
        ],
        endBoard: {
          monsters: ['Elfnote Fortuna', 'Elfnote Lucina', 'Crystal Wing Synchro Dragon'],
          spellTraps: ['Elfnotes: Welcome Home', 'Elfnotes: Rhapsodia of Madness'],
          handAfter: 'Regina + 3 hand traps.',
          interruptions: [
            'Crystal Wing Synchro Dragon: negate another monster\'s effect activation and destroy it (soft OPT).',
            'Lucina (your turn): switch with the center, bounce 1 of your Level 6 or lower monsters (your Level 4 Normal Monsters, Castel or Bagooska).',
            'Fortuna (your turn): switch with the center, bounce 1 face-up Spell/Trap (Lordly Lode, Call of the Haunted).',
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
            card: 'Elfnote Regina', ssCount: 1, answers: [],
            note: 'Rules correction to the map: Regina is Level 6, so she cannot be Normal Summoned on an empty field (that needs a Tribute). "Regina alone" needs a second Elfnote card as the cost of her hand Quick Effect.',
          }),
          step(2, 'Regina trigger: Special Summon Tinia from the Deck.', ['monsterEffectOnField', 'ssFromDeck'], true, { card: 'Elfnote Regina', ssCount: 2, answers: [ASH_SSDECK, IMPERM, BAGOOSKA] }),
          step(3, 'Tinia places Welcome Home.', ['monsterEffectOnField', 'placeFromDeck'], true, { card: 'Elfnote Tinia', answers: [IMPERM, BAGOOSKA] }),
          step(4, 'Welcome Home: send a non-FIRE monster from hand (cost), Special Summon EPP from the Deck.', ['faceUpSpellTrapEffect', 'ssFromDeck'], true, { card: 'Elfnotes: Welcome Home', ssCount: 3, answers: [ASH_SSDECK] }),
          step(5, 'EPP: Regina Level 9, Synchro Summon June Pride to the center.', ['monsterEffectOnField', 'synchroSummon'], true, { card: 'Elfnote Power Patron', ssCount: 4, answers: [IMPERM, BAGOOSKA, SUMMON_TRAPS] }),
          step(6, 'Triggers: EPP searches Lucina; Regina adds itself.', ['gyEffect', 'search', 'addFromGy'], true, { answers: [ASH_SEARCH, DROLL, CROW] }),
          step(7, 'June Pride: return itself, Special Summon Lucina (hand) to the center, Fortuna (Deck), EPP (GY).', ['monsterEffectOnField', 'ssFromHand', 'ssFromDeck', 'ssFromGy'], true, { card: 'Elfnote June Pride', ssCount: 7, answers: [ASH_SSDECK, IMPERM, BAGOOSKA] }),
          step(8, 'Lucina adds EPP #2; Fortuna places Rhapsodia.', ['monsterEffectOnField', 'search', 'placeFromDeck'], true, { answers: [ASH_SEARCH, DROLL, BAGOOSKA] }),
          step(9, 'Synchro Strelitzia; Strelitzia revives EPP; Synchro Crystal Wing.', ['synchroSummon', 'inherentSummon', 'monsterEffectOnField', 'ssFromGy'], false, { ssCount: 10, answers: [BAGOOSKA, SUMMON_TRAPS] }),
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
          step(1, '(Optional) Vidolium in the Pendulum Zone destroys itself → face-up in the Extra Deck → adds Prohibited Power Patron Portal - Terminus → Terminus sends a Power Patron and adds Medius.', ['spellActivation', 'search', 'sendFromDeck'], true, { answers: [ASH_SEARCH, DROLL] }),
          step(2, 'Normal Summon Medius the Pure; trigger: Special Summon EPP from the Deck.', ['normalSummon', 'monsterEffectOnField', 'ssFromDeck'], true, { card: 'Medius the Pure', ssCount: 1, answers: [ASH_SSDECK, IMPERM, BAGOOSKA] }),
          step(3, 'Synchro Summon T.G. Hyper Librarian (EPP + Medius); EPP (GY) adds Lucina.', ['synchroSummon', 'inherentSummon', 'gyEffect', 'search'], false, { ssCount: 2, answers: [ASH_SEARCH, DROLL, SUMMON_TRAPS] }),
          step(4, 'Lucina to the center, adds Regina; Regina (cost Lucina) to the center, Special Summons Tinia; Tinia places Welcome Home; Welcome Home (cost Tinia) summons EPP #2.', ['inherentSummon', 'monsterEffectOnField', 'search', 'handEffect', 'ssFromDeck', 'placeFromDeck', 'faceUpSpellTrapEffect'], true, {
            ssCount: 6,
            answers: [ASH_SSDECK, DROLL, BAGOOSKA],
          }),
          step(5, 'EPP #2 → June Pride (Librarian draws; Regina adds itself); Medius revives itself from the GY; June Pride summons Regina, Fortuna (Deck) to the center, EPP #1 (GY).', ['monsterEffectOnField', 'synchroSummon', 'gyEffect', 'ssFromGy', 'ssFromDeck', 'draw'], true, {
            ssCount: 11,
            answers: [IMPERM, BAGOOSKA, CROW],
          }),
          step(6, 'Fortuna places Rhapsodia; Synchro Strelitzia → revive EPP #2 → Synchro Crystal Wing → Synchro Chaos Angel (Fortuna + Medius) into the center. Librarian draws on each Synchro.', ['placeFromDeck', 'synchroSummon', 'inherentSummon', 'ssFromGy', 'draw'], false, {
            ssCount: 15,
            answers: [BAGOOSKA, SUMMON_TRAPS],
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
        answers: [ASH_SSDECK, IMPERM, BAGOOSKA],
        note: 'Only 1 Junoldo in the deck. Junora\'s negate turns off your Lordly Lode and Bagooska.',
      }),
      step(3, 'Follow-ups: Chaos Angel banishes 1 card (targeted); Black Rose Dragon destroys all cards on Synchro Summon; Rhapsodia negates 1 face-up card; Golden Cloud Beast - Malong bounces 1 face-up card; Ravenous Crocodragon Archethys destroys 1.', ['synchroSummon', 'monsterEffectOnField', 'banish', 'destroy', 'bounce'], true, {
        answers: [BAGOOSKA, SUMMON_TRAPS],
        note: 'Black Rose Dragon\'s destroy-all: flip your Set Traps in response; Eldlich returned from the GY survives (cannot be destroyed by card effects).',
      }),
      step(4, 'Beat down with 2500–3500 ATK Synchros. Lucina/Fortuna bounces only work on your turn, not theirs.', ['attack'], false),
    ],
    chokePoints: [
      { step: 'Regina\'s "summoned to the center → Special Summon from the Deck"', why: 'Their biggest choke point.', answers: [ASH_SSDECK, IMPERM, BAGOOSKA], playThrough: 'Only with EPP or Medius as a 2nd card (40–50%).' },
      { step: 'Lucina\'s search', why: 'First add of Lines 1–2.', answers: [ASH_SEARCH, IMPERM, DROLL, BAGOOSKA], playThrough: '~85% hold another starter.' },
      { step: 'EPP\'s Quick Effect (+3 → June Pride)', why: 'Stops June Pride and its +3 bodies.', answers: [IMPERM, BAGOOSKA], playThrough: 'A negated EPP can still be Synchro Material by procedure (Strelitzia).' },
      { step: 'June Pride\'s return-and-summon-3', why: 'Their reload.', answers: [IMPERM, BAGOOSKA, a('Eldlich the Golden Lord', 'on your turn: send June Pride to the GY (Welcome Home only stops destruction)')], playThrough: 'June Pride stays as a 3100 center body.' },
      { step: 'Welcome Home\'s Deck summon', why: 'Feeds EPP.', answers: [ASH_SSDECK], playThrough: 'Normal Summon a hand EPP instead (Line 1).' },
    ],
    goingFirst: {
      set: ['Infinite Impermanence', 'Bottomless Trap Hole', 'Torrential Tribute', 'Storming Mirror Force', 'Book of Moon'],
      hold: ['Ash Blossom & Joyous Spring', 'Droll & Lock Bird', 'Nibiru, the Primal Being'],
      plan: [
        'Bagooska is at its best here: nearly every Elfnote action is an on-field monster effect (their sensitivity 5/5).',
        'Bottomless Trap Hole Lucina or Regina as they land in the center zone.',
        'Welcome Home protects their center monster from destruction: Torrential and Bottomless miss it. Use Eldlich (send), Drillbeam (banish) or Castel (shuffle).',
        'Hold Nibiru: their lines make 9–15 Special Summons.',
      ],
    },
    goingSecond: {
      handTrapTargets: [
        'Regina\'s Deck Summon to the center (Ash).',
        'Lucina\'s search (Ash), then Droll & Lock Bird.',
        'Power Patron\'s Quick Effect (Infinite Impermanence).',
        'Nibiru after their 5th Summon.',
      ],
      breakers: ['Primite Drillbeam', 'Eldlich the Golden Lord', 'Divine Arsenal AA-ZEUS - Sky Thunder', 'Dark Ruler No More'],
      plan: [
        'Eldlich sends and Drillbeam banishes: both ignore Welcome Home\'s protection of the center.',
        'Battle with an Xyz Monster, then Xyz Summon AA-ZEUS on it in Main Phase 2: its wipe sends their whole field to the GY.',
        'Their Lucina returns your Level 6 or lower monsters to the hand on your turn: lead with Arc Pendulum (Level 7).',
      ],
    },
    saveRemoval: [
      { card: 'Eldlich the Golden Lord', why: 'For the protected center monster (June Pride, Lucina).' },
      { card: 'Primite Drillbeam', why: 'For June Pride or Crystal Wing Synchro Dragon.' },
    ],
    sidePlan: {
      in: [
        { card: 'Nibiru, the Primal Being', count: 1, why: 'Their lines make 9–15 Special Summons.' },
        { card: 'Mulcharmy Fuwalos', count: 1, why: 'Going second: a draw for every Special Summon from their Deck or Extra Deck.' },
        { card: 'Mulcharmy Purulia', count: 1, why: 'Going second: Lucina and Regina Special Summon themselves from the hand.' },
      ],
      out: [
        { card: 'Magic Cylinder', count: 1, why: 'A grind deck: few big attacks.' },
        { card: 'Ring of Destruction', count: 1, why: 'Their bosses are 2500–3100: it costs you as much LP as them.' },
        { card: 'Call of the Haunted', count: 1, why: 'Slow here.' },
      ],
      notes: 'Mulcharmys only work while you control no cards: side them in when you go second.',
    },
    theirSideIns: [
      { card: 'Solemn Warning', count: 3, threat: 'Negates your Summons and your activations that Special Summon (Lordly Lode\'s declare effect).', answer: 'Lead with the Summon you need least; Normal Monsters are cheap.' },
      { card: 'Solemn Judgment', count: 1, threat: 'Negates a Summon or a Spell/Trap activation.', answer: 'Bait it.' },
      { card: "Harpie's Feather Duster", count: 1, threat: 'Destroys all your Spells/Traps.', answer: 'Chain what you can.' },
      { card: 'Illusion Gate', count: 1, threat: 'Pay half their LP: destroy all your monsters, then take a monster from your GY.', answer: 'Do not overcommit monsters.' },
      { card: 'Pot of Sloth', count: 3, threat: 'Draws 1 per card you control: a Set-heavy board feeds it.', answer: 'Set only what you will use.' },
      { card: 'Santa Claws', count: 2, threat: 'Tributes 1 of your monsters to Special Summon itself to your field.', answer: 'Mask of Restrict stops it.' },
      { card: 'Triple Tactics Talent', count: 1, threat: 'Needs you to have activated a monster effect during their Main Phase.', answer: 'Your Traps are not monster effects; hand traps are.' },
    ],
    dangerCards: [
      { card: 'Crystal Wing Synchro Dragon', why: 'Negates your monster-effect activations (Castel, Absolute Dragon) and destroys the monster.' },
      { card: 'F.A. Dawn Dragster', why: 'Negates your Spell/Trap Card activations.' },
      { card: 'Elfnote Lucina', why: 'On your turn it returns one of your Level 6 or lower monsters to the hand.' },
      { card: 'Junora the Power Patron of Tuning', why: 'Negates all your face-up cards on its Synchro Summon (Lordly Lode, Bagooska).' },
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
          step(1, '(If opened Engage! or Reinforcement of the Army) Sky Striker Mobilize - Engage!: add Raye (needs an empty Main Monster Zone).', ['spellActivation', 'search'], true, { card: 'Sky Striker Mobilize - Engage!', answers: [ASH_SEARCH, DROLL] }),
          step(2, 'Normal Summon Raye.', ['normalSummon'], false, { card: 'Sky Striker Ace - Raye', answers: [SUMMON_TRAPS] }),
          step(3, 'Raye Quick Effect: Tribute itself (cost), Special Summon Sky Striker Ace = Zero from the Extra Deck to the Extra Monster Zone.', ['monsterEffectOnField', 'tribute', 'ssFromExtra', 'extraDeckSummon'], true, {
            card: 'Sky Striker Ace - Raye',
            ssCount: 1,
            answers: [],
            note: 'Raye is Tributed as a cost: Infinite Impermanence has no target.',
          }),
          step(4, 'Zero trigger: add Engage! (or Lemnisgate!).', ['monsterEffectOnField', 'search'], true, {
            card: 'Sky Striker Ace = Zero',
            answers: [ASH_SEARCH, IMPERM, DROLL, BAGOOSKA],
            note: 'Destroying Zero in response does not stop the search.',
          }),
          step(5, 'Engage!: add Lemnisgate! (or Widow Anchor).', ['spellActivation', 'search'], true, { card: 'Sky Striker Mobilize - Engage!', answers: [ASH_SEARCH, DROLL] }),
          step(6, 'Lemnisgate! (Quick-Play) targeting Raye + Engage! in the GY: shuffle them; Lemnisgate lands in the GY (its GY trigger is now live).', ['quickPlayActivation'], true, {
            card: 'Sky Striker Special Maneuver - Lemnisgate!',
            answers: [],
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
          step(2, 'Linkage! (Quick-Play): send the Set card, Special Summon Sky Striker Ace - Kagari to the Extra Monster Zone.', ['quickPlayActivation', 'ssFromExtra', 'extraDeckSummon'], true, { card: 'Sky Striker Mobilize - Linkage!', ssCount: 1, answers: [] }),
          step(3, 'Kagari trigger: add Linkage! back from the GY.', ['monsterEffectOnField', 'addFromGy'], true, { card: 'Sky Striker Ace - Kagari', answers: [IMPERM, BAGOOSKA, CROW] }),
          step(4, 'Linkage! again: send Kagari, Special Summon Zero.', ['quickPlayActivation', 'ssFromExtra'], true, { card: 'Sky Striker Mobilize - Linkage!', ssCount: 2, answers: [] }),
          step(5, 'Zero adds Engage!; Engage! adds Raye or Lemnisgate! and draws 1 with 3+ Spells in the GY.', ['monsterEffectOnField', 'spellActivation', 'search', 'draw'], true, { answers: [ASH_SEARCH, DROLL] }),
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
          step(1, 'Normal Summon Raye.', ['normalSummon'], false, { card: 'Sky Striker Ace - Raye', answers: [SUMMON_TRAPS] }),
          step(2, 'Roze (hand trigger): Special Summon itself.', ['handEffect', 'ssFromHand'], true, { card: 'Sky Striker Ace - Roze', ssCount: 1, answers: [] }),
          step(3, 'Link Summon Sky Striker Ace - Camellia (Raye + Roze).', ['linkSummon', 'inherentSummon'], false, { card: 'Sky Striker Ace - Camellia', ssCount: 2, answers: [SUMMON_TRAPS] }),
          step(4, 'Camellia: send Lemnisgate! from the Deck to the GY.', ['monsterEffectOnField', 'sendFromDeck'], true, { card: 'Sky Striker Ace - Camellia', answers: [IMPERM, BAGOOSKA, a('Ash Blossom & Joyous Spring', 'negate the send from the Deck')] }),
          step(5, '(With Linkage!) Linkage! sends Camellia, Special Summons Zero with +1000 ATK; Zero searches.', ['quickPlayActivation', 'ssFromExtra', 'search'], true, { ssCount: 3, answers: [DROLL] }),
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
        answers: [ASH_SSDECK],
        note: 'Zero\'s destroy does not target: chain your Set Trap if it is the one they want.',
      }),
      step(2, 'Link Summon Azalea (destroy 1 card, targeted) or Zeke (banish 1 face-up monster, targeted) with Raye + Roze.', ['linkSummon', 'inherentSummon', 'destroy', 'banish'], false, { answers: [SUMMON_TRAPS] }),
      step(3, 'Widow Anchor: negate a face-up Effect Monster and steal it with 3+ Spells in the GY (your Bagooska or Castel).', ['quickPlayActivation', 'negate'], true, { card: 'Sky Striker Mecha - Widow Anchor', answers: [] }),
      step(4, 'The Fallen & The Virtuous, Mystical Space Typhoon, Lemnisgate! bounce, Triple Tactics Talent.', ['quickPlayActivation', 'spellActivation', 'destroy', 'bounce'], true, { answers: [] }),
    ],
    chokePoints: [
      { step: 'Engage! / Reinforcement of the Army search for Raye', why: 'Their only 1-card starts besides Raye in hand.', answers: [ASH_SEARCH, DROLL], playThrough: 'A 2nd starter or Linkage!.' },
      { step: 'Raye\'s Quick Effect → Zero', why: 'No Zero, no Link body.', answers: [], playThrough: 'Linkage! (also from the Extra Deck).' },
      { step: 'Linkage! activation', why: 'Their other route to Zero.', answers: [], playThrough: 'Raye line.' },
      { step: 'Zero\'s Quick Effect on your turn', why: 'Their whole your-turn engine.', answers: [ASH_SSDECK, CROW], playThrough: 'None: Zero is gone as the cost.' },
    ],
    goingFirst: {
      set: ['Infinite Impermanence', 'Bottomless Trap Hole', 'Storming Mirror Force', 'Magic Cylinder', 'Ring of Destruction'],
      hold: ['Ash Blossom & Joyous Spring', 'Droll & Lock Bird'],
      plan: [
        'Their removal is Spells (Zero, Widow Anchor, F&V, MST, Lemnisgate!): expect to lose one Set card a turn and keep the best one for their Battle Phase.',
        'Bottomless Trap Hole or Torrential Tribute the Link Monster (Zero, Kagari, Azalea) right after it is Summoned.',
        'Ash the Engage! / Reinforcement of the Army search, or Zero\'s Summon of Raye and Roze from the Deck.',
        'Bagooska matters less here: most of their plays are Spells.',
      ],
    },
    goingSecond: {
      handTrapTargets: [
        'Engage! / Reinforcement of the Army searching Raye (Ash), then Droll & Lock Bird.',
        'Zero\'s Quick Effect Special Summoning Raye and Roze from the Deck (Ash).',
      ],
      breakers: ['Primite Drillbeam', 'Book of Moon', 'Castel, the Skyblaster Musketeer'],
      plan: [
        'Their board is 1–2 Link Monsters and Set Quick-Play Spells: remove the Link Monster (Drillbeam, Castel), then attack.',
        'Galaxy Cyclone and Mystical Space Typhoon (Side Deck) hit their Set Spells.',
      ],
    },
    saveRemoval: [
      { card: 'Bottomless Trap Hole', why: 'For Sky Striker Ace = Zero (2000) or Azalea as they land.' },
      { card: 'Primite Drillbeam', why: 'For the Link Monster that protects their turn.' },
    ],
    sidePlan: {
      in: [
        { card: 'Galaxy Cyclone', count: 1, why: 'Destroys a Set Spell; later, from the GY, a face-up one.' },
        { card: 'Mystical Space Typhoon', count: 1, why: 'Their engine and removal are Spells.' },
      ],
      out: [
        { card: 'Nibiru, the Primal Being', count: 1, why: 'They Summon 1–3 times a turn.' },
        { card: 'Call of the Haunted', count: 1, why: 'Their Spell removal makes it a liability.' },
      ],
      notes: 'Keep your hand traps: Engage! and Zero are their choke points.',
    },
    theirSideIns: [
      { card: 'Evenly Matched', count: 3, threat: 'At the end of their Battle Phase, you banish down to their card count.', answer: 'You choose what stays: keep Bagooska and your best Set Trap.' },
      { card: 'Solemn Accusation', count: 3, threat: 'Negates your Trap; usable the turn it is Set.', answer: 'Bait it; their Trap activation lets Paleozoic Olenoides out of your GY.' },
      { card: 'Solemn Judgment', count: 1, threat: 'Negates a Summon or a Spell/Trap activation.', answer: 'Bait it.' },
      { card: 'The Winged Dragon of Ra - Sphere Mode', count: 2, threat: 'Tributes 3 of your monsters.', answer: 'Keep 2 or fewer monsters; Mask of Restrict stops it.' },
      { card: 'Pot of Sloth', count: 3, threat: 'Draws 1 per card you control.', answer: 'Set only what you will use.' },
    ],
    dangerCards: [
      { card: 'Sky Striker Mecha - Widow Anchor', why: 'Negates and takes one of your monsters with 3+ Spells in their GY.' },
      { card: 'Sky Striker Ace = Zero', why: 'A non-targeting destroy on your turn.' },
      { card: 'Mystical Space Typhoon', why: 'Targets one of your Set cards: chain it if you can.' },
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
          step(1, 'Normal Summon Aramasa.', ['normalSummon'], false, { card: 'Mitsurugi no Mikoto, Aramasa', answers: [SUMMON_TRAPS] }),
          step(2, 'Aramasa trigger: add Ame no Habakiri no Mitsurugi.', ['monsterEffectOnField', 'search'], true, { card: 'Mitsurugi no Mikoto, Aramasa', answers: [ASH_SEARCH, IMPERM, DROLL, BAGOOSKA] }),
          step(3, 'Reveal Habakiri (once per Duel): Special Summon Mitsurugi no Mikoto, Saji from the Deck, then Tribute Aramasa.', ['handEffect', 'ssFromDeck', 'tribute'], true, { card: 'Ame no Habakiri no Mitsurugi', ssCount: 1, answers: [ASH_SSDECK] }),
          step(4, 'Saji trigger: add Mitsurugi Ritual.', ['monsterEffectOnField', 'search'], true, { card: 'Mitsurugi no Mikoto, Saji', answers: [ASH_SEARCH, IMPERM, DROLL, BAGOOSKA] }),
          step(5, 'Mitsurugi Ritual (effect 2): Ritual Summon Habakiri from the hand by Tributing Ame no Murakumo no Mitsurugi from the Deck.', ['spellActivation', 'ritualSpell', 'ritualSummon'], true, {
            card: 'Mitsurugi Ritual',
            ssCount: 2,
            answers: [],
            note: 'The Ritual Summon happens inside the Spell\'s resolution: negate the Spell, not the summon.',
          }),
          step(6, 'Murakumo "Tributed" trigger (GY): add Mitsurugi Great Purification (or Prayers), then Special Summon itself.', ['gyEffect', 'search', 'ssFromGy'], true, {
            card: 'Ame no Murakumo no Mitsurugi',
            ssCount: 3,
            answers: [ASH_SEARCH, DROLL, CROW],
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
          step(1, 'Pre-Preparation of Rites: add Mitsurugi Mirror + Habakiri.', ['spellActivation', 'search'], true, { card: 'Pre-Preparation of Rites', answers: [ASH_SEARCH, DROLL] }),
          step(2, 'Reveal Habakiri: Special Summon Aramasa from the Deck, Tribute it; Aramasa adds Saji.', ['handEffect', 'ssFromDeck', 'tribute', 'search'], true, { ssCount: 1, answers: [ASH_SSDECK, DROLL] }),
          step(3, 'Normal Summon Saji: add Mitsurugi Ritual.', ['normalSummon', 'monsterEffectOnField', 'search'], true, { card: 'Mitsurugi no Mikoto, Saji', answers: [ASH_SEARCH, DROLL, BAGOOSKA, SUMMON_TRAPS] }),
          step(4, 'Mitsurugi Ritual (effect 2): Habakiri from hand, Tributing Murakumo from the Deck.', ['spellActivation', 'ritualSpell', 'ritualSummon'], true, { card: 'Mitsurugi Ritual', ssCount: 2, answers: [] }),
          step(5, 'Murakumo trigger: add Great Purification (or Prayers), Special Summon itself.', ['gyEffect', 'search', 'ssFromGy'], true, { card: 'Ame no Murakumo no Mitsurugi', ssCount: 3, answers: [ASH_SEARCH, DROLL, CROW] }),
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
          step(1, 'Normal Summon Aramasa: add Habakiri. Reveal Habakiri: Saji from the Deck, Tribute Aramasa; Saji adds Prayers.', ['normalSummon', 'search', 'handEffect', 'ssFromDeck'], true, { ssCount: 1, answers: [ASH_SEARCH, DROLL] }),
          step(2, 'Pre-Preparation: add Mitsurugi Mirror + Futsu no Mitama no Mitsurugi.', ['spellActivation', 'search'], true, { card: 'Pre-Preparation of Rites', answers: [ASH_SEARCH, DROLL] }),
          step(3, 'Mirror: Ritual Summon Habakiri from hand by Tributing Futsu from hand; Futsu adds Mitsurugi Ritual and Special Summons itself.', ['spellActivation', 'ritualSpell', 'ritualSummon', 'gyEffect', 'search', 'ssFromGy'], true, { card: 'Mitsurugi Mirror', ssCount: 3, answers: [] }),
          step(4, 'Mitsurugi Ritual (effect 1): Ritual Summon Murakumo from the Deck by Tributing Habakiri; Habakiri adds Great Purification and Special Summons itself.', ['spellActivation', 'ritualSpell', 'ritualSummon', 'ssFromDeck', 'gyEffect', 'search'], true, { card: 'Mitsurugi Ritual', ssCount: 5, answers: [ASH_SSDECK] }),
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
        answers: [BAGOOSKA, SUMMON_TRAPS],
        note: 'Eldlich returned from the GY survives the wipe (cannot be destroyed by card effects). Wousu\'s Tribute is not destruction; Mask of Restrict stops it.',
      }),
      step(3, 'Super Polymerization (discard 1): fuse your monsters away; nobody can respond.', ['quickPlayActivation', 'fusionSummon', 'unrespondable'], false, { card: 'Super Polymerization' }),
      step(4, 'Extra Deck breakers: Evilswarm Exciton Knight (destroy all other cards), Sky Striker Ace - Azalea, S:P Little Knight, Dyna Mondo, a Rank 12 that bounces a monster.', ['xyzSummon', 'linkSummon', 'destroy', 'banish'], true, { answers: [SUMMON_TRAPS] }),
      step(5, 'Beat down: Murakumo 3200, Habakiri 2400, Futsu/Wousu 2000; Habakiri\'s −800 aura.', ['attack'], false),
    ],
    chokePoints: [
      { step: 'Level 4 searcher trigger (Aramasa → Habakiri; Saji → Ritual Spell)', why: '~90% of their actions add from the Deck.', answers: [ASH_SEARCH, IMPERM, DROLL, BAGOOSKA], playThrough: '~60% hold a 2nd engine card.' },
      { step: 'Habakiri\'s reveal (once per Duel)', why: 'Its loss is permanent.', answers: [ASH_SSDECK], playThrough: 'Habakiri can still be Ritual Summoned later.' },
      { step: 'Search Spells (Pre-Preparation, Ragged Records, Prayers)', why: 'Starters.', answers: [ASH_SEARCH, DROLL], playThrough: 'Another starter.' },
      { step: 'The Ritual Spell', why: 'Summon negation does not work; negate the Spell.', answers: [], playThrough: '2 Mitsurugi Ritual + 2 Mirror.' },
      { step: 'Tributed Ritual trigger (search + self-revive)', why: 'The engine\'s heart.', answers: [ASH_SEARCH, DROLL, CROW, a('Called by the Grave', 'banish the name from their GY in advance')], playThrough: 'Each Ritual name has its own hard OPT.' },
      { step: 'Mitsurugi Great Purification (their only hard negate)', why: 'A Trap Card activation.', answers: [], playThrough: 'Single copy.' },
    ],
    goingFirst: {
      set: ['Infinite Impermanence', 'Bottomless Trap Hole', 'Storming Mirror Force', 'Magic Cylinder', 'Book of Moon'],
      hold: ['Ash Blossom & Joyous Spring', 'Droll & Lock Bird'],
      plan: [
        'About 90% of their actions add from the Deck: Ash the first search, then Droll & Lock Bird.',
        'Murakumo (3200) destroys all your monsters when it is Special Summoned: keep Bagooska\'s Summon for a turn when they have spent their Ritual Spell, or accept the trade.',
        'Their 3 Dominus Impulse can negate Lordly Lode\'s Summon: Normal Summon first when you can.',
        'Bottomless Trap Hole a Ritual monster after it lands (the Summon is part of the Ritual Spell, so answer the monster, not the Spell).',
      ],
    },
    goingSecond: {
      handTrapTargets: ['The Level 4 searcher\'s trigger (Ash).', 'The search Spells (Ash), then Droll & Lock Bird.', 'The Tributed Ritual monster\'s search (Ash).'],
      breakers: ['Primite Drillbeam', 'Book of Moon', 'Dark Ruler No More', 'Eldlich the Golden Lord'],
      plan: [
        'Drillbeam banishes instead of Tributing: their "when Tributed" searches never trigger.',
        'Mask of Restrict (Side Deck) stops their Ritual Spells, Wousu and every Tribute trigger.',
      ],
    },
    saveRemoval: [
      { card: 'Primite Drillbeam', why: 'For Ame no Murakumo no Mitsurugi (3200).' },
      { card: 'Bottomless Trap Hole', why: 'For the Ritual boss after it lands.' },
    ],
    sidePlan: {
      in: [
        { card: 'Mask of Restrict', count: 1, why: 'Neither player can Tribute: their Ritual Spells, Wousu\'s Summon and every "when Tributed" search stop.' },
        { card: 'Swords of Revealing Light', count: 1, why: 'Their win condition is beatdown with 2000–3200 ATK monsters.' },
      ],
      out: [
        { card: 'Nibiru, the Primal Being', count: 1, why: 'They Summon only 3–5 times a turn, and Mask of Restrict would stop it anyway.' },
        { card: 'Torrential Tribute', count: 1, why: 'Murakumo wipes monsters by itself; Torrential rarely gains more than 1-for-1.' },
      ],
      notes: 'Mask of Restrict also stops your Tribute Summons and Nibiru: your deck barely uses them.',
    },
    theirSideIns: [
      { card: 'Evenly Matched', count: 3, threat: 'Banish down to their card count at the end of their Battle Phase.', answer: 'You choose what stays.' },
      { card: 'Solemn Accusation', count: 2, threat: 'Negates your Trap activation.', answer: 'Bait it.' },
      { card: 'Dominus Spark', count: 2, threat: 'After you use a hand/GY monster effect (your Ash), banishes one of your monsters.', answer: 'Use Ash when it matters most.' },
      { card: 'Pot of Sloth', count: 1, threat: 'Draws 1 per card you control.', answer: 'Set only what you will use.' },
      { card: 'Triple Tactics Thrust', count: 1, threat: 'Sets a Spell/Trap from their Deck after you activate a monster effect.', answer: 'Your Traps and Spells do not enable it.' },
      { card: 'Artifact Lancea', count: 1, threat: 'Nobody can banish for the rest of your turn: Drillbeam still negates but cannot banish.', answer: 'Keep a destroy or send answer (Eldlich, Torrential) for that turn.' },
    ],
    dangerCards: [
      { card: 'Ame no Murakumo no Mitsurugi', why: 'Destroys all your monsters whenever it is Special Summoned; a soft negate.' },
      { card: 'Mitsurugi Great Purification', why: 'Their hard negate.' },
      { card: 'Mitsurugi no Miko, Wousu', why: 'Tributes one of your monsters to Summon itself (Mask of Restrict stops it).' },
      { card: 'Super Polymerization', why: 'Fuses your monsters away; cannot be responded to.' },
      { card: 'Dominus Impulse', why: '3 in the Main Deck: negates Lordly Lode\'s and Primite Roar\'s Summons from the Deck.' },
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
          step(1, 'Activate Hideout in the Sky, Coulomb (Field Spell).', ['fieldSpellActivation', 'spellActivation'], true, { card: 'Hideout in the Sky, Coulomb', answers: [] }),
          step(2, 'Normal Summon Surge Blitzclique (2300 under Coulomb).', ['normalSummon'], false, { card: 'Surge Blitzclique', answers: [SUMMON_TRAPS] }),
          step(3, 'Coulomb ignition: Special Summon a Mech Beast Token to your field, and if they do, add Emi Blitzclique.', ['faceUpSpellTrapEffect', 'search'], true, {
            card: 'Hideout in the Sky, Coulomb',
            ssCount: 1,
            answers: [ASH_SEARCH, DROLL],
            note: 'An effect of a face-up Field Spell, not a card activation. Ash negates the whole effect (no Token either).',
          }),
          step(4, 'Emi (hand, reveal): target the token, destroy it, Special Summon Emi. Blitzclique lock applies.', ['handEffect', 'destroy', 'ssFromHand'], true, { card: 'Emi Blitzclique', ssCount: 2, answers: [] }),
          step(5, 'Surge (field trigger): add Whisker Blitzclique.', ['monsterEffectOnField', 'search'], true, { card: 'Surge Blitzclique', answers: [ASH_SEARCH, IMPERM, DROLL, BAGOOSKA] }),
          step(6, 'Whisker (hand, Quick Effect): Special Summon itself, destroy up to 1 card (their spent Coulomb); Emi (field trigger) adds Blitzclique Alternator.', ['handEffect', 'ssFromHand', 'destroy', 'monsterEffectOnField', 'search'], true, { card: 'Whisker Blitzclique', ssCount: 3, answers: [DROLL] }),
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
            answers: [],
            note: 'A placement: Ash, Droll and Dominus Purge cannot touch it.',
          }),
          step(2, 'Alternator: shuffle a spare Blitzclique card from hand (cost), add Emi.', ['faceUpSpellTrapEffect', 'search'], true, { card: 'Blitzclique Alternator', answers: [ASH_SEARCH, DROLL] }),
          step(3, 'Emi: destroy the spent Alternator, Special Summon itself; Breakaway returns to hand from the GY.', ['handEffect', 'destroy', 'ssFromHand', 'gyEffect', 'addFromGy'], true, { card: 'Emi Blitzclique', ssCount: 1, answers: [] }),
          step(4, 'Alternator (GY): banish itself, add Coulomb.', ['gyEffect', 'search'], true, { card: 'Blitzclique Alternator', answers: [ASH_SEARCH, DROLL, CROW] }),
          step(5, 'Coulomb: token to your field + add Surge; Surge destroys the token and Special Summons itself; Emi adds Alternator #2.', ['fieldSpellActivation', 'faceUpSpellTrapEffect', 'search', 'handEffect', 'destroy', 'ssFromHand'], true, { ssCount: 3, answers: [DROLL] }),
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
          step(1, 'Normal Summon Surge; Set any Spell/Trap.', ['normalSummon'], false, { answers: [SUMMON_TRAPS] }),
          step(2, 'Grain (hand): destroy their own Set card, Special Summon Grain; Surge adds Emi.', ['handEffect', 'destroy', 'ssFromHand', 'search'], true, { ssCount: 1, answers: [DROLL] }),
          step(3, 'Emi: destroy Surge, Special Summon Emi; Grain adds Coulomb.', ['handEffect', 'destroy', 'ssFromHand', 'search'], true, { ssCount: 2, answers: [DROLL] }),
          step(4, 'Coulomb: token + add Whisker; Whisker Special Summons, destroys the token; Emi adds Alternator.', ['fieldSpellActivation', 'faceUpSpellTrapEffect', 'search', 'handEffect', 'destroy'], true, { ssCount: 4, answers: [DROLL] }),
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
        note: 'Their Dominus Purge answers your Lordly Lode search.',
      }),
      step(2, 'Destruction avalanche: Grain destroys a Spell/Trap from hand (targeted), Surge a monster; field searches; Emi (any card); Whisker (Special Summon up to 3, destroy up to 3, non-targeting); Breakaway; F&V.', ['handEffect', 'destroy', 'ssFromHand', 'search', 'quickPlayActivation'], true, {
        answers: [DROLL],
        note: 'Eldlich returned from the GY cannot be destroyed by card effects, so "destroy it, and if you do, Special Summon" fails on it (no Summon, no search). Your Set cards are exposed: flip them in response.',
      }),
      step(3, 'Pre-lock Extra Deck breakers (before any reveal): a Rank 12 bounce, S:P Little Knight (banish).', ['xyzSummon', 'linkSummon', 'bounce', 'banish'], true, { answers: [SUMMON_TRAPS] }),
    ],
    chokePoints: [
      { step: 'Coulomb\'s search (Line 1)', why: 'The first add of the turn.', answers: [ASH_SEARCH, DROLL], playThrough: 'Breakaway, Grain + Set card, or Called by the Grave (~40% of Coulomb hands).' },
      { step: 'First Blitzclique destruction (hand reveal)', why: 'No summon, no search triggers; Whisker stays dead in hand.', answers: [], playThrough: 'Multiple reveal names.' },
      { step: 'Field-half searches', why: 'Each is a card of the chain.', answers: [ASH_SEARCH, IMPERM, DROLL, BAGOOSKA], playThrough: 'Other on-field triggers.' },
      { step: 'Breakaway activation', why: 'Line 2 does not start.', answers: [], playThrough: 'Coulomb route.' },
    ],
    goingFirst: {
      set: ['Infinite Impermanence', 'Bottomless Trap Hole', 'Torrential Tribute', 'Storming Mirror Force', 'Book of Moon'],
      hold: ['Ash Blossom & Joyous Spring', 'Droll & Lock Bird'],
      plan: [
        'Every Blitzclique hand effect is "destroy a card, and if you do, Special Summon a Thunder from the hand": a destruction that fails means no Summon. Eldlich\'s GY Summon (cannot be destroyed by card effects) is a strong target for them to miss.',
        'Ash the Coulomb search; Droll after the first add shuts their field-half searches.',
        'Torrential Tribute after they have Summoned 2–3 Thunders from the hand.',
      ],
    },
    goingSecond: {
      handTrapTargets: ['Coulomb\'s search (Ash).', 'Their field-half searches (Droll after the first add).'],
      breakers: ['Primite Drillbeam', 'Dark Ruler No More', 'Book of Moon'],
      plan: [
        'Drillbeam Whisker Blitzclique (their on-board negate) first.',
        'Dark Ruler No More stops Whisker for the turn, but then you cannot win that turn.',
      ],
    },
    saveRemoval: [
      { card: 'Primite Drillbeam', why: 'For Whisker Blitzclique (3000), their only on-board negate.' },
      { card: 'Torrential Tribute', why: 'For a board of 2–3 Thunders.' },
    ],
    sidePlan: {
      in: [
        { card: 'Mulcharmy Purulia', count: 1, why: 'Going second: they Special Summon from the hand all turn long.' },
        { card: 'Effect Veiler', count: 1, why: 'Their Main Phase: negate Whisker or a field-half searcher.' },
      ],
      out: [
        { card: 'Ring of Destruction', count: 1, why: 'A grind deck; their monsters are 1500–3000.' },
        { card: 'Call of the Haunted', count: 1, why: 'Their destroy effects hit it and its monster.' },
      ],
      notes: 'Their Thunder King Rai-Oh (side) stops adds from the Deck for both players: your Lordly Lode search too.',
    },
    theirSideIns: [
      { card: 'Lava Golem', count: 2, threat: 'Tributes 2 of your monsters.', answer: 'Mask of Restrict stops it.' },
      { card: 'Pot of Sloth', count: 2, threat: 'Draws 1 per card you control.', answer: 'Set only what you will use.' },
      { card: 'Solemn Accusation', count: 2, threat: 'Negates your Trap.', answer: 'Bait it.' },
      { card: 'Blitzclique Return Stroke', count: 1, threat: 'Their Blitzclique monsters cannot be destroyed by your effects; it negates a Spell effect (your Drillbeam).', answer: 'Eldlich sends, Castel shuffles: neither destroys.' },
      { card: 'Fydraulis Harmonia', count: 3, threat: 'Destroys a monster when your on-field monster effect activates.', answer: 'Your Traps and Spells do not trigger it.' },
      { card: "Harpie's Feather Duster", threat: 'Destroys all your Spells/Traps (50% of lists).', answer: 'Chain what you can.' },
      { card: 'Thunder King Rai-Oh', threat: 'No one can add cards from the Deck (71% of lists).', answer: 'Drillbeam, Book of Moon or battle: 1900 ATK.' },
    ],
    dangerCards: [
      { card: 'Whisker Blitzclique', why: 'Negates your monster effects activated on the field or in the GY.' },
      { card: 'Blitzclique - Breakaway', why: 'Destroys any card (targeted), again and again.' },
      { card: 'The Fallen & The Virtuous', why: '3 copies: destroy a face-up card.' },
      { card: 'Dominus Purge', why: '3 in the Main Deck: negates your Lordly Lode search.' },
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
            answers: [SUMMON_TRAPS],
            note: 'Opening version: a Quick-Play Spell that Special Summons Aluber from the Deck (Ash Blossom negates it).',
          }),
          step(2, 'Aluber trigger: add Branded Fusion.', ['monsterEffectOnField', 'search'], true, { card: 'Aluber the Jester of Despia', answers: [ASH_SEARCH, IMPERM, DROLL, BAGOOSKA] }),
          step(3, 'Branded Fusion: Fusion Summon Lubellion the Searing Dragon using Fallen of Albaz from the Deck + Aluber.', ['spellActivation', 'fusionSummon', 'sendFromDeck', 'extraDeckSummon'], true, {
            card: 'Branded Fusion',
            ssCount: 1,
            answers: [ASH_SEND],
          }),
          step(4, 'Lubellion trigger: discard 1 (cost); Fusion Summon Mirrorjade by shuffling Lubellion + Albaz (GY).', ['monsterEffectOnField', 'fusionSummon', 'extraDeckSummon'], true, {
            card: 'Lubellion the Searing Dragon',
            ssCount: 2,
            answers: [IMPERM, BAGOOSKA],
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
          step(1, 'Normal Summon Aluber: add Branded Fusion.', ['normalSummon', 'monsterEffectOnField', 'search'], true, { answers: [ASH_SEARCH, IMPERM, DROLL, BAGOOSKA, SUMMON_TRAPS] }),
          step(2, 'Branded Opening: discard 1, Special Summon Guiding Quem, the Virtuous from the Deck in Defense.', ['quickPlayActivation', 'ssFromDeck'], true, { card: 'Branded Opening', ssCount: 1, answers: [ASH_SSDECK, DROLL] }),
          step(3, 'Quem trigger: send Fallen of the White Dragon from the Deck to the GY.', ['monsterEffectOnField', 'sendFromDeck'], true, { card: 'Guiding Quem, the Virtuous', answers: [IMPERM, BAGOOSKA, a('Ash Blossom & Joyous Spring', 'negate the send from the Deck')] }),
          step(4, 'Branded Fusion → Lubellion; Quem\'s "a card left the Extra Deck" trigger chains with Lubellion\'s trigger.', ['spellActivation', 'fusionSummon', 'monsterEffectOnField'], true, { ssCount: 2, answers: [] }),
          step(5, 'Chain resolves: Quem revives Fallen of the White Dragon from the GY; Lubellion makes Mirrorjade.', ['ssFromGy', 'fusionSummon'], true, { ssCount: 4, answers: [IMPERM, BAGOOSKA, CROW] }),
          step(6, 'Fallen of the White Dragon trigger: Special Summon Incredible Ecclesia, the Virtuous from the Deck.', ['monsterEffectOnField', 'ssFromDeck'], true, { card: 'Fallen of the White Dragon', ssCount: 5, answers: [ASH_SSDECK, IMPERM, BAGOOSKA] }),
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
          step(1, 'Fallen of the White Dragon (hand): send Titaniklad the Ash Dragon from the Extra Deck (cost), Special Summon itself.', ['handEffect', 'ssFromHand'], true, { card: 'Fallen of the White Dragon', ssCount: 1, answers: [] }),
          step(2, 'Its trigger: Special Summon Incredible Ecclesia from the Deck.', ['monsterEffectOnField', 'ssFromDeck'], true, { ssCount: 2, answers: [ASH_SSDECK, IMPERM, BAGOOSKA] }),
          step(3, 'Synchro Summon The Three Champions of Swordsoul: add Blazing Cartesia, the Virtuous.', ['synchroSummon', 'inherentSummon', 'monsterEffectOnField', 'search'], true, { card: 'The Three Champions of Swordsoul', ssCount: 3, answers: [ASH_SEARCH, DROLL, SUMMON_TRAPS] }),
          step(4, 'Blazing Cartesia (hand): Special Summon itself.', ['handEffect', 'ssFromHand'], true, { card: 'Blazing Cartesia, the Virtuous', ssCount: 4, answers: [] }),
          step(5, 'End Phase: Titaniklad (GY) Special Summons Fallen of Albaz from the Deck; Incredible Ecclesia returns to hand.', ['gyEffect', 'ssFromDeck', 'addFromGy'], true, { ssCount: 5, answers: [ASH_SSDECK, CROW] }),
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
      step(3, 'Fallen of Albaz (Normal Summon, or via Incredible Ecclesia/Quem): fuse with 1–2 of your monsters.', ['normalSummon', 'monsterEffectOnField', 'fusionSummon'], true, { card: 'Fallen of Albaz', answers: [IMPERM, BAGOOSKA] }),
      step(4, 'Mirrorjade banish, The Fallen & The Virtuous destroy, Three Champions negate/destroy, Hyperinvoked Aeon banish.', ['monsterEffectOnField', 'banish', 'quickPlayActivation', 'destroy'], true, { answers: [BAGOOSKA] }),
    ],
    chokePoints: [
      { step: 'Aluber\'s search', why: 'Their 1-card line runs through it.', answers: [ASH_SEARCH, IMPERM, DROLL, BAGOOSKA], playThrough: '~60% hold another starter.' },
      { step: 'Branded Fusion', why: '1 copy; no Mirrorjade without it.', answers: [ASH_SEARCH], playThrough: 'Fallen of the White Dragon line, Cartesia, Super Polymerization.' },
      { step: 'Lubellion\'s on-summon Fusion', why: 'The only path to Mirrorjade.', answers: [IMPERM, BAGOOSKA], playThrough: 'None: they keep a 2500 Lubellion that cannot attack.' },
      { step: 'Deck summons (Fallen of the White Dragon, Incredible Ecclesia, Quem)', why: 'A+ becomes A.', answers: [ASH_SSDECK], playThrough: 'Choosing hand/GY does not dodge Ash.' },
      { step: 'Cartesia\'s your-turn Quick Fusion', why: 'Line B\'s whole interaction.', answers: [IMPERM, BAGOOSKA], playThrough: 'None on the field.' },
    ],
    goingFirst: {
      set: ['Infinite Impermanence', 'Bottomless Trap Hole', 'Torrential Tribute', 'Storming Mirror Force', 'Book of Moon'],
      hold: ['Ash Blossom & Joyous Spring', 'Droll & Lock Bird'],
      plan: [
        'Ash Aluber\'s search or Branded Fusion (it sends Fusion Material from the Deck). Droll after the first add.',
        'Bottomless Trap Hole their Fusion bosses (2500–3800 ATK) as they land.',
        'Super Polymerization can fuse your Bagooska away and cannot be responded to: answer the Fusion Monster afterwards.',
      ],
    },
    goingSecond: {
      handTrapTargets: ['Aluber\'s search (Ash).', 'Branded Fusion (Ash: it sends from the Deck).', 'Their Deck Summons (Fallen of the White Dragon, Incredible Ecclesia, Quem: Ash).'],
      breakers: ['Primite Drillbeam', 'Eldlich the Golden Lord', 'Castel, the Skyblaster Musketeer', 'Dark Ruler No More'],
      plan: [
        'Mirrorjade punishes removal with an End Phase wipe when it leaves the field by your card: Castel shuffles it into the Extra Deck, which still counts. Remove it on a turn when you can afford it.',
        'Drillbeam banishes: their GY recursion does not get it back.',
      ],
    },
    saveRemoval: [
      { card: 'Primite Drillbeam', why: 'For Mirrorjade or Albion.' },
      { card: 'Bottomless Trap Hole', why: 'For their first Fusion boss.' },
    ],
    sidePlan: {
      in: [
        { card: 'D.D. Crow', count: 1, why: 'Their End Phase GY triggers (Albion, Titaniklad, Cartesia) and Quem/Kitt revivals.' },
        { card: 'Mulcharmy Fuwalos', count: 1, why: 'Going second: their lines Special Summon from the Deck and Extra Deck 2–5 times.' },
      ],
      out: [
        { card: 'Nibiru, the Primal Being', count: 1, why: 'They rarely reach 5 Summons.' },
        { card: 'Magic Cylinder', count: 1, why: 'A grind deck without a big Battle Phase.' },
      ],
      notes: 'Their Mistaken Arrest (side) stops adds from the Deck until the end of their next turn: Lordly Lode\'s search too.',
    },
    theirSideIns: [
      { card: 'Mistaken Arrest', count: 3, threat: 'No adds from the Deck until the end of their next turn: your Lordly Lode search.', answer: 'Lode still Summons from the Deck and gives its ATK bonus.' },
      { card: 'Evenly Matched', count: 2, threat: 'Banish down to their card count.', answer: 'You choose what stays.' },
      { card: 'Forbidden Droplet', count: 3, threat: 'Halves and negates your monsters; you cannot respond with cards of the same types as the ones they sent.', answer: 'Normal Monsters have no effects to negate.' },
      { card: 'Ghost Ogre & Snow Rabbit', count: 2, threat: 'Destroys your face-up card that activates (Lordly Lode).', answer: 'Lead with the Summon you need least.' },
      { card: 'Infinite Impermanence', count: 2, threat: 'Negates your Castel or Absolute Dragon.', answer: 'Your Normal Monsters have nothing to negate.' },
      { card: 'Solemn Judgment', count: 1, threat: 'Negates your Summon or Spell/Trap.', answer: 'Bait it.' },
    ],
    dangerCards: [
      { card: 'Mirrorjade the Iceblade Dragon', why: 'A non-targeting banish each turn; End Phase wipe if your card removes it.' },
      { card: 'Super Polymerization', why: '3 copies: fuses your monsters; cannot be responded to.' },
      { card: 'Branded Retribution', why: 'Negates your activations that Special Summon (Lordly Lode\'s declare effect).' },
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
          step(1, 'Sacred Spirit Sword Aiwass (Normal Spell): Special Summon Aiwass, Divine Spirit of the Law from the Deck.', ['spellActivation', 'ssFromDeck'], true, { card: 'Sacred Spirit Sword Aiwass', ssCount: 1, answers: [ASH_SSDECK] }),
          step(2, 'Aiwass (field): banish itself (cost), add Aleister the Reminiscent; then Normal Summon Reminiscent (granted extra Normal Summon).', ['monsterEffectOnField', 'banish', 'search', 'normalSummon'], true, {
            card: 'Aiwass, Divine Spirit of the Law',
            answers: [ASH_SEARCH, DROLL],
            note: 'Aiwass is gone as the cost: Infinite Impermanence and Veiler cannot target it. An Ash here kills the combo.',
          }),
          step(3, 'Reminiscent trigger: banish Invoked Oceanus from the Extra Deck (cost), add Invocation - "Sword".', ['monsterEffectOnField', 'search'], true, { card: 'Aleister the Reminiscent', answers: [ASH_SEARCH, IMPERM, DROLL, BAGOOSKA] }),
          step(4, 'Invocation - "Sword" (Quick-Play): Reminiscent + banished Aiwass → Invoked Sorath.', ['quickPlayActivation', 'fusionSummon', 'extraDeckSummon'], true, { card: 'Invocation - "Sword"', ssCount: 2, answers: [] }),
          step(5, 'Sword (GY): shuffle it into the Deck, add Reminiscent from the GY.', ['gyEffect', 'addFromGy'], true, { answers: [CROW] }),
          step(6, 'Reminiscent (hand): target Sorath, Special Summon itself.', ['handEffect', 'ssFromHand'], true, { card: 'Aleister the Reminiscent', ssCount: 3, answers: [] }),
          step(7, 'Link Summon Aleister the Invoker of Madness (Sorath + Reminiscent).', ['linkSummon', 'inherentSummon'], false, { card: 'Aleister the Invoker of Madness', ssCount: 4, answers: [SUMMON_TRAPS] }),
          step(8, 'Aiwass (GY): Special Summon itself (a face-up Fusion went to the GY).', ['gyEffect', 'ssFromGy'], true, { card: 'Aiwass, Divine Spirit of the Law', ssCount: 5, answers: [CROW] }),
          step(9, 'Sorath (GY): banish Sorath + Reminiscent as material → Invoked Baybarron; Madness (discard) adds Invocation; Baybarron adds Virakam.', ['gyEffect', 'fusionSummon', 'banish', 'search'], true, { ssCount: 6, answers: [ASH_SEARCH, DROLL, CROW] }),
          step(10, 'Virakam, the Divine Spirit of Artifice Special Summons itself; its trigger Sets Invocation - "Sword" from the Deck.', ['handEffect', 'ssFromHand', 'monsterEffectOnField', 'setFromDeck'], true, { card: 'Virakam, the Divine Spirit of Artifice', ssCount: 7, answers: [IMPERM, BAGOOSKA] }),
          step(11, 'Invocation: Madness + Virakam → Invoked Mechaba.', ['spellActivation', 'fusionSummon'], true, { card: 'Invocation', ssCount: 8, answers: [] }),
          step(12, 'Link Summon S:P Little Knight (Aiwass + Baybarron).', ['linkSummon', 'inherentSummon'], false, { card: 'S:P Little Knight', ssCount: 9, answers: [SUMMON_TRAPS] }),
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
            answers: [ASH_SEARCH, DROLL],
          }),
          step(2, 'Line A steps 1–12 (their Fusion card activations can no longer be negated; negating the EFFECT still works, QA 23472).', ['spellActivation', 'fusionSummon', 'search'], true, {
            ssCount: 9,
            answers: [ASH_SEARCH, DROLL],
          }),
          step(3, 'Normal Summon Aleister the Invoker: add Invocation #2.', ['normalSummon', 'monsterEffectOnField', 'search'], true, { answers: [ASH_SEARCH, DROLL, SUMMON_TRAPS] }),
          step(4, 'Invocation #2: Aleister the Invoker + Baybarron (GY) → Invoked Augoeides (destroys 1 of your monsters when you Special Summon).', ['spellActivation', 'fusionSummon'], true, { ssCount: 10, answers: [] }),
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
          step(1, 'Normal Summon Aleister the Invoker: add Invocation.', ['normalSummon', 'monsterEffectOnField', 'search'], true, { answers: [ASH_SEARCH, DROLL, BAGOOSKA, SUMMON_TRAPS] }),
          step(2, 'Reminiscent (hand) targets Aleister the Invoker and Special Summons itself; its trigger banishes Sorath from the Extra Deck, adds Sword.', ['handEffect', 'ssFromHand', 'search'], true, { ssCount: 1, answers: [ASH_SEARCH, DROLL] }),
          step(3, 'Sword: Aleister the Invoker + banished Sorath → Mechaba.', ['quickPlayActivation', 'fusionSummon'], true, { ssCount: 2, answers: [] }),
          step(4, 'Invocation: Reminiscent + Sorath (GY) → Baybarron; Baybarron adds Virakam; Virakam Special Summons itself and Sets Sword #2.', ['spellActivation', 'fusionSummon', 'search', 'setFromDeck'], true, { ssCount: 4, answers: [ASH_SEARCH, DROLL] }),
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
        answers: [SUMMON_TRAPS, BAGOOSKA],
        note: 'Aeon\'s on-summon banish is a separate trigger: Meltdown does not protect it.',
      }),
      step(4, 'Baybarron (GY) shrinks your monsters by a Fusion\'s ATK; Oceanus (GY) grants a direct attack: OTK.', ['gyEffect', 'attack'], true),
    ],
    chokePoints: [
      { step: 'Sacred Spirit Sword Aiwass activation', why: 'Their main starter.', answers: [ASH_SSDECK], playThrough: 'A 2nd starter (72%).' },
      { step: 'Aiwass\'s search', why: 'Aiwass is already banished as the cost: stopping the search costs them the starter.', answers: [ASH_SEARCH, DROLL], playThrough: 'Only with a 2nd starter.' },
      { step: 'Reminiscent\'s search', why: 'The 2nd add.', answers: [ASH_SEARCH, IMPERM, DROLL, BAGOOSKA], playThrough: 'A natural Sword/Invocation/Super Poly (~62%).' },
      { step: 'The first Fusion (Sword)', why: 'Everything after needs it.', answers: [], playThrough: 'Magical Meltdown makes their Fusion activations unnegatable.' },
      { step: 'Sorath\'s GY Fusion / Aiwass\'s revive', why: 'Without Baybarron there is no Invocation, no Virakam, no Set Sword.', answers: [CROW], playThrough: 'Poorly.' },
    ],
    goingFirst: {
      set: ['Infinite Impermanence', 'Bottomless Trap Hole', 'Torrential Tribute', 'Storming Mirror Force', 'Book of Moon'],
      hold: ['Ash Blossom & Joyous Spring', 'Droll & Lock Bird'],
      plan: [
        'Ash Aiwass\'s search: Aiwass is already banished as the cost, so they lose their starter.',
        'Bottomless Trap Hole their Fusion bosses (Aeon 3800, Elysium 3200, Mechaba) as they land; Magical Meltdown does not protect the monster once it is on the field.',
        'Your deck is mostly DARK and EARTH: Invoked Elysium banishes every monster sharing an Attribute with the one it targets.',
      ],
    },
    goingSecond: {
      handTrapTargets: ['Aiwass\'s search (Ash).', 'Aleister the Reminiscent\'s search (Ash), then Droll & Lock Bird.', 'Invoked Mechaba\'s negate needs a matching card type in their hand.'],
      breakers: ['Primite Drillbeam', 'Book of Moon', 'Dark Ruler No More', 'Castel, the Skyblaster Musketeer'],
      plan: [
        'Drillbeam Invoked Mechaba (their omni-negate) first.',
        'Castel shuffles a Fusion Monster back into the Extra Deck.',
      ],
    },
    saveRemoval: [
      { card: 'Primite Drillbeam', why: 'For Invoked Mechaba or Hyperinvoked Aeon.' },
      { card: 'Bottomless Trap Hole', why: 'For their first Fusion boss.' },
    ],
    sidePlan: {
      in: [
        { card: 'D.D. Crow', count: 1, why: 'Aiwass revives from the GY and Sorath Fusion Summons from the GY.' },
        { card: 'Mulcharmy Fuwalos', count: 1, why: 'Going second: 5–6 Special Summons from the Extra Deck per line.' },
      ],
      out: [
        { card: 'Ring of Destruction', count: 1, why: 'Their bosses (3000–3800 ATK) burn you as much as them.' },
        { card: 'Call of the Haunted', count: 1, why: 'Their banish effects make it slow value.' },
      ],
      notes: 'Keep your hand traps: their lines are one-card searches.',
    },
    theirSideIns: [
      { card: "Harpie's Feather Duster", count: 1, threat: 'Destroys all your Spells/Traps.', answer: 'Chain what you can.' },
      { card: 'Pot of Sloth', count: 3, threat: 'Draws 1 per card you control.', answer: 'Set only what you will use.' },
      { card: 'Ghost Ogre & Snow Rabbit', count: 3, threat: 'Destroys your face-up card that activates (Lordly Lode).', answer: 'Lead with the Summon you need least.' },
      { card: 'Gamma Summon', count: 1, threat: 'A Trap that Special Summons an Invoked from the Extra Deck, ignoring its conditions.', answer: 'Bottomless Trap Hole after it lands.' },
      { card: 'Dimensional Fissure', count: 2, threat: 'Monsters sent to the GY are banished instead: your Normal Monsters no longer feed Lordly Lode\'s bonus, Eldlich never reaches the GY.', answer: 'Galaxy Cyclone or Mystical Space Typhoon (Side Deck).' },
      { card: 'Triple Tactics Talent', count: 1, threat: 'Needs you to activate a monster effect in their Main Phase.', answer: 'Your Traps do not enable it.' },
    ],
    dangerCards: [
      { card: 'Hyperinvoked Aeon', why: 'Banishes 2–3 of your cards, face-down Set cards included.' },
      { card: 'Invoked Mechaba', why: 'Negate and banish (needs a matching card type in their hand).' },
      { card: 'Super Polymerization', why: '3 copies: fuses your monsters; cannot be responded to.' },
      { card: 'Magical Meltdown', why: 'The activations of their Fusion cards cannot be negated.' },
      { card: 'Invoked Elysium', why: 'Banishes all your monsters sharing an Attribute.' },
    ],
    sources: [metaMap('M8_map.md (all sections + verifier corrections)'), research('meta_field.json field[7]'), qa('23472', 'red-team S2_notes_real.md'), faq('20555', 'red-team S1_rt_a.md')],
  },
];

/**
 * "Your setup" boards for the Matchup Lab: the going-first core board (Bagooska in Defense Position, Lordly Lode
 * face-up) with the four cards each matchup's plan Sets first and the hand traps it holds. Practice their real turn on it
 * (src/puzzles/board.ts `setupSide` turns it into an engine side; src/puzzles/matchups.test.ts plays M1–M3 against it).
 */
export interface MatchupSetup { title: string; desc: string; you: PlayerSetup }
const setupFor = (m: MatchupEntry): MatchupSetup => {
  const sets = m.goingFirst.set.slice(0, 4);
  return {
    title: `Your board vs ${m.name}`,
    desc: `Bagooska in Defense Position (Gil Garth + Gemini Elf), Primite Lordly Lode face-up; ${sets.join(', ')} Set; ${m.goingFirst.hold.join(', ')} in hand.`,
    you: {
      lp: 8000,
      hand: [...m.goingFirst.hold],
      monsters: [{ card: 'Number 41: Bagooska the Terribly Tired Tapir', zone: 'M3', position: 'def', summonedBy: 'xyz', materials: ['Gil Garth', 'Gemini Elf'] }],
      spellTraps: [
        { card: 'Primite Lordly Lode', zone: 'S1', faceUp: true },
        ...sets.map((card, i) => ({ card, zone: (['S2', 'S3', 'S4', 'S5'] as const)[i], faceUp: false })),
      ],
    },
  };
};
export const MATCHUP_SETUPS = Object.fromEntries(MATCHUPS.map((m) => [m.id, setupFor(m)])) as Record<MatchupEntry['id'], MatchupSetup>;

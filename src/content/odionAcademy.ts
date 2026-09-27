// Odion Academy: the deck, card by card, then stage by stage.
// Deck = /Users/noot/ygo-meta-breaker/work/redteam/ODION_real.json (Main 40 / Extra 15 / Side 15)
// plus the optional upgrades named in docs/ODION_PLAN.md §2.
import type { AcademyStage, OdionCardEntry } from './types';
import { cardText, digest, faq, guide, metaMap, qa, rulebook } from './sources';

// =============================================================================================
// Meet the cards
// =============================================================================================

export const ODION_CARDS: OdionCardEntry[] = [
  // ------------------------------------------------------------------------------ Main Deck
  {
    name: 'Treasures of the Kings',
    section: 'main',
    copies: 3,
    roles: ['engine', 'starter', 'searcher'],
    role: 'Your best opener: Sets an Apophis Trap, becomes "Temple of the Kings", and searches The Man with the Mark.',
    wants: 'To be activated early in Main Phase 1, then 2+ Set cards on your field (or a Trap in your GY) for its search.',
    enables: 'A free Set Apophis Trap, the Temple name that turns on The Man with the Mark\'s protection and Verdict of Anubis\'s wipe, and The Man with the Mark from the Deck.',
    whenToUse: 'Turn 1 going first, every time. Going second, once their first turn is over.',
    mistake: 'Searching before you have 2 Set cards (it does nothing), or holding a second copy expecting to activate it the same turn ("only activate 1 per turn").',
    interrupted:
      'Its activation Sets from the Deck: Ash, Droll and Dominus Purge cannot touch that. Its search (an add from the Deck) can be Ashed, Purged, or locked by Droll after an earlier add. A Spell-activation negate stops everything.',
    combos: ['The Man with the Mark', 'Apophis the Serpent', 'Verdict of Anubis', 'Terraforming'],
    beginner:
      'Field Spell. On activation you can Set 1 "Apophis" Trap from your Deck. Its name is "Temple of the Kings" while in the Field Zone. Once per turn, with 2+ Set cards on your field or a Trap in your GY, add 1 monster that mentions "Temple of the Kings" from your Deck. Only 1 activation per turn.',
    rulesNotes: [
      'The Apophis it Sets cannot be activated this turn (only the one Apophis the Serpent Sets can).',
      'Face-down monsters are Set cards too, so they count toward "2 or more Set cards".',
      'With upgrades, it can also search Anubis the Last Judge or Merciless Scorpion of Serket (both mention Temple of the Kings).',
    ],
    sources: [
      cardText('Treasures of the Kings'),
      rulebook('Glossary: Set', 'Any card that is face-down on the field is a Set card.'),
      guide('§1'),
    ],
  },
  {
    name: 'The Man with the Mark',
    section: 'main',
    copies: 1,
    roles: ['searcher', 'engine'],
    role: 'Fetches Verdict of Anubis and makes your Apophis monsters and Temple indestructible.',
    wants: 'Temple of the Kings on your field (Treasures counts) and your Normal Summon.',
    enables:
      'Verdict of Anubis (or a spare Treasures) from the Deck. While you control Temple: it and your "Apophis" monsters (Divine Serpent Apophis included) cannot be destroyed by battle or card effects, and your Temple cannot be destroyed by card effects.',
    whenToUse: 'Normal Summon it right after Treasures of the Kings searches it. Take Verdict of Anubis unless you already hold it.',
    mistake:
      'Trusting it against everything. Banish (Black Chaos, Black Luster Soldier, Mirrorjade), bounce (Elfnote Lucina), Tributes (Lava Golem, Nibiru) and Fusion material (Super Polymerization) all ignore it.',
    interrupted:
      'The search is an Ash / Dominus Purge target (and Droll after an earlier add). Impermanence or Veiler negate the search AND switch off its protection for the turn. Ghost Ogre only kills the body: the search still resolves.',
    combos: ['Treasures of the Kings', 'Verdict of Anubis', 'Apophis the Serpent', 'Divine Serpent Apophis'],
    beginner:
      'Level 4 EARTH Spellcaster, 1000/1000. Normal or Special Summoned: take "Temple of the Kings" or a Spell/Trap that mentions it from the Deck, add it or send it to the GY (hard OPT). While you control Temple: it and your Apophis monsters cannot be destroyed by battle or card effects; your Temple cannot be destroyed by card effects.',
    rulesNotes: [
      '"If this card is Normal or Special Summoned" never misses the timing.',
      'Sending Verdict to the GY instead of adding it puts a Trap in your GY: that enables Treasures\' search condition and the Dominus "destroy" clause. Usually you still want Verdict in hand.',
    ],
    sources: [cardText('The Man with the Mark'), digest('Effect types', '"cannot be destroyed" does not stop banish/bounce/send/tribute.')],
  },
  {
    name: 'Apophis the Serpent',
    section: 'main',
    copies: 2,
    roles: ['trap-monster', 'extender'],
    role: 'A Trap that becomes a monster, then Sets the next Apophis Trap, which you can use the same turn.',
    wants: 'To be Set on an earlier turn (Treasures of the Kings Sets it for you) and a free Main Monster Zone.',
    enables:
      'A Level 4 Normal Monster (turns on Primite Drillbeam without a reveal, Divine Serpent material, Xyz/Link material), a live Apophis the Swamp Deity from the Deck, and a Trap activation for Divine Serpent Apophis\'s destroy.',
    whenToUse:
      'On their turn: in the Battle Step to block (replay), in response to something to get a body, or in their Main Phase to chain into the Swamp Deity.',
    mistake: 'Flipping it on your own turn when you only need it on theirs, or Summoning it in Attack Position (1600) when Defense (1800) blocks.',
    interrupted:
      'Its activation includes a Special Summon: their Dominus Impulse (M1, M5 main deck) and Solemn Warning (M3 side) can negate it. Ash cannot (it summons itself from the field, and Setting from the Deck is not an Ash category).',
    combos: ['Apophis the Swamp Deity', 'Treasures of the Kings', 'Divine Serpent Apophis', 'Primite Drillbeam', 'The Man with the Mark'],
    beginner:
      'Continuous Trap. Special Summon it as a Normal Monster (Reptile/EARTH/Level 4/1600/1800; still also a Trap), then you can Set 1 "Apophis" Trap from your Deck except Apophis the Serpent; that card can be activated this turn. If sent to the GY: add 1 "Embodiment of Apophis" from the Deck. Hard OPT on each effect.',
    rulesNotes: [
      'No phase limit: it works in the Battle Step (causes a replay) and End Phase.',
      'In this list the only other "Apophis" Trap is Apophis the Swamp Deity.',
      'When it leaves the field it goes to the GY as a Trap card, ready for Divine Serpent Apophis to Set it again.',
    ],
    judgeCall: true,
    judgeCallReadings: {
      readingA: '"You can only use each effect … once per turn" covers the effect of the card\'s own activation (the Special Summon), so only one Apophis the Serpent can be activated per turn.',
      readingB: 'The limit only applies to effects used, and a second copy\'s activation is a new card activation.',
      practical: 'Plan for one Serpent per turn (reading A is the standard reading of "each effect"). Ask the judge before relying on two.',
    },
    sources: [cardText('Apophis the Serpent'), rulebook('Replay Rules during the Battle Step'), guide('§3 gotcha 3')],
  },
  {
    name: 'Apophis the Swamp Deity',
    section: 'main',
    copies: 2,
    roles: ['trap-monster', 'negation'],
    role: 'A Level 6 Trap monster that negates your opponent\'s face-up cards for the turn.',
    wants: 'A Main Phase (either player\'s) and other face-up Continuous Traps on your field to count (an Apophis the Serpent monster).',
    enables: 'A 2000/2200 body, Rank 6 material (Evolzar Lars), Divine Serpent material, and negation of 1+ face-up cards until the end of the turn.',
    whenToUse: 'In their Main Phase after Apophis the Serpent Set it, or in response to a face-up card\'s effect you want switched off.',
    mistake: 'Trying to activate it in the Battle Phase or End Phase ("During the Main Phase" only). Or aiming its negate at Black Luster Soldier or Magician of Dark Chaos: it does not target, so they ignore it.',
    interrupted: 'Its activation includes a Special Summon: Dominus Impulse / Solemn Warning can negate it.',
    combos: ['Apophis the Serpent', 'Divine Serpent Apophis', 'Evolzar Lars'],
    beginner:
      'Continuous Trap. During the Main Phase: Special Summon it as a Normal Monster (Reptile/EARTH/Level 6/2000/2200; still also a Trap), then you can negate the effects of face-up cards your opponent controls, up to the number of other Continuous Traps you control, until the end of this turn.',
    rulesNotes: ['The negate does not target: "unaffected unless targeted" monsters are not negated.'],
    judgeCall: true,
    judgeCallReadings: {
      readingA:
        'A face-up Apophis the Serpent monster is still a Continuous Trap Card, so it counts as one of your "other Continuous Traps" (the player guide and the engine plan use this reading).',
      readingB: 'Only Continuous Traps in your Spell & Trap Zone count. Whether face-down Set Continuous Traps count is also unsettled.',
      practical: 'Count face-up Apophis monsters (reading A) but confirm with the judge at your first locals; never count face-down cards.',
    },
    sources: [cardText('Apophis the Swamp Deity'), guide('§1'), { kind: 'research', ref: 'docs/ODION_PLAN.md §5 (trap monsters still count as Trap cards / Continuous Traps where applicable)' }],
  },
  {
    name: 'Primite Dragon Ether Beryl',
    section: 'main',
    copies: 2,
    roles: ['engine', 'extender'],
    role: 'A Normal Summon that Sets a Primite Spell/Trap from your Deck.',
    wants: 'Your Normal Summon, and Primite Lordly Lode or Primite Drillbeam still in the Deck.',
    enables:
      'Lode Set and activated the same turn (search + Angel Trumpeter), or a Set Drillbeam ready for their turn. Tribute it to send Angel Trumpeter from the Deck to the GY. It returns from the GY in your Standby Phase if you have a Normal Monster on your field or in your GY.',
    whenToUse: 'When you have no Treasures of the Kings for your Normal Summon, or on a later turn. In hand it is also a Primite card to reveal for Drillbeam.',
    mistake: 'Spending your Normal Summon on it when Treasures is in hand: The Man with the Mark (Verdict + protection) usually wins that Normal Summon.',
    interrupted: 'The Set is not an add: Ash, Droll and Dominus Purge cannot stop it; monster-effect negation can. Its Tribute effect sends from the Deck (Ash-able).',
    combos: ['Primite Lordly Lode', 'Primite Drillbeam', 'Angel Trumpeter'],
    beginner:
      'Level 4 EARTH Dragon, 1600/0. Normal Summoned: Set 1 "Primite" Spell/Trap from your Deck. Hard OPT each: Tribute it to send 1 Normal Monster from the Deck to the GY; during your Standby Phase, if you have a Normal Monster on your field or in your GY, return it from the GY to your hand.',
    rulesNotes: [
      'A Set Primite Lordly Lode (Continuous Spell) can be activated this turn; a Set Primite Drillbeam (Quick-Play) cannot.',
      'Apophis Traps in your GY are Trap cards, not Normal Monsters; an Apophis monster on your field does count.',
    ],
    sources: [cardText('Primite Dragon Ether Beryl'), rulebook('The Difference between Set Spell Cards and Set Trap Cards'), metaMap('M1_map Line A step 2', 'This is a Set, not an add')],
  },
  {
    name: 'Primite Lordly Lode',
    section: 'main',
    copies: 3,
    roles: ['engine', 'searcher', 'extender'],
    role: 'Searches a Primite card on activation and Special Summons Angel Trumpeter.',
    wants: 'Primite Dragon Ether Beryl or Primite Drillbeam in the Deck; Angel Trumpeter in hand, Deck or GY.',
    enables: 'A second route into Drillbeam, a Normal Monster on the field (Drillbeam without a reveal), Synchro/Xyz/Link material, +300 ATK to your Normal and Primite monsters per different Normal Monster in your GY.',
    whenToUse: 'Going second to set up Drillbeam; going first when you have no Treasures.',
    mistake: 'Forgetting its restriction: after its summon effect, YOU cannot activate effects of any Special Summoned monsters on the field that turn (Divine Serpent Apophis, Ancient Fairy Life Dragon\'s draw, a Link\'s effect).',
    interrupted:
      'Its activation search is an Ash/Purge/Droll target; Verdict-type Spell negation stops the card. The summon effect can be Ashed (it can summon from the Deck) or stopped by their Dominus Impulse.',
    combos: ['Primite Drillbeam', 'Primite Dragon Ether Beryl', 'Angel Trumpeter', 'Ancient Fairy Life Dragon'],
    beginner:
      'Continuous Spell. On activation: add 1 "Primite" card from the Deck (not Lode). Declare a Normal Monster name: Special Summon it from hand/Deck/GY in Defense, also you cannot activate effects of Special Summoned monsters on the field this turn. Hard OPT each. Your Normal and Primite monsters gain 300 ATK per different-named Normal Monster in your GY.',
    rulesNotes: ['The restriction only binds you, not your opponent.', 'Apophis monsters are Normal Monsters on the field, so they get the ATK boost.'],
    sources: [cardText('Primite Lordly Lode', 'also you cannot activate the effects of Special Summoned monsters on the field this turn')],
  },
  {
    name: 'Primite Drillbeam',
    section: 'main',
    copies: 1,
    roles: ['removal'],
    role: 'Your targeted removal: negate a face-up card\'s effects and banish it.',
    wants: 'A Primite card or Normal Monster to reveal from hand, or a Normal Monster on your field (an Apophis monster, Angel Trumpeter).',
    enables: 'Removing a boss that is "unaffected unless targeted" (Black Luster Soldier, Magician of Dark Chaos) or protected from destruction (the Welcome Home center). Set it again from the GY while you control a Primite monster.',
    whenToUse: 'Going second on your turn against their best face-up card; going first, Set it (via Ether Beryl) for their turn.',
    mistake: 'Trying to use it from your hand on the opponent\'s turn (Quick-Play: from hand only on your own turn), or aiming it at Black Chaos with a Ritual Spell in their GY (unaffected by all your activated effects).',
    interrupted: 'It is a Spell activation: Mechaba, Dawn Dragster, Murakumo\'s soft negate (discard 1 to keep it) and Solemn cards can stop it. Mind Shuffle\'s swap can return its target to the hand in response.',
    combos: ['Primite Lordly Lode', 'Primite Dragon Ether Beryl', 'Angel Trumpeter', 'Apophis the Serpent'],
    beginner:
      'Quick-Play Spell. Reveal a "Primite" card or Normal Monster in hand (except Drillbeam), or control a Normal Monster or a Level 5+ Primite monster (not a Token) and skip the reveal, then target 1 face-up card on the field: negate its effects, and if you do, banish it. In your Main Phase, if you control a Primite monster: Set it from your GY. Hard OPT each.',
    rulesNotes: ['A Quick-Play Set this turn cannot be activated until next turn.', 'Banish is not destruction: it ignores "cannot be destroyed".'],
    sources: [cardText('Primite Drillbeam'), rulebook('Quick-Play Spell Cards'), guide('§2 going second')],
  },
  {
    name: 'Angel Trumpeter',
    section: 'main',
    copies: 1,
    roles: ['extender'],
    role: 'The Normal Monster your Primite cards want, and your only Tuner.',
    wants: 'Primite Lordly Lode to Special Summon it.',
    enables: 'Drillbeam with no reveal, Ancient Fairy Life Dragon (with a Level 4), Rank 4 Xyz, Link Spider, and Lode\'s ATK boost once it is in the GY.',
    whenToUse: 'Summon it with Lode; reveal it for Drillbeam if it is in your hand.',
    mistake: 'Making Ancient Fairy Life Dragon on the turn Lode summoned it and expecting the draw (Lode\'s restriction).',
    interrupted: 'Lode\'s summon from the Deck is an Ash target.',
    combos: ['Primite Lordly Lode', 'Primite Drillbeam', 'Ancient Fairy Life Dragon', 'Link Spider'],
    beginner: 'Level 4 EARTH Plant Normal Tuner, 1900/1600. No effects.',
    sources: [cardText('Angel Trumpeter'), cardText('Primite Lordly Lode')],
  },
  {
    name: 'Verdict of Anubis',
    section: 'main',
    copies: 1,
    roles: ['negation', 'removal', 'burn'],
    role: 'Your game-winner: negate a Spell/Trap Card, wipe their monsters, burn them.',
    wants: '3+ other Spells/Traps on your field (Field Spell and Set cards count) and Temple of the Kings for the wipe.',
    enables: 'Negating their Ritual Spell, Fusion Spell, Harpie\'s Feather Duster or Evenly Matched, then destroying every monster they control and dealing half the destroyed monsters\' total original ATK.',
    whenToUse: 'On their most important Spell/Trap Card: the Ritual Spell (M1), Branded Fusion (M7), Sacred Spirit Sword Aiwass (M8), Engage!/Linkage! (M4), or their side-deck backrow removal.',
    mistake:
      'Pointing it at an effect of a face-up Spell/Trap (Mind Shuffle\'s search, Coulomb\'s ignition): that is not a card activation. Or at Super Polymerization (cannot be responded to). Or counting unaffected bosses in the burn: only monsters actually destroyed count.',
    interrupted: 'A Counter Trap: only Counter Traps (Solemn Judgment/Accusation, Mannadium Reframing) can respond. Magical Meltdown (M8) makes their Fusion card activations impossible to negate.',
    combos: ['Treasures of the Kings', 'The Man with the Mark', 'Apophis the Serpent'],
    beginner:
      'Counter Trap. When your opponent activates a Spell/Trap Card, while you control 3+ other Spells/Traps: negate the activation and destroy it, then if you control "Temple of the Kings", you can destroy as many monsters they control as possible, then inflict damage equal to half the total original ATK of those destroyed monsters. 1 per turn.',
    rulesNotes: [
      'The wipe does not target: Black Luster Soldier and Magician of Dark Chaos (unaffected unless targeted) and Black Chaos (with a Ritual Spell in their GY) survive it.',
      'Original ATK is the printed number, not the current one.',
    ],
    judgeCall: true,
    judgeCallReadings: {
      readingA: 'Your Apophis monsters in the Main Monster Zone are still Trap Cards, so they count toward "3 or more other Spells/Traps".',
      readingB: 'Only cards in your Spell & Trap Zone and Field Zone count.',
      practical: 'Build to 3 with Treasures + Set cards (reading B is always safe). Ask the judge before relying on Apophis monsters for the count.',
    },
    sources: [cardText('Verdict of Anubis'), rulebook('Glossary: Original ATK'), guide('§3 gotcha 1')],
  },
  {
    name: 'Dominus Purge',
    section: 'main',
    copies: 3,
    roles: ['negation', 'hand-trap'],
    role: 'Negates any card or effect that adds from the Deck to the hand; usable from your hand.',
    wants: 'Their first key search (Mind Shuffle, Ragged Records, Lucina, Reco/Mix, Aluber, Aiwass, Coulomb). A Trap already in your GY to also destroy the card.',
    enables: 'Stopping search-based lines at their root, on either player\'s turn.',
    whenToUse: 'Set: any time. From your hand (if they control a card): only when the drawback is worth it.',
    mistake:
      'Calling it "free from hand". Its drawback forbids DARK, WATER and FIRE monster effects for the rest of the Duel: your Ash Blossoms (FIRE) and your DARK Extra Deck monsters (TY-PHON, Time Thief Redoer, S:P Little Knight, I:P Masquerena) and Evolzar Lars (FIRE). Your EARTH core is safe.',
    interrupted: 'Normal Trap (Speed 2): their Counter Traps and Mannadium Reframing can negate it.',
    combos: ['Dominus Impulse', 'Songs of the Dominators', 'Infinite Impermanence'],
    beginner:
      'Normal Trap. From your hand if the opponent controls a card. When a card or effect is activated that includes adding a card from the Deck to the hand: negate that effect, then if you have a Trap in your GY, destroy that card. From hand: no DARK/WATER/FIRE monster effects for you for the rest of the Duel. 1 per turn.',
    rulesNotes: [
      'It cannot touch Sets or placements from the Deck (Griffoh Setting Mind Shuffle, Tinia placing Welcome Home, Virakam Setting Sword).',
      'The drawback applies even if Purge\'s negation fails (FAQ for Dominus Impulse, same template).',
    ],
    sources: [cardText('Dominus Purge'), faq('20555', 'red-team S1_rt_a.md', 'the lock applies even if the negate fails'), guide('§4')],
  },
  {
    name: 'Dominus Impulse',
    section: 'main',
    copies: 3,
    roles: ['negation', 'hand-trap'],
    role: 'Negates any card or effect that Special Summons; usable from your hand.',
    wants: 'An activation that includes a Special Summon (Kewl Tune Cue, Regina, Raye, a Ritual or Fusion Spell, Mind Shuffle\'s swap).',
    enables: 'Stopping summon effects, including effects of face-up Spells/Traps that Solemn Warning cannot answer, and Fusion Spells protected by Magical Meltdown (it negates the effect, not the activation).',
    whenToUse: 'Set it and flip it. From your hand only if it saves the game.',
    mistake: 'Activating it from your hand casually: you lose LIGHT, EARTH and WIND monster effects for the rest of the Duel. That is The Man with the Mark, Primite Dragon Ether Beryl and Divine Serpent Apophis.',
    interrupted: 'Normal Trap: Counter Traps, Mannadium Reframing, and M3\'s F.A. Dawn Dragster can negate it.',
    combos: ['Dominus Purge', 'Solemn Warning'],
    beginner:
      'Normal Trap. From your hand if the opponent controls a card. When a card or effect is activated that includes Special Summoning: negate that effect, then if you have a Trap in your GY, destroy that card. From hand: no LIGHT/EARTH/WIND monster effects for you for the rest of the Duel. 1 per turn.',
    rulesNotes: ['It cannot stop inherent summons (Black Chaos, Link/Synchro by procedure): nothing is activated.', 'The drawback applies even if the negate fails (FAQ 20555).'],
    sources: [cardText('Dominus Impulse'), faq('20555', 'red-team S1_rt_a.md'), qa('23472', 'red-team S2_notes_real.md', 'Our Dominus negates Sword\'s effect; Meltdown only protects activations'), guide('§4')],
  },
  {
    name: 'Songs of the Dominators',
    section: 'main',
    copies: 3,
    roles: ['negation', 'hand-trap', 'searcher'],
    role: 'Negates a monster effect activated on the field, then fetches a Dominus card if a Trap is in your GY.',
    wants: 'Their on-field monster effects (Lucina, EPP, June Pride, B2B, Kewl Tune triggers, Crystal Wing, Aluber). No monsters in your GY to use it from hand.',
    enables: 'A negate plus a Dominus Purge/Impulse from the Deck.',
    whenToUse: 'On the monster effect that carries their line. Set it when you can; from hand only with no monsters in your GY.',
    mistake: 'Using Ash first (Ash in your GY stops Songs from hand), or forgetting its drawback: no monster effects from your hand, GY or banishment until the end of the next turn (no Ash).',
    interrupted: 'Normal Trap: their Counter Traps and Mannadium Reframing can negate it.',
    combos: ['Dominus Purge', 'Dominus Impulse'],
    beginner:
      'Normal Trap. From your hand if you have no monsters in your GY. When your opponent activates a monster effect on the field: negate it, then if you have a Trap in your GY, you can add 1 "Dominus" card from your Deck. From hand: no hand/GY/banished monster effects for you until the end of the next turn. 1 per turn.',
    rulesNotes: ['Hand traps and GY effects are not "on the field": Songs cannot answer Ash, Mulcharmy or Skull Archfiend\'s GY trigger.'],
    sources: [cardText('Songs of the Dominators'), guide('§4')],
  },
  {
    name: 'Solemn Warning',
    section: 'main',
    copies: 3,
    roles: ['negation'],
    role: 'Negates a Summon, or an activation that includes a Special Summon, for 2000 LP.',
    wants: '2000 LP to spare and a summon worth stopping.',
    enables: 'Your only main-deck answer to inherent summons: Black Chaos, Link/Synchro/Xyz Summons, Elfnote Lucina, Diabellstar\'s own procedure.',
    whenToUse: 'On an inherent summon first. Use Dominus Impulse on effects that summon when you can.',
    mistake: 'Spending it on a summon effect Impulse could have negated for free, then facing Black Chaos with no answer.',
    interrupted: 'Counter Trap: only Counter Traps can respond.',
    combos: ['Dominus Impulse', 'Verdict of Anubis'],
    beginner:
      'Counter Trap. When a monster would be Summoned, or when a Spell/Trap Card or monster effect is activated that includes a Special Summon: pay 2000 LP; negate the Summon or activation, and destroy it.',
    rulesNotes: [
      'It covers Spell/Trap CARD activations and monster effects, not effects of face-up Spells/Traps (Coulomb\'s token, Welcome Home\'s summon, Mind Shuffle\'s swap): use Dominus Impulse there.',
      'It cannot negate a Ritual Summon happening inside a Ritual Spell\'s resolution: negate the Spell.',
    ],
    sources: [cardText('Solemn Warning'), faq('10962', 'triage_b.md R11 (same card-activation wording)'), metaMap('M5_map §5 choke 4'), guide('§4')],
  },
  {
    name: 'Infinite Impermanence',
    section: 'main',
    copies: 3,
    roles: ['negation', 'hand-trap'],
    role: 'Negate a face-up monster your opponent controls until the end of the turn.',
    wants: 'A face-up monster that matters: a starter activating its effect (Kewl Tune Cue, Regina, Lubellion).',
    enables: 'Stopping an on-field effect as it resolves; Set, it also negates other Spell/Trap effects in its column for the turn.',
    whenToUse: 'From hand only while you control no cards (going second, their turn 1). Otherwise Set it.',
    mistake: 'Using Dominus Purge from hand earlier in the same chain: Purge is then on your field, so you "control a card" and Impermanence cannot come from hand. Lead with Impermanence.',
    interrupted: 'Useless against monsters that leave as a cost (Raye, Zero, Aiwass, Remix).',
    combos: ['Dominus Purge', 'Ash Blossom & Joyous Spring'],
    beginner:
      'Normal Trap. Target 1 face-up monster your opponent controls; negate its effects until the end of this turn. If it was Set and is still on the field at resolution, other Spell/Trap effects in its column are negated this turn. From hand if you control no cards.',
    rulesNotes: ['It targets, so it gets through Black Luster Soldier\'s and Magician of Dark Chaos\'s "unless they target" clause.'],
    sources: [cardText('Infinite Impermanence'), rulebook('Normal Spell Cards (activated cards are placed face-up on the field)'), metaMap('M8_map §5 CP2')],
  },
  {
    name: 'Ash Blossom & Joyous Spring',
    section: 'main',
    copies: 3,
    roles: ['hand-trap'],
    role: 'Negate an effect that searches, Special Summons from the Deck, or sends from the Deck to the GY.',
    wants: 'The search or Deck summon their line depends on (Skull\'s add, Mind Shuffle\'s search, Cue\'s Deck summon, Regina\'s Deck summon, Aiwass\'s search).',
    enables: 'Stopping their turn at its choke point.',
    whenToUse: 'On the choke point. If you also hold Dominus Purge, use Ash first: Purge from hand would shut Ash off.',
    mistake: 'Losing it to your own Dominus Purge-from-hand drawback (Ash is FIRE), or to Songs-from-hand (no hand monster effects until the end of next turn).',
    interrupted: 'It is a monster effect in the hand: Azamina Ilia Silvia, Crystal Wing Synchro Dragon and Mitsurugi Great Purification can negate it. Under your own Inspector Boarder it counts toward your limit.',
    combos: ['Infinite Impermanence', 'Dominus Impulse'],
    beginner: 'Level 3 FIRE Zombie Tuner. Quick Effect: discard it to negate an effect that adds from the Deck, Special Summons from the Deck, or sends from the Deck to the GY. Hard OPT.',
    sources: [cardText('Ash Blossom & Joyous Spring'), cardText('Dominus Purge')],
  },
  {
    name: 'Inspector Boarder',
    section: 'main',
    copies: 1,
    roles: ['floodgate'],
    role: 'A lock: each player can activate only as many monster effects per turn as there are monster card types (Ritual, Fusion, Synchro, Xyz, Pendulum, Link) on the field.',
    wants: 'An empty Monster Zone on your side when you summon it, and an opponent who relies on monster effects.',
    enables: 'Shutting down hand traps and monster-effect combos. Your Traps and Spells are not monster effects, so your deck plays on.',
    whenToUse: 'Turn 1 against monster-effect decks (Elfnote, Kewl Tune, Blitzclique, Branded, Invoked) instead of The Man with the Mark, or on an empty board later.',
    mistake: 'Summoning it after an Apophis monster is out (it cannot be summoned if you control a monster), or forgetting it limits you too: The Man with the Mark\'s search and Divine Serpent\'s effects count against your limit.',
    interrupted: 'Its lock is continuous: only removal or monster negation (Impermanence, Veiler, Forbidden Droplet) turns it off.',
    combos: ['Solemn Warning', 'Dominus Impulse', 'Dominus Purge'],
    beginner:
      'Level 4 LIGHT Machine, 2000/2000. Cannot be Normal or Special Summoned if you control a monster. Neither player can activate monster effects unless the number they have already activated this turn is less than the number of monster card types on the field. Negated activations still count; only activations made while Boarder was face-up count.',
    rulesNotes: [
      'Count card TYPES, not monsters: two Synchro Monsters are 1 type; a Synchro and a Link are 2.',
      'Summons by procedure (Synchro, Link, Black Chaos) are not activations; they are allowed and add types.',
      'Its effect is continuous, so Dominus drawbacks (LIGHT) do not switch it off.',
    ],
    sources: [cardText('Inspector Boarder'), guide('§3 gotcha 5')],
  },
  {
    name: 'Terraforming',
    section: 'main',
    copies: 1,
    roles: ['searcher', 'starter'],
    role: 'A fourth Treasures of the Kings.',
    wants: 'Treasures of the Kings in the Deck.',
    enables: 'Your Temple turn from a hand without Treasures.',
    whenToUse: 'First, before your other searches: if they Ash it, your later searches are safer.',
    mistake: 'Using it after Treasures and giving them a clean Ash on the search that matters.',
    interrupted: 'Ash, Dominus Purge, Droll (after an earlier add).',
    combos: ['Treasures of the Kings'],
    beginner: 'Normal Spell (Limited). Add 1 Field Spell from your Deck to your hand.',
    sources: [cardText('Terraforming')],
  },
  {
    name: 'Pot of Extravagance',
    section: 'main',
    copies: 2,
    roles: ['draw'],
    role: 'Dig for Treasures: banish 3 or 6 random face-down Extra Deck cards, draw 1 or 2.',
    wants: 'To be activated at the very start of Main Phase 1.',
    enables: 'More starters and more traps.',
    whenToUse: 'Start of Main Phase 1, when the hand lacks Treasures. Banish 3 unless you need 2 cards.',
    mistake: 'Doing anything else first in Main Phase 1 (then it cannot be activated), or banishing 6 and losing your Divine Serpent Apophis copies (the banish is random).',
    interrupted: 'A Spell activation: Solemn-type negation. Draws are not an Ash category.',
    combos: ['Treasures of the Kings'],
    beginner: 'Normal Spell. At the start of your Main Phase 1: banish 3 or 6 random face-down cards from your Extra Deck, face-down; draw 1 per 3 banished. No more draws by card effects this turn.',
    sources: [cardText('Pot of Extravagance')],
  },
  {
    name: 'Pot of Prosperity',
    section: 'main',
    copies: 1,
    roles: ['draw', 'searcher'],
    role: 'Dig 3 or 6 cards deep and take the best one.',
    wants: 'Extra Deck cards you can spare (you choose which to banish).',
    enables: 'Finding Treasures of the Kings or the right trap.',
    whenToUse: 'Turn 1 to find Treasures. Never on a turn you want to deal damage.',
    mistake: 'Activating it on a lethal turn: for the rest of that turn, all damage your opponent takes is halved.',
    interrupted: 'Adding the excavated card is an add from the Deck: Ash, Dominus Purge and Droll (after an earlier add) stop it.',
    combos: ['Treasures of the Kings'],
    beginner:
      'Normal Spell (Limited). Banish 3 or 6 cards of your choice from your Extra Deck face-down; for the rest of the turn your opponent takes half damage; excavate that many cards, add 1, bottom the rest. You cannot draw by card effects the turn you activate it.',
    rulesNotes: ['Excavated cards are still in the Deck until moved, so taking one is an add from the Deck.'],
    sources: [cardText('Pot of Prosperity'), rulebook('Glossary: Excavate', 'Cards that are being excavated are still treated as being in the Deck')],
  },
  {
    name: 'Called by the Grave',
    section: 'main',
    copies: 1,
    roles: ['negation'],
    role: 'Banish a monster from their GY and negate that name\'s effects until the end of the next turn.',
    wants: 'A monster in their GY whose effects matter (Skull Archfiend of Chaos, Aiwass, a hand trap they may use again).',
    enables: 'Shutting a GY engine piece, or every copy of a hand trap, for two turns.',
    whenToUse: 'Your turn from hand, or Set for their turn.',
    mistake: 'Trying to use it from your hand on their turn: a Quick-Play from hand only works on your own turn.',
    interrupted: 'Ghost Belle & Haunted Mansion can negate it (it banishes from the GY).',
    combos: [],
    beginner: 'Quick-Play Spell (Limited). Target 1 monster in your opponent\'s GY; banish it, and if you do, until the end of the next turn its effects are negated, and so are the activated effects and on-field effects of monsters with the same original name.',
    sources: [cardText('Called by the Grave'), metaMap('M7_map verifier corrections', 'Called by the Grave is a Quick-Play and cannot be activated from the hand on the Branded player\'s turn'), cardText('Ghost Belle & Haunted Mansion')],
  },

  // ------------------------------------------------------------------------------ Extra Deck
  {
    name: 'Divine Serpent Apophis',
    section: 'extra',
    copies: 3,
    roles: ['boss', 'removal'],
    role: 'Your boss: Tribute 2 Apophis monsters, re-Set your used Apophis Traps, and destroy a card whenever a Trap is activated.',
    wants: '2 Apophis monsters on your field in your Main Phase; Apophis Traps in your GY; Traps to activate on their turn.',
    enables: 'A 2800 attacker that recycles your trap monsters and turns every Trap activation (yours or theirs) into a targeted destroy, once per turn.',
    whenToUse: 'Your Main Phase after your Apophis Traps became monsters on their turn: Tribute them, then Set them back from the GY.',
    mistake: 'Using the Set effect before the Tributes (the GY is empty), or expecting the destroy in the Damage Step or more than once per turn.',
    interrupted: 'Its summon is an inherent summon: Solemn Warning/Judgment can negate it. Crystal Wing Synchro Dragon (negate + destroy), Rindbrumm (negates Fusion effects) and Fydraulis Harmonia (responds to on-field monster effects) can answer its effects.',
    combos: ['Apophis the Serpent', 'Apophis the Swamp Deity', 'The Man with the Mark', 'Solemn Warning'],
    beginner:
      'Level 6 EARTH Reptile Fusion, 2800/2600. Must be Fusion Summoned, or Special Summoned by Tributing 2 "Apophis" monsters. Once per turn: target up to 3 "Apophis" Traps with different names in your GY; Set them. Once per turn, if a Trap Card is activated (except during the Damage Step): target 1 card your opponent controls; destroy it.',
    rulesNotes: [
      'The destroy is an "If" trigger: it waits until the chain resolves, then activates. It never misses the timing.',
      'Any Trap Card activation counts: your Dominus, your Apophis, or their Evenly Matched / Solemn Judgment.',
      'It is an "Apophis" monster: The Man with the Mark + Temple make it indestructible.',
      'Only 2 Apophis Trap names in this list, so its Set effect Sets at most 2.',
    ],
    sources: [cardText('Divine Serpent Apophis'), rulebook('Spell Speed 1'), guide('§1, §3 gotcha 4')],
  },
  {
    name: 'Ancient Fairy Life Dragon',
    section: 'extra',
    copies: 1,
    roles: ['extra-toolbox', 'draw'],
    role: 'A Level 8 Synchro that draws a card.',
    wants: 'Angel Trumpeter + a Level 4 non-Tuner (an Apophis the Serpent monster, Ether Beryl, The Man with the Mark).',
    enables: 'Converting two bodies into a 2500/3300 wall and a card.',
    whenToUse: 'When you have Trumpeter and a Level 4 and nothing better to do with them.',
    mistake: 'Making it the turn Lordly Lode summoned (Lode forbids activating Special Summoned monsters\' effects), or the turn you used Pot of Extravagance/Prosperity (no draws by card effects).',
    interrupted: 'The Synchro Summon itself can be Solemn Warned.',
    combos: ['Angel Trumpeter', 'Apophis the Serpent'],
    beginner: 'Level 8 LIGHT Dragon Synchro, 2500/3300. Synchro Summoned: draw 1 (hard OPT).',
    sources: [cardText('Ancient Fairy Life Dragon'), cardText('Primite Lordly Lode'), cardText('Pot of Extravagance')],
  },
  {
    name: 'Evolzar Lars',
    section: 'extra',
    copies: 1,
    roles: ['extra-toolbox', 'negation'],
    role: 'Rank 6 negater built for Apophis the Swamp Deity.',
    wants: 'Two Level 6 monsters: two Swamp Deity monsters, or a Swamp Deity and Divine Serpent Apophis (Level 6).',
    enables: 'With all-Reptile materials, each negate costs only 1 material: up to two quick negations of face-up cards.',
    whenToUse: 'When two Level 6 Apophis bodies are on the field and you need negation more than a 2800 beater.',
    mistake: 'Forgetting it only negates face-up cards\' effects until end of turn (not an activation negate).',
    interrupted: 'While it has materials, their monster effects cannot target it.',
    combos: ['Apophis the Swamp Deity', 'Divine Serpent Apophis'],
    beginner: 'Rank 6 FIRE Dragon Xyz, 2500/1500. While it has material, your opponent cannot target it with monster effects. When your opponent activates a card or effect: detach 2 (or 1 if all materials are Reptile/Dinosaur), then target 1 face-up card they control; negate its effects until the end of this turn.',
    rulesNotes: ['FIRE: Dominus Purge from your hand stops its effect for the rest of the Duel.'],
    sources: [cardText('Evolzar Lars')],
  },
  {
    name: 'Number 41: Bagooska the Terribly Tired Tapir',
    section: 'extra',
    copies: 2,
    roles: ['extra-toolbox', 'floodgate'],
    role: 'A Rank 4 lock: in Defense Position it forces every face-up monster into Defense and negates activated effects of Defense Position monsters.',
    wants: 'Two Level 4 monsters (Apophis the Serpent, Angel Trumpeter, Ether Beryl, The Man with the Mark, Inspector Boarder).',
    enables: 'Shutting down on-field monster effects; in Attack Position it cannot be targeted or destroyed by their effects.',
    whenToUse: 'Against a board of monster-effect bosses, when you have two spare Level 4 bodies.',
    mistake: 'Forgetting the Standby Phase detach: with no material left it destroys itself.',
    interrupted: 'The Xyz Summon can be Solemn Warned.',
    combos: ['Apophis the Serpent', 'Angel Trumpeter'],
    beginner: 'Rank 4 EARTH Fiend Xyz, 2100/2000. Detach 1 in your Standby Phase or destroy it. Attack Position: cannot be destroyed or targeted by opponent\'s card effects. Face-up Defense Position: all face-up monsters become Defense Position, and activated effects of monsters that were in Defense Position are negated.',
    sources: [cardText('Number 41: Bagooska the Terribly Tired Tapir')],
  },
  {
    name: 'Super Starslayer TY-PHON - Sky Crisis',
    section: 'extra',
    copies: 2,
    roles: ['extra-toolbox', 'floodgate'],
    role: 'Going-second answer to big Extra Deck turns: Xyz Summon it from 1 monster and nobody can activate effects of 3000+ ATK monsters.',
    wants: 'The opponent Special Summoned 2+ monsters from the Extra Deck this turn or last turn; 1 monster you control (your highest ATK).',
    enables: 'Switching off Kewl Tune B2B (3200), Black Luster Soldier/Black Chaos (3000), Murakumo (3200), Crystal Wing (3000), Mirrorjade (3000), Hyperinvoked Aeon (3800), Whisker (3000).',
    whenToUse: 'Your turn after a big Extra Deck turn from them, after you have done your summons (it forbids further Normal/Special Summons that turn).',
    mistake: 'Making it before your Normal Summon or other summons: after it, you cannot Normal or Special Summon for the rest of the turn.',
    interrupted: 'The Xyz Summon can be Solemn Warned. Its lock is continuous.',
    combos: ['The Man with the Mark', 'Apophis the Serpent'],
    beginner: 'Rank 12 DARK Fiend Xyz, 2900/2900. The turn, or turn after, your opponent Special Summoned 2+ monsters from the Extra Deck, you can Xyz Summon it using 1 monster you control with the highest ATK as its material (that monster\'s materials transfer too); then no more Normal/Special Summons for you this turn. While it is on the field, neither player can activate effects of monsters with 3000+ ATK. Once per turn: detach 1 to return 1 monster on the field to the hand.',
    rulesNotes: ['DARK: Dominus Purge from hand stops its bounce, not its continuous lock.'],
    sources: [cardText('Super Starslayer TY-PHON - Sky Crisis')],
  },
  {
    name: 'Time Thief Redoer',
    section: 'extra',
    copies: 1,
    roles: ['extra-toolbox'],
    role: 'Rank 4 value engine: steals their top card as material and spends materials for effects.',
    wants: 'Two Level 4 monsters.',
    enables: 'A draw (Spell material), a dodge (Monster material), or putting a face-up card of theirs on top of their Deck (Trap material).',
    whenToUse: 'A spare Rank 4 when Bagooska is not needed.',
    mistake: 'Expecting the Trap-material effect without a Trap among its materials.',
    interrupted: 'Quick Effect, so it can be answered by monster-effect negation.',
    combos: ['Apophis the Serpent', 'Angel Trumpeter'],
    beginner: 'Rank 4 DARK Psychic Xyz, 2400/2000. Standby Phase: attach the top card of the opponent\'s Deck. Quick Effect (hard OPT): detach up to 3 materials of different types: Monster = banish this card until End Phase; Spell = draw 1; Trap = put 1 face-up card they control on top of their Deck.',
    sources: [cardText('Time Thief Redoer')],
  },
  {
    name: 'Link Spider',
    section: 'extra',
    copies: 1,
    roles: ['extra-toolbox', 'extender'],
    role: 'Link-1 from a Normal Monster that brings out another Normal Monster from your hand.',
    wants: '1 Normal Monster (an Apophis monster or Angel Trumpeter).',
    enables: 'An Effect Monster for Link-2s that need Effect Monsters, and a free Normal Monster summon from hand.',
    whenToUse: 'Extra Deck lines only; rarely needed.',
    mistake: 'Linking away an Apophis monster you wanted as Divine Serpent material.',
    interrupted: '—',
    combos: ['Angel Trumpeter', 'Apophis the Serpent', 'Silhouhatte Rabbit'],
    beginner: 'Link-1 EARTH Cyberse, 1000 ATK. Material: 1 Normal Monster. Once per turn: Special Summon 1 Level 4 or lower Normal Monster from your hand to a zone it points to.',
    sources: [cardText('Link Spider')],
  },
  {
    name: 'Silhouhatte Rabbit',
    section: 'extra',
    copies: 1,
    roles: ['extra-toolbox', 'removal'],
    role: 'Link-2 that Sets an Apophis Trap from the Deck and destroys a Spell/Trap whenever a Trap in your Spell & Trap Zone becomes a monster.',
    wants: '2 Effect Monsters (The Man with the Mark, Ether Beryl, Inspector Boarder, Link Spider).',
    enables: 'An extra Apophis Trap and a punisher for their backrow every time you flip an Apophis.',
    whenToUse: 'When you have two spare Effect Monsters on your turn.',
    mistake: 'Trying to use it as Link material the same turn (its Set effect forbids that).',
    interrupted: 'Its destroy targets.',
    combos: ['Apophis the Serpent', 'Apophis the Swamp Deity'],
    beginner: 'Link-2 LIGHT Illusion, 1500 ATK. Neither monster is destroyed when it battles. Link Summoned: Set 1 Continuous Trap that Special Summons itself from your Deck (cannot be Link Material this turn). If a card in the Spell & Trap Zone is Special Summoned to the Monster Zone: target 1 Spell/Trap your opponent controls; destroy it. Hard OPT each.',
    sources: [cardText('Silhouhatte Rabbit')],
  },
  {
    name: 'PSY-Framelord Lambda',
    section: 'extra',
    copies: 1,
    roles: ['extra-toolbox', 'side-tech'],
    role: 'Link-2 that lets your side-deck PSY-Framegears work while you control monsters.',
    wants: '2 monsters (not Tokens): two Apophis monsters work.',
    enables: 'PSY-Framegear Delta/Gamma from hand even with your board up.',
    whenToUse: 'After siding in PSY-Framegears.',
    mistake: 'Siding PSY-Framegears and forgetting they are dead while you control monsters unless Lambda is out.',
    interrupted: '—',
    combos: ['PSY-Framegear Delta', 'PSY-Framegear Gamma', 'PSY-Frame Driver'],
    beginner: 'Link-2 LIGHT Psychic, 1700 ATK. You can activate "PSY-Framegear" effects in your hand while you control monsters. When a face-up Psychic you control is banished face-up: add 1 "PSY-Frame" card at the End Phase (hard OPT).',
    sources: [cardText('PSY-Framelord Lambda')],
  },
  {
    name: 'S:P Little Knight',
    section: 'extra',
    copies: 1,
    roles: ['extra-toolbox', 'removal'],
    role: 'Link-2 banish tool.',
    wants: '2 Effect Monsters; a Fusion/Synchro/Xyz/Link material for its on-summon banish.',
    enables: 'Banish any card on the field or in a GY; later, a quick temporary banish of one of theirs and one of yours.',
    whenToUse: 'Going second when your Extra Deck bodies line up.',
    mistake: 'Expecting the on-summon banish without an Extra Deck monster as material.',
    interrupted: 'Its effects target.',
    combos: ['Divine Serpent Apophis', 'I:P Masquerena'],
    beginner: 'Link-2 DARK Warrior, 1600 ATK. Link Summoned using a Fusion/Synchro/Xyz/Link: target 1 card on the field or in a GY; banish it (no direct attacks this turn). When the opponent activates a card or effect: target 2 face-up monsters including one of yours; banish both until the End Phase. Hard OPT each.',
    rulesNotes: ['DARK: Dominus Purge from hand stops its effects.'],
    sources: [cardText('S:P Little Knight')],
  },
  {
    name: 'I:P Masquerena',
    section: 'extra',
    copies: 1,
    roles: ['extra-toolbox'],
    role: 'Link-2 that Link Summons on your opponent\'s turn.',
    wants: '2 non-Link monsters.',
    enables: 'A surprise Link Summon during their Main Phase; the resulting Link cannot be destroyed by their effects.',
    whenToUse: 'Rarely; replaces the now-Forbidden PSY-Framelord Omega.',
    mistake: '—',
    interrupted: 'Quick Effect: monster-effect negation stops it.',
    combos: ['S:P Little Knight', 'Silhouhatte Rabbit'],
    beginner: 'Link-2 DARK Cyberse, 800 ATK. During your opponent\'s Main Phase (Quick Effect): Link Summon using materials you control including this card (hard OPT). A Link Monster that used it as material cannot be destroyed by the opponent\'s card effects.',
    sources: [cardText('I:P Masquerena'), guide('list notes')],
  },

  // ------------------------------------------------------------------------------ Side Deck
  {
    name: 'Artifact Lancea',
    section: 'side',
    copies: 3,
    roles: ['side-tech', 'hand-trap'],
    role: 'Tribute from hand on their turn: nobody can banish cards for the rest of the turn.',
    wants: 'An opponent whose removal or costs are banishes (Light and Darkness Ritual, Branded\'s Mirrorjade, Invoked\'s Aiwass and Aeon, Sky Striker\'s Zeke).',
    enables: 'Switching off Black Chaos, BLS and MoDC banishes, and banish costs such as Aiwass\'s search.',
    whenToUse: 'On their turn, before or in response to the first banish.',
    mistake: 'Losing it to your own drawbacks: it is a LIGHT monster effect in the hand (Dominus Impulse from hand and Songs from hand stop it).',
    interrupted: 'Monster-effect negation (Crystal Wing, Ilia Silvia) can stop it.',
    combos: ['The Man with the Mark'],
    beginner: 'Level 5 LIGHT Fairy, 1700/2300. Can be Set as a Spell. If Set and destroyed on their turn: Special Summon it. Opponent\'s turn (Quick Effect): Tribute it from hand or field; neither player can banish cards for the rest of this turn.',
    sources: [cardText('Artifact Lancea'), metaMap('M1_map §6', 'Removal breakdown. About 60% of their removal is banish-based')],
  },
  {
    name: 'Retaliating "C"',
    section: 'side',
    copies: 3,
    roles: ['side-tech', 'hand-trap'],
    role: 'Special Summons itself when they activate a Spell that Special Summons; while face-up, cards sent to the GY are banished instead.',
    wants: 'Opponents who summon with Spells: Light and Darkness Ritual, Branded Fusion, Sacred Spirit Sword Aiwass, Invocation, Mitsurugi Ritual, Sky Striker Mobilize - Linkage!.',
    enables: 'A GY lock: no LaDR recursion, no Skull Archfiend trigger, no Branded End Phase recursion, no Aiwass revive. Send-to-GY costs cannot be paid (Diabellstar\'s summon).',
    whenToUse: 'In response to their summoning Spell.',
    mistake: 'Forgetting it banishes YOUR cards too: your used Traps skip the GY, so the Dominus "Trap in GY" clause and Divine Serpent\'s re-Set stop working while it is face-up.',
    interrupted: 'It is an EARTH monster effect in hand: your own Dominus Impulse-from-hand or Songs-from-hand drawback stops it. Super Polymerization cannot be responded to.',
    combos: ['Artifact Lancea'],
    beginner: 'Level 4 EARTH Insect, 1400/1400. When your opponent activates a Spell Card that includes a Special Summon: Special Summon this from your hand. If summoned this way, while face-up, any card sent to the GY is banished instead. If sent from the field to the GY: add 1 EARTH Insect with 1500 or less ATK from the Deck.',
    sources: [cardText('Retaliating "C"'), qa('6878', 'red-team S2_notes_real.md', 'Under a "sent to the GY is banished instead" effect, the cost can\'t be paid … The same applies to Diabellstar\'s summoning procedure')],
  },
  {
    name: 'Ghost Belle & Haunted Mansion',
    section: 'side',
    copies: 2,
    roles: ['side-tech', 'hand-trap'],
    role: 'Negate an activation that adds/returns from the GY, Special Summons from the GY, or banishes from the GY.',
    wants: 'GY engines: Light and Darkness Ritual\'s GY effect, Strelitzia/Regina (Elfnote), Kagari and Zero (Sky Striker), Aiwass\'s revive and Sorath (Invoked), Remix/B2B (Kewl Tune).',
    enables: 'Cutting their recursion.',
    whenToUse: 'On the GY step the map calls a choke point.',
    mistake: 'Holding it against decks that barely use the GY.',
    interrupted: 'It is a monster effect in hand (Songs from hand locks it out).',
    combos: [],
    beginner: 'Level 3 EARTH Zombie Tuner, 0/1800. When a card or effect is activated that includes: adding from the GY to hand/Deck/Extra Deck, Special Summoning from the GY, or banishing from the GY: discard it; negate that activation. Hard OPT.',
    sources: [cardText('Ghost Belle & Haunted Mansion')],
  },
  {
    name: 'PSY-Framegear Delta',
    section: 'side',
    copies: 3,
    roles: ['side-tech', 'hand-trap', 'negation'],
    role: 'Negate a Spell Card activation while you control no monsters.',
    wants: 'Spell-heavy opponents (Sky Striker: 27 Spells), and an empty Monster Zone on your side (or PSY-Framelord Lambda).',
    enables: 'Negate + destroy a Spell, plus two bodies until the End Phase.',
    whenToUse: 'Going second on their turn 1, or with Lambda out.',
    mistake: 'Siding it and then keeping The Man with the Mark on the field: Delta is dead while you control a monster.',
    interrupted: 'Needs PSY-Frame Driver available in hand, Deck or GY.',
    combos: ['PSY-Frame Driver', 'PSY-Framelord Lambda'],
    beginner: 'Level 2 LIGHT Psychic Tuner, 1200/0. Cannot be Normal Summoned/Set. When your opponent activates a Spell Card while you control no monsters: Special Summon it and 1 PSY-Frame Driver from hand/Deck/GY, negate that activation and destroy it. Banish them in the End Phase.',
    sources: [cardText('PSY-Framegear Delta'), metaMap('M4_map §1', '27 Spells, 0 Traps')],
  },
  {
    name: 'PSY-Framegear Gamma',
    section: 'side',
    copies: 1,
    roles: ['side-tech', 'hand-trap', 'negation'],
    role: 'Negate a monster effect activation while you control no monsters.',
    wants: 'Monster-effect decks going second; PSY-Frame Driver available.',
    enables: 'Negate + destroy the monster.',
    whenToUse: 'On their key monster effect on their turn 1.',
    mistake: 'Same as Delta: dead while you control a monster (without Lambda).',
    interrupted: '—',
    combos: ['PSY-Frame Driver', 'PSY-Framelord Lambda'],
    beginner: 'Level 2 LIGHT Psychic Tuner (Limited), 1000/0. When your opponent activates a monster effect while you control no monsters: Special Summon it and 1 PSY-Frame Driver from hand/Deck/GY, negate that activation and destroy that monster. Banish them in the End Phase.',
    sources: [cardText('PSY-Framegear Gamma')],
  },
  {
    name: 'PSY-Frame Driver',
    section: 'side',
    copies: 1,
    roles: ['side-tech'],
    role: 'The Normal Monster the PSY-Framegears summon.',
    wants: 'To be in your Deck (or hand/GY) whenever a PSY-Framegear is.',
    enables: 'PSY-Framegear Delta/Gamma; it is also a Normal Monster for Lode, Drillbeam and Link Spider.',
    whenToUse: 'Always side it in together with PSY-Framegears.',
    mistake: 'Siding in PSY-Framegears without Driver.',
    interrupted: '—',
    combos: ['PSY-Framegear Delta', 'PSY-Framegear Gamma', 'Primite Lordly Lode'],
    beginner: 'Level 6 LIGHT Psychic Normal Monster, 2500/0.',
    sources: [cardText('PSY-Frame Driver')],
  },
  {
    name: 'Anti-Spell Fragrance',
    section: 'side',
    copies: 1,
    roles: ['side-tech', 'floodgate'],
    role: 'Both players must Set Spells and wait a turn to use them.',
    wants: 'Spell-reliant opponents: Sky Striker above all.',
    enables: 'Slowing Engage!, Linkage!, Widow Anchor, Ritual and Fusion Spells.',
    whenToUse: 'After your own Spells are already face-up (Treasures of the Kings, Lordly Lode).',
    mistake: 'Flipping it before activating Treasures: your Field Spell then needs Setting and a turn of waiting too.',
    interrupted: 'Their Spell/Trap removal (Mystical Space Typhoon, F&V on a face-up Trap).',
    combos: ['Treasures of the Kings'],
    beginner: 'Continuous Trap (Limited). Both players must Set Spell Cards before activating them, and cannot activate them until their next turn after Setting them.',
    sources: [cardText('Anti-Spell Fragrance')],
  },
  {
    name: 'Solemn Judgment',
    section: 'side',
    copies: 1,
    roles: ['side-tech', 'negation'],
    role: 'Negate any Summon or Spell/Trap Card activation for half your LP.',
    wants: 'A game-deciding card to stop.',
    enables: 'An answer to Harpie\'s Feather Duster, Evenly Matched or a boss summon.',
    whenToUse: 'Games 2–3 against their backrow removal.',
    mistake: 'Using it late at low LP is fine; using it early on a small play is not (half your LP).',
    interrupted: 'Counter Trap.',
    combos: ['Verdict of Anubis'],
    beginner: 'Counter Trap (Limited). When a monster would be Summoned, or a Spell/Trap Card is activated: pay half your LP; negate it and destroy that card.',
    sources: [cardText('Solemn Judgment')],
  },

  // ------------------------------------------------------------------------------ Optional upgrades
  {
    name: 'Solemn Accusation',
    section: 'upgrade',
    copies: 1,
    roles: ['negation', 'side-tech'],
    role: 'The best answer to their side-deck backrow removal, usable the turn it is Set.',
    wants: 'Another face-down Trap to reveal (the turn it is Set); their Spell/Trap Card activation.',
    enables: '1500 LP: negate, destroy, and neither player can use that card name this turn. 3000 LP: negate, banish, and they banish every copy from hand and Deck.',
    whenToUse: 'On Harpie\'s Feather Duster, Lightning Storm, Evenly Matched, or their key Spell.',
    mistake: 'Paying 3000 when 1500 does the job.',
    interrupted: 'Counter Trap.',
    combos: ['Verdict of Anubis'],
    beginner: 'Counter Trap. Can be activated the turn it was Set by revealing another face-down Trap you control. When a Spell/Trap Card is activated: pay 1500 (negate, destroy, same-name lock this turn) or 3000 (negate, banish, they banish all copies from hand and Deck).',
    sources: [cardText('Solemn Accusation'), guide('§6', 'Solemn Accusation (~$56 each: the best answer to their backrow removal)')],
  },
  {
    name: 'Dominus Spark',
    section: 'upgrade',
    copies: 1,
    roles: ['removal', 'hand-trap'],
    role: 'Banish a monster from your hand after they use a hand or GY monster effect.',
    wants: 'Their hand trap or GY effect this turn (they almost always use one).',
    enables: 'Removing a boss when going second; it targets, so it hits BLS/MoDC.',
    whenToUse: 'Going second, from hand, when a boss must go.',
    mistake: 'Forgetting the drawback from hand: no EARTH, WATER, FIRE or WIND monster effects for the rest of the Duel (your whole EARTH core).',
    interrupted: 'With no Trap in your GY, they may Special Summon a monster from hand.',
    combos: [],
    beginner: 'Normal Trap. From hand during a turn your opponent activated a monster effect in the hand or GY. Target 1 monster they control; banish it, then if you have no Traps in your GY, they can Special Summon 1 monster from their hand. From hand: no EARTH/WATER/FIRE/WIND monster effects for the rest of the Duel. 1 per turn.',
    sources: [cardText('Dominus Spark'), guide('§6', 'Dominus Spark (~$60 each: removes a boss from your hand when going second)')],
  },
  {
    name: 'Dominus Spiral',
    section: 'upgrade',
    copies: 1,
    roles: ['removal', 'hand-trap'],
    role: 'Bounce a monster from your hand after they use a hand or GY monster effect; cheap drawback for an EARTH deck.',
    wants: 'Their hand trap or GY effect this turn.',
    enables: 'Returning a boss (Extra Deck monsters go back to the Extra Deck).',
    whenToUse: 'Going second on their best monster.',
    mistake: 'Ignoring the drawback: no LIGHT or DARK monster effects for the rest of the Duel (Ancient Fairy Life Dragon, your DARK Links and Xyz).',
    interrupted: 'With no Trap in your GY, they may Special Summon a monster from their GY.',
    combos: [],
    beginner: 'Normal Trap. From hand during a turn your opponent activated a monster effect in the hand or GY. Target 1 monster they control; return it to the hand/Extra Deck, then if you have no Traps in your GY, they can Special Summon 1 monster from their GY. From hand: no LIGHT/DARK monster effects for the rest of the Duel. 1 per turn.',
    sources: [cardText('Dominus Spiral')],
  },
  {
    name: 'Anubis the Last Judge',
    section: 'upgrade',
    copies: 1,
    roles: ['searcher', 'boss', 'removal'],
    role: 'A second route to The Man with the Mark, and a 3000 body that punishes Spell/Trap destruction.',
    wants: '3+ differently-named Traps (or Temple) in your GY to summon it; Treasures of the Kings can search it.',
    enables: 'Send it from hand to add The Man with the Mark. On the field: if a Spell/Trap you control is destroyed by a card effect, destroy 1 card they control.',
    whenToUse: 'Late game as a beater; early as a Man with the Mark tutor.',
    mistake: 'Counting Treasures of the Kings in the GY as "Temple of the Kings" (its name only changes in the Field Zone).',
    interrupted: 'Its summon from hand/GY is inherent (Solemn Warning-able).',
    combos: ['The Man with the Mark', 'Treasures of the Kings', 'Merciless Scorpion of Serket'],
    beginner: 'Level 10 EARTH Fiend, 3000/0. Special Summon from hand/GY while 3+ differently-named "Temple of the Kings"/Traps are in your GY, by placing 2 of them on the bottom of the Deck. Send from hand: add The Man with the Mark. If a Spell/Trap you control is destroyed by card effect: destroy 1 opponent card. Hard OPT each.',
    sources: [cardText('Anubis the Last Judge'), cardText('Treasures of the Kings', 'This card\'s name becomes "Temple of the Kings" while in the Field Zone.')],
  },
  {
    name: 'Merciless Scorpion of Serket',
    section: 'upgrade',
    copies: 1,
    roles: ['searcher', 'boss'],
    role: 'Searches Treasures of the Kings every turn from the field.',
    wants: 'Temple on your field and a Level 10+ monster in hand or Deck to banish (Anubis the Last Judge).',
    enables: 'A Treasures (or Temple) search each Main Phase and a battle destroyer.',
    whenToUse: 'With Anubis the Last Judge in the Deck.',
    mistake: 'Adding it without a Level 10 in the deck.',
    interrupted: 'Its summon is inherent (Solemn Warning-able); its search is Ash/Purge-able.',
    combos: ['Anubis the Last Judge', 'Treasures of the Kings'],
    beginner: 'Level 6 EARTH Fairy, 2500/2000. Special Summon from hand by banishing a Level 10+ monster from hand/Deck while you control Temple (once per turn). Once per turn in your Main Phase: add Temple of the Kings or a Spell that mentions it. When it battles: destroy that monster and gain half its original ATK.',
    sources: [cardText('Merciless Scorpion of Serket')],
  },
  {
    name: 'Temple of the Kings',
    section: 'upgrade',
    copies: 1,
    roles: ['engine'],
    role: 'The original Temple: activate 1 Trap the turn it was Set.',
    wants: 'The Man with the Mark can fetch it.',
    enables: 'Setting and flipping an Apophis on your own turn (a Normal Monster for Drillbeam, Divine Serpent material).',
    whenToUse: 'Going second, to use a freshly Set Trap immediately.',
    mistake: '—',
    interrupted: 'A Continuous Spell: destroyable (The Man with the Mark protects "Temple of the Kings" you control from card effects).',
    combos: ['The Man with the Mark', 'Apophis the Serpent'],
    beginner: 'Continuous Spell. You can activate 1 Trap Card the turn it was Set. (Its second effect needs Mystical Beast of Serket.)',
    sources: [cardText('Temple of the Kings')],
  },
  {
    name: 'Embodiment of Apophis',
    section: 'upgrade',
    copies: 1,
    roles: ['trap-monster'],
    role: 'A third Apophis Trap name: Apophis the Serpent\'s GY effect searches it, and Divine Serpent can Set it.',
    wants: 'Apophis the Serpent to go to the GY.',
    enables: 'Divine Serpent Apophis Setting 3 different names.',
    whenToUse: 'Main Phase of either player.',
    mistake: 'Trying it in the Battle Phase (Main Phase only).',
    interrupted: 'Its activation includes a Special Summon (Impulse/Warning).',
    combos: ['Apophis the Serpent', 'Divine Serpent Apophis'],
    beginner: 'Continuous Trap. During either player\'s Main Phase: Special Summon it as a Normal Monster (Reptile/EARTH/Level 4/1600/1800; still a Trap).',
    sources: [cardText('Embodiment of Apophis'), cardText('Apophis the Serpent', 'If this card is sent to the GY: You can add 1 "Embodiment of Apophis"')],
  },
  {
    name: 'Rainbow Bridge Bifrost',
    section: 'upgrade',
    copies: 1,
    roles: ['searcher'],
    role: 'Another Field Spell search (Treasures of the Kings).',
    wants: '3 Level 10+ monsters in your Extra Deck including a LIGHT Synchro. This Extra Deck has none (Xyz Monsters have Ranks, not Levels), so it needs Extra Deck changes.',
    enables: 'A fifth Treasures.',
    whenToUse: 'Only with the matching Extra Deck.',
    mistake: 'Adding it without changing the Extra Deck.',
    interrupted: 'Ash/Purge (add from Deck).',
    combos: ['Treasures of the Kings'],
    beginner: 'Normal Spell. Banish 3 Level 10+ monsters from your Extra Deck, including a LIGHT Synchro; add 1 Field Spell from your Deck. 1 per turn.',
    sources: [cardText('Rainbow Bridge Bifrost')],
  },
  {
    name: 'Gemini Elf',
    section: 'upgrade',
    copies: 1,
    roles: ['extender'],
    role: 'A second Normal Monster for the Primite cards.',
    wants: 'Primite Lordly Lode.',
    enables: 'Another Drillbeam reveal and +300 more for Lode once it is in the GY with Angel Trumpeter.',
    whenToUse: 'Lode target when Trumpeter is used.',
    mistake: '—',
    interrupted: '—',
    combos: ['Primite Lordly Lode', 'Primite Drillbeam'],
    beginner: 'Level 4 EARTH Spellcaster Normal Monster, 1900/900.',
    sources: [cardText('Gemini Elf')],
  },
];

// =============================================================================================
// Stages
// =============================================================================================

export const ODION_ACADEMY: AcademyStage[] = [
  // -------------------------------------------------------------------------------------------
  {
    id: 'oa-meet',
    order: 1,
    title: 'Meet the deck',
    goal: 'Know what Primite Odion does, how it wins, and its three packages.',
    cards: ['Treasures of the Kings', 'Apophis the Serpent', 'Apophis the Swamp Deity', 'The Man with the Mark', 'Divine Serpent Apophis'],
    lessons: [
      {
        heading: 'A trap deck from the pharaoh\'s temple',
        body:
          'You Set cards, pass, and punish whatever the opponent tries. Your Apophis Traps turn into monsters, a pharaoh\'s temple protects them, and a stack of negation Traps stops their searches, summons and effects.\n\nYou win by attacking with the monsters your Traps become, or by wiping their board with Verdict of Anubis.',
        sources: [guide('intro')],
      },
      {
        heading: 'The three packages',
        body:
          'Temple + Apophis: Treasures of the Kings, The Man with the Mark, Apophis the Serpent, Apophis the Swamp Deity, Verdict of Anubis, and Divine Serpent Apophis in the Extra Deck.\n\nPrimite: Primite Dragon Ether Beryl, Primite Lordly Lode, Primite Drillbeam, Angel Trumpeter. Your second engine and your removal.\n\nInteraction: Dominus Purge / Impulse, Songs of the Dominators, Solemn Warning, Infinite Impermanence, Ash Blossom, Inspector Boarder.',
      },
      {
        heading: 'By the numbers',
        body: '40 cards: 8 monsters, 12 Spells, 20 Traps. It is the list that won the Greenville WCQ Regional (January 2026), made legal for the 2026-09-21 list: Inspector Boarder and I:P Masquerena replace two cards that are now Forbidden.',
        sources: [guide('intro'), { kind: 'research', ref: 'work/redteam/ODION_real.json' }],
      },
      {
        heading: 'One honest warning',
        body: 'This list won before Kewl Tune, Elfnote and Light and Darkness Ritual took over. It has not been tested against them. The Academy and Matchup Lab teach you where each of those decks is weak to your cards.',
        sources: [guide('§6')],
      },
    ],
    checks: [
      {
        id: 'oa-meet-q1',
        prompt: 'How does Primite Odion usually win?',
        options: [
          { id: 'a', text: 'Attacking with the monsters its Traps become, or wiping and burning with Verdict of Anubis.', correct: true, why: 'Both are in the player guide\'s summary.' },
          { id: 'b', text: 'A long Special Summon combo into a big Extra Deck board.', correct: false, why: 'Odion Special Summons little; it wins through Traps.' },
          { id: 'c', text: 'Decking the opponent out.', correct: false, why: 'Not a plan here.' },
        ],
        sources: [guide('intro')],
      },
      {
        id: 'oa-meet-q2',
        prompt: 'Which card is NOT part of the Temple/Apophis package?',
        options: [
          { id: 'a', text: 'Primite Drillbeam.', correct: true, why: 'It belongs to the Primite package.' },
          { id: 'b', text: 'The Man with the Mark.', correct: false, why: 'Temple package.' },
          { id: 'c', text: 'Verdict of Anubis.', correct: false, why: 'Temple package: its wipe needs Temple of the Kings.' },
        ],
      },
    ],
    scenarios: [],
  },

  // -------------------------------------------------------------------------------------------
  {
    id: 'oa-temple',
    order: 2,
    title: 'The Temple board',
    goal: 'Activate Treasures of the Kings, meet its search condition, and protect the board with The Man with the Mark.',
    cards: ['Treasures of the Kings', 'The Man with the Mark', 'Terraforming', 'Verdict of Anubis'],
    lessons: [
      {
        heading: 'Treasures of the Kings does three jobs',
        body:
          'When you activate it, Set 1 Apophis Trap from your Deck. While it sits in the Field Zone its name is "Temple of the Kings", which switches on your other cards. And once per turn, with 2+ Set cards on your field (or a Trap in your GY), it adds The Man with the Mark from your Deck.\n\nOnly 1 Treasures activation per turn.',
        cards: ['Treasures of the Kings'],
        sources: [cardText('Treasures of the Kings')],
      },
      {
        heading: 'Getting to 2 Set cards',
        body: 'The Apophis Trap it just Set is one. Set one more card from your hand and the search is live. A face-down monster is a Set card too.',
        sources: [rulebook('Glossary: Set')],
      },
      {
        heading: 'The Man with the Mark',
        body:
          'Normal Summon it: take Verdict of Anubis (a Trap that mentions Temple) from the Deck. While you control Temple, it and your Apophis monsters cannot be destroyed by battle or card effects, and your Temple cannot be destroyed by card effects.\n\nThat makes destruction-based board wipes and attacks bounce off your board. It does not stop banish, bounce, Tributes or being used as Fusion Material.',
        cards: ['The Man with the Mark'],
        sources: [cardText('The Man with the Mark'), digest('Effect types')],
      },
      {
        heading: 'What they can hit',
        body: 'Setting Apophis from the Deck is not a search: Ash, Droll and Dominus Purge cannot touch it. The Treasures search and the Man\'s search both add from the Deck: those are their Ash targets. Lead with Terraforming if you have it, to draw the Ash out.',
        sources: [cardText('Ash Blossom & Joyous Spring'), metaMap('M1_map Line A step 2', 'This is a Set, not an add')],
      },
    ],
    checks: [
      {
        id: 'oa-temple-q1',
        prompt: 'You activated Treasures of the Kings (it Set Apophis the Serpent) and have nothing else on the field. Can you use its search now?',
        options: [
          { id: 'a', text: 'Not yet: you need 2+ Set cards (or a Trap in your GY). Set one more card first.', correct: true, why: 'The Set Apophis is only one Set card.' },
          { id: 'b', text: 'Yes: the Field Spell counts as a Set card.', correct: false, why: 'Treasures is face-up.' },
        ],
        sources: [cardText('Treasures of the Kings')],
      },
      {
        id: 'oa-temple-q2',
        prompt: 'With Temple and The Man with the Mark on your field, which of these removes your Apophis the Serpent monster?',
        options: [
          { id: 'a', text: 'Black Chaos banishing 2 cards you control.', correct: true, why: 'Banish is not destruction.' },
          { id: 'b', text: 'Lightning Storm destroying all your Attack Position monsters.', correct: false, why: 'Destruction by a card effect: protected.' },
          { id: 'c', text: 'A 3000 ATK monster attacking it.', correct: false, why: 'Cannot be destroyed by battle (you still take damage if it is in Attack Position).' },
        ],
        sources: [cardText('The Man with the Mark'), cardText('Black Chaos', 'You can banish 2 cards your opponent controls.')],
      },
      {
        id: 'oa-temple-q3',
        prompt: 'Which of these steps can the opponent Ash Blossom?',
        options: [
          { id: 'a', text: 'Treasures adding The Man with the Mark.', correct: true, why: 'Add from the Deck to the hand.' },
          { id: 'b', text: 'Treasures Setting Apophis the Serpent.', correct: false, why: 'Setting is not an Ash category.' },
          { id: 'c', text: 'Normal Summoning The Man with the Mark.', correct: false, why: 'A Summon is not an activation.' },
        ],
        sources: [cardText('Ash Blossom & Joyous Spring')],
      },
    ],
    scenarios: [
      {
        id: 'oa-temple-table',
        title: 'Build the Temple',
        board: {
          turn: 1,
          turnPlayer: 'you',
          phase: 'main1',
          you: {
            lp: 8000,
            hand: ['Treasures of the Kings', 'Solemn Warning', 'Dominus Purge', 'Infinite Impermanence', 'Ash Blossom & Joyous Spring'],
            deck: ['Apophis the Serpent', 'Apophis the Swamp Deity', 'The Man with the Mark', 'Verdict of Anubis'],
          },
          opp: { lp: 8000, handHidden: 5 },
          note: 'Going first. The opponent holds no relevant hand traps in this tutorial.',
        },
        learnerTask: 'Set up Treasures, The Man with the Mark and Verdict of Anubis, then Set your Traps and end your turn.',
        guidedSteps: [
          'Activate Treasures of the Kings; Set Apophis the Serpent from the Deck.',
          'Set Solemn Warning from your hand. You now have 2 Set cards.',
          'Treasures\' search: add The Man with the Mark.',
          'Normal Summon The Man with the Mark (Defense Position); add Verdict of Anubis.',
          'Set Verdict of Anubis, Dominus Purge and Infinite Impermanence. Keep Ash in hand. End turn.',
        ],
        expected: [
          {
            action: 'Treasures (Set Serpent) → Set a card → search Man → Normal Summon Man → add Verdict → Set Verdict, Purge, Impermanence; hold Ash',
            grade: 'optimal',
            why: 'Five Traps in five zones, Temple protected, Verdict live (Treasures + 4 other Spells/Traps), and Ash still in hand for their turn.',
          },
          {
            card: 'Dominus Purge',
            action: 'Keep Purge in hand instead of Setting it',
            grade: 'suboptimal',
            why: 'Using it from hand forbids FIRE monster effects for the Duel: your Ash would die. Set it.',
          },
          {
            card: 'Infinite Impermanence',
            action: 'Keep Impermanence in hand',
            grade: 'wrong',
            why: 'From hand it needs you to control no cards. You will control cards, so it must be Set.',
          },
        ],
        debrief: 'Five Set cards and a protected Temple. Every one of their first plays now walks into something.',
        sources: [guide('§2 going first'), cardText('Infinite Impermanence', 'If you control no cards, you can activate this card from your hand.')],
      },
    ],
  },

  // -------------------------------------------------------------------------------------------
  {
    id: 'oa-apophis',
    order: 3,
    title: 'Apophis: Traps that become monsters',
    goal: 'Use Apophis the Serpent and Apophis the Swamp Deity on the opponent\'s turn, and know what a trap monster is.',
    cards: ['Apophis the Serpent', 'Apophis the Swamp Deity'],
    lessons: [
      {
        heading: 'What a trap monster is',
        body:
          'When activated, an Apophis Trap Special Summons itself as a Normal Monster. On the field it is a monster in a Main Monster Zone (it can attack, block, be Tributed or be used as material) and it is still a Trap card. When it leaves the field it goes to the GY as a Trap.\n\nBecause it is a Normal Monster, it switches on Primite Drillbeam without a reveal and gets Primite Lordly Lode\'s ATK boost.',
        sources: [cardText('Apophis the Serpent', '(this card is also still a Trap)'), { kind: 'research', ref: 'docs/ODION_PLAN.md §5 (trap monsters)' }],
      },
      {
        heading: 'Apophis the Serpent: one Trap, two plays',
        body:
          'Flip it: it becomes a Level 4 1600/1800 monster, then you can Set an Apophis Trap from your Deck except another Serpent, and that card can be activated this turn. In this list that is Apophis the Swamp Deity.\n\nIt has no phase limit. In the Battle Step, the new monster causes a replay.',
        sources: [cardText('Apophis the Serpent'), rulebook('Replay Rules during the Battle Step')],
      },
      {
        heading: 'Apophis the Swamp Deity: Main Phase negation',
        body:
          'Only in a Main Phase (either player\'s). It becomes a Level 6 2000/2200 monster, then you can negate face-up cards your opponent controls, up to the number of other Continuous Traps you control, until the end of the turn.\n\nIts negate does not target, so bosses that are "unaffected unless targeted" ignore it. A face-up Apophis the Serpent monster is still a Continuous Trap; the player guide counts it (see the judge-call note).',
        sources: [cardText('Apophis the Swamp Deity'), guide('§1')],
      },
      {
        heading: 'Their answers to your Apophis',
        body: 'Each Apophis activation includes a Special Summon, so their Dominus Impulse (M1 and M5 play 3) or a sided Solemn Warning (M3) can negate it. Ash Blossom cannot.',
        sources: [cardText('Dominus Impulse'), metaMap('M3_map §8', '3 Solemn Warning')],
      },
    ],
    checks: [
      {
        id: 'oa-apo-q1',
        prompt: 'On their turn you flip Apophis the Serpent and Set Apophis the Swamp Deity from your Deck. When can you activate that Swamp Deity?',
        options: [
          { id: 'a', text: 'This turn, but only during a Main Phase.', correct: true, why: 'The Serpent lets it be activated this turn; the Swamp Deity itself is Main Phase only.' },
          { id: 'b', text: 'Right away, in any phase.', correct: false, why: 'The Swamp Deity says "During the Main Phase".' },
          { id: 'c', text: 'Not until your next turn.', correct: false, why: 'The Serpent\'s text makes it activatable this turn.' },
        ],
        sources: [cardText('Apophis the Serpent'), cardText('Apophis the Swamp Deity')],
      },
      {
        id: 'oa-apo-q2',
        prompt: 'Their Magician of Dark Chaos - Black Chaos and Mind Shuffle are face-up. You flip Apophis the Swamp Deity with one other Continuous Trap counted. What can it negate?',
        options: [
          { id: 'a', text: 'Mind Shuffle.', correct: true, why: 'MoDC protects their Spells/Traps from destruction and banishing, not from negation.' },
          { id: 'b', text: 'Magician of Dark Chaos.', correct: false, why: 'Unaffected by your activated effects unless they target it; the Swamp Deity does not target.' },
        ],
        sources: [cardText('Magician of Dark Chaos - Black Chaos'), cardText('Apophis the Swamp Deity')],
      },
      {
        id: 'oa-apo-q3',
        prompt: 'Their Diabellstar (2500) attacks directly. You flip Apophis the Serpent. Which position?',
        options: [
          { id: 'a', text: 'Defense (1800 DEF): if they attack it, you take no damage.', correct: true, why: 'You choose the position of a Special Summoned monster unless the card says otherwise.' },
          { id: 'b', text: 'Attack (1600 ATK).', correct: false, why: 'If attacked you would take 900 (and lose it unless The Man with the Mark + Temple protect it).' },
        ],
        sources: [rulebook('Special Summon', 'your choice of face-up Attack Position or face-up Defense Position')],
      },
    ],
    scenarios: [
      {
        id: 'oa-apo-table',
        title: 'Serpent into Swamp Deity',
        board: {
          turn: 2,
          turnPlayer: 'opp',
          phase: 'main1',
          you: {
            lp: 8000,
            fieldSpell: { card: 'Treasures of the Kings', faceUp: true },
            monsters: [
              { card: 'The Man with the Mark', zone: 'M3', position: 'def', summonedBy: 'normal' },
              { card: 'Apophis the Serpent', zone: 'M2', position: 'def', trapMonster: true, summonedBy: 'special', summonedThisTurn: true, note: 'Flipped earlier this Main Phase in response to their Normal Summon.' },
            ],
            spellTraps: [
              { card: 'Apophis the Swamp Deity', zone: 'S1', faceUp: false, setThisTurn: true, note: 'Set by Apophis the Serpent: can be activated this turn.' },
              { card: 'Verdict of Anubis', zone: 'S2', faceUp: false },
            ],
          },
          opp: {
            lp: 8000,
            handHidden: 3,
            monsters: [{ card: 'Elfnote June Pride', zone: 'M3', position: 'atk', summonedBy: 'synchro', note: 'In their center zone.' }],
          },
          note: 'Their Main Phase 1. Your Serpent already resolved and Set the Swamp Deity.',
        },
        trigger: {
          by: 'opp',
          card: 'Elfnote June Pride',
          action: 'activates June Pride\'s Quick Effect: return itself to the Extra Deck, and if it does, Special Summon up to 1 Elfnote each from hand, Deck and GY.',
          tags: ['monsterEffectOnField', 'ssFromDeck', 'ssFromHand', 'ssFromGy'],
        },
        learnerTask: 'Stop June Pride from reloading their board.',
        guidedSteps: [
          'Chain Apophis the Swamp Deity (it is a Main Phase and the Serpent made it live this turn).',
          'It Special Summons itself, then negates June Pride (you control 1 other Continuous Trap: the Serpent monster).',
          'June Pride\'s effect resolves with its effects negated: nothing happens, and it stays in the center.',
        ],
        expected: [
          {
            card: 'Apophis the Swamp Deity',
            action: 'Chain it and negate June Pride',
            grade: 'optimal',
            why: 'June Pride is still face-up when the Swamp Deity resolves, so its effect is negated. This is choke point 4 of the Elfnote map.',
          },
          { card: 'Verdict of Anubis', action: 'Chain Verdict', grade: 'illegal', why: 'June Pride\'s effect is a monster effect, not a Spell/Trap Card activation.' },
          { action: 'Let it resolve', grade: 'wrong', why: 'They get 3 Elfnotes and a fresh set of Quick Effects.' },
        ],
        debrief:
          'Flip the Serpent early (in response to their first play) so the Swamp Deity is live when their real Main Phase effect comes. The Swamp Deity count uses the Serpent monster: see the judge-call note on its card.',
        sources: [metaMap('M3_map §5 choke 4'), cardText('Elfnote June Pride'), faq('11105', 'triage_b.md R7', 'An effect is not performed if its monster is face-up and negated at resolution')],
      },
    ],
  },

  // -------------------------------------------------------------------------------------------
  {
    id: 'oa-primite',
    order: 4,
    title: 'The Primite engine',
    goal: 'Use Ether Beryl, Lordly Lode and Drillbeam; know Lode\'s restriction.',
    cards: ['Primite Dragon Ether Beryl', 'Primite Lordly Lode', 'Primite Drillbeam', 'Angel Trumpeter'],
    lessons: [
      {
        heading: 'Ether Beryl and Lordly Lode',
        body:
          'Normal Summon Primite Dragon Ether Beryl: Set a Primite Spell/Trap from your Deck. Setting is not searching, so Ash cannot stop it.\n\nPrimite Lordly Lode searches a Primite card when activated, and once per turn Special Summons a Normal Monster (Angel Trumpeter) from hand, Deck or GY in Defense Position.',
        sources: [cardText('Primite Dragon Ether Beryl'), cardText('Primite Lordly Lode')],
      },
      {
        heading: 'Lode\'s restriction',
        body: 'After Lode\'s summon effect, you cannot activate the effects of Special Summoned monsters on the field for the rest of the turn: Divine Serpent Apophis, Ancient Fairy Life Dragon, Link Monsters. It does not affect your opponent. Plan it for turns where you only need the body.',
        sources: [cardText('Primite Lordly Lode', 'also you cannot activate the effects of Special Summoned monsters on the field this turn')],
      },
      {
        heading: 'Primite Drillbeam',
        body:
          'Reveal a Primite card or Normal Monster in hand, or control a Normal Monster (your Apophis monsters count), then target a face-up card: negate its effects and banish it. Because it targets, it removes Black Luster Soldier and Magician of Dark Chaos. Because it banishes, it ignores "cannot be destroyed".\n\nIt is a Quick-Play: from hand only on your turn; Set, from your next opponent\'s turn.',
        sources: [cardText('Primite Drillbeam'), rulebook('Quick-Play Spell Cards'), guide('§2 going second')],
      },
    ],
    checks: [
      {
        id: 'oa-prim-q1',
        prompt: 'You Normal Summon Primite Dragon Ether Beryl and Set Primite Drillbeam from the Deck. When can you activate that Drillbeam?',
        options: [
          { id: 'a', text: 'From your opponent\'s next turn.', correct: true, why: 'A Quick-Play Set this turn cannot be activated this turn.' },
          { id: 'b', text: 'Right away.', correct: false, why: 'Set Quick-Plays wait a turn.' },
        ],
        sources: [rulebook('Quick-Play Spell Cards')],
      },
      {
        id: 'oa-prim-q2',
        prompt: 'Going second, your hand is Primite Drillbeam, Treasures of the Kings, Solemn Warning, Dominus Purge, Apophis the Serpent. You control nothing. Can you activate Drillbeam right now?',
        options: [
          { id: 'a', text: 'No: nothing in hand is a Primite card or a Normal Monster, and you control no Normal Monster.', correct: true, why: 'Apophis the Serpent in your hand is a Trap card; it is only a Normal Monster once it is on the field.' },
          { id: 'b', text: 'Yes: reveal Apophis the Serpent.', correct: false, why: 'In the hand it is a Trap, not a Normal Monster.' },
          { id: 'c', text: 'Yes: Drillbeam needs no reveal on your own turn.', correct: false, why: 'It always needs a reveal unless you control a Normal Monster (or a Level 5+ Primite monster).' },
        ],
        sources: [cardText('Primite Drillbeam')],
      },
      {
        id: 'oa-prim-q3',
        prompt: 'You used Lode to Special Summon Angel Trumpeter, then Tribute 2 Apophis monsters for Divine Serpent Apophis. Can you use Divine Serpent\'s Set effect this turn?',
        options: [
          { id: 'a', text: 'No: Lode stops you activating effects of Special Summoned monsters this turn.', correct: true, why: 'Divine Serpent is Special Summoned.' },
          { id: 'b', text: 'Yes: Lode only affects Angel Trumpeter.', correct: false, why: 'It covers all Special Summoned monsters on the field.' },
        ],
        sources: [cardText('Primite Lordly Lode')],
      },
    ],
    scenarios: [
      {
        id: 'oa-prim-table',
        title: 'Drillbeam the boss (going second)',
        board: {
          turn: 2,
          turnPlayer: 'you',
          phase: 'main1',
          you: {
            lp: 8000,
            hand: ['Primite Lordly Lode', 'Primite Drillbeam', 'Treasures of the Kings', 'Solemn Warning', 'Dominus Impulse', 'Songs of the Dominators'],
            deck: ['Primite Dragon Ether Beryl', 'Angel Trumpeter', 'Apophis the Serpent', 'The Man with the Mark', 'Verdict of Anubis'],
          },
          opp: {
            lp: 8000,
            handHidden: 3,
            monsters: [
              { card: 'Black Luster Soldier - Soldier of Light and Darkness', zone: 'M3', position: 'atk', summonedBy: 'ritual' },
            ],
            spellTraps: [{ card: 'Mind Shuffle', zone: 'S2', faceUp: true }],
            gy: ['Skull Archfiend of Chaos', 'Griffoh'],
          },
          note: 'Going second, your first turn. Mind Shuffle already used its search this turn cycle; assume they hold no Ritual monster for its swap.',
        },
        learnerTask: 'Remove Black Luster Soldier, then build your Temple board.',
        guidedSteps: [
          'Activate Primite Lordly Lode: add Primite Dragon Ether Beryl.',
          'Activate Primite Drillbeam, revealing Ether Beryl: target Black Luster Soldier. It is negated and banished (Drillbeam targets).',
          'Activate Treasures of the Kings: Set Apophis the Serpent. Set a card (2 Set cards): add The Man with the Mark.',
          'Normal Summon The Man with the Mark: add Verdict of Anubis. Set your Traps.',
        ],
        expected: [
          {
            action: 'Lode (add Ether Beryl) → Drillbeam BLS (reveal Ether Beryl) → Treasures → Set card → Man → Verdict → Set Traps',
            grade: 'optimal',
            why: 'Drillbeam is one of your few answers to BLS, and Lode gives you the card to reveal without using the Lode summon (no restriction on your turn).',
          },
          {
            card: 'Primite Lordly Lode',
            action: 'Also use Lode\'s summon (Angel Trumpeter) to Drillbeam without revealing',
            grade: 'reasonable',
            why: 'Works too, but then you cannot use effects of Special Summoned monsters this turn (not needed here) and Trumpeter is exposed to Ash.',
          },
          { card: 'Primite Drillbeam', action: 'Target Mind Shuffle', grade: 'suboptimal', why: 'BLS is the bigger threat and it banishes one of your cards every time it is Special Summoned.' },
        ],
        debrief: 'Targeting beats "unaffected unless targeted". Drillbeam + the Temple board is your standard going-second turn.',
        sources: [cardText('Black Luster Soldier - Soldier of Light and Darkness'), guide('§2 going second')],
      },
    ],
  },

  // -------------------------------------------------------------------------------------------
  {
    id: 'oa-turn-first',
    order: 5,
    title: 'Core turn: going first',
    goal: 'Play the standard going-first turn, and the fallbacks when you do not draw Treasures.',
    cards: ['Treasures of the Kings', 'The Man with the Mark', 'Verdict of Anubis', 'Primite Dragon Ether Beryl', 'Inspector Boarder'],
    lessons: [
      {
        heading: 'The standard turn (4 steps)',
        body:
          '1. Activate Treasures of the Kings: Set an Apophis Trap from your Deck (usually the Serpent).\n2. Set a card from your hand: 2 Set cards, so Treasures searches The Man with the Mark.\n3. Normal Summon The Man with the Mark: add Verdict of Anubis.\n4. Set your Traps and pass. Keep Ash Blossom in hand.',
        sources: [guide('§2 going first')],
      },
      {
        heading: 'Without Treasures',
        body:
          'Terraforming finds it. Pot of Prosperity / Pot of Extravagance dig for it (Extravagance at the very start of Main Phase 1).\n\nNo Field Spell at all: Normal Summon Primite Dragon Ether Beryl and Set Primite Lordly Lode (activate it: add Drillbeam) or Set Drillbeam for their turn. Then Set your Traps.',
        sources: [cardText('Terraforming'), cardText('Pot of Extravagance'), cardText('Primite Dragon Ether Beryl')],
      },
      {
        heading: 'Man with the Mark or Inspector Boarder?',
        body:
          'Both want your Normal Summon, and Boarder cannot be summoned once you control a monster. Against decks that live on monster effects (Elfnote, Kewl Tune, Blitzclique, Branded, Invoked) Boarder can be stronger than Verdict. Against Sky Striker (27 Spells) take the Man and Verdict. Light and Darkness Ritual is hurt by both: Griffoh and Skull Archfiend are hand/GY monster effects, and its Ritual Spell is a Spell.\n\nIf you summon Boarder first, you can still activate Treasures and Set Traps; the Man stays in hand (under your own Boarder its search would count against your limit).',
        cards: ['Inspector Boarder', 'The Man with the Mark'],
        sources: [cardText('Inspector Boarder'), metaMap('M3_map §6 (d) monster effects 5; M2_map §6 (d′) 5'), metaMap('M1_map §6 (d) Spells 5 and monster effects (hand/GY) 5; M4_map §6 (d) Spells 5, monster-activation lock 3')],
      },
      {
        heading: 'Where each card goes',
        body: 'Set: Solemn Warning, Dominus Purge/Impulse (avoid their from-hand drawbacks), Songs, Infinite Impermanence (from hand it needs you to control no cards), Verdict.\nHold: Ash Blossom, Drillbeam if you have no way to Set it.',
        sources: [cardText('Infinite Impermanence'), cardText('Dominus Purge'), cardText('Dominus Impulse')],
      },
    ],
    checks: [
      {
        id: 'oa-first-q1',
        prompt: 'Going first with Treasures, Solemn Warning, Dominus Impulse, Songs of the Dominators, Ash Blossom. After Treasures Sets Apophis the Serpent, what do you Set to turn on the search?',
        options: [
          { id: 'a', text: 'Any one of Warning, Impulse or Songs. They are all getting Set anyway.', correct: true, why: 'Any Set card counts. Keep Ash in hand.' },
          { id: 'b', text: 'Ash Blossom as a Set monster.', correct: false, why: 'It would count as a Set card, but Ash only works from your hand.' },
        ],
        sources: [cardText('Treasures of the Kings')],
      },
      {
        id: 'oa-first-q2',
        prompt: 'No Field Spell in hand. You Normal Summon Primite Dragon Ether Beryl and its effect Sets Primite Lordly Lode from your Deck. Can you activate that Lode this turn?',
        options: [
          { id: 'a', text: 'Yes: a Set Continuous Spell can be activated the turn it is Set. Its activation adds Primite Drillbeam, which you then Set for their turn.', correct: true, why: 'Only Quick-Play Spells (and Traps) must wait a turn after being Set.' },
          { id: 'b', text: 'No: Set cards can never be used the turn they are Set.', correct: false, why: 'That rule is for Traps and Quick-Play Spells.' },
        ],
        explanation: 'Zones: Lode + Drillbeam + 3 Traps fill your 5 Spell & Trap Zones. Keep the weakest Trap in hand for next turn.',
        sources: [cardText('Primite Dragon Ether Beryl'), cardText('Primite Lordly Lode'), rulebook('The Difference between Set Spell Cards and Set Trap Cards', 'Spell Cards can be activated during the Main Phases even in the same turn that you Set them (except for Quick-Play Spell Cards).')],
      },
    ],
    scenarios: [
      {
        id: 'oa-first-table',
        title: 'Turn 1 with Treasures and Ether Beryl',
        board: {
          turn: 1,
          turnPlayer: 'you',
          phase: 'main1',
          you: {
            lp: 8000,
            hand: ['Treasures of the Kings', 'Primite Dragon Ether Beryl', 'Dominus Impulse', 'Songs of the Dominators', 'Ash Blossom & Joyous Spring'],
            deck: ['Apophis the Serpent', 'The Man with the Mark', 'Verdict of Anubis', 'Primite Lordly Lode', 'Primite Drillbeam'],
          },
          opp: { lp: 8000, handHidden: 5 },
        },
        learnerTask: 'Choose your Normal Summon and finish your turn.',
        expected: [
          {
            card: 'The Man with the Mark',
            action: 'Treasures → Set Impulse → search Man → NS Man → add Verdict → Set Verdict and Songs; hold Ether Beryl and Ash',
            grade: 'optimal',
            why: 'Temple protection + Verdict. Ether Beryl stays in hand as next turn\'s Normal Summon and a Drillbeam reveal.',
          },
          {
            card: 'Primite Dragon Ether Beryl',
            action: 'Treasures → Set a card → search Man (keep it) → NS Ether Beryl → Set Drillbeam',
            grade: 'reasonable',
            why: 'Gives a Set Drillbeam for their turn, but no Verdict and no protection for your Temple.',
          },
        ],
        debrief: 'Only one Normal Summon: the Man with the Mark usually wins it on turn 1.',
        sources: [guide('§2 going first')],
      },
    ],
  },

  // -------------------------------------------------------------------------------------------
  {
    id: 'oa-turn-second',
    order: 6,
    title: 'Core turn: going second',
    goal: 'Use hand traps on their turn, break one threat, then build your Temple board.',
    cards: ['Dominus Purge', 'Infinite Impermanence', 'Ash Blossom & Joyous Spring', 'Primite Drillbeam', 'Super Starslayer TY-PHON - Sky Crisis'],
    lessons: [
      {
        heading: 'Their turn: hit the choke point',
        body:
          'Use your hand traps on their first key search or Deck summon, not on the first card they play. Dominus Purge on their first search (from hand: it needs them to control a card). Infinite Impermanence from hand while you still control no cards. Ash Blossom on a search or Deck summon.\n\nThe Matchup Lab lists each deck\'s choke points.',
        sources: [guide('§2 going second'), cardText('Dominus Purge'), cardText('Infinite Impermanence')],
      },
      {
        heading: 'Order your hand traps',
        body: 'Infinite Impermanence from hand needs you to control no cards. A Dominus activated from your hand sits on your field until it resolves, so Impermanence cannot come after it in the same chain. Lead with Impermanence.\n\nIf you hold Ash and Dominus Purge, use Ash first: Purge from hand shuts off Ash (FIRE) for the rest of the Duel.',
        sources: [cardText('Infinite Impermanence'), rulebook('Normal Spell Cards', 'placing it face-up on the field'), cardText('Dominus Purge')],
      },
      {
        heading: 'Your turn: break, then build',
        body:
          'Primite Drillbeam their best face-up card (it targets, so it hits Black Luster Soldier). If they Special Summoned 2+ monsters from the Extra Deck, Super Starslayer TY-PHON - Sky Crisis made from your highest-ATK monster stops every 3000+ ATK monster\'s effects.\n\nThen play the Treasures board and Set your Traps.',
        sources: [guide('§2 going second'), cardText('Super Starslayer TY-PHON - Sky Crisis')],
      },
    ],
    checks: [
      {
        id: 'oa-second-q1',
        prompt: 'Going second, their turn 1. You hold Infinite Impermanence and Dominus Purge and control no cards. They Normal Summon a monster that activates a search on the field. You want both negations in this chain. In which order?',
        options: [
          { id: 'a', text: 'Impermanence first, then Dominus Purge.', correct: true, why: 'Once Purge is on your field, you "control a card" and Impermanence cannot come from your hand.' },
          { id: 'b', text: 'Dominus Purge first, then Impermanence.', correct: false, why: 'Illegal: Purge on your field blocks Impermanence from the hand.' },
        ],
        sources: [cardText('Infinite Impermanence')],
      },
      {
        id: 'oa-second-q2',
        prompt: 'They ended with Kewl Tune B2B (3200) after 4 Synchro Summons. Your hand has The Man with the Mark. What does TY-PHON do for you?',
        options: [
          { id: 'a', text: 'Normal Summon the Man, make TY-PHON from it: while TY-PHON is on the field, B2B\'s effects cannot be activated.', correct: true, why: 'They Special Summoned 2+ from the Extra Deck last turn; B2B has 3000+ ATK.' },
          { id: 'b', text: 'Nothing: TY-PHON needs two Level 12 monsters.', correct: false, why: 'Its alternate summon uses 1 monster you control with the highest ATK.' },
        ],
        explanation: 'After TY-PHON you cannot Normal or Special Summon for the rest of the turn, so make it last. The Man\'s search is a monster effect, so B2B (which responds to your monster effects) gets a window if you activate it first; the search is optional.',
        sources: [cardText('Super Starslayer TY-PHON - Sky Crisis'), cardText('Kewl Tune B2B')],
      },
    ],
    scenarios: [
      {
        id: 'oa-second-table',
        title: 'Purge the first search',
        board: {
          turn: 1,
          turnPlayer: 'opp',
          phase: 'main1',
          you: { lp: 8000, hand: ['Dominus Purge', 'Treasures of the Kings', 'Solemn Warning', 'Apophis the Swamp Deity', 'Primite Lordly Lode'] },
          opp: {
            lp: 8000,
            handHidden: 4,
            spellTraps: [{ card: 'Mind Shuffle', zone: 'S3', faceUp: true, note: 'Set by Griffoh (discarded) and activated.' }],
            gy: ['Griffoh'],
            deck: ['Skull Archfiend of Chaos', 'Magician of Dark Chaos - Black Chaos', 'Light and Darkness Ritual'],
          },
          note: 'M1 Line A. You did nothing to Griffoh\'s Set (it is not a search).',
        },
        trigger: {
          by: 'opp',
          card: 'Mind Shuffle',
          action: 'activates Mind Shuffle\'s search effect: add Skull Archfiend of Chaos, then discard 1.',
          tags: ['faceUpSpellTrapEffect', 'search'],
        },
        learnerTask: 'Stop their line.',
        expected: [
          {
            card: 'Dominus Purge',
            action: 'Activate from hand (they control Mind Shuffle): negate the search',
            grade: 'optimal',
            why: 'Choke point 2 of the M1 map: without Skull, there is no Ritual boss this turn. You hold no Ash, so the FIRE/DARK/WATER drawback costs you little in this hand.',
          },
          { action: 'Let the search resolve and Purge Skull Archfiend\'s GY add instead', grade: 'reasonable', why: 'Also a real stop (choke 3): LaDR still reaches their GY as a cost, but no Ritual monster is added. Hitting the first search is simpler: Mind Shuffle could have fetched the Ritual monster directly.' },
        ],
        debrief: 'A single negate on Mind Shuffle\'s search usually leaves a one-starter M1 hand with "hand traps only".',
        sources: [metaMap('M1_map §5 choke 2 and key point'), cardText('Mind Shuffle')],
      },
    ],
  },

  // -------------------------------------------------------------------------------------------
  {
    id: 'oa-dominus',
    order: 7,
    title: 'The Dominus rules',
    goal: 'Know what each Dominus card hits, when its "destroy" clause works, and what its from-hand drawback costs you.',
    cards: ['Dominus Purge', 'Dominus Impulse', 'Songs of the Dominators'],
    lessons: [
      {
        heading: 'Three negates',
        body:
          'Dominus Purge: any card or effect that adds from the Deck to the hand.\nDominus Impulse: any card or effect that Special Summons.\nSongs of the Dominators: a monster effect your opponent activates on the field.\n\nEach can be activated from your hand (Purge/Impulse: if they control a card; Songs: if you have no monsters in your GY). Each is 1 per turn by name.',
        sources: [cardText('Dominus Purge'), cardText('Dominus Impulse'), cardText('Songs of the Dominators')],
      },
      {
        heading: 'The drawbacks (from hand only)',
        body:
          'Purge: no DARK, WATER or FIRE monster effects for you for the rest of the Duel. Your EARTH core is fine, but your Ash Blossoms (FIRE), Evolzar Lars (FIRE) and DARK Extra Deck monsters (TY-PHON, Time Thief Redoer, S:P Little Knight, I:P Masquerena) are switched off.\n\nImpulse: no LIGHT, EARTH or WIND monster effects for the rest of the Duel. That kills The Man with the Mark, Ether Beryl and Divine Serpent Apophis. Set it and flip it instead, unless it saves the game.\n\nSongs: no monster effects from your hand, GY or banishment until the end of the next turn (Ash, side-deck hand traps).\n\nThe drawback applies even if the negate fails.',
        sources: [guide('§4'), faq('20555', 'red-team S1_rt_a.md', 'the lock applies even if the negate fails')],
      },
      {
        heading: 'The "Trap in GY" bonus',
        body: 'Purge and Impulse also destroy the card if a Trap is already in your GY; Songs then adds a Dominus card from your Deck. The Dominus being resolved is still on the field, so it does not count. Once you have used any Trap this Duel, you usually have one.',
        sources: [cardText('Dominus Impulse', 'then if you have a Trap in your GY, destroy that card'), cardText('Songs of the Dominators', 'then if you have a Trap in your GY, you can add 1 "Dominus" card')],
      },
      {
        heading: 'What they cannot hit',
        body: 'Sets and placements from the Deck (Griffoh Setting Mind Shuffle, Tinia placing Welcome Home, Virakam Setting Sword). Impulse cannot hit inherent summons: that is Solemn Warning\'s job. Songs cannot hit hand traps or GY effects.',
        sources: [metaMap('M1_map Line A step 2'), metaMap('M3_map §5 choke 7'), metaMap('M8_map §5 CP9')],
      },
      {
        heading: 'Opponents play them too',
        body: 'Light and Darkness Ritual and Mitsurugi run 3 Dominus Impulse (they can negate your Apophis activations and Lordly Lode\'s summon). Blitzclique runs 3 Dominus Purge (your Treasures and Man with the Mark searches).',
        sources: [metaMap('M1_map rep list'), metaMap('M5_map §2'), metaMap('M6_map §2')],
      },
    ],
    checks: [
      {
        id: 'oa-dom-q1',
        prompt: 'You activate Dominus Impulse from your hand to stop their Ritual Spell. What does it cost you for the rest of the Duel?',
        options: [
          { id: 'a', text: 'You cannot activate effects of your LIGHT, EARTH and WIND monsters: The Man with the Mark, Ether Beryl, Divine Serpent Apophis.', correct: true, why: 'Your deck\'s monsters are EARTH.' },
          { id: 'b', text: 'Nothing, because the negate worked.', correct: false, why: 'The drawback applies whenever you activated it from hand.' },
          { id: 'c', text: 'Only your LIGHT monsters.', correct: false, why: 'LIGHT, EARTH and WIND.' },
        ],
        sources: [cardText('Dominus Impulse')],
      },
      {
        id: 'oa-dom-q2',
        prompt: 'Which Odion card is shut off by activating Dominus Purge from your hand?',
        options: [
          { id: 'a', text: 'Ash Blossom & Joyous Spring (FIRE).', correct: true, why: 'Purge forbids DARK, WATER and FIRE monster effects.' },
          { id: 'b', text: 'The Man with the Mark (EARTH).', correct: false, why: 'EARTH is not in Purge\'s list.' },
          { id: 'c', text: 'Apophis the Serpent.', correct: false, why: 'It is a Trap; its effects are not monster effects.' },
        ],
        sources: [cardText('Dominus Purge'), cardText('Ash Blossom & Joyous Spring')],
      },
      {
        id: 'oa-dom-q3',
        prompt: 'Their Griffoh is discarded to Set Mind Shuffle from the Deck. Can Dominus Purge negate that?',
        options: [
          { id: 'a', text: 'No: Setting from the Deck is not adding to the hand.', correct: true, why: 'Wait for Mind Shuffle\'s search.' },
          { id: 'b', text: 'Yes: it takes a card from the Deck.', correct: false, why: 'Purge needs "adds a card from the Deck to the hand".' },
        ],
        sources: [metaMap('M1_map Line A step 2')],
      },
    ],
    scenarios: [
      {
        id: 'oa-dom-table',
        title: 'Which Dominus?',
        board: {
          turn: 2,
          turnPlayer: 'opp',
          phase: 'main1',
          you: {
            lp: 8000,
            fieldSpell: { card: 'Treasures of the Kings', faceUp: true },
            monsters: [{ card: 'The Man with the Mark', zone: 'M3', position: 'def', summonedBy: 'normal' }],
            spellTraps: [
              { card: 'Dominus Impulse', zone: 'S1', faceUp: false },
              { card: 'Dominus Purge', zone: 'S2', faceUp: false },
              { card: 'Songs of the Dominators', zone: 'S3', faceUp: false },
            ],
            gy: ['Solemn Warning'],
          },
          opp: {
            lp: 8000,
            handHidden: 4,
            monsters: [{ card: 'Kewl Tune Cue', zone: 'M1', position: 'atk', summonedBy: 'normal', summonedThisTurn: true }],
          },
        },
        trigger: {
          by: 'opp',
          card: 'Kewl Tune Cue',
          action: 'Cue\'s trigger: Special Summon Kewl Tune Reco from the Deck.',
          tags: ['monsterEffectOnField', 'ssFromDeck'],
        },
        learnerTask: 'Pick the Dominus card that does the most.',
        expected: [
          {
            card: 'Dominus Impulse',
            action: 'Negate the summon effect, then destroy Cue (Solemn Warning is in your GY)',
            grade: 'optimal',
            why: 'It negates the Deck summon and removes Cue, so Cue cannot be Synchro Material with a hand Tuner either.',
          },
          {
            card: 'Songs of the Dominators',
            action: 'Negate the monster effect, then add a Dominus from your Deck',
            grade: 'optimal',
            why: 'Also negates it and replaces itself, but Cue stays on the field as Synchro Material.',
          },
          { card: 'Dominus Purge', action: 'Activate', grade: 'illegal', why: 'Nothing is being added to the hand yet; save it for Reco\'s search.' },
        ],
        debrief: 'Cue\'s Deck summon is Kewl Tune\'s biggest choke point. Match the Dominus to the verb: summon = Impulse, search = Purge, on-field monster effect = Songs.',
        sources: [metaMap('M2_map §5 choke 1'), cardText('Kewl Tune Cue')],
      },
    ],
  },

  // -------------------------------------------------------------------------------------------
  {
    id: 'oa-warning',
    order: 8,
    title: 'Solemn Warning and Infinite Impermanence',
    goal: 'Use Warning on the summons nothing else can stop, and Impermanence on the monster that carries their turn.',
    cards: ['Solemn Warning', 'Infinite Impermanence', 'Solemn Judgment'],
    lessons: [
      {
        heading: 'Warning\'s job',
        body:
          'Solemn Warning negates a Summon (Normal, Tribute, or any Special Summon by procedure) or the activation of a Spell/Trap Card or monster effect that includes a Special Summon. 2000 LP each time.\n\nIt is your only main-deck answer to inherent summons: Black Chaos, Link and Synchro Summons, Elfnote Lucina entering the center, Diabellstar by its own procedure.',
        sources: [cardText('Solemn Warning'), guide('§4')],
      },
      {
        heading: 'Its blind spot',
        body: 'Warning names Spell/Trap Card activations and monster effects. An effect of an already face-up Spell/Trap (Hideout in the Sky, Coulomb\'s token, Elfnotes: Welcome Home\'s Deck summon, Mind Shuffle\'s swap) is neither. Use Dominus Impulse there.',
        sources: [cardText('Solemn Warning'), faq('10962', 'triage_b.md R11 (same card-activation wording)')],
      },
      {
        heading: 'Infinite Impermanence',
        body:
          'Target a face-up monster your opponent controls: its effects are negated until the end of the turn. Chained to its activated effect, that effect fails if the monster is still face-up. Set, it also negates Spell/Trap effects in its column.\n\nFrom hand only while you control no cards.',
        sources: [cardText('Infinite Impermanence'), faq('11105', 'triage_b.md R7')],
      },
    ],
    checks: [
      {
        id: 'oa-warn-q1',
        prompt: 'The opponent\'s face-up Hideout in the Sky, Coulomb activates its effect (Special Summon a Mech Beast Token to your field and search). Which of your cards can negate it?',
        options: [
          { id: 'a', text: 'Dominus Impulse or Dominus Purge.', correct: true, why: 'Both say "a card or effect is activated", and this effect both summons and searches.' },
          { id: 'b', text: 'Solemn Warning.', correct: false, why: 'This is an effect of a face-up Field Spell: neither a Spell Card activation nor a monster effect.' },
          { id: 'c', text: 'Verdict of Anubis.', correct: false, why: 'Not a Spell/Trap Card activation.' },
        ],
        sources: [cardText('Hideout in the Sky, Coulomb'), cardText('Solemn Warning'), metaMap('M6_map §5 choke 1', 'Ash, Dominus-type: the whole effect is negated, so no token either')],
      },
      {
        id: 'oa-warn-q2',
        prompt: 'You hold 2500 LP. Can you activate Solemn Warning?',
        options: [
          { id: 'a', text: 'Yes: you can pay 2000.', correct: true, why: 'You will drop to 500.' },
          { id: 'b', text: 'No: you need more than 4000.', correct: false, why: 'That is not a rule; it just costs 2000.' },
        ],
        sources: [cardText('Solemn Warning')],
      },
    ],
    scenarios: [],
  },

  // -------------------------------------------------------------------------------------------
  {
    id: 'oa-verdict',
    order: 9,
    title: 'Verdict of Anubis',
    goal: 'Set up Verdict\'s conditions and pick the Spell/Trap Card worth it.',
    cards: ['Verdict of Anubis', 'Treasures of the Kings'],
    lessons: [
      {
        heading: 'The conditions',
        body:
          'Your opponent activates a Spell/Trap Card, while you control 3 or more OTHER Spells/Traps. Treasures of the Kings in the Field Zone counts; Set cards count.\n\nNegate the activation and destroy that card. Then, if you control Temple of the Kings, destroy as many of their monsters as possible, and burn them for half the total ORIGINAL ATK of the monsters actually destroyed.',
        sources: [cardText('Verdict of Anubis'), rulebook('Glossary: Original ATK')],
      },
      {
        heading: 'Best targets',
        body:
          'Light and Darkness Ritual (M1), Branded Fusion (M7), Sacred Spirit Sword Aiwass (M8), Sky Striker Mobilize - Engage! (M4), Mitsurugi Ritual (M5). And in games 2–3: Harpie\'s Feather Duster, Lightning Storm, Evenly Matched, Solemn Judgment.',
        sources: [guide('§3 gotcha 1'), metaMap('M1_map §6 (d) Spells 5')],
      },
      {
        heading: 'What it cannot hit',
        body:
          'Effects of face-up Spells/Traps (Mind Shuffle\'s search, Coulomb\'s ignition, Welcome Home\'s summon): they are not card activations. Cards "placed" face-up (Tinia, Breakaway). Super Polymerization (no responses allowed). Fusion Spells while Magical Meltdown is face-up (their activation cannot be negated).',
        sources: [faq('10962', 'triage_b.md R11'), cardText('Super Polymerization'), cardText('Magical Meltdown')],
      },
      {
        heading: 'The wipe skips unaffected monsters',
        body: 'The wipe does not target. Black Luster Soldier and Magician of Dark Chaos (unaffected unless targeted), and Black Chaos (with a Ritual Spell in their GY), survive and add nothing to the burn.',
        sources: [cardText('Black Luster Soldier - Soldier of Light and Darkness'), cardText('Black Chaos')],
      },
    ],
    checks: [
      {
        id: 'oa-verdict-q1',
        prompt: 'You control Treasures (Field Zone), Verdict (Set) and 2 other Set cards. They activate Harpie\'s Feather Duster. Is Verdict live?',
        options: [
          { id: 'a', text: 'Yes: Treasures + 2 Set cards = 3 other Spells/Traps.', correct: true, why: 'The Field Spell counts.' },
          { id: 'b', text: 'No: you need 3 Set cards besides Verdict.', correct: false, why: 'Face-up Spells/Traps count too.' },
        ],
        sources: [cardText('Verdict of Anubis')],
      },
      {
        id: 'oa-verdict-q2',
        prompt: 'Verdict negates their Ritual Spell. They control Black Luster Soldier (3000) and Diabellstar the Black Witch (2500). How much damage?',
        options: [
          { id: 'a', text: '1250: only Diabellstar is destroyed.', correct: true, why: 'BLS is unaffected by your non-targeting activated effects.' },
          { id: 'b', text: '2750.', correct: false, why: 'BLS is not destroyed, so it adds nothing.' },
          { id: 'c', text: '0: Verdict never burns.', correct: false, why: 'It burns half the destroyed monsters\' total original ATK.' },
        ],
        sources: [cardText('Verdict of Anubis'), cardText('Black Luster Soldier - Soldier of Light and Darkness')],
      },
    ],
    scenarios: [
      {
        id: 'oa-verdict-table',
        title: 'Verdict their backrow removal',
        board: {
          turn: 4,
          turnPlayer: 'opp',
          phase: 'main1',
          you: {
            lp: 6000,
            fieldSpell: { card: 'Treasures of the Kings', faceUp: true },
            monsters: [
              { card: 'The Man with the Mark', zone: 'M3', position: 'def', summonedBy: 'normal' },
              { card: 'Apophis the Serpent', zone: 'M2', position: 'def', trapMonster: true, summonedBy: 'special' },
            ],
            spellTraps: [
              { card: 'Verdict of Anubis', zone: 'S1', faceUp: false },
              { card: 'Solemn Warning', zone: 'S2', faceUp: false },
              { card: 'Dominus Purge', zone: 'S3', faceUp: false },
            ],
          },
          opp: {
            lp: 3000,
            handHidden: 2,
            monsters: [
              { card: 'Kewl Tune B2B', zone: 'M3', position: 'atk', summonedBy: 'synchro' },
              { card: 'Kewl Tune Crackle', zone: 'M2', position: 'atk', summonedBy: 'synchro' },
            ],
          },
          note: 'Game 2. They sided Harpie\'s Feather Duster.',
        },
        trigger: { by: 'opp', card: "Harpie's Feather Duster", action: "activates Harpie's Feather Duster.", tags: ['spellActivation', 'destroy'] },
        learnerTask: 'Answer it.',
        expected: [
          {
            card: 'Verdict of Anubis',
            action: 'Negate Harpie\'s, destroy it, destroy B2B and Crackle, burn (3200 + 800) / 2 = 2000',
            grade: 'optimal',
            why: 'Their backrow answer becomes your board wipe. They drop to 1000 with an empty field.',
          },
          { card: 'Solemn Warning', action: 'Activate', grade: 'illegal', why: 'Harpie\'s does not Special Summon.' },
        ],
        debrief: 'Games 2–3 are when Verdict shines: their side deck is full of Spell Cards aimed at your backrow.',
        sources: [cardText('Verdict of Anubis'), cardText('Kewl Tune B2B'), cardText('Kewl Tune Crackle'), metaMap('M2_map §8')],
      },
    ],
  },

  // -------------------------------------------------------------------------------------------
  {
    id: 'oa-divine',
    order: 10,
    title: 'Divine Serpent Apophis',
    goal: 'Summon it from two Apophis monsters, reload your Traps, and time its destroy.',
    cards: ['Divine Serpent Apophis', 'Apophis the Serpent', 'Apophis the Swamp Deity'],
    lessons: [
      {
        heading: 'Summon it',
        body:
          'In your Main Phase, Tribute 2 "Apophis" monsters you control: Special Summon Divine Serpent Apophis (2800) from your Extra Deck. No Fusion Spell, no chain: only summon negation (Solemn Warning/Judgment) stops it. The two Apophis Traps go to your GY.',
        sources: [cardText('Divine Serpent Apophis'), digest('Summoning windows')],
      },
      {
        heading: 'Reload',
        body: 'Once per turn: target up to 3 Apophis Traps with different names in your GY and Set them. The two you just Tributed go straight back to your Spell & Trap Zone, ready for their turn (a Trap Set this turn cannot be activated this turn).',
        sources: [cardText('Divine Serpent Apophis', 'Once per turn: You can target up to 3 "Apophis" Traps with different names in your GY; Set them.'), rulebook('Normal Trap Cards')],
      },
      {
        heading: 'Punish every Trap',
        body:
          'Once per turn, if any Trap Card is activated (yours or theirs, not in the Damage Step), target 1 card your opponent controls and destroy it. It is a trigger: it activates after the chain with the Trap has resolved.\n\nIt targets, so it destroys Black Luster Soldier or Magician of Dark Chaos. It cannot touch Black Chaos with a Ritual Spell in their GY, or their Spells/Traps while MoDC is up.',
        sources: [cardText('Divine Serpent Apophis'), cardText('Magician of Dark Chaos - Black Chaos')],
      },
      {
        heading: 'Keep it alive',
        body: 'It is an "Apophis" monster: with The Man with the Mark and Temple, it cannot be destroyed by battle or card effects. Banish, bounce (Elfnote Lucina returns Level 6 or lower monsters: it goes back to your Extra Deck) and Super Polymerization still get it.',
        sources: [cardText('The Man with the Mark'), cardText('Elfnote Lucina', 'return 1 Level 6 or lower monster your opponent controls to the hand')],
      },
    ],
    checks: [
      {
        id: 'oa-div-q1',
        prompt: 'Your Main Phase: you control an Apophis the Serpent monster and an Apophis the Swamp Deity monster. Your GY has no Apophis Traps. Best sequence?',
        options: [
          { id: 'a', text: 'Tribute both for Divine Serpent, then use its Set effect on both Apophis Traps now in the GY.', correct: true, why: 'Tribute first so the GY has targets.' },
          { id: 'b', text: 'Use the Set effect first, then Tribute.', correct: false, why: 'The Set effect needs Divine Serpent on the field and Apophis Traps in the GY.' },
        ],
        sources: [cardText('Divine Serpent Apophis')],
      },
      {
        id: 'oa-div-q2',
        prompt: 'The opponent activates Evenly Matched (a Trap) at the end of their Battle Phase. You control Divine Serpent Apophis. What happens with its destroy?',
        options: [
          { id: 'a', text: 'After that chain resolves, it can target and destroy 1 card they control (once per turn).', correct: true, why: 'Any Trap Card activation triggers it, not only yours.' },
          { id: 'b', text: 'Nothing: only your Traps count.', correct: false, why: '"if a Trap Card is activated".' },
          { id: 'c', text: 'It can be chained to Evenly Matched to destroy it first.', correct: false, why: 'It is a trigger (Speed 1): it waits until the chain resolves.' },
        ],
        sources: [cardText('Divine Serpent Apophis'), rulebook('Spell Speed 1')],
      },
    ],
    scenarios: [
      {
        id: 'oa-div-table',
        title: 'Tribute, reload, pass',
        board: {
          turn: 3,
          turnPlayer: 'you',
          phase: 'main1',
          you: {
            lp: 8000,
            fieldSpell: { card: 'Treasures of the Kings', faceUp: true },
            monsters: [
              { card: 'The Man with the Mark', zone: 'M3', position: 'def', summonedBy: 'normal' },
              { card: 'Apophis the Serpent', zone: 'M2', position: 'def', trapMonster: true, summonedBy: 'special' },
              { card: 'Apophis the Swamp Deity', zone: 'M4', position: 'def', trapMonster: true, summonedBy: 'special' },
            ],
            spellTraps: [{ card: 'Solemn Warning', zone: 'S1', faceUp: false }],
            hand: ['Dominus Impulse'],
            extra: ['Divine Serpent Apophis', 'Divine Serpent Apophis', 'Divine Serpent Apophis'],
          },
          opp: {
            lp: 7000,
            handHidden: 4,
            monsters: [{ card: 'Elfnote Lucina', zone: 'M3', position: 'atk', summonedBy: 'special' }],
          },
        },
        learnerTask: 'Summon Divine Serpent Apophis, reload your Traps, attack if it is safe, and Set.',
        guidedSteps: [
          'Tribute the Serpent and the Swamp Deity: Special Summon Divine Serpent Apophis.',
          'Divine Serpent: target Apophis the Serpent and Apophis the Swamp Deity in your GY; Set them.',
          'Battle: Divine Serpent (2800) attacks Lucina (2500): 300 damage.',
          'Main Phase 2: Set Dominus Impulse.',
        ],
        expected: [
          {
            card: 'Divine Serpent Apophis',
            action: 'Tribute both → Divine Serpent → Set both Apophis → attack Lucina → Set Impulse',
            grade: 'optimal',
            why: 'A 2800 protected boss plus two live Apophis Traps: every Trap you flip on their turn now also destroys one of their cards.',
          },
          { action: 'Keep the two Apophis monsters and pass', grade: 'suboptimal', why: 'You leave your Traps used and your boss in the Extra Deck.' },
        ],
        debrief: 'On their turn: flip a Trap in response to their first real play, then let Divine Serpent destroy their best card after the chain.',
        sources: [cardText('Divine Serpent Apophis'), guide('§3 gotcha 4')],
      },
    ],
  },

  // -------------------------------------------------------------------------------------------
  {
    id: 'oa-boarder',
    order: 11,
    title: 'Inspector Boarder',
    goal: 'Count Boarder\'s limit correctly and know when it beats The Man with the Mark.',
    cards: ['Inspector Boarder'],
    lessons: [
      {
        heading: 'The lock',
        body:
          'Each player can activate monster effects this turn only while the number they have already activated is less than the number of monster card TYPES on the field: Ritual, Fusion, Synchro, Xyz, Pendulum, Link.\n\nOn a fresh board that is zero. Hand traps (Ash, Mulcharmy), Lucina\'s search, Kewl Tune Cue\'s trigger: all monster effects, all blocked.',
        sources: [cardText('Inspector Boarder'), guide('§3 gotcha 5')],
      },
      {
        heading: 'Count types, not monsters',
        body:
          'Two Synchro Monsters = 1 type. A Synchro and a Link = 2. A Ritual Monster counts. Your own Divine Serpent Apophis (Fusion) adds a type for BOTH players.\n\nNegated activations still count. Only activations made while Boarder is face-up count.',
        sources: [cardText('Inspector Boarder', '(If an effect\'s activation was negated, it still counts toward the total for that turn. Only count effects that were activated while this monster was face-up on the field.)')],
      },
      {
        heading: 'What it does not stop',
        body: 'Spells, Traps (including all your Dominus and Apophis cards), and summons by procedure (a Synchro Summon, a Link Summon, Black Chaos) are not monster-effect activations. A summon by procedure can even raise the count.',
        sources: [digest('Summoning windows'), cardText('Inspector Boarder')],
      },
      {
        heading: 'Summoning it',
        body: 'It cannot be Normal or Special Summoned if you control a monster (an Apophis monster counts). Summon it first, then flip your Traps later. It is LIGHT but its lock is continuous, so the Dominus Impulse drawback does not switch it off.',
        sources: [cardText('Inspector Boarder'), cardText('Dominus Impulse')],
      },
    ],
    checks: [
      {
        id: 'oa-board-q1',
        prompt: 'Boarder is face-up. The field has their Kewl Tune Remix and Kewl Tune Crackle (both Synchro) and your Divine Serpent Apophis (Fusion). They have activated 1 monster effect this turn. How many more can they activate?',
        options: [
          { id: 'a', text: '1 more (2 types: Synchro and Fusion).', correct: true, why: 'Types, not monsters: 2. They have used 1.' },
          { id: 'b', text: '2 more (3 Extra Deck monsters).', correct: false, why: 'Two Synchros are one type.' },
          { id: 'c', text: 'None.', correct: false, why: '1 < 2, so one more is allowed.' },
        ],
        sources: [cardText('Inspector Boarder')],
      },
      {
        id: 'oa-board-q2',
        prompt: 'You control an Apophis the Serpent monster. Can you Normal Summon Inspector Boarder?',
        options: [
          { id: 'a', text: 'No: it cannot be summoned while you control a monster.', correct: true, why: 'Summon Boarder before flipping Apophis.' },
          { id: 'b', text: 'Yes: trap monsters do not count.', correct: false, why: 'On the field it is a monster.' },
        ],
        sources: [cardText('Inspector Boarder', 'Cannot be Normal or Special Summoned if you control a monster.')],
      },
      {
        id: 'oa-board-q3',
        prompt: 'Boarder is face-up, no Extra Deck-type monsters are on the field, and you have activated no monster effects. You Normal Summon The Man with the Mark. Can its search activate?',
        options: [
          { id: 'a', text: 'No: 0 activations is not less than 0 types.', correct: true, why: 'Boarder limits you too.' },
          { id: 'b', text: 'Yes: Boarder only limits your opponent.', correct: false, why: '"Neither player".' },
        ],
        sources: [cardText('Inspector Boarder')],
      },
    ],
    scenarios: [
      {
        id: 'oa-board-table',
        title: 'Boarder against Elfnote',
        board: {
          turn: 1,
          turnPlayer: 'you',
          phase: 'main1',
          you: {
            lp: 8000,
            hand: ['Inspector Boarder', 'Treasures of the Kings', 'Solemn Warning', 'Dominus Impulse', 'Ash Blossom & Joyous Spring'],
            deck: ['Apophis the Serpent', 'The Man with the Mark'],
          },
          opp: { lp: 8000, handHidden: 5 },
          note: 'Going first against Elfnote (M3): nearly every engine action is an on-field monster effect.',
        },
        learnerTask: 'Choose your Normal Summon and finish the turn.',
        expected: [
          {
            card: 'Inspector Boarder',
            action: 'Normal Summon Boarder, then Treasures (Set Serpent), Set a card, search The Man with the Mark (keep it), Set Warning and Impulse; hold Ash',
            grade: 'optimal',
            why: 'Elfnote\'s monster-effect sensitivity is 5/5. With 0 types, Lucina\'s search, Regina\'s Deck summon and their hand traps are all blocked until they Synchro Summon by procedure.',
          },
          {
            card: 'The Man with the Mark',
            action: 'Standard Temple turn with Verdict',
            grade: 'reasonable',
            why: 'Solid, but Verdict has few targets against Elfnote (few Spells).',
          },
          { action: 'Treasures and flip nothing, then summon Boarder after Treasures\' Set Apophis', grade: 'reasonable', why: 'Legal (a Set Trap is not a monster), just keep Boarder\'s summon before any Apophis flips.' },
        ],
        debrief: 'Ash in hand is still useful under your Boarder only once a type is on the field. Solemn Warning stops their first Synchro Summon by procedure, which is how they would raise the count.',
        sources: [metaMap('M3_map §6', '(d) Monster effects: 5; (h) 5'), cardText('Inspector Boarder')],
      },
    ],
  },

  // -------------------------------------------------------------------------------------------
  {
    id: 'oa-extra',
    order: 12,
    title: 'The Extra Deck toolbox',
    goal: 'Know the few Extra Deck plays worth making, without long combos.',
    cards: ['Divine Serpent Apophis', 'Super Starslayer TY-PHON - Sky Crisis', 'Number 41: Bagooska the Terribly Tired Tapir', 'Evolzar Lars', 'Ancient Fairy Life Dragon', 'Silhouhatte Rabbit'],
    lessons: [
      {
        heading: 'Your one real Extra Deck play',
        body: 'Divine Serpent Apophis (3 copies). Everything else is a tool you reach for when the bodies line up. You never need more than one or two summons in a turn.',
        sources: [guide('§1')],
      },
      {
        heading: 'Tools by material',
        body:
          'Two Level 4s (Serpent, Trumpeter, Man, Ether Beryl, Boarder): Number 41: Bagooska (lock), Time Thief Redoer (value).\nTwo Level 6s (Swamp Deity, Divine Serpent): Evolzar Lars (negates; cheap with Reptiles).\nTrumpeter + a Level 4: Ancient Fairy Life Dragon (draw).\nOne monster after their 2+ Extra Deck summons: TY-PHON (no effects from 3000+ ATK monsters).\n1 Normal Monster: Link Spider. 2 Effect Monsters: Silhouhatte Rabbit (Sets an Apophis; destroys their Spell/Trap each time an Apophis flips).',
        sources: [cardText('Number 41: Bagooska the Terribly Tired Tapir'), cardText('Evolzar Lars'), cardText('Super Starslayer TY-PHON - Sky Crisis'), cardText('Silhouhatte Rabbit')],
      },
      {
        heading: 'Watch the attributes',
        body: 'Dominus Purge from hand switches off your DARK and FIRE Extra Deck effects (TY-PHON\'s bounce, Redoer, Little Knight, Masquerena, Lars). Impulse from hand switches off LIGHT/EARTH ones (Divine Serpent, Bagooska, Link Spider, Lambda, Rabbit, Ancient Fairy Life Dragon).',
        sources: [cardText('Dominus Purge'), cardText('Dominus Impulse')],
      },
    ],
    checks: [
      {
        id: 'oa-extra-q1',
        prompt: 'You control two Apophis the Swamp Deity monsters. Which Xyz can you make?',
        options: [
          { id: 'a', text: 'Evolzar Lars, and each of its negates costs only 1 material (all Reptile).', correct: true, why: 'Two Level 6 Reptiles.' },
          { id: 'b', text: 'Number 41: Bagooska.', correct: false, why: 'Bagooska needs Level 4s.' },
        ],
        sources: [cardText('Evolzar Lars')],
      },
      {
        id: 'oa-extra-q2',
        prompt: 'When can you use TY-PHON\'s 1-monster Xyz Summon?',
        options: [
          { id: 'a', text: 'The turn, or the turn after, your opponent Special Summoned 2+ monsters from the Extra Deck.', correct: true, why: 'Its alternate summon condition.' },
          { id: 'b', text: 'Any time you control a Level 12 monster.', correct: false, why: 'That is its normal Xyz Summon (2 Level 12s).' },
        ],
        sources: [cardText('Super Starslayer TY-PHON - Sky Crisis')],
      },
    ],
    scenarios: [],
  },

  // -------------------------------------------------------------------------------------------
  {
    id: 'oa-siding',
    order: 13,
    title: 'Siding for games 2–3',
    goal: 'Know what each side card answers and what the opponent will bring against you.',
    cards: ['Artifact Lancea', 'Retaliating "C"', 'Ghost Belle & Haunted Mansion', 'PSY-Framegear Delta', 'PSY-Framegear Gamma', 'PSY-Frame Driver', 'Anti-Spell Fragrance', 'Solemn Judgment'],
    lessons: [
      {
        heading: 'Your side deck',
        body:
          'Artifact Lancea ×3: no banishing for the rest of their turn (Light and Darkness Ritual, Branded, Invoked, Sky Striker).\nRetaliating "C" ×3: summons itself when they activate a summoning Spell, then banishes everything that would go to a GY.\nGhost Belle ×2: GY engines.\nPSY-Framegear Delta ×3 + Gamma ×1 + PSY-Frame Driver ×1: negate a Spell / a monster effect while you control no monsters (Lambda lifts that).\nAnti-Spell Fragrance, Solemn Judgment.',
        sources: [{ kind: 'research', ref: 'work/redteam/ODION_real.json side' }],
      },
      {
        heading: 'What they bring against you',
        body:
          'Backrow removal: Harpie\'s Feather Duster, Lightning Storm, Evenly Matched. Tributes that ignore your protection: Lava Golem, The Winged Dragon of Ra - Sphere Mode. Counter Traps: Solemn Judgment, Solemn Accusation, Mannadium Reframing. Card-count draw: Pot of Sloth (it draws more the more cards you control).\n\nVerdict of Anubis answers every one of those Spell/Trap Cards.',
        sources: [metaMap('M1_map §8; M2_map §8; M3_map §8; M4_map §8'), cardText('Pot of Sloth', 'Draw cards equal to the number of cards your opponent controls')],
      },
      {
        heading: 'Siding rules of thumb',
        body: 'Side 1-for-1. Take out cards that are dead in that matchup (Pot of Extravagance is the usual first cut). Always side PSY-Frame Driver with PSY-Framegears. Retaliating "C" also stops your own Traps reaching the GY while it is face-up.',
        sources: [rulebook('Preparing to Duel'), cardText('Retaliating "C"')],
      },
    ],
    checks: [
      {
        id: 'oa-side-q1',
        prompt: 'You side in PSY-Framegear Delta ×3. What must come with them?',
        options: [
          { id: 'a', text: 'PSY-Frame Driver (in hand, Deck or GY when Delta resolves).', correct: true, why: 'Delta summons itself and Driver together.' },
          { id: 'b', text: 'Nothing.', correct: false, why: 'Without Driver, Delta cannot resolve its summon.' },
        ],
        sources: [cardText('PSY-Framegear Delta')],
      },
      {
        id: 'oa-side-q2',
        prompt: 'Game 2 against Light and Darkness Ritual. Which side card answers most of their removal?',
        options: [
          { id: 'a', text: 'Artifact Lancea: most of their removal banishes.', correct: true, why: 'Black Chaos, BLS and MoDC all banish.' },
          { id: 'b', text: 'PSY-Framegear Gamma.', correct: false, why: 'It only works while you control no monsters.' },
        ],
        sources: [metaMap('M1_map §6', 'About 60% of their removal is banish-based')],
      },
    ],
    scenarios: [],
  },
];

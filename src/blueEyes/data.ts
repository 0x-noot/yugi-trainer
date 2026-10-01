export type BlueEyesRole = 'starter' | 'engine' | 'interaction' | 'payoff' | 'follow-up';

export interface BlueEyesCard {
  name: string;
  count: number;
  passcode: number;
  role: BlueEyesRole;
  cue: string;
}

export const MAIN_DECK: BlueEyesCard[] = [
  { name: 'Blue-Eyes White Dragon', count: 2, passcode: 89631139, role: 'engine', cue: 'Put it in the GY, reveal it for Alternative, or revive it.' },
  { name: 'Neo Kaiser Sea Horse', count: 1, passcode: 54332792, role: 'engine', cue: 'A Tuner that extends while Blue-Eyes is present.' },
  { name: 'Blue-Eyes Alternative White Dragon', count: 1, passcode: 38517737, role: 'payoff', cue: 'Reveal Blue-Eyes to summon it; trade its attack for removal.' },
  { name: 'Blue-Eyes Jet Dragon', count: 1, passcode: 30576089, role: 'follow-up', cue: 'Comes back after destruction while Blue-Eyes is live.' },
  { name: 'Dragon Spirit of White', count: 1, passcode: 45467446, role: 'payoff', cue: 'Summon it to banish opposing backrow.' },
  { name: 'The White Stone of Legend', count: 1, passcode: 79814787, role: 'engine', cue: 'Best sent or discarded: it replaces itself with Blue-Eyes.' },
  { name: 'The White Stone of Ancients', count: 1, passcode: 71039903, role: 'follow-up', cue: 'Send it to the GY for an End Phase Blue-Eyes summon.' },
  { name: 'Sage with Eyes of Blue', count: 3, passcode: 8240199, role: 'starter', cue: 'Best Normal Summon. This begins the line you learn tonight.' },
  { name: 'Dictator of D.', count: 2, passcode: 66961194, role: 'starter', cue: 'Loads Blue-Eyes into the GY, summons itself, then revives one.' },
  { name: 'Maiden of White', count: 1, passcode: 17947697, role: 'engine', cue: 'Places True Light, then revives when Blue-Eyes returns.' },
  { name: 'Ash Blossom & Joyous Spring', count: 3, passcode: 14558127, role: 'interaction', cue: 'Stop an important search, Deck summon, or send from Deck.' },
  { name: 'Effect Veiler', count: 3, passcode: 97268402, role: 'interaction', cue: 'On their Main Phase, negate a face-up engine monster.' },
  { name: 'Nibiru, the Primal Being', count: 1, passcode: 27204311, role: 'interaction', cue: 'After five summons, wait as late as is safely possible.' },
  { name: 'Roar of the Blue-Eyed Dragons', count: 1, passcode: 17725109, role: 'starter', cue: 'Summons Blue-Eyes, then Dragon-locks your Extra Deck for the turn.' },
  { name: 'Wishes for Eyes of Blue', count: 1, passcode: 80326401, role: 'starter', cue: 'Discard one; find a Level 1 Tuner plus Blue-Eyes support.' },
  { name: 'The Melody of Awakening Dragon', count: 2, passcode: 48800175, role: 'starter', cue: 'Discard one; usually find Blue-Eyes plus Alternative.' },
  { name: 'Mausoleum of White', count: 1, passcode: 24382602, role: 'engine', cue: 'Extra Normal Summon for a Level 1 LIGHT Tuner and loads a Normal Monster.' },
  { name: 'Ultimate Fusion', count: 2, passcode: 71143015, role: 'payoff', cue: 'Recycle materials into Tyrant during either Main Phase.' },
  { name: 'Trade-In', count: 1, passcode: 38120068, role: 'engine', cue: 'Turn a spare Level 8 into two fresh cards.' },
  { name: 'Called by the Grave', count: 1, passcode: 24224830, role: 'interaction', cue: 'Banish a monster in their GY and negate that name.' },
  { name: 'Infinite Impermanence', count: 3, passcode: 10045474, role: 'interaction', cue: 'Negate the monster that actually advances their engine.' },
  { name: 'Torrential Tribute', count: 2, passcode: 53582587, role: 'interaction', cue: 'Wait for commitment, then clear every monster. Tyrant survives.' },
  { name: 'True Light', count: 1, passcode: 62089826, role: 'follow-up', cue: 'Revive Blue-Eyes or Set support; protect it from being sent to the GY.' },
  { name: 'Majesty of the White Dragons', count: 1, passcode: 43219114, role: 'interaction', cue: 'Show Blue-Eyes names, then destroy that many opposing cards.' },
  { name: 'The Ultimate Creature of Destruction', count: 1, passcode: 56920308, role: 'interaction', cue: 'Make your Blue-Eyes nearly untouchable for the turn.' },
  { name: 'Destined Rivals', count: 1, passcode: 22634473, role: 'interaction', cue: 'With Blue-Eyes present, negate their whole face-up monster board.' },
  { name: 'The Black Goat Laughs', count: 1, passcode: 49299410, role: 'interaction', cue: 'Name the monster they are trying to reach—not their first small body.' },
];

export const EXTRA_DECK: BlueEyesCard[] = [
  { name: 'Blue-Eyes Ultimate Spirit Dragon', count: 2, passcode: 89604813, role: 'payoff', cue: 'Late-game Level 12 negate and GY protection.' },
  { name: 'Indigo-Eyes Silver Dragon', count: 1, passcode: 16699558, role: 'payoff', cue: 'Two Level 8 Dragons: negate the existing face-up board and revive.' },
  { name: 'Spirit with Eyes of Blue', count: 1, passcode: 42097666, role: 'engine', cue: 'Link Sage into this, find Mausoleum, then Tribute it.' },
  { name: 'Blue-Eyes Ultimate Dragon', count: 1, passcode: 23995348, role: 'engine', cue: 'Usually an equip for Wishes or Fusion material—not your first summon.' },
  { name: 'Neo Blue-Eyes Ultimate Dragon', count: 1, passcode: 56532353, role: 'payoff', cue: 'Large finishing Fusion for later turns.' },
  { name: 'Blue-Eyes Twin Burst Dragon', count: 1, passcode: 2129638, role: 'payoff', cue: 'Two Blue-Eyes can contact-fuse into a battle answer.' },
  { name: 'Blue-Eyes Tyrant Dragon', count: 1, passcode: 11443677, role: 'payoff', cue: 'Trap-proof attrition boss; attacks all monsters and recovers a Trap.' },
  { name: 'Blue-Eyes Spirit Dragon', count: 1, passcode: 59822133, role: 'payoff', cue: 'Your first-turn Synchro: GY negate, then tag into Azure.' },
  { name: 'Azure-Eyes Silver Dragon', count: 1, passcode: 40908371, role: 'follow-up', cue: 'Defensive Spirit tag that protects Dragons and revives Blue-Eyes.' },
  { name: 'Hieratic Seal of the Heavenly Spheres', count: 1, passcode: 24361622, role: 'interaction', cue: 'Two Dragons become an opponent-turn bounce.' },
  { name: 'S:P Little Knight', count: 1, passcode: 29301450, role: 'interaction', cue: 'Generic Link interaction for later—not a tonight priority.' },
  { name: 'I:P Masquerena', count: 1, passcode: 65741786, role: 'interaction', cue: 'Link on their turn. Learn after the core Blue-Eyes line.' },
  { name: 'Accesscode Talker', count: 1, passcode: 86066372, role: 'payoff', cue: 'Late-game Link finisher. Ignore tonight unless the line is obvious.' },
  { name: 'Cross-Sheep', count: 1, passcode: 50277355, role: 'engine', cue: 'Fusion under its arrow can revive a small monster.' },
];

export const SIDE_DECK: BlueEyesCard[] = [
  { name: 'Droll & Lock Bird', count: 2, passcode: 94145021, role: 'interaction', cue: 'After their first add, prevent later adds for the turn.' },
  { name: 'D.D. Crow', count: 2, passcode: 24508238, role: 'interaction', cue: 'Banish a key card from their GY before it resolves or returns.' },
  { name: 'Nibiru, the Primal Being', count: 2, passcode: 27204311, role: 'interaction', cue: 'Bring all three copies against summon-heavy combo.' },
  { name: 'Dark Ruler No More', count: 2, passcode: 54693926, role: 'interaction', cue: 'Going second: switch off the monster board before committing.' },
  { name: 'Dark Hole', count: 1, passcode: 53129443, role: 'interaction', cue: 'Going second: clear monsters before building your board.' },
  { name: 'Lightning Storm', count: 1, passcode: 14532163, role: 'interaction', cue: 'With no face-up cards, clear attack monsters or backrow.' },
  { name: 'Ultimate Slayer', count: 2, passcode: 2263869, role: 'interaction', cue: 'Send the matching Extra Deck type, then shuffle their monster away.' },
  { name: 'Mystical Space Typhoon', count: 1, passcode: 5318639, role: 'interaction', cue: 'Quickly remove one Spell or Trap.' },
  { name: 'Galaxy Cyclone', count: 1, passcode: 5133471, role: 'interaction', cue: 'Destroy Set backrow now, then face-up backrow from the GY later.' },
  { name: 'Book of Moon', count: 1, passcode: 14087893, role: 'interaction', cue: 'Turn a monster face-down to interrupt its use.' },
];

export const KEY_CARDS = [...MAIN_DECK, ...EXTRA_DECK, ...SIDE_DECK].reduce<Record<string, BlueEyesCard>>((all, card) => {
  all[card.name] = card;
  return all;
}, {});

export interface GuidedStep {
  title: string;
  instruction: string;
  why: string;
  cards: string[];
  zone: string;
}

export const SAGE_LINE: GuidedStep[] = [
  { title: 'Call the Sage', instruction: 'Normal Summon Sage with Eyes of Blue face-up.', why: 'Sage is your best Normal Summon and begins the entire line.', cards: ['Sage with Eyes of Blue'], zone: 'Main Monster Zone' },
  { title: 'Find Maiden', instruction: 'Use Sage. Search your Deck for Maiden of White and put her in your hand.', why: 'Maiden will place True Light and return as your Level 1 Tuner.', cards: ['Sage with Eyes of Blue', 'Maiden of White'], zone: 'Deck → hand' },
  { title: 'Open the gate', instruction: 'Link Summon Spirit with Eyes of Blue using Sage. Put Spirit in the Extra Monster Zone.', why: 'Spirit converts Sage into Mausoleum and later becomes your Blue-Eyes.', cards: ['Sage with Eyes of Blue', 'Spirit with Eyes of Blue'], zone: 'Sage → GY · Spirit → Extra Monster Zone' },
  { title: 'Raise the Mausoleum', instruction: 'Resolve Spirit. Take Mausoleum of White from your Deck and activate it in the Field Zone.', why: 'Mausoleum gives you one additional Normal Summon for a Level 1 LIGHT Tuner.', cards: ['Spirit with Eyes of Blue', 'Mausoleum of White'], zone: 'Deck → Field Zone' },
  { title: 'Summon Maiden', instruction: 'Use Mausoleum’s additional Normal Summon. Normal Summon Maiden of White.', why: 'This preserves the Normal Summon you already used on Sage and puts Maiden where she can send herself.', cards: ['Mausoleum of White', 'Maiden of White'], zone: 'Main Monster Zone' },
  { title: 'Load Blue-Eyes', instruction: 'Use Mausoleum targeting Maiden. Send Blue-Eyes White Dragon from your Deck to the GY.', why: 'Blue-Eyes must be in the GY before Spirit can revive it.', cards: ['Mausoleum of White', 'Maiden of White', 'Blue-Eyes White Dragon'], zone: 'Deck → GY' },
  { title: 'Turn on True Light', instruction: 'Use Maiden’s first effect. Send Maiden from the field to the GY and place True Light face-up from your Deck.', why: 'True Light is now online, and Maiden is waiting in the GY to revive.', cards: ['Maiden of White', 'True Light'], zone: 'Maiden → GY · True Light → Spell/Trap Zone' },
  { title: 'Wake the dragon', instruction: 'Tribute Spirit with Eyes of Blue. Special Summon Blue-Eyes White Dragon from your GY.', why: 'Spirit leaves the field, so its Dragon-only restriction is gone. Summoning Blue-Eyes now triggers Maiden.', cards: ['Spirit with Eyes of Blue', 'Blue-Eyes White Dragon'], zone: 'Spirit → GY · Blue-Eyes → Monster Zone' },
  { title: 'Make Spirit Dragon', instruction: 'Resolve Maiden in the GY and Special Summon her. Synchro Summon Blue-Eyes Spirit Dragon using Blue-Eyes and Maiden.', why: 'You finish with a GY negate, an Azure tag, True Light, and the interaction still in your hand.', cards: ['Maiden of White', 'Blue-Eyes White Dragon', 'Blue-Eyes Spirit Dragon'], zone: 'Blue-Eyes + Maiden → GY · Spirit Dragon → Extra Monster Zone' },
];

export interface TimingScenario {
  id: string;
  card: string;
  title: string;
  situation: string;
  choices: { id: string; label: string }[];
  correct: string;
  feedback: Record<string, string>;
}

export const TIMING_SCENARIOS: TimingScenario[] = [
  {
    id: 'imperm-hold', card: 'Infinite Impermanence', title: 'Do not negate the furniture',
    situation: 'Your opponent Normal Summons a small setup monster. It has not activated an effect and does not threaten your board yet.',
    choices: [{ id: 'fire', label: 'Use Impermanence now' }, { id: 'hold', label: 'Hold Impermanence' }], correct: 'hold',
    feedback: { fire: 'Premature. You spent interaction before seeing the effect that creates advantage.', hold: 'Correct. Wait for the monster that searches, summons, or commits the opponent to their real line.' },
  },
  {
    id: 'imperm-fire', card: 'Infinite Impermanence', title: 'The engine switches on',
    situation: 'That monster now activates an effect that will Special Summon the deck’s main engine monster from the Deck.',
    choices: [{ id: 'hold', label: 'Keep waiting' }, { id: 'fire', label: 'Use Impermanence' }], correct: 'fire',
    feedback: { hold: 'Too passive. This effect creates the opponent’s real engine and is the kind of effect Impermanence should stop.', fire: 'Correct. You are negating the effect that actually converts one card into their engine.' },
  },
  {
    id: 'torrential', card: 'Torrential Tribute', title: 'Reward their commitment',
    situation: 'The opponent has committed three monsters and just Summoned the body they need for an Extra Deck play. They have not established a negate.',
    choices: [{ id: 'fire', label: 'Activate Torrential Tribute' }, { id: 'hold', label: 'Let them reach the boss' }], correct: 'fire',
    feedback: { fire: 'Correct. They committed multiple resources and have not protected them yet.', hold: 'Risky. Their next summon may negate Torrential or remove it before you receive another useful window.' },
  },
  {
    id: 'goat', card: 'The Black Goat Laughs', title: 'Name the destination',
    situation: 'You recognize the line: their two small monsters are about to make the same Extra Deck boss you saw last game.',
    choices: [{ id: 'small', label: 'Name a small monster' }, { id: 'boss', label: 'Name the Extra Deck boss' }], correct: 'boss',
    feedback: { small: 'Usually too narrow. The small monster has already done its job.', boss: 'Correct. Black Goat is strongest when it prevents the payoff they are building toward.' },
  },
  {
    id: 'spirit-tag', card: 'Blue-Eyes Spirit Dragon', title: 'Turn removal into protection',
    situation: 'Your opponent activates removal targeting your Synchro Summoned Blue-Eyes Spirit Dragon. Its tag effect is still available.',
    choices: [{ id: 'tag', label: 'Tribute it and summon Azure-Eyes' }, { id: 'lose', label: 'Let Spirit Dragon be removed' }], correct: 'tag',
    feedback: { tag: 'Correct. Azure arrives in Defense Position and protects the Dragons you currently control.', lose: 'You gave up the value Spirit Dragon was designed to preserve. Tag before the removal resolves.' },
  },
];

const DISCARD_PRIORITY = ['The White Stone of Ancients', 'The White Stone of Legend', 'Blue-Eyes White Dragon', 'Dragon Spirit of White', 'Blue-Eyes Jet Dragon'];
const INTERACTION = new Set(MAIN_DECK.filter((c) => c.role === 'interaction').map((c) => c.name));

export interface HandAdvice {
  headline: string;
  plan: string[];
  interaction: string[];
  discard?: string;
  warning?: string;
}

export function analysePhysicalHand(hand: string[]): HandAdvice {
  const has = (name: string) => hand.includes(name);
  const interaction = hand.filter((name) => INTERACTION.has(name));
  const discard = DISCARD_PRIORITY.find((name) => has(name));
  if (has('Sage with Eyes of Blue')) return {
    headline: 'You have the clean Sage line.',
    plan: ['Normal Summon Sage and add Maiden.', 'Link Sage into Spirit with Eyes of Blue.', 'Follow the guided line to Spirit Dragon + True Light.'],
    interaction,
    warning: has('Roar of the Blue-Eyed Dragons') ? 'If you use Roar first, remember its Extra Deck Dragon lock.' : undefined,
  };
  if (has('Wishes for Eyes of Blue')) return {
    headline: 'Wishes can find Sage and support.',
    plan: ['Choose a discard that benefits from the GY.', 'Use Wishes to add Sage plus the support card your hand lacks.', 'Normal Summon Sage and begin the guided line if possible.'],
    interaction, discard,
  };
  if (has('The Melody of Awakening Dragon')) return {
    headline: 'Melody opens the Level 8 plan.',
    plan: ['Discard the best GY card available.', 'Add Blue-Eyes White Dragon and Alternative White Dragon.', 'Reveal Blue-Eyes to Special Summon Alternative; preserve your Normal Summon.'],
    interaction, discard,
  };
  if (has('Dictator of D.')) return {
    headline: 'Dictator can load and revive Blue-Eyes.',
    plan: ['Send Blue-Eyes White Dragon from the Deck to the GY to summon Dictator.', 'If you can afford the discard, revive a Blue-Eyes monster.', 'Keep enough cards back to survive the opponent’s turn.'],
    interaction, discard,
  };
  if (has('Roar of the Blue-Eyed Dragons')) return {
    headline: 'Roar gives you a simple Blue-Eyes body.',
    plan: ['Use Roar to summon Blue-Eyes White Dragon in Defense Position.', 'Only summon Dragon monsters from the Extra Deck afterward.', 'Set your interaction and plan to win the next exchange.'],
    interaction,
    warning: 'Roar locks your Extra Deck summons to Dragons for the rest of this turn.',
  };
  return {
    headline: interaction.length ? 'This is a defensive hand.' : 'This hand has no clear engine starter.',
    plan: interaction.length ? ['Set the Traps that need to be Set.', 'Hold monster hand traps in hand.', 'Trade one-for-one and draw toward Sage, Wishes, Melody, Dictator, or Roar.'] : ['Do not invent a risky combo.', 'Set any usable defense.', 'Preserve cards and draw toward an engine starter.'],
    interaction,
    warning: 'A weak hand is still useful practice. Play it out instead of redrawing.',
  };
}

export const GOING_SECOND_OUT = ['Torrential Tribute', 'Torrential Tribute', 'The Ultimate Creature of Destruction', 'Destined Rivals'];
export const GOING_SECOND_IN = ['Dark Ruler No More', 'Dark Ruler No More', 'Dark Hole', 'Lightning Storm'];


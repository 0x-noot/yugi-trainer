export const chapters = [
  ['Meet your deck', 'Gold', 'Match five pictures to the jobs they do.', []],
  ['Read the field', 'Tiger', 'Learn Chains, scales and Link arrows.', ['chain', 'tiger', 'link']],
  ['Build Liger', 'Liger', 'Finish the turn with a response ready.', ['liger', 'tenki']],
  [
    'Find another start',
    'Bird',
    'Recognize a way to get Chick without the usual opening.',
    ['fraktall', 'mask', 'burial', 'bird', 'double'],
  ],
  [
    'Play through a response',
    'Ash',
    'Find what still works after an interruption.',
    ['ash', 'imperm', 'veiler', 'crow', 'droll', 'nib'],
  ],
  [
    'Win the duel',
    'Dancer',
    'Count damage and save resources for next turn.',
    ['damage', 'heavy', 'defend', 'restart'],
  ],
  ['Prepare for open play', 'Cosmic', 'Practise a match and make a side change.', ['trickstar', 'side']],
]
export const goals = {
  tiger:
    'Tiger can revive a monster from your Graveyard. Returning Tiger to hand lets you play it again for a second revival.',
  link: 'Turn two monsters into I:P. Its arrows show where another Link Monster could go. Save Sheep for their turn.',
  ash: 'Your plan is to get Hound into the Graveyard. If Gold gets stopped, look for a second way to send it.',
  imperm: 'Watch what happens to both of Gold’s effects. Save Polymerization so you can still fuse.',
  veiler:
    'Watch the difference between paying a cost and resolving an effect. Can you recover after Chick is stopped?',
  crow: 'Get Hound into the Graveyard, then watch what happens if it moves before its effect resolves.',
  droll:
    'Use Tenki before the search restriction begins. After that, look for a way to summon directly from the Deck.',
  nib: 'Count monsters actually summoned this turn. Playing Wolf as a Spell leaves the count at four.',
  defend:
    'Stop the Spell with Hound. Save Liger to clear monsters and prepare a stronger attack next turn.',
  restart:
    'Return your Continuous Spell to hand with Perfume Dancer. You can play it again to reach Hound.',
  double: 'Keep the second Gold in hand as Fusion Material. This saves Chick for your final Fusion.',
  fraktall:
    'Send Fraktall first. Its effect can send Hound from your Deck, bringing out Chick without a Normal Summon.',
  mask: 'Use Masquerade to send Hound by effect. That starts the play while leaving your Normal Summon available.',
  burial:
    'Foolish Burial sends Hound by effect. Let Hound bring out Chick before deciding what to Normal Summon.',
  bird: 'Bird can send Hound and draw a card. The draw finishes before Hound can start a new Chain.',
  damage:
    'Their monster came from the Extra Deck. Use that opening to fuse Liger, then find the last 400 damage.',
  heavy:
    'Their Normal Summon changes which Fusion Spell can use Leo Dancer from your Extra Deck. Check your Life Points.',
  trickstar:
    'This rematch is a reconstruction. Clear the 4,000 DEF Token while saving enough Life Points to survive burn.',
  side: 'You saw lots of Traps in game one. Going second, trade cards that answer monsters for ones that remove Traps.',
  blue: 'Your goal is to summon Blue-Eyes safely, then attack on your next turn. Start by playing the green Spell.',
  puppy:
    'Let Puppy wait on your field. When your friend summons a monster, Puppy can run home and call a friend.',
}
export function explanation(lesson, step, s) {
  if (step.tip) return step.tip
  if (!s.log.length) return goals[lesson.id] || lesson.goal
  if (lesson.id === 'crow' && step.actions[0].label.startsWith('Crow'))
    return 'Crow targets Hound in the Graveyard. It joins the Chain as link 3 and resolves before Gold.'
  if (lesson.id === 'tiger' && s.log.length === 3)
    return 'Tiger is back in your hand. Play it again as a Spell so it can revive a second monster.'
  if (step.actions[0].label === 'Summon Chick')
    return 'Choose Chick to copy a Fusion name later. While this Chick stays face-up, your Extra Deck summons must be Lunalights.'
  return step.why
}
// Each question describes the board immediately before the indicated move.
export const checks = {
  trap: {
    1: [
      'Can True Light normally activate this turn?',
      'Wait until a later turn',
      'Flip it immediately',
      'You just Set a Trap. Wait for a later turn and a legal opportunity.',
    ],
  },
  sage: {
    3: ['Who resolves first?', 'Ash', 'Sage', 'Start with the last response. Ash stops the search.'],
  },
  chain: {
    2: [
      'What job does Black Sheep do later?',
      'Find Polymerization',
      'Revive Gold',
      'Discard Sheep to search the Fusion Spell.',
    ],
    3: [
      'What lets Hound trigger here?',
      'Gold discards it by effect',
      'Any move to the Graveyard',
      'Sending Hound as an activation cost would miss its trigger.',
    ],
    4: [
      'Both effects are ready. What happens first?',
      'Declare both links',
      'Resolve one before declaring the other',
      'After building the Chain, resolve the last link first.',
    ],
  },
  liger: {
    8: [
      'Why keep Chick on the field?',
      'It can stand in for Leo Dancer',
      'It negates a Trap',
      'Liger needs Leo Dancer plus three other Lunalights.',
    ],
    10: [
      'Who should fuse with Gold?',
      'Hound from hand',
      'Chick on the field',
      'Keep Chick’s copied name for Liger.',
    ],
    15: [
      'Which pair should stay in the Graveyard?',
      'Hound and Leo Dancer',
      'Sheep and Gold',
      'Hound needs a Lunalight Fusion to negate a Spell or Trap activation on the field.',
    ],
  },
  tiger: {
    2: [
      'Why pick Tiger up?',
      'To reuse its scale effect',
      'To attack with revived Gold',
      'Replaying Tiger gives you a fresh scale activation. Gold still cannot attack.',
    ],
  },
  link: {
    0: [
      'Can I:P use a Link Monster as one of its two materials?',
      'No',
      'Yes',
      'I:P needs two non-Link monsters.',
    ],
  },
  fraktall: {
    1: [
      'Was Hound sent by cost or effect?',
      'Effect',
      'Cost',
      'Fraktall sends itself as cost, then sends Hound by effect.',
    ],
  },
  mask: {
    1: [
      'What did Masquerade spend?',
      'Its send effect',
      'Your Normal Summon',
      'The Spell sends Hound from your Deck. Your Normal Summon is still available.',
    ],
  },
  burial: {
    1: [
      'Would paying a cost with Hound do the same job?',
      'No',
      'Yes',
      'Foolish Burial sends by effect. Hound needs that distinction.',
    ],
  },
  bird: {
    1: [
      'Can Hound interrupt Bird’s draw?',
      'No, finish Bird first',
      'Yes, immediately',
      'The new Chain starts after Bird finishes resolving.',
    ],
  },
  double: {
    0: [
      'Why save one Gold in hand?',
      'For Fusion Material',
      'For a second Normal Summon',
      'Polymerization can use materials in hand.',
    ],
  },
  ash: {
    4: [
      'What still happens when Gold resolves?',
      'Neither search nor discard',
      'Discard only',
      'Ash negates the whole search effect. Gold’s separate recovery is available.',
    ],
  },
  imperm: {
    6: [
      'Will Gold get Hound back here?',
      'No',
      'Yes',
      'Imperm is still negating this copy of Gold on the field.',
    ],
  },
  veiler: {
    1: [
      'If Chick is negated, where is Leo?',
      'In the Graveyard',
      'Back in Extra',
      'An activation cost stays paid.',
    ],
  },
  droll: {
    2: [
      'What can you still do?',
      'Send from Deck',
      'Search another card',
      'Droll prevents adding to hand, not sending to the Graveyard.',
    ],
  },
  crow: {
    6: [
      'Does removing Hound negate its effect?',
      'No',
      'Yes',
      'Gold loses its target. Hound’s activated effect can still resolve.',
    ],
  },
  nib: {
    1: [
      'Does playing Wolf as a Spell count as a summon?',
      'No',
      'Yes',
      'Count monsters summoned. The next Fusion makes five.',
    ],
  },
  damage: {
    1: [
      'Two direct hits at 3,800 leave how much?',
      '400 LP',
      '0 LP',
      '7,600 leaves a gap. A 600 ATK attacker covers it.',
    ],
  },
  heavy: {
    0: [
      'Does a Normal Summon enable Lunalight Fusion’s extra material?',
      'No',
      'Yes',
      'That option checks for a monster Special Summoned from the Extra Deck.',
    ],
  },
  trickstar: {
    0: [
      'What happens if Nibiru attacks the defending Token?',
      'Lose 1,000 LP',
      'Destroy the Token',
      'Its 4,000 DEF beats your 3,000 ATK.',
    ],
  },
  defend: {
    1: [
      'Why send Sabre now?',
      'To boost next turn',
      'To boost immediately',
      'You must wait until a later turn to use Sabre in the Graveyard.',
    ],
  },
  restart: {
    0: [
      'Why return Masquerade?',
      'To activate it this turn',
      'To negate a monster',
      'Its send effect needs the turn it was activated.',
    ],
  },
  side: {
    0: [
      'Which threat needs an answer?',
      'Set Spells and Traps',
      'Monsters in the Graveyard',
      'Use what you saw in game one to choose the swap.',
    ],
  },
  blue: { 2: ['Can the first player battle on turn one?', 'No', 'Yes', 'Wait until your next turn.'] },
  puppy: {
    4: [
      'Can Kalantosa join the Chain that summoned it?',
      'No',
      'Yes',
      'Finish Puppy first. Kalantosa starts a new Chain.',
    ],
  },
}
export function prediction(id, at) {
  if (id === 'tenki') return prediction('liger', at - 1)
  return checks[id]?.[at] || (id === 'liger' ? checks.chain[at] : null)
}

// A second, explicitly hypothetical board tests transfer without changing the replayed moves.
export const twists = {
  chain: [
    'What if Hound went to the Graveyard as a cost?',
    'Only Gold can recover it',
    'Both effects trigger',
    'Hound needs an effect. Gold checks whether a Lunalight was sent while Gold was on the field.',
  ],
  tiger: [
    'What if Tiger never left its zone this turn?',
    'Its revival is spent',
    'Use it again',
    'The same scale cannot use its once-per-turn effect twice.',
  ],
  fraktall: [
    'What if the last Hound is already in hand?',
    'Find another way to discard it',
    'Use Fraktall to send it from hand',
    'Fraktall sends a monster from the Deck.',
  ],
  mask: [
    'What if Masquerade was activated last turn and stayed face-up?',
    'Replay it before sending',
    'Send immediately',
    'The send effect needs the turn of activation.',
  ],
  burial: [
    'What if Hound is sent by Chick instead?',
    'No Deck summon',
    'Summon Chick again',
    'Chick sends as cost.',
  ],
  bird: [
    'What if Bird’s draw effect was negated before resolving?',
    'No send and no draw',
    'Send Hound anyway',
    'Bird sends from hand during resolution.',
  ],
  ash: [
    'What if Imperm had negated Gold instead?',
    'No successful recovery while negated',
    'Recover Hound normally',
    'Imperm covers Gold’s other effects on the field too.',
  ],
  imperm: [
    'What if Ash had stopped the search instead?',
    'Gold can recover Hound',
    'Both Gold effects stay negated',
    'Ash stops one effect. Send Hound with Masquerade.',
  ],
  crow: [
    'What if Crow banished a different card while Gold targeted Hound?',
    'Gold gets Hound back',
    'Gold loses its target',
    'Hound stayed in the Graveyard. Crow does not negate the effect.',
  ],
  veiler: [
    'What if you send Hound for Chick’s cost and Chick resolves?',
    'Copy the name only',
    'Also summon from Deck',
    'Hound still needs to be sent by effect.',
  ],
  droll: [
    'What if you have Perfume in hand and Gold in the Graveyard under Droll?',
    'Revive Gold',
    'Search Wolf from Deck',
    'Reviving is allowed. Adding Wolf from Deck to hand is blocked.',
  ],
  nib: [
    'What if two monsters were summoned together after three earlier monsters?',
    'Five monsters summoned',
    'Four monsters summoned',
    'Count the monsters, even if two arrived together.',
  ],
  damage: [
    'What if the opponent starts at 8,300 LP?',
    'You are 100 short',
    'You win with 8,200',
    'Compare your total damage with their actual LP.',
  ],
  heavy: [
    'What if the rival has no monsters?',
    'No material from Extra via Heavy',
    'Banish Leo anyway',
    'The number of monsters they control sets the allowance.',
  ],
  trickstar: [
    'What if Candina was Special Summoned too?',
    'Liger can clear both',
    'Only the Token goes',
    'Check how each monster arrived.',
  ],
  defend: [
    'What if their Spell effect activates in the Graveyard?',
    'Save Hound',
    'Negate with Hound',
    'Hound requires activation on the field.',
  ],
  restart: [
    'What if Masquerade recovered Polymerization but you declined to discard?',
    'No extra Graveyard materials',
    'Use Sheep in the Graveyard',
    'Its permission depends on discarding.',
  ],
  side: [
    'What if you are going first against monster effects instead?',
    'Consider Imperm',
    'Always bring in Cyclone',
    'Side for the threats you observed and the turn order.',
  ],
}

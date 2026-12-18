export const chapters = []
export const lessons = {}
function chapter(title, goal, face) {
  chapters.push({ title, goal, face, ids: [] })
}
function lesson(id, title, goal, setup, steps, table) {
  const ch = chapters.at(-1)
  ch.ids.push(id)
  lessons[id] = {
    id,
    title,
    goal,
    setup,
    steps,
    table,
    chapter: chapters.length,
    face: setup.h?.split(' ')[0] || setup.m?.split(' ')[0] || ch.face,
  }
}
// The first choice is the authored move. The view shuffles the choices.
const ask = (prompt, why, good, other, moves = '', patch = {}, extra = {}) => ({
  prompt,
  why,
  choices: [good, other],
  moves,
  patch,
  ...extra,
})
const act = (prompt, why, good, moves = '', patch = {}) => ({
  prompt,
  why,
  choices: [good],
  moves,
  patch,
})
const chain = (...links) => ({ links })
const end = { phase: 'Your End Phase' }
const rival = { phase: 'Their Main Phase 1' }
const battle = { phase: 'Your Battle Phase' }
const back = { phase: 'Your Main Phase 1' }
const faceDown = { set: true }
const drawFive = 'Puppy Beaver Device Book Catty'
chapter('Your very first card', 'Learn the goal, read a monster and put it on the table.', 'Puppy')
lesson(
  'hello',
  'Meet Puppy',
  'Learn what a duel is with just one card.',
  { h: 'Puppy', phase: 'Practice table' },
  [
    ask(
      'How do you usually win?',
      'A duel is a card battle between two people. You each start with 8,000 Life Points (LP). Try to bring your friend’s points to zero.',
      'Bring theirs to 0',
      'Use every card',
    ),
    ask(
      'Which number is Puppy’s attack?',
      'Puppy is a monster. ATK means attack power. DEF means defense. Look at the numbers below Puppy.',
      '300 ATK',
      '100 DEF',
    ),
    ask(
      'How many stars does Puppy have?',
      'Stars show a monster’s Level. Puppy is a Level 2 Beast. Beast is its type, like a family of animals.',
      '2 stars',
      '300 stars',
    ),
    ask(
      'Where does a monster go?',
      'The cards you hold are your hand. Putting a monster onto the field is called a summon. Put Puppy upright in the front row.',
      'Front row',
      'Back row',
      'hPuppy>m',
      back,
    ),
  ],
  'Point to the name, stars, ATK and DEF on any real monster. Put it upright in front of you.',
)
lesson(
  'setup',
  'Deal your first hand',
  'Find the Deck, the hand and the Extra Deck.',
  { phase: 'Before the duel' },
  [
    ask(
      'Which pile do you shuffle?',
      'Your Main Deck is your face-down draw pile. Paris has 40 cards there. Keep the nine special Extra Deck cards separate.',
      'Main Deck',
      'Extra Deck',
    ),
    act(
      'Draw five cards.',
      'Both players take five cards from the top. Lifting a card from the Deck into your hand is called drawing.',
      'Draw five',
      drawFive
        .split(' ')
        .map((k) => 'd' + k + '>h')
        .join(' '),
    ),
    ask(
      'Find the green Spell.',
      'Monsters have attack power. Green Spells and pink Traps help them. In a real duel, keep your hand hidden from your friend.',
      '@Book',
      '@Device',
    ),
    ask(
      'Find the pink Trap.',
      'A Trap is like a surprise you place face-down for later. In this hand, look for Device.',
      '@Device',
      '@Beaver',
    ),
  ],
  'Separate the black and white Extra Deck cards. Shuffle the other 40, draw five and sort them into monsters, Spells and Traps.',
)
lesson(
  'turn',
  'Play your first turn',
  'Start the duel, summon one monster and pass.',
  { phase: 'Your Draw Phase', h: drawFive },
  [
    ask(
      'You go first. Draw another card?',
      'The first player skips the very first draw. Standby comes next. Nothing needs to happen there in this example.',
      'Keep five',
      'Draw a sixth',
      '',
      { phase: 'Your Standby Phase' },
    ),
    act(
      'Enter Main Phase 1.',
      'This is the part of a turn where you make most of your plays.',
      'Start Main Phase 1',
      '',
      back,
    ),
    ask(
      'Normal Summon Beaver.',
      'A Normal Summon puts a monster from your hand face-up in Attack Position. Low Levels like Beaver need no sacrifice.',
      '@Beaver',
      '@Device',
      'hBeaver>m',
    ),
    ask(
      'Can you Normal Summon Puppy too?',
      'We’re skipping Beaver’s optional effect for now. You usually get one Normal Summon or monster Set per turn.',
      'Save Puppy',
      'Normal Summon again',
    ),
    ask(
      'Can the first player attack now?',
      'The opening turn has no Battle Phase. Without a Battle Phase there is no Main Phase 2 either.',
      'Go to the End Phase',
      'Attack',
      '',
      end,
    ),
    ask(
      'Can Puppy still come out?',
      'Yes. Puppy’s own effect allows a Special Summon from your hand in your End Phase. It uses a different rule.',
      'Special Summon Puppy',
      'Spend another Normal Summon',
      'hPuppy>m',
      { defend: 'Puppy' },
    ),
    act(
      'Pass to your friend.',
      'Say “End my turn.” Your friend draws one card, checks Standby and reaches their Main Phase.',
      'Pass the turn',
      '',
      rival,
    ),
  ],
  'Say Draw, Standby, Main 1 and End aloud. Put out Beaver, then place Puppy sideways during the End Phase.',
)
lesson(
  'positions',
  'Stand up or defend',
  'See how a Set differs from a summon.',
  { h: 'Kalantosa Alpha' },
  [
    ask(
      'Which card can you Set without a Tribute?',
      'You can usually play Levels 1–4 directly. Higher Levels normally need monsters already on your field. Look for Level 2.',
      '@Kalantosa',
      '@Alpha',
    ),
    ask(
      'How do you Set a monster?',
      'Use your normal play for the turn. Put it face-down and sideways in the front row. Its defense will matter if attacked.',
      'Face-down sideways',
      'Face-up upright',
      'hKalantosa>m',
      { hidden: true, defend: 'Kalantosa' },
    ),
    act(
      'Imagine it survives until your next turn.',
      'You normally cannot manually turn it upright on the turn you Set it. Your friend passes without attacking.',
      'Next Main Phase',
      'dPuppy>h',
      { phase: 'Your next Main Phase 1' },
    ),
    ask(
      'Turn it face-up to attack.',
      'A Flip Summon turns a face-down defender into a face-up attacker. This does not spend your Normal Summon.',
      'Flip Summon',
      'Special Summon',
      '',
      { hidden: false, defend: null },
    ),
    ask(
      'Does this destroy another card?',
      'Kalantosa only gets that effect after a Special Summon by a Beast monster’s effect. Flipping is different.',
      'No',
      'Yes',
    ),
  ],
  'Practise the three positions using one card. Say which number you would use in battle each time.',
)
chapter('Battle and survival', 'Count damage, learn the phases and protect your field.', 'Beaver')
lesson(
  'direct',
  'Your first attack',
  'Attack an empty field and finish the turn.',
  { m: 'Beaver', phase: 'Your Draw Phase', h: 'Device' },
  [
    act(
      'Draw one for this later turn.',
      'After drawing, check Standby for effects that mention it. None here.',
      'Draw a card',
      'dCatty>h',
      { phase: 'Your Standby Phase' },
    ),
    act(
      'Check the field.',
      'Enter your first Main Phase. Beaver is upright and ready to attack.',
      'Main Phase 1',
      '',
      back,
    ),
    ask(
      'When can Beaver attack?',
      'After Main Phase 1, announce your Battle Phase. Give your friend a chance to respond.',
      'Battle Phase',
      'End Phase',
      '',
      battle,
    ),
    ask(
      'How much damage goes through?',
      'An empty opposing field normally lets you attack directly. Subtract Beaver’s 400 ATK from your friend’s Life Points.',
      '400',
      '100',
      '',
      { opp: 7600 },
    ),
    ask(
      'Can Beaver attack again this turn?',
      'Normally, each attacker gets one attack. After battle you can enter a second Main Phase.',
      'Go to Main Phase 2',
      'Attack twice',
      '',
      { phase: 'Your Main Phase 2' },
    ),
    ask(
      'Set a Trap before you finish.',
      'Place Device face-down in your back row. Then enter the End Phase.',
      '@Device',
      '@Catty',
      'hDevice>s',
      { ...end, ...faceDown },
    ),
  ],
  'Track 8,000 minus 400 on paper. Say every phase in order, including Main Phase 2.',
)
lesson(
  'damage',
  'Battle two monsters',
  'Compare ATK with ATK, then ATK with DEF.',
  { m: 'Beaver Kalantosa', o: 'Guest', phase: 'Their Battle Phase', defend: 'Kalantosa' },
  [
    ask(
      'Their 1,000 ATK attacks your upright Beaver. Who loses?',
      'Face-up Attack Position uses ATK. The lower attacker is destroyed. Its owner loses the difference.',
      'Beaver',
      'Their monster',
      'mBeaver>g',
      { lp: 7400 },
    ),
    ask(
      'Where did Beaver go?',
      'Destroyed cards usually go face-up in the Graveyard, a shared word for each player’s own discard pile. You lost 600 points.',
      'Graveyard',
      'Hand',
    ),
    act(
      'They attack again on a later turn.',
      'Now your sideways Kalantosa is defending. Compare their 1,000 attack to your 1,400 defense.',
      'Compare defense',
      '',
      { phase: 'Their next Battle Phase' },
    ),
    ask(
      'Who takes the 400 difference?',
      'The attacker falls short. They lose 400, but both monsters survive. If they had beaten your DEF, you would normally lose the monster without taking damage.',
      'Your friend',
      'You',
      '',
      { opp: 7600 },
    ),
  ],
  'Turn one monster sideways. Practise battles where attack is higher, lower and equal to defense. Equal means neither is destroyed and no damage.',
)
lesson(
  'tribute',
  'Big monsters',
  'Learn the usual Tribute rule and Alpha’s shortcut.',
  { h: 'Alpha', o: 'Guest' },
  [
    ask(
      'An ordinary Level 8 needs how many Tributes?',
      'Give up your monsters to Tribute Summon. Levels 5–6 usually need one, 7 and up two. Alpha is an exception.',
      'Two',
      'One',
    ),
    ask(
      'Can Alpha use its own shortcut?',
      'Alpha cannot be Normal Summoned or Set. They have 1,000 ATK to your zero. When theirs is higher, Alpha can Special Summon itself from hand.',
      'Special Summon Alpha',
      'Give up their monster',
      'hAlpha>m',
    ),
    ask(
      'Do you still have your Normal Summon?',
      'A Special Summon does not spend it. Read the card to find out when that special play is available.',
      'Yes',
      'No',
    ),
  ],
  'Find the Level on Alpha. Compare the two fields before deciding how to summon it.',
)
chapter('Spells, Traps and Chains', 'Learn when you can respond and how to finish effects.', 'Book')
lesson(
  'spells',
  'Three green cards',
  'Compare Normal, Continuous and Quick-Play Spells.',
  { h: 'Raigeki Hide Book', o: 'Guest' },
  [
    ask(
      'Clear the opposing monster.',
      'Raigeki is a Normal Spell. Play it from your hand in your Main Phase. Your friend can respond before it works.',
      '@Raigeki',
      '@Hide',
      'hRaigeki>s',
      chain('Raigeki · destroy monsters'),
    ),
    act(
      'Your friend passes. Resolve Raigeki.',
      'Resolve means carry out the effect. Their monster and your finished Normal Spell go to their owners’ Graveyards.',
      'Resolve',
      'oGuest>z sRaigeki>g',
      chain(),
    ),
    ask(
      'Play a Spell that stays.',
      'Hide-and-Seek has an infinity symbol. Continuous Spells normally stay face-up. This one protects your Beasts from effect destruction.',
      '@Hide',
      '@Book',
      'hHide>s',
    ),
    ask(
      'Prepare Book for their turn.',
      'The lightning symbol means Quick-Play. Use it from hand on your turn at a legal moment, or Set it first to use it on their turn.',
      'Set Book',
      'Hold it for their turn',
      'hBook>s',
      { set: 'Book' },
    ),
  ],
  'Find a green card with no symbol, one with a lightning symbol and one with an infinity symbol.',
)
lesson(
  'trap',
  'A surprise in the back row',
  'Set a Trap, wait and return a monster.',
  { h: 'Device', r: 'Guest' },
  [
    ask(
      'Where do you put Device?',
      'This pink card is a Normal Trap. Set it face-down in the row behind your monsters.',
      'Back row',
      'Monster row',
      'hDevice>s',
      faceDown,
    ),
    ask(
      'Can you use it immediately?',
      'You normally have to wait until a later turn. Your friend draws, reaches their Main Phase and summons a monster.',
      'Wait for their turn',
      'Flip it now',
      'rGuest>o',
      rival,
    ),
    act(
      'Flip Device and point to their monster.',
      'Choosing a specific card when you activate an effect is called targeting. Ask “Any response?”',
      'Activate Device',
      '',
      { set: false, ...chain('Device · return their monster') },
    ),
    ask(
      'They pass. Where does their monster go?',
      'Device returns it to hand. Returning is different from destroying. The finished Trap goes to your Graveyard.',
      'Their hand',
      'Their Graveyard',
      'oGuest>r sDevice>g',
      chain(),
    ),
  ],
  'Set any spare Trap as a stand-in. Let your partner play a monster and point at it before they respond.',
)
lesson(
  'chain',
  'Who goes first?',
  'Start a Chain, add a response and resolve backwards.',
  { h: 'Beaver', r: 'Ash' },
  [
    act(
      'Normal Summon Beaver.',
      'When summoned this way it can bring another Beaver from your Deck. Say “Beaver effect. Any response?”',
      'Summon Beaver',
      'hBeaver>m',
    ),
    act(
      'Announce the effect.',
      'This starts a list of effects called a Chain. Beaver is link 1. Leave the second Beaver in the Deck for now.',
      'Activate Beaver',
      '',
      chain('Beaver · summon from Deck'),
    ),
    act(
      'Your friend discards Ash Blossom.',
      'Ash can stop this effect. It joins as link 2. Both players now pass.',
      'Add their response',
      'rAsh>z',
      chain('Beaver · summon from Deck', 'Ash · negate Beaver'),
    ),
    ask(
      'Which link resolves first?',
      'The newest link resolves first. Negate means stop that effect from working.',
      'Ash',
      'Beaver',
      '',
      chain('Beaver · negated'),
    ),
    ask(
      'What happens at link 1?',
      'Finish the Chain without adding another response partway through. Ash stopped the effect, but your first Beaver stays.',
      'No second Beaver',
      'Summon another Beaver',
      '',
      chain(),
    ),
  ],
  'Ask your partner to secretly pick Ash or pass. Say the links aloud. Reverse the order to resolve them.',
)
lesson(
  'cost',
  'Pay first, resolve later',
  'Use Veiler to learn costs, targets and timing.',
  { h: 'Veiler', o: 'Guest', phase: 'Their Main Phase 1' },
  [
    ask(
      'Your friend activates a face-up monster effect. When can Veiler respond?',
      'Imagine their monster can search the Deck. Veiler works from your hand during their Main Phase.',
      'During their Main Phase',
      'During your End Phase',
      '',
      chain('Their monster · search'),
    ),
    ask(
      'What must you do before the response?',
      'Send Veiler to the Graveyard as a cost and target their face-up effect monster. Costs stay paid even if your effect is stopped.',
      'Send Veiler now',
      'Wait until it resolves',
      'hVeiler>g',
      chain('Their monster · search', 'Veiler · negate'),
    ),
    act(
      'Resolve Veiler first.',
      'It negates that monster’s effects until the end of this turn. A semicolon on a card separates activation actions from resolution.',
      'Resolve Veiler',
      '',
      chain('Their monster · negated'),
    ),
    ask(
      'Does their effect search?',
      'Finish link 1. A colon introduces a condition or timing requirement. Checking these marks helps you read long effects.',
      'No',
      'Yes',
      '',
      chain(),
    ),
  ],
  'Read a real card up to the semicolon. Point out what happens now and what waits for resolution.',
)
chapter('Meet the Melffys', 'Let your animals retreat and bring friends onto the field.', 'Wally')
const puppyStart = [
  ask(
    'When can Puppy jump out for free?',
    'During your End Phase Puppy can Special Summon itself from hand. Put it sideways to defend.',
    'Your End Phase',
    'Their Draw Phase',
    'hPuppy>m',
    { ...end, defend: 'Puppy' },
  ),
  act(
    'Your friend summons a monster.',
    'On their turn a Normal or Special Summon can trigger Puppy. A trigger means something just happened that lets you use an effect.',
    'They summon',
    'rGuest>o',
    rival,
  ),
  ask(
    'How can Puppy help now?',
    'Announce Puppy before moving it. Your friend passes. Returning and calling a friend happen during the same effect.',
    'Activate Puppy',
    'Attack on their turn',
    '',
    chain('Puppy · retreat and call'),
  ),
  ask(
    'Return Puppy and call a small Beast.',
    'Puppy can bring a Level 2 or lower Beast from the Deck, except another Puppy. Kalantosa can destroy a card after arriving this way.',
    '@Kalantosa',
    '@Puppy',
    'mPuppy>h dKalantosa>m',
    { ...chain(), defend: 'Kalantosa' },
  ),
]
const kal = [
  ask(
    'When does Kalantosa act?',
    'Puppy finished calling Kalantosa. Now start a new Chain, a fresh chance to use effects. Choose their monster to destroy.',
    'New Chain',
    'Inside Puppy’s effect',
    '',
    chain('Kalantosa · destroy target'),
  ),
  act(
    'They pass. Clear the monster.',
    'Puppy is safely in hand. It can come out in your next End Phase.',
    'Resolve Kalantosa',
    'oGuest>z',
    chain(),
  ),
]
lesson(
  'puppy',
  'Puppy calls a friend',
  'Turn one small dog into a way to remove a monster.',
  { h: 'Puppy', r: 'Guest' },
  [...puppyStart, ...kal],
  'Use two marked slips for Puppy and Kalantosa. Have your partner summon a monster. Practise saying “new Chain”.',
)
lesson(
  'wally',
  'Wally brings two friends',
  'Build a pair that can react to the next summon.',
  { h: 'Wally', r: 'Guest Guest', phase: 'Your End Phase' },
  [
    act(
      'Put Wally out in your End Phase.',
      'Wally can Special Summon itself from hand. Start in Defense Position.',
      'Summon Wally',
      'hWally>m',
      { defend: 'Wally' },
    ),
    act(
      'Your friend summons.',
      'Wally can now retreat. Their first monster is already on the field.',
      'They summon',
      'rGuest>o',
      rival,
    ),
    ask(
      'Who can Wally call?',
      'Return Wally to hand. Its effect can summon two Melffys from the Deck with different names. Neither can be Wally.',
      'Puppy and Catty',
      'Two Puppies',
      'mWally>h dPuppy>m dCatty>m',
      { defend: 'Puppy Catty' },
    ),
    ask(
      'Can the pair react to that same summon?',
      'They were still in the Deck when it happened. Wait for a new summon or an attack targeting one of them.',
      'Wait',
      'React now',
    ),
    act(
      'They summon again.',
      'This time both animals were present. They can start a Chain together.',
      'Another summon',
      'rGuest>o',
    ),
    ask(
      'We want Catty to resolve first. Choose link 1.',
      'Puppy first and Catty second means Catty will resolve first. Both orders can work.',
      'Puppy',
      'Catty',
      '',
      chain('Puppy · summon', 'Catty · search'),
    ),
    act(
      'Catty runs home and finds Pinny.',
      'Catty takes a Beast from the Deck into your hand. Do not summon it yet.',
      'Resolve Catty',
      'mCatty>h dPinny>h',
      chain('Puppy · summon'),
    ),
    act(
      'Puppy runs home and brings Kalantosa.',
      'Both links are finished. Now you can use Kalantosa.',
      'Resolve Puppy',
      'mPuppy>h dKalantosa>m',
      { ...chain(), defend: 'Kalantosa' },
    ),
    ...kal,
  ],
  'Lay Puppy and Catty side by side. Have your friend summon twice. Identify the exact summon that lets them respond.',
)
lesson(
  'steps',
  'Start with Footsteps',
  'Build a hand and learn a turn restriction.',
  { h: 'Footsteps Beaver' },
  [
    ask(
      'Can you call a second Beaver before Footsteps?',
      'Footsteps allows only Melffy Special Summons for the entire turn. Beaver is a Beast, but its name is not Melffy.',
      'Save Beaver',
      'Special Summon Beaver first',
    ),
    ask(
      'Which group can you add?',
      'Add up to four Melffy monsters with different names. Keep the Main Phase short because this Spell takes you straight to the End Phase.',
      'Wally, Puppy, Catty, Pinny',
      'Four Puppies',
      'hFootsteps>g dWally>h dPuppy>h dCatty>h dPinny>h',
      end,
    ),
    ask(
      'Which Phase are you in now?',
      'Footsteps moved you to the End Phase. You can use the animals’ own End Phase effects now.',
      'End Phase',
      'Battle Phase',
    ),
    act(
      'Bring out Wally.',
      'Let its effect finish before activating another. For this exercise keep Puppy, Catty and Pinny in hand.',
      'Summon Wally',
      'hWally>m',
      { defend: 'Wally' },
    ),
    ask(
      'On their turn, is the previous turn’s restriction still active?',
      'The restriction ended with your turn. Puppy can now call Kalantosa when its effect is available.',
      'No',
      'Yes',
      '',
      rival,
    ),
  ],
  'Find four different names in your physical Deck. Put the Deck down and say “End Phase” before summoning anyone.',
)
chapter('The Extra Deck', 'Stack cards for Xyz and add Levels for Synchro.', 'Forest')
const beavers = [
  ask(
    'Normal Summon your starter.',
    'Play Beaver from your hand. It can bring another Nimble monster from your Deck or Graveyard.',
    '@Beaver',
    '@Puppy',
    'hBeaver>m',
  ),
  act(
    'Your friend passes. Call the second Beaver.',
    'This is a Special Summon. You now have two Level 2 monsters.',
    'Summon Beaver',
    'dBeaver>m',
  ),
]
const forest = [
  ask(
    'Which monster can sit on the two Beavers?',
    'Xyz is pronounced “ik-seez”. Forest needs two Level 2 monsters. Stack them and place Forest on top.',
    '@Forest',
    '@Merry',
    'mBeaver>x mBeaver>x eForest>m',
    { defend: 'Forest' },
  ),
  ask(
    'What is the number on Forest?',
    'Black Xyz cards have Ranks. The cards underneath are materials. They are no longer separate monsters on the field.',
    'Rank 2',
    'Level 4',
  ),
  ask(
    'Detach one material. Where does it go?',
    'Take a Beaver from under Forest and send it to the Graveyard as the cost to search.',
    'Graveyard',
    'Hand',
    'xBeaver>g',
    chain('Forest · find a Melffy'),
  ),
  act(
    'Resolve the search.',
    'Forest can add a Melffy card. Take Wally for the End Phase. Shuffle after searching your physical Deck.',
    'Find Wally',
    'dWally>h',
    chain(),
  ),
  act(
    'Go to your End Phase.',
    'Summon Wally by its effect. When it retreats next turn, Forest can also react.',
    'Bring out Wally',
    'hWally>m',
    { ...end, defend: 'Forest Wally' },
  ),
]
lesson(
  'forest',
  'Two Beavers make Forest',
  'Make your first Xyz Summon and use a material.',
  { h: 'Beaver Puppy' },
  [...beavers, ...forest],
  'Physically stack Forest on two Beavers. Slide one out from under it, send it to the Graveyard and find Wally.',
)
lesson(
  'cat',
  'Rescue Cat opens',
  'Use negated monsters as materials.',
  { h: 'Rescue Puppy' },
  [
    ask(
      'Who can get two Beasts at once?',
      'Normal Summon Rescue Cat. It has a separate effect you can choose to activate.',
      '@Rescue',
      '@Puppy',
      'hRescue>m',
    ),
    act(
      'Pay the cost first.',
      'Send Cat itself from the field to the Graveyard. Pause for your friend to respond.',
      'Send Rescue Cat',
      'mRescue>g',
      chain('Rescue Cat · summon two'),
    ),
    act(
      'Bring out two Beavers.',
      'Cat can summon two Level 3 or lower Beasts. Their effects are negated and they will be destroyed in the End Phase if still monsters here.',
      'Summon both',
      'dBeaver>m dBeaver>m',
      { ...chain(), muted: 'Beaver' },
    ),
    ask(
      'Can you still use them as Xyz materials?',
      'You need their Levels. Negating their effects does not erase their Levels.',
      'Yes',
      'No',
      '',
      { muted: null },
    ),
    ...forest,
  ],
  'Send Rescue Cat to the Graveyard before touching the Deck. Compare this with Beaver, who stays on the field.',
)
lesson(
  'pinny',
  'Add the stars with Pinny',
  'Make a Synchro Summon during their turn.',
  { m: 'Catty', r: 'Guest', phase: 'Their Main Phase 1' },
  [
    act(
      'Your friend summons.',
      'Catty sees it and can start a Chain to return to your hand.',
      'They summon',
      'rGuest>o',
    ),
    ask(
      'Which Beast should Catty find?',
      'Catty returns while face-up on your field. Pinny can now use its Quick Effect from your hand once the Chain finishes.',
      '@Pinny',
      '@Forest',
      'mCatty>h dPinny>h',
    ),
    act(
      'Activate Pinny’s Quick Effect.',
      'Quick means this effect can also respond during their turn. Your friend passes.',
      'Summon Pinny',
      'hPinny>m',
    ),
    ask(
      'Which total matches Merry Melffys?',
      'A Synchro Summon adds Levels. Pinny is a Level 2 Tuner. Its special effect lets you use Level 2 Catty from hand immediately.',
      '2 + 2 = 4',
      'Rank 2',
      'mPinny>g hCatty>g eMerry>m',
    ),
    ask(
      'Where did the materials go?',
      'Synchro materials usually go to the Graveyard. They are not stacked underneath like Xyz materials.',
      'Graveyard',
      'Under Merry',
    ),
    act(
      'Use Merry’s effect in a new Chain.',
      'Target their face-up monster. With no response, return it to their hand.',
      'Return their monster',
      'oGuest>r',
    ),
  ],
  'Place Pinny on the table and keep Catty in hand. Add the stars, move both to the Graveyard and put Merry on the field.',
)
lesson(
  'mommy',
  'Build a bigger stack',
  'Use Mommy to summon Godmommy.',
  { h: 'School' },
  [
    ask(
      'When can you play Obedience Schooled?',
      'You must control no monsters. Choose three different small Beast effect monsters. Their effects are negated. You can only Special Summon Beasts for the rest of this turn.',
      'On this empty field',
      'Only with a monster',
      'hSchool>g dPuppy>m dCatty>m dPony>m',
      { muted: 'Puppy Catty Pony' },
    ),
    act(
      'Stack all three under Mommy.',
      'Mommy needs two or more Level 2 Beasts. Here we use all three before the End Phase.',
      'Summon Mommy',
      'mPuppy>x mCatty>x mPony>x eMommy>m',
      { muted: null },
    ),
    ask(
      'How many cards go under Godmommy?',
      'Stack Godmommy on Mommy. Move Mommy and her three materials underneath. Godmommy can now find a Melffy Spell or Trap.',
      'Four',
      'Three',
      'mMommy>x eGodmommy>m',
    ),
    ask(
      'Can you detach five yet?',
      'There are only four underneath. Use the search for Tag to prepare a later turn.',
      'No, find Tag',
      'Yes, detach five',
      'dTag>h',
    ),
  ],
  'Count the cards underneath twice. The face-up Xyz on top does not count as its own material.',
)
chapter('Play a whole turn', 'Put the smaller moves together and try a surprise.', 'Joyous')
lesson(
  'round',
  'From opening hand to their turn',
  'Set a Trap, build Forest and react with Wally.',
  { h: 'Beaver Puppy Device Book Veiler', r: 'Guest' },
  [
    ...beavers,
    ...forest.slice(0, -1),
    ask(
      'Prepare a response before leaving Main Phase 1.',
      'A Trap must be Set first. Prepare Device while you still have a Main Phase.',
      '@Device',
      '@Puppy',
      'hDevice>s',
      faceDown,
    ),
    forest.at(-1),
    act(
      'Your friend summons next turn.',
      'You decide to use Wally first. Keep the Trap ready in case you need it later.',
      'They summon',
      'rGuest>o',
      rival,
    ),
    act(
      'Return Wally to hand.',
      'Call Puppy and Catty from the Deck. Forest saw another Melffy return to hand.',
      'Call two friends',
      'mWally>h dPuppy>m dCatty>m',
      { defend: 'Forest Puppy Catty' },
    ),
    ask(
      'What can Forest do now?',
      'In a new Chain, target their face-up monster. It cannot attack and its effects are negated while it stays face-up.',
      'Stop their monster',
      'Draw five cards',
      '',
      { stopped: true },
    ),
  ],
  'Deal the five shown here. Ask your partner to announce one summon. Take turns explaining why Forest can react.',
)
lesson(
  'joy',
  'Win through a blocker',
  'Use Joyous to deal the last 2,000 damage.',
  { h: 'Beaver Puppy', o: 'Guest', opp: 2000 },
  [
    ...beavers,
    ask(
      'Which Xyz lets Melffys attack directly?',
      'Use the two Level 2 Beasts for Joyous Melffys. Choose Attack Position.',
      '@Joyous',
      '@Forest',
      'mBeaver>x mBeaver>x eJoyous>m',
    ),
    act(
      'Use Joyous before battle.',
      'Detach one material. Your Melffys can now attack directly this turn, even with a monster in the way.',
      'Detach Beaver',
      'xBeaver>g',
    ),
    ask(
      'Which attack wins this duel?',
      'Enter the Battle Phase. A direct attack deals all 2,000 ATK. Fighting their 1,000 ATK monster would only deal 1,000.',
      'Attack directly',
      'Attack the monster',
      '',
      { ...battle, opp: 0 },
    ),
  ],
  'Start your friend at 2,000 points. Compare attacking a 1,000 ATK monster with attacking directly.',
)
lesson(
  'recover',
  'When they stop Beaver',
  'Find a second plan after an interruption.',
  { h: 'Beaver Puppy Device', r: 'Ash Guest' },
  [
    ...lessons.chain.steps,
    ask(
      'Your second Beaver never came. Can you still make Forest now?',
      'With one Level 2 monster, you are short a material. Save the Plan B cards.',
      'No, set Device',
      'Summon Forest',
      'hDevice>s',
      faceDown,
    ),
    ...puppyStart,
    ...kal,
  ],
  'Have your partner choose whether to use Ash. If they pass, make Forest. If they use it, keep Puppy for your End Phase.',
)
lesson(
  'locals',
  'Your first match',
  'Shuffle, speak up and finish a match together.',
  { phase: 'Practice table' },
  [
    ask(
      'How many cards do you start with?',
      'Shuffle, offer a cut and decide who goes first. Draw five each. A match is usually best of three duels.',
      'Five',
      'Six',
      drawFive
        .split(' ')
        .map((k) => 'd' + k + '>h')
        .join(' '),
    ),
    ask(
      'After announcing a search, what do you say?',
      'Give your opponent a chance to respond. You can ask to read their cards. If a rule is unclear, pause and ask a judge.',
      'Any response?',
      'I already took my card',
    ),
    ask(
      'What if you end your own turn with seven cards in hand?',
      'After End Phase effects, normally discard until you have six. Check the count after your Melffys have come out.',
      'Discard down to six',
      'Draw another',
    ),
    ask(
      'You each won a duel. Who wins the match?',
      'Start fresh at 8,000 each for the deciding duel. The loser of the previous duel chooses who goes first.',
      'Winner of game three',
      'First game winner',
    ),
  ],
  'Play one face-up practice duel together, then try hidden hands. Write down one confusing decision for next time.',
)
chapter('Cards you’ll meet', 'Optional lessons for mechanics outside your deck.', 'Sandayu')
lesson(
  'other',
  'Fusion and Ritual',
  'Recognize two more ways to summon.',
  { phase: 'Practice table' },
  [
    ask(
      'Where does a purple Fusion monster begin?',
      'Fusion effects use the materials written on a purple monster. Usually you use a Spell such as Polymerization to bring it out.',
      'Extra Deck',
      'Main Deck',
    ),
    ask(
      'Where does a blue Ritual monster usually begin?',
      'Ritual monsters go in the Main Deck. A Ritual Spell usually tells you what to Tribute and how the Levels must add up.',
      'Main Deck',
      'Extra Deck',
    ),
    ask(
      'Can you use the same materials twice?',
      'Usually the first summon moves those cards away. Always read the effect for the places you can use materials from.',
      'Only if another effect allows it',
      'Always',
    ),
  ],
  'Ask your partner to show you a Lunalight Fusion Monster. Find the named materials at the start of its text.',
)
lesson(
  'link',
  'Link arrows',
  'Read a dark blue card and follow its arrows.',
  { phase: 'Link example', diagram: 'link' },
  [
    ask(
      'Can a Link Monster defend?',
      'A Link Monster has a Link Rating instead of a Level and has no DEF. It stays in Attack Position while on the field.',
      'No',
      'Yes',
    ),
    ask(
      'A Link-2 requires two Effect Monsters. How many ordinary effect monsters do you need?',
      'Each ordinary monster counts as one. A Link Monster can usually count as one or its own Link Rating. Meet the printed requirements too.',
      'Two',
      'One',
    ),
    ask(
      'Which spaces are the arrows pointing to?',
      'A Link summoned from Extra needs an Extra Monster Zone or a Main Monster Zone a Link points to. Follow the two diagonal arrows.',
      '1 and 3',
      '2 and 4',
    ),
  ],
  'Ask to borrow I:P Masquerena. Point out its Link Rating and the two zones it opens from the left Extra Monster Zone.',
)
lesson(
  'scales',
  'Pendulum scales',
  'Understand the two outer Spell and Trap spaces.',
  { phase: 'Scale example', diagram: 'scales' },
  [
    ask(
      'Where do you play a Pendulum card as a Spell?',
      'These cards have two text boxes. The upper one works as a Spell in a Pendulum Zone. Use the leftmost or rightmost back-row slot.',
      'At either end',
      'In the middle',
    ),
    ask(
      'With scales 1 and 5, which Levels fit?',
      'Once per turn, a Pendulum Summon can bring out eligible monsters with Levels strictly between the scales.',
      '2, 3 and 4',
      '1 through 5',
    ),
    ask(
      'Where does a Pendulum card usually go from the field instead of the Graveyard?',
      'It normally goes face-up to the Extra Deck. Pendulum Summoning from there requires an Extra Monster Zone or a zone a Link points to.',
      'Face-up Extra Deck',
      'Main Deck',
    ),
  ],
  'Borrow Tiger and Wolf. Read each upper text box. One scale can use its own effect without making a Pendulum Summon.',
)
lesson(
  'speed',
  'Fast effects and banishing',
  'Recognize response windows and other card symbols.',
  { phase: 'Practice table', g: 'Footsteps Puppy Catty' },
  [
    ask(
      'Can a Normal Spell normally respond to another effect?',
      'Most Normal Spells start a Chain in your Main Phase. Quick effects, Quick-Play Spells and many Traps can respond if their conditions are met.',
      'No',
      'Yes',
    ),
    ask(
      'What can respond to a Counter Trap?',
      'The curved arrow marks a Counter Trap. It has Spell Speed 3. Only another legal Counter Trap can chain directly to it.',
      'Another Counter Trap',
      'A Quick-Play Spell',
    ),
    ask(
      'Where does a Field Spell go?',
      'Field Spells have a compass symbol and their own Field Zone. Equip Spells have a cross and usually stay attached to a monster.',
      'Field Zone',
      'Extra Deck',
    ),
    act(
      'Imagine Footsteps was used earlier.',
      'Its Graveyard effect can banish itself and target two other Melffy cards in your Graveyard. Banished cards sit in a separate pile.',
      'Check the Graveyard',
      '',
      { phase: 'Later Main Phase' },
    ),
    ask(
      'Take Puppy back. Where does Catty go?',
      'Banish Footsteps as cost. Return one target to hand and put the other at the bottom of the Deck.',
      'Bottom of Deck',
      'Under Puppy',
      'gFootsteps>b gPuppy>h gCatty>d',
    ),
  ],
  'Mark a separate spot for banished cards. Practise telling a banish from a discard.',
)
lesson(
  'build',
  'Build a legal deck',
  'Know which cards go in which pile.',
  { phase: 'Before a match' },
  [
    ask(
      'How many cards belong in the Main Deck?',
      'For an ordinary constructed duel, use 40 to 60 cards. Paris starts with 40 so she sees her favourite starters more often.',
      '40 to 60',
      'Exactly 60',
    ),
    ask(
      'Must you fill all 15 Extra Deck spaces?',
      'You may use zero to 15. The nine here are enough to rehearse the Melffy lines. A separate Side Deck can have up to 15.',
      'No',
      'Yes',
    ),
    ask(
      'Can you add a fourth copy of Puppy to the Side Deck?',
      'Usually you can have at most three of the same card by name across all three piles combined. Some cards have lower limits or are forbidden.',
      'No',
      'Yes, the Side Deck resets the limit',
    ),
    ask(
      'When do you lose for running out of cards?',
      'Normally, when you must draw but cannot. Some card effects also give special ways to win. For a real event check the current local rules and card list.',
      'When you cannot make a required draw',
      'As soon as the Deck is empty',
    ),
  ],
  'Count the three piles separately. Group repeated names together and check the current Forbidden and Limited List before a tournament.',
)
lesson(
  'replay',
  'When the target changes',
  'Learn a replay during the Battle Step.',
  { m: 'Beaver', o: 'Guest', r: 'Guest', phase: 'Your Battle Phase' },
  [
    act(
      'Declare an attack on their monster.',
      'The Battle Phase includes a Start Step, a Battle Step for declaring an attack and a Damage Step to work it out. Finish in the End Step.',
      'Declare the attack',
    ),
    act(
      'They summon another monster with a response.',
      'Their available monsters changed in the Battle Step, before damage. This can cause a replay. No damage has happened yet.',
      'A second monster arrives',
      'rGuest>o',
    ),
    ask(
      'Must Beaver fight the original target?',
      'Choose a legal target again with that attacker or stop the attack. Facing two stronger monsters, we stop here.',
      'Cancel the attack',
      'Fight the first monster',
    ),
    ask(
      'Can Beaver declare a fresh attack later in this Battle Phase?',
      'It already declared its attack. You can still use another eligible attacker. Fewer effects are allowed once you reach the Damage Step.',
      'No, finish battle',
      'Yes, try again',
      '',
      { phase: 'Your Main Phase 2' },
    ),
  ],
  'Place a second monster down after the attack is announced. Pause before comparing ATK. Say whether you would change the target or stop.',
)
lesson(
  'timing',
  'Several effects at once',
  'See how triggers and fast responses fit together.',
  { m: 'Puppy Catty', o: 'Guest', phase: 'Their Main Phase 1' },
  [
    ask(
      'Their monster was just summoned. Puppy and Catty both noticed. Who orders your two optional effects?',
      'Assume there are no other triggers. You may choose both and put them in either order.',
      'You choose',
      'Your friend chooses',
    ),
    ask(
      'What if a mandatory trigger is also waiting?',
      'In the ordinary simultaneous trigger order, mandatory effects come before optional effects. Within each group the turn player goes first, then the other player.',
      'Place mandatory triggers first',
      'Always put Puppy first',
    ),
    ask(
      'With both animal triggers declared, can your friend respond?',
      'Legal fast effects can follow the triggers. The other player gets the next chance to respond to the last link. Both pass to start resolution.',
      'Yes, with a legal fast effect',
      'No more effects are possible',
      '',
      chain('Catty · search', 'Puppy · summon'),
    ),
    act(
      'Resolve Puppy, then Catty.',
      'Your friend passes. Puppy brings Kalantosa. Catty finds Pinny. No new effects join during resolution.',
      'Resolve both',
      'mPuppy>h dKalantosa>m mCatty>h dPinny>h',
      chain(),
    ),
    ...kal,
  ],
  'Give each player a token to represent a response. Point at the last effect added and work backward, then check for a new Chain.',
)

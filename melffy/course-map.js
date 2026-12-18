// Each stop ends at an exclusive board step and adds one unaided transfer task.
// A > sequence asks for successive taps. @ labels identify printed cards.
export const checks = {
  hello: [
    '3|Meet Puppy|Tap Puppy’s attack number on the card.|300|100|The first number after ATK is 300. The 100 after DEF is for defending.',
    '4|Your first summon|Place Puppy on your field.|Front row|Back row|The back row holds Spells and Traps. Monsters like Puppy live in front.',
  ],
  puppy: [
    '4|Puppy calls a friend|Puppy runs home. Who can come from the Deck?|@Kalantosa|@Puppy|Puppy can call a small Beast with a different name. Kalantosa is one.',
    '6|Your first rescue|Put the rescue in order.|They summon>Puppy returns>Kalantosa acts||Puppy sees their summon, goes home and calls Kalantosa. Only then can Kalantosa destroy a card.',
  ],
  setup: [
    '1|Two piles|Where do you draw your starting cards from?|Main Deck|Extra Deck|The Extra Deck keeps special monsters apart. Shuffle the Main Deck for your hand.',
    '2|Draw your hand|You have drawn four opening cards. How many more?|One|Two|Both players start with five. Four plus one makes five.',
    '3|Spot a Spell|Find the green card.|@Book|@Puppy|Look at the border. Puppy has a monster frame. Book of Moon is green.',
    '4|Match the card types|Match all three cards to their jobs.|@Device>@Book>@Puppy||Device is a pink Trap. Book of Moon is a green Spell. Puppy is a monster.',
  ],
  turn: [
    '2|A fresh start|You go second. What comes before Standby?|Draw one|Attack|The first player skips their very first draw. You are going second.',
    '4|One normal play|After a Normal Summon can you normally Set a second monster this turn?|No|Yes|A regular monster Set uses the same allowance as a Normal Summon.',
    '5|First turn limits|You started the duel. Can you enter the Battle Phase this turn?|No|Yes|The player going first skips the entire Battle Phase on turn one.',
    '7|One more friend|When can Puppy bring itself out from your hand?|Your End Phase|Their End Phase|Puppy says your End Phase. It can come out even after your Normal Summon.',
  ],
  positions: [
    '2|Hide a defender|How do you Set a monster?|Face-down sideways|Face-up upright|Upright means Attack Position. A Set monster starts hidden in defense.',
    '3|Wait a turn|You just Set a monster normally. Can you Flip Summon it immediately?|No|Yes|Wait until a later turn to change its position yourself.',
    '5|Flip a monster|Does flipping Kalantosa count as a Beast effect summoning it?|No|Yes|A Flip Summon is different from a Special Summon by a Beast effect.',
  ],
  direct: [
    '3|Start a battle|Order the phases of this attacking turn.|Draw>Standby>Main Phase 1>Battle||Check Standby after drawing. Prepare in Main Phase 1 before battle.',
    '4|Attack directly|Beaver hits directly for 400. Your friend had 8,000. How many now?|7600|8400|Damage reduces Life Points. Subtract 400 from 8,000.',
    '6|After battle|You want to Set a Trap after attacking. Where next?|Main Phase 2|Draw Phase|Draw starts a new turn. Main Phase 2 lets you prepare before ending this one.',
  ],
  damage: [
    '2|Compare attackers|A 1,000 ATK monster beats a 400 ATK attacker. How much damage gets through?|600|1000|In Attack Position subtract the smaller ATK from the larger one.',
    '4|Defense saves the day|Your 1,400 DEF beats their 1,000 ATK. Who loses 400?|They do|You do|Their attacker falls short. Your defender survives and the attacker’s controller takes the difference.',
  ],
  tribute: [
    '1|Make room|An ordinary Level 5 monster needs how many Tributes?|One|Two|Levels 5 and 6 normally require one. Two is usual from Level 7 up.',
    '3|Alpha’s own rule|Can you Tribute Summon Alpha with two monsters?|No|Yes|Alpha specifically cannot be Normal Summoned or Set. Use its own Special Summon condition.',
  ],
  spells: [
    '2|One use|After Raigeki finishes its Chain, where does it normally go?|Graveyard|Your hand|A Normal Spell usually goes to the Graveyard after its Chain finishes.',
    '3|A lasting effect|Which stays face-up after resolving normally?|@Hide|@Raigeki|Look for the infinity mark on Hide-and-Seek. Raigeki is a one-use Normal Spell.',
    '4|A quick response|You Set Book of Moon this turn. Can you activate that copy immediately?|No|Yes|A Set Quick-Play Spell normally waits until a later turn.',
  ],
  trap: [
    '2|Set a surprise|Place Device face-down.|Back row|Front row|Device is a Trap. The front row is for monsters.',
    '4|Back to hand|Device returns their Main Deck monster. Is that destruction?|No|Yes|Returning to hand is different from destroying. They may play it again.',
  ],
  chain: [
    '2|Ask for a response|Beaver activates. Before taking another Beaver, what do you do?|Ask for a response|Summon immediately|Let the other player respond before you resolve the effect.',
    '3|Build the Chain|Tap the effects in activation order.|@Beaver>@Ash||Beaver asks for a friend first. Ash responds to Beaver.',
    '5|Work backwards|Tap the effects in resolution order.|@Ash>@Beaver||The latest response resolves first. Ash stops the effect, so the original Beaver stays alone.',
  ],
  cost: [
    '2|Pay up front|When does Veiler leave your hand?|At activation|After resolving|Sending Veiler to the Graveyard is a cost. Pay before anyone responds.',
    '4|What stays paid|If Veiler’s effect is negated, do you get it back?|No|Yes|Stopping an effect does not refund its cost.',
  ],
  wally: [
    '3|Meet Wally|Who can Wally call together?|Puppy and Catty|Two Puppies|Wally calls two Melffys with different names, excluding Wally.',
    '5|A fresh summon|Can the newcomers react to the summon that brought Wally home?|No|Yes|They were in the Deck at that moment. Wait for the next opportunity.',
    '8|Two little helpers|Puppy was link 1 and Catty link 2. Resolve in order.|@Catty>@Puppy||The last link acts first. Catty finds a Beast before Puppy calls one.',
    '10|A new Chain|When can Kalantosa start its own Chain?|After both finish|Halfway through|Finish the whole Chain before starting another.',
  ],
  steps: [
    '2|Choose four names|Can Footsteps add two copies of Puppy together?|No|Yes|Pick up to four different Melffy monster names.',
    '3|Skip to the end|After Footsteps resolves, can you start battle this turn?|No|Yes|The effect sends you straight to your End Phase.',
    '5|A new turn|Can you Special Summon Beaver earlier in a turn you use Footsteps?|No|Yes|The restriction covers the entire turn. Beaver is a Beast but has no Melffy name.',
  ],
  forest: [
    '2|Find a second Beaver|Which starter can bring out another copy of itself?|@Beaver|@Puppy|Puppy excludes itself. Nimble Beaver can summon another Nimble Beaver.',
    '4|Two stars make a stack|Two Level 2 monsters make which Rank here?|Rank 2|Rank 4|For this Xyz Summon match Levels. Do not add them.',
    '5|Detach one|Where does a detached Beaver normally go?|Graveyard|Hand|Detach means removing a material from underneath. It usually goes to the Graveyard.',
    '7|Find Wally|Forest adds Wally to your hand. When can Wally summon itself?|Your End Phase|Their Standby Phase|Adding is not summoning. Wait for your End Phase.',
  ],
  cat: [
    '2|Rescue Cat’s cost|Where is Cat while your friend responds to its effect?|Graveyard|Field|You send Cat itself as the cost before your friend responds.',
    '4|Two quiet Beasts|Can you use these two Level 2 Beasts as Xyz materials while negated?|Yes|No|Negating their effects leaves their Levels intact.',
    '6|A different starter|Which black card can you make with these two Level 2 Beasts?|@Forest|@Merry|Merry is a white Synchro. Forest is a black Rank 2 Xyz.',
    '9|From Cat to Wally|Put this line in order.|Send Cat>Stack two Beasts>Detach>Find Wally||Cat brings the Beasts. Forest needs a material to detach before it can search.',
  ],
  pinny: [
    '2|Catty finds Pinny|Where does Catty put the Beast it finds?|Hand|Field|Catty adds a Beast to your hand. Puppy summons one instead.',
    '4|Add the stars|A Level 2 Tuner plus Level 2 Catty makes what Level?|4|2|Synchro Summons add the Levels. Matching them was for Xyz.',
    '6|Merry sends one home|What happens to an ordinary monster Merry returns?|Goes to hand|Is destroyed|Returning a card to hand bypasses destruction.',
  ],
  mommy: [
    '2|Obedience Schooled|Can you start this Spell while controlling Puppy?|No|Yes|You need an empty monster field on your side.',
    '4|Count the materials|Mommy has three materials. How many does Godmommy get on top of her?|Four|Three|Mommy herself becomes a fourth material underneath Godmommy.',
  ],
  round: [
    '2|Choose an opener|Who can start the two-Beaver line?|@Beaver|@Wally|Wally waits for the End Phase. Normal Summon Beaver first.',
    '5|Build Forest|Tap in the order you use them.|@Beaver>@Forest>@Wally||Use the Beavers to make Forest, then find Wally.',
    '7|Plan ahead|When should you Set Device this turn?|Main Phase|End Phase|Prepare the Trap before you leave your Main Phase.',
    '10|Welcome the pair|Who replaces Wally in this line?|Puppy and Catty|Two Wallys|Wally cannot bring another Wally with this effect.',
    '11|Forest responds|Which card can now stop a face-up monster’s effects?|@Forest|@Puppy|A different face-up Melffy returned to your hand. That can trigger Forest.',
  ],
  joy: [
    '3|Find a way through|Who enables a direct attack through a blocker?|@Joyous|@Forest|Joyous Melffys can detach to allow direct attacks this turn.',
    '5|Count lethal damage|They have 2,000 left. How much does Joyous deal directly?|2000|1000|A direct attack uses full ATK. Do not subtract the blocker’s ATK.',
  ],
  recover: [
    '3|An interruption|Ash is link 2. Which effect resolves first?|@Ash|@Beaver|Resolve the most recent link first.',
    '5|What survives|Ash stopped Beaver. How many Beavers do you control?|One|Zero|Negating an effect does not destroy its monster.',
    '7|A backup plan|What should you do before bringing out Puppy in the End Phase?|Set Device|Normal Summon again|Your Normal Summon was used. Set the Trap while you still can.',
    '10|Recover with Puppy|A new monster appears. Who can Puppy call to destroy a card?|@Kalantosa|@Puppy|Kalantosa can destroy after being called by a Beast. Puppy cannot call itself.',
    '12|Finish the response|Put the recovery in order.|Ash stops Beaver>Set Device>Summon Puppy>React on their turn||Prepare Device in Main Phase, then Puppy in End Phase. Wait for the opponent to summon.',
  ],
  locals: [
    '1|Getting seated|After shuffling, what do you offer your opponent?|A cut|A look at your hand|Offer the Deck for a cut. Keep your starting five private.',
    '2|Speak up|Their card is unfamiliar. What can you say?|May I read that card?|I have to guess|Pause and ask about a public card. A judge can help with a rules question.',
    '3|End the turn|You have eight cards after End Phase effects. Normally discard how many?|Two|One|Your usual hand limit is six at the end of your turn.',
    '4|Match day|Plan the deciding duel without hints.|@Beaver>@Forest>@Wally>@Puppy||Normal Summon Beaver and bring another. Stack them for Forest, find Wally and play it at the end. When your opponent summons, Wally can call Puppy and Catty.',
  ],
  other: [
    '2|Fusion and Ritual|Which usually starts in the Main Deck?|Ritual monster|Fusion monster|Fusion monsters begin in the Extra Deck.',
    '3|Read the materials|Can any two monsters always make any Fusion?|No|Yes|Check the materials printed on that Fusion and the effect you use.',
  ],
  link: [
    '2|Count Link Ratings|Can you put a Link Monster in Defense Position?|No|Yes|Link Monsters have no DEF and cannot be turned sideways to defend.',
    '3|Follow the arrows|Can a Link Summon from Extra use an unlinked Main Monster Zone?|No|Yes|Use an available Extra Monster Zone or a Main Monster Zone a Link points to.',
  ],
  scales: [
    '2|Between the scales|With scales 1 and 5 can you Pendulum Summon Level 5 from hand?|No|Yes|The Level must be strictly between the scales.',
    '3|Face-up Extra Deck|A Pendulum Monster on the field would go to the Graveyard. Normally where instead?|Face-up Extra Deck|Hand|This special rule applies from the field.',
  ],
  speed: [
    '2|Spell Speed|Can a Quick-Play Spell chain to a Counter Trap?|No|Yes|Only another legal Counter Trap can respond directly.',
    '3|Know the symbols|Which Spell uses its own zone?|Field|Equip|Field Spells have a dedicated Field Zone.',
    '5|Beyond the Graveyard|Where does Footsteps go to pay for its Graveyard effect?|Banished pile|Hand|Banish Footsteps itself before returning the targets.',
  ],
  build: [
    '2|Deck sizes|Can a standard Main Deck have 39 cards?|No|Yes|The minimum is 40.',
    '4|The last card|You drew your final card successfully. Did that alone lose the duel?|No|Yes|The usual loss occurs when you cannot make a required draw.',
  ],
  replay: [
    '2|A new defender|Their monster count changes during attack selection. What can happen?|A replay|An extra turn|Reconsider the attack when a replay occurs.',
    '4|Change your mind|Cancel in a replay. Can this monster normally declare another attack now?|No|Yes|It already declared an attack.',
  ],
  timing: [
    '2|Simultaneous triggers|Which group goes first here?|Mandatory effects|Optional effects|Place mandatory triggers before optional triggers.',
    '4|Last response|Can you add a response during resolution?|No|Yes|Both players passed. Finish resolving before starting a new Chain.',
    '6|One last rescue|What does Kalantosa need for its destruction effect?|A Beast effect summons it|A Normal Summon|A Normal Summon is not a Beast effect.',
  ],
}

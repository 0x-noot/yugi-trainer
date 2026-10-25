// A teaching order for someone who knows Yu-Gi-Oh rules but has never piloted Lunalight.
// The exercises ask for observations in Nexus; they do not simulate card legality.
window.LUNALIGHT_CURRICULUM = {
  lessons: [
    {
      stage: 'Meet the deck', title: 'Your first five minutes', subtitle: 'Two names. One simple goal. No combo to memorize.',
      lead: 'You already know how to play Yu-Gi-Oh. For this lesson, forget the 70-card list. Lunalight is a Fusion deck: it gathers Lunalight monsters, uses them as Fusion Material, and summons a “Dancer” from the Extra Deck. Your first goal is to recognize a starter and a first Fusion.',
      cards: [
        ['Lunalight Gold Leo', 'Main Deck monster · starter', 'The card you most want to recognize in an opening hand. A Normal Summon can find another Lunalight monster, then you discard one card.'],
        ['Lunalight Perfume Dancer', 'Extra Deck Fusion · first destination', 'This is the first Fusion to learn. It needs any two Lunalight monsters and finds a follow-up spell when Fusion Summoned.'],
      ],
      blocks: [
        ['What you are doing', 'Put useful Lunalight monsters in your hand, field, or Graveyard → Fusion Summon a Dancer → use the cards you gained to keep playing. You do not need to reach the biggest Dancer in your first game.'],
        ['What to ignore today', 'Ignore the unfamiliar Side Deck, generic Extra Deck monsters, and every long boss line. You will learn them after your first few bot duels.'],
      ],
      practice: ['Open the imported deck in Nexus. Find Gold Leo in the Main Deck and Perfume Dancer in the Extra Deck. Read their names and card types.', 'Start one bot duel. If Gold Leo is in your hand, open it and read the available Nexus actions. If it is absent, simply note that. A win is not the assignment.'],
      q: 'Which card is your first Main Deck starter to recognize?', options: ['Lunalight Gold Leo', 'Lunalight Perfume Dancer', 'A Fusion Spell'], answer: 0,
      explain: 'Gold Leo lives in the Main Deck and can start your search. Perfume Dancer waits in the Extra Deck.'
    },
    {
      stage: 'Meet the deck', title: 'Read your opening hand', subtitle: 'Sort cards by job before trying a combo.',
      lead: 'A five-card hand can look like a wall of names. Sort it into three piles: an engine starter, a card that helps Fusion, and a card that stops your opponent. You only need to recognize a few names at first.',
      cards: [
        ['Fire Formation - Tenki', 'Main Deck spell · finds a starter', 'When activated, it can add a Level 4 or lower Beast-Warrior. Gold Leo is one possible choice.'],
        ['Lunalight Masquerade', 'Main Deck spell · sets up the Graveyard', 'A Continuous Spell. On the turn you activate it, its effect can send one Lunalight monster from Deck to Graveyard.'],
        ['Ash Blossom & Joyous Spring', 'Main Deck monster · interaction', 'An example of a familiar defensive card. It does not start your Fusion plan; keep it for a useful opposing effect.'],
      ],
      blocks: [
        ['Starter pile', 'For now, circle Gold Leo, Tenki, or Masquerade. They are not identical, but each gives you an early action to inspect.'],
        ['Do not force the hand', 'If none appears, do not invent a combo. Use the legal plays Nexus actually shows, preserve your defensive cards, and record what the hand could do.'],
      ],
      practice: ['In your next bot duel, pause before clicking. Say: “My starter is ___; my Fusion card is ___; my defensive card is ___.” It is fine if one category is empty.', 'Write the five-card opener in your match notes. You are learning to recognize jobs, not trying to judge the whole hand yet.'],
      q: 'Your opening hand contains Tenki and Ash. Which one can look for Gold Leo?', options: ['Fire Formation - Tenki', 'Ash Blossom & Joyous Spring', 'Neither card'], answer: 0,
      explain: 'Tenki searches a small Beast-Warrior; Ash is interaction for the opponent.'
    },
    {
      stage: 'First actions', title: 'Normal Summon Gold Leo', subtitle: 'One action, two choices: add and discard.',
      lead: 'Gold Leo is your cleanest card to practice because Nexus walks you through its effect. The important part is planning both prompts before you Normal Summon.',
      cards: [
        ['Lunalight Gold Leo', 'Starter · search then discard', 'When Normal or Special Summoned, it can add a different Lunalight monster from Deck to hand, then discard one card.'],
        ['Lunalight Black Sheep', 'Small helper · Polymerization access', 'Discard Black Sheep to get Polymerization from Deck, or recover a Lunalight from your Graveyard.'],
      ],
      blocks: [
        ['Before clicking', 'Ask: “Which monster am I adding, and which card am I willing to discard?” The discard can deliberately put a Lunalight where another effect can use it.'],
        ['After the search', 'Look at your hand and Graveyard again. Do not assume the card you added is still in hand; Gold Leo immediately asks for a discard.'],
      ],
      practice: ['Against a bot, Normal Summon Gold Leo when Nexus offers it. Before choosing a search, read every offered name instead of clicking the first option.', 'After resolving, write “added ___ / discarded ___ / reason ___”. If the effect was negated, record the negate and skip the imaginary search.'],
      q: 'Gold Leo adds a Lunalight monster. What happens next?', options: ['You discard one card', 'You immediately Fusion Summon', 'Your opponent draws'], answer: 0,
      explain: 'The effect is add, then discard. That second choice is part of the play.'
    },
    {
      stage: 'First actions', title: 'Use Masquerade without guessing', subtitle: 'Why this spell sends a monster to your Graveyard.',
      lead: 'Masquerade is a setup card, not an attack card. It moves a Lunalight monster from Deck to Graveyard during your Main Phase on the turn you activated Masquerade. The identity of the monster you send matters.',
      cards: [
        ['Lunalight Masquerade', 'Continuous Spell · setup', 'It can send one Lunalight monster from Deck to Graveyard on its activation turn. After a Lunalight Fusion, it can also recover Polymerization.'],
        ['Lunalight Silver Hound', 'Monster · Graveyard payoff', 'If sent to the Graveyard by card effect, it can Special Summon a different Lunalight monster from Deck.'],
      ],
      blocks: [
        ['The simple relationship', 'Masquerade can send Silver Hound by card effect. If that trigger is available, Silver Hound can put another Lunalight on the field. Nexus presents the trigger and legal choices.'],
        ['The important restriction', 'While you control the monster Silver Hound summoned face-up, your Extra Deck Special Summons must be Lunalight monsters. Check this before trying I:P, S:P, or a Rank 4.'],
      ],
      practice: ['In a bot duel, activate Masquerade. If Nexus offers its send effect, inspect the choices. Try Silver Hound only when it is offered and the summon helps your position.', 'After any Silver Hound summon, point to the summoned monster. Ask whether it is still face-up before choosing an Extra Deck play.'],
      q: 'Silver Hound summons a monster from Deck. When does its Extra Deck restriction matter?', options: ['While you control that summoned monster face-up', 'Only while Silver Hound is in your hand', 'Only during the Battle Phase'], answer: 0,
      explain: 'The restriction is tied to the face-up monster summoned by Silver Hound.'
    },
    {
      stage: 'First Fusion', title: 'Make your first Fusion', subtitle: 'Start with Perfume Dancer and two Lunalights.',
      lead: 'You do not need the largest Fusion yet. Perfume Dancer is the training target because its material line is simple: two Lunalight monsters. Read what material zones your chosen Fusion spell can use.',
      cards: [
        ['Polymerization', 'Fusion spell · hand or field', 'It uses monsters from your hand or field as material for a Fusion Monster.'],
        ['Lunalight Perfume Dancer', 'Extra Deck Fusion · two Lunalights', 'On Fusion Summon, it adds Luna Light Perfume from your Deck if a copy remains.'],
        ['Lunalight Black Sheep', 'Fusion spell access', 'It can find Polymerization. You do not need Black Sheep specifically as material to make Perfume Dancer.'],
      ],
      blocks: [
        ['Count before you click', 'Find any two usable Lunalight monsters in the zones your spell permits. Then look for Perfume Dancer among the legal Fusion choices Nexus shows.'],
        ['Resolve one prompt at a time', 'Nexus may ask you to choose material one, material two, then whether to use Perfume Dancer’s search. Do not click through the prompts as if they were one action.'],
      ],
      practice: ['Try to Fusion Summon Perfume Dancer in a bot duel. If it is not offered, open the Fusion spell and count the legal materials; write down which requirement was missing.', 'If it is summoned, use its search if a Luna Light Perfume remains in Deck. Stop and read the new hand before doing anything else.'],
      q: 'What does Perfume Dancer require?', options: ['Any two Lunalight monsters', 'Leo Dancer plus three Lunalights', 'Two Level 8 Dragons'], answer: 0,
      explain: 'Its simple material line makes it the first Fusion to learn.'
    },
    {
      stage: 'First Fusion', title: 'Tell the two Perfumes apart', subtitle: 'The Dancer finds the spell; the spell extends.',
      lead: 'These names sound almost identical. Treat them as a two-step pair: Perfume Dancer is a monster in the Extra Deck; Luna Light Perfume is a Normal Spell in your Main Deck.',
      cards: [
        ['Lunalight Perfume Dancer', 'Extra Deck monster', 'When Fusion Summoned, it can add the spell Luna Light Perfume from Deck to hand.'],
        ['Luna Light Perfume', 'Main Deck spell', 'Activate it to revive a Lunalight in your Graveyard. Later, from Graveyard, it can banish itself and discard to search a Lunalight monster.'],
      ],
      blocks: [
        ['First ask whether you have a target', 'The spell’s first effect needs a Lunalight monster already in your Graveyard. Check the visible target list before assuming revival.'],
        ['Second ask what you gain', 'A revived monster can become material, but spending it immediately may be worse than keeping it. Read the current board and your next Fusion requirement.'],
      ],
      practice: ['Fusion Summon Perfume Dancer in a bot duel, take Luna Light Perfume if legal, and read the spell before activating it.', 'Use the spell to revive a legal Lunalight target. Record which monster returned and what you did with it.'],
      q: 'Which card is the Main Deck spell that revives a Lunalight?', options: ['Luna Light Perfume', 'Lunalight Perfume Dancer', 'Lunalight Liger Dancer'], answer: 0,
      explain: 'The short name is the spell; “Perfume Dancer” is the Fusion monster.'
    },
    {
      stage: 'Build fluency', title: 'Know the other small monsters', subtitle: 'Learn one job at a time after the first Fusion.',
      lead: 'Do not memorize every sentence of every monster. Recognize the job each one usually performs when it appears in a hand, search prompt, or Graveyard.',
      cards: [
        ['Lunalight Kaleido Chick', 'Material setup', 'It can send a Lunalight from Deck or Extra Deck to Graveyard and can use that sent monster’s name for Fusion Material this turn.'],
        ['Lunalight Yellow Marten', 'Extra body', 'It can return another Lunalight card you control to hand to Special Summon itself from hand or Graveyard.'],
        ['Lunalight Tiger', 'Pendulum extender', 'Its Pendulum effect can revive a Lunalight from Graveyard with its effects negated.'],
      ],
      blocks: [
        ['A three-word memory hook', 'Chick = send/name. Marten = bounce/summon. Tiger = revive. The full restrictions and timing are on the cards; Nexus checks them.'],
        ['Do not auto-select', 'The first search choice is not always correct. Name your missing job before choosing: another material, Fusion access, or follow-up.'],
      ],
      practice: ['In three bot hands, identify when one of these names appears. You do not need to use its effect each time.', 'Choose one of the three and describe its job in your own words in the match notes.'],
      q: 'Which card’s Pendulum effect can revive a Lunalight from Graveyard?', options: ['Lunalight Tiger', 'Lunalight Gold Leo', 'Lunalight Liger Dancer'], answer: 0,
      explain: 'Tiger is the Pendulum extender in this list.'
    },
    {
      stage: 'Build fluency', title: 'Learn the bigger Dancers', subtitle: 'Read named material before chasing a boss.',
      lead: 'The boss monsters are payoff, not the beginning of your first turn. Each one has an exact material line. Count the listed monsters and available material zones before committing a Fusion spell.',
      cards: [
        ['Lunalight Cat Dancer', 'Simple Fusion', 'Needs two Lunalight monsters. It is another possible Fusion, but Perfume Dancer is the easier first training target.'],
        ['Lunalight Panther Dancer', 'Middle step', 'Needs Cat Dancer plus one Lunalight monster.'],
        ['Lunalight Leo Dancer', 'Large attacker', 'Needs Panther Dancer plus two Lunalight monsters.'],
        ['Lunalight Liger Dancer', 'Finisher', 'Needs Leo Dancer plus three Lunalight monsters. It can attack twice and has a Quick Effect that can clear opposing Special Summoned monsters.'],
      ],
      blocks: [
        ['The ladder is a reference', 'Cat → Panther → Leo → Liger explains the names on the cards. It is not an instruction to summon all four every duel. Other effects can change which legal materials are available.'],
        ['Stop at the right size', 'If Perfume Dancer plus follow-up is reachable, that is a real play. Do not spend a weak hand trying to force Liger without its materials.'],
      ],
      practice: ['Open the Extra Deck in Nexus. Read Cat, Panther, Leo, and Liger from smallest to largest. Say each material line aloud.', 'In a bot duel, write down the largest Dancer that was actually legal, even if you chose a smaller one.'],
      q: 'What named Fusion does Liger Dancer need as material?', options: ['Lunalight Leo Dancer', 'Lunalight Perfume Dancer', 'Lunalight Cat Dancer'], answer: 0,
      explain: 'Liger specifically lists Leo Dancer plus three Lunalight monsters.'
    },
    {
      stage: 'Build fluency', title: 'Going second: choose the Fusion spell', subtitle: 'The opposing board can create new material options.',
      lead: 'The same Fusion target may be reachable with one spell and unreachable with another. Read the exact text and the opponent’s field before activating a spell.',
      cards: [
        ['Lunalight Fusion', 'Conditional extra material', 'If your opponent controls a monster Special Summoned from the Extra Deck, this spell can also use one Lunalight material from your Deck or Extra Deck.'],
        ['Heavy Polymerization', 'Three or more materials', 'It needs at least three monsters from hand or field. It can also banish Extra Deck materials up to the number of opposing monsters, with Life Point loss based on their ATK.'],
        ['Ultimate Slayer', 'Going-second tool', 'It can answer an Extra Deck monster when you have a matching type to send. Read the exact target and send requirement.'],
      ],
      blocks: [
        ['Check the opponent first', 'For Lunalight Fusion, ask whether their face-up board includes a monster that was Special Summoned from Extra Deck. For Heavy Polymerization, count their monsters and your Life Points.'],
        ['Do not promise an OTK', 'Clear or weaken the interaction that matters, then count real attack damage. A theoretical Liger line means nothing if Nexus does not offer the materials.'],
      ],
      practice: ['Play one bot duel going second. Before activating either Fusion spell, write “opponent Extra Deck monster: yes/no; my material count: ___.”', 'Use a board breaker if it solves a visible problem, then reassess the legal Fusion choices.'],
      q: 'When can Lunalight Fusion use one material from Deck or Extra Deck?', options: ['When the opponent controls a monster Special Summoned from Extra Deck', 'Whenever you draw Gold Leo', 'Only when you are going first'], answer: 0,
      explain: 'The opponent’s Extra Deck monster is the condition for that additional material.'
    },
    {
      stage: 'Play through resistance', title: 'When the bot stops you', subtitle: 'Recover from the board you actually have.',
      lead: 'A negated Gold Leo or stopped Fusion changes the turn. Do not continue the memorized sequence. Look at what resolved, what remains in your hand and Graveyard, and what Nexus still allows.',
      cards: [
        ['Infinite Impermanence', 'Defensive card', 'Negates a face-up opposing monster’s effect. Save it for an effect that advances the opponent’s plan.'],
        ['Ash Blossom & Joyous Spring', 'Defensive card', 'Answers qualifying Deck searches, summons, or sends. Check whose chain effect is active before using it.'],
      ],
      blocks: [
        ['Three recovery questions', '1. Which effect was stopped? 2. Which once-per-turn effects already resolved? 3. What legal starter or smaller Fusion remains?'],
        ['A successful small turn', 'One legal Fusion, a set interaction, or a preserved follow-up can be a good recovery. The bot duel is practice for making a smaller plan under pressure.'],
      ],
      practice: ['In one bot duel, deliberately play out an interrupted hand instead of restarting. Pause after the negate and write the three recovery answers.', 'Use the coach’s “What I see” panel to confirm the active chain and current legal actions. Mark a wrong suggestion if the coach misreads the board.'],
      q: 'Gold Leo’s search is negated. What should you do next?', options: ['Count the resources and legal actions that remain', 'Pretend the searched card is in hand', 'Always end the turn immediately'], answer: 0,
      explain: 'A changed board needs a changed plan.'
    },
    {
      stage: 'Match play', title: 'Play a full match', subtitle: 'Side for the problem you actually saw.',
      lead: 'A best-of-three match adds sideboarding. In Game 1, notice the card or pattern that made the biggest difference. In Games 2 and 3, side for that problem and for whether you will go first or second.',
      cards: [
        ['Cosmic Cyclone', 'Side · backrow', 'Banish a Spell/Trap when a key backrow card is the problem.'],
        ['D.D. Crow', 'Side · Graveyard', 'Banish a relevant card in the opponent’s Graveyard at useful timing.'],
        ['Dark Ruler No More', 'Side · monster board', 'Helps answer a monster-heavy board going second, but you deal no damage that turn.'],
      ],
      blocks: [
        ['Side with a sentence', 'Before swapping, write “I lost to ___, so I am adding ___.” Then identify which less-useful cards leave while keeping the Lunalight engine functional.'],
        ['Keep the list legal', 'After siding, the Main Deck must still have at least 40 cards, and the combined card-copy limits still apply. Nexus will help validate the submitted list.'],
      ],
      practice: ['Play a timed best-of-three bot or friend match. After Game 1, record one threat and one planned side swap.', 'After Game 3, note whether the side card was drawn or mattered. Do not judge it from one lucky or unlucky hand.'],
      q: 'The opponent repeatedly wins through a Graveyard target. Which Side card is aimed at that?', options: ['D.D. Crow', 'Heavy Polymerization', 'Lunalight Gold Leo'], answer: 0,
      explain: 'Crow is a Graveyard interaction card; confirm the exact target and timing in the duel.'
    },
    {
      stage: 'Match play', title: 'Build toward a Regional or YCS', subtitle: 'Use match records to decide when you are ready.',
      lead: 'Learning the deck and proving the exact list competitive are separate steps. Your first goal is fluent, timed play against varied opponents. Tournament preparation comes from reviewing repeatable mistakes and adapting the list to actual matches.',
      cards: [
        ['Lunalight Gold Leo', 'Opening checkpoint', 'Can you identify a good search and discard without a long pause?'],
        ['Lunalight Perfume Dancer', 'Fusion checkpoint', 'Can you see when two materials and a legal Fusion spell make this reachable?'],
        ['Lunalight Silver Hound', 'Restriction checkpoint', 'Can you remember the conditional Extra Deck restriction while playing under a clock?'],
      ],
      blocks: [
        ['Practice ladder', 'Start with three observation duels, then seven duels where you aim to reach Perfume Dancer, then timed best-of-three matches. At locals, record result, turn order, first interruption, side swaps, and one decision to replay.'],
        ['Event checklist', 'Before a Regional or YCS, verify the event’s current TCG list, inspect your physical copies, submit the exact list, and practice the event clock and match procedure. Use real results to tune the provisional Side Deck.'],
      ],
      practice: ['Review your last five notes. Choose one recurring mistake and repeat a bot drill specifically for it.', 'Play timed matches at locals. Do not call the exact list YCS-proven until your own match results and matchup testing support that claim.'],
      q: 'Which evidence best tells you what to improve before a larger event?', options: ['Recorded timed matches and repeatable mistakes', 'One perfect solo opening', 'A boss monster’s printed ATK'], answer: 0,
      explain: 'Match records show whether the deck and your decisions hold up under interaction and time.'
    },
  ],
  scenarios: [
    {stage:'First hand',prompt:'You have never played Lunalight. Your opening hand has Gold Leo. What is the first useful check?',options:['Open Gold Leo in Nexus and read its legal actions','Assume you can make Liger Dancer','Discard the entire hand'],answer:0,why:'Start with a visible legal action. Gold Leo is a starter; no boss is guaranteed.'},
    {stage:'Hand sorting',prompt:'You see Tenki and Ash in the opening hand. Which card looks for a small Beast-Warrior?',options:['Tenki','Ash','Neither'],answer:0,why:'Tenki is the search spell. Ash is held for an opposing effect.'},
    {stage:'Search and discard',prompt:'Gold Leo’s effect is resolving. What two decisions belong together?',options:['The monster added and the card discarded','The battle target and Life Point total','The Side Deck swap and match slip'],answer:0,why:'Gold Leo adds, then discards.'},
    {stage:'Graveyard setup',prompt:'Masquerade was activated this Main Phase. Which card can be sent for a possible effect-sent trigger?',options:['Lunalight Silver Hound','S:P Little Knight','Ash Blossom from your hand'],answer:0,why:'Silver Hound can trigger when sent to GY by a card effect, if Nexus offers the effect.'},
    {stage:'Restriction',prompt:'Silver Hound summoned a Lunalight from Deck and you still control it face-up. What should you check before choosing I:P Masquerena?',options:['The Lunalight-only Extra Deck restriction','Your opponent’s Deck count only','Whether Gold Leo has attacked'],answer:0,why:'The summoned face-up monster keeps Silver Hound’s Extra Deck restriction active.'},
    {stage:'First Fusion',prompt:'You have Polymerization and two usable Lunalight monsters in hand or field. Which Fusion has the simple two-Lunalight material line and searches a spell?',options:['Lunalight Perfume Dancer','Lunalight Liger Dancer','Time Thief Redoer'],answer:0,why:'Perfume Dancer is the first Fusion to practice.'},
    {stage:'The two Perfumes',prompt:'Perfume Dancer has just been Fusion Summoned. Which Main Deck card can it add?',options:['Luna Light Perfume','Another Perfume Dancer','D.D. Crow'],answer:0,why:'The Fusion monster searches the separate Normal Spell.'},
    {stage:'Named material',prompt:'You want Liger Dancer. What named Fusion must be available as material?',options:['Lunalight Leo Dancer','Lunalight Perfume Dancer','Lunalight Cat Dancer'],answer:0,why:'Liger lists Leo Dancer plus three Lunalight monsters.'},
    {stage:'Going second',prompt:'Your opponent controls a monster Special Summoned from the Extra Deck. What extra material can Lunalight Fusion allow?',options:['One Lunalight from your Deck or Extra Deck','Any three monsters from their field','Every monster in your Deck'],answer:0,why:'The spell enables exactly one Lunalight material from Deck or Extra Deck under that condition.'},
    {stage:'Interruption',prompt:'The bot negates Gold Leo’s search. What is your next move?',options:['Inspect the cards and legal actions that remain','Continue as though you added a card','Always surrender'],answer:0,why:'A stopped search means the old line is gone. Rebuild from the actual state.'},
    {stage:'Sideboarding',prompt:'After Game 1, their Graveyard recursion beat you. Which Side card is built for a key GY target?',options:['D.D. Crow','Lunalight Gold Leo','Polymerization'],answer:0,why:'Crow can remove a relevant GY card at the right time.'},
  ],
  featured: ['Lunalight Gold Leo','Lunalight Perfume Dancer','Fire Formation - Tenki','Lunalight Masquerade','Lunalight Silver Hound','Lunalight Black Sheep','Polymerization','Luna Light Perfume','Lunalight Kaleido Chick','Lunalight Yellow Marten','Lunalight Tiger','Lunalight Cat Dancer','Lunalight Panther Dancer','Lunalight Leo Dancer','Lunalight Liger Dancer','Lunalight Fusion','Heavy Polymerization'],
};

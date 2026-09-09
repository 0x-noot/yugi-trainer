import type { SkillId } from '../progression/skills';

export type Block =
  | { t: 'p'; text: string }
  | { t: 'h'; text: string }
  | { t: 'list'; items: string[] }
  | { t: 'callout'; kind: 'rule' | 'tip' | 'warn'; title: string; text: string }
  | { t: 'cards'; ids: string[]; caption?: string }
  | { t: 'quiz'; q: string; options: { text: string; correct?: boolean; why: string }[] }
  | { t: 'widget'; kind: 'zone-placement' | 'psct' | 'role-quiz' | 'phase-order' | 'puzzle' | 'mat-tour' | 'first-action'; puzzleId?: string };

export interface Lesson { id: string; stage: number; title: string; minutes: number; summary: string; skills: SkillId[]; blocks: Block[] }

export const STAGES: { n: number; title: string; blurb: string }[] = [
  { n: 0, title: 'Physical Duel Orientation', blurb: 'Decks, zones, LP, phases — the tabletop itself.' },
  { n: 1, title: 'Reading Cards', blurb: 'Stats, card types and Problem-Solving Card Text.' },
  { n: 2, title: 'Meet the Lunalights', blurb: 'Every important card by function: what it wants, what it enables.' },
  { n: 3, title: 'Summoning Lab', blurb: 'Fusion, Xyz, Link and Pendulum — only what the deck needs.' },
  { n: 4, title: 'First Real Combo', blurb: 'The official Gold Leo one-card line at four assistance levels.' },
];

export const LESSONS: Lesson[] = [
  {
    id: 's0-table', stage: 0, title: 'The table: Decks, LP and the opening hand', minutes: 5, summary: 'What you bring, what you draw, how a Duel starts.', skills: ['rules', 'irl-procedure'],
    blocks: [
      { t: 'p', text: 'A Yu-Gi-Oh! Duel is played with three piles of cards. Your Main Deck (40–60 cards) is what you draw from. Your Extra Deck (up to 15) holds Fusion, Xyz and Link Monsters that are never drawn — they are Summoned by fulfilling their requirements. Your Side Deck (up to 15) is swapped with Main/Extra cards between games of a match.' },
      { t: 'cards', ids: ['lunalight-gold-leo', 'lunalight-liger-dancer', 'called-by-the-grave'], caption: 'Main Deck monster · Extra Deck Fusion · a common Side Deck card' },
      { t: 'h', text: 'Starting a Duel' },
      { t: 'list', items: ['Both players start at 8000 Life Points (LP).', 'Shuffle your own Deck, then offer it to your opponent to cut or shuffle. Lunalight is a 40-card deck: 40 Main, 15 Extra.', 'Decide who goes first: rock-paper-scissors or a die; the winner chooses first or second. Going first means NO draw for your first turn and NO Battle Phase on turn 1.', 'Each player draws 5 cards. In a match, the loser of the previous game chooses who goes first next.'] },
      { t: 'callout', kind: 'rule', title: 'Face-up Extra Deck', text: 'Pendulum Monsters (Lunalight Tiger and Wolf) that would go from the field to the GY are placed face-up in the Extra Deck instead. Face-up Extra Deck cards can be Pendulum Summoned back, but only into the Extra Monster Zone or a zone a Link Monster points to. Keep them visible on the table.' },
      { t: 'quiz', q: 'You won the die roll and choose to go first. What happens on your first turn?', options: [{ text: 'You draw 1 card and may attack.', why: 'Neither: the first player skips the draw on turn 1 and has no Battle Phase.' }, { text: 'You do not draw and cannot conduct a Battle Phase.', correct: true, why: 'Correct. Going first trades the draw and the attack for the first combo.' }, { text: 'You draw 1 card but cannot attack.', why: 'The turn-1 draw is skipped as well.' }] },
      { t: 'quiz', q: 'Lunalight Tiger, sitting in your Pendulum Zone, is destroyed by Harpie\'s Feather Duster. Where does it go?', options: [{ text: 'Graveyard', why: 'Pendulum cards destroyed on the field go face-up to the Extra Deck instead.' }, { text: 'Face-up in the Extra Deck', correct: true, why: 'Correct — and it can be Pendulum Summoned back later (into a linked zone or the EMZ).' }, { text: 'Banished', why: 'Nothing banishes it here.' }] },
    ],
  },
  {
    id: 's0-zones', stage: 0, title: 'Field layout and zones', minutes: 6, summary: 'Where every card physically goes.', skills: ['rules', 'irl-procedure'],
    blocks: [
      { t: 'p', text: 'Each player has 5 Main Monster Zones and 5 Spell & Trap Zones, plus a Field Zone. The two Pendulum Zones are the leftmost and rightmost Spell & Trap Zones. Between the players sit two shared Extra Monster Zones (EMZ); each player may use only one of them at a time.' },
      { t: 'callout', kind: 'rule', title: 'Where Extra Deck monsters can be Summoned (2021 rules update)', text: 'Fusion, Synchro and Xyz Monsters can be Summoned from the Extra Deck to ANY of your Main Monster Zones (or your EMZ). Link Monsters and Pendulum Monsters coming from the Extra Deck must go to the EMZ or a Main Monster Zone that one of your Link Monsters points to.' },
      { t: 'list', items: ['Graveyard (GY): face-up pile, public information, both players may look through it.', 'Banished: cards removed from play, usually face-up, kept next to the GY.', 'Deck: face-down, bottom-right; Extra Deck: face-down (Pendulum cards face-up), bottom-left.', 'Xyz Materials sit UNDER the Xyz Monster. They are not on the field.'] },
      { t: 'widget', kind: 'zone-placement' },
      { t: 'quiz', q: 'You control Cross-Sheep in the left Extra Monster Zone. Where can you Link Summon S:P Little Knight?', options: [{ text: 'The right Extra Monster Zone', why: 'You may only use one EMZ (no Extra Link). Cross-Sheep occupies yours.' }, { text: 'A Main Monster Zone Cross-Sheep points to', correct: true, why: 'Cross-Sheep\'s arrows point ↙↘ to two of your Main Monster Zones.' }, { text: 'Any Main Monster Zone', why: 'That freedom applies to Fusion/Synchro/Xyz, not Link Monsters.' }] },
    ],
  },
  {
    id: 's0-turn', stage: 0, title: 'Turn structure, Summons and response windows', minutes: 6, summary: 'Draw → Standby → Main 1 → Battle → Main 2 → End, and what "response?" means.', skills: ['rules', 'irl-procedure'],
    blocks: [
      { t: 'widget', kind: 'phase-order' },
      { t: 'h', text: 'Normal vs Special Summon' },
      { t: 'p', text: 'You get ONE Normal Summon (or Set) per turn: Level 1–4 monsters need no Tribute, Level 5–6 need one, Level 7+ need two. Special Summons are unlimited and come from card effects or Extra Deck mechanics (Fusion, Xyz, Link, Pendulum). Monsters are Summoned in Attack Position (vertical) or, when Set, face-down Defense (sideways).' },
      { t: 'callout', kind: 'tip', title: 'IRL habit: say it out loud', text: 'At locals you declare each action: "Normal Summon Gold Leo. Effect: search Yellow Marten — response?" That pause is the response window. Your opponent says "no response" or activates a hand trap like Ash Blossom. Only after that do you resolve.' },
      { t: 'callout', kind: 'rule', title: 'Fast Effect Timing', text: 'After you activate something, the opponent gets the chance to respond; then you may respond to their response, and so on. When both players pass in a row, the Chain resolves — LAST link first.' },
      { t: 'quiz', q: 'Which of these does NOT happen during your Main Phase 1?', options: [{ text: 'Normal Summon', why: 'That is a Main Phase action.' }, { text: 'Declaring an attack', correct: true, why: 'Attacks are declared during the Battle Phase.' }, { text: 'Activating a Normal Spell', why: 'Normal Spells are Main Phase actions.' }] },
    ],
  },
  {
    id: 's1-stats', stage: 1, title: 'Anatomy of a card', minutes: 6, summary: 'Level, Rank, Link Rating, Attribute, Type, ATK/DEF, Spell and Trap kinds.', skills: ['card-recognition', 'rules'],
    blocks: [
      { t: 'cards', ids: ['lunalight-gold-leo', 'lunalight-liger-dancer', 'brotherhood-of-the-fire-fist-tiger-king', 'cross-sheep', 'lunalight-tiger'], caption: 'Effect · Fusion · Xyz · Link · Pendulum' },
      { t: 'list', items: ['Level (stars): Main Deck monsters, Fusion and Synchro. Determines Tributes and Pendulum Summon eligibility.', 'Rank: Xyz Monsters. Rank 4 needs 2 Level 4 monsters.', 'Link Rating: Link Monsters. The number of arrows; also the number/sum of materials. Link Monsters have no DEF and cannot be in Defense Position.', 'Attribute (DARK, LIGHT, FIRE…) and Type (Beast-Warrior…): Lunalights are DARK Beast-Warriors — that is why Tenki and Tiger King work with them.', 'ATK / DEF: battle numbers. Original ATK is what is printed.', 'Spells: Normal (one-shot), Quick-Play (Spell Speed 2, usable in response), Continuous (stays), Field, Equip.', 'Traps: Normal, Continuous, Counter (Spell Speed 3). Traps must be Set first and cannot be activated the turn they are Set — Infinite Impermanence from hand is the exception in its text.'] },
      { t: 'quiz', q: 'Lunalight Liger Dancer is Level 12. How many Tributes does it need to Normal Summon?', options: [{ text: 'Two', why: 'Trick question.' }, { text: 'It cannot be Normal Summoned at all', correct: true, why: 'Fusion Monsters live in the Extra Deck and "must be Fusion Summoned". Level only matters for material rules here.' }, { text: 'Three', why: 'No.' }] },
    ],
  },
  {
    id: 's1-psct', stage: 1, title: 'Problem-Solving Card Text', minutes: 8, summary: 'Colon, semicolon, costs, targets, "then", once-per-turn wording.', skills: ['rules', 'card-recognition'],
    blocks: [
      { t: 'callout', kind: 'rule', title: 'CONDITION : ACTIVATION ; RESOLUTION', text: 'Konami\'s official structure. Text before a colon is a condition (when/how often you may activate). Text between the colon and a semicolon happens WHEN YOU ACTIVATE: costs and targets. Text after the semicolon happens when the effect RESOLVES.' },
      { t: 'widget', kind: 'psct' },
      { t: 'list', items: ['Cost vs effect: a cost is paid on activation and is NEVER refunded, even if the effect is negated. Black Sheep\'s discard is a cost; Gold Leo\'s discard ("then discard 1 card", after the colon) is part of the effect.', '"then" = do the second thing after the first, only if the first happened. "and if you do" = the second requires the first. "also" = both regardless.', 'Target: "target 1 …;" before the semicolon. If the target is gone at resolution, the effect fizzles. No "target" word = not targeting.', 'Hard once per turn: "You can only use this effect of NAME once per turn" — counts across all copies of that name. Soft once per turn: "Once per turn:" — tied to that card while it stays on the field; leaving and returning resets it.', 'Quick Effect: can be activated on either turn at fast-effect timing. Trigger Effect: "If/When … :" Ignition Effect: "You can …" during your Main Phase.'] },
      { t: 'quiz', q: 'Ash Blossom negates Lunalight Black Sheep\'s "add Polymerization" effect. Where is Black Sheep now?', options: [{ text: 'Back in your hand', why: 'The discard was a cost — paid before the semicolon. Costs are not refunded.' }, { text: 'In the Graveyard', correct: true, why: 'Correct. And because Black Sheep has no once-per-turn, a second copy can try again.' }] },
      { t: 'quiz', q: 'Kaleido Chick (effects negated by Imperm) activates its "send a Lunalight from Deck" effect. What happens?', options: [{ text: 'It cannot activate at all', why: 'Negated effects can still be activated unless the text says "cannot activate".' }, { text: 'The card is sent (cost) but Chick gets no new name', correct: true, why: 'Correct. The official Gold Leo combo relies on exactly this: a negated Chick still pays the cost to dump Gold Leo.' }] },
    ],
  },
  {
    id: 's2-starters', stage: 2, title: 'Starters and searchers', minutes: 7, summary: 'Gold Leo, Masquerade, Tenki, Perfume, Marten, Black Sheep, Scarlet Tiger.', skills: ['lunalight-engine', 'card-recognition'],
    blocks: [
      { t: 'p', text: 'A starter is a card that begins your turn\'s play on its own. In this deck: Lunalight Gold Leo (Normal Summon → search), Lunalight Masquerade (send Silver Hound → Kaleido Chick from the Deck), Fire Formation - Tenki (search a Level ≤4 Beast-Warrior), Luna Light Perfume (needs a Lunalight in the GY) and Tri-Brigade Fraktall (→ Silver Hound).' },
      { t: 'cards', ids: ['lunalight-gold-leo', 'lunalight-masquerade', 'fire-formation-tenki', 'tri-brigade-fraktall'] },
      { t: 'p', text: 'Searchers turn one card into the piece you need: Yellow Marten (a Lunalight Spell/Trap, when sent to the GY by effect), Black Sheep (Polymerization, from hand), Scarlet Tiger (Polymerization, if the opponent already acted), Perfume Dancer (Luna Light Perfume).' },
      { t: 'cards', ids: ['lunalight-yellow-marten', 'lunalight-black-sheep', 'lunalight-scarlet-tiger', 'luna-light-perfume'] },
      { t: 'callout', kind: 'tip', title: 'Read the card page', text: 'Open any card in the Library to see ROLE · WHAT IT WANTS · WHAT IT ENABLES · COMMON MISTAKE · IF INTERRUPTED · COMBINES WITH.' },
      { t: 'widget', kind: 'role-quiz' },
    ],
  },
  {
    id: 's2-gy', stage: 2, title: 'Cards that WANT the Graveyard', minutes: 6, summary: 'Silver Hound, Yellow Marten, Emerald Bird, Kaleido Chick, Scarlet Tiger, Black Sheep.', skills: ['lunalight-engine', 'gy-management'],
    blocks: [
      { t: 'p', text: 'In Lunalight the GY is not a discard pile — it is a second hand. Six monsters have effects that fire when they are sent to the GY. The KEY words are "by a card effect" and "as Fusion Material": costs (Chick\'s send, Perfume\'s discard, Black Sheep\'s discard) do not count as "by a card effect".' },
      { t: 'cards', ids: ['lunalight-silver-hound', 'lunalight-yellow-marten', 'lunalight-emerald-bird', 'lunalight-kaleido-chick', 'lunalight-scarlet-tiger', 'lunalight-black-sheep'] },
      { t: 'list', items: ['Silver Hound (by effect): Special Summon a Lunalight from the Deck — usually Kaleido Chick.', 'Yellow Marten (by effect): add a Lunalight Spell/Trap — usually Masquerade.', 'Emerald Bird (by effect): revive a Level ≤4 Lunalight negated.', 'Kaleido Chick (by effect, incl. as Fusion Material): Polymerization back.', 'Scarlet Tiger (by effect): Special Summon a non-Level-5 Lunalight from face-up Extra Deck / GY.', 'Black Sheep (as Fusion Material): a Lunalight from the GY or a face-up Pendulum from the Extra Deck.'] },
      { t: 'quiz', q: 'You use Luna Light Perfume\'s GY effect and discard Silver Hound as the cost. Does Hound Summon a monster from the Deck?', options: [{ text: 'Yes', why: 'A cost is not "sent to the GY by a card effect".' }, { text: 'No', correct: true, why: 'Correct. Discard something dead (a second Polymerization, a hand trap you will not use) for costs.' }] },
      { t: 'quiz', q: 'Which send DOES trigger Silver Hound?', options: [{ text: 'Kaleido Chick\'s send (cost)', why: 'Cost.' }, { text: 'Masquerade\'s "send 1 Lunalight monster from your Deck to the GY"', correct: true, why: 'That is an effect after the colon. Hound triggers.' }, { text: 'Using it as Link Material', why: 'Sent by game mechanics, not by a card effect.' }] },
    ],
  },
  {
    id: 's2-extra', stage: 2, title: 'Extra Deck payoffs and interaction', minutes: 7, summary: 'Perfume Dancer, Leo Dancer, Liger Dancer, Sabre, Tiger King, Cross-Sheep, S:P — plus the non-engine cards.', skills: ['lunalight-engine', 'card-recognition'],
    blocks: [
      { t: 'cards', ids: ['lunalight-perfume-dancer', 'lunalight-leo-dancer', 'lunalight-liger-dancer', 'lunalight-sabre-dancer', 'brotherhood-of-the-fire-fist-tiger-king', 'cross-sheep', 'sp-little-knight'] },
      { t: 'list', items: ['Perfume Dancer (2 Lunalights): your FIRST Fusion — searches Perfume, bounces a Lunalight card and Summons from hand.', 'Leo Dancer: you almost never Summon it. Kaleido Chick borrows its name; Wolf banishes it from the GY.', 'Liger Dancer (Leo Dancer + 3 Lunalights): the win condition. Unaffected by non-Lunalight effects.', 'Sabre Dancer: +3000 ATK from the GY for lethal.', 'Tiger King (2 Level 4 Beast-Warriors): Sets Tenki from the Deck (un-Ashable) and negates non-Beast-Warrior monsters.', 'Cross-Sheep (2 different names): revives a Level ≤4 when you Summon into a pointed zone while it points at a Fusion.', 'S:P Little Knight (2 Effect Monsters): banish interaction for the opponent\'s turn.'] },
      { t: 'h', text: 'Interaction and non-engine' },
      { t: 'cards', ids: ['ash-blossom-and-joyous-spring', 'effect-veiler', 'infinite-impermanence', 'mulcharmy-meowls', 'called-by-the-grave', 'crossout-designator', 'triple-tactics-talent', 'pot-of-prosperity'] },
      { t: 'quiz', q: 'Which Fusion do you Summon first in almost every combo?', options: [{ text: 'Lunalight Cat Dancer', why: 'Same materials as Perfume Dancer but no search.' }, { text: 'Lunalight Perfume Dancer', correct: true, why: 'It searches Luna Light Perfume and its bounce resets Tiger or Chick.' }, { text: 'Lunalight Leo Dancer', why: 'You borrow its name with Kaleido Chick instead.' }] },
    ],
  },
  {
    id: 's3-fusion', stage: 3, title: 'Fusion Summoning', minutes: 6, summary: 'Materials, why the choice matters, Kaleido Chick\'s name trick.', skills: ['fusion-sequencing', 'rules'],
    blocks: [
      { t: 'p', text: 'Polymerization Fusion Summons using monsters from your hand or field. The materials are sent to the GY BY POLYMERIZATION\'S EFFECT — so Kaleido Chick and Black Sheep as materials refund you. Fusion Monsters can go to any Main Monster Zone.' },
      { t: 'callout', kind: 'tip', title: 'Material choice is resource choice', text: 'Perfume Dancer needs "2 Lunalight monsters". Choosing Chick (hand) + Black Sheep (field) gives you Polymerization back AND Chick back. Choosing Gold Leo + Marten gives you nothing.' },
      { t: 'widget', kind: 'puzzle', puzzleId: 'lab-fusion-1' },
      { t: 'widget', kind: 'puzzle', puzzleId: 'lab-fusion-2' },
    ],
  },
  {
    id: 's3-xyz', stage: 3, title: 'Xyz Summoning', minutes: 5, summary: 'Overlay two Level 4s; materials go underneath; detach as a cost.', skills: ['xyz-sequencing', 'rules'],
    blocks: [
      { t: 'p', text: 'Stack two monsters of the same Level; place the Xyz Monster on top. The materials are UNDER it — not on the field, not in the GY. "Detach" moves a material to the GY as the cost of an effect. When the Xyz Monster leaves the field, all its materials go to the GY.' },
      { t: 'callout', kind: 'rule', title: 'Xyz Material is not "leaving the field"', text: 'Yellow Marten says it is banished when it leaves the field — but becoming Xyz Material is not treated as leaving the field (2021 Rules Update). So Marten under Tiger King goes to the GY later, where it is useful again.' },
      { t: 'widget', kind: 'puzzle', puzzleId: 'lab-xyz-1' },
    ],
  },
  {
    id: 's3-link', stage: 3, title: 'Link Summoning', minutes: 5, summary: 'Materials, Link Rating, arrows, and where Links may be placed.', skills: ['link-sequencing', 'rules'],
    blocks: [
      { t: 'p', text: 'Send the listed materials from your field to the GY; the Link Monster goes to your Extra Monster Zone or to a zone one of your Link Monsters points to. Arrows matter: Cross-Sheep points ↙↘, S:P Little Knight points ←→. Link Monsters have no DEF and cannot be Set or turned to Defense Position.' },
      { t: 'callout', kind: 'tip', title: 'Preserve bodies', text: 'Every Link Summon spends monsters. Cross-Sheep pays you back only if you Summon INTO its arrows while it points at a Fusion — geometry before materials.' },
      { t: 'widget', kind: 'puzzle', puzzleId: 'lab-link-1' },
    ],
  },
  {
    id: 's3-pendulum', stage: 3, title: 'Pendulum Summoning', minutes: 5, summary: 'Scales, the face-up Extra Deck, Tiger and Wolf.', skills: ['pendulum-sequencing', 'rules'],
    blocks: [
      { t: 'p', text: 'Place a Pendulum Monster in each Pendulum Zone (leftmost/rightmost Spell & Trap Zones). Once per turn, Pendulum Summon any number of monsters from your hand (and face-up Pendulums from your Extra Deck) whose Level is strictly between the two scales. Tiger is Scale 5 and Wolf is Scale 1: Levels 2–4 — Gold Leo, Chick, Marten, Bird, Black Sheep, Hound. Wolf also restricts you to Lunalight monsters.' },
      { t: 'callout', kind: 'warn', title: 'When NOT to Pendulum Summon', text: 'Pendulum Summoning 3 monsters is 3 Summons for Nibiru. If the opponent has 5 cards in hand and you already have a Liger Dancer, stop.' },
      { t: 'widget', kind: 'puzzle', puzzleId: 'lab-pendulum-1' },
    ],
  },
];
export const lessonById = (id: string) => LESSONS.find((l) => l.id === id);

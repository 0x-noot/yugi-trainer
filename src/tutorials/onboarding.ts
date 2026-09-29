import type { Block } from './lessons';

export interface OnboardingPage { id: string; title: string; eyebrow: string; art: string; blocks: Block[]; minutes: number; skipFor?: ('some' | 'returning')[] }

/** Orientation (Welcome): from zero knowledge to using the whole app. The Returner Ground School comes right after. */
export const ONBOARDING: OnboardingPage[] = [
  {
    id: 'tcg', title: 'What a trading card game is', eyebrow: 'Orientation · 1', art: 'primite-lordly-lode', minutes: 2, skipFor: ['some', 'returning'],
    blocks: [
      { t: 'p', text: 'Two players sit across a table. Each brings their own Deck of cards, shuffles it, and draws a hand. On your turn you play cards from your hand to the table; on the opponent\'s turn they do the same. Cards have text on them that changes the rules — reading cards IS the game.' },
      { t: 'list', items: ['You win by bringing the opponent\'s Life Points from 8000 to 0 (usually by attacking with monsters).', 'Every card you own is public information once it is played; your hand and Deck are secret.', 'Nothing is random except the shuffle. Skill is in the decisions.'] },
      { t: 'callout', kind: 'tip', title: 'Do not memorize anything yet', text: 'This app will show you every legal move and explain why. Your only job at the start is to click, watch, and ask "why?" whenever you want.' },
      { t: 'quiz', q: 'How do you win a Yu-Gi-Oh! Duel?', options: [{ text: 'Collect the most cards', why: 'Cards are tools, not points.' }, { text: 'Reduce the opponent\'s Life Points to 0', correct: true, why: 'Right. Usually by attacking with monsters that have more ATK than what is in front of them.' }, { text: 'Empty your own Deck', why: 'Running out of cards to draw actually LOSES you the game.' }] },
    ],
  },
  {
    id: 'ygo', title: 'Yu-Gi-Oh! in one page', eyebrow: 'Orientation · 2', art: 'odd-eyes-arc-pendulum-dragon', minutes: 3, skipFor: ['returning'],
    blocks: [
      { t: 'p', text: 'Three kinds of cards. Monsters (orange, purple, black, blue frames) fight: they have ATK and DEF numbers. Spells (green) do things immediately or stay on the field. Traps (pink) are set face-down and spring on the opponent later.' },
      { t: 'cards', ids: ['gemini-elf', 'primite-lordly-lode', 'infinite-impermanence'], caption: 'A Monster, a Spell, a Trap' },
      { t: 'p', text: 'A turn has phases: Draw → Standby → Main Phase 1 (Summon monsters, play Spells) → Battle Phase (attack) → Main Phase 2 → End. You may Normal Summon only ONE monster per turn, but card effects can Special Summon as many as they allow — that is where combos come from.' },
      { t: 'p', text: 'Modern Yu-Gi-Oh! is about the Extra Deck: a separate pile of stronger monsters you build during your turn by combining the monsters you already have (Fusion, Xyz, Link, Pendulum). Your deck, Primite Traps, uses it lightly (one Xyz Summon a turn): it is a Trap deck that punishes the opponent for playing.' },
      { t: 'callout', kind: 'rule', title: 'Response windows', text: 'Whenever a player activates something, the other player may respond before it happens. That pause — "response?" — is the heartbeat of the game and the reason hand traps like Ash Blossom exist.' },
      { t: 'quiz', q: 'How many monsters can you Normal Summon per turn?', options: [{ text: 'As many as you have in hand', why: 'That would be Special Summons, which need card effects.' }, { text: 'One', correct: true, why: 'One Normal Summon (or Set). Everything else must be a Special Summon.' }] },
    ],
  },
  {
    id: 'deck', title: 'Your deck: Primite Traps in 60 seconds', eyebrow: 'Orientation · 3', art: 'number-41-bagooska-the-terribly-tired-tapir', minutes: 2,
    blocks: [
      { t: 'p', text: 'Primite Traps is a trap deck built only from cards you own. You Set Traps, stop their plays with hand traps, and attack with big Normal Monsters that one Spell, Primite Lordly Lode, pulls from your Deck.' },
      { t: 'cards', ids: ['primite-lordly-lode', 'odd-eyes-arc-pendulum-dragon', 'number-41-bagooska-the-terribly-tired-tapir', 'torrential-tribute'], caption: 'The engine · the attacker · the lock · the punish' },
      { t: 'list', items: ['Primite Lordly Lode searches a Primite card, then Special Summons a Normal Monster from your Deck.', 'Two Level 4 Normal Monsters become Number 41: Bagooska: in Defense Position it shuts off their monster effects.', 'Your Traps answer their Summons (Torrential Tribute, Bottomless Trap Hole) and their attacks (Storming Mirror Force, Magic Cylinder).', 'Eldlich the Golden Lord and the Rank 7 Odd-Eyes Dragons hit hard when you go second.'] },
      { t: 'callout', kind: 'tip', title: 'Why this deck fits you', text: 'Short turns (1–2 Special Summons), lots of "gotcha" responses on the opponent\'s turn, and rulings that matter only when they win games.' },
      { t: 'callout', kind: 'warn', title: 'Honest expectations', text: 'It is a casual homebrew, not a meta deck: it will lose often to the top decks at your locals. It is a great way to learn modern Yu-Gi-Oh! with cards you already have.' },
    ],
  },
  {
    id: 'mat', title: 'Reading the table', eyebrow: 'Orientation · 4', art: 'dark-magician', minutes: 3,
    blocks: [
      { t: 'p', text: 'Below is the playmat exactly as the app draws it. Tap each highlighted zone to learn what goes there. Your side is the bottom half; the opponent\'s is mirrored on top.' },
      { t: 'widget', kind: 'mat-tour' },
    ],
  },
  {
    id: 'first', title: 'Your first action', eyebrow: 'Orientation · 5', art: 'gil-garth', minutes: 3,
    blocks: [
      { t: 'p', text: 'This is a real board run by the real rules engine. There is exactly one good move: activate Primite Lordly Lode from your hand. Tap the glowing card, then the glowing action, and take Primite Drillbeam from your Deck. Then use Lode\'s second effect: declare Gil Garth and Special Summon it from your Deck.' },
      { t: 'widget', kind: 'first-action' },
      { t: 'callout', kind: 'rule', title: 'What just happened', text: 'You activated a card: your opponent got a response window (they had nothing), then it resolved: a card from your Deck to your hand. Then an effect of the face-up card Special Summoned a monster. That pattern — activate, respond, resolve — is most of the game.' },
    ],
  },
  {
    id: 'puzzle', title: 'Your first puzzle', eyebrow: 'Orientation · 6', art: 'bottomless-trap-hole', minutes: 2,
    blocks: [
      { t: 'p', text: 'Most of your daily training will look like this: a position, a question, one decision, instant feedback. There is no timer pressure; the estimated time is a target, not a rule.' },
      { t: 'widget', kind: 'puzzle', puzzleId: 'seed-starter' },
    ],
  },
  {
    id: 'app', title: 'How to use Duel Flight School', eyebrow: 'Orientation · 7', art: 'primite-drillbeam', minutes: 2,
    blocks: [
      { t: 'p', text: 'Think of it like flight school: assistance starts very high and fades as you improve. Your flight plan, in order:' },
      { t: 'list', items: [
        'Returner Ground School — what changed since ~2006: Synchro/Xyz/Link, the modern turn, hand traps, card text (PSCT), chains, timing, negation, the Damage Step. Every module ends on the real table.',
        'Deck Academy — Primite Traps stage by stage: Normal Monsters, the Primite engine, the Pendulum rule, Lode\'s restriction, Trap timing, Eldlich, the Bagooska lock, the Extra Deck toolbox, hand traps, your two core turns.',
        'Core Lines Lab — your three core turns until they are automatic, with four assistance levels. The Opening Hand Lab teaches what to play, Set or hold.',
        'Gotcha Gym and Judge Trainer — daily drills: respond correctly on their turn, and the rulings that decide games.',
        'Matchup Lab — the eight decks at your locals: their lines, choke points, your plan and side deck; practice their real turn.',
        'Duel Mode and the Locals Simulator: full duels and a 5-round locals against the meta; then the Checkride earns you "Locals-ready".',
      ] },
      { t: 'callout', kind: 'tip', title: 'Words you do not know', text: 'Any dotted-underlined term in a lesson can be tapped for a definition. The full Glossary lives in the Academy.' },
      { t: 'quiz', q: 'You have 5 minutes today. What should you open?', options: [{ text: 'Home → Start today\'s drills', correct: true, why: 'That is the daily loop. The flight plan on Home continues your lessons when you have more time.' }, { text: 'Sandbox', why: 'Great later — but a full turn takes longer than 5 minutes and gives no feedback yet.' }] },
    ],
  },
];
/**
 * The "first action" widget board (Orientation · 5): your hand holds Primite Lordly Lode; Lode adds Primite Drillbeam, then
 * declares Gil Garth and Summons it from the Deck. Stage 3 builds the widget from this (engine card ids).
 */
export const FIRST_ACTION = { hand: ['primite-lordly-lode'], search: 'primite-drillbeam', declare: 'gil-garth' } as const;

export const MAT_TOUR: { key: string; title: string; text: string }[] = [
  { key: 'hand', title: 'Your hand', text: 'The cards only you can see. You start with 5 and draw 1 per turn.' },
  { key: 'mmz', title: 'Main Monster Zones', text: 'Five slots for your monsters. Vertical = Attack Position, sideways = Defense Position.' },
  { key: 'stz', title: 'Spell & Trap Zones', text: 'Five slots for Spells and Traps. Continuous Spells stay here; Traps are Set here face-down.' },
  { key: 'pend', title: 'Pendulum Zones', text: 'The leftmost and rightmost Spell & Trap Zones double as Pendulum Zones for Pendulum "scales". Your Arc Pendulum could sit there, but this deck rarely does it.' },
  { key: 'emz', title: 'Extra Monster Zones', text: 'Two shared zones in the middle. Link Monsters (and Pendulum monsters coming back from the Extra Deck) must go here or to a zone a Link Monster points at. You may only use one of the two.' },
  { key: 'deck', title: 'Deck', text: 'Face-down, bottom-right. You draw from the top; effects can search it.' },
  { key: 'extra', title: 'Extra Deck', text: 'Bottom-left. Your Xyz and Link Monsters wait here until you meet their requirements. Your Odd-Eyes Arc Pendulum Dragons land here face-up when they leave the field.' },
  { key: 'gy', title: 'Graveyard', text: 'Face-up pile beside the Deck. Both players can look at it any time. Lordly Lode counts the Normal Monster names in yours, and Eldlich comes back from it.' },
  { key: 'banished', title: 'Banished', text: 'Cards removed from play. Kept next to the GY, usually face-up.' },
  { key: 'opp', title: 'The opponent', text: 'Their half is mirrored: their Deck sits at their bottom-right, which is your top-left.' },
];

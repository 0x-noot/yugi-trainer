import type { Block } from './lessons';

export interface OnboardingPage { id: string; title: string; eyebrow: string; art: string; blocks: Block[]; minutes: number; skipFor?: ('some' | 'returning')[] }

/** Ground School: from zero knowledge to using the whole app. Detailed but concise. */
export const ONBOARDING: OnboardingPage[] = [
  {
    id: 'tcg', title: 'What a trading card game is', eyebrow: 'Ground School · 1', art: 'lunalight-gold-leo', minutes: 2, skipFor: ['some', 'returning'],
    blocks: [
      { t: 'p', text: 'Two players sit across a table. Each brings their own Deck of cards, shuffles it, and draws a hand. On your turn you play cards from your hand to the table; on the opponent\'s turn they do the same. Cards have text on them that changes the rules — reading cards IS the game.' },
      { t: 'list', items: ['You win by bringing the opponent\'s Life Points from 8000 to 0 (usually by attacking with monsters).', 'Every card you own is public information once it is played; your hand and Deck are secret.', 'Nothing is random except the shuffle. Skill is in the decisions.'] },
      { t: 'callout', kind: 'tip', title: 'Do not memorize anything yet', text: 'This app will show you every legal move and explain why. Your only job at the start is to click, watch, and ask "why?" whenever you want.' },
      { t: 'quiz', q: 'How do you win a Yu-Gi-Oh! Duel?', options: [{ text: 'Collect the most cards', why: 'Cards are tools, not points.' }, { text: 'Reduce the opponent\'s Life Points to 0', correct: true, why: 'Right. Usually by attacking with monsters that have more ATK than what is in front of them.' }, { text: 'Empty your own Deck', why: 'Running out of cards to draw actually LOSES you the game.' }] },
    ],
  },
  {
    id: 'ygo', title: 'Yu-Gi-Oh! in one page', eyebrow: 'Ground School · 2', art: 'lunalight-liger-dancer', minutes: 3, skipFor: ['returning'],
    blocks: [
      { t: 'p', text: 'Three kinds of cards. Monsters (orange, purple, black, blue frames) fight: they have ATK and DEF numbers. Spells (green) do things immediately or stay on the field. Traps (pink) are set face-down and spring on the opponent later.' },
      { t: 'cards', ids: ['lunalight-gold-leo', 'polymerization', 'infinite-impermanence'], caption: 'A Monster, a Spell, a Trap' },
      { t: 'p', text: 'A turn has phases: Draw → Standby → Main Phase 1 (Summon monsters, play Spells) → Battle Phase (attack) → Main Phase 2 → End. You may Normal Summon only ONE monster per turn, but card effects can Special Summon as many as they allow — that is where combos come from.' },
      { t: 'p', text: 'Modern Yu-Gi-Oh! is about the Extra Deck: a separate pile of stronger monsters you build during your turn by combining the monsters you already have (Fusion, Xyz, Link, Pendulum). Your deck, Lunalight, is a Fusion deck.' },
      { t: 'callout', kind: 'rule', title: 'Response windows', text: 'Whenever a player activates something, the other player may respond before it happens. That pause — "response?" — is the heartbeat of the game and the reason hand traps like Ash Blossom exist.' },
      { t: 'quiz', q: 'How many monsters can you Normal Summon per turn?', options: [{ text: 'As many as you have in hand', why: 'That would be Special Summons, which need card effects.' }, { text: 'One', correct: true, why: 'One Normal Summon (or Set). Everything else must be a Special Summon.' }] },
    ],
  },
  {
    id: 'deck', title: 'Your deck: Lunalight in 60 seconds', eyebrow: 'Ground School · 3', art: 'lunalight-kaleido-chick', minutes: 2,
    blocks: [
      { t: 'p', text: 'Lunalight is a team of moonlit dancer-warriors. The plan is simple: Fusion Summon Lunalight Liger Dancer — 3800 ATK, immune to almost everything, attacks twice — as fast as possible, ideally two of them.' },
      { t: 'cards', ids: ['lunalight-gold-leo', 'lunalight-kaleido-chick', 'lunalight-black-sheep', 'lunalight-liger-dancer'], caption: 'The starter · the glue · the Polymerization fetcher · the payoff' },
      { t: 'list', items: ['Gold Leo starts everything: Summon it, it searches another Lunalight.', 'Kaleido Chick is the glue: it can pretend to be any Lunalight for a Fusion Summon.', 'Black Sheep fetches Polymerization, the Spell that Fusion Summons.', 'The Graveyard is not a trash pile in this deck. Many Lunalights work FROM the Graveyard, and cards come back again and again.'] },
      { t: 'callout', kind: 'tip', title: 'Why this deck is good for learning', text: 'It uses every modern mechanic (Fusion, Xyz, Link, Pendulum) but with one clear goal, so every decision has an obvious "why".' },
    ],
  },
  {
    id: 'mat', title: 'Reading the table', eyebrow: 'Ground School · 4', art: 'lunalight-tiger', minutes: 3,
    blocks: [
      { t: 'p', text: 'Below is the playmat exactly as the app draws it. Tap each highlighted zone to learn what goes there. Your side is the bottom half; the opponent\'s is mirrored on top.' },
      { t: 'widget', kind: 'mat-tour' },
    ],
  },
  {
    id: 'first', title: 'Your first action', eyebrow: 'Ground School · 5', art: 'lunalight-gold-leo', minutes: 3,
    blocks: [
      { t: 'p', text: 'This is a real board run by the real rules engine. There is exactly one good move: Normal Summon Lunalight Gold Leo from your hand. Tap the glowing card, then tap the glowing action. When Gold Leo\'s effect triggers, activate it and pick Lunalight Yellow Marten. Discard Marten when asked (you will learn why in Stage 2 — spoiler: Marten works from the Graveyard).' },
      { t: 'widget', kind: 'first-action' },
      { t: 'callout', kind: 'rule', title: 'What just happened', text: 'A Normal Summon put a monster on the field. Its Trigger Effect opened a response window (your opponent had nothing), then resolved: search + discard. That pattern — Summon, trigger, respond, resolve — is 80% of the game.' },
    ],
  },
  {
    id: 'puzzle', title: 'Your first puzzle', eyebrow: 'Ground School · 6', art: 'lunalight-black-sheep', minutes: 2,
    blocks: [
      { t: 'p', text: 'Most of your daily training will look like this: a position, a question, one decision, instant feedback. There is no timer pressure; the estimated time is a target, not a rule.' },
      { t: 'widget', kind: 'puzzle', puzzleId: 'rec-starter-1' },
    ],
  },
  {
    id: 'app', title: 'How to use Duel Flight School', eyebrow: 'Ground School · 7', art: 'lunalight-perfume-dancer', minutes: 2,
    blocks: [
      { t: 'p', text: 'Think of it like flight school: assistance starts very high and fades as you improve. Watch me → Do it with me → Hints → No hints → Opponent interruptions → Locals.' },
      { t: 'list', items: ['Home — your daily loop: start the drills, continue training, one lethal puzzle. Aim for the streak, not perfection.', 'Academy — lessons in order, Stage 0 to 4, each with a check-yourself exercise. Do one per day.', 'Puzzle Gym — the daily drills. 5 minutes, adaptive, with reviews of what you missed.', 'Labs (Simulator) — Combo Lab, Opening Hand Lab, Interruption Lab, Lethal Lab, Sandbox. Longer, hands-on.', 'Library — every card with its role, what it wants, what it enables, and its mistakes.', 'Progress — ratings per skill, mistake library, badges.'] },
      { t: 'callout', kind: 'tip', title: 'Words you do not know', text: 'Any dotted-underlined term in a lesson can be tapped for a definition. The full Glossary lives under Settings and in the Academy.' },
      { t: 'quiz', q: 'You have 5 minutes today. What should you open?', options: [{ text: 'Home → Start today\'s drills', correct: true, why: 'That is the loop. Everything else is for when you have more time.' }, { text: 'Sandbox', why: 'Great later — but a full turn takes longer than 5 minutes and gives no feedback yet.' }] },
    ],
  },
];
export const MAT_TOUR: { key: string; title: string; text: string }[] = [
  { key: 'hand', title: 'Your hand', text: 'The cards only you can see. You start with 5 and draw 1 per turn.' },
  { key: 'mmz', title: 'Main Monster Zones', text: 'Five slots for your monsters. Vertical = Attack Position, sideways = Defense Position.' },
  { key: 'stz', title: 'Spell & Trap Zones', text: 'Five slots for Spells and Traps. Continuous Spells stay here; Traps are Set here face-down.' },
  { key: 'pend', title: 'Pendulum Zones', text: 'The leftmost and rightmost Spell & Trap Zones double as Pendulum Zones for your two "scales" (Lunalight Tiger and Wolf).' },
  { key: 'emz', title: 'Extra Monster Zones', text: 'Two shared zones in the middle. Link Monsters (and Pendulum monsters coming back from the Extra Deck) must go here or to a zone a Link Monster points at. You may only use one of the two.' },
  { key: 'deck', title: 'Deck', text: 'Face-down, bottom-right. You draw from the top; effects can search it.' },
  { key: 'extra', title: 'Extra Deck', text: 'Bottom-left. Your Fusion, Xyz and Link Monsters wait here until you meet their requirements. Pendulum monsters that would go to the GY return here face-up.' },
  { key: 'gy', title: 'Graveyard', text: 'Face-up pile beside the Deck. Both players can look at it any time. Lunalight uses it as a resource.' },
  { key: 'banished', title: 'Banished', text: 'Cards removed from play. Kept next to the GY, usually face-up.' },
  { key: 'opp', title: 'The opponent', text: 'Their half is mirrored: their Deck sits at their bottom-right, which is your top-left.' },
];

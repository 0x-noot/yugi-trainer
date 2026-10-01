// Shared board builders for judge drills and gotcha specs.
import type { BoardSpec, PlayerSetup } from './types';

/**
 * Your standard Temple board on the opponent's turn 2: Treasures of the Kings face-up, The Man with the Mark
 * in Defense Position, and 5 Traps Set on your previous turn (Verdict's conditions are met).
 * Override any part of your side with `you`.
 */
export const templeBoard = (opp: PlayerSetup, you: Partial<PlayerSetup> = {}, note?: string): BoardSpec => ({
  turn: 2,
  turnPlayer: 'opp',
  phase: 'main1',
  you: {
    lp: 8000,
    fieldSpell: { card: 'Treasures of the Kings', faceUp: true },
    monsters: [{ card: 'The Man with the Mark', zone: 'M3', position: 'def', summonedBy: 'normal' }],
    spellTraps: [
      { card: 'Apophis the Serpent', zone: 'S1', faceUp: false },
      { card: 'Verdict of Anubis', zone: 'S2', faceUp: false },
      { card: 'Solemn Warning', zone: 'S3', faceUp: false },
      { card: 'Dominus Purge', zone: 'S4', faceUp: false },
      { card: 'Dominus Impulse', zone: 'S5', faceUp: false },
    ],
    hand: ['Ash Blossom & Joyous Spring'],
    ...you,
  },
  opp,
  note: note ?? 'All your Traps were Set on your previous turn. Verdict\'s conditions are met (Treasures + 4 other Spells/Traps, Temple).',
});

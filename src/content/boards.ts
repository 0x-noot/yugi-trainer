// Shared board builders for judge drills, gotcha specs and table scenarios.
import type { BoardSpec, PlayerSetup } from './types';

/**
 * Your standard Primite Traps board on the opponent's turn 2 (the going-first core line): Number 41: Bagooska in
 * face-up Defense Position (Gil Garth + Gemini Elf as material), Primite Lordly Lode face-up, and Traps Set on your
 * previous turn. Override any part of your side with `you`.
 */
export const trapBoard = (opp: PlayerSetup, you: Partial<PlayerSetup> = {}, note?: string): BoardSpec => ({
  turn: 2,
  turnPlayer: 'opp',
  phase: 'main1',
  you: {
    lp: 8000,
    monsters: [{ card: 'Number 41: Bagooska the Terribly Tired Tapir', zone: 'M3', position: 'def', summonedBy: 'xyz', materials: ['Gil Garth', 'Gemini Elf'] }],
    spellTraps: [
      { card: 'Primite Lordly Lode', zone: 'S1', faceUp: true },
      { card: 'Bottomless Trap Hole', zone: 'S2', faceUp: false },
      { card: 'Torrential Tribute', zone: 'S3', faceUp: false },
      { card: 'Storming Mirror Force', zone: 'S4', faceUp: false },
      { card: 'Infinite Impermanence', zone: 'S5', faceUp: false },
    ],
    hand: ['Ash Blossom & Joyous Spring', 'Opticlops'],
    ...you,
  },
  opp,
  note: note ?? 'All your Traps were Set on your previous turn, so they can be activated now. Bagooska is in face-up Defense Position.',
});

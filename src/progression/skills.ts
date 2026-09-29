/**
 * Skill ratings (Elo, K = 32). Puzzle skills follow the Gotcha Gym's categories (content GotchaSkill ids); competencies
 * are fed by the Judge Trainer, the Core Lines Lab, the Hand Lab and the Checkride.
 */
export type SkillId =
  // Gotcha Gym (same ids as src/content/types.ts GotchaSkill)
  | 'hand-trap' | 'summon-trap' | 'attack-trap' | 'drillbeam' | 'bagooska' | 'turn1-set' | 'lethal' | 'siding' | 'hold-your-fire'
  // general puzzle skills
  | 'chain-resolution' | 'hand-trap-timing'
  // competencies
  | 'rules' | 'card-recognition' | 'deck-engine' | 'combo-execution' | 'going-first' | 'going-second' | 'matchup-knowledge' | 'irl-procedure';
export const SKILLS: { id: SkillId; name: string; group: 'puzzle' | 'competency' }[] = [
  { id: 'hand-trap', name: 'Hand Trap Targets', group: 'puzzle' },
  { id: 'summon-trap', name: 'Summon Traps (Torrential, Bottomless)', group: 'puzzle' },
  { id: 'attack-trap', name: 'Attack Traps (Mirror Force, Cylinder)', group: 'puzzle' },
  { id: 'drillbeam', name: 'Drillbeam Targets', group: 'puzzle' },
  { id: 'bagooska', name: 'The Bagooska Lock', group: 'puzzle' },
  { id: 'turn1-set', name: 'What to Set (Turn 1)', group: 'puzzle' },
  { id: 'lethal', name: 'Lethal', group: 'puzzle' },
  { id: 'hold-your-fire', name: 'Hold Your Fire', group: 'puzzle' },
  { id: 'siding', name: 'Side Decking', group: 'puzzle' },
  { id: 'chain-resolution', name: 'Chain Resolution', group: 'puzzle' },
  { id: 'hand-trap-timing', name: 'Hand Trap Timing', group: 'puzzle' },
  { id: 'rules', name: 'Rules (Judge Trainer)', group: 'competency' },
  { id: 'card-recognition', name: 'Card Recognition', group: 'competency' },
  { id: 'deck-engine', name: 'Primite Engine', group: 'competency' },
  { id: 'combo-execution', name: 'Core Lines', group: 'competency' },
  { id: 'going-first', name: 'Going First', group: 'competency' },
  { id: 'going-second', name: 'Going Second', group: 'competency' },
  { id: 'matchup-knowledge', name: 'Matchup Knowledge', group: 'competency' },
  { id: 'irl-procedure', name: 'IRL Procedure', group: 'competency' },
];
export const skillName = (id: string) => SKILLS.find((s) => s.id === id)?.name ?? id;

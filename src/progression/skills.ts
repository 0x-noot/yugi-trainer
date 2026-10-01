/**
 * Skill ratings (Elo, K = 32). Puzzle skills follow the Gotcha Gym's categories (content GotchaSkill ids); competencies
 * are fed by the Judge Trainer, the Core Lines Lab, the Hand Lab and the Checkride.
 */
export type SkillId =
  // Gotcha Gym (same ids as src/content/types.ts GotchaSkill)
  | 'purge-first-search' | 'impulse-vs-warning' | 'verdict' | 'drillbeam' | 'divine-serpent' | 'boarder-count' | 'turn1-set' | 'lethal' | 'siding'
  | 'apophis-timing' | 'hold-your-fire' | 'songs' | 'protection'
  // general puzzle skills
  | 'chain-resolution' | 'hand-trap-timing'
  // competencies
  | 'rules' | 'card-recognition' | 'odion-engine' | 'combo-execution' | 'going-first' | 'going-second' | 'matchup-knowledge' | 'irl-procedure';
export const SKILLS: { id: SkillId; name: string; group: 'puzzle' | 'competency' }[] = [
  { id: 'purge-first-search', name: 'Purge the First Search', group: 'puzzle' },
  { id: 'impulse-vs-warning', name: 'Impulse vs Solemn Warning', group: 'puzzle' },
  { id: 'verdict', name: 'Verdict of Anubis', group: 'puzzle' },
  { id: 'drillbeam', name: 'Drillbeam Targets', group: 'puzzle' },
  { id: 'divine-serpent', name: 'Divine Serpent Apophis', group: 'puzzle' },
  { id: 'boarder-count', name: 'Inspector Boarder Count', group: 'puzzle' },
  { id: 'turn1-set', name: 'What to Set (Turn 1)', group: 'puzzle' },
  { id: 'lethal', name: 'Lethal', group: 'puzzle' },
  { id: 'hold-your-fire', name: 'Hold Your Fire', group: 'puzzle' },
  { id: 'songs', name: 'Songs of the Dominators', group: 'puzzle' },
  { id: 'protection', name: 'Protection & Side Tech', group: 'puzzle' },
  { id: 'siding', name: 'Side Decking', group: 'puzzle' },
  { id: 'apophis-timing', name: 'Apophis Timing', group: 'puzzle' },
  { id: 'chain-resolution', name: 'Chain Resolution', group: 'puzzle' },
  { id: 'hand-trap-timing', name: 'Hand Trap Timing', group: 'puzzle' },
  { id: 'rules', name: 'Rules (Judge Trainer)', group: 'competency' },
  { id: 'card-recognition', name: 'Card Recognition', group: 'competency' },
  { id: 'odion-engine', name: 'Odion Engine', group: 'competency' },
  { id: 'combo-execution', name: 'Core Lines', group: 'competency' },
  { id: 'going-first', name: 'Going First', group: 'competency' },
  { id: 'going-second', name: 'Going Second', group: 'competency' },
  { id: 'matchup-knowledge', name: 'Matchup Knowledge', group: 'competency' },
  { id: 'irl-procedure', name: 'IRL Procedure', group: 'competency' },
];
export const skillName = (id: string) => SKILLS.find((s) => s.id === id)?.name ?? id;

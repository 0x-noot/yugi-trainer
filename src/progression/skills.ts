export type SkillId =
  | 'starter-recognition' | 'search-decisions' | 'gy-management' | 'resource-recursion' | 'fusion-sequencing' | 'xyz-sequencing' | 'link-sequencing' | 'pendulum-sequencing'
  | 'chain-resolution' | 'hand-trap-timing' | 'playing-through-interaction' | 'board-breaking' | 'lethal-recognition' | 'damage-sequencing' | 'follow-up' | 'side-decking'
  | 'rules' | 'card-recognition' | 'lunalight-engine' | 'combo-execution' | 'going-first' | 'going-second' | 'resource-management' | 'irl-procedure';
export const SKILLS: { id: SkillId; name: string; group: 'puzzle' | 'competency' }[] = [
  { id: 'starter-recognition', name: 'Starter Recognition', group: 'puzzle' },
  { id: 'search-decisions', name: 'Search Decisions', group: 'puzzle' },
  { id: 'gy-management', name: 'GY Management', group: 'puzzle' },
  { id: 'resource-recursion', name: 'Resource Recursion', group: 'puzzle' },
  { id: 'fusion-sequencing', name: 'Fusion Sequencing', group: 'puzzle' },
  { id: 'xyz-sequencing', name: 'Xyz Sequencing', group: 'puzzle' },
  { id: 'link-sequencing', name: 'Link Sequencing', group: 'puzzle' },
  { id: 'pendulum-sequencing', name: 'Pendulum Sequencing', group: 'puzzle' },
  { id: 'chain-resolution', name: 'Chain Resolution', group: 'puzzle' },
  { id: 'hand-trap-timing', name: 'Hand Trap Timing', group: 'puzzle' },
  { id: 'playing-through-interaction', name: 'Playing Through Interaction', group: 'puzzle' },
  { id: 'board-breaking', name: 'Board Breaking', group: 'puzzle' },
  { id: 'lethal-recognition', name: 'Lethal Recognition', group: 'puzzle' },
  { id: 'damage-sequencing', name: 'Damage Sequencing', group: 'puzzle' },
  { id: 'follow-up', name: 'Follow-Up Management', group: 'puzzle' },
  { id: 'side-decking', name: 'Side Decking', group: 'puzzle' },
  { id: 'rules', name: 'Rules', group: 'competency' },
  { id: 'card-recognition', name: 'Card Recognition', group: 'competency' },
  { id: 'lunalight-engine', name: 'Lunalight Engine', group: 'competency' },
  { id: 'combo-execution', name: 'Combo Execution', group: 'competency' },
  { id: 'going-first', name: 'Going First', group: 'competency' },
  { id: 'going-second', name: 'Going Second', group: 'competency' },
  { id: 'resource-management', name: 'Resource Management', group: 'competency' },
  { id: 'irl-procedure', name: 'IRL Procedure', group: 'competency' },
];
export const skillName = (id: string) => SKILLS.find((s) => s.id === id)?.name ?? id;

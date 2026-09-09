import { CURATED } from '../../puzzles/curated';
import { href } from '../router';
import { useStore } from '../store';
import { weaknesses } from '../../puzzles/engine';
import { skillName } from '../../progression/skills';
import PuzzleRunner from './PuzzleRunner';
export default function InterruptionLab(props: { scenarioId?: string }) {
  const progress = useStore((s) => s.progress);
  if (props.scenarioId) return <PuzzleRunner id={props.scenarioId} />;
  const list = CURATED.filter((p) => ['Ash Blossom', 'Infinite Impermanence', 'Nibiru'].includes(p.book));
  const weak = weaknesses(progress);
  const sorted = [...list].sort((a, b) => (b.skills.some((s) => weak.includes(s)) ? 1 : 0) - (a.skills.some((s) => weak.includes(s)) ? 1 : 0));
  return (
    <div className="space-y-3">
      <div className="eyebrow">Interruption Lab</div><h1 className="font-display text-3xl">Your opponent gets a vote</h1>
      <p className="text-base text-moon-200">Your opponent gets a vote. Pattern: bait disruption → opponent commits → continue through a different line. Scenarios matching your weakest skills ({weak.map(skillName).join(', ')}) are listed first.</p>
      <div className="grid gap-2 sm:grid-cols-2">{sorted.map((p) => <a key={p.id} href={href('interruption', { id: p.id })} className="panel p-4 transition-[transform,box-shadow] hover:-translate-y-1 hover:shadow-glow"><div className="font-display text-lg">{p.title}</div><div className="mt-1 text-sm text-moon-300">{p.book} · {'★'.repeat(p.stars)} · {p.kind === 'interactive' ? 'play it on the board' : 'decision'} · {p.tags.join(', ')}</div></a>)}</div>
    </div>
  );
}

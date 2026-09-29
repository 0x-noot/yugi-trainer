import { CURATED } from '../../puzzles/curated';
import { href } from '../router';
import { useStore } from '../store';
import { weaknesses } from '../../puzzles/engine';
import { skillName } from '../../progression/skills';
import PuzzleRunner from './PuzzleRunner';
import { puzzleArt } from '../puzzleArt';
import { ArtTile, EmptyState, PageHeader } from '../components/ui';
import { Stars } from './PuzzleGym';

/** Their Turn Lab: every Gotcha Gym position that happens on the opponent's turn, weakest skills first. */
export default function InterruptionLab(props: { scenarioId?: string }) {
  const progress = useStore((s) => s.progress);
  if (props.scenarioId) return <PuzzleRunner id={props.scenarioId} />;
  const list = CURATED.filter((p) => (p.kind === 'drill' && p.spec?.board.turnPlayer === 'opp') || (p.kind === 'interactive' && p.scenario.turnPlayer === 1));
  const weak = weaknesses(progress);
  const sorted = [...list].sort((a, b) => (b.skills.some((s) => weak.includes(s)) ? 1 : 0) - (a.skills.some((s) => weak.includes(s)) ? 1 : 0));
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Their Turn Lab" title="Your turn is their turn" art="infinite-impermanence"
        subtitle={`A trap deck wins on the opponent's turn. Each position is a real engine table: they act, you answer (or correctly pass).${weak.length ? ` Positions for your weakest skills (${weak.map(skillName).join(', ')}) come first.` : ''}`} />
      {sorted.length === 0 ? <EmptyState icon="target" title="No positions yet" body="Their-turn positions appear here as the Gym grows." /> : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{sorted.map((p, i) => <ArtTile key={p.id} i={Math.min(i, 8)} href={href('interruption', { id: p.id })} title={p.title} art={puzzleArt(p)} sub={`${p.book} · ${p.tags.slice(0, 2).join(', ')}`} badge={<Stars n={p.stars} />} />)}</div>
      )}
    </div>
  );
}

import { CURATED } from '../../puzzles/curated';
import { href } from '../router';
import PuzzleRunner from './PuzzleRunner';
import { puzzleArt } from '../puzzleArt';
import { ArtTile, EmptyState, PageHeader } from '../components/ui';
import { Stars } from './PuzzleGym';

export default function LethalLab(props: { id?: string }) {
  if (props.id) return <PuzzleRunner id={props.id} />;
  const list = CURATED.filter((p) => p.book === 'Lethal');
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Lethal Lab" title="Is there lethal?" art="divine-serpent-apophis" subtitle="Find the kill — or correctly say no. Lethal in 1/2/3 refers to key decisions, not turns." />
      {list.length === 0 ? <EmptyState icon="swords" title="No lethal puzzles yet" /> : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{list.map((p, i) => <ArtTile key={p.id} i={i} href={href('lethal', { id: p.id })} title={p.title} art={puzzleArt(p)} sub={`${p.category === 'false-lethal' ? 'Maybe not!' : p.category} · ~${p.seconds}s`} badge={<Stars n={p.stars} />} />)}</div>
      )}
    </div>
  );
}

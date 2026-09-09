import { CURATED } from '../../puzzles/curated';
import { href } from '../router';
import PuzzleRunner from './PuzzleRunner';
export default function LethalLab(props: { id?: string }) {
  if (props.id) return <PuzzleRunner id={props.id} />;
  const list = CURATED.filter((p) => p.book === 'Lethal');
  return (
    <div className="space-y-3">
      <div className="eyebrow">Lethal Lab</div><h1 className="font-display text-3xl">Is there lethal?</h1>
      <p className="text-base text-moon-200">Find the kill — or correctly say NO. Lethal in 1/2/3 refers to key decisions, not turns.</p>
      <div className="grid gap-2 sm:grid-cols-2">{list.map((p) => <a key={p.id} href={href('lethal', { id: p.id })} className="panel p-4 transition-[transform,box-shadow] hover:-translate-y-1 hover:shadow-glow"><div className="font-display text-lg">{p.title}</div><div className="mt-1 text-sm text-moon-300">{'★'.repeat(p.stars)} · {p.category === 'false-lethal' ? 'maybe not!' : p.category} · ~{p.seconds}s</div></a>)}</div>
    </div>
  );
}

import { useEffect, useMemo, useState } from 'react';
import type { Prompt, GameState } from '../../engine/types';
import { CardTile } from './CardTile';

export function PromptModal(props: { prompt: Prompt; state: GameState; error?: string; onAnswer: (v: unknown) => void; onCancel?: () => void }) {
  const { prompt } = props;
  const multi = prompt.max > 1;
  const [picked, setPicked] = useState<number[]>([]);
  useEffect(() => setPicked([]), [prompt.key, prompt.title]);
  const groups = useMemo(() => { const g = new Map<string, number[]>(); prompt.options.forEach((o, i) => { const k = o.group ?? ''; g.set(k, [...(g.get(k) ?? []), i]); }); return [...g.entries()]; }, [prompt]);
  const submit = () => props.onAnswer(picked.map((i) => prompt.options[i].value));
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-2 sm:items-center sm:p-3" role="dialog" aria-modal>
      <div className="panel-strong pop max-h-[88vh] w-full max-w-3xl overflow-hidden">
        <div className="flex items-start justify-between gap-3 px-5 py-4" style={{ boxShadow: '0 1px 0 rgba(255,255,255,0.08)' }}>
          <div>
            <div className="eyebrow">{multi ? `Choose ${prompt.min === prompt.max ? prompt.min : `${prompt.min}–${prompt.max}`}` : 'Choose 1'}</div>
            <h3 className="mt-1 font-display text-xl text-moon-100">{prompt.title}</h3>
            {props.error && <div className="mt-1 text-sm text-rose-200">⛔ {props.error}</div>}
          </div>
          {props.onCancel && <button className="btn-ghost" onClick={props.onCancel}>Cancel</button>}
        </div>
        <div className="scrollbar-thin max-h-[62vh] overflow-y-auto px-5 py-4">
          {groups.map(([g, idxs]) => (
            <div key={g} className="mb-3">
              {g && <div className="label mb-2">{g}</div>}
              <div className="flex flex-wrap gap-3">
                {idxs.map((i) => {
                  const o = prompt.options[i];
                  const sel = picked.includes(i);
                  if (o.uid && props.state.cards[o.uid]) {
                    return (
                      <div key={i} className="rise flex w-24 flex-col items-center gap-1.5 sm:w-28" style={{ ['--i' as string]: i }}>
                        <CardTile cardId={props.state.cards[o.uid].cardId} inst={{ ...props.state.cards[o.uid], position: null, faceUp: true }} size="md" className="sm:!w-36" selected={sel} onClick={() => (multi ? setPicked(sel ? picked.filter((x) => x !== i) : [...picked, i]) : props.onAnswer(o.value))} />
                        <span className="w-full truncate text-center text-xs font-medium text-moon-100">{o.label.replace(/^Lunalight /, '')}</span>
                        {o.hint && <span className="text-center text-2xs text-moon-400">{o.hint}</span>}
                      </div>
                    );
                  }
                  return <button key={i} className={`${sel ? 'btn-primary' : 'btn-ghost'} max-w-full whitespace-normal text-left`} onClick={() => (multi ? setPicked(sel ? picked.filter((x) => x !== i) : [...picked, i]) : props.onAnswer(o.value))}>{o.label}{o.hint ? <span className="text-xs text-moon-400"> — {o.hint}</span> : null}</button>;
                })}
              </div>
            </div>
          ))}
        </div>
        {multi && (
          <div className="flex items-center justify-between px-5 py-3" style={{ boxShadow: '0 -1px 0 rgba(255,255,255,0.08)' }}>
            <span className="text-sm text-moon-200">{picked.length} selected</span>
            <button className="btn-primary" disabled={picked.length < prompt.min || picked.length > prompt.max} onClick={submit}>Confirm</button>
          </div>
        )}
      </div>
    </div>
  );
}

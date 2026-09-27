import { useEffect, useMemo, useState } from 'react';
import type { Prompt, GameState } from '../../engine/types';
import { CardTile } from './CardTile';
import { Dialog } from './ui';
import { Icon } from './Icon';
import { useIsPhone } from '../useMedia';
import { isMultiPrompt } from '../../engine/ai';

/**
 * A decision the engine is waiting for (ctx.choose): pick cards or options. Single choice answers on tap;
 * multi-choice shows a counter and Confirm. Cancel only when the caller can cancel the pending command.
 */
export function PromptModal(props: { prompt: Prompt; state: GameState; error?: string; onAnswer: (v: unknown) => void; onCancel?: () => void; /** Recommended option(s) (guided drills): gold highlight. */ hint?: (string | RegExp)[] }) {
  const { prompt } = props;
  const hinted = (label: string) => !!props.hint?.some((h) => (typeof h === 'string' ? label === h || label.startsWith(h) : h.test(label)));
  const phone = useIsPhone();
  const multi = isMultiPrompt(prompt);
  const [picked, setPicked] = useState<number[]>([]);
  useEffect(() => setPicked([]), [prompt.key, prompt.title]);
  const groups = useMemo(() => { const g = new Map<string, number[]>(); prompt.options.forEach((o, i) => { const k = o.group ?? ''; g.set(k, [...(g.get(k) ?? []), i]); }); return [...g.entries()]; }, [prompt]);
  const submit = () => props.onAnswer(picked.map((i) => prompt.options[i].value));
  const toggle = (i: number) => (multi ? setPicked(picked.includes(i) ? picked.filter((x) => x !== i) : picked.length < prompt.max ? [...picked, i] : picked) : props.onAnswer(prompt.options[i].value));
  const range = prompt.min === prompt.max ? `${prompt.min}` : `${prompt.min}–${prompt.max}`;
  return (
    <Dialog title={prompt.title} eyebrow={multi ? `Choose ${range}` : 'Choose 1'} onClose={props.onCancel} size="lg" dismissable={!!props.onCancel} z={65}
      footer={multi ? <><span className="mr-auto text-sm tabular-nums text-ink-300">{picked.length} of {range} selected</span>{props.onCancel && <button className="btn-ghost" onClick={props.onCancel}>Cancel</button>}<button className="btn-primary" disabled={picked.length < prompt.min || picked.length > prompt.max} onClick={submit}>Confirm</button></> : props.onCancel ? <button className="btn-ghost" onClick={props.onCancel}>Cancel</button> : undefined}>
      {props.error && <div className="mb-3 flex items-center gap-2 rounded-xl bg-rose-500/10 px-3 py-2 text-sm text-rose-200 shadow-[0_0_0_1px_rgb(var(--rose-400)/0.4)]"><Icon name="ban" size={16} />{props.error}</div>}
      {groups.map(([g, idxs]) => (
        <div key={g} className="mb-4 last:mb-0">
          {g && <div className="label mb-2">{g}</div>}
          {idxs.some((i) => prompt.options[i].uid && props.state.cards[prompt.options[i].uid!]) ? (
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5">
              {idxs.map((i) => {
                const o = prompt.options[i];
                const sel = picked.includes(i);
                const inst = o.uid ? props.state.cards[o.uid] : undefined;
                if (!inst) return <button key={i} className={`option col-span-3 sm:col-span-4 md:col-span-5 ${sel ? 'option-selected' : hinted(o.label) ? '!shadow-[0_0_0_1.5px_rgb(var(--gold-400))]' : ''}`} onClick={() => toggle(i)}>{hinted(o.label) && <Icon name="star" size={14} className="-mt-0.5 mr-1 inline text-gold-300" />}{o.label}{o.hint && <span className="text-sm text-ink-400"> — {o.hint}</span>}</button>;
                return (
                  <div key={i} className="rise flex flex-col items-center gap-1.5" style={{ ['--i' as string]: Math.min(i, 10) }}>
                    <div className="relative w-full">
                      <CardTile inst={{ ...inst, position: null, faceUp: true, negated: undefined }} fill={false} size={phone ? 'sm' : 'md'} className="!w-full" selected={sel} hint={hinted(o.label) && !sel} onClick={() => toggle(i)} ariaLabel={`${o.label}${o.hint ? `, ${o.hint}` : ''}${hinted(o.label) ? ', recommended' : ''}${sel ? ', selected' : ''}`} />
                      {sel && <span className="pop absolute -right-1.5 -top-1.5 z-20 flex h-6 w-6 items-center justify-center rounded-full bg-lapis-500 text-on-accent shadow"><Icon name="check" size={14} strokeWidth={2.5} /></span>}
                    </div>
                    <span className="line-clamp-2 w-full text-center text-xs font-medium leading-tight text-ink-100">{o.label}</span>
                    {o.hint && <span className="text-center text-2xs text-ink-400">{o.hint}</span>}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {idxs.map((i) => { const o = prompt.options[i]; const sel = picked.includes(i); return <button key={i} className={`option flex items-center gap-2 ${sel ? 'option-selected' : hinted(o.label) ? '!shadow-[0_0_0_1.5px_rgb(var(--gold-400))]' : ''}`} onClick={() => toggle(i)} aria-label={hinted(o.label) ? `${o.label} (recommended)` : undefined}>{hinted(o.label) && !multi && <Icon name="star" size={14} className="shrink-0 text-gold-300" />}{multi && <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md ${sel ? 'bg-lapis-500 text-on-accent' : 'shadow-[inset_0_0_0_1.5px_var(--hairline-strong)]'}`}>{sel && <Icon name="check" size={13} strokeWidth={2.5} />}</span>}<span className="min-w-0">{o.label}{o.hint ? <span className="block text-sm text-ink-400">{o.hint}</span> : null}</span></button>; })}
            </div>
          )}
        </div>
      ))}
    </Dialog>
  );
}

import type { CardInstance, ChainLink, GameEvent, GameState, Location, PlayerId, PromptOption } from './types';
import { NeedDecision, IllegalChoice, type ChoiceStream, type Ctx } from './effects/types';
import { currentName, summonableZones } from './state';

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function makeCtx(s: GameState, player: PlayerId, card: CardInstance, stream: ChoiceStream, link?: ChainLink, batch: GameEvent[] = []): Ctx {
  const ctx: Ctx = {
    s, player, card, link, stream, batch,
    data: link ? link.data : {},
    choose<T>(title: string, options: PromptOption[], opts?: { cancelable?: boolean; player?: PlayerId }): T {
      if (options.length === 0) throw new IllegalChoice(`No legal options for: ${title}`);
      const key = `k${stream.keyCounter++}`;
      if (stream.i < stream.choices.length) {
        const v = stream.choices[stream.i++];
        if (!options.some((o) => same(o.value, v))) throw new IllegalChoice(`Invalid choice for: ${title}`);
        return v as T;
      }
      throw new NeedDecision({ key, title, options, min: 1, max: 1, player: opts?.player ?? player, cancelable: opts?.cancelable });
    },
    chooseMany<T>(title: string, options: PromptOption[], min: number, max: number, opts?: { player?: PlayerId }): T[] {
      const key = `k${stream.keyCounter++}`;
      if (stream.i < stream.choices.length) {
        const v = stream.choices[stream.i++];
        if (!Array.isArray(v)) throw new IllegalChoice('Expected a list of choices');
        if (v.length < min || v.length > max) throw new IllegalChoice(`Choose between ${min} and ${max}`);
        for (const x of v) if (!options.some((o) => same(o.value, x))) throw new IllegalChoice('Invalid selection');
        if (new Set(v.map((x) => JSON.stringify(x))).size !== v.length) throw new IllegalChoice('Duplicate selection');
        return v as T[];
      }
      throw new NeedDecision({ key, title, options, min, max, player: opts?.player ?? player, multi: true });
    },
    chooseZone(opts) {
      const p = opts.player ?? player;
      const zones = summonableZones(s, p, opts);
      if (zones.length === 0) throw new IllegalChoice('No available Monster Zone');
      if (zones.length === 1) return zones[0];
      const options = zones.map((z) => ({ label: zoneLabel(z), value: z }));
      return ctx.choose<Location>('Choose a zone', options, { player: p });
    },
  };
  return ctx;
}
export function zoneLabel(z: Location): string { return z.zone === 'emz' ? `Extra Monster Zone ${z.index === 0 ? 'Left' : 'Right'}` : `Main Monster Zone ${(z.index ?? 0) + 1}`; }

export function cardOption(s: GameState, uid: string, extra?: Partial<PromptOption>): PromptOption {
  return { label: currentName(s, uid), value: uid, uid, ...extra };
}

/**
 * Duel Flight School design tokens → Tailwind.
 *
 * Every color is a CSS variable holding "R G B" channels (see src/ui/index.css), so each scale re-themes itself
 * between the dark ("Temple at night") and light ("Temple by day") themes and still supports opacity modifiers
 * (`bg-lapis-500/20`). Scales are named by role, not by hue value: `ink-100` is always the primary text color,
 * `base-800` is always the panel surface, whatever the theme. See docs/DESIGN.md.
 *
 * Legacy aliases (`moon` → ink, `luna` → lapis, `night` → base) are kept so older markup keeps working; new code
 * should use the role names.
 */
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;
const scale = (prefix, steps) => Object.fromEntries(steps.map((s) => [s, v(`${prefix}-${s}`)]));
const STEPS = [50, 100, 200, 300, 400, 500, 600, 700];

const base = scale('base', [950, 900, 800, 700, 600, 500]);
const ink = scale('ink', [50, 100, 200, 300, 400, 500]);
const lapis = scale('lapis', STEPS);

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        base,
        ink,
        lapis,
        gold: scale('gold', [100, 200, 300, 400, 500, 600]),
        sand: scale('sand', [100, 200, 300, 400, 500, 600]),
        carnelian: scale('carn', [100, 200, 300, 400, 500, 600]),
        // status hues, re-mapped per theme so `text-emerald-200` stays legible on both backgrounds
        emerald: scale('emerald', [100, 200, 300, 400, 500, 600]),
        rose: scale('rose', [100, 200, 300, 400, 500, 600]),
        sky: scale('sky', [100, 200, 300, 400, 500, 600]),
        amber: scale('amber', [100, 200, 300, 400, 500, 600]),
        red: scale('red', [200, 300, 400, 500, 600]),
        fuchsia: scale('fuchsia', [100, 200, 300, 400, 500]),
        teal: scale('teal', [100, 200, 300, 400, 500]),
        /** "white" is the overlay ink: white on dark, warm ink on light (hover washes, hairlines). */
        white: v('white'),
        'on-accent': v('on-accent'),
        // legacy aliases (pre-V3 names)
        night: base,
        moon: ink,
        luna: lapis,
        silver: v('ink-200'),
      },
      fontSize: {
        '2xs': ['0.75rem', { lineHeight: '1rem' }],
        xs: ['0.8125rem', { lineHeight: '1.15rem' }],
        sm: ['0.9375rem', { lineHeight: '1.4rem' }],
        base: ['1.0625rem', { lineHeight: '1.6rem' }],
      },
      fontFamily: {
        display: ['"Marcellus"', '"Trajan Pro"', 'Georgia', 'ui-serif', 'serif'],
        body: ['"IBM Plex Sans"', 'ui-sans-serif', 'system-ui', '-apple-system', '"Segoe UI"', 'sans-serif'],
      },
      borderRadius: {
        tile: '4px',
      },
      boxShadow: {
        sm: 'var(--shadow-1)',
        panel: 'var(--shadow-2)',
        overlay: 'var(--shadow-3)',
        card: 'var(--shadow-card)',
        glow: '0 0 0 1px rgb(var(--lapis-400) / 0.45), 0 10px 30px rgb(var(--lapis-500) / 0.28)',
        gold: '0 0 0 1px rgb(var(--gold-400) / 0.7), 0 0 22px rgb(var(--gold-400) / 0.45)',
      },
      transitionTimingFunction: {
        out: 'cubic-bezier(0.23, 1, 0.32, 1)',
        'in-out': 'cubic-bezier(0.77, 0, 0.175, 1)',
        drawer: 'cubic-bezier(0.32, 0.72, 0, 1)',
      },
    },
  },
  plugins: [],
};

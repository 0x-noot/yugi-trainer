/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        night: { 950: '#05060f', 900: '#0a0b1a', 800: '#12142a', 700: '#1b1e3a', 600: '#272b52' },
        moon: { 100: '#f6f4ff', 200: '#dcd7f5', 300: '#bfb7e6', 400: '#a29bcc', 500: '#7d769f' },
        luna: { 200: '#dcc6ff', 300: '#c4a3ff', 400: '#aa7dff', 500: '#8f5cf7', 600: '#7040d6' },
        gold: { 200: '#fbe7b0', 300: '#f5d67f', 400: '#eec257', 500: '#d9a83a' },
        silver: '#cfd2dd',
      },
      fontSize: {
        '2xs': ['0.75rem', { lineHeight: '1rem' }],
        xs: ['0.8125rem', { lineHeight: '1.15rem' }],
        sm: ['0.9375rem', { lineHeight: '1.4rem' }],
        base: ['1.0625rem', { lineHeight: '1.6rem' }],
      },
      fontFamily: { display: ['"Cinzel"', 'ui-serif', 'Georgia', 'serif'], body: ['"Inter"', 'ui-sans-serif', 'system-ui', 'sans-serif'] },
      boxShadow: {
        glow: '0 0 0 1px rgba(170,125,255,0.35), 0 8px 30px rgba(143,92,247,0.35)',
        gold: '0 0 0 1px rgba(238,194,87,0.6), 0 0 22px rgba(238,194,87,0.55)',
        card: '0 1px 2px rgba(0,0,0,0.5), 0 6px 18px rgba(0,0,0,0.45)',
        panel: '0 1px 0 rgba(255,255,255,0.06) inset, 0 1px 2px rgba(0,0,0,0.4), 0 12px 40px rgba(0,0,0,0.45)',
      },
    },
  },
  plugins: [],
};

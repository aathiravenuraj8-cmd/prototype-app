import type { Config } from 'tailwindcss';
import animate from 'tailwindcss-animate';

/**
 * Colours are stored as space-separated RGB channels in CSS variables
 * (see src/index.css) and wrapped in rgb(var(--x) / <alpha-value>), so
 * opacity modifiers like bg-panel/60 or border-danger/50 compile correctly.
 */
const token = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: token('bg'),
        panel: token('panel'),
        panel2: token('panel-2'),
        line: token('line'),
        fg: token('fg'),
        muted: token('muted'),
        brand: token('brand'),
        danger: token('danger'),
        caution: token('caution'),
        safe: token('safe'),
        insight: token('insight'),
        ink: token('ink'),
      },
      fontFamily: {
        sans: ['"Inter Variable"', 'Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['"Space Grotesk"', '"Inter Variable"', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        '2xl': '1.125rem',
        '3xl': '1.5rem',
      },
      boxShadow: {
        'glow-brand': '0 0 18px rgb(var(--brand) / 0.25), inset 0 0 14px rgb(var(--brand) / 0.06)',
        'glow-danger': '0 0 22px rgb(var(--danger) / 0.35), inset 0 0 14px rgb(var(--danger) / 0.08)',
        'glow-caution': '0 0 18px rgb(var(--caution) / 0.3)',
        'glow-safe': '0 0 18px rgb(var(--safe) / 0.25)',
        'glow-insight': '0 0 18px rgb(var(--insight) / 0.3)',
      },
      keyframes: {
        shimmer: {
          '0%': { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(100%)' },
        },
        'grid-drift': {
          '0%': { transform: 'translate3d(0,0,0)' },
          '100%': { transform: 'translate3d(0,40px,0)' },
        },
      },
      animation: {
        shimmer: 'shimmer 1.4s infinite',
        'grid-drift': 'grid-drift 6s linear infinite',
      },
    },
  },
  plugins: [animate],
} satisfies Config;

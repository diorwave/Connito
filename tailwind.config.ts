import type { Config } from 'tailwindcss';

// Dark, data-dense terminal palette. Tokens are mirrored as CSS variables in
// src/styles/theme.css so non-Tailwind surfaces (recharts, raw CSS) stay in sync.
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: {
          DEFAULT: '#070b12',
          raised: '#0f172a',
          inset: '#080d16',
          hover: '#1e293b',
        },
        border: {
          DEFAULT: '#1e293b',
          strong: '#334155',
        },
        fg: {
          DEFAULT: '#f1f5f9',
          muted: '#94a3b8',
          faint: '#64748b',
        },
        accent: {
          DEFAULT: '#60a5fa',
          dim: '#2563eb',
        },
        up: '#34d399',
        down: '#f87171',
        warn: '#fbbf24',
      },
      fontFamily: {
        mono: [
          '"JetBrains Mono"',
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'Consolas',
          'monospace',
        ],
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      fontSize: {
        '2xs': ['0.6875rem', { lineHeight: '1rem' }],
      },
      keyframes: {
        pulse: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.4' },
        },
        shimmer: {
          '100%': { transform: 'translateX(100%)' },
        },
      },
      animation: {
        shimmer: 'shimmer 1.4s infinite',
      },
    },
  },
  plugins: [],
} satisfies Config;

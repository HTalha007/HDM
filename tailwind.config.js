/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        'bg-deep': '#0D0D0F',
        'bg-manor': '#141418',
        'surface-dark': '#1A1A1F',
        'surface-light': '#25252B',
        'border-subtle': '#2F2F35',
        'text-primary': '#F5F5F7',
        'text-secondary': '#A1A1A6',
        'text-muted': '#85858D',
        'text-on-accent': '#0D0D0F',
        'accent-warm': '#D4A84B',
        'accent-warm-hover': '#E5BC5A',
        'severity-light': '#8B9DC3',
        'severity-medium': '#C4A35A',
        'severity-heavy': '#8B4B4B',
        'ghost-white': '#E8E8F0',
        'success-lit': '#7CB87C',
        'hover-bg': '#2A2A30',
      },
      fontFamily: {
        display: ['Cinzel', 'Georgia', 'serif'],
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
    },
  },
  plugins: [],
};

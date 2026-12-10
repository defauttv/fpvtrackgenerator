/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        osd: {
          bg: '#05080c',
          panel: '#0b1118',
          card: '#101a24',
          border: '#1e3247',
          accent: '#22d3ee',
          green: '#4ade80',
          amber: '#fbbf24',
          red: '#f87171',
          dim: '#6b8ba4',
        },
      },
      fontFamily: {
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
    },
  },
  plugins: [],
}

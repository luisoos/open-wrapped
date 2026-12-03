/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: [
          'ui-rounded',
          'Hiragino Maru Gothic ProN',
          'Quicksand',
          'Avenir Next',
          'Segoe UI Variable Display',
          'Segoe UI',
          'system-ui',
          'sans-serif',
        ],
        sans: [
          'Inter var',
          'Inter',
          'Avenir Next',
          'Segoe UI Variable Text',
          'Segoe UI',
          'system-ui',
          'sans-serif',
        ],
        mono: ['SFMono-Regular', 'ui-monospace', 'Menlo', 'monospace'],
      },
    },
  },
  plugins: [],
};

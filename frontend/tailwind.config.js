/** The editor's blue pencil: blue means "you can act on this". Red, orange,
 *  amber and green only ever mean severity. Every Tailwind hue used in the app
 *  resolves to one of these scales, so pages cannot drift apart. */
const ink = { 50: '#F3F5F8', 100: '#E6EAF0', 200: '#D3DAE3', 300: '#BCC6D3', 400: '#A3AEBD', 500: '#8E9AAB', 600: '#5F6B7C', 700: '#3A4555', 800: '#2A3340', 900: '#1C222C', 950: '#14181F' }
const pencil = { 50: '#EFF5FF', 100: '#DCE9FF', 200: '#C2D9FF', 300: '#A9C9FF', 400: '#8CB8FF', 500: '#6BA1F5', 600: '#2F62B5', 700: '#274F93', 800: '#203F73', 900: '#1B3257', 950: '#142440' }
const red = { 50: '#FFF1EF', 100: '#FFE0DD', 200: '#FFC9C4', 300: '#FFA79F', 400: '#FF8A80', 500: '#F0685E', 600: '#B3383A', 700: '#942D30', 800: '#75262A', 900: '#5A2225', 950: '#3A1A1D' }
const orange = { 50: '#FFF4EA', 100: '#FFE6D0', 200: '#FFD5B3', 300: '#FFC193', 400: '#FFA869', 500: '#EE8D4A', 600: '#9A4F14', 700: '#7E4111', 800: '#683710', 900: '#55300F', 950: '#35200E' }
const amber = { 50: '#FFF9EA', 100: '#FDEFCB', 200: '#F8DFA8', 300: '#F5D082', 400: '#F0BE5C', 500: '#DDA63C', 600: '#86600D', 700: '#6E4F0D', 800: '#5C430E', 900: '#4C390F', 950: '#31260E' }
const green = { 50: '#EEF9F3', 100: '#DAF1E4', 200: '#BFE5CF', 300: '#9DD6B6', 400: '#7CC9A2', 500: '#55B083', 600: '#1F7A55', 700: '#1B6446', 800: '#18503A', 900: '#163F2F', 950: '#122A21' }

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Schibsted Grotesk"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      fontWeight: { black: '700', extrabold: '700' },
      borderRadius: { xl: '10px', '2xl': '12px', '3xl': '12px' },
      colors: {
        gray: ink, neutral: ink, slate: ink,
        primary: pencil, indigo: pencil, blue: pencil, violet: pencil, purple: pencil, cyan: pencil, teal: pencil, sky: pencil, fuchsia: pencil, pink: pencil,
        red, rose: red, orange, amber, yellow: amber, emerald: green, green,
      },
    },
  },
  plugins: [],
}

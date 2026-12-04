/** @type {import('tailwindcss').Config} */
// "Obsidian & Champagne" design system, shared with the other portfolio builds.
// The app always renders in `dark`; `slate` is remapped to a warm obsidian→ivory ramp and
// `teal` (the old brand colour) to champagne gold, so every existing utility picks up the palette.
// AQI category colours (emerald/amber/orange/red/purple/rose) are a health scale and stay untouched.
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        slate: {
          50: '#F6F3EC',
          100: '#ECE8DE',
          200: '#D9D4C8',
          300: '#BDB8AC',
          400: '#A29E95',
          500: '#7E7A72',
          600: '#5C5A55',
          700: '#36373D',
          800: '#26272D',
          900: '#15161B',
          950: '#0A0B0E',
        },
        teal: {
          50: '#FDFAF2',
          100: '#FBF6EA',
          200: '#F5EBD0',
          300: '#EBD9A8',
          400: '#E3C98B',
          500: '#D6B670',
          600: '#C29B50',
          700: '#A07D37',
          800: '#5A4419',
          900: '#3A2C10',
          950: '#1F1A10',
        },
        aqi: {
          good: '#10B981',       // Emerald 500
          moderate: '#F59E0B',   // Amber 500
          unhealthySensitive: '#F97316', // Orange 500
          unhealthy: '#EF4444',  // Red 500
          veryUnhealthy: '#8B5CF6', // Purple 500
          hazardous: '#881337',  // Rose 900
        }
      },
      fontFamily: {
        sans: ['Inter', '"Noto Sans Devanagari"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        // Instrument Serif has no Devanagari; Tiro Devanagari Hindi is a matching serif for Hindi.
        display: ['"Instrument Serif"', '"Tiro Devanagari Hindi"', 'Georgia', 'serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
}

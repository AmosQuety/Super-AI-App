/** @type {import('tailwindcss').Config} */

// The values come from libs/theme.ts, which sets these variables for the active theme.
const themed = (name) => `rgb(var(--color-${name}) / <alpha-value>)`;

module.exports = {
  content: ['./app/**/*.{js,ts,tsx}', './components/**/*.{js,ts,tsx}'],

  presets: [require('nativewind/preset')],
  // The app chooses the theme itself instead of following the phone.
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#f0f9ff',
          500: '#3b82f6',
          600: '#2563eb',
        },
        page: themed('page'),
        surface: themed('surface'),
        raised: themed('raised'),
        field: themed('field'),
        edge: themed('edge'),
        ink: {
          DEFAULT: themed('ink'),
          muted: themed('ink-muted'),
          subtle: themed('ink-subtle'),
        },
        accent: themed('accent'),
        action: themed('action'),
        info: themed('info'),
        success: themed('success'),
        danger: themed('danger'),
        'tint-pink': themed('pink'),
        'tint-amber': themed('amber'),
      },
    },
  },
  plugins: [],
};

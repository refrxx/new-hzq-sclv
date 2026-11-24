/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './*.html',
    './*.js',
    './api/**/*.js',
    '!./backup/**',
    '!./node_modules/**',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          blue: '#1A5FB4',
          gold: '#ffc107',
        },
      },
      fontFamily: {
        display: ['Parkinsans', 'sans-serif'],
        sans: ['DM Sans', 'sans-serif'],
        amiri: ['Amiri', 'serif'],
      },
      borderRadius: {
        DEFAULT: '2px',
        md: '2px',
        lg: '4px',
        xl: '5px',
        '2xl': '6px',
        '3xl': '8px',
        '32': '10px',
        '40': '12px',
      },
    },
  },
  plugins: [],
};

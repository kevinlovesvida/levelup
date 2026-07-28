/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: 'var(--ink)',
        paper: 'var(--paper)',
        card: 'var(--card)',
        muted: 'var(--muted)',
        'muted-soft': 'var(--muted-soft)',
        hairline: 'var(--hairline)',
        'hairline-strong': 'var(--hairline-strong)',
        ember: 'var(--ember)',
        'ember-lift': 'var(--ember-lift)',
        'ember-deep': 'var(--ember-deep)',
        'ember-tint': 'var(--ember-tint)',
        'ember-text': 'var(--ember-text)',
        'ember-track': 'var(--ember-track)',
        danger: 'var(--danger)',
        'danger-tint': 'var(--danger-tint)',
        'danger-text': 'var(--danger-text)',
      },
      fontFamily: {
        grotesk: ['"Space Grotesk"', 'sans-serif'],
        inter: ['Inter', 'sans-serif'],
      },
    },
  },
  plugins: [],
}

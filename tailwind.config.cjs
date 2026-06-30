/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#0E0F13',
        card: '#171A21',
        'card-2': '#1F232C',
        primary: '#FF9F43',
        danger: '#FF4D4D',
        safe: '#42D392',
        god: '#A78BFA',
        ink: '#F4F4F5',
        muted: '#8B8F9A',
        line: '#262A33',
      },
      fontFamily: {
        sans: [
          'system-ui',
          '-apple-system',
          'Segoe UI',
          'Roboto',
          'Noto Sans TC',
          'PingFang TC',
          'Microsoft JhengHei',
          'sans-serif',
        ],
      },
      boxShadow: {
        glow: '0 0 0 2px rgba(255,159,67,0.55), 0 0 22px rgba(255,159,67,0.25)',
        'glow-danger': '0 0 0 2px rgba(255,77,77,0.6), 0 0 22px rgba(255,77,77,0.25)',
        'glow-safe': '0 0 0 2px rgba(66,211,146,0.55), 0 0 18px rgba(66,211,146,0.2)',
        card: '0 6px 20px rgba(0,0,0,0.35)',
      },
      borderRadius: {
        xl2: '1.25rem',
      },
    },
  },
  plugins: [],
}

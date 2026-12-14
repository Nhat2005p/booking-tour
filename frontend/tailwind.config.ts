import type { Config } from 'tailwindcss';

/* Tailwind v3. Mọi màu trỏ về biến trong tokens.css, nên sửa màu chỉ cần sửa 1 chỗ.
   Lưu ý: dùng var() nên không dùng được opacity modifier kiểu bg-navy/50.
   Cần nền mờ thì dùng token --overlay hoặc thêm token mới. */
const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: { 900: 'var(--navy-900)', 700: 'var(--navy-700)', 100: 'var(--navy-100)' },
        gold: {
          500: 'var(--gold-500)',
          600: 'var(--gold-600)',
          100: 'var(--gold-100)',
          700: 'var(--gold-700)',
          star: 'var(--gold-star)',
        },
        teal: { 500: 'var(--teal-500)', 100: 'var(--teal-100)', 800: 'var(--teal-800)' },
        green: { 100: 'var(--green-100)', 800: 'var(--green-800)' },
        red: { 600: 'var(--red-600)', 100: 'var(--red-100)', 800: 'var(--red-800)' },
        stone: { 100: 'var(--stone-100)', 800: 'var(--stone-800)' },
        ivory: 'var(--ivory)',
        border: 'var(--border)',
        body: 'var(--text-body)',
        muted: 'var(--text-muted)',
      },
      fontFamily: {
        heading: ['var(--font-heading)'],
        body: ['var(--font-body)'],
      },
      borderRadius: {
        sm: 'var(--radius-sm)',
        md: 'var(--radius-md)',
        lg: 'var(--radius-lg)',
        full: 'var(--radius-full)',
      },
      boxShadow: { popover: 'var(--shadow-popover)' },
    },
  },
  plugins: [],
};

export default config;


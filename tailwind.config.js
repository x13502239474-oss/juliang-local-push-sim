/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eef4ff',
          100: '#dbe7ff',
          500: '#3370ff',
          600: '#245bdb',
          700: '#1c47b0',
        },
        ink: {
          900: '#1f2329',
          700: '#373c43',
          500: '#646a73',
          400: '#8f959e',
        },
        line: '#e5e6eb',
        canvas: '#f5f6f7',
      },
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', 'PingFang SC', 'Microsoft YaHei', 'Helvetica Neue', 'Arial', 'sans-serif'],
      },
      boxShadow: {
        panel: '0 1px 3px rgba(31,35,41,0.04), 0 1px 2px rgba(31,35,41,0.03)',
        pop: '0 8px 28px rgba(31,35,41,0.14)',
      },
    },
  },
  plugins: [],
}

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    screens: { md: '600px', lg: '1024px', xl: '1280px' },
    fontSize: {
      xs: ['12px', '16px'],
      sm: ['14px', '20px'],
      base: ['16px', '24px'],
      lg: ['20px', '28px'],
      xl: ['28px', '34px'],
      '2xl': ['40px', '44px'],
    },
    extend: {
      colors: {
        preto: 'var(--preto)',
        carbono: 'var(--carbono)',
        'carbono-2': 'var(--carbono-2)',
        grafite: 'var(--grafite)',
        ciano: 'var(--ciano)',
        'ciano-brilho': 'var(--ciano-brilho)',
        texto: 'var(--texto)',
        'texto-2': 'var(--texto-2)',
        'led-apagado': 'var(--led-apagado)',
        pico: 'var(--pico)',
      },
      fontFamily: {
        display: ['Anton', 'Impact', 'sans-serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['"Share Tech Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        glow: '0 0 24px var(--ciano-glow)',
        fisico: 'inset 0 1px 0 rgba(255,255,255,0.08), inset 0 -2px 4px rgba(0,0,0,0.5), 0 2px 6px rgba(0,0,0,0.5)',
        afundado: 'inset 0 2px 6px rgba(0,0,0,0.7), inset 0 -1px 0 rgba(255,255,255,0.04)',
      },
    },
  },
  plugins: [],
};

/**
 * Build-time Tailwind (v3). Until Dec 2026 the app loaded Tailwind at runtime
 * from cdn.tailwindcss.com with this same config inlined in index.html; if
 * that host was slow or blocked the whole app rendered unstyled.
 *
 * The theme below is the former inline config, unchanged.
 *
 * `content` must cover every file that contains class names. The build only
 * emits classes it can find written out in these files — a class assembled at
 * runtime (e.g. `bg-${color}`) will NOT be generated. Write class names in
 * full.
 *
 * No plugins: the CDN build loaded none, so `prose` (typography) classes in
 * the components have never had any effect. Adding the plugin would change
 * how wiki pages look.
 */
/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './contexts/**/*.{ts,tsx}',
    './hooks/**/*.{ts,tsx}',
    './services/**/*.{ts,tsx}',
    './types/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
        serif: ['"Noto Serif Ethiopic"', 'serif'],
        garamond: ['"EB Garamond"', 'serif'],
        ethiopic: ['"Noto Serif Ethiopic"', 'serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      spacing: {
        'safe': 'env(safe-area-inset-bottom)',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        zoomIn: {
          '0%': { opacity: '0', transform: 'scale(0.95)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        slideInRight: {
          '0%': { transform: 'translateX(100%)' },
          '100%': { transform: 'translateX(0)' },
        },
        slideInBottom: {
          '0%': { transform: 'translateY(20px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        slideInTop: {
          '0%': { transform: 'translateY(-20px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        spinSlow: {
          '0%': { transform: 'rotate(0deg)' },
          '100%': { transform: 'rotate(360deg)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-5px)' },
        }
      },
      animation: {
        'fade-in': 'fadeIn 0.4s ease-out',
        'zoom-in-95': 'zoomIn 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
        'slide-in-from-right': 'slideInRight 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
        'slide-in-from-bottom-2': 'slideInBottom 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
        'slide-in-from-bottom-5': 'slideInBottom 0.6s cubic-bezier(0.16, 1, 0.3, 1)',
        'slide-in-from-top-2': 'slideInTop 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
        'spin-slow': 'spinSlow 60s linear infinite',
        'float': 'float 3s ease-in-out infinite',
      },
      colors: {
        /* Manuscript Modern palette */
        parchment: {
          DEFAULT: '#F4EEDD',
          light: '#FAF5E7',
          dark: '#ECE3C8',
        },
        ink: {
          DEFAULT: '#1F1B14',
          mid: '#4F4738',
          soft: '#847B68',
        },
        oxblood: {
          DEFAULT: '#7A2522',
          light: '#9A3532',
        },
        ochre: {
          DEFAULT: '#B68530',
          light: '#D4A040',
        },
        rule: '#D9CFB5',
      },
      boxShadow: {
        'glass': '0 8px 32px 0 rgba(31, 38, 135, 0.07)',
        'glow': '0 0 15px rgba(212, 175, 55, 0.3)',
        'premium': '0 20px 40px -10px rgba(0, 0, 0, 0.1)',
      },
      backgroundImage: {
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
      }
    }
  },
  plugins: [],
};

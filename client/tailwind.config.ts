import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        cream: {
          50: "var(--primitive-cream-50)",
          100: "var(--primitive-cream-100)",
          200: "var(--primitive-cream-200)",
          300: "var(--primitive-cream-300)",
        },
        forest: {
          100: "var(--primitive-forest-100)",
          700: "var(--primitive-forest-700)",
          800: "var(--primitive-forest-800)",
          900: "var(--primitive-forest-900)",
          950: "var(--primitive-forest-950)",
        },
        terracotta: {
          100: "var(--primitive-amber-100)",
          600: "var(--primitive-amber-600)",
          700: "var(--primitive-amber-700)",
        },
        ink: {
          400: "var(--primitive-ink-400)",
          600: "var(--primitive-ink-600)",
          900: "var(--primitive-ink-900)",
        },
      },
      fontFamily: {
        display: ['"Lora"', "Georgia", "serif"],
        sans: ['"Be Vietnam Pro"', "system-ui", "-apple-system", "sans-serif"],
      },
      boxShadow: {
        editorial: "0 10px 30px -12px rgba(27, 67, 50, 0.10)",
        "editorial-lg": "0 22px 50px -18px rgba(27, 67, 50, 0.16)",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(14px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "fade-up": "fade-up 0.55s cubic-bezier(0.22, 1, 0.36, 1) forwards",
      },
    },
  },
  plugins: [],
};

export default config;

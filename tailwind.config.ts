import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        pine: {
          950: "#0B1F1A",
          900: "#10261F",
          800: "#16342B",
          700: "#1F4639",
          600: "#2A5A4A",
          100: "#E8EFE9",
        },
        brass: {
          300: "#E3C566",
          400: "#D4AF37",
          500: "#B8912E",
          600: "#96761F",
        },
        cream: "#FAF8F3",
      },
      fontFamily: {
        display: ["var(--font-display)", "Space Grotesk", "system-ui", "sans-serif"],
        sans: ["var(--font-sans)", "Inter", "system-ui", "-apple-system", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(11,31,26,.06), 0 8px 24px -12px rgba(11,31,26,.25)",
      },
    },
  },
  plugins: [],
} satisfies Config;

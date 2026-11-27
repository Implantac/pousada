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
        paper: "#F6F8F7",
        ink: "#16211C",
        muted: "#5B6B62",
        line: "#E4E9E6",
      },
      fontFamily: {
        display: ["var(--font-display)", "Space Grotesk", "system-ui", "sans-serif"],
        sans: ["var(--font-sans)", "Inter", "system-ui", "-apple-system", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(17,24,20,.05), 0 1px 3px rgba(17,24,20,.04)",
      },
    },
  },
  plugins: [],
} satisfies Config;

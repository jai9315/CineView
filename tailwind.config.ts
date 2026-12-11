import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/app/**/*.{ts,tsx}",
    "./src/components/**/*.{ts,tsx}",
    "./src/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        cinema: {
          bg: "#070a12",
          panel: "#0c111d",
          panel2: "#111827",
          border: "#1f2937",
          accent: "#38bdf8",
          gold: "#fbbf24",
          muted: "#64748b",
        },
      },
      fontFamily: {
        sans: ["ui-sans-serif", "system-ui", "Segoe UI", "Roboto", "Arial", "sans-serif"],
      },
      boxShadow: {
        glow: "0 0 24px rgba(56,189,248,0.25)",
        gold: "0 0 18px rgba(251,191,36,0.5)",
      },
    },
  },
  plugins: [],
};

export default config;

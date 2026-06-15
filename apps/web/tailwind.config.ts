import type { Config } from "tailwindcss";

// RankNorth design system — Bloomberg Terminal × Linear.app, premium dark UI.
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "#0A0A0F",
        surface: "#111118",
        border: "#1E1E2E",
        primary: {
          DEFAULT: "#3B82F6",
          hover: "#2563EB",
        },
        success: "#10B981",
        danger: "#EF4444",
        warning: "#F59E0B",
        text: {
          1: "#F1F5F9",
          2: "#94A3B8",
        },
      },
      fontFamily: {
        display: ["Inter", "sans-serif"],
        mono: ["JetBrains Mono", "monospace"],
      },
      backdropBlur: {
        xs: "2px",
      },
    },
  },
  plugins: [],
} satisfies Config;

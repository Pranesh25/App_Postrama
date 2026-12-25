/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{ts,tsx}", "./src/**/*.{ts,tsx}"],
  presets: [require("nativewind/preset")],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        // Postrama visual tokens ported from twttr-clone-central/src/index.css
        background: {
          DEFAULT: "#ffffff",
          dark: "#000000",
        },
        foreground: {
          DEFAULT: "#020817",
          dark: "#ffffff",
        },
        card: {
          DEFAULT: "#ffffff",
          dark: "#0d0d0d",
        },
        primary: {
          DEFAULT: "#fa8231", // hsl(24 95% 60%)
          foreground: "#ffffff",
        },
        secondary: {
          DEFAULT: "#f1f5f9",
          dark: "#1a1a1a",
          foreground: "#0f172a",
        },
        muted: {
          DEFAULT: "#f1f5f9",
          dark: "#1a1a1a",
          foreground: "#64748b",
          "foreground-dark": "#a6a6a6",
        },
        destructive: {
          DEFAULT: "#ef4444",
          foreground: "#f8fafc",
        },
        warning: {
          DEFAULT: "#f59e0b",
          foreground: "#ffffff",
        },
        border: {
          DEFAULT: "#e2e8f0",
          dark: "#262626",
        },
        // Featured Threads gold accent from .featured-threads in src/index.css
        featured: {
          bg: "#0d0d0d",
          fg: "#e8dec8",
          gold: "#c8a34b",
          muted: "#1f1f1f",
          border: "#3d3420",
        },
      },
    },
  },
  plugins: [],
};

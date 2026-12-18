const { COLORS, GRADIENT } = require("./lib/diagnostico/palette");

/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ["class"],
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    container: {
      center: "true",
      padding: "15px",
    },
    screens: {
      sm: "640px",
      md: "768px",
      lg: "1024px",
      xl: "1200px",
    },
    fontFamily: {
      primary: "var(--font-bebas)",
      secondary: "var(--font-inter)",
    },
    extend: {
      colors: {
        primary: "#10151f",
        secondary: "#475467",
        accent: {
          DEFAULT: "#937dad",
          hover: "#937dad",
        },
        // Diagnosis palette (single source: lib/diagnostico/palette.js). The three tokens above belong to the site.
        action: { DEFAULT: COLORS.action, hover: COLORS.actionHover },
        decoration: COLORS.decoration,
        ink: COLORS.ink,
        muted: COLORS.muted,
        plum: COLORS.plum,
        soft: COLORS.soft,
        blush: COLORS.blush,
      },
      backgroundImage: {
        "plum-gradient": GRADIENT.css,
      },
      boxShadow: {
        custom: "0px 14px 54px rgba(0,0,0,0.1)",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};

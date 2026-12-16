/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        obsidian: "#05070B",
        velvet: "#0B0E17",
        champagne: "#D4AF37",
      },
      fontFamily: {
        display: ['"Cinzel"', '"Plus Jakarta Sans"', "serif"],
        sans: ['"Plus Jakarta Sans"', "system-ui", "-apple-system", "sans-serif"],
        heading: ['"Plus Jakarta Sans"', "system-ui", "sans-serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "SFMono-Regular", "monospace"],
      },
      keyframes: {
        auroraDrift: {
          "0%, 100%": { transform: "translate3d(0, 0, 0) scale(1)" },
          "50%": { transform: "translate3d(2%, -1.5%, 0) scale(1.04)" },
        },
        orbitSlow: {
          "0%": { transform: "rotate(0deg)" },
          "100%": { transform: "rotate(360deg)" },
        },
        orbitReverse: {
          "0%": { transform: "rotate(360deg)" },
          "100%": { transform: "rotate(0deg)" },
        },
        tickerSlide: {
          "0%": { transform: "translateX(0%)" },
          "100%": { transform: "translateX(-50%)" },
        },
        beamPulse: {
          "0%, 100%": { opacity: "0.45" },
          "50%": { opacity: "1" },
        },
      },
      animation: {
        aurora: "auroraDrift 18s ease-in-out infinite",
        orbitSlow: "orbitSlow 28s linear infinite",
        orbitReverse: "orbitReverse 20s linear infinite",
        ticker: "tickerSlide 26s linear infinite",
        beam: "beamPulse 2.4s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

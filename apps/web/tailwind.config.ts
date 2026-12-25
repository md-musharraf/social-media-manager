import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        rail: "#0f0f10",
        canvas: "#141415",
        card: "#19191b",
        raised: "#232325",
        line: "rgba(237, 237, 237, 0.08)",
        "line-strong": "rgba(237, 237, 237, 0.14)",
        ink: "#ededed",
        "ink-secondary": "#a1a1a6",
        "ink-muted": "#85858b",
        ambercue: "#d9922b",
        "ambercue-hover": "#c48120",
        ok: "#4cc38a",
        bad: "#e5484d",
      },
      fontFamily: {
        sans: ["var(--font-ibm-plex-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-ibm-plex-mono)", "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;

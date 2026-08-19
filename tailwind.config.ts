import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/features/**/*.{js,ts,jsx,tsx,mdx}"
  ],
  theme: {
    extend: {
      colors: {
        court: {
          black: "#0a0f14",
          panel: "#111923",
          line: "#253241",
          orange: "#f97316",
          blue: "#38bdf8",
          green: "#22c55e"
        }
      }
    }
  },
  plugins: []
};

export default config;

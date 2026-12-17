import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: "#17202A",
        rust: "#B7410E",
        gold: "#F2B705",
        sand: "#F4F3EE",
        line: "#E3E1D8",
        muted: "#5C6570",
        leaf: "#2E6B12",
      },
      fontFamily: {
        sans: ["'Inter Variable'", "system-ui", "sans-serif"],
        display: ["'Space Grotesk Variable'", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
export default config;

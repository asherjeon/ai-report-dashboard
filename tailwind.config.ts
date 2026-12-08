import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Arial", "Apple SD Gothic Neo", "Malgun Gothic", "sans-serif"]
      }
    }
  },
  plugins: []
};
export default config;

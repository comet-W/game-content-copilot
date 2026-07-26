import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        xhs: "#FF2442",
        weibo: "#E6162D",
        bili: "#00A1D6",
        douyin: "#000000",
        shipinhao: "#07C160",
      },
    },
  },
  plugins: [],
};
export default config;

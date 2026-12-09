import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "hsl(var(--brand-50) / <alpha-value>)",
          100: "hsl(var(--brand-100) / <alpha-value>)",
          200: "hsl(var(--brand-200) / <alpha-value>)",
          300: "hsl(var(--brand-300) / <alpha-value>)",
          400: "hsl(var(--brand-400) / <alpha-value>)",
          500: "hsl(var(--brand-500) / <alpha-value>)",
          600: "hsl(var(--brand-600) / <alpha-value>)",
          700: "hsl(var(--brand-700) / <alpha-value>)",
          800: "hsl(var(--brand-800) / <alpha-value>)",
          900: "hsl(var(--brand-900) / <alpha-value>)",
          950: "hsl(var(--brand-950) / <alpha-value>)",
        },
        aqua: {
          50: "hsl(var(--aqua-50) / <alpha-value>)",
          100: "hsl(var(--aqua-100) / <alpha-value>)",
          200: "hsl(var(--aqua-200) / <alpha-value>)",
          300: "hsl(var(--aqua-300) / <alpha-value>)",
          400: "hsl(var(--aqua-400) / <alpha-value>)",
          500: "hsl(var(--aqua-500) / <alpha-value>)",
          600: "hsl(var(--aqua-600) / <alpha-value>)",
          700: "hsl(var(--aqua-700) / <alpha-value>)",
          800: "hsl(var(--aqua-800) / <alpha-value>)",
          900: "hsl(var(--aqua-900) / <alpha-value>)",
          950: "hsl(var(--aqua-950) / <alpha-value>)",
        },
        warm: {
          50: "hsl(var(--warm-50) / <alpha-value>)",
          100: "hsl(var(--warm-100) / <alpha-value>)",
          200: "hsl(var(--warm-200) / <alpha-value>)",
          300: "hsl(var(--warm-300) / <alpha-value>)",
          400: "hsl(var(--warm-400) / <alpha-value>)",
          500: "hsl(var(--warm-500) / <alpha-value>)",
          600: "hsl(var(--warm-600) / <alpha-value>)",
          700: "hsl(var(--warm-700) / <alpha-value>)",
        },
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
    },
  },
  plugins: [],
};

export default config;

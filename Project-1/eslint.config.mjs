import nextPlugin from "@next/eslint-plugin-next";
import tsPlugin from "@typescript-eslint/eslint-plugin";
import tsParser from "@typescript-eslint/parser";

export default [
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      "dist/**",
      "tests/**",
      "scripts/**",
      "public/**",
      "*.config.*",
    ],
  },
  {
    files: ["**/*.{js,jsx,mjs,ts,tsx}"],
    ...nextPlugin.configs["core-web-vitals"],
    plugins: {
      ...nextPlugin.configs["core-web-vitals"].plugins,
      "@typescript-eslint": tsPlugin,
    },
    languageOptions: {
      parser: tsParser,
      parserOptions: {
        ecmaVersion: "latest",
        sourceType: "module",
        ecmaFeatures: { jsx: true },
      },
    },
    rules: {
      ...nextPlugin.configs["core-web-vitals"].rules,
      "@typescript-eslint/no-explicit-any": "error",
    },
  },
];

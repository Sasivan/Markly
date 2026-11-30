import nextPlugin from "@next/eslint-plugin-next";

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
  nextPlugin.configs["core-web-vitals"],
];

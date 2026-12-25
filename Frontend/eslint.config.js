import js from "@eslint/js";
import globals from "globals";

export default [
  {
    ignores: [
      "dist/**",
      "coverage/**",
      "node_modules/**",
      "public/mockServiceWorker.js",
    ],
  },
  {
    files: ["**/*.{js,jsx}"],
    languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
  },
  {
    files: ["src/**/*.{js,jsx}", "e2e/**/*.{js,jsx}"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      parserOptions: { ecmaFeatures: { jsx: true } },
      globals: { ...globals.browser, ...globals.node },
    },
    rules: {
      ...js.configs.recommended.rules,
      // Existing production files contain known unused values; keep lint usable
      // for syntax and undefined-name errors without changing app code in Phase 0.
      "no-unused-vars": "off",
      "no-useless-assignment": "off",
    },
  },
];

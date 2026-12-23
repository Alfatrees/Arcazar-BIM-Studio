import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";
import { partsPlugin } from "./lint/parts.js";
import { tokensPlugin } from "./lint/tokens.js";

/** Every library sits behind our own module (engineering rules 3.3): only its wrapper imports it. */
const WRAPPED = [
  { name: "maplibre-gl", message: "Use src/map/: only the map wrapper imports MapLibre." },
  {
    name: "three",
    message: "Use src/viewport3d/ or src/concept-canvas/: only they import Three.js.",
  },
  { name: "idb", message: "Use src/state/: only the state link imports idb." },
];

/** The import rule for files that may import the libraries named in `allowed`. React may be imported anywhere. */
/** @param {string[]} allowed */
const restrict = (allowed) => {
  const rules = WRAPPED.filter((rule) => !allowed.includes(rule.name));
  return {
    "no-restricted-imports": [
      "error",
      {
        paths: rules,
        patterns: rules.map((rule) => ({ group: [`${rule.name}/*`], message: rule.message })),
      },
    ],
  };
};

export default defineConfig(
  globalIgnores(["dist", "dist-dev", "src/wasm", "test-results", "playwright-report"]),
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
  },
  { files: ["**/*.{ts,tsx,js}"], rules: restrict([]) },
  { files: ["src/map/**"], rules: restrict(["maplibre-gl"]) },
  { files: ["src/viewport3d/**", "src/concept-canvas/**"], rules: restrict(["three"]) },
  { files: ["src/state/**"], rules: restrict(["idb"]) },
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/**/*.test.ts"],
    plugins: { tokens: tokensPlugin },
    rules: { "tokens/no-literal-style": "error" },
  },
  {
    files: ["src/**/*.tsx"],
    ignores: ["src/design/**"],
    plugins: { parts: partsPlugin },
    rules: { "parts/no-raw-control": "error" },
  },
);

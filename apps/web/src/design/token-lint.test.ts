/**
 * B0.5 check V13, first part: the lint that keeps components on design tokens (R15).
 * Each case plants one literal value and expects the lint to name it.
 */
import { Linter } from "eslint";
import tseslint from "typescript-eslint";
import { describe, expect, test } from "vitest";
import { cssFindings, tokensPlugin } from "../../lint/tokens.js";

describe("the token lint for style sheets", () => {
  test("a style sheet that uses tokens only passes", () => {
    const css = ".panel { padding: var(--space-2); color: var(--text); width: 100%; flex: 1; }";
    expect(cssFindings(css)).toEqual([]);
  });

  test.each([
    ["a hex colour", ".a { color: #3ccb8f; }"],
    ["an rgb colour", ".a { background: rgba(0, 0, 0, 0.5); }"],
    ["a size in pixels", ".a { height: 28px; }"],
    ["a spacing in rem", ".a { margin: 0.5rem; }"],
  ])("%s is found", (_, css) => {
    expect(cssFindings(css)).toHaveLength(1);
  });
});

describe("the token lint for components", () => {
  const linter = new Linter({ configType: "flat" });
  const lint = (code: string) =>
    linter.verify(
      code,
      [
        {
          files: ["**/*.tsx"],
          languageOptions: {
            parser: tseslint.parser,
            parserOptions: { ecmaFeatures: { jsx: true } },
          },
          plugins: { tokens: tokensPlugin },
          rules: { "tokens/no-literal-style": "error" },
        },
      ],
      "component.tsx",
    );

  test("a component using tokens passes", () => {
    const code =
      'export const A = () => <div className="panel" style={{ width: size, gap: "var(--space-1)" }} />;';
    expect(lint(code)).toEqual([]);
  });

  test.each([
    ["a colour", 'const c = "#1A7F56";'],
    ["a colour function", 'const c = "rgb(1, 2, 3)";'],
    ["a size in pixels", 'export const A = () => <div style={{ height: "28px" }} />;'],
    ["a bare number in a style", "export const A = () => <div style={{ padding: 8 }} />;"],
  ])("%s is found", (_, code) => {
    expect(lint(code)).toHaveLength(1);
  });
});

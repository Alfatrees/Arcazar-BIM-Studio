/** B0.23 check V11, first part: a screen that writes its own control is refused (R11). */
import { Linter } from "eslint";
import tseslint from "typescript-eslint";
import { describe, expect, test } from "vitest";
import { partsPlugin } from "../../lint/parts.js";

describe("the parts lint", () => {
  const lint = (code: string) =>
    new Linter({ configType: "flat" }).verify(
      code,
      [
        {
          files: ["**/*.tsx"],
          languageOptions: {
            parser: tseslint.parser,
            parserOptions: { ecmaFeatures: { jsx: true } },
          },
          plugins: { parts: partsPlugin },
          rules: { "parts/no-raw-control": "error" },
        },
      ],
      "screen.tsx",
    );

  test("a screen made of the parts passes", () => {
    const code =
      'const A = () => <Notice role="alert"><Button>Keep</Button><div role="group" /></Notice>;';
    expect(lint(code)).toEqual([]);
  });

  test.each([
    "<button>Keep</button>",
    '<input type="checkbox" />',
    "<select />",
    "<textarea />",
    "<table />",
    "<dialog />",
    '<div role="dialog" />',
    '<div role="alertdialog" />',
    '<p role="alert">No</p>',
    '<p role="status">Done</p>',
  ])("%s is found", (part) => {
    expect(lint(`const A = () => ${part};`)).toHaveLength(1);
  });
});

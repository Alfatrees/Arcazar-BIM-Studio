/**
 * The token lint (B0.5 R15, check V13): components use design tokens only.
 *
 * - `cssFindings` checks a style sheet: no literal colour and no length in px, rem, em, vh or vw.
 *   Only `src/design/tokens.css` may hold them; `check-css.js` runs this over every other sheet.
 * - `tokensPlugin` is an ESLint rule for TypeScript and TSX: no colour or length written in a
 *   string, and no bare number in a `style` attribute (React would read it as pixels).
 */

const COLOUR = /#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{1,5})?\b|\b(?:rgba?|hsla?)\(/;
const LENGTH = /(?<![\w-])\d*\.?\d+(?:px|rem|em|vh|vw)\b/;

/**
 * The literal values in a style sheet, one finding per value.
 * @param {string} css
 * @returns {string[]}
 */
export function cssFindings(css) {
  /** @type {string[]} */
  const findings = [];
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const all = new RegExp(`${COLOUR.source}|${LENGTH.source}`, "g");
  text.split("\n").forEach((line, i) => {
    for (const match of line.matchAll(all)) {
      findings.push(`line ${String(i + 1)}: literal value "${match[0]}"; use a token`);
    }
  });
  return findings;
}

/** @type {import("eslint").Rule.RuleModule} */
const noLiteralStyle = {
  meta: {
    type: "problem",
    docs: { description: "Components use design tokens only, never literal colours or sizes" },
    messages: {
      colour: "Literal colour '{{value}}': use a colour token from src/design/tokens.css.",
      length: "Literal size '{{value}}': use a size or spacing token from src/design/tokens.css.",
      number: "Bare number in a style: use a token, or a value computed from state.",
    },
    schema: [],
  },
  create(context) {
    return {
      Literal(node) {
        if (typeof node.value === "string") {
          const colour = COLOUR.exec(node.value);
          if (colour) {
            context.report({ node, messageId: "colour", data: { value: node.value } });
            return;
          }
          const length = LENGTH.exec(node.value);
          if (length) context.report({ node, messageId: "length", data: { value: length[0] } });
        }
      },
      /** @param {import("eslint").Rule.Node & { value: unknown }} node */
      "JSXAttribute[name.name='style'] Property > Literal"(node) {
        if (typeof node.value === "number" && node.value !== 0) {
          context.report({ node, messageId: "number" });
        }
      },
    };
  },
};

export const tokensPlugin = { rules: { "no-literal-style": noLiteralStyle } };

/**
 * B0.24 R10 (V7, D-210): no filler and no word "block" in anything the screens can say. Read from
 * the source, so that a message nobody meets in a browser test is read as well.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import ts from "typescript";
import { expect, test } from "vitest";

const SRC = import.meta.dirname;
const files = readdirSync(SRC, { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile() && /\.tsx?$/.test(f.name) && !/\.test\.|\.d\.ts$/.test(f.name))
  .map((f) => join(f.parentPath, f.name))
  .filter((f) => !/[\\/](generated|wasm)[\\/]/.test(f));

/** The words a file can put on the screen: the text between tags, and each string that reads as
 * words: it has a space, or opens with a capital and goes on in small letters. */
function sayings(path: string): string[] {
  const source = ts.createSourceFile(
    path,
    readFileSync(path, "utf8"),
    ts.ScriptTarget.Latest,
    true,
  );
  const found: string[] = [];
  const see = (node: ts.Node): void => {
    if (ts.isImportDeclaration(node) || ts.isTypeNode(node)) return;
    if (ts.isJsxText(node)) found.push(node.text);
    else if (
      ts.isStringLiteralLike(node) ||
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddleOrTemplateTail(node)
    ) {
      // A class name, a style and a selector are read by the browser, not by a person.
      const code =
        ts.isJsxAttribute(node.parent) &&
        /^(className|style|d|control)$/.test(node.parent.name.getText());
      if (!code && (/\s/.test(node.text.trim()) || /^[A-Z][a-z]+$/.test(node.text)))
        found.push(node.text);
    }
    node.forEachChild(see);
  };
  see(source);
  return found.map((s) => s.replace(/\s+/g, " ").trim()).filter((s) => /[A-Za-z]/.test(s));
}

test("no filler and no word block in what the screens can say", () => {
  const all = files.flatMap((f) => sayings(f).map((s) => [relative(SRC, f), s] as const));
  expect(all.length).toBeGreaterThan(1500);
  // A title block is the ordinary name of the box on a drawing sheet (D-210). "Block" alone is the
  // plan's name of one command in the list; a person reads its label, "Element".
  const wrong = all.filter(
    ([f, s]) =>
      !(f.endsWith("commands.ts") && s === "Block") &&
      /\b(lorem|ipsum|todo|fixme|tbd|xxx|dummy|placeholder|blocks?)\b/i.test(
        s.replace(/title blocks?/gi, ""),
      ),
  );
  expect(wrong).toEqual([]);
});

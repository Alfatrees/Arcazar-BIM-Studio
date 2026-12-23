/**
 * The parts lint (B0.23 R11, check V11): every control, table, dialog and message on a screen
 * comes from `src/design/`. Only that folder may write the page's own elements.
 */

const RAW = new Set(["button", "input", "select", "textarea", "table", "dialog"]);
const ROLES = new Set(["dialog", "alertdialog", "alert", "status"]);

/** @type {import("eslint").Rule.RuleModule} */
const noRawControl = {
  meta: {
    type: "problem",
    docs: { description: "Screens use the parts of src/design/, never the page's own controls" },
    messages: {
      raw: "Raw <{{name}}>: use a part of src/design/ (controls.tsx, parts.tsx).",
      role: "Role '{{name}}' written by hand: use Notice, Question or Popup of src/design/parts.tsx.",
    },
    schema: [],
  },
  create(context) {
    return {
      /** @param {import("eslint").Rule.Node & { name: { name: unknown } }} node */
      JSXOpeningElement(node) {
        const name = node.name.name;
        if (typeof name === "string" && RAW.has(name))
          context.report({ node, messageId: "raw", data: { name } });
      },
      /** @param {import("eslint").Rule.Node & { value: { value?: unknown } | null, parent: { name: { name: unknown } } }} node */
      "JSXAttribute[name.name='role']"(node) {
        const role = node.value?.value;
        const on = node.parent.name.name;
        // A part of ours takes the role as its own property.
        const own = typeof on === "string" && /^[a-z]/.test(on);
        if (own && typeof role === "string" && ROLES.has(role))
          context.report({ node, messageId: "role", data: { name: role } });
      },
    };
  },
};

export const partsPlugin = { rules: { "no-raw-control": noRawControl } };

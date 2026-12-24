// Builds the three prototypes into single files. Design only: nothing here ships.
//   npm i --prefix <folder> react@19.3.1 react-dom@19.3.1 three@0.187.0 zustand@5.1.0 esbuild geist
//   NODE_PATH=<folder>/node_modules node docs/design/explorations/src/build.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url)), mods = process.env.NODE_PATH, need = createRequire(join(mods, "x.js")), esbuild = need("esbuild");
const js = await esbuild.build({ entryPoints: [join(here, "main.jsx")], bundle: true, minify: true, write: false, format: "iife", target: "es2022", nodePaths: [mods], define: { "process.env.NODE_ENV": '"production"' }, legalComments: "none" });
const font = readFileSync(join(mods, "geist/dist/fonts/geist-sans/Geist-Variable.woff2")).toString("base64");
// Every size is written in px and becomes rem, so one number scales the whole interface.
const css = readFileSync(join(here, "style.css"), "utf8").replace(/(-?\d*\.?\d+)px/g, (t, n) => (Math.abs(n) <= 1 ? t : `${+(n / 16).toFixed(5)}rem`));
const all = { A: ["a-bottom-band", "Arcazar A, bottom band", "Every tool stands in one band at the foot of the screen; its boxes open upward and fold back."], B: ["b-toolbar-sidebar", "Arcazar B, toolbar and sidebar", "Two slim rows at the top and one sidebar that slides out at the left."], C: ["c-model-first", "Arcazar C, model first", "Tools at the left hand, one line at the foot for asking, finding and setting values, and sizes written on the model."] };
for (const [k, [file, title, what]] of Object.entries(all)) {
  const html = `<!DOCTYPE html>\n<html lang="en" data-layout="${k}" data-theme="light">\n<head>\n<meta charset="utf-8">\n<title>${title}</title>\n<meta name="claude:search" content="A clickable design prototype of a building design (BIM) application with a sample apartment building in 3D and plan. ${what} Every size of the building is a parameter that can be typed, dragged or asked for.">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<!-- Built by docs/design/explorations/src/build.mjs. Contains React, Zustand and Three.js (MIT) and Geist Sans (OFL-1.1). -->\n<style>@font-face{font-family:Geist;src:url(data:font/woff2;base64,${font}) format("woff2");font-weight:100 900}\n${css}</style>\n</head>\n<body>\n<div id="root"></div>\n<script>${js.outputFiles[0].text.replace(/<\/script/g, "<\\/script")}</script>\n</body>\n</html>\n`;
  writeFileSync(join(here, "..", `${file}.html`), html); console.log(file, Math.round(html.length / 1024), "KB");
}

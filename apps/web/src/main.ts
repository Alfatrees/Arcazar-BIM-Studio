import { loadCore } from "./core.js";

const output = document.querySelector("#value");
if (output === null) {
  throw new Error("The page has no element with the id 'value'.");
}
const core = await loadCore();
output.textContent = String(core.helloValue());

import { loadCore } from "./core.js";

const output = document.querySelector("#value");
if (output === null) {
  throw new Error("The page has no element with the id 'value'.");
}
const core = await loadCore();
const project = core.openProject(
  JSON.stringify({
    project: "0193d000000070008000000000000001",
    option: "0193d000000070008000000000000002",
  }),
);
output.textContent = project.stateHash();

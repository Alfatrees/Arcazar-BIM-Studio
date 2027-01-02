// The start screen: asks for the folder at the first start, then shows what is being done.
"use strict";

const call = (name, values) => window.__TAURI_INTERNALS__.invoke(name, values);
const the = (id) => document.getElementById(id);

const WORDS = {
  making: "Making the folder for your projects. This happens once.",
  copying: "Copying your projects. The earlier folder stays as it is.",
  database: "Opening your projects.",
  tables: "Getting your projects ready for this version.",
  server: "Starting Arcazar.",
};

let asked = false;

function showFolder([folder, faults]) {
  document.querySelector("[data-folder]").textContent = folder;
  the("faults").replaceChildren(
    ...faults.map((fault) => {
      const line = document.createElement("li");
      line.textContent = fault;
      return line;
    }),
  );
  the("use").disabled = faults.length > 0;
  the("copy").disabled = faults.length > 0;
}

/** Lets the person choose, or only looks at the folder that is named. */
async function choose(folder) {
  the("choose").disabled = true;
  the("use").disabled = true;
  the("copy").disabled = true;
  try {
    showFolder(await call("choose_folder", { folder }));
  } catch {
    showFolder([
      document.querySelector("[data-folder]").textContent,
      ["Arcazar could not look at this folder. Choose another one."],
    ]);
  } finally {
    the("choose").disabled = false;
  }
}

function showPersons(persons) {
  the("names").replaceChildren(
    ...persons.map(({ user, name, projects }) => {
      const choice = document.createElement("button");
      choice.type = "button";
      choice.textContent = `${name}: ${projects} ${projects === 1 ? "project" : "projects"}`;
      choice.addEventListener("click", () => call("choose_person", { user }));
      return choice;
    }),
  );
}

function show({ step, message, folder, persons }) {
  if (step === "persons" && the("persons").hidden) showPersons(persons);
  the("persons").hidden = step !== "persons";
  the("ask").hidden = step !== "ask";
  the("failed").hidden = step !== "failed";
  the("doing").hidden = !(step in WORDS);
  if (step in WORDS && the("step").textContent !== WORDS[step]) {
    the("step").textContent = WORDS[step];
  }
  if (step === "failed" && the("message").textContent !== message) {
    the("message").textContent = message;
  }
  if (step === "ask" && !asked) {
    asked = true;
    document.querySelector("[data-folder]").textContent = folder;
    void choose(folder);
  }
}

the("choose").addEventListener("click", () => choose(null));
the("copy").addEventListener("click", () => call("copy_present"));
the("use").addEventListener("click", () => call("begin"));
the("again").addEventListener("click", () => call("begin"));
the("log").addEventListener("click", () => call("show_folder", { which: "logs" }));

const look = async () => show(await call("start_state"));
void look();
setInterval(look, 200);

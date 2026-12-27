import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import type { AgentCall } from "../state/server.js";
import { LogList } from "./Log.js";

const call: AgentCall = {
  run: "r",
  task: 1,
  title: "T",
  step: 1,
  call: 1,
  tool: "outside.weather.weather",
  state: "done",
  arguments: { place: "Lucknow" },
  sent: true,
  error: null,
  at: "2026-12-27T10:00:00Z",
};
const shown = (c: AgentCall) => renderToStaticMarkup(<LogList log={[c]} />);

test("the log shows what a tool server was sent, and what was kept back", () => {
  expect(shown(call)).toMatch(/Sent: .*Lucknow/s);
  expect(shown({ ...call, state: "refused", sent: false })).toMatch(/Not sent: .*Lucknow/s);
  // Our own tools send nothing anywhere.
  expect(shown({ ...call, tool: "option.check", sent: null })).not.toContain("Lucknow");
});

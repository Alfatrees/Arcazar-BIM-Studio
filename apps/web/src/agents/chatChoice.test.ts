import { expect, test } from "vitest";
import { FIRST_CHAT, readChatChoice } from "./chatChoice.js";

test("what was kept is read, and what is missing or damaged is as at first", () => {
  expect(readChatChoice(null)).toEqual(FIRST_CHAT);
  expect(readChatChoice("{half")).toEqual(FIRST_CHAT);
  expect(readChatChoice("7")).toEqual(FIRST_CHAT);
  expect(readChatChoice('{"send":"ctrl","text":"huge","notify":"yes","extra":1}')).toEqual({
    ...FIRST_CHAT,
    send: "ctrl",
  });
});

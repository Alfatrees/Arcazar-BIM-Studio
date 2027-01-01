import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  const l = L.left(page); await l.getByRole("button", { name: "Look now" }).click(); await wait(6000); say("LOOK:", (await text(l)).slice(0, 500));
  await l.getByRole("button", { name: /The plot boundary is not closed/ }).click(); await wait(900); say("DETAIL:", (await text(l)).slice(0, 1500)); say(await names(l)); await shot("67-issue-detail");
};

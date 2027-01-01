export default async ({ page, shot, text, wait, say }) => {
  await page.goto("http://localhost:4173/settings"); await wait(2500);
  await page.getByText("Models", { exact: true }).first().click(); await wait(1500);
  const p = page.getByText("The research of a bye-law also searches"); say(await p.count(), await p.first().innerText());
  await p.first().scrollIntoViewIfNeeded(); await shot("r1-models");
};

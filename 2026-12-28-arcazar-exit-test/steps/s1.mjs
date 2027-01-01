export default async ({ page, shot, text, wait, say }) => {
  await page.goto("http://localhost:4173/projects/02a5e815fd36418291f9e6f14e26d0d1"); await wait(9000);
  await shot("s1-other-project"); const t = await text("body"); say(t.slice(-900));
};

export default async ({ page, shot, text, names, wait, say }) => {
  const t0 = Date.now(); let last = ""; while (Date.now() - t0 < 1500000) { const s = await text('[data-panel="ai"]').catch(() => ""); if (s !== last) { last = s; say(Math.round((Date.now() - t0) / 1000) + " s", s.slice(180, 800)); } if (s && !/Working/.test(s.slice(0, 40))) break; await wait(5000); }
  say("END", (await names('[data-panel="ai"]')), "||", await text('[data-panel="ai"]')); await shot("45-run-ended");
};

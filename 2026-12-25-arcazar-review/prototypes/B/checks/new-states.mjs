// The judge's own probe (cut text, size, contrast, page scroll) on the two states these repairs added; page scroll on a phone too.
import {chromium,open} from '../../../study/judge/lib.mjs';import {probeFn} from '../../../study/judge/measure.mjs';
const b=await chromium.launch();const D=(g,s)=>g.locator(`[data-do="${s}"]:visible`).first().click();
for(const z of[[1440,900],[1024,768]])for(const t of['dark','light'])for(const s of['refused','stopped']){const g=await open(b,'B',z,t);
 if(s==='refused'){await g.locator('[data-id=e2]').first().click();const l=g.locator('#tag [data-k="t.w"]');await l.fill('25 6');await l.press('Enter')}else{await D(g,'chat');await D(g,'ask:rules');await D(g,'stop');await g.locator('#deckC [aria-label="Fold the chat"]').click()}
 await g.mouse.move(z[0]*.62,z[1]*.12);await g.waitForTimeout(400);const r=await g.evaluate(probeFn);console.log(z[0],t,s,JSON.stringify({cut:r.cut,small:r.small,contrast:r.contrast,out:r.out,covered:r.covered,scroll:r.scroll,errs:g.errs}));await g.context().close()}
const g=await open(b,'B',[390,844]);const q=()=>g.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight].join('x'));const a=await q();await g.keyboard.press('/');await g.waitForTimeout(300);console.log('phone 390x844, page is',a,'and with the chat key pressed',await q());await b.close();

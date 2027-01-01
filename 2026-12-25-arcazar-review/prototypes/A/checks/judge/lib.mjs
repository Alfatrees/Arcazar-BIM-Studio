import { createRequire } from 'module';
const req=createRequire('C:/Users/arpra/claude-api-apps/apps/Arcazar_BIM_App/apps/web/package.json');
let pw; for(const n of ['playwright','@playwright/test','playwright-core']){try{pw=req(n);break}catch{}}
export const chromium=pw.chromium;
export const R='C:/Users/arpra/claude-api-apps/apps/2026-12-25-arcazar-review';
export const url=(p,f='index.html')=>`file:///${R}/prototypes/${p}/${f}`;
export const SIZES=[[1440,900],[1280,800],[1024,768]];
export async function open(b,p,[w,h]=[1440,900],theme='dark',f){
  const c=await b.newContext({viewport:{width:w,height:h},acceptDownloads:true});
  const g=await c.newPage(); g.errs=[];
  g.on('console',m=>{if(['error','warning'].includes(m.type()))g.errs.push(m.text())});
  g.on('pageerror',e=>g.errs.push('PAGEERROR '+e.message));
  await g.goto(url(p,f)+(p==='C'&&theme==='light'&&!f?'?theme=light':'')); await g.waitForTimeout(500);
  if(theme==='light'&&p!=='C'){await g.locator('[aria-label="Light theme"]').first().click();await g.mouse.move(w*.6,h*.1);await g.waitForTimeout(250)}
  if(!f&&await g.evaluate(()=>document.documentElement.dataset.theme)!==theme)throw Error('theme not set '+p);
  return g;
}

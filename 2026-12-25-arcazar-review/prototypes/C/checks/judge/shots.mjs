import {chromium,open,R,SIZES} from './lib.mjs';import {sheet} from './sheet.mjs';
const V=(g,s)=>g.locator(s+':visible').first().click({timeout:3000});
const PAN={A:n=>`#wall [data-arg="${n}"]`,B:n=>`.boxes [data-do="box:${n}"]`,C:n=>`[data-do="panel:${n}"]`};
const it={A:n=>`[data-item="i${n}"]`,B:n=>`#stage [data-id="e${n}"]`,C:n=>`#panes [data-id="e${n}"]`};
const pickPav=async(g,p)=>{const r=await g.locator(it[p](2)).first().boundingBox();await g.mouse.click(r.x+r.width*.6,r.y+r.height/2)};
const run={A:async g=>{await V(g,'[aria-label="Open the conversation"]');await V(g,'[data-act="ask"][data-arg="massing"]')},B:async g=>{await V(g,'[data-do="chat"]');await V(g,'[data-do="form:massing"]');await V(g,'[data-do="makeOpts"]')},C:async g=>{if(!await g.locator('[data-do="ai:massing"]:visible').count()){await V(g,'[aria-label="Open the conversation"]')}await V(g,'[data-do="ai:massing"]')}};
export const ST=[['01-first-look',async()=>{}],['02-rules',(g,p)=>V(g,PAN[p]('rules'))],['03-programme',(g,p)=>V(g,PAN[p]('programme'))],
['04-chat-open',(g,p)=>V(g,p==='B'?'[aria-label="Open the chat"]':'[aria-label="Open the conversation"]')],['05-element-chosen',pickPav],
['06-unfinished-room',async(g,p)=>{if(p==='A'){await V(g,'[data-act="tool"][data-arg="room"]')}if(p==='B'){await V(g,PAN.B('rooms'));await V(g,'[data-do="tool:room"]');const o=await g.locator('.deck select:visible').first();await o.selectOption({index:1}).catch(()=>{})}if(p==='C'){await V(g,'[data-do="stage:rooms"]');await V(g,'[data-do="tool:room"]')}
  await g.waitForTimeout(150);const r=await g.locator(it[p](2)).first().boundingBox();if(p==='C'){await V(g,'button:has-text("Outline")')}await g.mouse.click(r.x+r.width*.3,r.y+r.height*.4);await g.mouse.move(r.x+r.width*.7,r.y+r.height*.7,{steps:4})}],
['07-run-folded',async(g,p)=>{await run[p](g);await g.waitForTimeout(400);await V(g,'[aria-label="Fold the chat"]')}],['08-three-options',async(g,p)=>{await run[p](g);await g.waitForTimeout(9000)}],
['09-broken-rule',async(g,p)=>{await pickPav(g,p);const s={A:'[data-k="sel.floors"]',B:'[data-k="t.floors"]',C:'[data-k="v:e2:floors"]'}[p];await g.locator(s).first().fill('6');await g.keyboard.press('Tab');await g.waitForTimeout(200);await g.keyboard.press('Escape');await g.keyboard.press('Escape');await V(g,PAN[p]('rules'))}],
['10-plan-and-3d',(g,p)=>V(g,p==='A'?'[data-act="view"][data-arg="both"]':'[data-do="view:both"]')]];
const b=await chromium.launch();const O=`${R}/prototypes/C/checks/judge/compared`;
for(const[sz,th]of[[SIZES[0],'dark'],[SIZES[0],'light'],[SIZES[2],'dark']])for(const[n,f]of ST){const im=[];for(const p of['C']){const g=await open(b,p,sz,th);try{await f(g,p)}catch(e){console.log('FAIL',n,p,sz[0],th,e.message.split('\n')[0])}
 if(n!=='06-unfinished-room')await g.mouse.move(sz[0]*.66,sz[1]*.1);await g.waitForTimeout(500);const o=`${O}/${n}-${p}-${sz[0]}-${th}.png`;await g.screenshot({path:o});im.push(o);if(g.errs.length)console.log('ERR',n,p,g.errs);await g.context().close()}
 await sheet(b,sz[0]===1440&&th==='dark'?`${O}/${n}-side-by-side.png`:`${R}/prototypes/C/checks/judge/tmp/cmp-${n}-${sz[0]}-${th}.png`,3,900,im,['C'])}
await b.close();

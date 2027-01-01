// Renews the pictures of prototype B in which the chat is open or a repair can be seen.
import {chromium,open,R,url} from '../../../study/judge/lib.mjs';
const O=`${R}/screenshots/prototype-B`,b=await chromium.launch(),Z={1440:[1440,900],1280:[1280,800],1024:[1024,768]};
const D=async(g,...l)=>{for(const s of l)await g.locator(`[data-do="${s}"]:visible`).first().click()};
const F=async(g,k,v)=>{const l=g.locator(`[data-k="${k}"]:visible`).first();await l.click();await l.fill(v);await g.keyboard.press('Tab')};
const run=g=>D(g,'chat','form:massing','makeOpts'),wait=g=>g.waitForSelector('#deckC .opts',{timeout:15000}),fold=g=>g.locator('#deckC [aria-label="Fold the chat"]').click();
const all=[['1440','dark'],['1440','light'],['1280','dark'],['1280','light'],['1024','dark'],['1024','light']],one=[all[0]],lights=[all[0],all[1],all[3],all[5]],darks=[all[0],all[2],all[4]];
const L=[['60-chat',g=>D(g,'chat'),lights],['61-chat-massing-form',g=>D(g,'chat','form:massing')],['62-chat-working',async g=>{await run(g);await g.waitForTimeout(1000)}],
['65-options',async g=>{await run(g);await wait(g)},all],['66-option-on-plan',async g=>{await run(g);await wait(g);await D(g,'ghost:1')}],['68-kept',async g=>{await run(g);await wait(g);await D(g,'keep:1')}],
['69-stopped',async g=>{await D(g,'chat','ask:rules');await g.waitForTimeout(400);await D(g,'stop')}],['69-stopped-folded',async g=>{await run(g);await D(g,'stop');await fold(g)}],
['70-brief-form',g=>D(g,'chat','form:brief')],['71-brief-result',async g=>{await D(g,'chat','form:brief','askBrief');await g.waitForTimeout(4000)}],
['72-agents',g=>D(g,'cview:agents')],['73-agent-log',g=>D(g,'cview:agents','agent:Massing designer')],['74-history',g=>D(g,'cview:history')],['75-everything-done',async g=>{await run(g);await wait(g);await D(g,'cview:history','tab:history:all')}],['76-ai-settings',g=>D(g,'cview:settings')],
['81-both-sides-and-chat',async g=>{await D(g,'box:programme','hold:programme','box:rules','chat')},darks],['82-chat-and-rules',g=>D(g,'chat','box:rules')],
['17-grid',g=>D(g,'box:rooms','tool:grid')],
['25-size-refused',async g=>{await g.locator('[data-id=e2]').first().click();const l=g.locator('#tag [data-k="t.w"]');await l.fill('25 6');await l.press('Enter')}],
['35-typed-plot-rules',async g=>{await D(g,'menu:project','newOpen');await F(g,'newName','House');await D(g,'create');await F(g,'coord','26.8508, 80.9993');const S=['90','20','6.12','14.08','348.69','15.30','263.83','18.61','180','27'];for(let i=0;i<10;i++)await F(g,`side.${i>>1}.${i%2}`,S[i]);await D(g,'plotApply');await F(g,'road.0','12');await D(g,'useRoles','fold:site,law','lawApply','areaClass:Built-up area','box:rules')}]];
for(const[n,f,on=one]of L)for(const[w,t]of on){const g=await open(b,'B',Z[w],t);g.setDefaultTimeout(4000);try{await f(g)}catch(e){console.log('FAIL',n,w,t,e.message.split('\n')[0])}
 await g.mouse.move(Z[w][0]*.66,Z[w][1]*.09);await g.waitForTimeout(400);await g.screenshot({path:`${O}/${n}-${w}-${t}.png`});if(g.errs.length)console.log(n,g.errs);await g.context().close()}
{const c=await b.newContext({viewport:{width:1440,height:900}}),g=await c.newPage();await g.goto(url('B','states.html'));await g.waitForTimeout(400);await g.screenshot({path:`${O}/99-states.png`,fullPage:true})}
await b.close();

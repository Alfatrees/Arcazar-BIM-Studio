import {chromium,open} from './lib.mjs';const b=await chromium.launch();
const cfg={A:{house:'[data-item="i0"]',pav:'[data-item="i2"]',ver:'#block'},B:{house:'[data-id="e0"]',pav:'[data-id="e2"]',ver:'[data-do="box:rules"]'},C:{house:'#panes [data-id="e0"]',pav:'#panes [data-id="e2"]',ver:'#status'}};
for(const p of ['A','B','C']){const c=cfg[p];const g=await open(b,p);const box=async s=>{const r=await g.locator(s).first().boundingBox().catch(()=>null);return r&&[r.x,r.y,r.width,r.height].map(Math.round)};
 const ver=async()=>(await g.locator(c.ver).first().innerText()).replace(/\s+/g,' ').match(/(Not )?[Pp]ermitted[^0-9]*[\d.,]*|Broken[^0-9]*|Over[^0-9]*/g)||(await g.locator(c.ver).first().innerText()).replace(/\s+/g,' ');
 const drag=async(x,y,X,Y,n)=>{await g.mouse.move(x,y);await g.mouse.down();for(let i=1;i<=10;i++){await g.mouse.move(x+(X-x)*i/10,y+(Y-y)*i/10);await g.waitForTimeout(16)}await g.screenshot({path:`tmp/drag-${n}-${p}.png`});await g.mouse.up();await g.waitForTimeout(250)};
 console.log('==',p,'house',await box(c.house),'pav',await box(c.pav),await ver());
 let r=await box(c.pav);await g.mouse.click(r[0]+r[2]*.6,r[1]+r[3]/2);await g.waitForTimeout(200);
 const hand=await g.evaluate(()=>[...document.querySelectorAll('svg [data-h],svg [data-handle],svg .handle,svg [aria-label*="Handle"],svg [aria-label*="stretch"],svg [aria-label*="turn"],svg [aria-label*="Turn"]')].map(e=>{const r=e.getBoundingClientRect();return[e.getAttribute('aria-label')||e.dataset.h,Math.round(r.x+r.width/2),Math.round(r.y+r.height/2),Math.round(r.width)]}));
 console.log('handles',JSON.stringify(hand));
 // body drag 60px right, 0 down
 await drag(r[0]+r[2]*.6,r[1]+r[3]/2,r[0]+r[2]*.6+60,r[1]+r[3]/2,'body');console.log('after body drag 60px right',await box(c.pav));
 r=await box(c.pav);// east handle
 await drag(r[0]+r[2],r[1]+r[3]/2,r[0]+r[2]+47,r[1]+r[3]/2,'east');console.log('after east side drag 47px',await box(c.pav),await ver());
 await g.keyboard.press('Control+z');await g.waitForTimeout(200);console.log('undo1',await box(c.pav));await g.keyboard.press('Control+z');await g.waitForTimeout(200);console.log('undo2',await box(c.pav));
 // out of the plot
 r=await box(c.pav);await drag(r[0]+r[2]*.6,r[1]+r[3]/2,r[0]+r[2]*.6-140,r[1]+r[3]/2,'out');await g.waitForTimeout(400);console.log('pushed 140px over the left plot line',await box(c.pav),await ver());await g.screenshot({path:`tmp/out-${p}.png`});
 console.log('errs',g.errs);await g.context().close()}
await b.close();

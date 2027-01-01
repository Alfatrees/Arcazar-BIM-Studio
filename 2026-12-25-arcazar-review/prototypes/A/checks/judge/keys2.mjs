import {chromium,open,url} from './lib.mjs';const b=await chromium.launch();
const it={A:n=>`[data-item="i${n}"]`,B:n=>`#stage [data-id="e${n}"]`,C:n=>`#panes [data-id="e${n}"]`};
const chatSel={A:'#chat',B:'#dock',C:'#chat'};
const PAN={A:n=>`#wall [data-arg="${n}"]`,B:n=>`.boxes [data-do="box:${n}"]`,C:n=>`[data-do="panel:${n}"]`};
for(const p of['C','A','B']){console.log('=====',p);let g=await open(b,p);
 const bb=async s=>{const r=await g.locator(s).first().boundingBox();return r?[r.x,r.y,r.width,r.height].map(Math.round).join():'none'};
 const V=s=>g.locator(s+':visible').first().click({timeout:2500});
 // movement
 const m0=[await bb(it[p](0)),await bb(chatSel[p])];const mv=async(n,f)=>{await f();await g.waitForTimeout(500);const a=[await bb(it[p](0)),await bb(chatSel[p])];console.log(' move',n,'plan',a[0]===m0[0]?'still':m0[0]+' -> '+a[0],'| chat',a[1]===m0[1]?'still':m0[1]+' -> '+a[1])};
 for(const n of['rules','programme','report'])await mv(n,()=>V(PAN[p](n)));await g.keyboard.press('Escape');await g.waitForTimeout(100);
 await mv('after Esc',async()=>{});await mv('choose',async()=>{const r=await g.locator(it[p](2)).first().boundingBox();await g.mouse.click(r.x+r.width*.6,r.y+r.height/2)});await g.keyboard.press('Escape');await g.keyboard.press('Escape');
 await mv('chat open',()=>V(p==='B'?'[aria-label="Open the chat"]':'[aria-label="Open the conversation"]'));
 await mv('chat Esc',async()=>{await g.keyboard.press('Escape')});await g.context().close();
 // exact sizes
 g=await open(b,p);const r=await g.locator(it[p](2)).first().boundingBox();await g.mouse.click(r.x+r.width*.6,r.y+r.height/2);await g.waitForTimeout(150);
 const W={A:'[data-k="sel.w"]',B:'[data-k="t.w"]',C:'[data-k="v:e2:w"]'}[p];
 const ty=async v=>{const l=g.locator(W).first();await l.click();await l.fill(v);await g.keyboard.press('Enter');await g.waitForTimeout(200);const o=await g.locator(W).first().inputValue();const msg=await g.evaluate(()=>[...document.querySelectorAll('[role=alert],.err,.error,.bad,[aria-invalid=true],#say,#hint,#cue')].filter(e=>e.checkVisibility()).map(e=>e.innerText||e.value).join(' / ').slice(0,140));console.log(' type',JSON.stringify(v),'->',o,'| says',msg);};
 for(const v of['8.25','850cm','abc','0','-3','26\'-6 1/2"'])await ty(v);
 await g.keyboard.press('Escape');await g.keyboard.press('Escape');
 // units
 if(p==='A')await V('[data-act="unit"]');if(p==='C')await V('[data-do="units:ft"]');if(p==='B'){await V('[data-do="menu:account"]');await g.waitForTimeout(100);const t=g.locator('[data-do*="mperial"]:visible,[data-do*="units"]:visible');console.log(' B account menu:',(await g.locator('#menu').innerText()).replace(/\s+/g,' '));if(await t.count())await t.last().click();else{await g.keyboard.press('Escape');await V('[data-do="menu:project"]');await V('[data-do="page:info"]');await g.waitForTimeout(100);console.log(' info',await g.evaluate(()=>[...document.querySelectorAll('#page [data-do]')].map(e=>e.dataset.do).join()));await g.locator('#page [data-do*="mperial"]').first().click().catch(()=>{});await g.keyboard.press('Escape')}}
 await g.waitForTimeout(200);{const r=await g.locator(it[p](2)).first().boundingBox();await g.mouse.click(r.x+r.width*.6,r.y+r.height/2);await g.waitForTimeout(200)}
 await ty('26\'-6 1/2"');await ty('25 6');await ty('25.5');
 await g.keyboard.press('Escape');await g.keyboard.press('Escape');await V(PAN[p]('rules'));await g.waitForTimeout(200);await g.mouse.move(900,60);
 const T=await g.evaluate(()=>document.body.innerText);console.log(' decimal feet?',T.match(/\d+\.\d+\s?(ft|′|feet)\b/g),'feet seen',[...new Set(T.match(/\d+′-[^\n]{1,8}″/g))].slice(0,8).join(' ; '));await g.screenshot({path:`tmp/feet-${p}.png`});await g.context().close();
 // keyboard only
 g=await open(b,p);const seen=[];let noFocus=[];for(let i=0;i<70;i++){await g.keyboard.press('Tab');const f=await g.evaluate(()=>{const e=document.activeElement;if(!e||e===document.body)return null;const c=getComputedStyle(e),q=e.parentElement&&getComputedStyle(e.parentElement);const ring=(c.outlineStyle!=='none'&&parseFloat(c.outlineWidth)>0)||c.boxShadow!=='none';return{n:(e.getAttribute('aria-label')||e.innerText||e.tagName).replace(/\s+/g,' ').slice(0,28),ring,tag:e.tagName,par:q?.outlineStyle+q?.boxShadow+q?.borderColor}});if(!f){seen.push('(page)');break}seen.push(f.n);if(!f.ring)noFocus.push(f.tag+':'+f.n+' '+f.par)}
 console.log(' tab stops',seen.length,seen.join(' > '));console.log(' no ring:',noFocus);await g.context().close();
 // open rules by key, enter, move inside, Esc, focus returns
 g=await open(b,p);const key={A:'4',B:'8',C:'5'}[p];await g.keyboard.press(key);await g.waitForTimeout(200);const act=()=>g.evaluate(()=>{const e=document.activeElement;return (e.getAttribute('aria-label')||e.innerText||e.tagName).replace(/\s+/g,' ').slice(0,40)+' in '+(e.closest('[id]')?.id)});
 console.log(' key',key,'focus at',await act());await g.keyboard.press('Tab');console.log(' tab ->',await act());await g.keyboard.press('Escape');await g.waitForTimeout(150);console.log(' Esc -> open?',await g.locator('#panel:visible,.deck .box:visible,#left:visible').count(),'focus',await act());
 await g.keyboard.press(p==='C'?'a':'/');await g.waitForTimeout(250);console.log(' chat key focus',await act());await g.keyboard.type('make massing options');await g.keyboard.press('Enter');await g.waitForTimeout(9500);await g.screenshot({path:`tmp/kb-${p}.png`});for(let i=0;i<75;i++){await g.keyboard.press('Tab');const a=await act();if(/Keep/i.test(a)){await g.keyboard.press('Enter');await g.waitForTimeout(400);console.log(' kept by keyboard after',i+1,'tabs, focus',await act());break}if(i===74)console.log(' no Keep in 75 tabs, at',a)}
 console.log(' errs',g.errs);await g.context().close();
 // touch
 const c=await b.newContext({viewport:{width:1024,height:768},hasTouch:true,isMobile:true});g=await c.newPage();await g.goto(url(p));await g.waitForTimeout(400);const sz=()=>g.evaluate(()=>{const l=[...document.querySelectorAll('button,select,input,summary')].filter(e=>e.checkVisibility({visibilityProperty:true})&&!(e instanceof SVGElement)&&e.getBoundingClientRect().bottom<innerHeight&&e.getBoundingClientRect().width>1);const s=l.filter(e=>{const r=e.getBoundingClientRect();return r.height<43.5||r.width<43.5});return l.length+' controls, under 44: '+s.length+' '+s.slice(0,8).map(e=>(e.getAttribute('aria-label')||e.innerText).slice(0,14)+' '+Math.round(e.getBoundingClientRect().width)+'x'+Math.round(e.getBoundingClientRect().height)).join(', ')});console.log(' touch folded',await sz());await g.locator(PAN[p]('rules')+':visible').first().tap().catch(e=>console.log(e.message.split('\n')[0]));await g.waitForTimeout(300);console.log(' touch rules',await sz(),'overflow',await g.evaluate(()=>document.documentElement.scrollWidth+'x'+document.documentElement.scrollHeight));await g.screenshot({path:`tmp/touch-${p}.png`});await c.close();
}
await b.close();

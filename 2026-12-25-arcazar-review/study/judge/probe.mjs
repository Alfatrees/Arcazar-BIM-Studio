// node probe.mjs A|B|C size theme steps...   by=selector|text   real presses only
import {chromium,open,R,SIZES} from './lib.mjs';
const [,,p,size,theme,...steps]=process.argv;const b=await chromium.launch();
if(0){}const sz=SIZES.find(s=>s[0]==size)||[1440,900];
const g=await open(b,p,sz,theme);g.setDefaultTimeout(2500);
const list=()=>g.evaluate(()=>[...document.querySelectorAll('button,input,select,textarea,a,summary,[role=button],[role=tab]')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.height&&e.checkVisibility({visibilityProperty:true})&&r.y<innerHeight}).map(e=>{const r=e.getBoundingClientRect();const d=e.dataset;return `${e.tagName}|${(e.innerText||e.value||'').replace(/\s+/g,' ').slice(0,60)}|${e.getAttribute('aria-label')||''}|${d.do||d.act||''}${d.arg?':'+d.arg:''} ${d.k||''} ${d.in||''}|${d.feature||''}|${[r.x,r.y,r.width,r.height].map(Math.round)}`}));
let base=await list();
const find=async t=>{ if(/^[.#\[]/.test(t)||t.includes('>>'))return g.locator(t+':visible').first();
 for(const l of [g.getByRole('button',{name:t,exact:true}),g.getByRole('tab',{name:t,exact:true}),g.getByText(t,{exact:true}),g.getByRole('button',{name:t}),g.getByLabel(t),g.getByText(t)]){const n=await l.count();for(let i=0;i<n;i++)if(await l.nth(i).isVisible())return l.nth(i)} throw Error('not found '+t)};
for(const s of steps){const i=s.indexOf(':');const o=i<0?s:s.slice(0,i),a=s.slice(i+1);
 try{
 if(o==='c')await (await find(a)).click({timeout:3000});
 else if(o==='k')await g.keyboard.press(a);
 else if(o==='t')await g.keyboard.type(a);
 else if(o==='m')await g.mouse.click(...a.split(',').map(Number));
 else if(o==='h')await g.mouse.move(...a.split(',').map(Number));
 else if(o==='d'){const [x,y,X,Y]=a.split(',').map(Number);await g.mouse.move(x,y);await g.mouse.down();await g.mouse.move((x+X)/2,(y+Y)/2,{steps:6});await g.mouse.move(X,Y,{steps:6});await g.mouse.up()}
 else if(o==='f'){const j=a.lastIndexOf('=>');const l=await find(a.slice(0,j));await l.click();await l.fill(a.slice(j+2))}
 else if(o==='o'){const j=a.lastIndexOf('=>');await g.locator(a.slice(0,j)).first().selectOption({label:a.slice(j+2)})}
 else if(o==='w')await g.waitForTimeout(+a);
 else if(o==='s'){await g.waitForTimeout(250);await g.screenshot({path:`${R}/study/judge/tmp/${a}.png`})}
 else if(o==='l'){const n=await list();const set=new Set(base);console.log('--list');console.log(n.filter(x=>!set.has(x)).slice(0,45).join("\n"));base=n}
 else if(o==='e')console.log('eval',JSON.stringify(await g.evaluate(a)));
 else if(o==='a')console.log('focus',await g.evaluate(()=>{const e=document.activeElement;const c=getComputedStyle(e);return `${e.tagName} ${e.getAttribute('aria-label')||e.innerText?.slice(0,30)} outline:${c.outlineStyle} ${c.outlineWidth} ${c.outlineColor}`}));
 }catch(e){console.log('!!',s,e.message.split('\n')[0])}
 await g.waitForTimeout(120)}
if(g.errs.length)console.log('ERRS',g.errs);await b.close();

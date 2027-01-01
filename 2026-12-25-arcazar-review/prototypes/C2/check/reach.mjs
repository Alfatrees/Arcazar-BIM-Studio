/* every control of the list: is it there, is a planned one grey and without effect, does a working one do something */
import{open}from'./lib.mjs';import fs from'node:fs';
const size=process.argv[2]||'desk',{b,p}=await open(size);
await p.evaluate(()=>{window.HIT={};window.FT={};window.look=k=>{const vis=e=>{const r=e.getBoundingClientRect();return r.width>1&&r.height>1&&getComputedStyle(e).visibility!=='hidden';};$$('[data-ctl]').forEach(e=>vis(e)&&e.dataset.ctl.split(' ').forEach(c=>(HIT[c]??=[]).push(k)));$$('[data-feature]').forEach(e=>vis(e)&&e.dataset.feature.split(' ').forEach(c=>(FT[c]??=[]).push(k)));};});
const names=await p.evaluate(()=>Object.keys(STATES)),slow=await p.evaluate(()=>SLOW),bad=[];
for(const k of names){const e=await p.evaluate(k=>{try{reset();STATES[k]();look(k);}catch(e){return String(e.stack).slice(0,250);}},k);if(e)bad.push(k+': '+e);if(slow.includes(k)){await p.waitForTimeout(900);await p.evaluate(k=>look(k),k);}}
await p.evaluate(()=>{reset();run('report');});await p.waitForTimeout(1700);await p.evaluate(()=>{openPanel('report');look('made');});
// kept option, and the repair
await p.evaluate(()=>{reset();STATES.massing();});await p.waitForTimeout(900);await p.evaluate(()=>{const b=$('[data-do^="keep:"]');run(b.dataset.do);look('kept');});
await p.evaluate(()=>{reset(1);run('tab:issues:issues');});for(const s of['[data-do^="fixissue"]','[data-do="repairkeep"]','[data-do="tab:issues:repairs"]']){await p.evaluate(s=>{const b=$(s);b&&run(b.dataset.do);},s);await p.waitForTimeout(500);await p.evaluate(()=>look('repair'));}
const r=await p.evaluate(()=>{const A=Object.keys(CT),miss=A.filter(i=>!HIT[i]),pl=A.filter(i=>CT[i].later),odd=[];
 // planned: grey, marked, no action, pressing it leaves the design and the screen as they are
 let pressed=0;for(const t of TABS)for(const g of groupsOf(t)){reset();S.rib=t;draw();openMenu('grp~'+t+'~'+g.name);$$('#menu [data-later]').forEach(e=>{const a=JSON.stringify([M,S.tool,S.panel,S.page]);if(e.getAttribute('aria-disabled')!=='true'||e.dataset.do)odd.push('live '+e.dataset.ctl);e.click();pressed++;if(a!==JSON.stringify([M,S.tool,S.panel,S.page]))odd.push('effect '+e.dataset.ctl);});}
 $$('[data-later]').forEach(e=>{});
 // working: each action changes something
 let done=0;for(const id of A.filter(i=>!CT[i].later&&DO[i])){reset();const d=DO[id];if(/^tool:(move|rotate|stretch|corner)$|^delete$|^props$/.test(d))choose([M.els.find(e=>e.kind==='element').id]);if(d==='promote'||d==='toroom')choose([M.els.find(e=>e.kind==='sketch').id]);if(d==='tool:select')S.tool='box';if(d==='view:plan'||d==='level:0'||d==='style:shaded'){S.view='3d';S.style='wireframe';S.level=1;}if(d==='openall')S.statusOn=false;const x=['tool','panel','page','menu','form','view','style','statusOn','toolsOn','only','labels','level','tab','report','chat','rib','sel','cue','folds','drafts'],a=JSON.stringify([M,x.map(k=>S[k]),document.activeElement?.id]);try{run(d);}catch(e){odd.push('error '+id+' '+e.message);}if(a===JSON.stringify([M,x.map(k=>S[k]),document.activeElement?.id]))odd.push('nothing '+id+' '+d);else done++;}
 return{all:A.length,there:A.length-miss.length,miss,planned:pl.length,plannedThere:pl.filter(i=>HIT[i]).length,pressed,done,odd,FT};});
const fids=[...Array(94)].map((_,i)=>'B'+String(i+1).padStart(2,'0'));const no=fids.filter(f=>!r.FT[f]);
console.log(size,`controls of the list: ${r.there} of ${r.all}; planned ${r.plannedThere} of ${r.planned}, ${r.pressed} pressed; working with an effect ${r.done}; the other controls: ${94-no.length} of 94`);console.log('missing',r.miss,'\nmissing others',no,'\nodd',r.odd,'\nerrors',bad,p.errs.slice(0,5),'requests',p.reqs.length);
fs.writeFileSync(new URL('reach-'+size+'.json',import.meta.url),JSON.stringify({there:r.there,all:r.all,miss:r.miss,no,FT:r.FT}));await b.close();

// The four repairs, pressed and typed in a real browser. node repairs.mjs [folder of the prototype]
import {pathToFileURL} from 'url';import path from 'path';import {chromium} from '../check/lib.mjs';
const dir=path.resolve(process.argv[2]||new URL('..',import.meta.url).pathname.slice(1)),b=await chromium.launch();let ok=0,bad=0;
const t=(n,c,x='')=>{c?ok++:bad++;console.log(c?'pass':'FAIL',n,c?'':'| '+x);};
const open=async(w=1440,h=900)=>{const p=await(await b.newContext({viewport:{width:w,height:h}})).newPage();p.setDefaultTimeout(3000);p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));p.on('console',m=>m.type()==='error'&&p.errs.push(m.text()));await p.goto(pathToFileURL(dir+'/index.html')+'?fast=1');await p.waitForTimeout(350);return p;};
const D=(p,d)=>p.locator(`[data-do="${d}"]:visible`).first().click();
const at=(p,x,y)=>p.evaluate(([x,y])=>{const s=toS([x,y]),r=$('#pane-plan').getBoundingClientRect();return[s[0]+r.left,s[1]+r.top]},[x,y]);
const st=async p=>(await p.locator('#status .verdict').innerText()).replace(/\s+/g,' ').trim();
const wait=p=>p.waitForTimeout(120);
{ // 1 the plot line and the setbacks
 const p=await open();t('1 sample is permitted',/Permitted/.test(await st(p)),await st(p));
 const grab=async(dx,dy,during)=>{const c=await p.evaluate(()=>[M.els[2].cx,M.els[2].cy]);const a=await at(p,...c),z=await at(p,c[0]+dx,c[1]+dy);await p.mouse.move(...a);await p.mouse.down();await p.mouse.move(...z,{steps:8});await wait(p);const s=await st(p);await p.mouse.up();await wait(p);return during?s:st(p);};
 await p.mouse.click(...await at(p,6,20.75));await wait(p);
 let s=await grab(-7,0,1);t('1 over the left line, while still dragging',/plot line/.test(s),s);s=await st(p);t('1 over the left line, dropped',/plot line/.test(s)&&!/Permitted/.test(s),s);
 await D(p,'undo');s=await st(p);t('1 undo: permitted again',/Permitted/.test(s),s);
 for(const[n,dx,dy]of[['left',-1,0],['rear',0,5]]){await p.mouse.click(...await at(p,6,20.75));s=await grab(dx,dy);t('1 in the '+n+' setback',/setback|plot line/.test(s),s);await D(p,'undo');}
 await p.mouse.click(...await at(p,6,20.75));await grab(-7,0);await D(p,'panel:rules');s=(await p.innerText('#left .verdict'));t('1 Rules names the element and the edge',/Garden pavilion.*plot line/is.test(s)&&/edge 5/.test(s),s);await D(p,'panel:issues');await D(p,'tab:issues:issues');s=await p.innerText('#left');t('1 it is an issue',/Garden pavilion/.test(s),s.slice(0,200));
 await D(p,'choose:e2').catch(()=>{});t('1 Show the element',await p.evaluate(()=>S.sel?.[0]==='e2'));
 const r=await p.evaluate(()=>{loadSample();const o={};const say=()=>rules().state;M.els[2].rot=45;o.sample=typeof envelope==='function'?polyArea(envelope()).toFixed(2):'none';M=sampleDesign();M.els[1].kind='element';M.els[1].floors=1;o.promoted=say();M=sampleDesign();M.els[2].shape='poly';M.els[2].pts=[[2,19],[6,19],[-1,22]];o.poly=say();M=sampleDesign();ACT.apply;M.plot=M.plot.map(p=>[p[0]+6,p[1]]);o.plotMoved=say();
  const L=pts=>{M=sampleDesign();M.plot=pts;M.edges=pts.map((_,i)=>({role:i?'side':'front',road:i?null:12}));M.els=[{...M.els[2],cx:8,cy:10,w:10,d:4,rot:0}];return say()};o.notch=L([[0,0],[30,0],[30,30],[12,30],[12,14],[10,11],[8,14],[8,30],[0,30]]);o.lShapeFine=L([[0,0],[30,0],[30,30],[20,30],[20,16],[0,16]]);o.clockwise=L([[0,16],[20,16],[20,30],[30,30],[30,0],[0,0]].slice().reverse().reverse().map((q,i,a)=>a[(i+4)%6]));return o;});
 t('1 envelope is the core’s, 337.72',r.sample==='337.72',r.sample);for(const k of['promoted','poly','plotMoved','notch'])t('1 '+k+' is broken',r[k]==='broken',r[k]);t('1 L-shaped plot, inside: kept',r.lShapeFine==='kept',r.lShapeFine);t('1 plot drawn clockwise: kept',r.clockwise==='kept',r.clockwise);
 t('1 no errors',!p.errs.length,p.errs.join());await p.context().close();}
{ // 2 units
 const p=await open();const pick=async()=>{await p.mouse.click(...await at(p,6,20.75));await wait(p);},W=p.locator('[data-k="v:e2:w"]');
 const type=async(v,want,shown)=>{await p.evaluate(()=>{const e=M.els[2];e.w=8;S.cue=null;draw();});await W.fill(v);await W.press('Enter');await wait(p);const w=await p.evaluate(()=>M.els[2].w),f=await W.inputValue(),cue=await p.innerText('#cue').catch(()=>'');
  if(want===null)t(`2 ${v||'(empty)'} refused`,w===8&&f===shown&&/kept/.test(cue)&&/cannot be read|above zero|Nothing was typed/.test(cue),`${w} field ${f} says ${cue}`);else t(`2 ${v} = ${want}`,Math.abs(w-want)<1e-4&&f===shown&&!/cannot be read/.test(cue),`${w} field ${f} says ${cue}`);};
 await pick();for(const[v,w,s]of[[`26'-6 1/2"`,8.0899,'8.09 m'],['26′-6 1/2″',8.0899,'8.09 m'],['26 ft 6.5 in',8.0899,'8.09 m'],['850cm',8.5,'8.50 m'],['8500 mm',8.5,'8.50 m'],['8.5 m',8.5,'8.50 m'],['9',9,'9.00 m'],['30 ft',9.144,'9.14 m'],['300in',7.62,'7.62 m'],["12'6",3.81,'3.81 m']])await type(v,w,s);
 await W.fill('zz');await W.press('Enter');await W.fill('8.25');await W.press('Enter');await wait(p);t('2 an old refusal goes when a good size follows',!/cannot be read/.test(await p.innerText('#cue').catch(()=>'')));
 for(const v of['abc','0','-3','8,25','25 6','8.5 km','12m 5','','5\'-14"'])await type(v,null,'8.00 m');
 await D(p,'units:ft');await wait(p);const e='26′-3″';for(const[v,w,s]of[[`26'-6 1/2"`,8.0899,'26′-6 1/2″'],['25 6',7.7724,'25′-6″'],['25.5',7.7724,'25′-6″'],['850cm',8.5,'27′-10 5/8″'],['8.5 m',8.5,'27′-10 5/8″']])await type(v,w,s);for(const v of['abc','6 1/2','0'])await type(v,null,e);
 // the other places where a length is typed
 await D(p,'units:m');await p.keyboard.press('Escape');await D(p,'panel:site');const R=p.locator('#road-0');const road=async v=>{await R.fill(v);await R.press('Enter');await wait(p);return p.evaluate(()=>M.edges[0].road)};
 let v=await road('40 ft');t('2 road 40 ft',Math.abs(v-12.192)<1e-6,v);v=await road('nine');t('2 road refused',Math.abs(v-12.192)<1e-6&&/12.19 m/.test(await R.inputValue()),v);
 await p.evaluate(()=>loadSample());await D(p,'tool:box');await p.fill('#opt-w','550cm');await p.press('#opt-w','Enter');v=await p.evaluate(()=>S.opt.w);t('2 tool box 550cm',v===5.5,v);
 await D(p,'stage:rooms');await D(p,'tool:grid');await p.fill('#opt-across',`500 cm, 4 m, 16'-5"`);await D(p,'setgrid');v=await p.evaluate(()=>M.grid.across.map(x=>+x.toFixed(2)).join());t('2 grid with mixed units',v==='5,4,5',v);await D(p,'tool:grid');await p.fill('#opt-across','5, x, 5');await D(p,'setgrid');v=await p.evaluate(()=>M.grid.across.length+' '+(S.cue?.t||''));t('2 grid refused',/^3 .*cannot be read/.test(v),v);
 v=await p.evaluate(()=>{S.units='ft';ACT.form('bearings');['90 65\'-7 1/2"','6.12 14.08m','348.69 1530 cm','263.83 18.61 m','180 27 m'].forEach((x,i)=>S.drafts['b'+i]=x);const c=closing(1);S.units='m';return c?c.err.toFixed(3)+' '+polyArea(c.pts).toFixed(1):'null'});t('2 plot sides with units',/^0\.0\d+ 57[12]/.test(v),v);
 t('2 no errors',!p.errs.length,p.errs.join());await p.context().close();}
for(const[w,h]of[[1440,900],[1280,800],[1024,768],[390,844]]){ // 3 the folded chat
 const p=await open(w,h),box=s=>p.evaluate(s=>{const e=$(s);if(!e||getComputedStyle(e).display==='none')return null;const r=e.getBoundingClientRect();return[r.left,r.top,r.right,r.bottom].map(Math.round)},s),c0=''+await box('#chat');const moved=[],over=[];
 for(const k of['site','layers','elements','programme','rules','issues','report','activity']){await p.evaluate(k=>openPanel(k),k);await p.waitForTimeout(230);const c=await box('#chat'),l=await box('#left');if(''+c!==c0)moved.push(k+' '+c);if(l&&l[2]>c[0]+1&&l[3]>c[1]+1)over.push(k);}
 await p.evaluate(()=>{S.pinned=true;draw()});if(''+await box('#chat')!==c0)moved.push('pinned');await p.evaluate(()=>{S.pinned=false;S.panel=null;choose(['e2'])});await wait(p);const c=await box('#chat'),r=await box('#right');if(''+c!==c0)moved.push('chosen '+c);if(r&&r[0]<c[2]-1&&r[3]>c[1]+1)over.push('values');
 t(`3 chat still at ${w}`,!moved.length,c0+' -> '+moved.join(' ; '));t(`3 nothing under the chat at ${w}`,!over.length,over.join());
 await p.evaluate(()=>{choose(null);ACT.chat();});await p.waitForTimeout(250);const q=await box('#chat');t(`3 open chat inside the window at ${w}`,q[0]>=0&&q[2]<=w&&q[2]-q[0]>200,''+q);
 t(`3 no page scroll at ${w}`,await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight));await p.context().close();}
{ // 4 the area class
 const p=await open();await p.evaluate(()=>{startNew('House');ACT.form('bearings');ACT.fillsides(1)});await D(p,'apply:bearings');await D(p,'panel:rules');await D(p,'lawapply');await D(p,'edge:0');await p.fill('#road-0','12');await p.keyboard.press('Tab');await D(p,'useroles');await wait(p);
 let s=await st(p),k=await p.evaluate(()=>M.klass);t('4 the class is left unchosen',k==='',k);t('4 the verdict says what is missing',/area class/.test(s)&&!/Permitted/.test(s),s);t('4 the Site panel asks',/Choose the area class/.test(await p.innerText('#left')));
 await D(p,'panel:rules');const sel=p.locator('#left select[data-in="klass"]');t('4 it can be chosen in Rules',await sel.count()===1);await sel.selectOption('Built-up').catch(()=>{});await wait(p);s=await st(p);t('4 chosen: permitted',/Permitted/.test(s),s);await p.context().close();}
console.log(ok,'passed,',bad,'failed');await b.close();

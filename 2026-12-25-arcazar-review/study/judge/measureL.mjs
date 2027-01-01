import {chromium,open,SIZES,R} from './lib.mjs';import fs from 'fs';
const PAN={A:n=>`#wall [data-arg="${n}"]`,B:n=>`.boxes [data-do="box:${n}"]`,C:n=>`[data-do="panel:${n}"]`};
const CH={A:'[aria-label="Open the conversation"]',B:'[aria-label="Open the chat"]',C:'[aria-label="Open the conversation"]'};
const pick={A:'text',B:'',C:''};
const itemSel={A:'[data-item="i0"]',B:'[data-id="e0"]',C:'#panes [data-id="e0"]'};
const click=async(g,s)=>{await g.locator(s+':visible').first().click({timeout:3000})};
export const states=p=>({
 folded:async g=>{},rules:g=>click(g,PAN[p]('rules')),programme:g=>click(g,PAN[p]('programme')),chat:g=>click(g,CH[p]),
 site:g=>click(g,PAN[p]('site')),layers:g=>click(g,PAN[p]('layers')),issues:g=>click(g,PAN[p]('issues')),report:g=>click(g,PAN[p]('report')),
 names:async g=>{await g.keyboard.press({A:'n',B:'n',C:'l'}[p]);if(p==='C')await click(g,'[data-do="labels"]')},
 options:async g=>{if(p==='C')return click(g,'[data-do="ai:massing"]').then(()=>g.waitForTimeout(9000));await click(g,CH[p]);if(p==='A')await click(g,'[data-act="ask"][data-arg="massing"]');else{await click(g,'[data-do="form:massing"]');await click(g,'[data-do="makeOpts"]')}await g.waitForTimeout(9000)},
});
export const probeFn=()=>{
 const cv=document.createElement('canvas');cv.width=cv.height=1;const cx=cv.getContext('2d',{willReadFrequently:true});const memo={};
 const rgba=c=>memo[c]||(memo[c]=(()=>{cx.clearRect(0,0,1,1);cx.fillStyle=c;cx.fillRect(0,0,1,1);const d=cx.getImageData(0,0,1,1).data;return[d[0],d[1],d[2],d[3]/255]})());
 const st=document.createElement('style');st.textContent='*{pointer-events:auto!important}';document.head.append(st);
 const G=e=>e instanceof SVGElement&&!(e instanceof SVGSVGElement)&&e.tagName!=='g';
 const pm=new Map();const painted=e=>{let v=pm.get(e);if(v===undefined)pm.set(e,v=painted0(e));return v};const painted0=e=>{if(e.closest('#lead,#near'))return false;const c=getComputedStyle(e);if(c.visibility==='hidden'||+c.opacity===0)return false;return rgba(c.backgroundColor)[3]>.05||c.backgroundImage!=='none'||G(e)||/^(INPUT|SELECT|TEXTAREA|BUTTON|IMG|CANVAS)$/.test(e.tagName)||[...e.childNodes].some(n=>n.nodeType===3&&n.data.trim())};
 const top=(x,y)=>document.elementsFromPoint(x,y).find(painted);
 const PANES='#canvas,#panes';let n=0,k=0;
 for(let y=3;y<innerHeight;y+=6)for(let x=3;x<innerWidth;x+=6){k++;const e=top(x,y);if(!e||e.closest(PANES)||e.id==='stage'||e===document.body||e.id==='app'||e.id==='frame')n++}
 const free=+(n/k*100).toFixed(1);
 // visible part after scroll clipping
 const vis=e=>{let r=e.getBoundingClientRect(),a=[r.left,r.top,r.right,r.bottom];for(let q=e.parentElement;q;q=q.parentElement){const c=getComputedStyle(q);if(/auto|scroll|hidden|clip/.test(c.overflow+c.overflowX+c.overflowY)){const b=q.getBoundingClientRect();a=[Math.max(a[0],b.left),Math.max(a[1],b.top),Math.min(a[2],b.right),Math.min(a[3],b.bottom)]}}return a};
 const all=[...document.querySelectorAll('body *')].filter(e=>e.checkVisibility({visibilityProperty:true,opacityProperty:true})&&!e.closest(PANES)&&!(e instanceof SVGElement));
 const leaf=all.filter(e=>[...e.childNodes].some(n=>n.nodeType===3&&n.data.trim())||/^(INPUT|SELECT|TEXTAREA)$/.test(e.tagName));
 const nm=e=>((e.innerText||e.value||e.placeholder||e.getAttribute('aria-label')||e.tagName)+'').replace(/\s+/g,' ').slice(0,40);
 const covered=[],cut=[],small=[],contrast=[],out=[];
 for(const e of new Set([...leaf,...all.filter(e=>e.matches('button,input,select,textarea'))])){
  if(e.closest('.sr')||e.type==='checkbox'&&e.getBoundingClientRect().width<2)continue;
  const r=e.getBoundingClientRect(),v=vis(e);const w=v[2]-v[0],h=v[3]-v[1];if(w<3||h<5)continue;
  if(r.left<-1||r.right>innerWidth+1||(r.top<-1||r.bottom>innerHeight+1)&&h>r.height-1)out.push(nm(e));
  const y=(v[1]+v[3])/2;for(const x of [v[0]+3,(v[0]+v[2])/2,v[2]-3]){const t=top(x,y);if(t&&!e.contains(t)&&!t.contains(e)&&!t.closest('label')?.contains(e)){covered.push(nm(e)+' <- '+(t.closest('[id]')?.id||t.className)+':'+nm(t));break}}
  const c=getComputedStyle(e);
  if(h>=r.height-1&&(e.scrollWidth>e.clientWidth+1&&e.clientWidth>0&&(c.overflowX!=='visible'||e.tagName==='INPUT')))cut.push(nm(e)+` ${e.scrollWidth}>${e.clientWidth}`);
  const fs=parseFloat(c.fontSize);if(fs<11)small.push(nm(e)+' '+fs);
  if(e.disabled||e.closest('[disabled],[aria-disabled=true]'))continue;
  let bg=[0,0,0,0];const stack=[];for(let q=e;q;q=q.parentElement)stack.push(rgba(getComputedStyle(q).backgroundColor));
  let B=[document.documentElement.dataset.theme==='light'?255:0,,];B=[B[0],B[0],B[0]];for(const s of stack.reverse())B=B.map((b,i)=>b*(1-s[3])+s[i]*s[3]);
  const f=rgba(c.color);const F=B.map((b,i)=>b*(1-f[3])+f[i]*f[3]);
  const L=a=>{const[z,x,y]=a.map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*z+.7152*x+.0722*y};
  const a=L(F),b=L(B),q=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);const big=fs>=24||fs>=18.6&&+c.fontWeight>=700;
  if(q<(big?3:4.5)-.02)contrast.push(nm(e)+' '+q.toFixed(2));
 }
 const svgT=[...document.querySelectorAll('#canvas text,#panes text')].filter(e=>e.checkVisibility());const lab=[];
 for(const t of svgT){const f=parseFloat(getComputedStyle(t).fontSize)*(t.getScreenCTM()?.a||1);if(f<10.9)small.push('plan:'+t.textContent+' '+f.toFixed(1))}
 const bx=svgT.map(t=>[t.textContent,t.getBoundingClientRect(),t.closest('g')]);for(let i=0;i<bx.length;i++)for(let j=i+1;j<bx.length;j++){const a=bx[i][1],b=bx[j][1];const w=Math.min(a.right,b.right)-Math.max(a.left,b.left),h=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);if(w>2&&h>4&&bx[i][0]!==bx[j][0])lab.push(bx[i][0]+' x '+bx[j][0])}
 const D=document.documentElement;const scroll=D.scrollHeight>innerHeight||D.scrollWidth>innerWidth||scrollY>0||document.body.scrollTop>0;
 const tiny=all.filter(e=>e.matches('button,select,input,summary,[role=button],[role=tab]')).filter(e=>{const r=e.getBoundingClientRect(),v=vis(e);return v[3]-v[1]>5&&(r.width<23.5||r.height<23.5)&&e.type!=='checkbox'&&r.width>1}).map(e=>nm(e)+' '+Math.round(e.getBoundingClientRect().width)+'x'+Math.round(e.getBoundingClientRect().height));
 st.remove();return{free,covered,cut,small,contrast,out,lab,scroll,tiny}};
if(process.argv[1].endsWith('measureL.mjs')){
let r0;const b=await chromium.launch();const res={};
const t0=Date.now();for(const p of ['A','B','C'])for(const sz of SIZES)for(const th of ['light'])for(const[k,f]of Object.entries(states(p))){
 if(k==='options'&&sz[0]===1280)continue;
 const g=await open(b,p,sz,th);try{await f(g)}catch(e){console.log('FAIL',p,sz[0],k,e.message.split('\n')[0])}
 r0=await g.evaluate(()=>document.documentElement.dataset.theme);if(r0!=='light')console.log('NOT LIGHT',p,k);await g.mouse.move(sz[0]*.62,sz[1]*.12);await g.waitForTimeout(500);const r=await g.evaluate(probeFn);r.errs=g.errs;res[`${p} ${sz[0]} ${th} ${k}`]=r;await g.context().close();if(k==='folded')console.log(p,sz[0],th,Math.round((Date.now()-t0)/1000)+'s')}
fs.writeFileSync('measures-light.json',JSON.stringify(res,null,1));await b.close();
for(const p of ['A','B','C']){console.log('=====',p);for(const sz of SIZES)console.log(sz[0],'free',['folded','rules','programme','chat','options'].filter(k=>res[`${p} ${sz[0]} light ${k}`]).map(k=>k+' '+res[`${p} ${sz[0]} light ${k}`].free).join('  '));
 for(const key of ['covered','cut','small','contrast','out','lab','tiny','errs']){const m={};for(const[k,r]of Object.entries(res))if(k[0]===p)for(const x of r[key])(m[x]??=[]).push(k.slice(2));const e=Object.entries(m);console.log('--',key,e.length);for(const[x,w]of e.slice(0,14))console.log('  ',x,'|',w.length,w.slice(0,3).join('; '))}
 console.log('scroll',Object.entries(res).filter(([k,r])=>k[0]===p&&r.scroll).map(x=>x[0]))}
}

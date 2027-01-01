import { chromium } from '../judge/lib.mjs';
export const R='C:/Users/arpra/claude-api-apps/apps/2026-12-25-arcazar-review';
export const OUT=R+'/study/judge-C2/pic/';
export async function go({w=1440,h=900,touch=false,theme='light',p='C2',file='index.html'}={}){
 const b=await chromium.launch();const c=await b.newContext({viewport:{width:w,height:h},hasTouch:touch,isMobile:touch,acceptDownloads:true});
 const g=await c.newPage();g.errs=[];g.on('console',m=>{if(['error','warning'].includes(m.type()))g.errs.push(m.text())});g.on('pageerror',e=>g.errs.push('PAGEERROR '+(e.stack||e.message).slice(0,300)));
 g.on('request',r=>/^https?:/.test(r.url())&&g.errs.push('NET '+r.url()));
 await g.goto(`file:///${R}/prototypes/${p}/${file}`+(theme==='dark'&&file==='index.html'?'?theme=dark':''));await g.waitForTimeout(500);
 g.b=b;g.shot=n=>g.screenshot({path:OUT+n+'.jpg',type:'jpeg',quality:80});
 g.w=ms=>g.waitForTimeout(ms);
 g.name=(n,o={})=>g.getByRole(o.role||'button',{name:n,exact:o.exact??true}).first();
 g.ev=f=>g.evaluate(f);
 g.at=(x,y)=>g.evaluate(([x,y])=>{const s=toS([x,y]),b=document.querySelector('#pane-plan').getBoundingClientRect();return[s[0]+b.left,s[1]+b.top]},[x,y]);
 g.tap=async(x,y)=>{const[a,c]=await g.at(x,y);await g.mouse.click(a,c);await g.w(80)};
 g.pull=async(x,y,X,Y)=>{const a=await g.at(x,y),c=await g.at(X,Y);await g.mouse.move(...a);await g.mouse.down();await g.mouse.move((a[0]+c[0])/2,(a[1]+c[1])/2,{steps:4});await g.mouse.move(...c,{steps:4});await g.mouse.up();await g.w(100)};
 return g;}
export async function main(f){const t=Date.now();try{await f()}catch(e){console.log('FAIL',String(e.stack||e).slice(0,600))}console.log('sec',(Date.now()-t)/1000)}

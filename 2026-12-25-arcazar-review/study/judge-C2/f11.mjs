import{go,main}from'./lib.mjs';
await main(async()=>{const g=await go();await g.addScriptTag({path:'../../prototypes/C/inventory.js'}).catch(e=>console.log(e.message));
await g.addScriptTag({path:'../../prototypes/C2/check/states.js'});
const r=await g.ev(async()=>{window.FAST=1;const seen={},dos={};const pick=n=>{for(const e of document.querySelectorAll('[data-feature],[data-ctl]')){if(!e.checkVisibility())continue;const l=(e.getAttribute('aria-label')||e.innerText||'').replace(/\s+/g,' ').slice(0,60);for(const f of((e.dataset.feature||'')+' '+(e.dataset.ctl||'')).split(' '))if(f)seen[f]??=[n,l]}for(const e of document.querySelectorAll('[data-do]'))if(e.checkVisibility()&&e.getAttribute('aria-disabled')!=='true')dos[e.dataset.do]??=n};
for(const k in STATES){reset();S.page=null;try{STATES[k]()}catch(e){seen['ERR '+k]=[String(e),''];}await new Promise(r=>setTimeout(r,SLOW.includes(k)?900:5));draw();pick(k)}
return{seen,dos}});
const F=Object.keys(r.seen),need=[...Array(95).keys()].map(i=>'A'+String(i+1).padStart(2,'0')).concat([...Array(94).keys()].map(i=>'B'+String(i+1).padStart(2,'0')));
console.log('missing',need.filter(x=>!F.includes(x)),'ERR',F.filter(x=>x.startsWith('ERR')).map(x=>r.seen[x]));
let s=20261225;const rnd=()=>(s=(s*1103515245+12345)%2147483648)/2147483648;const pool=[...need],out=[];while(out.length<40)out.push(pool.splice(Math.floor(rnd()*pool.length),1)[0]);for(const x of out.sort())console.log(x,r.seen[x]?.join(' :: '));
const ctl=await g.ev(()=>Object.keys(CT));console.log('ctl',ctl.length,'missing',ctl.filter(c=>!F.includes(c)));
// do-nothing controls
const dead=await g.ev(async dos=>{const o=[];const snapS=()=>{const{cue,save,esc,act,...x}=S;return JSON.stringify([x,M,V.plan,V.iso])+document.querySelector('#page').innerHTML.length};for(const d in dos){if(/^(csv|xls|pdf|tokencopy|)$/.test(d.split(':')[0]))continue;reset();S.page=null;try{STATES[dos[d]]();}catch{continue}await new Promise(r=>setTimeout(r,SLOW.includes(dos[d])?900:1));draw();S.cue=null;const a=snapS();try{run(d)}catch(e){o.push(d+' ERR '+e.message);continue}if(snapS()===a)o.push(d+' @'+dos[d]+' cue:'+(S.cue?.t||''))}return o},r.dos);console.log('no change',dead);
console.log(g.errs.slice(0,5));await g.b.close()});

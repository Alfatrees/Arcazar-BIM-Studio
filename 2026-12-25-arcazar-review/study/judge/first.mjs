import {chromium,open,R} from './lib.mjs';
const b=await chromium.launch();
for(const p of ['A','B','C']){const g=await open(b,p);
await g.screenshot({path:`${R}/study/judge/tmp/first-${p}.png`});
console.log('==',p,g.errs);
console.log(await g.evaluate(()=>[...document.querySelectorAll('button,input,select,a,[role=button],[tabindex]')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.height&&getComputedStyle(e).visibility!='hidden'}).map(e=>{const r=e.getBoundingClientRect();return `${e.tagName}|${e.id||''}|${(e.innerText||'').replace(/\s+/g,' ').slice(0,40)}|${e.getAttribute('aria-label')||''}|${JSON.stringify({...e.dataset}).slice(0,90)}|${[r.x,r.y,r.width,r.height].map(Math.round)}`}).join('\n')));
}
await b.close();

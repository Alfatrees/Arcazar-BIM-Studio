import fs from 'fs';import vm from 'vm';import {R} from './lib.mjs';
const w={};vm.runInNewContext(fs.readFileSync(R+'/prototypes/A/features.js','utf8'),{window:w});const F=w.FEATURES;const k=Object.keys(F);const all=[...F.W,...F[k.find(x=>x!=='W'&&F[x].length===94)]];
let s=20261225;const rnd=()=>{s=(s*1103515245+12345)%2147483648;return s/2147483648};const idx=new Set();while(idx.size<40)idx.add(Math.floor(rnd()*all.length));
const name=i=>all[i].name;const id=(p,i)=>i<95?({A:'W'+String(i+1).padStart(2,'0'),B:'A'+(i+1),C:'A'+String(i+1).padStart(2,'0')}[p]):({A:'S',B:'B',C:'B'}[p]+(p==='B'?i-94:String(i-94).padStart(2,'0')));
const c={};for(const p of 'ABC')try{c[p]=JSON.parse(fs.readFileSync(`crawl-${p}.json`))}catch{c[p]=null}
for(const i of [...idx].sort((a,b)=>a-b)){console.log(`#${i+1} ${name(i)} [${all[i].now}]`);for(const p of 'ABC')if(c[p]){const f=c[p][id(p,i)];console.log('   ',p,id(p,i),f?`${f.n} | ${f.t} | ${f.at}`:'NOT SEEN')}}
for(const p of 'ABC')if(c[p]){const miss=all.map((x,i)=>[id(p,i),x.name]).filter(([d])=>!c[p][d]);console.log(p,'of 189 seen',189-miss.length,'missing',miss.map(m=>m.join(' ')).join('; '))}

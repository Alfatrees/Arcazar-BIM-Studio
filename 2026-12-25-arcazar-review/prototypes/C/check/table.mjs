import fs from 'fs';import {R,chromium,open} from './lib.mjs';
const rows=JSON.parse(fs.readFileSync('rows.json')),tasks=JSON.parse(fs.readFileSync('tasks.json')),inv=JSON.parse(fs.readFileSync('inventory.json'));
const b=await chromium.launch(),p=await open(b,1440,900);const planned=await p.evaluate(()=>{S.planned=true;openPanel('planned');return new Promise(r=>setTimeout(()=>r($$('#left [data-feature^=P]').map(e=>[e.dataset.feature,(e.querySelector('b,span')||e).textContent.trim(),(e.textContent.match(/B\d(\.\d+)?$/)||[''])[0]])),200));});
const when={sample:'',more:'narrow window',drawn:'an outline is unfinished',queued:'a tool waits in line',plot:'no bye-law yet',five:'a limit is broken',repair:'an issue is open',repaired:'a repair waits',running:'a run works',waiting:'a proposal waits',kept:'an option was kept'};
const c=s=>String(s).replace(/\|/g,'/');const part=k=>rows.filter(r=>r.id[0]===k).map(r=>`| ${r.id} | ${c(r.name)} | ${c(r.where)} | ${c(r.place)} | ${r.clicks} | ${when[r.from]} |`).join('\n');
const H='| Id | Feature | Where now | Where it goes | Clicks to it | Only when |\n| --- | --- | --- | --- | --- | --- |\n';
fs.writeFileSync(R+'/prototypes/C/where-everything-is.md',`# Prototype C: where everything is

Made by script from the inventory in \`study/01-our-screen.md\` and from a run that reached each feature by real presses at 1440 and at 1024 px. "Clicks to it" counts the presses until the feature is in sight, from the drawing with nothing open (or from the state in the last column). 0 means it is always in sight in that state. The id is the \`data-feature\` of the control in the page.

## The ten common tasks

Counted by script with real presses. The clicks of today are those of the study.

| Task | Clicks today | Clicks here | Fields filled here |
| --- | --- | --- | --- |
${tasks.map(t=>`| ${t[0].replace(/^(\d+) /,'$1. ')} | ${t[1]} | ${t[2]} | ${t[3]} |`).join('\n')}
| All ten | ${tasks.reduce((s,t)=>s+t[1],0)} | ${tasks.reduce((s,t)=>s+t[2],0)} | ${tasks.reduce((s,t)=>s+t[3],0)} |

## Controls that work today, first list (${rows.filter(r=>r.id[0]==='A').length})

${H}${part('A')}

## Controls that work today, second list (${rows.filter(r=>r.id[0]==='B').length})

${H}${part('B')}

## Planned tools (${planned.length})

All behind one switch, "Planned tools" in the account menu: 1 click to the menu, 1 to the switch, then they are listed in one panel. The finder (Ctrl+K) finds them by name too.

| Id | Tool | Planned for |
| --- | --- | --- |
${planned.map(x=>`| ${x[0]} | ${c(x[1]).replace(x[2]?new RegExp(x[2].replace('.','\\.')+'$'):'','')} | ${x[2]} |`).join('\n')}
`);
await b.close();
// check: every id of the table is a data-feature written in the page's own code or built from the inventory
const md=fs.readFileSync(R+'/prototypes/C/where-everything-is.md','utf8'),ids=[...md.matchAll(/^\| ([ABP]\d+) \|/gm)].map(m=>m[1]);
const want=JSON.stringify(inv).match(/"[ABP]\d+"/g)?.map(x=>x.slice(1,-1))||[];console.log('ids in the table',ids.length,'unique',new Set(ids).size,'inventory',new Set(want).size,'missing',[...new Set(want)].filter(i=>!ids.includes(i)));

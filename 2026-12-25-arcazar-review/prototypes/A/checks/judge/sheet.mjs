// node sheet.mjs out.png cols width img...
import {chromium} from './lib.mjs';import fs from 'fs';
export async function sheet(b,out,cols,w,imgs,labels){const c=await b.newContext({viewport:{width:cols*(w+8)+8,height:400}});const g=await c.newPage();
const h=imgs.map((f,i)=>`<figure style="margin:0"><figcaption style="font:600 22px Segoe UI;padding:4px 2px;color:#111">${labels?labels[i]:f.split('/').pop()}</figcaption><img style="width:${w}px;display:block" src="data:image/png;base64,${fs.readFileSync(f).toString('base64')}"></figure>`).join('');
await g.setContent(`<body style="margin:8px;background:#fff"><div style="display:grid;grid-template-columns:repeat(${cols},${w}px);gap:8px">${h}</div>`);await g.waitForTimeout(200);await g.screenshot({path:out,fullPage:true});await c.close()}
if(process.argv[1].endsWith('sheet.mjs')){const [,,o,c,w,...i]=process.argv;const b=await chromium.launch();await sheet(b,o,+c,+w,i);await b.close()}

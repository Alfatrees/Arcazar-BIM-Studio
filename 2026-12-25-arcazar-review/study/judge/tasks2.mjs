import {chromium,open} from './lib.mjs';const b=await chromium.launch();
const a=(x,y)=>`[data-act="${x}"]${y?`[data-arg="${y}"]`:''}`,d=x=>`[data-do="${x}"]`;
const seq={A:{7:[a('chat','open'),a('ask','massing'),'WAIT',a('keep','0')],8:['#wall [data-arg="report"]',a('reportFile','PDF'),'W4'],9:['#wall [data-arg="programme"]'],10:[a('view','both')]},
B:{7:[d('chat'),d('form:massing'),d('nEl:1'),d('nEl:2'),d('makeOpts'),'WAIT','[data-do^="keep"]'],8:[d('box:report'),d('report:PDF'),'W4'],9:[d('box:programme')],10:[d('view:both')]},
C:{7:[d('ai:massing'),'WAIT',d('keep:0')],8:[d('stage:report'),d('report'),'W4'],9:[d('panel:programme')],10:[d('view:both')]}};
for(const p of ['A','B','C'])for(const t of [7,8,9,10]){const g=await open(b,p);g.setDefaultTimeout(3000);let c=0,dl='';g.on('download',x=>dl=x.suggestedFilename());let e='';
 for(const s of seq[p][t]){if(s==='WAIT'){await g.waitForTimeout(9000);continue}if(s==='W4'){await g.waitForTimeout(3000);continue}try{await g.locator(s+':visible').first().click();c++;await g.waitForTimeout(150)}catch(x){e+=s+' '+x.message.split('\n')[0]}}
 await g.waitForTimeout(300);await g.screenshot({path:`tmp/T${t}-${p}.png`});console.log(p,t,'clicks',c,e,'download:',dl,(await g.locator({A:'#block',B:'[data-do="box:rules"]',C:'#status'}[p]).first().innerText()).replace(/\s+/g,' ').slice(0,120));await g.context().close()}
await b.close();

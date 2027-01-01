import {chromium,open,R} from '../check/lib.mjs';const b=await chromium.launch(),O=R+'/screenshots/prototype-C/';
for(const[w,h]of[[1440,900],[1024,768],[390,844]])for(const th of['dark','light']){const p=await open(b,w,h,th),id=`-${w}-${th}.png`,s=async n=>{await p.waitForTimeout(300);await p.screenshot({path:O+n+id})};
 await p.evaluate(()=>{M.els[2].cx=-1;openPanel('rules')});await s('31-over-the-plot-line');
 await p.evaluate(()=>{loadSample();M.klass='';M.edges.forEach(e=>e);S.tool='edges';S.stage='site';openPanel('site')});await s('32-area-class-missing');
 await p.evaluate(()=>{loadSample();choose(['e2']);refuse('850 km',null)});await s('33-size-refused');
 if(w===390){await p.evaluate(()=>{S.cue=null;loadSample()});await s('34-phone-folded');await p.evaluate(()=>openPanel('programme'));await s('35-phone-programme')}
 if(p.errs.length)console.log(w,th,p.errs);await p.context().close();}
const p=await(await b.newContext({viewport:{width:1440,height:900}})).newPage();const e=[];p.on('pageerror',x=>e.push(x.message));await p.goto('file:///'+R+'/prototypes/C/states.html');await p.waitForTimeout(600);await p.screenshot({path:O+'30-states.png',fullPage:true});console.log('states',e);await b.close();

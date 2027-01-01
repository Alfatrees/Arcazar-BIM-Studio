/* node look.mjs <size> <theme> <name> "<js>" : one picture */
import{open,here}from'./lib.mjs';const[,,s,t,n,js]=process.argv,{b,p}=await open(s,t);if(js)await p.evaluate(js);await p.waitForTimeout(500);await p.screenshot({path:here+'/pic/'+n+'.png'});console.log(p.errs.slice(0,6).join('\n')||'no errors',p.reqs.length);await b.close();

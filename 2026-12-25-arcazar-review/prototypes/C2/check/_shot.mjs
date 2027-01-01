import{open,here}from'./lib.mjs';const{b,p}=await open('desk');const s=n=>p.screenshot({path:here+'/pic/'+n+'.png'}),e=f=>p.evaluate(f),w=t=>p.waitForTimeout(t);
await e(()=>{const g=sides()[1];ACT.front(g.main);CHG.road(String(g.main),'6');S.panel=null;S.tool='select';S.cue=null;draw();});await s('z1');
await e(()=>{loadSample();choose([M.els.find(x=>/pavilion/i.test(x.name)).id]);start('change','Make it 5 floors');});await w(700);await s('z2');
await e(()=>{loadSample();start('massing','Two massing options');});await w(1100);await s('z3');
await p.setViewportSize({width:1024,height:768});await e(()=>{loadSample();S.rib='View';setTool('box');});await w(200);await s('z4');console.log(p.errs);await b.close();

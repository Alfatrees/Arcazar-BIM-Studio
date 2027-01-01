import{go,main}from'./lib.mjs';import{chromium,open}from'../judge/lib.mjs';
await main(async()=>{let g=await go();g.setDefaultTimeout(2500);const re=async()=>{await g.reload();await g.w(350)},C=s=>g.locator(s+':visible').first().click();
// bends 4 and 6 degrees by sides and angles
for(const b of[4,6]){await re();await C('[data-do="menu:project"]');await C('[data-ctl="file.project.new-project"]');await C('[data-do=create]');await C('[data-do="form:bearings"]');const R=Math.PI/180,x=10+10*Math.cos(b*R),y=10*Math.sin(b*R);const rows=[[90,10],[90-b,10],[0,20-y],[Math.atan2(-x,0)/R+360,x],[180,20]];for(let i=0;i<5;i++)await g.locator(`[data-k=b${i}]`).fill(rows[i][0].toFixed(3)+' '+rows[i][1].toFixed(3));await g.w(60);await C('[data-do="apply:bearings"]');await g.w(100);console.log('bend',b,await g.ev(()=>sides().map(s=>s.letter+' '+s.len.toFixed(2)+' b'+s.bend.toFixed(1))))}
await re();await C('#rail-issues');await C('[data-do="tab:issues:submit"]');await C('[data-do="fold:subb"]');console.log((await g.locator('#left').innerText()).replace(/\n+/g,' | ').slice(60,900));
// front road kept when front moves; road width drawn always 12
await re();await C('.t1:text-is("Site")');await C('#tools [data-do=setbacks]');await g.locator('#left [data-k^="road:"]').first().fill('6');await g.keyboard.press('Tab');await g.w(80);await g.keyboard.press('Escape');for(let i=0;i<3;i++)await C('[data-do="zoom:-1"]');console.log('road 6:',await g.ev(()=>[M.edges[0].road,[...document.querySelectorAll('#pane-plan text')].map(t=>t.textContent).filter(t=>/ROAD/.test(t))]));await g.shot('f12-road6');
// far-off cue covers flag D at 1440 with tool box + message
await re();await C('#tools [data-do="tool:box"]');await g.w(100);console.log('strip box',await g.ev(()=>{const c=document.querySelector('#cue').getBoundingClientRect();return[c.width,c.bottom,[...document.querySelectorAll('.enode')].map(e=>{const r=e.querySelectorAll('rect')[1].getBoundingClientRect();return e.textContent+(r.top<c.bottom&&r.left<c.right?' covered':'')})]}));await g.shot('f12-strip');
// layers, dark, broken rule pic
await g.b.close();
const b=await chromium.launch();const q=await open(b,'C',[1440,900],'light');await q.screenshot({path:'pic/C-start.jpg',type:'jpeg'});const bx=()=>q.evaluate(()=>{const r=document.querySelector('#chat').getBoundingClientRect();return Math.round(r.left)});const a=await bx();await q.locator('[data-do="panel:rules"]:visible').first().click();await q.waitForTimeout(400);console.log('C chat left',a,await bx());await b.close();
});

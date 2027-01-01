import{go,main}from'./lib.mjs';
const st=g=>g.ev(()=>JSON.stringify({els:M.els.filter(e=>e.kind==='element').map(e=>[e.name,+e.w.toFixed(3),+e.d.toFixed(3),e.floors]),rooms:M.rooms.length,view:S.view,tool:S.tool,cue:S.cue?.t,word:rules().word,sides:sides().map(s=>s.letter+' '+s.len.toFixed(3)+' '+s.role+' '+s.by+' b'+s.bend.toFixed(1))}));
await main(async()=>{const g=await go();g.setDefaultTimeout(2500);const re=async()=>{await g.reload();await g.w(350)},C=s=>g.locator(s+':visible').first().click();const f=l=>g.locator('#right .fl',{hasText:l}).locator('input').first();
const newp=async(ft)=>{await C('[data-do="menu:project"]');await C('[data-ctl="file.project.new-project"]');if(ft)await C('#page [data-do="units:ft"]');await g.locator('#newname').fill('Test');await C('[data-do=create]');await g.w(150)};
const rect=async(rows)=>{await C('[data-do="form:angles"]');for(let i=5;i>rows.length;i--)await C('[data-do="side:-1"]');for(let i=5;i<rows.length;i++)await C('[data-do="side:1"]');for(let i=0;i<rows.length;i++)await g.locator(`[data-k=a${i}]`).fill(rows[i]);await g.w(100);console.log('  form:',(await g.locator('#left .form [role=status]').innerText()));await C('[data-do="apply:angles"]');await g.w(200)};
// A feet plot 40 x 60
await newp(1);await rect(['40 90','60 90','40 90','60 90']);console.log('A feet 40x60:',await st(g),await g.locator('#pane-plan').textContent());await g.shot('f2-feet40');
// front = B
await g.locator('.enode').nth(1).click();await g.w(100);await g.locator('#left [data-k^="road:"]').first().fill('30');await g.keyboard.press('Tab');await C('[data-in=klass]');await g.locator('[data-in=klass]').selectOption('Built-up');await g.w(100);console.log('B front B:',await st(g));await C('#rail-rules');await C('[data-do=lawapply]');await g.w(200);await g.keyboard.press('Escape');await g.shot('f2-frontB');console.log('foot',await g.locator('#foot .figs').innerText(),await g.ev(()=>JSON.stringify(rules().limits.map(l=>[l.name,l.limit])) ));await C('#rail-rules');await g.w(100);console.log((await g.locator('#left').innerText()).slice(0,600));await g.shot('f2-frontB-rules');
// box in feet by dragging with snap
await C('.t1:text-is("Concept")');await C('#tools [data-do="tool:box"]');await g.pull(2,3,8.2,9);console.log('C feet box',await st(g));await g.shot('f2-feetbox');
// D plot whose first corner stands in the middle of a straight side
await re();await newp();await rect(['10 90','25 90','20 90','25 90','10 180']);console.log('D straight wrap:',await st(g));await g.shot('f2-wrap');
// E typed sides are rounded
await re();await newp();await rect(['10.03 90','20.02 90','10.03 90','20.02 90']);console.log('E 10.03x20.02',await st(g));
console.log(g.errs);await g.b.close()});

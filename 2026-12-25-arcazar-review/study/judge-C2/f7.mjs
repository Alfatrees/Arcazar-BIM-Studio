import{go,main}from'./lib.mjs';
const st=g=>g.ev(()=>JSON.stringify({els:M.els.map(e=>[e.name,+(e.w||0).toFixed(3),+(e.d||0).toFixed(3),+e.cx.toFixed(2),+e.cy.toFixed(2)]),rooms:M.rooms.length,tool:S.tool,sel:S.sel,panel:S.panel,chat:S.chat.open,view:S.view,only:S.only,menu:S.menu?.id,page:S.page,cue:S.cue?.t,word:rules().word,plot:M.plot&&polyArea(M.plot).toFixed(1)}));
await main(async()=>{const g=await go();g.setDefaultTimeout(2500);const re=async()=>{await g.reload();await g.w(350)},C=s=>g.locator(s+':visible').first().click();
// bow-tie plot by tracing
await C('.t1:text-is("Site")');await C('#tools [data-do="tool:trace"]');for(const p of[[0,0],[15,20],[15,0],[0,20]])await g.tap(...p);await g.keyboard.press('Enter');await g.w(150);console.log('bowtie',await st(g));await g.shot('f7-bowtie');
// room overlapping and crossing out
await re();await C('.t1:text-is("Architecture")');await C('#foot [data-do="level:2"]');await C('#tools [data-do="tool:room"]');const c=await g.ev(()=>outline(M.els[0]));console.log(c);await g.pull(3,7,9,12);await g.w(100);console.log('room1',await st(g));await g.pull(7,6,14,18.4);console.log('room2 overlap',await st(g));await g.pull(10,4,19,14);console.log('room3',await st(g));await g.shot('f7-rooms');
// drag main house: click takes room first
await re();await g.tap(6,21);await g.pull(6,21,-3,21);await g.w(100);console.log('drag pavilion out',await st(g),await g.locator('#rail-rules').innerText());await g.shot('f7-out');await g.keyboard.press('Control+z');console.log('undo',await st(g));
await re();await g.pull(4,10,6,11);console.log('drag house unselected',await st(g),await g.ev(()=>[V.plan.tx,V.plan.ty]));
await g.tap(4,10);console.log('tap house',await g.ev(()=>S.sel));await C('#right [data-do^="choose:"]');console.log('via crumb',await g.ev(()=>S.sel));await g.pull(4,10,4.5,10);console.log('drag house chosen',await st(g));
// Esc sequence with everything open
await re();await C('#rail-rules');await g.tap(6,21);await C('[aria-label="Open the conversation"]');await g.w(80);await g.shot('f7-all');for(let i=0;i<5;i++){await g.keyboard.press('Escape');await g.w(60);const s=JSON.parse(await st(g));console.log(' esc',i+1,s.sel,s.panel,s.chat,await g.ev(()=>document.activeElement.id||document.activeElement.tagName))}
// proposal + esc + view
console.log(g.errs);await g.b.close()});

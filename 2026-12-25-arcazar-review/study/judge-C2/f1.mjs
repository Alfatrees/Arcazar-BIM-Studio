import{go,main}from'./lib.mjs';
const st=g=>g.ev(()=>JSON.stringify({els:M.els.filter(e=>e.kind==='element').map(e=>[e.name,e.w,e.d,e.floors]),rooms:M.rooms.length,sel:S.sel,panel:S.panel,view:S.view,cue:S.cue?.t,undo:S.undo.length,word:rules().word}));
const vis=s=>s+':visible';
await main(async()=>{const g=await go();g.setDefaultTimeout(2500);
const re=async()=>{await g.reload();await g.w(350)};const f=l=>g.locator('#right .fl',{hasText:l}).locator('input').first();
// 1 lost click after typing
await g.tap(6,21);await f('Width').click();await f('Width').fill('7');await g.locator('[data-do="view:3d"]').click();await g.w(200);console.log('1 type then press 3D:',await st(g));
await re();await g.tap(6,21);await f('Width').click();await f('Width').fill('7');const bb=await g.locator('[data-do="view:3d"]').boundingBox();await g.mouse.move(bb.x+9,bb.y+9);await g.mouse.down();await g.w(60);await g.mouse.up();await g.w(200);console.log('1b slow:',await st(g));
await re();await g.tap(6,21);await f('Width').click();await f('Width').fill('7');await g.locator('#rail-rules').click();await g.w(200);console.log('1c rules:',await st(g));
// 2 stale draft after esc
await re();await g.tap(6,21);await f('Width').click();await f('Width').fill('99');await g.keyboard.press('Escape');await g.w(150);console.log('2 after esc',await st(g));await g.tap(6,21);console.log('  shown',await f('Width').inputValue(),await st(g));await g.shot('f1-stale');
// 3 key 0
await re();await g.keyboard.press('0');await g.w(100);console.log('3 key 0:',await st(g),await g.locator('[data-do=fit]').getAttribute('data-key'));
// 4 many floors
await re();await g.tap(6,21);await f('Floors').click();await f('Floors').fill('8');await g.keyboard.press('Enter');await g.w(150);console.log('4',await st(g));await g.locator('#foot .lvs button').first().click();await g.w(150);console.log('  levels:',await g.locator('#menu').innerText());await g.shot('f1-levels');await g.keyboard.press('Escape');await g.locator('#rail-views').click();await g.w(100);console.log('  views',(await g.locator('#left').innerText()).slice(0,200));await g.shot('f1-views');
// 5 slider floors to 1: rooms gone
await re();await g.keyboard.press('Escape');await g.ev(()=>0);await g.locator('#rail-elements').click();await g.locator('#left .nm',{hasText:'Main house'}).click();await g.w(100);await f('Floors').click();await f('Floors').fill('1');await g.keyboard.press('Enter');await g.w(150);console.log('5 floors 1:',await st(g),'| cue bar:',await g.locator('#cue').innerText());
// 6 floors 500, width 500
await f('Floors').click();await f('Floors').fill('500');await g.keyboard.press('Enter');await g.w(150);console.log('6',await st(g));await g.shot('f1-500');
console.log(g.errs);await g.b.close()});

import{go,main}from'./lib.mjs';
const st=g=>g.ev(()=>JSON.stringify({els:M.els.filter(e=>e.kind==='element').map(e=>[e.name,+e.w.toFixed(2),+e.d.toFixed(2),e.floors]),rooms:M.rooms.length,view:S.view,all:S.all,k:[+V.plan.k.toFixed(1),+V.plan.tx.toFixed(0)],chat:S.chat.open,prop:!!S.prop,prev:S.preview,run:S.run?.state,cue:S.cue?.t,word:rules().word}));
await main(async()=>{const g=await go();g.setDefaultTimeout(2500);const re=async()=>{await g.reload();await g.w(350)},C=s=>g.locator(s+':visible').first().click();
const ask=async t=>{if(!await g.ev(()=>S.chat.open))await C('[aria-label="Open the conversation"]');await g.locator('#ask').fill(t);await C('[data-do=send]')};
// A zoom then five
await g.mouse.move(700,400);await g.mouse.wheel(0,-400);await g.w(100);console.log('A before',await st(g));await ask('Make it 5 floors');await g.w(4000);console.log('A waiting',await st(g));await C('[data-do=keepchange]');await g.w(150);console.log('A kept',await st(g));await g.shot('f3-kept');await C('[data-do=undo]');await g.w(150);console.log('A undone',await st(g),(await g.locator('#chat').innerText()).slice(-200));
// B massing keep
await re();await ask('Massing options');await g.w(8500);console.log('B text',(await g.locator('#chat').innerText()).replace(/\n+/g,' | ').slice(0,900));await C('[data-do="keep:0"]');await g.w(200);console.log('B kept',await st(g),(await g.locator('#chat').innerText()).replace(/\n+/g,' | ').slice(-260),'CUE',await g.locator('#cue').innerText());await g.shot('f3-masskept');
await g.keyboard.press('Escape');await g.locator('.t1:text-is("Concept")').click();await C('[data-do=undo]');console.log('B undo',await st(g));
// C agent off
await re();await C('#top [data-do="menu:account"]');await C('#menu [data-do="page:agents"]');for(const a of['massing-designer','rule-verifier','quality-checker'])await C(`[data-do="agent:${a}"]`);await g.shot('f3-agentsoff');await g.keyboard.press('Escape');await ask('Make it 5 floors');await g.w(4000);console.log('C off:',await st(g),await g.ev(()=>JSON.stringify([S.agentsOff,S.run.steps.map(s=>s.agent)])));
console.log(g.errs);await g.b.close()});

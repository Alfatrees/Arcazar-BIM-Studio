import{go,main}from'./lib.mjs';
const V6=g=>g.ev(()=>JSON.stringify({k:+V.plan.k.toFixed(1),tx:+V.plan.tx.toFixed(0),ty:+V.plan.ty.toFixed(0),panel:S.panel,sel:S.sel,chat:S.chat.open,tool:S.tool,view:S.view}));
// overlap among plan labels, flags, bubbles, size boxes, noroom strip
const over=g=>g.ev(()=>{const L=[...document.querySelectorAll('#pane-plan .lab,#pane-plan .enode,#pane-plan .bub,#sizes .sz,.noroom,.north,#cue.on')].map(e=>{const poly=e.getBoundingClientRect();return[(e.innerText||e.textContent).replace(/\s+/g,' ').slice(0,26),poly,e]}),o=[];for(let i=0;i<L.length;i++)for(let j=i+1;j<L.length;j++){const a=L[i][1],b=L[j][1],w=Math.min(a.right,b.right)-Math.max(a.left,b.left),h=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);if(w>3&&h>3)o.push(L[i][0]+' x '+L[j][0]+' '+w.toFixed(0)+'x'+h.toFixed(0))}return o});
await main(async()=>{const g=await go();g.setDefaultTimeout(2500);const re=async()=>{await g.reload();await g.w(350)},C=s=>g.locator(s+':visible').first().click();
// zoom sweep
const seen={};for(const u of['m','ft']){await re();if(u==='ft')await C('[data-do="units:ft"]');for(let i=0;i<8;i++){await C('[data-do="zoom:-1"]')}for(let i=0;i<18;i++){for(const x of await over(g))(seen[u+' '+x]??=[]).push(await g.ev(()=>V.plan.k.toFixed(0)));if(i===0)await g.shot('f6-far-'+u);await C('[data-do="zoom:1"]');}}
console.log('overlaps metric/ft zoom sweep',Object.entries(seen).slice(0,25));
// sizes 7 mm, all labels
await re();await C('[data-do="menu:labels"]');for(const x of['areas'])await C(`[data-do="labelset:${x}"]`);await C('[data-do="labelsize:7"]');await g.keyboard.press('Escape');console.log('7mm',await over(g));await g.shot('f6-7mm');
// resize
await re();await g.mouse.move(700,400);await g.mouse.wheel(0,-600);await g.w(100);await C('#rail-rules');console.log('before',await V6(g));await g.setViewportSize({width:1300,height:850});await g.w(200);console.log('after resize',await V6(g));await g.shot('f6-resize');
await re();await g.mouse.move(700,400);await g.mouse.wheel(0,-600);await g.w(100);console.log('zoomed',await V6(g));await C('[data-do="view:both"]');await C('[data-do="view:plan"]');console.log('both and back',await V6(g));
await re();const a=await V6(g);await C('#rail-programme');await g.tap(9,16);await C('[data-do="toolsrow"]');await g.w(100);console.log(a,await V6(g));
// long names
await re();await C('#rail-site');await C('[data-do="fold:project"]');await g.locator('[data-in=pname]').fill('Residence for Mr and Mrs Venkataramanan-Krishnamurthy at Gomti Nagar Extension, Lucknow, phase two');await g.keyboard.press('Tab');await g.w(150);await g.shot('f6-longname');console.log('scroll',await g.ev(()=>[document.documentElement.scrollWidth,document.querySelector('#top').scrollWidth,[...document.querySelectorAll('.t1')].map(e=>e.textContent)]));
await g.tap(6,21);await g.locator('#right [data-in$=":name"]').fill('Garden pavilion with outdoor kitchen, store and guest washroom, first proposal');await g.keyboard.press('Tab');await g.w(150);await g.shot('f6-longel');console.log(await over(g));
console.log(g.errs);await g.b.close()});

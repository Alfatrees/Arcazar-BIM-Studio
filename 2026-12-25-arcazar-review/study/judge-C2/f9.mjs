import{go,main}from'./lib.mjs';
const st=g=>g.ev(()=>JSON.stringify({els:M.els.filter(e=>e.kind==='element').map(e=>[e.name,+e.w.toFixed(2),+e.d.toFixed(2),e.floors,+e.cx.toFixed(2),+e.cy.toFixed(2)]),sel:S.sel,tool:S.tool,cue:S.cue?.t}));
await main(async()=>{const g=await go();g.setDefaultTimeout(2500);const re=async()=>{await g.reload();await g.w(350)},C=s=>g.locator(s+':visible').first().click();
// chosen house, drag on its area
await g.tap(4,10);await C('#right [data-do^="choose:"]');const tx=await g.ev(()=>V.plan.tx);await g.pull(4,10,7,10);console.log('house chosen, drag',await st(g),'view moved',await g.ev(()=>V.plan.tx)-tx);
await re();await C('#rail-layers');
// chip left out
await re();await g.tap(6,21);await C('[aria-label="Open the conversation"]');await C('[data-do=nosel]');await C('[data-do="ai:five"]');await g.w(4000);console.log('chip out -> change on',await g.ev(()=>[S.run.change.id,byId(S.run.change.id).name]),await st(g));
// keyboard: count tabs from request to Keep & focus
await re();await g.keyboard.press('Control+k');await g.keyboard.type('Make it 5 floors');await g.keyboard.press('Enter');await g.w(4000);console.log('focus after run',await g.ev(()=>document.activeElement.innerText));await g.keyboard.press('Enter');await g.w(150);console.log(await st(g));
// keyboard focus order & visible
await re();const seq=[];for(let i=0;i<70;i++){await g.keyboard.press('Tab');seq.push(await g.ev(()=>{const e=document.activeElement,c=getComputedStyle(e);const s=e.closest('svg')&&getComputedStyle(e);return(e.getAttribute('aria-label')||e.innerText||e.tagName).slice(0,22).replace(/\n/g,' ')+'|'+(c.outlineStyle!=='none'&&parseFloat(c.outlineWidth)>0?'o':c.boxShadow!=='none'?'s':'-')}))}console.log(seq.join(' ; '));await g.shot('f9-focus');
await re();await g.locator('#pane-plan [data-id=e0]').focus();await g.keyboard.press('Tab');await g.keyboard.press('Shift+Tab');await g.w(100);await g.shot('f9-housefocus');
// kind of answer: natural language
await re();for(const t of['width 500','can the height be 20 m?','add a kitchen of 12 m2','5 floors']){await g.keyboard.press('Escape');await g.keyboard.press('Control+k');await g.locator('#ask').fill(t);await g.w(60);console.log(t,'=>',(await g.locator('#sug').innerText()).replace(/\n+/g,' / ').slice(0,160));if(t==='width 500'){await g.keyboard.press('Enter');await g.w(100);console.log(await st(g));}await g.locator('#ask').fill('');}
// stale cue pdf name, pdf button gives txt
await re();await C('#rail-report');let dl='';g.on('download',d=>dl=d.suggestedFilename());await C('[data-do=report]');await g.w(1800);console.log('pdf ->',dl,await g.locator('#cue').innerText());
// two docs: import -3
await C('#rail-programme');await C('[data-do="tab:programme:list"]');await C('[data-do=import]');await g.locator('[data-k=imp]').fill('Store, -3, 10');await C('[data-do=importgo]');console.log('import',await g.ev(()=>JSON.stringify(M.prog.at(-1))));
console.log(g.errs);await g.b.close()});

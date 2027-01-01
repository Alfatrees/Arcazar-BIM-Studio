import{go,main}from'./lib.mjs';
await main(async()=>{let g=await go();g.setDefaultTimeout(2500);let C=s=>g.locator(s+':visible').first().click();const bar=()=>g.locator('#chat').innerText();
await C('[aria-label="Open the conversation"]');await C('[data-do="ai:massing"]');await g.w(900);await C('#chat [data-do=stop]');await g.w(1200);console.log('open:',(await bar()).replace(/\n+/g,' | ').slice(0,200));await C('.ch [data-do=chat]');await g.w(150);console.log('folded after stop:',JSON.stringify(await bar()),await g.locator('#ask').getAttribute('placeholder').catch(()=>null));
await g.reload();await g.w(300);await C('[aria-label="Open the conversation"]');await C('[data-do="ai:five"]');await g.w(500);await C('.ch [data-do=chat]');await g.w(100);console.log('folded at work:',(await bar()).replace(/\n+/g,' '));await g.w(3500);console.log('folded waiting:',(await bar()).replace(/\n+/g,' '),await g.ev(()=>S.view));await g.shot('f13-wait');
// fold-out of the proposal: change zoom kept?
await g.reload();await g.w(300);await C('.t1:text-is("Site")');console.log('site tools',(await g.locator('#tools').innerText()).replace(/\n+/g,' '));
await g.b.close();
for(let i=0;i<2;i++){g=await go({w:390,h:844,touch:true,theme:'dark'});C=s=>g.locator(s+':visible').first().tap();await C('[aria-label="Open the conversation"]');await C('[data-do="ai:five"]');await g.w(4500);console.log('phone dark five ok',await g.ev(()=>S.run.state),g.errs);if(!i)await g.shot('f13-phdark');await g.b.close()}
});

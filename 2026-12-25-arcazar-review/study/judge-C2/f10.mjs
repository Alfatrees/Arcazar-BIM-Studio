import{go,main}from'./lib.mjs';
await main(async()=>{let g=await go();g.setDefaultTimeout(2500);const re=async()=>{await g.reload();await g.w(350)},C=s=>g.locator(s+':visible').first().click();
// typing while a run is at work
await C('[aria-label="Open the conversation"]');await g.locator('#ask').click();await g.keyboard.type('Make it 5 floors');await g.keyboard.press('Enter');await g.w(300);await g.keyboard.type('and then make the report please for the client',{delay:90});await g.w(300);console.log('box holds:',await g.locator('#ask').inputValue(),'| floors',await g.ev(()=>[M.els[0].floors,S.run.state,S.run.end,document.activeElement.innerText,S.tool,S.rib]));await g.shot('f10-type');
// queue text while waiting: new request drops the waiting proposal silently
await re();await C('[aria-label="Open the conversation"]');await C('[data-do="ai:five"]');await g.w(4000);await g.locator('#ask').fill('Make the feasibility report');await g.keyboard.press('Enter');await g.w(2500);console.log('waiting then ask:',(await g.locator('#chat .cl').innerText()).replace(/\n+/g,' | ').slice(0,420));
// feet view, room sizes; 3d; pan icon
await re();await C('[data-do="units:ft"]');await g.tap(4,10);await g.shot('f10-feet');await C('[data-do="view:3d"]');await g.w(150);await g.shot('f10-3d');console.log('pan icon == warn?',await g.ev(()=>[ICONS['hand-stop']===ICONS['alert-triangle'],ICONS['hand-stop']===ICONS['warn']]));
// feet: all decimals in screen text
console.log('ft text',await g.ev(()=>{const o=[];for(const k in TITLES){openPanel(k);const t=document.body.innerText;for(const m of t.matchAll(/.{0,25}\b\d+(\.\d+)? ?(m|ft)\b.{0,10}/g))o.push(k+':'+m[0])}for(const p of['agents','questions','database','projects','settings']){run('page:'+p);for(const m of document.querySelector('#page').innerText.matchAll(/.{0,25}\b\d+(\.\d+)? ?(m|ft)\b.{0,10}/g))o.push(p+':'+m[0])}return o}));
// questions: take back?
await re();await C('#rail-issues');await g.shot('f10-issues');await C('[data-do="tab:issues:submit"]');await g.w(80);await g.shot('f10-submit');console.log((await g.locator('#left').innerText()).replace(/\n+/g,' | ').slice(0,300));
// bends 4 / 6 deg
await g.b.close();
g=await go({theme:'light',file:'states.html',h:1000});await g.shot('f10-states');console.log('states',(await g.locator('body').innerText()).slice(0,1800),g.errs);await g.b.close();
});

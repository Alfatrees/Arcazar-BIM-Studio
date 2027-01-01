import{go,main}from'./lib.mjs';
await main(async()=>{const g=await go();g.setDefaultTimeout(3000);let c=0,tot=0;const d=x=>`[data-do="${x}"]`,k=x=>`[data-k="${x}"]`;
const D=async s=>{await g.locator(s+':visible').first().click();c++;await g.w(90)},F=async(s,v)=>{const l=g.locator(s+':visible').first();await l.click();await l.fill(v);await g.keyboard.press('Tab');c++;await g.w(90)},O=async(s,v)=>{await g.locator(s+':visible').first().selectOption({label:v});c+=2;await g.w(90)};
const T=async(n,f)=>{c=0;let e='';try{await f()}catch(x){e=x.message.split('\n')[0]+x.message.match(/locator\(.*/)?.[0]}tot+=c;console.log(n,c,e,await g.ev(()=>JSON.stringify([rules().word,figures(),S.tool,S.panel,M.rooms.length,S.cue?.t])));await g.shot('task'+n)};
await D(d('menu:project'));await D('[data-ctl="file.project.open-project"]');
await T(1,async()=>{await F('#newname','House');await D(d('create'))});
await T(2,async()=>{await D(d('form:bearings'));await F(k('coords'),'26.8508, 80.9993');let i=0;for(const r of['90 20','6.12 14.08','348.69 15.30','263.83 18.61','180 27'])await F(k('b'+i++),r);await D(d('apply:bearings'))});
await T(3,async()=>{await D('.enode');console.log(await g.ev(()=>JSON.stringify([S.edge,S.cue?.t,document.activeElement.id])));await F('#road-0','12');await O('[data-in=klass]','Built-up');await D('#rail-rules');await D(d('lawapply'));});
await T(4,async()=>{await g.keyboard.press('Escape');await g.keyboard.press('Escape');await D('.t1:text-is("Concept")');await D('#tools '+d('tool:box'));await F('#opt-w','14');await F('#opt-d','12');await F('#opt-floors','3');const p=await g.at(8.5,10.5);await g.mouse.click(...p);c++;});
await T(5,async()=>{});
await T(6,async()=>{await g.keyboard.press('Escape');await D('.t1:text-is("Architecture")');await D('#tools '+d('tool:grid'));await F('#opt-across','5 4 5');await F('#opt-along','4 4 4');await D(d('setgrid'));await O('[data-in=roomtype]','Living room');const p=await g.at(4,6.5);await g.mouse.click(...p);c++;});
await T(7,async()=>{await D('[aria-label="Open the conversation"]');await D(d('ai:massing'));await g.w(8500);await D(d('keep:0'))});
await g.b.close();
const seq={8:['#rail-report',d('report')],9:['#rail-programme'],10:[d('view:both')]};for(const n in seq){const q=await go();let m=0;q.on('download',x=>console.log('download',x.suggestedFilename()));for(const s of seq[n]){await q.locator(s+':visible').first().click();m++;await q.w(200)}await q.w(1800);tot+=m;console.log(n,m);await q.shot('task'+n);await q.b.close()}
console.log('TOTAL',tot)});

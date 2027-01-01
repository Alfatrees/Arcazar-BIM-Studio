"use strict";
/* The frame, the boxes standing on the band, the hand on the drawing, and the keys. */
let painting=0;function keepFocus(root,fn){const a=document.activeElement,on=root.contains(a)&&a!==root,k=on&&a.dataset.k,f=on&&!k&&a.dataset.focus,s=on&&a.selectionStart,e=on&&a.selectionEnd,v=on&&a.tagName==='INPUT'?a.value:null;painting++;try{fn()}finally{painting--}if(k){const n=$$('[data-k]',root).find(x=>x.dataset.k===k);if(n){n.focus({preventScroll:true});if(v!=null&&S.drafts[k]!=null)n.value=v;try{if(s!=null)n.setSelectionRange(s,e)}catch{}}}}
const topH=()=>$('#top').offsetHeight;

function paintTop(){const v=S.view;keepFocus($('#top'),()=>{$('#top').innerHTML=
  `<button class="ib word" data-do="menu:project" data-k="menu:project" aria-haspopup="menu" aria-expanded="${S.menu==='project'}" ${F('A1')}><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20L12 4l8 16M7.4 13.2h9.2"/></svg><b style="max-width:200px;overflow:hidden;text-overflow:ellipsis">${esc(S.m.name)}</b>${ico('chevron-down')}</button>
  <span class="soft small" style="min-width:46px;padding:0 4px" ${F('A2')} role="status">${S.save}</span>
  ${ib('arrow-back-up',S.undo.length?'Undo: '+esc(S.undo.at(-1).words):'Undo','undo',{key:'Ctrl+Z',f:F('A3')})}${ib('arrow-forward-up','Redo','redo',{key:'Ctrl+Y',f:F('A4')})}
  <span class="gap"></span>
  <div class="seg" role="group" aria-label="View" ${F('B9')}>${[['plan','Plan','A58 A60'],['3d','3D','A61'],['both','Both','A59']].map(([k,t,f])=>`<button data-do="view:${k}" data-k="view:${k}" aria-pressed="${v===k}" data-feature="${f}">${t}</button>`).join('')}</div>
  <button class="ib word" data-do="menu:view" data-k="menu:view" aria-haspopup="menu" aria-expanded="${S.menu==='view'}" data-tip="Views and levels" data-feature="A64 ${v==='3d'?'B23':'B17'}">${v==='3d'?'All levels':levelName(S.level)}${ico('chevron-down')}</button>
  ${S.readings&&v!=='3d'?`<span class="soft num" id="scale" style="min-width:48px;text-align:center;font-weight:450" data-tip="Scale of the plan" ${F('B15','B16')}></span>`:''}
  ${ib('minus','Zoom out','zoom:-1',{key:'−',f:F('B25')})}${ib('plus','Zoom in','zoom:1',{key:'+',f:F('B25')})}${ib('maximize','Fit the drawing in the free room','fit',{key:'Home',on:S.v.fit,f:F('B19')})}
  <span class="sep"></span>
  <button class="ib word" data-do="snap" data-k="snap" aria-pressed="${S.snap}" data-tip="Snap to every half metre: ${S.snap?'on':'off'}" ${F('B20')}>${ico('magnet')}<span>Snap</span></button>
  <button class="ib word" data-do="notes" data-k="notes" aria-pressed="${S.notes}" data-tip="Names, areas and sizes on the plan: ${S.notes?'on':'off'}" data-key="N" ${F('A73','B21')}>${ico('tag')}<span>Annotations</span></button>
  <span class="sep"></span>
  ${ib(S.theme==='dark'?'sun':'moon',S.theme==='dark'?'Light theme':'Dark theme','theme:'+(S.theme==='dark'?'light':'dark'),{f:F('A5')})}${ib('help','Help and keys','menu:help',{f:F('A6'),x:`aria-expanded="${S.menu==='help'}"`})}${ib('user-circle','Account and settings','menu:account',{f:F('A7'),x:`aria-expanded="${S.menu==='account'}"`})}`});
  const sc=$('#scale');if(sc)sc.textContent='1:'+scaleN()}

const ORDER={L:['edit','site','massing','rooms','programme'],R:['layers','values','rules','issues','report']};
const shownIn=s=>S.guest[s]||S.open[s];
function paintBand(){const v=verdict(),req=layoutFindings().filter(c=>c.severity==='required').length+(S.issues?S.issues.list.filter(i=>i.state!=='done').length:0);
  for(const s of ['L','R'])keepFocus($('#boxes'+s),()=>{$('#boxes'+s).innerHTML=ORDER[s].map(k=>{const b=BOX[k],on=S.open[s]===k,held=holds(k);
    const face=k==='rules'?`<span class="top"><span class="gauge" aria-hidden="true">${(v.lim||[0,0,0]).map(l=>l?`<i class="${l.over?'over':''}"><b style="width:${Math.min(100,l.used/l.max*100)}%"></b></i>`:'<i></i>').join('')}</span><span>Rules</span></span><span class="verdict ${v.state==='over'?'fault':''}">${v.word}</span>`:`${ico(b.icon)}<span>${b.name}</span>${k==='issues'&&req?`<span class="cnt">${req}</span>`:''}`;
    return`<button class="box ${k}" data-do="box:${k}" data-k="box:${k}" aria-expanded="${on}" data-tip="${k==='rules'?(v.state==='over'?v.broken.join(', ')+' not kept':v.state==='ok'?'Permitted on this plot and road. Every limit checked is kept':v.why):b.tip}${k==='issues'&&req?`. ${req} to look at`:''}" data-key="${b.key}" ${k==='rules'?`aria-label="Rules: ${v.word}"`:''} ${F(...b.f)}>${face}${held&&!on?'<i class="mark"></i>':''}</button>`}).join('')})}
/* A box holds while it is pinned, while something typed is not yet applied, or while a drawing in it is unfinished. */
const owner={box:'massing',bubble:'massing',free:'massing',room:'rooms',grid:'rooms',trace:'site',pin:'site',edge:'site',measure:'edit',move:'edit',rotate:'edit',stretch:'edit',corner:'edit',select:'edit'};
function holds(k){if(S.held[k])return'pinned';if(S.pts.length&&owner[S.tool]===k)return'draw';
  if(S.open[BOX[k].side]===k){const p=$(`#deck${BOX[k].side} .panel`);if(p&&$$('[data-k]',p).some(i=>S.drafts[i.dataset.k]!=null&&S.drafts[i.dataset.k]!==''))return'typed'}return null}
function paintDeck(s){const d=$('#deck'+s),k=S.open[s];if(!k){d.innerHTML='';d.dataset.k0='';return}
  const b=BOX[k],key=k+(S.tabs[k]||''),same=d.dataset.k0===key||(d.dataset.k0||'').startsWith(k),old=$('.body',d),top=d.dataset.k0===key&&old?old.scrollTop:0,why=holds(k);
  const other=S.queue;const note=why==='draw'?`<div class="held" role="status"><i class="dot"></i><span>${S.pts.length} ${S.pts.length===1?'corner is':'corners are'} not finished, so this box stays.${other?` Next: ${other}.`:''}</span>${other?btn('Clear the queue','clearQueue',{f:F('B14')}):''}</div>`:'';
  keepFocus(d,()=>{d.innerHTML=`<section class="panel ${same?'still':''}" data-panel="${k}" aria-label="${b.name}" style="${S.hgt?.[k]?`height:${S.hgt[k]}px`:`max-height:min(100%,${b.wide?'60vh':'440px'})`}"><header><h2>${b.name}</h2>${ib(S.held[k]?'pinned':'pin',S.held[k]?'Let it fold by itself again':'Hold this box open','hold:'+k,{on:!!S.held[k]})}${ib('chevron-down','Fold','box:'+k,{key:'Esc',f:F('B3','B4')})}</header>${b.tabs?`<div style="padding:0 12px 8px;flex:none">${seg(b.tabs.map(([v,t])=>[v,t+(k==='issues'?countOf(v):'')]),S.tabs[k],'tab:'+k,{wide:k!=='programme'})}</div>`:''}${note}<div class="body" tabindex="-1">${b.body()}</div><button class="grip" data-grip="${k}" data-k="grip" aria-label="Change the size of this box. Arrow keys" data-tip="Drag to change the size" ${F('B5')}></button></section>`});
  $('.body',d).scrollTop=top;d.dataset.k0=key}
const countOf=t=>{const n=t==='layout'?layoutFindings().length:t==='issues'?(S.issues?S.issues.list.filter(i=>i.state!=='done').length:0):0;return n?' '+n:''};
/* The three columns: a wide sheet may borrow the middle only while the chat is folded. */
function columns(){const w=innerWidth,cs=getComputedStyle(document.documentElement),side=328,cw=$('#deckC').offsetWidth,room=Math.floor((w-cw)/2)-8;
  const wR=S.open.R,wL=S.open.L,free=C.open?room:w-side-16;
  const want=k=>k?(S.wid?.[k]||BOX[k].wide||side):side;
  const L=Math.min(want(wL),Math.max(side,BOX[wL]?.wide||S.wid?.[wL]?free:side)),R=Math.min(want(wR),C.open?room:Math.max(side,w-(wL?L:0)-8));
  $('#deckL').style.width=Math.min(L,C.open?room:w-(wR?R:0)-8)+'px';$('#deckR').style.width=R+'px'}
function paintTag(){const t=$('#tag'),e=thing(S.sel);if(!e){t.innerHTML='';return}const r=!el(e.id),k=e.kind==='element',v=verdict(),over=k&&v.lim&&height(e)>15.005;
  keepFocus(t,()=>{t.innerHTML=`<h3><span>${esc(e.name)}</span>${ib('adjustments-horizontal','All its values','box:values')}</h3>`+
   (r?out('Area',area(shoe(e.pts)))+(()=>{const b=box(e.pts);return out('Size',size(b.x1-b.x0,b.y1-b.y0))})()+(()=>{const p=S.m.programme.find(p=>p.name===e.name);return p?out('Asked',area(p.area)):''})()
   :(e.shape==='box'?fld('Width','t.w',len(e.w),'val')+fld('Depth','t.d',len(e.d),'val'):e.shape==='bubble'?fld('Area','t.area',area(e.area),'val'):out('Area',area(foot(e))))+(k?fld('Floors','t.floors',e.floors,'val')+out('Height',`<span class="${over?'fault':''}">${len(height(e))}</span>`)+(over?`<p class="err">${len(15)} is allowed (clause 3.2.3)</p>`:''):`<div class="acts">${btn('Make it an element','promote:element')}</div>`))})}
function paintPanes(){$('#begin').hidden=!!(S.m.plot||S.m.els.length||S.open.L||C.open||S.tool);const v=S.view,three=`<div class="pane"><svg id="iso" tabindex="0" role="img" aria-label="3D view. Arrow keys turn it, Shift with arrows moves it"></svg>${v==='both'?`<div class="cap" style="left:10px"><span>3D: South-east</span>${ib('x','Close this view','view:plan',{f:F('B10')})}</div>`:''}<div class="views"><svg id="cube" width="64" height="64" viewBox="0 0 64 64" role="group" aria-label="View cube" ${F('B26')}></svg><div style="display:flex;gap:4px">${btn('South-east','look:SE')}</div>${seg([['orbit','Orbit'],['pan','Pan']],S.cam.mode,'orbit',{label:'What dragging does',f:F('B27')})}</div></div>`;
  const plan=`<div class="pane"><svg id="plan" tabindex="0" role="application" aria-label="Plan. Arrow keys move the view, or what is chosen" data-feature="B24 B33"></svg>${v==='both'?`<div class="cap" style="left:46px"><span>Plan: ${levelName(S.level)}</span>${ib('x','Close this view','view:3d',{f:F('B10')})}</div>`:''}</div>`;
  $('#panes').innerHTML=(v!=='3d'?plan:'')+(v!=='plan'?three:'');
  $('#north').hidden=v==='3d';$('#north').innerHTML=`<svg viewBox="0 0 32 40" width="32" height="40" role="img" aria-label="North"><g transform="rotate(${S.m.north} 16 22)"><path d="M16 8v26" stroke="var(--ink-2)" stroke-width="1.4"/><path d="M16 6l-4.5 9h9z" fill="var(--ink)"/></g><text x="26" y="14" font-size="12" font-weight="650" fill="var(--text)" text-anchor="middle">N</text></svg>`}
function paintPage(){const p=$('#page'),k=S.page;p.hidden=!k;$('#stage').inert=!!k;$('#band').inert=!!k;if(!k){p.innerHTML='';return}const P=PAGE[k],same=p.dataset.p===k,old=$('.body',p),t=same&&old?old.scrollTop:0;
  keepFocus(p,()=>{p.innerHTML=`<header><h1>${P[0]}</h1>${P[2]?'':`<button class="btn" data-do="page:" data-k="page:">${ico('x')}Back to the drawing</button>`}</header><div class="body">${P[1]()}</div>`});p.dataset.p=k;$('.body',p).scrollTop=t;if(!same)($('input,.btn',p)||p).focus({preventScroll:true})}
function paintMenu(){const m=$('#menu');if(!S.menu){m.innerHTML='';return}const had=$('.menu',m),a=$(`[data-do="menu:${S.menu}"]`).getBoundingClientRect(),right=a.left>innerWidth/2+200;
  keepFocus(m,()=>{m.innerHTML=`<div class="menu" role="${S.menu==='help'||S.menu==='view'||S.newOpen?'dialog':'menu'}" aria-label="${S.menu}" style="${right?`right:${Math.max(0,innerWidth-a.right)}px`:`left:${Math.max(0,a.left)}px`}">${MENU[S.menu]()}</div>`});
  if(!had){const f=$('.mi[data-do],input',m);if(f&&S.byKey)f.focus()}}
function refresh(){document.documentElement.dataset.theme=S.theme;document.documentElement.dataset.density=S.density;document.documentElement.dataset.motion=S.motion==='reduced'?'reduced':'full';document.body.classList.toggle('viewonly',S.viewonly);
  if(S.sel&&!thing(S.sel))S.sel=null;if(S.level>=topLevel())S.level=0;
  /* a value refused for one thing never stands beside another */
  if(S.sel!==S.selWas){S.selWas=S.sel;for(const k in S.drafts)if(/^[tv]\./.test(k)){delete S.drafts[k];if(S.bad===k)S.bad=null}}
  paintTop();paintPanes();paintChat();columns();paintDeck('L');paintDeck('R');paintBand();paintTag();paintPage();paintMenu();
  let lv=$('#leave');if(S.viewonly&&!lv){lv=document.createElement('button');lv.id='leave';lv.className='ib word';lv.dataset.do='viewonly';lv.textContent='Leave View only (Esc)';document.body.append(lv)}else if(!S.viewonly&&lv)lv.remove();
  $('#credits').classList.toggle('off',!layerOn('map')||!S.m.pin||!!S.open.L);
  if(S.v.fit)fitNow();draw();hint()}
let sayT;function say(t,act){const s=$('#say');s.innerHTML=`<span>${esc(t)}</span>${act||''}`;s.hidden=false;clearTimeout(sayT);sayT=setTimeout(()=>s.hidden=true,act?7000:3200)}

/* ---------- guidance stands beside the pointer ---------- */
const NEXT=()=>{const t=S.tool,n=S.pts.length,r=S.opt.room,c=S.cur;switch(t){
  case'box':return['Click to place the box',`${len(S.opt.box.w)} × ${len(S.opt.box.d)}`];case'bubble':return['Click to place the bubble',area(S.opt.bubble.area)];
  case'free':return n?[n<3?'Click the next corner':'Next corner, or Enter to close',c?len(Math.hypot(c[0]-S.pts.at(-1)[0],c[1]-S.pts.at(-1)[1])):'']:['Click the first corner'];
  case'trace':return n?[n<3?'Click the next corner of the plot':'Next corner, or Enter to close',c?len(Math.hypot(c[0]-S.pts.at(-1)[0],c[1]-S.pts.at(-1)[1])):'']:['Click the first corner of the plot'];
  case'room':if(!r.type)return['Choose a room type first'];if(!n)return[`Click a corner of ${r.name}`];return r.how==='Rectangle'?['Click the opposite corner',c?`${len(Math.abs(c[0]-S.pts[0][0]))} × ${len(Math.abs(c[1]-S.pts[0][1]))}, ${area(Math.abs((c[0]-S.pts[0][0])*(c[1]-S.pts[0][1])))}`:'']:[n<3?'Click the next corner':'Next corner, or Enter to close'];
  case'grid':return['Click in the element','The grid takes its lower left corner'];case'measure':return n?['Click the other end',c?len(Math.hypot(c[0]-S.pts[0][0],c[1]-S.pts[0][1])):'']:['Click where to measure from'];case'pin':return['Click where the plot is'];case'edge':return['Press the edge that faces the road'];
  case'move':return[S.sel?'Drag to move it':'Choose an item to move'];case'rotate':return[S.sel?'Drag to turn it':'Choose an item to turn'];case'stretch':return[S.sel?'Drag a side or a corner':'Choose an item to stretch'];case'corner':return[S.sel?(el(S.sel)?.shape==='free'?'Drag a corner':'Only a free shape has corners to move'):'Choose a free shape'];}return null};
function hint(ev){const h=$('#hint'),t=NEXT();if(!t||S.page||S.viewonly){h.hidden=true;return}h.innerHTML=`<b>${esc(t[0])}</b>${t[1]?esc(t[1]):''}`;h.hidden=false;const st=stage(),p=S.ptr;
  if(p&&p.on){let x=p.x+18,y=p.y+18;if(x+h.offsetWidth>st.width-4)x=p.x-h.offsetWidth-14;if(y+h.offsetHeight>st.height-4)y=p.y-h.offsetHeight-14;h.style.left=x+'px';h.style.top=y+'px';h.style.transform=''}else{h.style.left='50%';h.style.top='46px';h.style.transform='translateX(-50%)'}}

/* ---------- opening and folding ---------- */
function openBox(k,keepOther){const s=BOX[k].side;S.last={L:S.open.L,R:S.open.R,chat:C.open};
  for(const x of ['L','R']){const o=S.open[x];if(o&&o!==k&&!keepOther&&!(x!==s&&holds(o))){if(x===s&&holds(o)==='draw'){say('A drawing is unfinished: its box stays marked until you finish or discard it.')}if(x===s&&S.held[o])S.back={...S.back,[s]:o};S.open[x]=null}}
  S.open[s]=k;if(S.ghost&&k!=='values')S.ghost=null}
function foldBox(k){const s=BOX[k].side;if(S.open[s]===k){S.open[s]=null;const b=S.back?.[s];if(b&&b!==k&&S.held[b]){S.open[s]=b}if(S.back)S.back[s]=null}}
function clickAway(){let ch=false;for(const s of ['L','R']){const k=S.open[s];if(k&&!holds(k)&&!(S.tool&&owner[S.tool]===k&&S.tool!=='select')){foldBox(k);ch=true}}return ch}

/* ---------- the tools on the drawing ---------- */
const LABEL={box:'Box',bubble:'Bubble',free:'Free shape',room:'Room',grid:'Grid',trace:'Trace',measure:'Measure',pin:'Drop pin',select:'Select',move:'Move',rotate:'Rotate',stretch:'Stretch',corner:'Move a corner'};
function setTool(t){if(S.pts.length&&t!==S.tool){S.queue=LABEL[t];S.queueTool=t;const k=owner[S.tool];if(S.open[BOX[k].side]!==k)openBox(k);refresh();say(`Next: ${LABEL[t]}. Finish the corners, or discard them.`,`<button data-do="discard">Discard</button><button data-do="clearQueue">Clear the queue</button>`);return}
  S.tool=t==='select'?null:t;S.pts=[];S.cur=null;S.meas=null;S.ghost=null;if(['free','room','box','bubble','trace','grid','measure','pin'].includes(t))S.sel=null;
  const k=owner[t];if(['room','grid','box','bubble','free','trace'].includes(t)&&S.open[BOX[k].side]!==k)openBox(k);
  if(t==='room'&&!S.opt.room.type){const r=S.m.programme.find(r=>!placedOf(r.name));if(r)Object.assign(S.opt.room,{type:r.type,name:r.name})}
  if(t==='pin'||t==='trace')S.v.fit=S.m.plot?S.v.fit:false;
  if(S.view==='3d'&&t!=='select')S.view='plan';refresh();
  const first={box:'box.w',bubble:'bubble.area',grid:'grid.across'}[t];if(first){const i=$(`[data-k="${first}"]`);if(i){i.focus({preventScroll:true});i.select()}}else if(!S.byKey||t==='select')$('#plan')?.focus({preventScroll:true})}
function endTool(){S.pts=[];S.cur=null;const q=S.queueTool;S.queue=S.queueTool=null;if(q)setTool(q);else refresh()}
function finish(){const t=S.tool,p=S.pts;if(p.length<3)return;
  if(t==='free'){const c=mid(p),id=uid('s');S.pts=[];commit('Draw a free shape',m=>m.els.push({id,kind:'sketch',shape:'free',name:'Free shape '+(m.els.filter(e=>e.shape==='free').length+1),cx:c[0],cy:c[1],pts:p.map(q=>[q[0]-c[0],q[1]-c[1]]),rot:0,floors:null,fh:3}));S.sel=id;S.tool=null}
  else if(t==='trace'){S.pts=[];S.tool=null;setPlot(p,'by tracing')}
  else if(t==='room')return placeRoom(p);endTool()}
function setPlot(p,how){let a=0;p.forEach(([x,y],i)=>{const q=p[(i+1)%p.length];a+=x*q[1]-q[0]*y});if(a<0)p=p.slice().reverse();commit('Set the plot, '+how,m=>{m.plot={pts:p.map(q=>q.map(n=>Math.round(n*1000)/1000)),how,roles:p.map(()=>null),roads:p.map(()=>null)}});S.v.fit=true;S.folds.site='edges';refresh()}
function placeRoom(p){const o=S.opt.room,host=S.m.els.find(e=>e.kind==='element'&&S.level<e.floors&&p.every(q=>{const l=toLocal(e,q),b=box(local(e));return l[0]>=b.x0-.3&&l[0]<=b.x1+.3&&l[1]>=b.y0-.3&&l[1]<=b.y1+.3}));
  if(!host){S.pts=[];say('A room must stand inside an element on this level. Start again inside its outline.');refresh();return}
  const pts=p.map(q=>toLocal(host,q)),id=uid('r'),name=o.name;S.pts=[];commit('Draw '+name,m=>{m.rooms.push({id,el:host.id,level:S.level,name,type:o.type,pts})});S.roomsChanged=true;
  const n=S.m.programme.find(r=>!placedOf(r.name));S.opt.room.type=n?n.type:null;S.opt.room.name=n?n.name:null;endTool()}
function planClick(p,ev){const q=snap(p),t=S.tool,o=S.opt;
  if(t==='box'){const id=uid('b'),b=o.box;commit('Place a box',m=>m.els.push({id,kind:b.element?'element':'sketch',shape:'box',name:(b.element?'Element ':'Box ')+(m.els.length+1),cx:q[0],cy:q[1],w:b.w,d:b.d,rot:0,floors:b.element?b.floors:null,fh:b.fh}));S.sel=id;S.tool=null;foldIf('massing');refresh();return}
  if(t==='bubble'){const id=uid('b');commit('Place a bubble',m=>m.els.push({id,kind:'sketch',shape:'bubble',name:'Bubble '+(m.els.length+1),cx:q[0],cy:q[1],area:o.bubble.area,rot:0,floors:null,fh:3}));S.sel=id;S.tool=null;foldIf('massing');refresh();return}
  if(t==='free'||t==='trace'){const f=S.pts[0];if(S.pts.length>2&&Math.hypot(f[0]-q[0],f[1]-q[1])*S.v.s<10)return finish();S.pts.push(q);refresh();return}
  if(t==='room'){if(!o.room.type){say('Choose a room type in the Rooms box first.');return}if(o.room.how==='Rectangle'){if(!S.pts.length){S.pts=[q];S.cur=q;refresh();return}const a=S.pts[0];if(Math.abs(a[0]-q[0])<.3||Math.abs(a[1]-q[1])<.3)return;const x0=Math.min(a[0],q[0]),x1=Math.max(a[0],q[0]),y0=Math.min(a[1],q[1]),y1=Math.max(a[1],q[1]);return placeRoom([[x0,y0],[x1,y0],[x1,y1],[x0,y1]])}
    const f=S.pts[0];if(S.pts.length>2&&Math.hypot(f[0]-q[0],f[1]-q[1])*S.v.s<10)return finish();S.pts.push(q);refresh();return}
  if(t==='grid'){const e=S.m.els.find(e=>e.kind==='element'&&inside(p,poly(e)));if(!e){say('Click inside an element: the grid belongs to it.');return}commit('Set the grid',m=>{m.grid={el:e.id,across:parseBays(o.grid.across),along:parseBays(o.grid.along)}});S.tool=null;setTool('room');return}
  if(t==='measure'){if(!S.pts.length){S.meas=null;S.pts=[q];S.cur=q}else{S.meas=[S.pts[0],q];S.pts=[]}refresh();return}
  if(t==='pin'){commit('Set the site pin',m=>{m.pin=m.pin||{lat:26.8508,lon:80.9993};m.pin={lat:m.pin.lat+p[1]/110800,lon:m.pin.lon+p[0]/99400,how:'dropped'}});S.tool=null;S.folds.site='plot';refresh();return}}
const foldIf=k=>{if(!S.held[k])foldBox(k)};
function pick(id){S.sel=id;const r=room(id);if(r)S.level=r.level;S.ghost=null}

function bindStage(){const st=$('#stage');let g=null;const fingers=new Map();
  st.addEventListener('pointerdown',ev=>{const pl=ev.target.closest('#plan'),is=ev.target.closest('#iso');if(!pl&&!is)return;if(S.menu){S.menu=null;paintMenu()}
    fingers.set(ev.pointerId,[ev.clientX,ev.clientY]);if(fingers.size===2){const[a,b]=[...fingers.values()];g={pinch:Math.hypot(a[0]-b[0],a[1]-b[1]),s:S.v.s};return}
    const base={x:ev.clientX,y:ev.clientY,moved:false,target:ev.target,pl:!!pl};
    if(is){g={...base,k:'iso',cam:{...S.cam},pan:S.cam.mode==='pan'||ev.shiftKey||ev.button};st.setPointerCapture(ev.pointerId);return}
    const p=toPlan(ev.clientX,ev.clientY),h=ev.target.closest('[data-h]'),rh=ev.target.closest('[data-rh]'),gh=ev.target.closest('[data-grid]'),it=ev.target.closest('.it');
    const drawing=S.tool&&!['move','rotate','stretch','corner'].includes(S.tool);
    if(ev.button===1||ev.button===2)g={...base,k:'pan',v:{...S.v}};
    else if(!drawing&&h)g={...base,k:'handle',h:h.dataset.h,m0:clone(S.m),p};
    else if(!drawing&&rh)g={...base,k:'wall',h:+rh.dataset.rh,m0:clone(S.m),p};
    else if(gh)g={...base,k:'grid',h:gh.dataset.grid,m0:clone(S.m),p};
    else if(!drawing&&(S.tool==='rotate'||S.tool==='move')&&S.sel&&el(S.sel))g={...base,k:S.tool==='rotate'?'turn':'drag',m0:clone(S.m),p,id:S.sel};
    else if(!drawing&&it&&(it.dataset.id===S.sel||(room(it.dataset.id)&&room(it.dataset.id).el===S.sel))&&el(S.sel))g={...base,k:'drag',m0:clone(S.m),p,id:S.sel};
    else g={...base,k:'pan',v:{...S.v}};
    st.setPointerCapture(ev.pointerId)});
  st.addEventListener('pointermove',ev=>{const r=st.getBoundingClientRect(),over=!!ev.target.closest('#plan')||!!g;S.ptr={x:ev.clientX-r.left,y:ev.clientY-r.top,on:over&&ev.pointerType!=='touch'};
    if(fingers.has(ev.pointerId)){fingers.set(ev.pointerId,[ev.clientX,ev.clientY]);if(fingers.size===2&&g&&g.pinch){const[a,b]=[...fingers.values()];S.v.s=Math.max(1,Math.min(200,g.s*Math.hypot(a[0]-b[0],a[1]-b[1])/g.pinch));S.v.fit=false;draw();return}}
    if(S.tool&&$('#plan')&&!g){S.cur=snap(toPlan(ev.clientX,ev.clientY));if(['box','bubble'].includes(S.tool)||S.pts.length)drawPlan();hint();return}
    if(!g||g.pinch){hint();return}const dx=ev.clientX-g.x,dy=ev.clientY-g.y;if(!g.moved&&Math.hypot(dx,dy)<4)return;if(!g.moved){g.moved=true;S.drag=g.k!=='pan'&&g.k!=='iso'}
    if(g.k==='iso'){S.cam=g.pan?{...S.cam,ox:g.cam.ox+dx,oy:g.cam.oy+dy}:{...S.cam,yaw:g.cam.yaw+dx*.4,pitch:Math.max(-90,Math.min(90,g.cam.pitch+dy*.3))};drawIso();placeTag();return}
    if(g.k==='pan'){S.v={...g.v,x:g.v.x-dx/g.v.s,y:g.v.y+dy/g.v.s,fit:false};draw();return}
    const p=toPlan(ev.clientX,ev.clientY),d=[p[0]-g.p[0],p[1]-g.p[1]];S.m=clone(g.m0);const e=el(g.id||S.sel);
    if(g.k==='drag'){const n=snap([e.cx+d[0],e.cy+d[1]]);const o=S.snap?[e.cx%.5,e.cy%.5]:[0,0];e.cx=S.snap?Math.round((e.cx+d[0]-o[0])*2)/2+o[0]:n[0];e.cy=S.snap?Math.round((e.cy+d[1]-o[1])*2)/2+o[1]:n[1]}
    if(g.k==='turn'||(g.k==='handle'&&g.h==='rot')){const a=Math.atan2(p[0]-e.cx,p[1]-e.cy)*180/Math.PI,a0=g.h==='rot'?0:Math.atan2(g.p[0]-e.cx,g.p[1]-e.cy)*180/Math.PI,r0=e.rot||0;let r=g.h==='rot'?-a:r0-(a-a0);e.rot=((S.snap?Math.round(r/15)*15:Math.round(r*10)/10)%360+360)%360}
    else if(g.k==='handle')stretch(e,+g.h,toLocal(e,p));
    if(g.k==='wall')moveWall(room(S.sel),g.h,d);
    if(g.k==='grid')moveGrid(g.h,g.h[0]==='a'?d[0]:d[1]);
    const lv=verdict();draw();paintBand();S.ptr.on=true;const hh=$('#hint');hh.hidden=false;const sz=e&&g.k==='handle'&&g.h!=='rot'?(e.shape==='box'?`${len(e.w)} × ${len(e.d)}`:area(foot(e))):g.k==='drag'?`${len(d[0])}, ${len(d[1])}`:e&&(g.k==='turn'||g.h==='rot')?(e.rot||0).toFixed(1)+'°':'';hh.innerHTML=`<b>${sz||'Drag'}</b>${lv.state==='over'?lv.word:''}`;const r2=S.ptr;hh.style.transform='';hh.style.left=Math.min(r2.x+18,r.width-170)+'px';hh.style.top=Math.min(r2.y+18,r.height-60)+'px'});
  const up=ev=>{fingers.delete(ev.pointerId);const G=g;if(!G)return;if(G.pinch){if(!fingers.size)g=null;return}g=null;S.drag=false;
    if(ev.type==='pointercancel'){if(G.m0)S.m=G.m0;refresh();return}
    if(G.moved){if(G.m0){const m1=S.m;S.m=G.m0;const W={drag:'Move',turn:'Turn',handle:G.h==='rot'?'Turn':'Stretch',wall:'Change the size of',grid:'Move a grid line of'}[G.k];commit(`${W} ${thing(G.id||S.sel)?.name||'the grid'}`,()=>{S.m=m1})}else if(G.k!=='pan'||G.pl){paintTop();draw()}return}
    if(!G.pl){const it=G.target.closest('[data-id]');if(G.target.closest('[data-do]'))return;clickAway();if(it)pick(it.dataset.id);else S.sel=null;refresh();return}
    const p=toPlan(ev.clientX,ev.clientY),ed=G.target.closest('[data-edge]');if(ed){setFront(+ed.dataset.edge);return}
    if(S.tool&&!['move','rotate','stretch','corner'].includes(S.tool)){planClick(p,ev);return}
    if(G.target.closest('.hd,.gh'))return;const it=G.target.closest('.it');const was=S.sel;
    if(it){const id=it.dataset.id,r=room(id);clickAwayPick(id);S.sel=r&&!(S.open.L==='rooms'||was===r.el||room(was)?.el===r.el||S.hotRooms)?r.el:id;if(r&&S.sel===id)S.level=r.level}else{clickAway();S.sel=null;S.meas=null}S.ghost=null;refresh()};
  st.addEventListener('pointerup',up);st.addEventListener('pointercancel',up);
  st.addEventListener('pointerleave',()=>{if(S.ptr)S.ptr.on=false;hint()});
  st.addEventListener('contextmenu',e=>e.preventDefault());
  st.addEventListener('wheel',ev=>{const pl=ev.target.closest('#plan'),is=ev.target.closest('#iso');if(!pl&&!is)return;ev.preventDefault();const k=Math.exp(-ev.deltaY*.0015);if(is){S.cam.s=Math.max(2,Math.min(120,S.cam.s*k));S.v.fit=false;draw();paintTop();return}zoomAt(k,ev.clientX,ev.clientY)},{passive:false})}
/* a box for reading what is chosen stays when another thing is chosen; the others fold */
function clickAwayPick(){for(const s of ['L','R']){const k=S.open[s];if(k&&!['values','rooms','edit'].includes(k)&&!holds(k))foldBox(k)}}
function zoomAt(k,cx,cy){const r=$('#plan').getBoundingClientRect();cx??=r.left+r.width/2;cy??=r.top+(r.height-chatH())/2;const a=toPlan(cx,cy);S.v.s=Math.max(.8,Math.min(220,S.v.s*k));const b=toPlan(cx,cy);S.v.x+=a[0]-b[0];S.v.y+=a[1]-b[1];S.v.fit=false;draw();paintTop()}
function stretch(e,i,p){const q=S.snap?p.map(n=>Math.round(n*2)/2):p;if(e.shape==='free'){e.pts[i]=q;return}if(e.shape==='bubble'){e.area=Math.max(1,Math.PI*(p[0]**2+p[1]**2));return}
  const c={0:[-1,-1],1:[0,-1],2:[1,-1],3:[1,0],4:[1,1],5:[0,1],6:[-1,1],7:[-1,0]}[i],w0=e.w,d0=e.d;let w=e.w,d=e.d,ox=0,oy=0;const near=n=>S.snap?Math.max(1,Math.round(n*2)/2):Math.max(1,n);
  if(c[0]){w=near(c[0]*p[0]+w0/2);ox=c[0]*(w-w0)/2}if(c[1]){d=near(c[1]*p[1]+d0/2);oy=c[1]*(d-d0)/2}const o=turn([ox,oy],e.rot||0);e.w=w;e.d=d;e.cx+=o[0];e.cy+=o[1];S.m.rooms.filter(r=>r.el===e.id).forEach(r=>r.pts=r.pts.map(q=>[q[0]-ox,q[1]-oy]))}
function moveWall(r,i,d){const e=el(r.el),l=turn(d,-(e.rot||0)),a=r.pts[i],j=(i+1)%r.pts.length,b=r.pts[j],vert=Math.abs(a[0]-b[0])<1e-6,k=vert?0:1,s=S.snap?Math.round(l[k]*2)/2:l[k];a[k]+=s;b[k]+=s;S.roomsChanged=true;if(shoe(r.pts)<1){a[k]-=s;b[k]-=s}}
function moveGrid(h,d){const a=h[0]==='a'?S.m.grid.across:S.m.grid.along,i=+h.slice(1);d=Math.round(d*2)/2;if(i===0)return;const lo=-(a[i-1]-1),hi=i<a.length?a[i]-1:99;d=Math.max(lo,Math.min(hi,d));a[i-1]+=d;if(i<a.length)a[i]-=d}
function setFront(i){commit(`Edge ${i+1} is the front`,m=>{const n=m.plot.pts.length;m.plot.roles=m.plot.roles.map((r,j)=>j===i?'front':r==='front'?'side':r||'side');if(!m.plot.roles.includes('rear'))m.plot.roles[(i+(n===5?3:2))%n]='rear'})}
function makeReport(){S.reports.forEach(r=>r.now=false);S.reports.unshift({at:new Date().toLocaleString('en-US',{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'}),now:true,undo:S.undo.length});S.acts.push({at:now(),who:'You',words:'Make the report',code:'report.generate',ok:'Done'})}
function saveFile(name,text){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/csv'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}

/* ---------- what a press does ---------- */
const ACT={
  box(k){S.menu=null;S.page=null;const s=BOX[k].side;if(S.open[s]===k){if(S.tool&&owner[S.tool]===k&&S.tool!=='select'&&!S.pts.length)S.tool=null;S.held[k]=false;foldBox(k)}else openBox(k)},
  hold(k){S.held[k]=!S.held[k]},tab(a){const[k,v]=a.split(':');S.tabs[k]=v},fold(a){const[b,i]=a.split(',');S.folds[b]=S.folds[b]===i?null:i},
  menu(k){S.menu=S.menu===k?null:k;S.newOpen=false},page(k){S.page=k||null;S.menu=null},newOpen(){S.newOpen=true;setTimeout(()=>$('[data-k=newName]')?.focus())},
  undo(){doUndo();return 0},redo(){doRedo();return 0},theme(v){S.theme=v},density(v){S.density=v},motion(){S.motion=S.motion==='reduced'?'full':'reduced'},
  view(v){S.view=v;S.menu=null;S.v.fit=true;if(v==='3d'&&S.tool)S.tool=null},lev(i){S.level=+i;if(S.view==='3d')S.view='plan';S.menu=null},style(v){S.style=v;S.menu=null;if(S.view==='plan')S.view='3d'},
  zoom(d){if(S.view==='3d'){S.cam.s*=d>0?1.25:.8;S.v.fit=false;return}zoomAt(d>0?1.25:.8);return 0},fit(){S.v.fit=!chatH();fitNow(chatH())},snap(){S.snap=!S.snap},notes(){S.notes=!S.notes;setTimeout(()=>{if(S.notes&&S.dropped)say(`${S.dropped} labels have no room at this scale. Zoom in to read them.`)})},readings(){S.readings=!S.readings},
  viewonly(){S.viewonly=!S.viewonly;S.menu=null;S.sel=null;S.v.fit=true},collapse(){const o={L:S.open.L,R:S.open.R,chat:C.open};if(o.L||o.R||o.chat)S.last=o;S.open={L:null,R:null};C.open=false;S.menu=null},reopen1(){if(S.last){S.open={L:S.last.L,R:S.last.R};C.open=S.last.chat}S.menu=null},
  look(n){const f=FACES.find(x=>x[0]===n);S.cam={...S.cam,yaw:f?f[2]:-40,pitch:f?f[3]:32}},orbit(v){S.cam.mode=v},
  tool(t){setTool(t);return 0},finish(){finish();return 0},back(){S.pts.pop()},discard(){const n=S.pts.length;S.pts=[];endTool();say(`Discarded ${n} ${n===1?'corner':'corners'}.`);return 0},clearQueue(){S.queue=S.queueTool=null;$('#say').hidden=true},
  del(){const e=thing(S.sel);if(!e)return;const id=e.id;commit('Delete '+e.name,m=>{m.els=m.els.filter(x=>x.id!==id);m.rooms=m.rooms.filter(r=>r.id!==id&&r.el!==id);if(m.grid&&m.grid.el===id)m.grid=null});S.sel=null;refresh();say(e.name+' is deleted.','<button data-do="undo">Undo</button>');return 0},
  clear(){S.sel=null},pick(id){if(!thing(id)){say('That element is no longer in the design.');return}pick(id)},
  promote(k){const e=el(S.sel);if(!e)return;if(k==='element')commit(`Make ${e.name} an element`,()=>{e.kind='element';e.floors=e.floors||1;if(e.shape==='bubble'&&!e.fh)e.fh=3});else{const host=S.m.els.find(x=>x.kind==='element'&&inside([e.cx,e.cy],poly(x)));if(!host){say('A room stands on a floor of an element. Move the sketch onto one first.');return}const pts=poly(e).map(p=>toLocal(host,p));commit(`Make ${e.name} a room`,m=>{m.els=m.els.filter(x=>x.id!==e.id);m.rooms.push({id:e.id,el:host.id,level:S.level,name:e.name,type:'store',pts})})}},
  boxEl(){S.opt.box.element=!S.opt.box.element},dxfDraw(){const i=document.createElement('input');i.type='file';i.accept='.dxf';i.onchange=()=>say('The application reads the drawing in its core. This page cannot.');i.click();say('Choose a DXF file. The application reads it; this page only shows the step.')},
  roomType(id){const r=S.m.programme.find(x=>x.id===id);Object.assign(S.opt.room,{type:r.type,name:r.name});if(S.tool!=='room'){setTool('room');return 0}},roomHow(v){S.opt.room.how=v;S.pts=[]},
  drawRow(id){const r=S.m.programme.find(x=>x.id===id);Object.assign(S.opt.room,{type:r.type,name:r.name});if(!S.m.els.some(e=>e.kind==='element')){say('Rooms stand on an element. Draw a box first.');return}setTool('room');return 0},
  where(v){S.whereWay=v},plotWay(v){S.plotWay=v;if(v.startsWith('Trace')&&S.m.pin){setTool('trace');return 0}},sideAdd(){S.sides.push(['',''])},sideCut(){S.sides.pop();S.drafts={}},
  sideFill(){const P=X.plot.outline_m;S.sides=P.map((a,i)=>{const b=P[(i+1)%5],c=P[(i+2)%5],h=(Math.atan2(b[0]-a[0],b[1]-a[1])*180/Math.PI+360)%360,h2=(Math.atan2(c[0]-b[0],c[1]-b[1])*180/Math.PI+360)%360,L=Math.hypot(b[0]-a[0],b[1]-a[1]);return[S.plotWay.startsWith('B')?h.toFixed(3)+'°':(180-((h-h2+360)%360)).toFixed(3)+'°',imp()?len(L):L.toFixed(3)+' m']})},
  plotApply(){const p=sidesToPts().slice(0,-1);setPlot(p,S.plotWay.startsWith('B')?'by bearings':'by sides and angles');return 0},plotMove(){const e=parseLen(S.mv?.e||0),n=parseLen(S.mv?.n||0);commit('Move the plot',m=>{m.plot.pts=m.plot.pts.map(q=>[q[0]+e,q[1]+n])});S.mv=null},
  role(a){const[i,v]=a.split(':');commit(`Edge ${+i+1}: ${v}`,m=>{if(v==='front')m.plot.roles=m.plot.roles.map(r=>r==='front'?'side':r);m.plot.roles[i]=v})},useRoles(){commit('Use the proposed roles',m=>{const n=m.plot.pts.length;m.plot.roles=m.plot.pts.map((_,i)=>i===0?'front':i===(n===5?3:2)?'rear':'side')});setTimeout(()=>$('[data-k="road.0"]')?.focus())},
  areaClass(v){commit('Area class: '+v,m=>{m.area=v==='Not known'?null:v})},goSite(){const go=limitsHere().go;openBox('site');S.folds.site=go||'facts'},goLaw(){openBox('site');S.folds.site='law'},goValues(){openBox('rules');S.folds.rules='values'},
  lawApply(){const a=S.drafts.auth||REC.auth[0],u=S.drafts.use||'Residential plotted single unit';commit('Attach the bye-law',m=>{m.law={on:true,authority:a.replace(' (nearest)',''),use:u}});S.lawEdit=false;S.lawNote=null;delete S.drafts.auth;delete S.drafts.use;if(!S.m.area)S.folds.site='facts'},lawKeep(){S.lawEdit=false},lawEdit(){S.lawEdit=true},
  lawUpdate(){S.lawNote='Version 3 is the newest held. When a newer one comes, what it changes is listed here, with Approve and Keep the one in force.'},lawOwn(){S.lawNote='You have no sheets of your own yet. A sheet you upload stands here.'},lawResearch(){S.lawNote='Research needs an AI model. The test model of this drawing cannot search. Each value found is checked against its source before you see it.'},
  lay(k){if(S.solo||S.set){S.solo=null;S.set=null}else S.layers[k]=S.layers[k]?0:1},solo(k){S.solo=S.solo===k?null:k;S.set=null},setl(k){S.solo=null;const a=S.set||[];S.set=a.includes(k)?a.filter(x=>x!==k):[...a,k];if(!S.set.length)S.set=null},layAll(){S.solo=S.set=null;for(const k in S.layers)S.layers[k]=1},
  noteSet(k){S.noteSet[k]=S.noteSet[k]?0:1;S.notes=true},noteSize(v){S.noteSize=v;S.notes=true},limitsOn(){S.limitsOn=!S.limitsOn},val(i){S.val=S.val===+i?null:+i},valOk(i){commit('Confirm '+REC.values[i][0],m=>{m.checked[i]=true})},
  report(k){const cur=S.reports[0]&&S.reports[0].now&&S.reports[0].undo===S.undo.length;if(k!=='make'&&cur){S.reports[0].saved=savedLine(k);return}S.making=true;setTimeout(()=>{S.making=false;makeReport();if(k!=='make')S.reports[0].saved=savedLine(k);refresh()},900)},
  look1(){S.looking=true;setTimeout(()=>{S.looking=false;const v=verdict(),old=S.issues?S.issues.list:[];const L=(v.lim||[]).filter(l=>l.over).map(l=>({t:l.name+' is over the limit',exp:'at most '+l.fmt(l.max)+' (clause '+l.clause+')',found:l.fmt(l.used),k:l.k}));S.issues={at:'just now',list:[...L.map((x,i)=>({id:'i'+Date.now()+i,state:'open',el:S.m.els.filter(e=>e.kind==='element').sort((a,b)=>height(b)-height(a))[0].id,...x})),...old.filter(o=>o.state==='done')]};if(L.length&&S.audit.say)say(L.length+' new '+(L.length===1?'issue':'issues')+'.');refresh()},700)},
  fix1(id){const i=issue(id),e=el(i.el);if(!e||i.k!=='height'){i.state='done';i.done='No repair could be worked out here. In the application the Rule adviser tries one correction.';return}i.to=Math.floor(15/e.fh);i.state='repair';i.fix=`${e.name} from ${e.floors} floors to ${i.to}, height ${len(i.to*e.fh)}`},
  keepFix(id){const i=issue(id);commit('Keep the repair: '+i.fix,m=>{const e=m.els.find(x=>x.id===i.el);if(e)e.floors=i.to});i.state='done';i.done='Fixed: '+i.fix+'.';S.repairs.unshift({t:i.t,at:'Just now',what:i.fix,undo:S.undo.length})},refuse(id){const i=issue(id);i.state='open'},dismiss(id){S.dismiss=S.dismiss===id?null:id;setTimeout(()=>$('[data-k=why]')?.focus())},reopen(id){issue(id).state='open'},
  before(i){const r=S.repairs[i],u=S.undo[r.undo-1];if(u){commit('Open the design as it was before the repair',()=>{S.m=clone(u.m)})}},
  showRoom(msg){const r=S.m.rooms.filter(r=>msg.includes(r.name)).sort((a,b)=>msg.indexOf(a.name)-msg.indexOf(b.name))[0];if(r){if(S.view==='3d')S.view='plan';pick(r.id)}},
  by(v){S.by=v},row(id){S.row=S.row===id?null:id},progAdd(){const id=uid('p');commit('Add a room to the programme',m=>m.programme.push({id,name:'New room',type:'bedroom',count:1,area:12,dept:'',storey:'Any',tag:'',notes:'',clear:''}));S.progEmpty=true;setTimeout(()=>{const i=$(`[data-k="p.${id}.name"]`);i?.focus();i?.select()})},progCut(id){const r=S.m.programme.find(r=>r.id===id);commit('Remove '+r.name,m=>{m.programme=m.programme.filter(x=>x.id!==id)})},progEmpty(){S.progEmpty=true},imp(){S.imp=!S.imp;S.impRows=null},
  impRead(){S.impRows=(S.drafts.imp||'').split('\n').map(l=>l.split(/\t|,|;/).map(x=>x.trim())).filter(r=>r[0]&&parseArea(r[2]||'')>0)},impAdd(){const R=S.impRows;commit(`Import ${R.length} rooms`,m=>R.forEach(r=>m.programme.push({id:uid('p'),name:r[0],type:typeId(r[0]),count:+r[1]||1,area:parseArea(r[2]),dept:'',storey:'Any',tag:'',notes:'',clear:''})));S.imp=false;S.impRows=null;delete S.drafts.imp},
  csv(k){const t='Room,Count,Asked m2,Drawn m2\n'+S.m.programme.map(r=>`"${r.name}",${r.count},${r.area.toFixed(2)},${placedOf(r.name).toFixed(2)}`).join('\n');saveFile('room-list.csv',t);say(k==='CSV'?'Saved room-list.csv.':'Saved as CSV, which Excel opens. The application writes a workbook.')},
  adj(k){const o=['','A','N','X','F'],c=S.m.adj[k]||'',n=o[(o.indexOf(c)+1)%5];commit('Set a pair in the adjacency matrix',m=>{if(n)m.adj[k]=n;else delete m.adj[k]})},
  chat(){C.open=!C.open;if(C.open)C.view='talk';if(C.open)setTimeout(()=>$('#ask')?.focus({preventScroll:true}))},cview(v){if(C.open&&C.view===v&&v!=='talk')C.view='talk';else chatTo(v)},send(){sendChat($('#ask')?.value||S.drafts.chat||'');return 0},stop(){stopRun();return 0},ask(k){if(k==='brief'){C.form='brief';chatTo('talk');return}ask(k);return 0},form(k){C.form=k||null;C.formNote='';if(k)C.open=true},askBrief(){const t=S.drafts.brief??RUNS.brief.q;delete S.drafts.brief;ask('brief',t);return 0},
  nEl(n){C.nEls=C.nEls||['1','2'];C.nEls=C.nEls.includes(n)?C.nEls.filter(x=>x!==n):[...C.nEls,n].sort()},makeOpts(){const n=(C.nEls||['1','2']).join(),f=+(S.drafts.nFl||C.nFl||4);if(n!=='1,2'||f!==4){C.formNote='The sample holds real answers for 1 and 2 elements with 4 floors only. Tick those to go on.';return}C.formNote='';delete S.drafts.nFl;ask('massing','Massing options with 4 floors');return 0},
  keep(n){keep(+n);return 0},discardAll(){discardAll();return 0},undoKeep(){doUndo();C.talk.push({t:'say',who:'You',x:'Went back to the earlier option.'});refresh();return 0},ghost(n){S.ghost=S.ghost===+n?null:+n;if(S.view==='plan'||S.view==='3d')S.sel=null},ghostp(n){S.page=null;S.ghost=+n;S.sel=null;C.open=false},
  keepBrief(){C.wait=null;commit('Keep the programme from the brief',m=>BRIEF.forEach(b=>m.programme.push({id:uid('p'),name:b[0],type:typeId(b[0]),count:b[1],area:b[2]/b[1],dept:'',storey:'Any',tag:'',notes:b[3],clear:''})));C.talk.push({t:'kept',x:'The three rows are in the programme. Look at the Store row there.'})},
  newTalk(){C.talk=[];C.form=null;setTimeout(()=>$('#ask')?.focus())},unqueue(i){C.next.splice(i,1)},unfile(i){C.files.splice(i,1)},who(v){C.who=v},exact(){C.exact=!C.exact},agent(n){C.log=C.log===n?null:n},agentOff(n){C.off[n]=!C.off[n]},agentEdit(n){S.agentEdit=n;setTimeout(()=>$('[data-k=agentWords]')?.focus())},
  agentAdd(){const n=S.drafts.newA,p=S.drafts.newP;if(!n||!p){C.addNote='Give a name, what it is for, and at least one tool.';return}C.own.push({name:n,purpose:p});C.off[n]=true;C.addNote=n+' is added, switched off. It works only after you switch it on.';delete S.drafts.newA;delete S.drafts.newP},conn(){C.conn='new'},connEnd(){C.conn=null},connCopy(){C.conn='seen';say('The application copies the address and the token here.')},
  setTab(v){S.setTab=v},aiSettings(){S.page=null;chatTo('settings')},audit(k){S.audit[k]=!S.audit[k]},units(v){commit('Units: '+v,m=>{m.units=v});},grouping(v){commit('Digit grouping',m=>{m.grouping=v})},newUnits(v){S.newUnits=v},
  begin(){openBox('site');S.folds.site='plot'},
  create(){const n=(S.drafts.newName||'').trim();if(!n){S.bad='newName';say('Give the project a name first.');setTimeout(()=>$('[data-k=newName]')?.focus());return}load(emptyModel(n,S.newUnits||'metric'));S.sides=null;openBox('site');S.folds.site='where'},
  open(k){load(k==='villa'?sampleModel():k==='five'?Object.assign(sampleModel(true),{name:'Villa, five floors'}):emptyModel('New project','metric'))},
  newVer(){S.verNote='Choose the new sheet. What it changes is listed value by value, and nothing takes effect until you approve it.'},signin(){S.signed=true;S.page='projects';delete S.drafts.who}
};
const savedLine=k=>`${k} asked for. The application saves the file here; this page has no writer for it.`;
const issue=id=>S.issues.list.find(i=>i.id===id);
function load(m){clearTimeout(runT);Object.assign(S,{m,undo:[],redo:[],sel:null,tool:null,pts:[],queue:null,open:{L:null,R:null},held:{},back:null,page:null,menu:null,newOpen:false,ghost:null,reports:[],issues:null,repairs:[],drafts:{},level:0,solo:null,set:null,progEmpty:false,meas:null,bad:null,row:null,val:null});S.folds={site:null,rules:null,layers:null};S.v.fit=true;Object.assign(C,{open:false,view:'talk',talk:[],run:null,stopped:null,wait:null,next:[],form:null});document.title=m.name+', Arcazar (prototype B)'}

/* ---------- fields ---------- */
const ON={none(){return 0},
  val(v,a,k){const e=thing(S.sel),f=k.split('.').at(-1);if(f==='name'){if(!v.trim())return'A name is needed.';commit(`Name: ${v.trim()}`,()=>{e.name=v.trim()});return}
    if(f==='floors'){const n=parseInt(v);if(!(n>=1&&n<=99))return'Floors are whole numbers from 1.';commit(`${e.name}: ${n} floors`,()=>{e.floors=n});return}
    if(f==='rot'){const n=parseFloat(v);if(!isFinite(n))return'Type an angle in degrees.';commit(`Turn ${e.name}`,()=>{e.rot=(n%360+360)%360});return}
    if(f==='area'){const n=parseArea(v);if(!(n>0))return noArea(v,area(e.area));commit(`${e.name}: ${area(n)}`,()=>{e.area=n});return}
    const n=parseLen(v);if(!(n>0))return noLen(v,len(e[f]));if(Math.abs(n-e[f])<1e-4)return;const W={w:'width',d:'depth',fh:'floor height'};commit(`${e.name}: ${W[f]} ${len(n)}`,()=>{e[f]=n})},
  floorsOf(v,a,k){const e=el(k.slice(3)),n=parseInt(v);if(!(n>=1))return'Floors are whole numbers from 1.';commit(`${e.name}: ${n} floors`,()=>{e.floors=n})},
  'opt.len'(v,a,k){const[t,f]=k.split('.'),n=parseLen(v);if(!(n>0))return noLen(v,len(S.opt[t][f]));S.opt[t][f]=n},'opt.area'(v,a,k){const n=parseArea(v);if(!(n>0))return noArea(v,area(S.opt.bubble.area));S.opt.bubble.area=n},'opt.int'(v){const n=parseInt(v);if(!(n>=1))return'Floors are whole numbers from 1.';S.opt.box.floors=n},'opt.txt'(v,a,k){const f=k.split('.')[1];if(!parseBays(v))return`These bays cannot be read. Write them like ${imp()?'16, 13, 16 or 16′-6″, 13′-0″':'5, 4, 5 or 500 cm, 4 m'}. They stay ${S.opt.grid[f]}.`;S.opt.grid[f]=v},
  coord(v){const g=v.match(/-?\d+(\.\d+)?/g);if(!g||g.length<2||Math.abs(g[0])>90||Math.abs(g[1])>180)return'Type two numbers: latitude, then longitude.';commit('Set the site pin',m=>{m.pin={lat:+g[0],lon:+g[1],how:'typed'}});S.folds.site='plot'},
  addr(v){S.addr=v.length<3?'Type at least three letters.':'Address search asks a map service. This drawing asks no one: use the coordinates.'},north(v){const n=parseFloat(v);if(!isFinite(n))return'Type an angle in degrees.';commit('North angle '+n+'°',m=>{m.north=n})},
  side(v,a,k){const[,i,j]=k.split('.');if(j==='1'&&v.trim()&&!(parseLen(v)>0))return noLen(v,S.sides[i][j]);S.sides[i][j]=v;if(j==='1'&&+i===S.sides.length-1&&v&&closing().gap>=.05&&S.sides.length<12){S.sides.push(['',''])}},
  mv(v,a,k){if(v.trim()&&isNaN(parseLen(v)))return noLen(v,S.mv?.[k.split('.')[1]]||len(0));S.mv={...S.mv,[k.split('.')[1]]:v}},road(v,a,k){const i=+k.split('.')[1],n=v.trim()?parseLen(v):null;if(n!==null&&!(n>0))return noLen(v,S.m.plot.roads[i]?len(S.m.plot.roads[i]):'');commit(`Road at edge ${i+1}`,m=>{m.plot.roads[i]=n})},rate(v){const n=parseFloat(v.replace(/,/g,''));commit('Circle rate',m=>{m.rate=n>0?n:null})},
  dxf(v,a,k,el){S.dxf=(el.files[0]?.name||'')+' is chosen. The application reads it in its core; this page cannot.'},draftSel(v,a,k){S.drafts[k]=v;return 0},
  vfilter(v){S.vfilter=v},fixVal(v,a,k){if(v.trim())commit('Correct '+REC.values[+k.slice(4)][0],m=>{m.checked[k.slice(4)]=v.trim()})},occ(v){const id=S.sel;commit('Occupancy: '+(v||'not set'),m=>{m.asks[id]=v})},askFor(v,a,k){commit('Occupancy: '+v,m=>{m.asks[k.slice(4)]=v})},aiChange(v){if(v.trim())sendChat(v);return 0},
  why(v){if(!v.trim())return;const i=issue(S.dismiss);i.state='done';i.done='Dismissed: '+v.trim();S.dismiss=null},level(v){S.level=+v;S.pts=[]},roomTypeAny(v){if(v)Object.assign(S.opt.room,{type:typeId(v),name:v})},
  tpl(v){S.tpl=v?`${v}: the rooms of a template are kept in the application’s library, not in this drawing. Start empty, or import a list.`:null},flt(v){S.flt=v},tol(v){const n=parseFloat(v);if(!(n>=0))return'Type a percentage.';S.tol=n},circ(v){const n=parseFloat(v);if(!(n>=0))return'Type a percentage.';commit('Circulation '+n+'%',m=>{m.circulation=n})},
  prog(v,a,k){const[,id,f]=k.split('.');const x=f==='count'?parseInt(v):f==='area'?parseArea(v):v;if(f==='area'&&!(x>0))return noArea(v,area(S.m.programme.find(r=>r.id===id).area));if(f==='count'&&!(x>0))return'Type a number above zero.';commit(`Programme: ${f} ${v}`,m=>{const r=m.programme.find(r=>r.id===id);r[f]=x})},progSel(v,a){const[f,id]=a.split(':');commit('Programme: '+v,m=>{m.programme.find(r=>r.id===id)[f]=f==='type'?typeId(v):v})},impText(){return 0},
  nFl(v){C.nFl=v},attach(v,a,k,el){C.files.push(...[...el.files].map(f=>f.name))},agentWords(v){const a=[...X.agents,...C.own].find(x=>x.name===S.agentEdit);a.words=v;S.agentEdit=null;say('Kept as the agent’s working words.')},pname(v){if(!v.trim())return'A name is needed.';commit('Name the project',m=>{m.name=v.trim()})},useQ(v){S.useQ=v},planQ(v){S.planQ=v},viewQ(v){S.viewQ=v},newName(){return 0},signin(){return 0}
};
function change(t,viaEnter){const spec=t.dataset.on;if(!spec)return;const[n,...a]=spec.split(':'),k=t.dataset.k;const was=S.drafts[k];if(n!=='draftSel'&&!['newName','impText','newA','newP','brief','signin'].includes(k)&&spec!=='none'&&n!=='impText'&&n!=='newName'&&n!=='signin')delete S.drafts[k];
  const r=ON[n](t.value,a.join(':'),k,t);if(typeof r==='string'){S.bad=k;S.badWhy=r;S.drafts[k]=was??t.value;refresh();if($('.err[role=alert]'))$('#say').hidden=true;else say(r);return}if(S.bad===k){S.bad=null;$('#say').hidden=true}if(r!==0)refresh()}
document.addEventListener('input',ev=>{const t=ev.target,k=t.dataset.k;if(!k||t.type==='file'||t.tagName==='SELECT')return;S.drafts[k]=t.value;if(['vfilter','planQ','viewQ'].includes(k)){delete S.drafts[k];S[k]=t.value;k==='viewQ'?paintMenu():k==='planQ'?paintPage():paintDeck('R')}});
document.addEventListener('change',ev=>{if(!painting&&ev.target.dataset.on)change(ev.target)});
document.addEventListener('focusin',ev=>{const t=ev.target;if(t.matches?.('.in.n,#tag input')&&t.tagName==='INPUT'){if(S.byKey)t.select();else setTimeout(()=>{if(document.activeElement===t&&S.drafts[t.dataset.k]==null)t.select()})}});
let pressed;document.addEventListener('pointerdown',ev=>{S.byKey=false;pressed=ev.target.closest('[data-do]')?.dataset.do;if(S.menu&&!ev.target.closest('#menu,[data-do^="menu:"]')&&!ev.target.closest('#plan,#iso')){S.menu=null;paintMenu();paintTop()}tipOff()},true);
/* a field that loses the focus repaints its box between press and release: the press still counts */
document.addEventListener('pointerup',ev=>{const p=pressed;pressed=null;if(!p)return;const now=document.elementFromPoint(ev.clientX,ev.clientY)?.closest('[data-do]');if(now&&now.dataset.do===p&&!now.disabled){S.skip=performance.now();press(now)}});
document.addEventListener('click',ev=>{const b=ev.target.closest('[data-do]');if(!b||b.disabled)return;if(ev.detail&&performance.now()-(S.skip||-1e9)<400)return;press(b)});
let tipBlock;function press(b){const s=b.dataset.do;tipBlock=s;const i=s.indexOf(':'),n=i<0?s:s.slice(0,i),a=i<0?'':s.slice(i+1);tipOff();const r=ACT[n](a,b);if(r!==0)refresh();if(n==='fold')$(`[data-k="${s}"]`)?.parentElement.scrollIntoView({block:'nearest'});if(n==='page'&&!a)$('#plan')?.focus({preventScroll:true});
  if(n==='box'&&S.byKey){const p=$(`[data-panel="${a}"]`);(p?$('.body button:not(:disabled),.body input,.body select',p)||$('.body',p):$(`[data-do="box:${a}"]`))?.focus({preventScroll:true})}}

/* ---------- keys ---------- */
function escape(){if(!$('#tip').hidden){tipOff();if(!S.menu&&!S.page&&!C.open&&!S.open.L&&!S.open.R&&!S.sel&&!S.tool)return}
  if(S.viewonly)return ACT.viewonly(),refresh();if(S.menu){const m=S.menu;S.menu=null;refresh();$(`[data-do="menu:${m}"]`)?.focus();return}if(S.page&&S.page!=='signin'){S.page=null;refresh();$('#plan')?.focus();return}
  if(S.pts.length){if(S.escT&&Date.now()-S.escT<2500){S.escT=0;return ACT.discard()}S.escT=Date.now();return say(`Press Escape again to discard ${S.pts.length} ${S.pts.length===1?'corner':'corners'}.`)}
  if(S.tool){S.tool=null;S.meas=null;return refresh()}if(S.meas){S.meas=null;return refresh()}if(S.ghost){S.ghost=null;return refresh()}
  const inC=$('#deckC').contains(document.activeElement)||$('#dock').contains(document.activeElement);
  if(C.open&&(inC||(!S.open.L&&!S.open.R))){C.open=false;refresh();$('[data-k="chat"]')?.focus();return}
  for(const s of ['R','L'])if(S.open[s]&&!S.held[S.open[s]]){const k=S.open[s];S.drafts={};foldBox(k);refresh();$(`[data-do="box:${k}"]`)?.focus();return}
  if(S.sel){S.sel=null;refresh();$('#plan')?.focus({preventScroll:true})}}
document.addEventListener('keydown',ev=>{S.byKey=true;const t=ev.target,typing=t.matches('input:not([type=file]),textarea,select'),k=ev.key,mod=ev.ctrlKey||ev.metaKey;
  if(k==='Escape'){ev.preventDefault();if(typing&&S.drafts[t.dataset.k]!=null&&t.id!=='ask'){delete S.drafts[t.dataset.k];S.bad=null;refresh();return}return escape()}
  if(k==='F2'){ev.preventDefault();if(C.open&&C.view==='history'&&S.tabs.history==='all')C.open=false;else{S.tabs.history='all';chatTo('history')}return refresh()}
  if(k==='F4'&&!ev.altKey){ev.preventDefault();S.open.L||S.open.R||C.open?ACT.collapse():ACT.reopen1();return refresh()}
  if(mod&&!typing&&/^[zy]$/i.test(k)){ev.preventDefault();return k.toLowerCase()==='y'||ev.shiftKey?doRedo():doUndo()}
  /* Tab writes the field down first, repaints, then goes to the next one: the way through a table never breaks */
  if(k==='Tab'&&typing&&t.tagName==='INPUT'&&t.dataset.on&&S.drafts[t.dataset.k]!=null&&t.id!=='ask'){ev.preventDefault();const key=t.dataset.k;change(t);if(S.bad===key)return;
    const all=$$('input,select,textarea,button,[tabindex="0"]').filter(e=>!e.disabled&&e.getClientRects().length&&!e.closest('[inert]')),i=all.findIndex(e=>e.dataset.k===key),n=all[i+(ev.shiftKey?-1:1)];if(n)n.focus();return}
  if(typing){if(k==='Enter'&&t.tagName==='INPUT'){ev.preventDefault();if(t.id==='ask')return sendChat(t.value);if(t.dataset.k==='newName'){S.drafts.newName=t.value;return press({dataset:{do:'create'}})}if(t.dataset.k==='who'){return press({dataset:{do:'signin'}})}
      if(/^side\./.test(t.dataset.k)&&closing().n>=3){change(t);if(closing().gap<.05)return ACT.plotApply()}else if(t.value!==t.defaultValue||S.drafts[t.dataset.k]!=null)change(t);
      if(/^(box|bubble|grid)\./.test(t.dataset.k))$('#plan')?.focus({preventScroll:true})}return}
  if(mod||ev.altKey)return;
  if(k==='Tab')return;
  const plan=t.closest?.('#plan'),iso=t.closest?.('#iso'),A={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[k];
  if((k==='Enter'||k===' ')&&t.closest?.('#plan .it')){ev.preventDefault();S.sel=t.dataset.id;return refresh()}
  if((k==='Enter'||k===' ')&&t.dataset?.edge){ev.preventDefault();return setFront(+t.dataset.edge)}
  if((k==='Enter'||k===' ')&&t.closest?.('g[data-do]')){ev.preventDefault();return press(t.closest('g[data-do]'))}
  if(k==='Enter'&&S.pts.length>2)return finish();if(k==='Backspace'&&S.pts.length){S.pts.pop();return refresh()}
  if(t.dataset?.grip&&A){ev.preventDefault();return sizeBox(t.dataset.grip,A[0]*16*(BOX[t.dataset.grip].side==='L'?1:-1),A[1]*16)}
  if(t.dataset?.h&&A&&el(S.sel)){ev.preventDefault();const h=t.dataset.h,e0=el(S.sel);commit((h==='rot'?'Turn ':'Stretch ')+e0.name,()=>{const e=el(S.sel);if(h==='rot')e.rot=((e.rot||0)-15*(A[0]+A[1])+360)%360;else{const b=e.shape==='free'?e.pts:e.shape==='bubble'?[[Math.sqrt(e.area/Math.PI),0]]:[[-e.w/2,-e.d/2],[0,-e.d/2],[e.w/2,-e.d/2],[e.w/2,0],[e.w/2,e.d/2],[0,e.d/2],[-e.w/2,e.d/2],[-e.w/2,0]];stretch(e,+h,[b[h][0]+A[0]*.5,b[h][1]+A[1]*.5])}});return}
  if(t.dataset?.rh&&A){ev.preventDefault();return commit('Change the size of '+room(S.sel).name,()=>moveWall(room(S.sel),+t.dataset.rh,[A[0]*.5,A[1]*.5]))}
  if(t.dataset?.grid&&A){ev.preventDefault();return commit('Move a grid line',()=>moveGrid(t.dataset.grid,t.dataset.grid[0]==='a'?A[0]*.5:A[1]*.5))}
  if(iso&&A){ev.preventDefault();if(ev.shiftKey){S.cam.ox+=A[0]*24;S.cam.oy-=A[1]*24}else{S.cam.yaw+=A[0]*10;S.cam.pitch=Math.max(-90,Math.min(90,S.cam.pitch+A[1]*8))}return draw()}
  if(A&&(plan||t===document.body)){ev.preventDefault();if(el(S.sel)&&!S.tool)return commit('Move '+el(S.sel).name,()=>{const e=el(S.sel);e.cx+=A[0]*.5;e.cy+=A[1]*.5});S.v.x+=A[0]*60/S.v.s;S.v.y+=A[1]*60/S.v.s;S.v.fit=false;draw();return paintTop()}
  if(S.page||S.viewonly)return;
  if(k==='Delete'&&S.sel)return ACT.del();
  if(k==='/'){ev.preventDefault();C.open=true;C.view='talk';refresh();return $('#ask')?.focus()}
  if(/^[0-9]$/.test(k)){const b=Object.keys(BOX).find(x=>BOX[x].key===k);return press({dataset:{do:'box:'+b}})}
  if(k==='+'||k==='='){ACT.zoom(1);return S.view==='3d'&&refresh()}if(k==='-'){ACT.zoom(-1);return S.view==='3d'&&refresh()}if(k==='Home'){ACT.fit();return refresh()}
  if(k.toLowerCase()==='n'){ACT.notes();return refresh()}
  const T={v:'select',m:'move',o:'rotate',s:'stretch',c:'corner',d:'measure',b:'box',u:'bubble',f:'free',g:'grid',r:'room'}[k.toLowerCase()];if(T)setTool(T)});

/* ---------- the size of a box ---------- */
function sizeBox(k,dw,dh){const p=$(`[data-panel="${k}"]`);if(!p)return;S.wid={...S.wid,[k]:Math.max(280,Math.min(760,(S.wid?.[k]||p.offsetWidth)+dw))};S.hgt={...S.hgt,[k]:Math.max(120,Math.min($('#stage').offsetHeight-8,(S.hgt?.[k]||p.offsetHeight)+dh))};refresh()}
document.addEventListener('pointerdown',ev=>{const g=ev.target.closest('[data-grip]');if(!g)return;const k=g.dataset.grip,p=$(`[data-panel="${k}"]`),w=p.offsetWidth,h=p.offsetHeight,x=ev.clientX,y=ev.clientY,s=BOX[k].side==='L'?1:-1;ev.preventDefault();
  const mv=e=>{S.wid={...S.wid,[k]:Math.max(280,Math.min(760,w+s*(e.clientX-x)))};S.hgt={...S.hgt,[k]:Math.max(120,Math.min($('#stage').offsetHeight-8,h-(e.clientY-y)))};refresh()},up=()=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',up)};addEventListener('pointermove',mv);addEventListener('pointerup',up)});

/* ---------- names on hover and on focus ---------- */
let tipT;function tipOff(){clearTimeout(tipT);$('#tip').hidden=true}
function tipOn(b){const t=$('#tip');t.innerHTML=esc(b.dataset.tip)+(b.dataset.key?`<kbd>${b.dataset.key}</kbd>`:'');t.hidden=false;const r=b.getBoundingClientRect(),w=t.offsetWidth,h=t.offsetHeight,below=r.top<innerHeight/2;t.style.left=Math.max(4,Math.min(innerWidth-w-4,r.left+r.width/2-w/2))+'px';t.style.top=(below?r.bottom+6:r.top-h-6)+'px'}
document.addEventListener('pointerover',ev=>{if(ev.pointerType==='touch')return;if(ev.target.closest('#tip'))return clearTimeout(tipT);const b=ev.target.closest('[data-tip]');clearTimeout(tipT);if(b&&b.dataset.do===tipBlock)return;if(ev.target.closest('#frame'))tipBlock=b?null:tipBlock;if(!b)tipBlock=null;if(b)tipT=setTimeout(()=>document.contains(b)&&tipOn(b),350);else tipT=setTimeout(tipOff,120)});
document.addEventListener('focusin',ev=>{const b=ev.target.closest?.('[data-tip]');if(b&&S.byKey&&ev.target.matches(':focus-visible'))tipOn(b)});
document.addEventListener('focusout',()=>tipOff());
document.addEventListener('pointerover',ev=>{const r=ev.target.closest('[data-room]'),n=r?r.dataset.room:null;if(n!==S.hotRow){S.hotRow=n;if(S.view!=='3d')drawPlan()}});
addEventListener('resize',()=>{refresh()});addEventListener('keyup',()=>{});

bindStage();refresh();document.fonts.ready.then(()=>refresh());

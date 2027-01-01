/* State, words, figures and the small helpers. Plain scripts, one global scope, no build. */
'use strict';
const D=window.SAMPLE,INV=window.INVENTORY;
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const clone=o=>JSON.parse(JSON.stringify(o));
const icon=(n,s=18)=>`<svg class="i" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]||''}</svg>`;

/* ---------- the design (what Undo covers) ---------- */
function sampleDesign(){
  const els=D.elements.map((e,i)=>{const p=e.parameters,s=p.footprint||p.shape,b=s.box,c=s.bubble;
    return{id:'e'+i,kind:e.kind==='sketch'?'sketch':'element',name:e.name,shape:b?'box':'bubble',cx:(b||c).centre[0],cy:(b||c).centre[1],w:b?b.width:0,d:b?b.depth:0,area:c?c.area:0,rot:b?b.rotation:0,floors:p.floors||0,fh:p.floor_height||(b&&b.floor_height)||3};});
  const lv={Ground:0,'Level 1':1};
  return{name:D.project.name,plot:clone(D.plot.outline_m),entered:'by sides and angles',pin:[26.8508,80.9993],north:0,
    edges:D.plot.edges.map(e=>({role:e.role,road:e.road_width_m})),law:true,klass:'Built-up',rate:42000,els,
    rooms:D.rooms.map((r,i)=>({id:'r'+i,el:'e0',level:lv[r.level],name:r.name,type:r.type,pts:clone(r.outline_m)})),
    grid:{el:'e0',across:[5,4,5],along:[4,4,4]},
    prog:D.totals.rows.map(r=>({name:r.name,type:r.type,count:r.count,area:r.area,dept:'',storey:'',tag:'',notes:'',clear:''})),
    circ:15,adj:Object.fromEntries(D.adj.map(a=>[pairKey(a.a,a.b),a.relation])),answers:{},confirmed:{},reports:[]};
}
function emptyDesign(name){const d=sampleDesign();return Object.assign(d,{name:name||'New project',plot:null,entered:'',pin:null,edges:[],law:false,klass:'',rate:'',els:[],rooms:[],grid:null,prog:[],adj:{},reports:[]});}
function pairKey(a,b){return[a,b].sort().join('|');}

/* ---------- the state of the screen ---------- */
const S={theme:'dark',units:'m',density:'compact',motion:'full',singleKeys:true,stage:'massing',tool:'select',opt:{},draw:null,queue:null,
  panel:null,lastPanel:'rules',pinned:false,panelW:{},tab:{issues:'layout',programme:'targets'},folds:{},view:'plan',level:0,openViews:['Ground','South-east','Programme'],style:'shaded',nav:'orbit',
  snap:true,labels:false,labelSet:{names:1,rooms:1,areas:1,sizes:0,edges:1,setbacks:1,grid:1,levels:0},labelSize:'medium',
  layers:{map:1,plot:1,envelope:1,rooms:1,grid:1,shapes:1,main:1,pavilion:1},solo:null,sel:null,limitsOn:true,marks:false,
  chat:{open:false,side:false,view:'talk',log:[],text:'',chips:[],agent:null,wait:[]},run:null,preview:null,compare:false,back:null,
  menu:null,page:null,setTab:'appearance',planned:false,statusOn:true,only:false,cue:null,save:'Saved',drafts:{},dirty:null,
  form:null,sides:null,lawForm:false,elemOpen:null,roomOpen:null,importOpen:false,filter:'All',group:'Rooms',tolerance:5,logWho:'Everyone',exact:false,runOnly:false,
  repair:null,repairs:[],dismissed:{},looked:'',agentsOff:{},agentEdit:null,extraAgents:[],token:null,report:null,facing:0,search:'',notify:{run:1,issue:1,save:0},
  undo:[],redo:[],act:[]};
let M=sampleDesign();
S.act=[...D.history.map(h=>({who:'People',name:'You',words:h.words==='space.place'?'Placed a room':'Linked a room to its element',exact:h.words,ok:'Done'})),
  ...D.log.slice().reverse().map(l=>({who:'Agents',name:'Massing designer',run:true,at:l.at.slice(11,19),words:({'rules.permissible':'Read what the bye-law allows','massing.propose':'Worked out where elements can stand','massing.apply':'Put the elements in its option','option.check':'Checked the rules','task.finish':'Finished'}[l.tool]||l.tool)+' ('+l.title+')',exact:l.tool,ok:'Done'}))];

/* ---------- lengths, areas ---------- */
const group=(n,d=2)=>Number(n).toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
function feet(m){let e=Math.round(m/0.0254*8);const neg=e<0;e=Math.abs(e);const ft=Math.floor(e/96);e-=ft*96;const inch=Math.floor(e/8);let n=e-inch*8,q=8;while(n&&n%2===0){n/=2;q/=2;}
  return(neg?'−':'')+ft+'′-'+inch+(n?' '+n+'/'+q:'')+'″';}
const len=m=>S.units==='m'?group(m)+' m':feet(m);
const area=a=>S.units==='m'?group(a)+' m²':group(a*10.76391)+' sq ft';
const areaNo=a=>group(S.units==='m'?a:a*10.76391);
const unitA=()=>S.units==='m'?'m²':'sq ft';
/* what a person typed, in metres. A unit that is written counts in either unit system; a bare number is in the unit of the project. null: it cannot be read */
const NUM='(\\d{1,3}(?:,\\d{3})+(?:\\.\\d*)?|\\d+(?:\\.\\d*)?|\\.\\d+)',INCH='(?:(\\d+(?:\\.\\d+)?)(?:[\\s-]+(\\d+)/(\\d+))?|(\\d+)/(\\d+))';
const RL={one:RegExp('^'+NUM+'\\s*(mm|millimet(?:re|er)s?|cm|centimet(?:re|er)s?|m|met(?:re|er)s?|ft|foot|feet|\')?$'),both:RegExp('^(\\d+)\\s*(?:ft|foot|feet|\')\\s*-?\\s*'+INCH+'\\s*(?:in|inch|inches|")?$'),inch:RegExp('^'+INCH+'\\s*(?:in|inch|inches|")$'),bare:RegExp('^(\\d+)[\\s-]+(?!\\d+/)'+INCH+'$')};
const inches=(w,n,d,n2,d2)=>{const a=+(n??n2??0),b=+(d??d2??1);return a&&!(a<b)?NaN:+(w||0)+a/b;};
function readLen(t){t=String(t).trim().toLowerCase().replace(/[’‘′]/g,"'").replace(/[”“″]|''/g,'"').replace(/−/g,'-');const neg=t[0]==='-'?-1:1;if(neg<0)t=t.slice(1).trim();let m,v=null;
  if(m=t.match(RL.one)){const u=m[2]||(S.units==='m'?'m':'ft');v=+m[1].replace(/,/g,'')*(/^(mm|milli)/.test(u)?.001:/^c/.test(u)?.01:/^m/.test(u)?1:.3048);}
  else if(m=t.match(RL.inch))v=inches(...m.slice(1))*.0254;
  else if((m=t.match(RL.both))||(S.units==='ft'&&(m=t.match(RL.bare)))){const i=inches(...m.slice(2));v=i<12?(+m[1]*12+i)*.0254:null;}
  return Number.isFinite(v)?v*neg:null;}
function readArea(t){const m=String(t).trim().toLowerCase().match(RegExp('^'+NUM+'\\s*(m²|m2|sq\\.?\\s?m|sqm|ft²|ft2|sq\\.?\\s?ft|sft)?$'));if(!m)return null;const ft=m[2]?/f/.test(m[2]):S.units==='ft';return+m[1].replace(/,/g,'')/(ft?10.76391:1);}
const readWhole=t=>/^\d+$/.test(String(t).trim())?+t:null;
const readAngle=t=>{const m=String(t).trim().replace(/−/g,'-').match(/^(-?\d+(?:\.\d+)?)\s*°?$/);return m?+m[1]:null;};
/* bays: a comma between them, or plain numbers with spaces. null when one of them cannot be read */
function readLens(t){t=String(t).trim();const l=(/[,;]/.test(t)?t.split(/[,;]/):/^[\d.\s]+$/.test(t)?t.split(/\s+/):[t]).map(x=>x.trim()).filter(Boolean).map(readLen);return l.length&&l.every(v=>v>0)?l:null;}
function refuse(v,n,kind){const q='“'+String(v).trim().slice(0,24)+'”';say((n!=null?(kind==='floors'?'An element needs one floor or more.':'A size must be above zero.'):!String(v).trim()?'Nothing was typed.':kind==='area'?q+' cannot be read as an area. Type it like 120, 120 m² or 1,290 sq ft.':kind==='floors'?q+' cannot be read as floors. Type a whole number, like 3.':kind==='rot'?q+' cannot be read as an angle. Type degrees, like 15.':q+' cannot be read as a length. Type it like 8.25 m, 850 cm or 26′-6 1/2″.')+' The value before is kept.',1);}

/* ---------- figures and rules, worked out the simple way; the product asks the core ---------- */
const polyArea=p=>Math.abs(p.reduce((s,[x,y],i)=>{const[a,b]=p[(i+1)%p.length];return s+x*b-a*y;},0)/2);
function outline(e){if(e.shape==='poly')return e.pts;if(e.shape==='bubble'){const r=Math.sqrt(e.area/Math.PI),o=[];for(let i=0;i<40;i++){const t=i/40*Math.PI*2;o.push([e.cx+r*Math.cos(t),e.cy+r*Math.sin(t)]);}return o;}
  const c=Math.cos(e.rot*Math.PI/180),s=Math.sin(e.rot*Math.PI/180);return[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>{const x=a*e.w/2,y=b*e.d/2;return[e.cx+x*c-y*s,e.cy+x*s+y*c];});}
const elArea=e=>e.shape==='box'?e.w*e.d:e.shape==='bubble'?e.area:polyArea(e.pts);
const elsNow=()=>S.preview!=null?OPTIONS()[S.preview].els:M.els;
function figures(els=M.els){const b=els.filter(e=>e.kind==='element'),plot=M.plot?polyArea(M.plot):0,foot=b.reduce((s,e)=>s+elArea(e),0),bua=b.reduce((s,e)=>s+elArea(e)*e.floors,0),h=b.reduce((m,e)=>Math.max(m,e.floors*e.fh),0);
  return{plot,foot,bua,h,cov:plot?foot/plot:0,far:plot?bua/plot:0,storeys:b.reduce((m,e)=>Math.max(m,e.floors),0),count:b.length};}
const rolesReady=()=>M.edges.length&&M.edges.every(e=>e.role)&&M.edges.some(e=>e.role==='front'&&e.road);
/* where an element stands: every one is held against the plot line and the setback of each edge */
const signed=p=>p.reduce((s,[x,y],i)=>{const[a,b]=p[(i+1)%p.length];return s+x*b-a*y;},0)/2;
const plotSides=()=>{const P=M.plot,s=Math.sign(signed(P));return P.map((a,i)=>{const b=P[(i+1)%P.length],L=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return{i,a,b,n:[-(b[1]-a[1])/L*s,(b[0]-a[0])/L*s],set:SETBACK[M.edges[i]?.role]||0};});};
const deep=(p,e)=>(p[0]-e.a[0])*e.n[0]+(p[1]-e.a[1])*e.n[1];/* how far inside the line of an edge */
const convex=E=>E.every(e=>M.plot.every(p=>deep(p,e)>-1e-6));
const toSeg=(p,a,b)=>{const x=b[0]-a[0],y=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*y)/(x*x+y*y||1)));return Math.hypot(p[0]-a[0]-t*x,p[1]-a[1]-t*y);};
const side=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
const cross=(a,b,c,d)=>side(a,b,c)*side(a,b,d)<-1e-9&&side(c,d,a)*side(c,d,b)<-1e-9;
/* the buildable outline: every edge moved in by its setback */
function envelope(){const E=plotSides();if(convex(E))return E.reduce((P,e)=>P.flatMap((p,i)=>{const q=P[(i+1)%P.length],a=deep(p,e)-e.set,b=deep(q,e)-e.set,o=a>=0?[p]:[];if(a>=0!==b>=0){const t=a/(a-b);o.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]);}return o;}),M.plot);
  return E.map((e,i)=>{const f=E[(i+E.length-1)%E.length],D=f.n[0]*e.n[1]-f.n[1]*e.n[0],u=f.n[0]*e.a[0]+f.n[1]*e.a[1]+f.set,v=e.n[0]*e.a[0]+e.n[1]*e.a[1]+e.set;return Math.abs(D)<1e-6?[e.a[0]+e.n[0]*e.set,e.a[1]+e.n[1]*e.set]:[(u*e.n[1]-v*f.n[1])/D,(f.n[0]*v-e.n[0]*u)/D];});}
function placeFault(el){const E=plotSides(),out=outline(el),flat=convex(E),segs=out.map((p,i)=>[p,out[(i+1)%out.length]]);let over=null,near=null;
  for(const e of E){const cut=!flat&&segs.some(([p,q])=>cross(p,q,e.a,e.b)),gap=flat?Math.min(...out.map(p=>deep(p,e))):cut?0:Math.min(...segs.map(([p,q])=>Math.min(toSeg(p,e.a,e.b),toSeg(q,e.a,e.b),toSeg(e.a,p,q),toSeg(e.b,p,q))));
    if(flat?gap<-.001:cut){const by=flat?-gap:Math.max(0,...out.filter(p=>!inside(p,M.plot)).map(p=>toSeg(p,e.a,e.b)));if(!over||by>over.by)over={e,by};}else if(gap<e.set-.001&&(!near||e.set-gap>near.short))near={e,gap,short:e.set-gap};}
  if(!over&&!flat&&!inside(mid(out),M.plot))over={e:E[0],away:1};
  const f=over||near;if(!f)return null;const at='edge '+(f.e.i+1);
  return{place:el.id,key:'place:'+el.id,title:el.name+(over?' stands over the plot line':' stands in a setback'),short:over?'Element over the plot line':'Element in a setback',
    says:over?(f.away?'it is outside the plot.':'it crosses '+at+(f.by>.005?' by '+len(f.by):'')+'.'):'it is '+len(f.gap)+' from '+at+', and '+len(f.e.set)+' is asked there (clause 3.2.4.1).'};}
function rules(els=M.els){const f=figures(els);if(!M.plot)return{state:'none',word:'No plot yet',why:'Enter the plot and the limits appear here.',limits:[]};
  if(!M.law)return{state:'none',word:'No bye-law yet',why:'Choose the authority and the use.',limits:[]};
  const miss=[...(rolesReady()?[]:[['the road side','Say which edge faces the road, and how wide the road is.']]),...(M.klass?[]:[['the area class','Choose the area class: built-up, or not built-up.']])];
  if(miss.length)return{state:'none',word:'Not known: '+miss[0][0]+' is missing',why:miss.map(x=>x[1]).join(' '),limits:[]};
  const L=D.rules.limits,mk=(key,name,used,limit,clause,kind)=>{const l={key,name,used,limit,clause,kind,over:used>limit+1e-6};return Object.assign(l,{title:name+' is over the limit',short:name+' over: '+val(l,used)+' of '+val(l,limit),says:val(l,used)+', and '+val(l,limit)+' is allowed (clause '+clause+').'});};
  const limits=[mk('coverage','Ground coverage',f.foot,L[0].limit,L[0].clause,'a'),mk('bua','Built-up area',f.bua,L[1].limit,L[1].clause,'a'),mk('height','Height',f.h,L[2].limit,L[2].clause,'l')];
  const bad=[...els.filter(e=>e.kind==='element').map(placeFault).filter(Boolean),...limits.filter(l=>l.over)];
  return{state:bad.length?'broken':'kept',word:bad.length?bad[0].title:'Permitted, unverified',bad,limits};}
const cap=s=>s[0].toUpperCase()+s.slice(1);
const val=(l,v)=>l.kind==='a'?area(v):len(v);
const LEVELS=['Ground','Level 1','Level 2','Level 3','Level 4'];
const maxLevel=()=>Math.max(0,...M.els.filter(e=>e.kind==='element').map(e=>e.floors-1));
const byId=id=>M.els.find(e=>e.id===id)||M.rooms.find(r=>r.id===id);
const selEl=()=>S.sel&&S.sel.length===1?M.els.find(e=>e.id===S.sel[0]):null;
const selRoom=()=>S.sel&&S.sel.length===1?M.rooms.find(e=>e.id===S.sel[0]):null;
const TYPES={living_room:'Living room',dining:'Dining',kitchen:'Kitchen',guest_bedroom:'Guest bedroom',family_lounge:'Family lounge',master_bedroom:'Master bedroom',bedroom:'Bedroom',kids_bedroom:'Children’s bedroom',library:'Library',puja_room:'Puja room',store:'Store',powder_room:'Powder room',attached_toilet:'Attached toilet',dressing:'Dressing',foyer:'Foyer',staircase_hall:'Staircase',utility:'Utility'};
const TINT={living_room:'living',dining:'living',family_lounge:'living',library:'living',puja_room:'living',guest_bedroom:'sleeping',master_bedroom:'sleeping',bedroom:'sleeping',kids_bedroom:'sleeping',dressing:'sleeping',powder_room:'wet',attached_toilet:'wet',kitchen:'service',store:'service',utility:'service',foyer:'way',staircase_hall:'way'};
const typeName=t=>TYPES[t]||t;
function targets(){return M.prog.map((p,i)=>{const drawn=M.rooms.filter(r=>r.name===p.name).reduce((s,r)=>s+polyArea(r.pts),0),ask=p.area*p.count,diff=drawn-ask;
  return{i,name:p.name,dept:p.dept||'No department',storey:p.storey||'No storey',ask,drawn,diff,stands:!drawn?'Not drawn':Math.abs(diff)<=ask*S.tolerance/100+1e-9?'Met':diff>0?'Over':'Under'};});}

/* three options: two from the recorded run, and the design as it stands. Shapes are ours, figures are the core's. */
function OPTIONS(){const el=(id,name,cy,w,d)=>({id,kind:'element',name,shape:'box',cx:8.9,cy,w,d,rot:0,floors:4,fh:3}),m=D.massing;
  return[{name:'One element',rec:true,els:[el('o1','Element 1',13.5,14.5,256.035/14.5)],share:'99.6%',odd:m[1].odd,sum:m[1].summary},
   {name:'Two elements',els:[el('o1','Element 1',8.2,14.5,100.5/14.5),el('o2','Element 2',18.2,14.5,100.5/14.5)],share:'78.2%',odd:m[2].odd,sum:m[2].summary},
   {name:'As it stands now',now:true,els:clone(M.els),odd:[]}];}

/* ---------- change, undo, save ---------- */
let saveT;
function saved(){S.save='Saving…';clearTimeout(saveT);saveT=setTimeout(()=>{S.save='Saved';draw();},700);}
function commit(words,exact,fn,who='People',name='You'){S.undo.push(JSON.stringify(M));if(S.undo.length>60)S.undo.shift();S.redo=[];fn();
  S.act.push({who,name,words,exact,ok:'Done',at:clock()});S.sel=(S.sel||[]).filter(byId);if(!S.sel.length)S.sel=null;S.level=Math.min(S.level,maxLevel());saved();draw();}
const clock=()=>new Date().toTimeString().slice(0,8);
function undo(){if(!S.undo.length)return say('Nothing to undo.');S.redo.push(JSON.stringify(M));M=JSON.parse(S.undo.pop());afterJump('Taken back.');}
function redo(){if(!S.redo.length)return say('Nothing to do again.');S.undo.push(JSON.stringify(M));M=JSON.parse(S.redo.pop());afterJump('Done again.');}
function afterJump(t){S.sel=(S.sel||[]).filter(byId);if(!S.sel.length)S.sel=null;S.level=Math.min(S.level,maxLevel());saved();say(t);}
let cueT;
function say(t,bad){S.cue={t,bad};clearTimeout(cueT);cueT=setTimeout(()=>{S.cue=null;draw();},4200);draw();}

/* ---------- small makers of controls ---------- */
function btn(o){const w=o.word!=null?`<span class="w">${esc(o.word)}</span>`:'';
  return`<button type="button" class="b ${o.cls||''}"${o.id?` id="${o.id}"`:''} data-do="${esc(o.do||'')}"${o.f?` data-feature="${o.f}"`:''}${o.pressed!=null?` aria-pressed="${!!o.pressed}"`:''}${o.open!=null?` aria-expanded="${!!o.open}" aria-haspopup="${o.pop||'dialog'}"`:''}${o.off?' aria-disabled="true"':''}${o.label?` aria-label="${esc(o.label)}"`:''}${o.tip||(!w&&o.label)?` data-tip="${esc(o.tip||o.label)}"`:''}${o.key?` data-key="${esc(o.key)}"`:''}${o.extra||''}>${o.icon?icon(o.icon,o.size):''}${w}${o.after||''}</button>`;}
const field=(o)=>`<label class="fl ${o.cls||''}"${o.f?` data-feature="${o.f}"`:''}><span>${esc(o.label)}</span><input class="f ${o.num?'n':''}" ${o.id?`id="${o.id}"`:''} data-in="${esc(o.in||'draft')}" data-k="${esc(o.k||o.in)}" value="${esc(S.drafts[o.k||o.in]??o.value??'')}" ${o.ph?`placeholder="${esc(o.ph)}"`:''} ${o.off?'disabled':''} ${o.bad?'aria-invalid="true"':''} autocomplete="off" spellcheck="false"></label>`;
const pick=(o)=>`<label class="fl ${o.cls||''}"${o.f?` data-feature="${o.f}"`:''}><span>${esc(o.label)}</span><span class="sel"><select class="f" data-in="${esc(o.in)}" ${o.id?`id="${o.id}"`:''} ${o.aria?`aria-label="${esc(o.aria)}"`:''}>${o.list.map(x=>{const[v,t]=Array.isArray(x)?x:[x,x];return`<option value="${esc(v)}"${String(v)===String(o.value)?' selected':''}>${esc(t)}</option>`;}).join('')}</select>${icon('chevron-down',14)}</span></label>`;
const seg=(name,list,cur,f)=>`<div class="seg" role="group" aria-label="${esc(name)}"${f?` data-feature="${f}"`:''}>${list.map(([v,t,d,ff])=>`<button type="button" class="sg" data-do="${esc(d)}" aria-pressed="${v===cur}"${ff?` data-feature="${ff}"`:''}>${esc(t)}</button>`).join('')}</div>`;
const tick=(t,on,d,f)=>`<button type="button" class="tick" role="checkbox" aria-checked="${!!on}" data-do="${esc(d)}"${f?` data-feature="${f}"`:''}><span class="bx">${on?icon('check',13):''}</span><span>${esc(t)}</span></button>`;
const fold=(k,title,body,f,note)=>`<section class="fold${S.folds[k]?' on':''}"${f?` data-feature="${f}"`:''}><button type="button" class="fh" data-do="fold:${k}" aria-expanded="${!!S.folds[k]}">${icon(S.folds[k]?'chevron-down':'chevron-right',15)}<span>${esc(title)}</span>${note?`<em>${esc(note)}</em>`:''}</button>${S.folds[k]?`<div class="fb">${body()}</div>`:''}</section>`;
const kv=(k,v,f)=>`<div class="kv"${f?` data-feature="${f}"`:''}><span>${esc(k)}</span><b>${v}</b></div>`;
const none=(t,more='')=>`<div class="none"><p>${esc(t)}</p>${more}</div>`;
/* the one motif: a limit drawn as a scale, with the stop where the bye-law puts it */
function gauge(used,limit,small){const max=limit*1.16,p=Math.min(100,used/max*100),s=limit/max*100;return`<span class="gauge${used>limit?' over':''}${small?' small':''}" aria-hidden="true"><i style="width:${Math.min(p,s)}%"></i>${used>limit?`<u style="left:${s}%;width:${p-s}%"></u>`:''}<s style="left:${s}%"></s></span>`;}

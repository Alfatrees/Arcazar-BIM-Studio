"use strict";
/* State, undo, units, simple arithmetic. In the product the Rust core does every sum; this drawing only repeats sums simple
   enough to check by hand (width times depth times floors), and takes everything else from the sample. */
const X=window.SAMPLE,REC=window.RECORDED,FT=window.FEATURES;
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const ico=(n,c='')=>`<svg class="i ${c}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]||''}</svg>`;
const clone=o=>JSON.parse(JSON.stringify(o));
const uid=(()=>{let n=100;return p=>p+(++n)})();

/* ---------- the model that undo steps through ---------- */
function sampleModel(five){
  const m={name:X.project.name,code:'P-0001',units:'metric',grouping:'1,234,567',pin:{lat:26.8508,lon:80.9993,how:'typed'},north:0,
    plot:{pts:clone(X.plot.outline_m),how:'by sides and angles',roles:X.plot.edges.map(e=>e.role),roads:X.plot.edges.map(e=>e.road_width_m)},
    law:{on:true,authority:'Lucknow Development Authority',use:'Residential plotted single unit'},area:'Built-up area',rate:42000,
    els:[],rooms:[],grid:null,programme:[],circulation:15,adj:{},checked:{},asks:{},kept:null,sampleRooms:true};
  X.elements.forEach((e,i)=>{const p=e.parameters,b=(p.footprint||p.shape).box,u=(p.shape||{}).bubble;
    m.els.push(b?{id:'e'+i,kind:p.floors?'element':'sketch',shape:'box',name:e.name,cx:b.centre[0],cy:b.centre[1],w:b.width,d:b.depth,rot:0,floors:p.floors||null,fh:p.floor_height||b.floor_height}
      :{id:'e'+i,kind:'sketch',shape:'bubble',name:e.name,cx:u.centre[0],cy:u.centre[1],area:u.area,rot:0,floors:null,fh:3})});
  const mh=m.els[0];if(five)mh.floors=5;
  m.grid={el:mh.id,across:[...X.grid.across],along:[...X.grid.along]};
  X.rooms.forEach((r,i)=>m.rooms.push({id:'r'+i,el:mh.id,level:r.level==='Ground'?0:1,name:r.name,type:r.type,pts:r.outline_m.map(([x,y])=>[x-mh.cx,y-mh.cy])}));
  X.programme_comparison.comparison.rows.forEach((r,i)=>m.programme.push({id:'p'+i,name:r.name,type:X.programme_totals.totals.rows[i].type,count:r.count,area:r.area.target,dept:'',storey:'Any',tag:'',notes:'',clear:''}));
  for(const l of ['Ground','Level 1'])for(const a of X.adjacency_by_level[l].met)m.adj[adjKey(a.a,a.b)]={adjacent:'A',near:'N',not_from:'F',apart:'X'}[a.relation];
  return m;
}
const adjKey=(a,b)=>[a,b].sort().join('|');
const emptyModel=(name,units)=>({name,code:'P-0003',units,grouping:'1,234,567',pin:null,north:0,plot:null,law:null,area:null,rate:null,els:[],rooms:[],grid:null,programme:[],circulation:15,adj:{},checked:{},asks:{},kept:null});

const S={
  m:sampleModel(),undo:[],redo:[],save:'Saved',
  theme:'dark',density:'compact',motion:'full',
  view:'plan',level:0,style:'shaded',readings:true,snap:true,notes:false,noteSet:{names:1,areas:1,heights:1,sides:1,plot:1,setbacks:1,envelope:1,ratios:1},noteSize:'normal',
  layers:{map:1,boundary:1,envelope:1,bubbles:1,free:1,elements:1,grid:1},solo:null,set:null,
  sel:null,tool:null,pts:[],queue:null,tipOff:false,
  open:{L:null,R:null},held:{},guest:{},last:null,folds:{site:null,rules:null,layers:null},tabs:{values:'one',issues:'layout',programme:'rooms',history:'requests'},
  drafts:{},plotWay:'Bearings and distances',whereWay:'Coordinates',side:null,hotRow:null,
  opt:{box:{w:10,d:8,fh:3,floors:1,element:true},bubble:{area:12},room:{how:'Rectangle',level:0,type:null},grid:{across:'5, 4, 5',along:'4, 4, 4'}},
  reports:[],issues:null,repairs:[],page:null,menu:null,viewonly:false,signed:true,limitsOn:true,
  acts:REC.hist.map(h=>({at:h[0],who:h[1],words:{'rules.attach':'Attach the bye-law','rules.set_facts':'Set the site facts','space.link':'Link a room to the programme'}[h[2]]||h[2],code:h[2],ok:h[3]})),
  v:{x:10,y:12,s:20,fit:true},cam:{yaw:-40,pitch:32,s:14,ox:0,oy:0,mode:'orbit'},
  audit:{say:true,look:true}
};
let saveT;
function touchSave(){S.save='Saving…';clearTimeout(saveT);saveT=setTimeout(()=>{S.save='Saved';paintTop()},700)}
function now(){return new Date().toTimeString().slice(0,8)}
function commit(words,fn,who='You'){S.undo.push({m:clone(S.m),words});if(S.undo.length>100)S.undo.shift();S.redo=[];fn(S.m);S.acts.push({at:now(),who,words,code:words,ok:'Done'});touchSave();refresh()}
function step(from,to,word){const u=S[from].pop();if(!u){say(from==='undo'?'Nothing to undo.':'Nothing to do again.');return}S[to].push({m:clone(S.m),words:u.words});S.m=u.m;if(S.sel&&!thing(S.sel))S.sel=null;touchSave();refresh();say(word+': '+u.words)}
const doUndo=()=>step('undo','redo','Taken back'),doRedo=()=>step('redo','undo','Done again');

/* ---------- units ---------- */
const imp=()=>S.m.units==='imperial';
function group(s){let [a,b]=s.split('.');const neg=a[0]==='−';if(neg)a=a.slice(1);
  a=S.m.grouping==='12,34,567'&&a.length>3?a.slice(0,-3).replace(/\B(?=(\d\d)+$)/g,',')+','+a.slice(-3):a.replace(/\B(?=(\d{3})+$)/g,',');return(neg?'−':'')+a+(b?'.'+b:'')}
const n2=x=>group((x<0?'−':'')+Math.abs(x).toFixed(2));
function len(m){if(m==null)return'';if(!imp())return n2(m)+' m';let e=Math.round(Math.abs(m)/.0254*8),f=Math.floor(e/96);e-=f*96;const i=Math.floor(e/8);let k=e%8,d=8;while(k&&k%2===0){k/=2;d/=2}return(m<0?'−':'')+f+'′-'+i+(k?' '+k+'/'+d:'')+'″'}
const size=(a,b)=>imp()?len(a)+' × '+len(b):n2(a)+' × '+n2(b)+' m';
const area=a=>a==null?'':imp()?n2(a/.09290304)+' sq ft':n2(a)+' m²';
/* A length is read whole or not at all (NaN). A bare number is in the project's own unit. */
function parseLen(t){t=String(t).trim().toLowerCase().replace(/[’‘′]/g,"'").replace(/[“”″]|''/g,'"').replace(/[−–]/g,'-')
    .replace(/\s*(?:feet|foot|ft)(?![a-z])\.?/,"'").replace(/\s*(?:inches|inch|in)(?![a-z])\.?/,'"').replace(/^-?\d{1,3}(?:,\d{2,3})*,\d{3}(?![\d,])/,x=>x.replace(/,/g,''));
  const g=t.match(/^(-?)(\d+(?:\.\d+)?|\.\d+)\s*(mm|cm|m|metres?|meters?)?$/);if(g)return(g[1]?-1:1)*g[2]*(g[3]?{mm:.001,cm:.01}[g[3]]||1:imp()?.3048:1);
  /* feet, inches and a fraction of an inch; the inch mark may be left out only after feet */
  const f=t.match(/^(-?)(?:(\d+(?:\.\d+)?)'\s*-?\s*)?(.*?)\s*("?)$/),i=f[3].match(/^(?:(\d+(?:\.\d+)?|\.\d+)(?:$|[\s-]+(?=\d+\/)))?(?:(\d+)\/(\d+))?$/);
  if(!i||!(f[4]?f[3]:f[2])||(i[2]&&!(+i[2]<+i[3])))return NaN;
  return(f[1]?-1:1)*((+f[2]||0)*12+(+i[1]||0)+(i[2]?i[2]/i[3]:0))*.0254}
function parseArea(t){const g=String(t).trim().toLowerCase().replace(/^\d{1,3}(?:,\d{2,3})*,\d{3}(?![\d,])/,x=>x.replace(/,/g,'')).match(/^(\d+(?:\.\d+)?|\.\d+)\s*(?:(m²|m2|sq\.? ?m|sqm)|(ft²|ft2|sq\.? ?ft|sqft|sft))?$/);
  return g?g[1]*(g[3]||(!g[2]&&imp())?.09290304:1):NaN}
/* the bays of a grid: numbers with spaces between, or lengths with commas between. null when one cannot be read */
function parseBays(s){s=s.trim();const b=(/^[\d.\s]+$/.test(s)?s.split(/\s+/):s.split(/[,;]/)).map(parseLen);return b.every(n=>n>0)?b:null}
/* why a size was refused, how to write it, and what still stands */
const refused=(v,what,n,ways,old)=>`${!v.trim()?`Type ${what}`:n<=0?`${what[0].toUpperCase()+what.slice(1)} must be above zero`:`“${v.trim()}” cannot be read as ${what}`}. Write it like ${ways}.${old?` It stays ${old}.`:''}`;
const noLen=(v,old)=>refused(v,'a length',parseLen(v),imp()?'12′-6 1/2″, 8 ft or 2.5 m':'8.5 m, 850 cm or 12′-6 1/2″',old);
const noArea=(v,old)=>refused(v,'an area',parseArea(v),imp()?'150 sq ft or 14 m²':'14 m² or 150 sq ft',old);

/* ---------- shapes ---------- */
const rad=d=>d*Math.PI/180;
function turn([x,y],a){const c=Math.cos(rad(a)),s=Math.sin(rad(a));return[x*c-y*s,x*s+y*c]}
const shoe=p=>{let a=0;p.forEach(([x,y],i)=>{const q=p[(i+1)%p.length];a+=x*q[1]-q[0]*y});return Math.abs(a/2)};
const box=p=>{const a=p.map(q=>q[0]),b=p.map(q=>q[1]);return{x0:Math.min(...a),x1:Math.max(...a),y0:Math.min(...b),y1:Math.max(...b)}};
const mid=p=>{const b=box(p);return[(b.x0+b.x1)/2,(b.y0+b.y1)/2]};
function inside([x,y],p){let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const[a,b]=p[i],[e,f]=p[j];if((b>y)!==(f>y)&&x<(e-a)*(y-b)/(f-b)+a)c=!c}return c}
function local(e){if(e.shape==='bubble'){const r=Math.sqrt(e.area/Math.PI);return Array.from({length:40},(_,i)=>turn([r,0],i*9))}
  if(e.shape==='free')return e.pts;const w=e.w/2,d=e.d/2;return[[-w,-d],[w,-d],[w,d],[-w,d]]}
const toWorld=(e,p)=>{const q=turn(p,e.rot||0);return[q[0]+e.cx,q[1]+e.cy]};
const toLocal=(e,p)=>turn([p[0]-e.cx,p[1]-e.cy],-(e.rot||0));
const poly=e=>local(e).map(p=>toWorld(e,p));
const foot=e=>e.shape==='bubble'?e.area:e.shape==='free'?shoe(e.pts):e.w*e.d;
const height=e=>e.floors?e.floors*e.fh:0;
const el=id=>S.m.els.find(e=>e.id===id),room=id=>S.m.rooms.find(r=>r.id===id);
const thing=id=>el(id)||room(id);
const roomPoly=r=>r.pts.map(p=>toWorld(el(r.el),p));
const levels=e=>e.floors||1;
const levelName=i=>i===0?'Ground':'Level '+i;
const topLevel=()=>Math.max(1,...S.m.els.filter(e=>e.kind==='element').map(levels));

/* ---------- figures and limits ---------- */
const plotArea=()=>S.m.plot?shoe(S.m.plot.pts):0;
/* What the recorded rules (recorded.js) say of the plot as it stands: its limits and the outline inside its setbacks.
   They were recorded for one use, for built-up area and for one span of plot sizes. Outside that, the answer is why it is not known. */
const ruleRows=n=>REC.rules.find(r=>r.name===n).rows.map(([when,v])=>[when.replace(/,/g,'').match(/\d+/g)?.map(Number),parseFloat(v)]);
const ruleOf=n=>ruleRows(n)[0][1];
const baseArea=A=>{let from=0,a=0;for(const[span,k]of ruleRows('Floor area ratio')){const to=span.at(-1);a+=Math.max(0,Math.min(A,to)-from)*k;from=to}return a};
/* every corner turns the same way, once round */
const convex=p=>{let turns=0;const n=p.length;for(let i=0;i<n;i++){const[a,b,c]=[p[i],p[(i+1)%n],p[(i+2)%n]],u=[b[0]-a[0],b[1]-a[1]],v=[c[0]-b[0],c[1]-b[1]],t=Math.atan2(u[0]*v[1]-u[1]*v[0],u[0]*v[0]+u[1]*v[1]);if(t<-1e-6)return false;turns+=t}return Math.abs(turns-2*Math.PI)<1e-3};
/* the plot, cut along a line inside each edge at that edge's setback */
function insideSetbacks(p,set){let q=p;p.forEach((a,i)=>{const b=p[(i+1)%p.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]),far=c=>((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))/L-set[i];
  q=q.flatMap((c,k)=>{const d=q[(k+1)%q.length],m=far(c),n=far(d),cut=m*n<0?[[c[0]+(d[0]-c[0])*m/(m-n),c[1]+(d[1]-c[1])*m/(m-n)]]:[];return m>=0?[c,...cut]:cut})});return q}
function limitsHere(){const m=S.m,p=m.plot,no=(go,why,word='Not known')=>({go,why,word});
  if(!p)return no(m.pin?'plot':'where','Enter the plot first. The rules wait for it.','No plot yet');
  if(!m.law)return no('law','No bye-law is attached yet.','No bye-law');
  const A=plotArea(),front=p.roles.indexOf('front'),road=p.roads[front],[from,to]=ruleRows('Front setback')[0][0],least=ruleOf('Least road width');
  if(front<0||!road)return no('edges','Say which edge faces the road, and how wide the road is.');
  if(!p.roles.every(Boolean))return no('edges','Give every edge a role: front, side or rear.');
  if(!m.area)return no('facts','Choose the area class of the site.');
  if(m.law.use!=='Residential plotted single unit')return no('law','This drawing holds the rules of one building use only: residential, plotted, single unit.');
  if(m.area!=='Built-up area')return no('facts','This drawing holds the rules for the area class “Built-up area” only.');
  if(road<least)return no('edges',`This drawing holds the rules for a road of ${len(least)} or wider only.`);
  if(A<from||A>=to)return no('plot',`This drawing holds the rules for plots from ${area(from)} to below ${area(to)} only. This plot has ${area(A)}.`);
  if(!convex(p.pts))return no('plot','This drawing works out setbacks only for a plot without an inward corner.');
  /* a side on a second road takes the front setback */
  const set=p.roles.map((r,i)=>ruleOf(r==='rear'?'Rear setback':r==='front'||p.roads[i]?'Front setback':'Side setback, first side')),env=insideSetbacks(p.pts,set),envArea=env.length>2?shoe(env):0;
  if(envArea<.01)return no('plot','The setbacks of this plot leave no outline to build in.','No outline');
  return{set,env,envArea,built:baseArea(A),most:road>=ruleOf('Purchasable floor area ratio, least road width')?ruleOf('Maximum floor area ratio')*A:null,height:ruleOf('Height')}}
function figures(){const e=S.m.els.filter(x=>x.kind==='element'),pa=plotArea(),fp=e.reduce((a,x)=>a+foot(x),0),bu=e.reduce((a,x)=>a+foot(x)*x.floors,0);
  return{plot:pa,foot:fp,built:bu,cover:pa?fp/pa:null,far:pa?bu/pa:null,height:Math.max(0,...e.map(height))}}
const lawReady=()=>!limitsHere().why;
function outsideSetbacks(){const env=limitsHere().env;if(!env)return[];
  return S.m.els.filter(e=>e.kind==='element'&&poly(e).some(p=>env.some((a,i)=>{const b=env[(i+1)%env.length];return((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]))/Math.hypot(b[0]-a[0],b[1]-a[1])<-.02})))}
function verdict(){const L=limitsHere();if(L.why)return{state:'none',...L};
  const f=figures(),out=outsideSetbacks();
  const lim=[{k:'cover',name:'Ground coverage',used:f.foot,max:L.envArea,fmt:area,clause:'3.2.2.1, 3.2.4.1'},{k:'built',name:'Built-up area',used:f.built,max:L.built,fmt:area,clause:'3.2.2.1'},{k:'height',name:'Height',used:f.height,max:L.height,fmt:len,clause:'3.2.3'}]
    .map(l=>({...l,over:l.used>l.max+.005}));
  const broken=[...lim.filter(l=>l.over).map(l=>l.name),...(out.length?['Setbacks']:[])];
  const short={'Ground coverage':'Coverage over','Built-up area':'Area over','Height':'Height over','Setbacks':'Setback broken'};
  return{...L,state:broken.length?'over':'ok',lim,out,broken,word:broken.length>1?broken.length+' limits over':broken.length?short[broken[0]]:'Permitted'}
}
const placedOf=n=>{const e=S.m.rooms.filter(r=>r.name===n);return e.reduce((a,r)=>a+shoe(r.pts),0)};
function stands(row){const d=placedOf(row.name),t=row.area*row.count,tol=(S.tol??5)/100;return{t,d,diff:d-t,s:!d?'Not drawn':Math.abs(d-t)<=t*tol+1e-9?'Met':d>t?'Over':'Under'}}
const layoutFindings=()=>X.planning_checks.filter(c=>S.m.sampleRooms&&S.m.rooms.length&&S.m.rooms.some(r=>c.message.startsWith(r.name)||c.message.includes(r.name)));

/* ---------- marks for the feature list ---------- */
const F=(...ids)=>`data-feature="${ids.join(' ')}"`;
const featureName=id=>{const f=FT[id[0]][id.slice(1)-1];return f&&f.name};

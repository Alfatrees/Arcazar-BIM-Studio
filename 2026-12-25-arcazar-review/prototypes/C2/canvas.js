/* The drawing: plan in SVG, 3D as an axonometric in SVG, both from the same coordinates. */
'use strict';
const V={plan:{k:20,tx:0,ty:0,fitted:true},iso:{k:16,tx:0,ty:0,az:45,el:32,fitted:true}};
const NS='http://www.w3.org/2000/svg';
const css=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
function layout(){const st=$('#stage'),W=st.clientWidth,H=st.clientHeight,ph=size()==='phone',pw=S.panel&&!S.only&&!ph?panelWidth():0,rw=ph?0:rightWidth();return{W,H,pw,rw,free:{x0:pw,x1:W-rw}};}
function panelWidth(){const w=innerWidth;return Math.max(240,Math.min(w-120,560,S.panelW[S.panel]||(S.panel==='programme'?(w<1240?400:460):w<1240?288:300)));}
function rightWidth(){return S.only||!S.sel?0:innerWidth<1240?262:284;}
/* the drawing has the whole window whatever lies over it: nothing that opens moves it */
function paneRects(){const w=$('#stage').clientWidth;if(S.view==='both'){const h=Math.round(w/2);return{plan:{x:0,w:h},iso:{x:h,w:w-h}};}return S.view==='plan'?{plan:{x:0,w}}:{iso:{x:0,w}};}

/* ---- fit ---- */
function freeOf(which){const g=layout(),p=paneRects()[which];if(!p)return null;const x0=Math.max(p.x,g.free.x0),x1=Math.min(p.x+p.w,g.free.x1);return{x0:x0-p.x,x1:Math.max(x0+80,x1)-p.x,H:g.H};}
function fit(which){const f=freeOf(which);if(!f)return;const v=V[which],pad=which==='plan'?38:26,top=which==='plan'?(size()!=='desk'?64:innerWidth<1240?84:66):44,bot=S.only?30:66;let b;
  if(which==='plan'){const p=M.plot||[[0,0],[20,0],[20,28],[0,28]];b=[Math.min(...p.map(a=>a[0])),Math.min(...p.map(a=>a[1]))-1.6,Math.max(...p.map(a=>a[0])),Math.max(...p.map(a=>a[1]))];}
  else{const pts=[];(M.plot||[[0,0],[20,0],[20,28],[0,28]]).forEach(([x,y])=>pts.push(prj(x,y,0,1)));elsNow().filter(e=>e.kind==='element').forEach(e=>outline(e).forEach(([x,y])=>pts.push(prj(x,y,e.floors*e.fh,1))));b=[Math.min(...pts.map(a=>a[0])),Math.min(...pts.map(a=>-a[1])),Math.max(...pts.map(a=>a[0])),Math.max(...pts.map(a=>-a[1]))];}
  const w=f.x1-f.x0-pad*2,h=f.H-top-bot;v.k=Math.max(4,Math.min(w/(b[2]-b[0]),h/(b[3]-b[1])));
  v.tx=(f.x0+f.x1)/2-(b[0]+b[2])/2*v.k;v.ty=top+h/2+(b[1]+b[3])/2*v.k;v.fitted=true;}
function fitAll(){fit('plan');fit('iso');}
function prj(x,y,z,raw){const v=V.iso,a=v.az*Math.PI/180,e=v.el*Math.PI/180,c=[Math.sin(a),-Math.cos(a)],dx=x-10.5,dy=y-14;/* camera stands on the side c: 0 front, 90 right */
  const sx=dx*-c[1]+dy*c[0],up=-(dx*c[0]+dy*c[1])*Math.sin(e)+z*Math.cos(e);return raw?[sx,-up]:[v.tx+sx*v.k,v.ty-up*v.k];}
const toS=([x,y])=>[V.plan.tx+x*V.plan.k,V.plan.ty-y*V.plan.k];
const toW=(sx,sy)=>[(sx-V.plan.tx)/V.plan.k,(V.plan.ty-sy)/V.plan.k];
const pt=a=>a.map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ');
/* half a metre, or half a foot */
const stepNow=()=>S.units==='ft'?.1524:.5;
const snap=n=>S.snap?Math.round(n/stepNow())*stepNow():S.units==='ft'?n:Math.round(n*100)/100;
const showLayer=k=>S.solo?S.solo===k||(k==='plot'):!!S.layers[k];
const elLayer=e=>e.kind==='sketch'?'shapes':e.name==='Garden pavilion'?'pavilion':'main';

/* ---- setbacks and grid in the world ---- */
const SETBACK={front:4.5,side:1.5,rear:4.5};
function gridLines(){const g=M.grid;if(!g)return[];const e=M.els.find(x=>x.id===g.el);if(!e||e.shape!=='box')return[];const c=Math.cos(e.rot*Math.PI/180),s=Math.sin(e.rot*Math.PI/180),w=(a,b)=>{const x=a-e.w/2,y=b-e.d/2;return[e.cx+x*c-y*s,e.cy+x*s+y*c];};const o=[];let t=0;
  [0,...g.across].forEach((b,i)=>{t+=b;o.push({ax:'across',i,label:String(i+1),a:w(t,-1.5),b:w(t,e.d)});});t=0;[0,...g.along].forEach((b,i)=>{t+=b;o.push({ax:'along',i,label:'ABCDEFGH'[i],a:w(-1.5,t),b:w(e.w,t)});});return o;}
function bayAt(p){const g=M.grid;if(!g)return null;const e=M.els.find(x=>x.id===g.el);if(!e||e.rot)return null;let x=e.cx-e.w/2,y=e.cy-e.d/2,X=null,Y=null;for(const b of g.across){if(p[0]>=x&&p[0]<x+b)X=[x,x+b];x+=b;}for(const b of g.along){if(p[1]>=y&&p[1]<y+b)Y=[y,y+b];y+=b;}
  return X&&Y&&S.level<e.floors?[[X[0],Y[0]],[X[1],Y[0]],[X[1],Y[1]],[X[0],Y[1]]]:null;}
const inside=(p,poly)=>{let r=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const[a,b]=poly[i],[c,d]=poly[j];if((b>p[1])!==(d>p[1])&&p[0]<(c-a)*(p[1]-b)/(d-b)+a)r=!r;}return r;};
const mid=p=>[p.reduce((s,a)=>s+a[0],0)/p.length,p.reduce((s,a)=>s+a[1],0)/p.length];

/* ---- plan ---- */
const mctx=document.createElement('canvas').getContext('2d');
function tw(t,size,w=600){mctx.font=`${w} ${size}px "Geist"`;return mctx.measureText(t).width+1;}
/* heights on the sheet, in millimetres, after ISO 3098. The height is that of the capitals: 0.71 of the size of the type */
const fsOf=mm=>mm/25.4*96/.71;
const hits=(put,b)=>put.some(q=>b[0]<q[2]&&b[2]>q[0]&&b[1]<q[3]&&b[3]>q[1]);
/* the dimmed reference grid: one path for the small squares, one for every fifth line */
function refGrid(w,h){if(!S.refgrid)return'';const st=spacing()[0],n=5,a=toW(0,h),b=toW(w,0);let s='',m='';for(let i=Math.floor(a[0]/st);i<=b[0]/st;i++){const x=toS([i*st,0])[0].toFixed(1);if(i%n)s+=`M${x} 0V${h}`;else m+=`M${x} 0V${h}`;}for(let i=Math.floor(a[1]/st);i<=b[1]/st;i++){const y=toS([0,i*st])[1].toFixed(1);if(i%n)s+=`M0 ${y}H${w}`;else m+=`M0 ${y}H${w}`;}return`<g class="rg0"><path d="${s}"/><path class="m" d="${m}"/></g>`;}
/* the flags of the plot sides: a square with the letter, and the length written along the side */
function sideFlags(o,taken,w,h){const c=mid(M.plot),fs=fsOf(2.5),n=M.plot.length;for(const g of sides()){const p=M.plot[g.main],q=M.plot[(g.main+1)%n],a=toS(p),b=toS(q),L=Math.hypot(b[0]-a[0],b[1]-a[1])||1,m=[(a[0]+b[0])/2,(a[1]+b[1])/2],cs=toS(c);let nx=(b[1]-a[1])/L,ny=-(b[0]-a[0])/L;if((cs[0]-m[0])*nx+(cs[1]-m[1])*ny>0){nx=-nx;ny=-ny;}
    let ux=(b[0]-a[0])/L,uy=(b[1]-a[1])/L;if(ux<-.01||(Math.abs(ux)<=.01&&uy>0)){ux=-ux;uy=-uy;}const deg=Math.atan2(uy,ux)*180/Math.PI,t=short(g.len),W=tw(t,fs,500),off=16,tot=22+6+W,show=S.labels&&S.labelSet.edges&&L>tot,k0=show?-tot/2+11:0,room=L/2-(show?tot/2:11),sh=[0,.1,-.1,.2,-.2,.3,-.3,.4,-.4].map(q=>q*L).filter(q=>!q||Math.abs(q)<room).find(q=>{const x=m[0]+nx*off+ux*(q+k0),y=m[1]+ny*off+uy*(q+k0);return!hits(taken,[x-13,y-13,x+13,y+13]);})||0,k=k0+sh,X=m[0]+nx*off+ux*k,Y=m[1]+ny*off+uy*k,on=g.idx.includes(S.edge)&&S.tool==='edges',i=g.main;
    if(on)g.idx.forEach(j=>{const A=toS(M.plot[j]),B=toS(M.plot[(j+1)%n]);o.push(`<line class="edge on" x1="${A[0]}" y1="${A[1]}" x2="${B[0]}" y2="${B[1]}"/>`);});
    o.push(`<g class="enode${on?' on':''}${g.role==='front'?' front':''}" data-edge="${i}" data-feature="B40" tabindex="0" role="button" aria-label="Side ${g.letter}, ${len(g.len)}, ${g.role?g.role+(g.by==='app'?', worked out':', by you'):'no role yet'}"><rect class="hit" x="${X-22}" y="${Y-22}" width="44" height="44"/><rect x="${X-11}" y="${Y-11}" width="22" height="22"/><text x="${X}" y="${Y+.5}">${g.letter}</text></g>`);taken.push([X-13,Y-13,X+13,Y+13]);
    if(show){const tx=X+ux*(11+6+W/2),ty=Y+uy*(11+6+W/2),dx=Math.abs(ux)*W/2+Math.abs(uy)*fs/2+2,dy=Math.abs(uy)*W/2+Math.abs(ux)*fs/2+2;o.push(`<text class="lab dimt" data-lab="${g.letter}" style="font-size:${fs}px" transform="translate(${tx.toFixed(1)} ${ty.toFixed(1)}) rotate(${deg.toFixed(1)})">${t}</text>`);taken.push([tx-dx,ty-dy,tx+dx,ty+dy]);}
    const sb=g.role?SETBACK[g.role]:0;if(S.tool==='edges'&&sb&&M.law){const e=[m[0]-nx*sb*V.plan.k,m[1]-ny*sb*V.plan.k],tt=short(sb),WW=tw(tt,11)+10,x=(m[0]+e[0])/2,y=(m[1]+e[1])/2,o2=Math.abs(ny)>.7?[WW/2+6,0]:[0,-13],bx=[x+o2[0]-WW/2,y+o2[1]-9,x+o2[0]+WW/2,y+o2[1]+9];o.push(`<line class="dim" x1="${m[0]}" y1="${m[1]}" x2="${e[0]}" y2="${e[1]}"/><circle class="dimdot" cx="${e[0]}" cy="${e[1]}" r="2.5"/><g class="chip"><rect x="${bx[0]}" y="${bx[1]}" width="${WW}" height="18" rx="2"/><text x="${x+o2[0]}" y="${y+o2[1]+.5}">${tt}</text></g>`);taken.push(bx);}}}
function planSvg(w,h){const o=[],labels=[],taken=[],P=a=>pt(a.map(toS)),els=elsNow(),G=ghostEls(),LB=S.labelSet,on=S.labels,fs=fsOf(S.txt),lh=fs*1.25,rooms=!S.all&&showLayer('rooms')?M.rooms.filter(r=>r.level===S.level):[];
  sizeSpots().filter(c=>!paneRects().iso||c.x<w).forEach(c=>taken.push([c.x-2,c.y-2,c.x+c.w+2,c.y+c.h+2]));
  const cr=chatRect(),chB=coarse()?66:56;if(!S.only)taken.push([cr.x-4,h-chB,cr.x+cr.w+4,h+40]);
  if(M.plot){
    if(showLayer('map'))for(const q of roads(90)){const [a,b]=q.line.map(toS),t='ROAD '+short(q.w),px=q.w*V.plan.k,sx=q.n[0],sy=-q.n[1],off=Math.max(38+Math.abs(sx)*tw(t,fs)/2+Math.abs(sy)*fs/2,px/2-lh*Math.abs(sy)),m=toS(q.m);o.push(`<polygon class="road" points="${P(q.poly)}"/><line class="roadline" x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"/>`);if(on&&LB.edges){const[A,B]=q.line.map(toS),D=Math.hypot(B[0]-A[0],B[1]-A[1])||1,ux=(B[0]-A[0])/D,uy=(B[1]-A[1])/D;labels.push({x:m[0]+sx*off,y:m[1]+sy*off,t:[t],pr:3,alt:[off,38+Math.abs(sx)*tw(t,fs)/2+Math.abs(sy)*fs/2].flatMap(o2=>[0,.2,.35,.5,.65,.8,-.2,-.35,-.5,-.65,-.8].map(f=>[m[0]+sx*o2+ux*f*w/2,m[1]+sy*o2+uy*f*w/2]))});}}
    if(showLayer('plot'))o.push(`<polygon class="plot" points="${P(M.plot)}"/>`);}
  o.push(refGrid(w,h));
  if(M.plot&&showLayer('envelope')&&M.law&&rolesReady())o.push(`<polygon class="env" points="${P(envelope())}"/>`);
  for(const e of [...els].sort((a,b)=>(a.kind!=='sketch')-(b.kind!=='sketch'))){if(!showLayer(elLayer(e)))continue;const sel=S.sel?.includes(e.id),out=outline(e),low=!S.all&&S.level>0&&e.kind==='element'&&e.floors<=S.level;
    o.push(`<polygon class="${e.kind}${low?' low':''}${G?' faint':''}${sel?' sel':''}" data-id="${e.id}" tabindex="0" role="button" aria-label="${esc(e.name)}, ${e.kind}" points="${P(out)}"/>`);
    if(on&&LB.names&&!G){const s=out.map(toS),y1=Math.max(...s.map(a=>a[1])),y0=Math.min(...s.map(a=>a[1])),x=(Math.min(...s.map(a=>a[0]))+Math.max(...s.map(a=>a[0])))/2,W=Math.max(...s.map(a=>a[0]))-Math.min(...s.map(a=>a[0]))-10,H=y1-y0-6,has=rooms.some(r=>r.el===e.id),n=e.name.toUpperCase(),d=LB.sizes&&e.shape==='box'?short(e.w)+' × '+short(e.d):null,x0=x-W/2;
      if(has)labels.push({x:x0+tw(n,fs)/2-5,y:y1+lh*.62+3,t:[n],pr:2,k:e.id});else{const t=[[n,d],[n]].find(t=>t[0]&&t.every(z=>!z||tw(z,fs)<=W)&&t.filter(Boolean).length*lh<=H);if(t)labels.push({x,y:(y0+y1)/2,t:t.filter(Boolean),pr:1,room:1,k:e.id});else S.noRoom++;}}}
  if(!G)for(const r of rooms){const sel=S.sel?.includes(r.id);o.push(`<polygon class="room${sel?' sel':''}" style="fill:var(--room-${TINT[r.type]||'way'})" data-id="${r.id}" tabindex="0" role="button" aria-label="${esc(r.name)}, room ${roomNo(r)}, ${sizeOf(r)}, ${area(polyArea(r.pts))}" points="${P(r.pts)}"/>`);
    if(on&&LB.rooms){const s=r.pts.map(toS),x0=Math.min(...s.map(a=>a[0])),x1=Math.max(...s.map(a=>a[0])),y0=Math.min(...s.map(a=>a[1])),y1=Math.max(...s.map(a=>a[1])),W=x1-x0-8,H=y1-y0-4,n=r.name.toUpperCase(),z=LB.sizes?sizeOf(r):null,a=LB.areas||!isRect(r.pts)?area(polyArea(r.pts)):null,c=mid(r.pts);
      const fits=t=>t.every(q=>tw(q,fs,600)<=W)&&t.length*lh<=H,n2=split(n,fs,600),zz=z?[n,...z.split(/(?<=×) /)]:null,many=zz&&S.units==='ft'?[zz,...(n2.length>1?[[...n2,z],n2]:[])]:n2.length>1?[[...n2,z,a],[...n2,z],n2]:[],t=[[n,z,a],[n,z],...many,[n]].map(t=>t.filter(Boolean)).find(fits),nl=t&&t[0]!==n?2:1;
      if(t)labels.push({x:(x0+x1)/2,y:(y0+y1)/2,t,nl,pr:0,room:1,k:r.id});else{S.noRoom++;const q=String(roomNo(r));if(tw(q,fs)<=W&&lh<=H)labels.push({x:(x0+x1)/2,y:(y0+y1)/2,t:[q],pr:0,room:1,no:1,k:r.id});}}}
  if(G)o.push(ghostPlan(G));
  if(M.grid&&!G&&showLayer('grid')&&!S.all){for(const g of gridLines()){const a=toS(g.a),b=toS(g.b);o.push(`<line class="grid" x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"/>`);const bx=[a[0]-10,a[1]-10,a[0]+10,a[1]+10];if(V.plan.k>=8&&(!on||LB.grid)&&(!hits(taken,bx)||S.tool==='grid')){taken.push(bx);o.push(`<g class="bub" data-grid="${g.ax}:${g.i}"><circle cx="${a[0]}" cy="${a[1]}" r="9.5"/><text x="${a[0]}" y="${a[1]+.5}">${g.label}</text></g>`);}}}
  if(M.plot&&showLayer('plot'))sideFlags(o,taken,w,h);
  if(S.marks&&!G)D.checks.forEach((c,i)=>{if(LEVELS.indexOf(c.level)!==S.level||S.all||S.dismissed['L'+i])return;const s=toS(c.point),x=s[0]+(i%2?9:-9);taken.push([x-9,s[1]-9,x+9,s[1]+7]);o.push(`<g class="fault ${c.severity}" data-fault="${i}" tabindex="0" role="button" aria-label="${esc(c.message)}"><path d="M${x} ${s[1]-9}l9 16h-18z"/><text x="${x}" y="${s[1]+3}">!</text></g>`);});
  if(M.pin&&S.rib==='Site'){const s=toS([0,0]);o.push(`<g class="pin"><path d="M${s[0]} ${s[1]}c-9 -11 -9 -20 0 -21c9 1 9 10 0 21z"/><circle cx="${s[0]}" cy="${s[1]-13}" r="2.6"/></g>`);}
  o.push(handles());o.push(drawing());
  labels.sort((a,b)=>a.pr-b.pr).forEach(l=>{const W=Math.max(...l.t.map(z=>tw(z,fs))),H=l.t.length*lh,at=(x,y)=>[x-W/2-2,y-H/2,x+W/2+2,y+H/2],free=q=>!hits(taken,q)&&q[0]>=2&&q[2]<=w-2&&q[1]>=2&&q[3]<=h;/* the name of a road moves along the road to where it can be read */if(l.alt&&!free(at(l.x,l.y))){const c=l.alt.find(c=>free(at(...c)));if(c)[l.x,l.y]=c;}const b=at(l.x,l.y);if(hits(taken,b)||b[0]<2||b[2]>w-2||b[1]<2){S.noRoom++;return;}taken.push(b);
    o.push(`<text class="lab${l.room?' in':''}${l.no?' no0':''}" data-lab="${l.k||''}" style="font-size:${fs.toFixed(1)}px">${l.t.map((z,i)=>`<tspan x="${l.x.toFixed(1)}" y="${(l.y-H/2+lh*(i+.5)+fs*.04).toFixed(1)}"${i>=(l.nl||1)?' class="ar"':''}>${esc(z)}</tspan>`).join('')}</text>`);});
  return o.join('');}
/* a proposal lies over what stands: an outline of dashes and a pattern of lines, so that it does not rest on colour alone */
function ghostPlan(G){return`<defs><pattern id="gh" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line class="ghl" x1="0" y1="0" x2="0" y2="7"/></pattern></defs>`+G.filter(e=>e.kind==='element').map(e=>{const q=outline(e).map(toS),m=mid(q),t=e.floors+(e.floors===1?' FLOOR':' FLOORS');return`<polygon class="ghost0" points="${pt(q)}"/><text class="lab" style="font-size:${fsOf(2.5).toFixed(1)}px" x="${m[0]}" y="${m[1]}">${esc(e.name.toUpperCase())}, ${t}</text>`;}).join('');}
function handles(){if(!S.sel||S.preview!=null||S.prop||S.tool==='edges')return'';const e=selEl(),r=selRoom(),o=[];const sq=(p,h,c)=>{const s=toS(p);return`<g class="h" data-h="${h}" style="cursor:${c||'move'}"><circle class="hit" cx="${s[0]}" cy="${s[1]}" r="12"/><rect x="${s[0]-4}" y="${s[1]-4}" width="8" height="8"/></g>`;};
  if(e&&e.shape==='box'){const q=outline(e),m=i=>[(q[i][0]+q[(i+1)%4][0])/2,(q[i][1]+q[(i+1)%4][1])/2];if(S.tool!=='rotate'){if(S.tool!=='stretch')q.forEach((p,i)=>o.push(sq(p,'c'+i,'nwse-resize')));[0,1,2,3].forEach(i=>o.push(sq(m(i),'s'+i,i%2?'ew-resize':'ns-resize')));}
    const t=toS(m(2)),a=e.rot*Math.PI/180,z=[t[0]-Math.sin(a)*26,t[1]-Math.cos(a)*26];o.push(`<g class="h rot" data-h="rot" style="cursor:grab"><line x1="${t[0]}" y1="${t[1]}" x2="${z[0]}" y2="${z[1]}"/><circle class="hit" cx="${z[0]}" cy="${z[1]}" r="13"/><circle cx="${z[0]}" cy="${z[1]}" r="5"/></g>`);}
  else if(e&&e.shape==='poly')e.pts.forEach((p,i)=>o.push(sq(p,'p'+i)));else if(r)r.pts.forEach((p,i)=>o.push(sq(p,'p'+i)));
  return o.join('');}
function drawing(){const d=S.draw,o=[];if(!d)return'';const P=d.pts.map(toS),c=d.at&&toS(d.at);
  if(S.tool==='measure'&&P.length){const e=P[1]||c;if(e){const a=d.pts[0],b=d.pts[1]||d.at,t=len(Math.hypot(a[0]-b[0],a[1]-b[1])),W=tw(t,12)+14,x=(P[0][0]+e[0])/2,y=(P[0][1]+e[1])/2;o.push(`<line class="dim" x1="${P[0][0]}" y1="${P[0][1]}" x2="${e[0]}" y2="${e[1]}"/><circle class="dimdot" cx="${P[0][0]}" cy="${P[0][1]}" r="3"/><circle class="dimdot" cx="${e[0]}" cy="${e[1]}" r="3"/><g class="chip big"><rect x="${x-W/2}" y="${y-11}" width="${W}" height="22" rx="2"/><text x="${x}" y="${y+.5}">${t}</text></g>`);}}
  else if(d.rect&&d.at){const a=d.pts[0],b=d.at;o.push(`<polygon class="draw" points="${pt([a,[b[0],a[1]],b,[a[0],b[1]]].map(toS))}"/>`);}
  else if(P.length){o.push(`<polyline class="draw" points="${pt(c?[...P,c]:P)}"/>`);P.forEach((p,i)=>o.push(`<rect class="dp" x="${p[0]-3.5}" y="${p[1]-3.5}" width="7" height="7"/>`));}
  if(d.ghost)o.push(`<polygon class="draw" points="${pt(d.ghost.map(toS))}"/>`);return o.join('');}

/* ---- 3D ---- */
function isoFaces(els,proj,opt={}){const v=opt.v||V.iso,a=v.az*Math.PI/180,c=[Math.sin(a),-Math.cos(a)],o=[],wire=opt.wire;
  [...els].filter(e=>e.kind==='element').sort((p,q)=>(p.cx*c[0]+p.cy*c[1])-(q.cx*c[0]+q.cy*c[1])).forEach(e=>{const out=outline(e),H=e.floors*e.fh,sel=S.sel?.includes(e.id)&&!opt.mini,pp=[];out.forEach((p,i)=>{const q=out[(i+1)%out.length],L=Math.hypot(q[0]-p[0],q[1]-p[1])||1,n=[(q[1]-p[1])/L,-(q[0]-p[0])/L],vis=n[0]*c[0]+n[1]*c[1];if(vis<=.001&&!wire)return;const lit=n[0]*.45-n[1]*.9;
      pp.push(`<polygon points="${pt([proj(...p,0),proj(...q,0),proj(...q,H),proj(...p,H)])}" class="${wire?'wire':lit>.6?'side':'dark'}"/>`);for(let f=1;f<e.floors;f++){const x=proj(...p,f*e.fh),y=proj(...q,f*e.fh);pp.push(`<line class="fl3" x1="${x[0].toFixed(1)}" y1="${x[1].toFixed(1)}" x2="${y[0].toFixed(1)}" y2="${y[1].toFixed(1)}"/>`);}});
    pp.push(`<polygon points="${pt(out.map(p=>proj(...p,H)))}" class="${wire?'wire':'topf'}"/>`);o.push(`<g class="mass${sel?' sel':''}"${opt.mini?'':` data-id="${e.id}" tabindex="0" role="button" aria-label="${esc(e.name)}, element, ${len(H)} high"`}>${pp.join('')}</g>`);});return o.join('');}
function isoGrid(){if(!S.refgrid)return'';const st=spacing()[0],n=5,R0=Math.max(20,st*12),x0=Math.floor((10-R0)/st),x1=Math.ceil((10+R0)/st),y0=Math.floor((14-R0)/st),y1=Math.ceil((14+R0)/st);let s='',m='';const L=(a,b)=>{const p=prj(...a,0),q=prj(...b,0);return`M${p[0].toFixed(1)} ${p[1].toFixed(1)}L${q[0].toFixed(1)} ${q[1].toFixed(1)}`;};for(let i=x0;i<=x1;i++){const d=L([i*st,y0*st],[i*st,y1*st]);if(i%n)s+=d;else m+=d;}for(let i=y0;i<=y1;i++){const d=L([x0*st,i*st],[x1*st,i*st]);if(i%n)s+=d;else m+=d;}return`<g class="rg0"><path d="${s}"/><path class="m" d="${m}"/></g>`;}
/* a name is written only where its element can be seen: the middle of its roof, or of a sketch, does not lie behind a nearer element */
function isoSeen(E){const a=V.iso.az*Math.PI/180,near=p=>p[0]*Math.sin(a)-p[1]*Math.cos(a),inside=(p,q)=>{let r=false;for(let i=0,j=q.length-1;i<q.length;j=i++)if((q[i][1]>p[1])!==(q[j][1]>p[1])&&p[0]<(q[j][0]-q[i][0])*(p[1]-q[i][1])/(q[j][1]-q[i][1])+q[i][0])r=!r;return r;};
  const M0=E.filter(e=>e.kind==='element').map(e=>({e,m:mid(outline(e)),f:outline(e).flatMap((p,i,A)=>{const q=A[(i+1)%A.length],h=e.floors*e.fh;return[[prj(...p,0),prj(...q,0),prj(...q,h),prj(...p,h)]];}).concat([outline(e).map(p=>prj(...p,e.floors*e.fh))])}));
  return e=>{const m=mid(outline(e)),p=prj(...m,e.kind==='element'?e.floors*e.fh:0);return!M0.some(o=>o.e!==e&&near(o.m)>near(m)&&o.f.some(q=>inside(p,q)));};}
function isoSvg(){const o=[],P=a=>pt(a.map(p=>prj(p[0],p[1],0))),G=ghostEls();if(M.plot){if(showLayer('map'))roads(14).forEach(q=>o.push(`<polygon class="road" points="${P(q.poly)}"/>`));if(showLayer('plot'))o.push(`<polygon class="plot" points="${P(M.plot)}"/>`);if(showLayer('envelope')&&M.law&&rolesReady())o.push(`<polygon class="env" points="${P(envelope())}"/>`);}
  o.push(isoGrid());if(M.plot&&showLayer('plot')&&S.labels&&S.labelSet.edges){const c=mid(M.plot),n=M.plot.length;sides().forEach(g=>{const a=M.plot[g.main],b=M.plot[(g.main+1)%n],m=mid([a,b]),d=Math.hypot(m[0]-c[0],m[1]-c[1])||1,q=prj(m[0]+(m[0]-c[0])/d*1.2,m[1]+(m[1]-c[1])/d*1.2,0);o.push(`<g class="flag3"><rect x="${q[0]-9}" y="${q[1]-9}" width="18" height="18"/><text x="${q[0]}" y="${q[1]+.5}">${g.letter}</text></g>`);});}const E=elsNow().filter(e=>showLayer(elLayer(e)));E.filter(e=>e.kind==='sketch').forEach(e=>o.push(`<polygon class="sketch${S.sel?.includes(e.id)?' sel':''}" data-id="${e.id}" points="${P(outline(e))}"/>`));
  o.push(`<g class="${G?'faint':''}">${isoFaces(E,(x,y,z)=>prj(x,y,z),{wire:S.style==='wireframe'})}</g>`);if(G)o.push(`<defs><pattern id="gh3" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line class="ghl" x1="0" y1="0" x2="0" y2="7"/></pattern></defs><g class="ghost3">${isoFaces(G,(x,y,z)=>prj(x,y,z),{mini:1})}</g>`);
  if(S.labels&&S.labelSet.names&&!G){const fs=fsOf(2.5),put=[];const seen=isoSeen(E);E.forEach(e=>{if(!seen(e))return;const s=outline(e).map(p=>prj(p[0],p[1],0)),y=Math.max(...s.map(a=>a[1]))+fs+4,x=(Math.min(...s.map(a=>a[0]))+Math.max(...s.map(a=>a[0])))/2,W=tw(e.name.toUpperCase(),fs),b=[x-W/2,y-fs,x+W/2,y+3];if(put.some(q=>b[0]<q[2]&&b[2]>q[0]&&b[1]<q[3]&&b[3]>q[1]))return;put.push(b);o.push(`<text class="lab" style="font-size:${fs}px" x="${x}" y="${y}">${esc(e.name.toUpperCase())}</text>`);});}
  return o.join('');}
function isoMini(els,w,h,az=40){const v={az,el:28},a=az*Math.PI/180,e=v.el*Math.PI/180,c=[Math.sin(a),-Math.cos(a)],raw=(x,y,z)=>{const dx=x-10.5,dy=y-14;return[dx*-c[1]+dy*c[0],(dx*c[0]+dy*c[1])*Math.sin(e)-z*Math.cos(e)];},pts=D.plot.outline_m.map(p=>raw(...p,0)).concat([[1.65,4.6],[16.2,4.6],[16.2,22.4],[1.65,22.4]].map(p=>raw(...p,12.6))),x0=Math.min(...pts.map(p=>p[0])),x1=Math.max(...pts.map(p=>p[0])),y0=Math.min(...pts.map(p=>p[1])),y1=Math.max(...pts.map(p=>p[1])),k=Math.min((w-8)/(x1-x0),(h-8)/(y1-y0)),P=(x,y,z)=>{const r=raw(x,y,z);return[w/2+(r[0]-(x0+x1)/2)*k,h/2+(r[1]-(y0+y1)/2)*k];};
  return`<svg class="mini" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polygon class="plot" points="${pt(D.plot.outline_m.map(p=>P(...p,0)))}"/>${isoFaces(els,P,{mini:1,v})}</svg>`;}

function drawCanvas(){const r=paneRects(),H=$('#stage').clientHeight;S.noRoom=0;drawSizes();for(const k of['plan','iso']){let el=$('#pane-'+k);if(!r[k]){el?.remove();continue;}if(!el){el=document.createElementNS(NS,'svg');el.id='pane-'+k;el.setAttribute('class','pane');el.setAttribute('tabindex','0');el.setAttribute('role','application');el.setAttribute('data-feature',k==='plan'?'B24 B25 B31 B32 B33 B34 B39':'B31');el.setAttribute('aria-label',k==='plan'?'Plan. Arrows move the view or what is chosen, plus and minus zoom':'3D. Arrows turn, Shift and arrows move, plus and minus zoom');$('#panes').append(el);wire(el,k);}
    el.style.left=r[k].x+'px';el.style.width=r[k].w+'px';el.setAttribute('viewBox',`0 0 ${r[k].w} ${H}`);const h=k==='plan'?planSvg(r[k].w,H):isoSvg();if(el._h!==h){const a=document.activeElement,id=el.contains(a)&&(a.dataset.id?`[data-id="${a.dataset.id}"]`:a.dataset.edge?`[data-edge="${a.dataset.edge}"]`:null);el.innerHTML=h;el._h=h;if(id)$(id,el)?.focus({preventScroll:true});}
    el.dataset.tool=ghostEls()?'none':S.tool;}}

/* ---- the hand ---- */
let drag=null;const touches=new Map();
function wire(svg,which){
  const pos=e=>{const b=svg.getBoundingClientRect();return[e.clientX-b.left,e.clientY-b.top];};
  svg.addEventListener('wheel',e=>{e.preventDefault();zoomAt(which,Math.exp(-e.deltaY*.0014),pos(e));},{passive:false});
  svg.addEventListener('dblclick',e=>{const r=byId(e.target.closest('[data-id]')?.dataset.id);if(r?.el)choose([r.el]);});
  svg.addEventListener('pointerdown',e=>{if(e.button===2)return;/* what was typed is applied first, on its own */const f=document.activeElement;if(f&&/INPUT|SELECT/.test(f.tagName)){f.blur();held=false;draw();}closeMenu();touches.set(e.pointerId,pos(e));try{svg.setPointerCapture(e.pointerId);}catch{}
    const p=pos(e),t=e.target;if(touches.size===2){const[a,b]=[...touches.values()];drag={pinch:Math.hypot(a[0]-b[0],a[1]-b[1]),mv:1};return;}
    const id=t.closest?.('[data-id]')?.dataset.id,h=t.closest?.('[data-h]')?.dataset.h,ed=t.closest?.('[data-edge]')?.dataset.edge,ft=t.closest?.('[data-fault]')?.dataset.fault,gr=t.closest?.('[data-grid]')?.dataset.grid;
    drag={p0:p,p,which,id,h,ed,ft,gr,mv:0,before:JSON.stringify(M),pan:e.button===1||e.shiftKey};if(which==='plan')drag.w0=toW(...p);
    if(which==='plan'&&!drag.pan&&(S.tool==='box'||S.tool==='room'&&S.opt.shape!=='outline'))drag.rect=1;});
  svg.addEventListener('pointermove',e=>{const p=pos(e);if(touches.has(e.pointerId))touches.set(e.pointerId,p);if(drag?.pinch&&touches.size===2){const[a,b]=[...touches.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);zoomAt(which,d/drag.pinch,[(a[0]+b[0])/2,(a[1]+b[1])/2]);drag.pinch=d;return;}
    if(!drag){hover(which,p,e);return;}if(drag.pinch)return;const dx=p[0]-drag.p[0],dy=p[1]-drag.p[1];if(!drag.mv&&Math.hypot(p[0]-drag.p0[0],p[1]-drag.p0[1])<4)return;drag.mv=1;drag.p=p;
    if(which==='iso'){if(S.nav==='pan'||drag.pan){V.iso.tx+=dx;V.iso.ty+=dy;}else{V.iso.az=(V.iso.az+dx*-.5+360)%360;V.iso.el=Math.max(0,Math.min(90,V.iso.el+dy*.4));}V.iso.fitted=false;drawCanvas();drawFurniture();return;}
    const w=toW(...p);if(drag.rect){S.draw={pts:[[snap(drag.w0[0]),snap(drag.w0[1])]],at:[snap(w[0]),snap(w[1])],rect:1};near(e,short(Math.abs(S.draw.at[0]-S.draw.pts[0][0]))+' × '+short(Math.abs(S.draw.at[1]-S.draw.pts[0][1]))+', '+area(Math.abs((S.draw.at[0]-S.draw.pts[0][0])*(S.draw.at[1]-S.draw.pts[0][1]))));drawCanvas();return;}
    if(!drag.pan&&drag.gr){dragGrid(w);light();return;}
    if(!drag.pan&&(drag.h||(['select','move'].includes(S.tool)&&drag.id&&(S.sel?.includes(drag.id)||S.sel?.includes(byId(drag.id)?.el)))||(S.tool==='move'&&S.sel))&&!ghostEls()){dragThing(w,e);light();return;}
    V.plan.tx+=dx;V.plan.ty+=dy;V.plan.fitted=false;drawCanvas();drawFoot();});
  const up=e=>{touches.delete(e.pointerId);const d=drag;drag=null;near();if(!d||d.pinch)return;
    if(d.mv){if(d.rect&&S.draw){const a=S.draw.pts[0],b=S.draw.at;S.draw=null;if(S.tool==='box'&&a[0]!==b[0]&&a[1]!==b[1]){S.opt.w=Math.abs(a[0]-b[0]);S.opt.d=Math.abs(a[1]-b[1]);return tapCanvas(which,{...d,id:null,ed:null,ft:null,at:[(a[0]+b[0])/2,(a[1]+b[1])/2]},e);}if(S.tool==='box')return draw();if(a[0]!==b[0]&&a[1]!==b[1])placeRoom([[Math.min(a[0],b[0]),Math.min(a[1],b[1])],[Math.max(a[0],b[0]),Math.min(a[1],b[1])],[Math.max(a[0],b[0]),Math.max(a[1],b[1])],[Math.min(a[0],b[0]),Math.max(a[1],b[1])]]);draw();return;}
      if(d.before!==JSON.stringify(M)){S.undo.push(d.before);S.redo=[];const n=d.gr?'the grid':S.sel?.map(i=>byId(i)?.name).join(', ');S.act.push({who:'People',name:'You',words:(d.h==='rot'?'Turned ':d.h?'Changed the size of ':'Moved ')+n,exact:'object.set_parameter',ok:'Done',at:clock()});saved();draw();}return;}
    tapCanvas(which,d,e);};
  svg.addEventListener('pointerup',up);svg.addEventListener('pointercancel',()=>{touches.clear();drag=null;});svg.addEventListener('pointerleave',()=>near());
}
function light(){drawCanvas();drawRail();drawRight();drawFoot();drawLeft();}
function dragThing(w,ev){const e=selEl(),r=selRoom(),d=drag,b=JSON.parse(d.before),mx=w[0]-d.w0[0],my=w[1]-d.w0[1];
  if(!d.h){const sx=snap(mx),sy=snap(my);S.sel.forEach(id=>{const o=b.els.find(x=>x.id===id);if(o)moveEl(byId(id),o,sx,sy,b);const q=b.rooms.find(x=>x.id===id);if(q)byId(id).pts=q.pts.map(p=>[p[0]+sx,p[1]+sy]);});near(ev,len(Math.abs(sx))+' across, '+len(Math.abs(sy))+' along');return;}
  if(d.h==='rot'){const a=Math.atan2(w[1]-e.cy,w[0]-e.cx)*180/Math.PI-90;turnEl(e,b.els.find(x=>x.id===e.id),S.snap?Math.round(a/5)*5:Math.round(a*10)/10,b);near(ev,((e.rot%360+360)%360).toFixed(1)+'°');return;}
  if(d.h[0]==='p'){const i=+d.h.slice(1),src=(e?b.els:b.rooms).find(x=>x.id===(e||r).id).pts,o=src[i],n=[snap(w[0]),snap(w[1])];(e||r).pts=e?src.map((p,j)=>j===i?n:p):src.map(p=>[p[0]===o[0]?n[0]:p[0],p[1]===o[1]?n[1]:p[1]]);near(ev,area(polyArea((e||r).pts)));return;}
  const o=b.els.find(x=>x.id===e.id),a=o.rot*Math.PI/180,c=Math.cos(a),s=Math.sin(a),lx=(w[0]-o.cx)*c+(w[1]-o.cy)*s,ly=-(w[0]-o.cx)*s+(w[1]-o.cy)*c;let x0=-o.w/2,x1=o.w/2,y0=-o.d/2,y1=o.d/2;const n=+d.h[1],S4=d.h[0]==='s';
  const X=v=>snap(v+o.cx)-o.cx,Y=v=>snap(v+o.cy)-o.cy;if(S4?n===3:n===0||n===3)x0=Math.min(X(lx),x1-1);if(S4?n===1:n===1||n===2)x1=Math.max(X(lx),x0+1);if(S4?n===0:n<2)y0=Math.min(Y(ly),y1-1);if(S4?n===2:n>1)y1=Math.max(Y(ly),y0+1);
  const mx2=(x0+x1)/2,my2=(y0+y1)/2;e.w=x1-x0;e.d=y1-y0;e.cx=o.cx+mx2*c-my2*s;e.cy=o.cy+mx2*s+my2*c;near(ev,len(e.w)+' × '+len(e.d));}
function moveEl(e,o,dx,dy,b){if(e.shape==='poly')e.pts=o.pts.map(p=>[p[0]+dx,p[1]+dy]);e.cx=o.cx+dx;e.cy=o.cy+dy;M.rooms.forEach(r=>{if(r.el===e.id){const q=b.rooms.find(x=>x.id===r.id);if(q)r.pts=q.pts.map(p=>[p[0]+dx,p[1]+dy]);}});}
function turnEl(e,o,rot,b){e.rot=rot;const a=(rot-o.rot)*Math.PI/180,c=Math.cos(a),s=Math.sin(a);M.rooms.forEach(r=>{if(r.el===e.id){const q=b.rooms.find(x=>x.id===r.id);if(q)r.pts=q.pts.map(p=>{const x=p[0]-e.cx,y=p[1]-e.cy;return[e.cx+x*c-y*s,e.cy+x*s+y*c];});}});}
function dragGrid(w){const[ax,i]=drag.gr.split(':'),n=+i,b=JSON.parse(drag.before),e=M.els.find(x=>x.id===M.grid.el),g=b.grid[ax];if(n<1||n>=g.length)return;const o=ax==='across'?e.cx-e.w/2:e.cy-e.d/2,at=snap(w[ax==='across'?0:1])-o,pre=g.slice(0,n-1).reduce((a,c)=>a+c,0),sum=g[n-1]+g[n],x=Math.max(1,Math.min(sum-1,at-pre));M.grid[ax][n-1]=x;M.grid[ax][n]=sum-x;}
function near(e,t){const n=$('#near');if(!e||!t){n.className='';return;}const b=$('#stage').getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top;n.textContent=t;n.className='on';const w=n.offsetWidth;n.style.left=Math.min(x+16,b.width-w-8)+'px';n.style.top=Math.max(4,y-30)+'px';}
const HINT={box:'Drag from corner to corner, or click',bubble:'Click to place the bubble',free:'Click a corner. Enter closes',trace:'Click a corner of the plot. Enter closes',pin:'Click where the site is',grid:'Click the element that gets the grid',measure:'Click the first point'};
function hover(which,p,e){if(which!=='plan'||ghostEls()){near();return;}const w=toW(...p),s=[snap(w[0]),snap(w[1])];if(S.tool==='box'||S.tool==='bubble'){S.draw={pts:[],ghost:outline(S.tool==='box'?{shape:'box',cx:s[0],cy:s[1],w:S.opt.w,d:S.opt.d,rot:0}:{shape:'bubble',cx:s[0],cy:s[1],area:S.opt.area})};near(e,S.tool==='box'?len(S.opt.w)+' × '+len(S.opt.d)+'. Click to place':area(S.opt.area)+'. Click to place');drawCanvas();}
  else if(S.tool==='room'&&S.opt.shape!=='outline'){const b=bayAt(w);S.draw=b?{pts:[],ghost:b}:null;near(e,b?S.opt.name+', '+area(polyArea(b))+'. Click to fill the bay':'Press and drag two corners');drawCanvas();}
  else if(S.draw?.pts.length){S.draw.at=s;const a=S.draw.pts[S.draw.pts.length-1];near(e,len(Math.hypot(a[0]-s[0],a[1]-s[1]))+(S.tool==='measure'?'':'. '+(S.draw.pts.length>2?'Enter closes':'Next corner')));drawCanvas();}
  else if(HINT[S.tool])near(e,HINT[S.tool]);else if(S.tool==='room')near(e,'Click the first corner');
  else{const o=byId(e.target.closest?.('[data-id]')?.dataset.id);near(e,o&&!S.sel?.includes(o.id)?o.name+(o.el?', '+area(polyArea(o.pts)):''):'');}}
function tapCanvas(which,d,e){
  if(which==='iso'||ghostEls()){if(S.tool!=='edges')choose(d.id?[M.rooms.find(r=>r.id===d.id)?.el||d.id]:null);return;}
  const w=toW(...d.p0),s=d.at||[snap(w[0]),snap(w[1])];
  if(d.ft!=null){S.tab.issues='layout';S.fault=+d.ft;openPanel('issues');return;}
  if(d.ed!=null&&(S.tool==='edges'||S.tool==='select')){pickEdge(+d.ed);return;}
  switch(S.tool){
    case'box':case'bubble':{const o=S.opt,el=S.tool==='box'?{shape:'box',w:o.w,d:o.d,floors:o.floors,fh:o.fh,kind:o.as}:{shape:'bubble',area:o.area,w:0,d:0,floors:0,fh:3,kind:'sketch'},id=newId('e');const nm=el.kind==='element'?'Element '+(M.els.filter(x=>x.kind==='element').length+1):(S.tool==='box'?'Box ':'Bubble ')+(M.els.filter(x=>x.kind==='sketch').length+1);S.draw=null;S.tool='select';S.sel=[id];near();commit('Placed '+nm,'sketch.place',()=>M.els.push({id,name:nm,cx:s[0],cy:s[1],rot:0,...el}));S.sel=[id];draw();return;}
    case'free':case'trace':case'room':if(S.tool==='room'&&S.opt.shape!=='outline'){const b=bayAt(w);if(b)return placeRoom(b);return say(M.grid?'No bay here. Press and drag two corners inside the element.':'Press and drag two corners inside the element.');}
      if(!S.draw?.pts)S.draw={pts:[]};S.draw.pts=S.draw.pts||[];if(S.draw.pts.length>2&&Math.hypot(S.draw.pts[0][0]-s[0],S.draw.pts[0][1]-s[1])<.4)return closeShape();S.draw.pts.push(s);S.draw.ghost=null;draw();return;
    case'measure':if(!S.draw||S.draw.pts.length>1)S.draw={pts:[s]};else{S.draw.pts.push(s);say('Distance: '+len(Math.hypot(S.draw.pts[0][0]-s[0],S.draw.pts[0][1]-s[1])));}draw();return;
    case'pin':S.tool='select';commit('Set the site pin','site.set_pin',()=>{M.pin=M.pin||[26.8508,80.9993];});say('The pin stands. This drawing has no map, so the sample’s place is kept: 26.8508 N, 80.9993 E.');return;
    case'grid':setGrid(d.id);return;}
  if(d.id){const r=M.rooms.find(x=>x.id===d.id),mass=S.all;let id=r&&mass?r.el:d.id;if(!r&&!mass){const hit=M.rooms.find(q=>q.level===S.level&&inside(w,q.pts));if(hit)id=hit.id;}
    if(e.ctrlKey||e.metaKey)choose((S.sel||[]).includes(id)?S.sel.filter(x=>x!==id):[...(S.sel||[]),id]);else choose([id]);}
  else{if(S.tool!=='edges')choose(null);else draw();}}
let idn=0;const newId=p=>p+'n'+(++idn);
function choose(ids){if(!ids?.length)ids=null;S.sel=ids;S.chat.noSel=false;S.scope='one';if(ids&&innerWidth<1000)S.panel=null;if(!ids)S.sheet=false;if(!ids&&['move','rotate','stretch','corner'].includes(S.tool))S.tool='select';draw();}
function closeShape(){const p=S.draw?.pts||[];if(p.length<3)return say('Three corners are needed to close an outline.');if(crosses(p))return say('The lines cross each other. Take corners back with Backspace, and draw them again.',1);S.draw=null;
  if(S.tool==='room'){placeRoom(p);return;}
  if(S.tool==='trace'){S.tool='select';commit('Traced the plot','site.set_plot',()=>{M.plot=p;M.entered='by tracing';M.edges=p.map(()=>({role:'',road:null}));joinBends();});S.tool='edges';S.panel='site';fitAll();say('The plot is drawn. Which side faces the road? Press its letter.');return;}
  const id=newId('e');S.tool='select';commit('Drew a free shape','sketch.place',()=>M.els.push({id,kind:'sketch',shape:'poly',pts:p,cx:mid(p)[0],cy:mid(p)[1],w:0,d:0,rot:0,floors:0,fh:3,name:'Shape '+(M.els.filter(x=>x.kind==='sketch').length+1)}));S.sel=[id];nextInQueue();draw();}
function nextInQueue(){const q=S.queue;S.queue=null;if(q)setTool(q);}
function placeRoom(p){const el=M.els.find(e=>e.kind==='element'&&S.level<e.floors&&inside(mid(p),outline(e)));S.draw=null;if(!el){say('Rooms stand on the floors of an element. There is none here on '+LEVELS[S.level]+'.');return;}const c=mid(p),there=M.rooms.find(r=>r.level===S.level&&inside(c,r.pts));if(there){say(there.name+' stands here already. Choose another place, or delete it first.');return;}
  const id=newId('r'),o=S.opt;commit('Placed a room: '+o.name,'space.place',()=>M.rooms.push({id,el:el.id,level:S.level,name:o.name,type:o.type,pts:p}));nextInQueue();const nx=targets().find(t=>t.stands==='Not drawn');if(nx&&S.tool==='room'){S.opt.name=nx.name;S.opt.type=M.prog[nx.i].type;}const out=outline(el),me=mid(p),poke=!p.every(q=>inside([q[0]+(me[0]-q[0])*.002,q[1]+(me[1]-q[1])*.002],out)),meets=M.rooms.find(q=>q.id!==id&&q.level===S.level&&(p.some((a,i)=>q.pts.some((b,j)=>cross(a,p[(i+1)%p.length],b,q.pts[(j+1)%q.pts.length])))||q.pts.some(b=>{const c=mid(q.pts);return inside([b[0]+(c[0]-b[0])*.01,b[1]+(c[1]-b[1])*.01],p);})||p.some(b=>inside([b[0]+(me[0]-b[0])*.01,b[1]+(me[1]-b[1])*.01],q.pts))));say(o.name+', '+area(polyArea(p))+', drawn on '+LEVELS[S.level]+'.'+(poke?' It reaches outside '+el.name+'.':'')+(meets?' It lies partly over '+meets.name+'.':''));}
function setGrid(id){const e=byId(id)?.el?byId(byId(id).el):byId(id)||M.els.find(x=>x.kind==='element'&&x.shape==='box');if(!e||e.kind!=='element'||e.shape!=='box')return say('A grid stands on an element with four sides. Click one.');let a=readLens(S.drafts.across??S.opt.across),b=readLens(S.drafts.along??S.opt.along);if(!a||!b)return say('“'+String(a?S.drafts.along:S.drafts.across).trim().slice(0,30)+'” cannot be read as bays. Put a comma between them: 5 m, 400 cm, 16′-5″. The grid is as it was.',1);const fitTo=(l,n)=>{const s=l.reduce((x,y)=>x+y,0);if(Math.abs(s-n)>.01&&l.length)l[l.length-1]+=n-s;return l;};a=fitTo(a,e.w);b=fitTo(b,e.d);if([...a,...b].some(v=>v<=0))return say('These bays are longer than the element: '+len(e.w)+' by '+len(e.d)+'.');
  S.drafts={...S.drafts};delete S.drafts.across;delete S.drafts.along;commit('Set the grid of '+e.name,'grid.set',()=>{M.grid={el:e.id,across:a,along:b};});setTool('room');say('The grid stands. Now click a bay to fill it with a room.');}
function zoomAt(which,f,p){const v=V[which],r=paneRects()[which];if(!r)return;p=p||[(freeOf(which).x0+freeOf(which).x1)/2,$('#stage').clientHeight/2];const k=Math.max(4,Math.min(160,v.k*f));f=k/v.k;v.tx=p[0]-(p[0]-v.tx)*f;v.ty=p[1]-(p[1]-v.ty)*f;v.k=k;v.fitted=false;drawCanvas();drawFoot();}

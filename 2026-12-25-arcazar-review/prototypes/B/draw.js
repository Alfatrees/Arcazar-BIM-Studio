"use strict";
/* The plan and the 3D view, both drawn from the same coordinates. */
const stage=()=>$('#stage').getBoundingClientRect();
const paneSize=()=>{const r=stage(),n=S.view==='both'?2:1;return{w:r.width/n,h:r.height}};
const chatH=()=>{const c=$('#deckC .panel');return c?c.offsetHeight:0};
const sx=x=>paneSize().w/2+(x-S.v.x)*S.v.s,sy=y=>paneSize().h/2-(y-S.v.y)*S.v.s;
const pt=p=>[sx(p[0]),sy(p[1])];
const path=(p,close=true)=>'M'+p.map(q=>pt(q).map(n=>n.toFixed(1)).join(' ')).join('L')+(close?'Z':'');
const toPlan=(cx,cy)=>{const r=$('#plan').getBoundingClientRect();return[(cx-r.left-r.width/2)/S.v.s+S.v.x,(r.top+r.height/2-cy)/S.v.s+S.v.y]};
const snap=p=>S.snap?p.map(n=>Math.round(n*2)/2):p.map(n=>Math.round(n*100)/100);
const tone=t=>/toilet|powder|bath|kitchen|utility/.test(t)?'wet':/bedroom|dressing|library/.test(t)?'sleep':/living|dining|lounge|puja/.test(t)?'live':'serve';
const layerOn=k=>S.solo?S.solo===k:S.set?S.set.includes(k):!!S.layers[k];

/* Fit is a lasting state: while it is on, the drawing fills its pane. No panel and no chat moves it: they cover it.
   Only a press on Fit while the chat is open (ch, its height) puts the drawing above the chat. */
function fitNow(ch=0){const {w,h}=paneSize(),pad=S.view==='both'?28:ch?18:40,free=h-ch;
  const b=S.m.plot?box(S.m.plot.pts):S.m.els.length?box(S.m.els.flatMap(poly)):{x0:-15,x1:15,y0:-12,y1:12};
  const road=S.m.plot&&layerOn('map')&&!ch?3:0;const W=b.x1-b.x0,H=b.y1-b.y0+road;
  const s=Math.min((w-pad*2)/W,(free-pad*2+10)/H);S.v.s=s;S.v.x=(b.x0+b.x1)/2;S.v.y=(b.y0-road+b.y1)/2-ch/2/s;
  const c=S.cam;c.s=Math.min(w,free*1.15)/Math.max(34,Math.hypot(W,H)*1.12);c.ox=0;c.oy=-ch/2}
const scaleN=()=>Math.round(1000/(S.v.s*.264583));

function draw(){if(S.view!=='3d')drawPlan();if(S.view!=='plan')drawIso();placeTag();const sc=$('#scale');if(sc)sc.textContent='1:'+scaleN()}

const showEdges=()=>S.tool==='edge'||(S.open.L==='site'&&S.folds.site==='edges');
const showGrid=()=>S.m.grid&&layerOn('grid')&&(S.open.L==='rooms'||['grid','room'].includes(S.tool)||S.noteGrid);
function drawPlan(){
  const g=$('#plan'),{w,h}=paneSize(),o=[],put=[],law=limitsHere();
  g.setAttribute('viewBox',`0 0 ${w} ${h}`);
  g.setAttribute('class',S.tool&&!['select','move','rotate','stretch','corner'].includes(S.tool)?'draw':S.spacePan?'pan':'');
  /* survey crosses at true coordinates */
  const stepM=S.v.s>9?5:S.v.s>4?10:S.v.s>1.6?25:100;const[x0,y1]=toP(0,0),[x1,y0]=toP(w,h);
  let cr='';for(let x=Math.ceil(x0/stepM)*stepM;x<=x1;x+=stepM)for(let y=Math.ceil(y0/stepM)*stepM;y<=y1;y+=stepM){const a=sx(x),b=sy(y);cr+=`M${a-3} ${b}h6M${a} ${b-3}v6`}
  o.push(`<path d="${cr}" stroke="var(--ink-3)" fill="none"/>`);
  if(S.m.plot){const P=S.m.plot.pts;
    if(layerOn('map'))P.forEach((a,i)=>{const rw=S.m.plot.roads[i];if(!rw)return;const b=P[(i+1)%P.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]),ux=(b[0]-a[0])/L,uy=(b[1]-a[1])/L,nx=uy,ny=-ux,E=200;
      const q=[[a[0]-ux*E,a[1]-uy*E],[b[0]+ux*E,b[1]+uy*E],[b[0]+ux*E+nx*rw,b[1]+uy*E+ny*rw],[a[0]-ux*E+nx*rw,a[1]-uy*E+ny*rw]];
      o.push(`<path d="${path(q)}" fill="var(--road)"/><path d="${path([[a[0]-ux*E+nx*rw/2,a[1]-uy*E+ny*rw/2],[b[0]+ux*E+nx*rw/2,b[1]+uy*E+ny*rw/2]],false)}" stroke="var(--ink-3)" stroke-dasharray="14 10" fill="none"/>`)});
    if(layerOn('boundary'))o.push(`<path d="${path(P)}" fill="var(--plot)" stroke="var(--ink)" stroke-width="1.8"/>`);
    if(layerOn('envelope')&&law.env)o.push(`<path d="${path(law.env)}" fill="none" stroke="${outsideSetbacks().length?'var(--fault)':'var(--ink-2)'}" stroke-width="1.2" stroke-dasharray="9 3 2 3"><title>Buildable outline inside the setbacks</title></path>`)}
  if(S.m.pin&&layerOn('boundary')){const[a,b]=pt([0,0]);o.push(`<path d="M${a-9} ${b}h18M${a} ${b-9}v18" stroke="var(--ink)" stroke-width="1.5"/><circle cx="${a}" cy="${b}" r="4.5" fill="none" stroke="var(--ink)" stroke-width="1.5"/>`)}
  const shown=S.ghost?S.m.els.filter(e=>e.kind!=='element'):S.m.els;
  const rest=[...shown].sort((a,b)=>(a.kind==='element')-(b.kind==='element'));
  for(const e of rest){const lay=e.kind==='element'?'elements':e.shape==='free'?'free':'bubbles';if(!layerOn(lay))continue;
    const sel=S.sel===e.id,at=e.floors?S.level<levels(e):true;
    o.push(`<g class="it" data-id="${e.id}" tabindex="0" role="button" aria-label="${esc(e.name)}, ${e.kind}" ${F('B31','B32')}><path class="sh" d="${path(poly(e))}" fill="${e.kind==='element'?'var(--mass)':'var(--sketch)'}" fill-opacity="${at?1:.35}" stroke="${sel?'var(--live)':'var(--ink)'}" stroke-width="${sel?2:e.kind==='element'?1.6:1}" ${e.kind==='sketch'?'stroke-dasharray="5 4"':''}/></g>`);
    if(e.kind==='element')for(const r of S.m.rooms.filter(r=>r.el===e.id&&r.level===S.level)){const hot=S.hotRow===r.name,rs=S.sel===r.id;
      o.push(`<g class="it" data-id="${r.id}" ${S.open.L==='rooms'||sel||rs?'tabindex="0"':''} role="button" aria-label="${esc(r.name)}, room"><path class="sh" d="${path(roomPoly(r))}" fill="${hot?'var(--live-ground)':`var(--room-${tone(r.type)})`}" stroke="${rs||hot?'var(--live)':'var(--ink)'}" stroke-width="${rs||hot?2:.8}"/></g>`)}
    if(e.kind==='element')o.push(`<path d="${path(poly(e))}" fill="none" stroke="${sel?'var(--live)':'var(--ink)'}" stroke-width="2" pointer-events="none"/>`)}
  const sr=room(S.sel);if(sr&&sr.level===S.level)o.push(`<path d="${path(roomPoly(sr))}" fill="none" stroke="var(--live)" stroke-width="2.2" pointer-events="none"/>`);
  if(S.ghost)for(const q of ghostPolys(S.ghost)){o.push(`<path d="${path(q)}" fill="var(--live-ground)" fill-opacity=".7" stroke="var(--live)" stroke-width="2" stroke-dasharray="7 4"/>`)}
  /* labels share one list of taken places, so none can lie on another */
  const fs=Math.max(12,{small:12,normal:13,large:15}[S.noteSize]);let dropped=0;const taken=put;
  const hit=b=>taken.some(t=>b.x<t.x+t.w&&b.x+b.w>t.x&&b.y<t.y+t.h&&b.y+b.h>t.y);
  const label=(lines,x,y,maxW,halo)=>{lines=lines.filter(Boolean);for(let n=lines.length;n>0;n--){const L=lines.slice(0,n),W=Math.max(...L.map(t=>textW(t,fs)));const b={x:x-W/2-2,y:y,w:W+4,h:L.length*(fs+2)};if(W<=maxW&&!hit(b)){taken.push(b);o.push(L.map((t,i)=>`<text x="${x}" y="${y+(i+1)*(fs+2)-3}" text-anchor="middle" font-size="${fs}" font-weight="${i?450:650}" fill="var(--text)" pointer-events="none" ${halo?'stroke="var(--plot)" stroke-width="4" paint-order="stroke"':''}>${esc(t)}</text>`).join(''));return true}}dropped++;return false};
  /* grid */
  if(showGrid()){const e=el(S.m.grid.el);if(e){const w2=e.w/2,d2=e.d/2,ac=[-w2],al=[-d2];S.m.grid.across.forEach(b=>ac.push(ac.at(-1)+b));S.m.grid.along.forEach(b=>al.push(al.at(-1)+b));
      const ln=(a,b,t,k,i)=>{const A=pt(toWorld(e,a)),B=pt(toWorld(e,b)),dx=A[0]-B[0],dy=A[1]-B[1],L=Math.hypot(dx,dy)||1,q=[A[0]+dx/L*20,A[1]+dy/L*20];taken.push({x:q[0]-10,y:q[1]-10,w:20,h:20});
        o.push(`<path d="M${q[0]-dx/L*9} ${q[1]-dy/L*9}L${B[0]} ${B[1]}" stroke="var(--ink-2)" stroke-dasharray="10 3 2 3" pointer-events="none"/><g class="gh" data-grid="${k}${i}" tabindex="0" role="button" aria-label="Grid line ${t}. Arrow keys move it" style="cursor:move" ${F('B39')}><circle cx="${q[0]}" cy="${q[1]}" r="9.5" fill="var(--stage)" stroke="${S.gridHot===k+i?'var(--live)':'var(--ink-2)'}" stroke-width="1.4"/><text x="${q[0]}" y="${q[1]+4.5}" text-anchor="middle" font-size="12" font-weight="600" fill="var(--text)">${t}</text></g>`)};
      ac.forEach((x,i)=>ln([x,-d2],[x,d2],String(i+1),'a',i));al.forEach((y,i)=>ln([-w2,y],[w2,y],'ABCDEFGHIJ'[i],'l',i))}}
  /* edges, only while they are being set */
  if(S.m.plot&&showEdges())S.m.plot.pts.forEach((a,i)=>{const b=S.m.plot.pts[(i+1)%S.m.plot.pts.length],q=pt([(a[0]+b[0])/2,(a[1]+b[1])/2]),r=S.m.plot.roles[i];taken.push({x:q[0]-16,y:q[1]-12,w:32,h:24});
    o.push(`<g class="edge" data-edge="${i}" tabindex="0" role="button" aria-label="Edge ${i+1}, ${r||'no role yet'}. Press to make it the front" style="cursor:pointer" ${F('B40')}><rect x="${q[0]-15}" y="${q[1]-12}" width="30" height="24" rx="2" fill="var(--panel)" stroke="${r==='front'?'var(--live)':'var(--ink-2)'}" stroke-width="${r==='front'?2:1.2}"/><text x="${q[0]}" y="${q[1]+5}" text-anchor="middle" font-size="14" font-weight="650" fill="var(--text)">${i+1}</text></g>`)});
  if(S.notes){const N=S.noteSet,up=t=>t.toUpperCase(),under=(e,b)=>S.m.els.some(o=>{if(o===e)return;const c=box(poly(o));return c.y1<=b.y0+.01&&(b.y0-c.y1)*S.v.s<2*(fs+2)+6&&c.x0<b.x1&&c.x1>b.x0});
    for(const r of S.m.rooms.filter(r=>r.level===S.level&&layerOn('elements'))){if(!N.names&&!N.areas)break;const b=box(roomPoly(r)),W=(b.x1-b.x0)*S.v.s-6,x=sx((b.x0+b.x1)/2),two=[N.names&&up(r.name),N.areas&&area(shoe(r.pts))].filter(Boolean).slice(0,Math.max(1,Math.floor(((b.y1-b.y0)*S.v.s-6)/(fs+2)))),yb=sy(b.y0)-two.length*(fs+2)-4;label(two,x,yb,W)}
    for(const e of S.m.els){const b=box(poly(e)),st=e.kind==='element';label([N.names&&up(e.name),[N.areas&&area(foot(e)),st&&N.heights&&'H '+len(height(e))].filter(Boolean).join(', ')],sx((b.x0+b.x1)/2),under(e,b)?sy(b.y0)-2*(fs+2)-5:sy(b.y0)+(showGrid()&&S.m.grid.el===e.id?34:4),260)}
    if(S.m.plot){const P=S.m.plot.pts,b=box(P);
      if(N.sides)P.forEach((a,i)=>{const c=P[(i+1)%P.length],L=Math.hypot(c[0]-a[0],c[1]-a[1]),n=[(c[1]-a[1])/L,-(c[0]-a[0])/L],q=pt([(a[0]+c[0])/2,(a[1]+c[1])/2]),t=len(L);label([t],q[0]+n[0]*(textW(t,fs)/2+8),q[1]-n[1]*14-(n[1]<-.5?-2:n[1]>.5?14:8),200)});
      const top=[N.plot&&'PLOT '+area(plotArea()),law.env&&N.envelope&&'BUILDABLE '+area(law.envArea)].filter(Boolean),f=figures();
      if(top.length)label(top,sx((b.x0+b.x1)/2),sy(b.y0)+26,400);
      const bot=[N.ratios&&f.built?`FAR ${f.far.toFixed(2)}, COVERAGE ${f.cover.toFixed(2)}`:''].filter(Boolean);if(bot.length)label(bot,sx((b.x0+b.x1)/2),sy(b.y0)+26+top.length*(fs+2)+2,400);
      if(N.setbacks&&law.env)P.forEach((a,i)=>{const c=P[(i+1)%P.length],L=Math.hypot(c[0]-a[0],c[1]-a[1]),n=[-(c[1]-a[1])/L,(c[0]-a[0])/L],sb=law.set[i],k=.12,m0=[a[0]+(c[0]-a[0])*k,a[1]+(c[1]-a[1])*k],m1=[m0[0]+n[0]*sb,m0[1]+n[1]*sb],A=pt(m0),B=pt(m1);
        o.push(`<path d="M${A}L${B}" stroke="var(--ink-2)" stroke-width="1.2" pointer-events="none"/>`);label([len(sb)],(A[0]+B[0])/2+(Math.abs(n[1])>.5?textW(len(sb),fs)/2+6:0),(A[1]+B[1])/2-(Math.abs(n[1])>.5?fs/2+2:fs+6),200,1)})}
    S.dropped=dropped}
  /* handles of the chosen thing */
  const e=el(S.sel);if(e&&!S.pts.length&&!S.ghost){const b=e.shape==='free'?e.pts:e.shape==='bubble'?[[Math.sqrt(e.area/Math.PI),0]]:[[-e.w/2,-e.d/2],[0,-e.d/2],[e.w/2,-e.d/2],[e.w/2,0],[e.w/2,e.d/2],[0,e.d/2],[-e.w/2,e.d/2],[-e.w/2,0]];
    b.forEach((p,i)=>{const q=pt(toWorld(e,p));o.push(`<rect class="hd" data-h="${i}" tabindex="0" role="button" aria-label="Handle ${i+1}. Arrow keys change the size" x="${q[0]-5}" y="${q[1]-5}" width="10" height="10" fill="var(--stage)" stroke="var(--live)" stroke-width="2" style="cursor:pointer"/>`)});
    if(e.shape!=='bubble'){const top=Math.max(...b.map(p=>p[1])),a=pt(toWorld(e,[0,top])),d=turn([0,1],e.rot||0),q=[a[0]+d[0]*24,a[1]-d[1]*24];o.push(`<path d="M${a}L${q}" stroke="var(--live)" pointer-events="none"/><circle class="hd" data-h="rot" tabindex="0" role="button" aria-label="Turn. Arrow keys turn by 15 degrees" cx="${q[0]}" cy="${q[1]}" r="6" fill="var(--stage)" stroke="var(--live)" stroke-width="2" style="cursor:grab"/>`)}}
  if(sr&&sr.level===S.level){const p=roomPoly(sr);p.forEach((c,i)=>{const n=p[(i+1)%p.length],q=pt([(c[0]+n[0])/2,(c[1]+n[1])/2]);o.push(`<rect class="hd" data-rh="${i}" tabindex="0" role="button" aria-label="Wall ${i+1} of the room. Arrow keys move it" x="${q[0]-5}" y="${q[1]-5}" width="10" height="10" fill="var(--stage)" stroke="var(--live)" stroke-width="2" style="cursor:pointer" ${F('B39')}/>`)})}
  /* unfinished drawing */
  if(S.pts.length||S.tool){const c=S.cur,T=S.tool,pts=S.pts;
    if(T==='box'&&c){const b=S.opt.box;o.push(`<path d="${path([[c[0]-b.w/2,c[1]-b.d/2],[c[0]+b.w/2,c[1]-b.d/2],[c[0]+b.w/2,c[1]+b.d/2],[c[0]-b.w/2,c[1]+b.d/2]])}" fill="var(--live-ground)" fill-opacity=".6" stroke="var(--live)" stroke-width="1.6" pointer-events="none"/>`)}
    if(T==='bubble'&&c)o.push(`<circle cx="${sx(c[0])}" cy="${sy(c[1])}" r="${Math.sqrt(S.opt.bubble.area/Math.PI)*S.v.s}" fill="var(--live-ground)" fill-opacity=".6" stroke="var(--live)" stroke-width="1.6" pointer-events="none"/>`);
    if(pts.length){const all=c?[...pts,c]:pts;
      if(T==='room'&&S.opt.room.how==='Rectangle'&&c)o.push(`<path d="${path([pts[0],[c[0],pts[0][1]],c,[pts[0][0],c[1]]])}" fill="var(--live-ground)" fill-opacity=".7" stroke="var(--live)" stroke-width="1.8" pointer-events="none"/>`);
      else o.push(`<path d="${path(all,false)}" fill="none" stroke="var(--live)" stroke-width="1.8" ${T==='measure'?'stroke-dasharray="6 3"':''} pointer-events="none"/>`);
      pts.forEach(p=>o.push(`<circle cx="${sx(p[0])}" cy="${sy(p[1])}" r="4" fill="var(--live)" pointer-events="none"/>`))}
    if(S.meas){const[a,b]=S.meas,q=pt([(a[0]+b[0])/2,(a[1]+b[1])/2]),t=len(Math.hypot(b[0]-a[0],b[1]-a[1])),W=textW(t,14)+12;o.push(`<path d="${path([a,b],false)}" stroke="var(--live)" stroke-width="1.8"/><rect x="${q[0]-W/2}" y="${q[1]-11}" width="${W}" height="22" rx="2" fill="var(--act)"/><text x="${q[0]}" y="${q[1]+5}" text-anchor="middle" font-size="14" font-weight="650" fill="var(--on-act)">${t}</text>`)}}
  const f=document.activeElement,fk=g.contains(f)&&f!==g?['data-id','data-h','data-rh','data-grid','data-edge'].map(k=>f.hasAttribute(k)&&`[${k}="${f.getAttribute(k)}"]`).find(Boolean):null;
  g.innerHTML=o.join('');if(fk){const q=$(fk,g);if(q)q.focus({preventScroll:true})}
}
function toP(px,py){const{w,h}=paneSize();return[(px-w/2)/S.v.s+S.v.x,(h/2-py)/S.v.s+S.v.y]}
let tc;function textW(t,s){tc??=document.createElement('canvas').getContext('2d');tc.font=`650 ${s}px "Sofia Sans Semi Condensed"`;return tc.measureText(t).width}
/* An option holds figures, no place on the plot. It is shown as shapes of the same area inside the buildable outline. */
function ghostPolys(n){const r=(x,y,w,d)=>[[x,y],[x+w,y],[x+w,y+d],[x,y+d]];return n===1?[r(1.5,4.5,Math.sqrt(256.035),Math.sqrt(256.035))]:n===2?[r(1.5,4.5,8,12.5625),r(10.97,4.5,8,12.5625)]:S.m.els.filter(e=>e.kind==='element').map(poly)}

/* ---------- 3D ---------- */
function view3(cam){const cy=Math.cos(rad(cam.yaw)),s=Math.sin(rad(cam.yaw)),cp=Math.cos(rad(cam.pitch)),sp=Math.sin(rad(cam.pitch));
  return{p:([x,y,z])=>{const a=x*cy-y*s,b=x*s+y*cy;return[a,-(b*sp+z*cp),b*cp-z*sp]}}}
function prism(P,z0,z1,V,at,o={}){const wire=S.style==='wireframe'&&!o.thumb,out=[],top=P.map(([x,y])=>[x,y,z1]),bot=P.map(([x,y])=>[x,y,z0]);
  const q=a=>'M'+a.map(v=>at(V.p(v)).map(n=>n.toFixed(1)).join(' ')).join('L')+'Z',area2=a=>{const u=a.map(v=>V.p(v));let k=0;u.forEach((c,i)=>{const d=u[(i+1)%u.length];k+=c[0]*d[1]-d[0]*c[1]});return k};
  const ink=o.sel?'var(--live)':'var(--ink)',sw=o.sel?1.8:.9;
  P.forEach((a,i)=>{const b=P[(i+1)%P.length],f=[[a[0],a[1],z0],[b[0],b[1],z0],[b[0],b[1],z1],[a[0],a[1],z1]];if(!wire&&area2(f)>=0)return;const L=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=(b[1]-a[1])/L;out.push(`<path d="${q(f)}" fill="${wire?'none':o.over?'var(--fault-ground)':nx>.35?'var(--face-a)':'var(--face-b)'}" stroke="${o.over?'var(--fault)':ink}" stroke-width="${sw}" stroke-linejoin="round"/>`)});
  if(wire||area2(top)<0)out.push(`<path d="${q(top)}" fill="${wire?'none':'var(--face-top)'}" stroke="${o.over?'var(--fault)':ink}" stroke-width="${sw}" stroke-linejoin="round"/>`);
  else out.push(`<path d="${q(bot)}" fill="var(--face-b)" stroke="${ink}" stroke-width="${sw}"/>`);
  return out.join('')}
function massing(list,V,at,o={}){const depth=e=>V.p([...mid(e.P),0])[2];
  return[...list].sort((a,b)=>depth(b)-depth(a)).map(e=>{let s='';const up=(o.cam||S.cam).pitch>=0;const fl=[...Array(e.floors).keys()];for(const i of up?fl:fl.reverse()){const z=(i+1)*e.fh;s+=prism(e.P,i*e.fh,z,V,at,{sel:e.sel,over:z>15.001&&lawReady()&&!o.thumb,thumb:o.thumb})}
    return e.id?`<g class="it" data-id="${e.id}" style="cursor:pointer"><title>${esc(e.name)}</title>${s}</g>`:s}).join('')}
function drawIso(){const g=$('#iso'),{w,h}=paneSize(),c=S.cam,V=view3(c),o=[],env=limitsHere().env,b=S.m.plot?mid(S.m.plot.pts):[0,0],k=V.p([b[0],b[1],3]);
  const at=u=>[w/2+c.ox+(u[0]-k[0])*c.s,h/2+c.oy+(u[1]-k[1])*c.s];g.setAttribute('viewBox',`0 0 ${w} ${h}`);
  const flat=(P,a)=>`<path d="M${P.map(p=>at(V.p([...p,0])).map(n=>n.toFixed(1)).join(' ')).join('L')}Z" ${a}/>`;
  if(S.m.plot){const P=S.m.plot.pts;if(layerOn('map')&&S.m.plot.roads[0])o.push(flat([[-14,0],[34,0],[34,-S.m.plot.roads[0]],[-14,-S.m.plot.roads[0]]],'fill="var(--road)"'));
    if(layerOn('boundary'))o.push(flat(P,'fill="var(--plot)" stroke="var(--ink)" stroke-width="1.5"'));
    if(layerOn('envelope')&&env)o.push(flat(env,'fill="none" stroke="var(--ink-2)" stroke-dasharray="9 3 2 3"'))}
  for(const e of S.m.els.filter(e=>e.kind==='sketch'&&layerOn(e.shape==='free'?'free':'bubbles')))o.push(`<g class="it" data-id="${e.id}" style="cursor:pointer">`+flat(poly(e),`fill="var(--sketch)" stroke="${S.sel===e.id?'var(--live)':'var(--ink-2)'}" stroke-dasharray="5 4"`)+'</g>');
  const src=S.ghost?ghostPolys(S.ghost).map((P,i)=>({P,floors:S.ghost===3?S.m.els.filter(e=>e.kind==='element')[i].floors:4,fh:3,sel:1})):layerOn('elements')?S.m.els.filter(e=>e.kind==='element').map(e=>({P:poly(e),floors:e.floors,fh:e.fh,id:e.id,name:e.name,sel:S.sel===e.id||(room(S.sel)||{}).el===e.id})):[];
  o.push(massing(src,V,at));g.innerHTML=o.join('');drawCube()}
const FACES=[['Top',[0,0,1],0,90],['Front',[0,-1,0],0,0],['Right',[1,0,0],-90,0],['Rear',[0,1,0],180,0],['Left',[-1,0,0],90,0],['Bottom',[0,0,-1],0,-90]];
function drawCube(){const g=$('#cube');if(!g)return;const V=view3(S.cam),o=[];
  for(const[n,v]of FACES){const a=v.findIndex(k=>k),u=[0,1,2].filter(i=>i!==a),c=[[-1,-1],[1,-1],[1,1],[-1,1]].map(q=>{const p=[0,0,0];p[a]=v[a];p[u[0]]=q[0];p[u[1]]=q[1];return p}),d=V.p(v)[2];if(d>-.08)continue;
    const P=c.map(p=>{const q=V.p(p);return[32+q[0]*17,32+q[1]*17]}),m=[P.reduce((s,q)=>s+q[0],0)/4,P.reduce((s,q)=>s+q[1],0)/4];
    o.push(`<g data-do="look:${n}" role="button" tabindex="0" aria-label="Look from the ${n.toLowerCase()}" style="cursor:pointer"><path d="M${P.map(q=>q.map(n=>n.toFixed(1)).join(' ')).join('L')}Z" fill="${n==='Top'?'var(--face-top)':v[0]?'var(--face-a)':'var(--face-b)'}" stroke="var(--ink)"/><title>Look from the ${n.toLowerCase()}</title></g>`)}
  g.innerHTML=o.join('')}
/* a small picture of an option, drawn from its figures */
function mini(list,W=100,H=56){const cam={yaw:-40,pitch:30},V=view3(cam),pts=list.flatMap(e=>e.P.flatMap(p=>[V.p([...p,0]),V.p([...p,e.floors*e.fh])])),b=box(pts),s=Math.min((W-10)/(b.x1-b.x0),(H-6)/(b.y1-b.y0)),at=u=>[W/2+(u[0]-(b.x0+b.x1)/2)*s,H/2+(u[1]-(b.y0+b.y1)/2)*s];
  return`<svg class="mini" viewBox="0 0 ${W} ${H}" aria-hidden="true">${massing(list,V,at,{thumb:1,cam})}</svg>`}

/* ---------- the values beside the chosen thing, tied to it by a leader ---------- */
function placeTag(){const t=$('#tag'),l=$('#lead');if(!t)return;const it=thing(S.sel),inPlan=S.view!=='3d';
  const hide=!it||S.pts.length||S.ghost||S.viewonly||S.drag||S.open.R==='values'||(S.tool&&!['select','move','rotate','stretch','corner'].includes(S.tool));
  t.hidden=!!hide;l.innerHTML='';if(hide)return;const st=stage(),tw=t.offsetWidth,th=t.offsetHeight,P=el(S.sel)?poly(it):roomPoly(it);
  const{w,h}=paneSize();let B;
  if(inPlan){const q=P.map(pt),a=box(q);B={x0:a.x0,x1:a.x1,y0:a.y0-(el(S.sel)?34:8),y1:a.y1}}else{const g=$(`#iso [data-id="${el(S.sel)?S.sel:it.el}"]`);if(!g)return void(t.hidden=true);const r=g.getBoundingClientRect();B={x0:r.left-st.left,x1:r.right-st.left,y0:r.top-st.top,y1:r.bottom-st.top}}
  const wall=$$('.deck .panel').map(p=>p.getBoundingClientRect()).map(r=>({x0:r.left-st.left-6,x1:r.right-st.left+6,y0:r.top-st.top-6,y1:r.bottom-st.top}));
  wall.push({x0:0,x1:44,y0:0,y1:52});if(S.view!=='plan')wall.push({x0:st.width-130,x1:st.width,y0:0,y1:150});
  const plotB=S.m.plot&&inPlan?box(S.m.plot.pts.map(pt)):B,cy=Math.max(8,Math.min(h-th-8,(B.y0+B.y1)/2-th/2));
  const lim=S.view==='both'?w-8:st.width-8,tries=[];
  const side=[plotB.x1+18,plotB.x0-tw-18,B.x1+16,B.x0-tw-16];for(const x of side)for(const dy of [0,-60,60,-140,140,-220,220])tries.push([x,Math.max(8,Math.min(h-th-26,cy+dy))]);
  const mx=(B.x0+B.x1)/2-tw/2;tries.push([mx,B.y1+14],[mx,B.y0-th-14]);
  const free=([x,y])=>x>=8&&x+tw<=lim&&y>=8&&y+th<=h-22&&!wall.some(r=>x<r.x1&&x+tw>r.x0&&y<r.y1&&y+th>r.y0)&&!(x<B.x1+6&&x+tw>B.x0-6&&y<B.y1+6&&y+th>B.y0-6);
  const at=tries.find(free);if(!at){t.hidden=true;S.noTag=true;return}S.noTag=false;
  t.style.left=at[0]+'px';t.style.top=at[1]+'px';
  const right=at[0]>B.x1,left=at[0]+tw<B.x0,ey=Math.max(at[1]+14,Math.min(at[1]+th-10,(B.y0+B.y1)/2));
  if(right||left){const ex=right?at[0]:at[0]+tw,bx=right?B.x1:B.x0,by=Math.max(B.y0+(inPlan&&el(S.sel)?40:4),Math.min(B.y1-4,ey));l.innerHTML=`<path d="M${bx} ${by}L${ex} ${ey}" stroke="var(--live)" stroke-width="1.2"/><circle cx="${bx}" cy="${by}" r="2.5" fill="var(--live)"/>`}
}

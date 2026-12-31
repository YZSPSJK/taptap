import {createMaskedLayer} from './layer-cache.js';
let paintFilm,paintBead;
// Fresh peach: gravity-driven clear juice on a convex fruit photographed from oblique front view.
const FX_PI=Math.PI;
const fxClamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const fxMix=(a,b,t)=>a+(b-a)*t;
const fxSeed=n=>{const v=Math.sin(n*127.1+33.7)*43758.5453123;return v-Math.floor(v);};

// Alpha silhouette sampled from the actual fruit; supplied by the scene build.
const FX_CONTOURS=[[-233, 0, 0], [-228, -34.56, 65.28], [-223, -52.48, 76.8], [-218, -63.15, 83.63], [-213, -70.83, 89.6], [-208, -77.65, 94.72], [-203, -83.2, 98.99], [-198, -87.89, 102.4], [-193, -92.16, 105.39], [-188, -96.0, 107.52], [-183, -99.84, 110.08], [-178, -102.83, 112.64], [-173, -105.81, 115.63], [-168, -108.37, 118.61], [-163, -110.93, 121.17], [-158, -113.07, 121.6], [-153, -114.77, 122.03], [-148, -116.48, 108.37], [-143, -118.19, 109.65], [-138, -119.47, 110.51], [-133, -120.32, 111.36], [-128, -121.17, 112.21], [-123, -121.6, 112.21], [-118, -122.03, 112.64], [-113, -122.03, 112.21], [-108, -122.03, 111.79], [-103, -121.6, 111.36], [-98, -120.75, 110.08], [-93, -119.89, 108.8], [-88, -118.61, 107.52], [-83, -116.91, 105.81], [-78, -115.2, 103.68], [-73, -113.07, 101.55], [-68, -110.93, 99.41], [-63, -107.95, 96.43], [-58, -104.96, 93.44], [-53, -101.55, 90.03], [-48, -97.71, 87.04], [-43, -93.01, 82.77], [-38, -87.89, 78.51], [-33, -82.77, 73.81], [-28, -77.23, 67.84], [-23, -71.68, 61.01], [-18, -60.16, 52.91], [-13, -54.19, 44.8], [-8, -47.36, 34.56], [-3, -37.97, 19.2], [1, -23.89, -12.8]];
const FX_TOP=FX_CONTOURS[0][0],FX_BOTTOM=FX_CONTOURS[FX_CONTOURS.length-1][0];
const FX_L=Math.min(...FX_CONTOURS.map(r=>r[1])),FX_R=Math.max(...FX_CONTOURS.map(r=>r[2]));
const FX_CX=(FX_L+FX_R)*.5,FX_CY=(FX_TOP+FX_BOTTOM)*.5;
const FX_RX=(FX_R-FX_L)*.5,FX_RY=(FX_BOTTOM-FX_TOP)*.5;
function fxBounds(y){
 for(let i=1;i<FX_CONTOURS.length;i++){
  const a=FX_CONTOURS[i-1],b=FX_CONTOURS[i];
  if(y<=b[0]){const t=fxClamp((y-a[0])/(b[0]-a[0]),0,1);return [fxMix(a[1],b[1],t),fxMix(a[2],b[2],t)];}
 }
 return [0,0]
}
export function fxInside(x,y,pad=0){
 if(y<FX_TOP||y>FX_BOTTOM)return false;const [l,r]=fxBounds(y);return x>=l+pad&&x<=r-pad;
}
function fxSource(hit){
 const y=fxClamp(hit.ly??FX_CY,FX_TOP+17,FX_BOTTOM-15),[l,r]=fxBounds(y),pad=Math.min(6,(r-l)*.28);
 return {x:fxClamp(hit.lx??FX_CX,l+pad,r-pad),y};
}
// All attached wetness, including the neck root at the peel silhouette, uses
// exactly the scene's material-space warp if available.
function fxWarp(p,stage={}){
 if(typeof stage.warp==='function'){
  const q=stage.warp(p);
  if(q&&Number.isFinite(q.x)&&Number.isFinite(q.y))return {x:q.x,y:q.y};
 }
 let x=p.x,y=p.y;for(const hit of stage.hits||[]){
  const age=hit.age-hit.impact;if(age<0||age>=.28)continue;
  const amp=Math.exp(-age*13)*Math.sin(Math.min(1,age/.056)*FX_PI/2);
  const dx=p.x-hit.lx,dy=p.y-hit.ly,r=hit.kind==='finger'?26:hit.kind==='palm'?54:36;
  const g=Math.exp(-(dx*dx+dy*dy)/(r*r*2)),gy=Math.exp(-(dy*dy)/(r*r*2));
  x-=dx*(hit.kind==='palm'?.40:.30)*g*amp;
  y+=((hit.kind==='palm'?13:9)-dy*.16)*gy*amp;
 }
 return {x,y}
}
function fxProject(p,stage={}){
 const q=fxWarp(p,stage),s=stage.s||0,z=stage.zoom||1,sx=z/Math.max(.59,1+s),sy=z*(1+s),a=stage.tilt||0;
 return {x:(stage.cx??156)+q.x*sx*Math.cos(a)-q.y*sy*Math.sin(a),
         y:(stage.base??404)+q.x*sx*Math.sin(a)+q.y*sy*Math.cos(a)};
}
function fxRect(stage={}){
 const p=stage.textureRect;
 if(p){const x=p.left??p.x,y=p.top??p.y,w=p.width??p.w,h=p.height??p.h;if([x,y,w,h].every(Number.isFinite)&&w>0&&h>0)return {x,y,w,h}}
 return {x:-128,y:-233,w:256,h:235}
}
function fxEllipse(c,x,y,rx,ry,fill){
 c.beginPath();c.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),0,0,FX_PI*2);c.fillStyle=fill;c.fill()
}
function fxGradient(c,x,y,r,stops){
 const g=c.createRadialGradient(x,y,0,x,y,Math.max(.1,r));for(const [t,col] of stops)g.addColorStop(t,col);return g
}
function fxLinear(c,x,y,X,Y,stops){
 const g=c.createLinearGradient(x,y,X,Y);for(const [t,col] of stops)g.addColorStop(t,col);return g
}
function fxStroke(c,pts,color,width,dx=0,dy=0){
 if(pts.length<2)return;c.beginPath();c.moveTo(pts[0].x+dx,pts[0].y+dy);
 for(let i=1;i<pts.length-1;i++){const a=pts[i],b=pts[i+1];c.quadraticCurveTo(a.x+dx,a.y+dy,(a.x+b.x)*.5+dx,(a.y+b.y)*.5+dy);}
 const e=pts[pts.length-1];c.lineTo(e.x+dx,e.y+dy);c.lineCap='round';c.lineJoin='round';c.strokeStyle=color;c.lineWidth=width;c.stroke()
}

// The apex of a nearly top-down dome is near its image center. Gravity runs
// out along the convex slope, biased toward the near (lower screen) rim by
// the camera's slight forward inclination. It is not a straight vertical line.
// Each channel stops at the actual alpha edge so no liquid hovers on transparent pixels.
function pathFrom(source,seed,hit){
 const pts=[source];let last=source;
 const side=Math.abs(source.x-FX_CX)>10?Math.sign(source.x-FX_CX):fxSeed(seed)>.5?1:-1;
 const crop=(Number.isFinite(hit.x)&&hit.x<92&&side<0)?.43:1;
 const phase=fxSeed(seed+5)*FX_PI*2,curve=(fxSeed(seed+3)-.5)*.19;
 const crown=FX_CY-8;
 for(let n=1;n<=126;n++){
  const nx=(last.x-FX_CX)/Math.max(1,FX_RX),ny=(last.y-crown)/Math.max(1,FX_RY);
  const outward=(nx*.90+side*.085)*crop;
  const dx=outward+curve+Math.sin(n*.12+phase)*.11;
  const dy=Math.max(.23,.52+ny*.50+(1-crop)*.21);
  const mag=Math.hypot(dx,dy)||1;
  const x=last.x+dx/mag*3.25,y=last.y+dy/mag*3.25;
  if(!fxInside(x,y,.4)){
   let lo=0,hi=1;for(let i=0;i<9;i++){const m=(lo+hi)/2;if(fxInside(fxMix(last.x,x,m),fxMix(last.y,y,m),.15))lo=m;else hi=m}
   pts.push({x:fxMix(last.x,x,lo),y:fxMix(last.y,y,lo)});break;
  }
  last={x,y};pts.push(last);
 }
 if(pts.length===1)pts.push({x:source.x,y:source.y+.2});
 let len=0;const distances=[0];for(let i=1;i<pts.length;i++){len+=Math.hypot(pts[i].x-pts[i-1].x,pts[i].y-pts[i-1].y);distances.push(len)}
 return {pts,distances,len:Math.max(.001,len)}
}
function segmentAt(path,distance){
 const target=fxClamp(distance,0,path.len),p=path.pts;let lo=1,hi=path.distances.length-1;
 while(lo<hi){const m=(lo+hi)>>1;if(path.distances[m]<target)lo=m+1;else hi=m}
 const i=lo,d0=path.distances[i-1],d1=path.distances[i],z=fxClamp((target-d0)/Math.max(.001,d1-d0),0,1);
 return {i,p:{x:fxMix(p[i-1].x,p[i].x,z),y:fxMix(p[i-1].y,p[i].y,z)},a:p[i-1],b:p[i]}
}
function section(path,distance){
 const q=segmentAt(path,distance),p=path.pts;
 return [...p.slice(0,q.i),q.p];
}
function wetRadius(mass){return 1.5+2.65*Math.sqrt(Math.max(.01,mass))}
function ribbon(c,center,widths,dx=0,dy=0,f=1){
 if(center.length<2)return false;
 c.beginPath();
 for(let i=0;i<center.length;i++){
  const p=center[i],w=widths[i]*f,x=p.x+p.nx*w+dx,y=p.y+p.ny*w+dy;
  if(i===0)c.moveTo(x,y);else c.lineTo(x,y)
 }
 for(let i=center.length-1;i>=0;i--){
  const p=center[i],w=widths[i]*f;c.lineTo(p.x-p.nx*w+dx,p.y-p.ny*w+dy)
 }
 c.closePath();return true
}
function refractFilm(c,texture,raw,center,widths,stage,magnify=.56){
 if(!texture||!texture.width||raw.length<2)return;
 let lx=Infinity,ly=Infinity,rx=-Infinity,ry=-Infinity,L=Infinity,T=Infinity,R=-Infinity,B=-Infinity;
 for(let i=0;i<raw.length;i++){
  const q=raw[i],p=center[i],w=widths[i]+3;lx=Math.min(lx,q.x-w);ly=Math.min(ly,q.y-w);rx=Math.max(rx,q.x+w);ry=Math.max(ry,q.y+w);
  L=Math.min(L,p.x-w);T=Math.min(T,p.y-w);R=Math.max(R,p.x+w);B=Math.max(B,p.y+w);
 }
 const rect=fxRect(stage);
 // Reuse real pixel texture, mildly squeezed in the source and shifted in the
 // destination to imitate transparent refraction. A ribbon mask confines the refraction.
 const sx=fxClamp((lx-rect.x)/rect.w*texture.width,0,texture.width),
       sy=fxClamp((ly-rect.y)/rect.h*texture.height,0,texture.height),
       ex=fxClamp((rx-rect.x)/rect.w*texture.width,sx,texture.width),
       ey=fxClamp((ry-rect.y)/rect.h*texture.height,sy,texture.height);
 const sw=ex-sx,sh=ey-sy;
 if(sw<1||sh<1||R-L<1||B-T<1)return;
 c.save();c.globalAlpha*=magnify;
 paintFilm(c,-160,-260,layer=>{
  layer.drawImage(texture,sx+sw*.012,sy+sh*.012,sw*.976,sh*.976,L+.48,T+.24,R-L,B-T);
 },layer=>ribbon(layer,center,widths));
 c.restore()
}
function drawFilm(c,raw,stage,texture,volume,opacity,id,aged=false){
 if(raw.length<2||Math.hypot(raw[raw.length-1].x-raw[0].x,raw[raw.length-1].y-raw[0].y)<.1)return;
 const pts=raw.map(q=>fxWarp(q,stage)),widths=[],center=[];
 const base=1.8+1.9*Math.sqrt(volume);
 for(let i=0;i<pts.length;i++){
  const p=pts[i],a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)],dx=b.x-a.x,dy=b.y-a.y,m=Math.hypot(dx,dy)||1;
  center.push({x:p.x,y:p.y,nx:-dy/m,ny:dx/m});
  const t=i/Math.max(1,pts.length-1),w=base*(.74+.20*Math.sin(i*.37+id*.8)+.34*Math.exp(-t*6)+.24*t);
  widths.push(Math.max(1,w*(aged?.84:1)));
 }
 c.save();c.globalAlpha*=opacity;
 // Fruit fuzz gets slightly darker and translucent when wetted. Soft edge
 // and irregular-width wet film, rather than a hard opaque amber line.
 ribbon(c,center,widths,.35,.28,1.20);c.fillStyle='#69421822';c.fill();
 ribbon(c,center,widths,0,0,1.0);c.fillStyle='#9a581e24';c.fill();
 if(!aged)refractFilm(c,texture,raw,center,widths,stage,.58);
 const p0=pts[0],p1=pts[pts.length-1];
 ribbon(c,center,widths);
 c.fillStyle=fxLinear(c,p0.x,p0.y,p1.x+.01,p1.y+.01,[
  [0,'#fff4d319'],[.24,'#e8bd7928'],[.65,'#ffeac21d'],[1,'#d49a4a36']
 ]);c.fill();
 // Specular edge is fragmented into glints interrupted by the textured slope.
 const hi=center.map((p,i)=>({x:p.x+p.nx*widths[i]*.53-.2,y:p.y+p.ny*widths[i]*.53-.22}));
 const dark=center.map((p,i)=>({x:p.x-p.nx*widths[i]*.83+.18,y:p.y-p.ny*widths[i]*.83+.15}));
 fxStroke(c,dark,'#834c2824',aged?.42:.64);
 const n=hi.length;
 if(n>3){
  const runs=[[.09,.33],[.48,.65],[.78,.96]];
  for(let j=0;j<runs.length;j++){
   const [a,b]=runs[j],i0=Math.floor(a*n),i1=Math.min(n,Math.max(i0+2,Math.ceil(b*n)));
   fxStroke(c,hi.slice(i0,i1),aged?'#fff6dc4b':j===1?'#fffcf0a0':'#fff8dfb4',aged?.68:.95)
  }
 }else fxStroke(c,hi,'#fff5dd73',.78);
 c.restore()
}
function bead(c,p,raw,r,shape=1,alpha=1,texture=null,stage={},angle=0){
 c.save();c.globalAlpha*=alpha;c.translate(p.x,p.y);c.rotate(angle);c.scale(1,shape);
 // Clear convex meniscus, small contact shadow, and local peel texture magnified inside the liquid.
 fxEllipse(c,.30,.42,r*1.04,r*1.05,'#5634154a');
 if(texture&&texture.width&&raw){
  const rect=fxRect(stage),iw=texture.width,ih=texture.height,ix=(raw.x-rect.x)/rect.w*iw,iy=(raw.y-rect.y)/rect.h*ih;
  const rx=r*iw/rect.w*.68,ry=r*ih/rect.h*.68;
  if(ix-rx>=0&&iy-ry>=0&&ix+rx<=iw&&iy+ry<=ih){
   c.save();c.globalAlpha*=.87;
   paintBead(c,-12,-12,layer=>{
    layer.drawImage(texture,ix-rx,iy-ry,rx*2,ry*2,-r,-r,2*r,2*r);
   },layer=>{layer.beginPath();layer.ellipse(0,0,r,r,0,0,2*FX_PI)});
   c.restore()
  }
 }
 fxEllipse(c,0,0,r,r,fxGradient(c,-r*.28,-r*.40,r*1.57,[
  [0,'#fffbe6b9'],[.24,'#fff5ce40'],[.57,'#fce4b224'],[.83,'#cc954b5c'],[.96,'#8a5c2857'],[1,'#fff1d143']
 ]));
 fxEllipse(c,-r*.34,-r*.39,r*.26,r*.12,'#fffff3f3');
 fxEllipse(c,r*.27,r*.52,r*.24,r*.087,'#fff3c0dc');
 c.restore()
}
function floorAt(edge,stage,id){
 let wanted=typeof stage.plateFloor==='function'?stage.plateFloor(edge):stage.plateFloor;
 const nearby=edge.y+10+fxSeed(id+41)*10;
 // In the former near-overhead camera a side silhouette falls onto the adjacent
 // plate immediately; a global bottom y must not make it fall through the
 // fruit silhouette. A supplied per-edge function can override deliberately.
 if(!Number.isFinite(wanted))wanted=nearby;
 else if(typeof stage.plateFloor!=='function')wanted=Math.min(wanted,nearby);
 return Math.max(edge.y+5,wanted)
}
function hangGeometry(edge,mass,t,floor,stage){
 const z=fxClamp(t,0,1),gap=Math.max(5,floor-edge.y),rawR=wetRadius(mass)*(stage.zoom||1);
 const r=Math.min(rawR,Math.max(1.15,(gap-1)*.37)),h=Math.min(gap-1,r*(2.0+2.1*z)),neck=r*(.68-.56*z);
 return {r,h,neck,cy:Math.max(r*.72,h-r*.90),ry:r*.92}
}
function hanging(c,edge,mass,t,floor,stage){
 // At the rim surface tension holds a liquid neck. The bulb gets longer as
 // gravity draws it downward; the neck pinches thin, then the exact same bulb drops.
 const {r,h,neck}=hangGeometry(edge,mass,t,floor,stage);
 c.save();c.translate(edge.x,edge.y);
 c.beginPath();c.moveTo(-neck,0);c.bezierCurveTo(-neck,h*.30,-r,h*.46,-r,h*.74);
 c.bezierCurveTo(-r,h*1.08,r,h*1.08,r,h*.74);c.bezierCurveTo(r,h*.46,neck,h*.30,neck,0);c.closePath();
 c.fillStyle=fxLinear(c,-r,0,r,h,[[0,'#fff6d4b0'],[.27,'#ffefc260'],[.55,'#fff0d34e'],[.84,'#bc873f83'],[1,'#fff6d0a5']]);c.fill();
 c.strokeStyle='#a470365e';c.lineWidth=.53;c.stroke();
 c.beginPath();c.moveTo(-neck*.54,.2);c.quadraticCurveTo(-neck*.48,h*.46,-r*.59,h*.72);c.strokeStyle='#ffffe9db';c.lineWidth=.75;c.stroke();
 fxEllipse(c,-r*.29,h*.82,r*.22,.52,'#ffffe8ec');c.restore()
}
function newBody(mass,delay,order){
 return {mass,d:0,v:order===0?21:order===1?57:83,boost:order===0?0:order===1?52:88,delay,live:false,dead:false}
}
function addStain(stains,e){
 if(e.wet<=1)return;
 stains.push({path:e.path,d:e.wet,volume:e.volume,born:performance.now(),id:e.id});if(stains.length>4)stains.shift()
}
export function createFoodFX(){
 let paintJuice;
 function prepareLayers(){
  if(paintJuice)return;
  paintJuice=createMaskedLayer(320,290);
  paintFilm=createMaskedLayer(320,290);
  paintBead=createMaskedLayer(24,24);
 }
 let serial=0,heavy=0,leaks=[],stains=[],drops=[],splashes=[],mergeCount=0,fallCount=0,landingCount=0;
 function reset(){serial=heavy=mergeCount=fallCount=landingCount=0;leaks=[];stains=[];drops=[];splashes=[]}
 function impact(hit){
  if(hit.kind==='finger')return false;
  heavy++;const id=++serial,source=fxSource(hit),path=pathFrom(source,id,hit),
   volume=fxClamp(.87+heavy*.047+(hit.kind==='palm'?.24:0),.87,1.45);
  // Repeated impacts in a small wet area replenish the existing channel,
  // allowing the newly formed bead to join the already descending liquid.
  const old=leaks.find(e=>Math.hypot(e.source.x-source.x,e.source.y-source.y)<13&&!e.finished&&e.age<1.5);
  if(old){
   const active=old.bodies.filter(b=>!b.dead);
   if(active.length<4)old.bodies.push(newBody(volume*.35,old.age+.09,2));
   else active[active.length-1].mass=Math.min(1.8,active[active.length-1].mass+volume*.21);
   old.volume=Math.min(1.75,old.volume+.16);return true
  }
  if(leaks.length>=3)addStain(stains,leaks.shift());
  leaks.push({id,source,path,volume,age:0,gather:.10,slide:path.len/115,hang:.29,
   bodies:[newBody(volume*.53,.10,0),newBody(volume*.29,.34,1),newBody(volume*.18,.58,2)],
   wet:0,hanging:null,spawned:false,finished:false,fade:0,merges:0});
  return true
 }
 function update(dt,stage={}){
  dt=fxClamp(dt||0,0,.10);const landed=[];
  // Small fixed substeps keep merging and neck detachment deterministic even
  // when the phone misses a render frame.
  const steps=Math.max(1,Math.ceil(dt/(1/90))),dT=dt/steps;
  for(let k=0;k<steps;k++){
   for(const e of leaks){
    if(e.finished){e.fade+=dT;continue}
    e.age+=dT;
    for(const b of e.bodies){
     if(b.dead||e.age<b.delay)continue;
     b.live=true;
     const progress=fxClamp(b.d/e.path.len,0,1),target=52+87*progress+b.boost+8*Math.sqrt(b.mass);
     b.v+= (target-b.v)*Math.min(1,dT*3.4);
     b.d=Math.min(e.path.len,b.d+b.v*dT);
     e.wet=Math.max(e.wet,b.d);
    }
    // A faster trailing bead travels along the existing wetted lane, then
    // conserves liquid volume on contact with the leading drop.
    const ordered=e.bodies.filter(b=>b.live&&!b.dead).sort((a,b)=>b.d-a.d);
    for(let i=1;i<ordered.length;i++){
     const a=ordered[i-1],b=ordered[i];if(a===b||a.dead||b.dead)continue;
     if(a.d-b.d<(wetRadius(a.mass)+wetRadius(b.mass))*.94){
      const mass=a.mass+b.mass;a.v=(a.v*a.mass+b.v*b.mass)/mass;
      a.mass=mass;a.boost=Math.max(a.boost,b.boost*.46);b.dead=true;ordered[i]=a;e.merges++;mergeCount++
     }
    }
    for(const b of e.bodies){
     if(b.dead||!b.live||b.d<e.path.len-.001)continue;
     b.dead=true;
     if(!e.hanging)e.hanging={mass:b.mass,age:0,duration:.24+.08*Math.min(1,b.mass)};
     else{e.hanging.mass+=b.mass;e.hanging.duration=Math.min(.46,e.hanging.duration+.07)}
    }
    if(e.hanging){
     const h=e.hanging;h.age+=dT;
     const waiting=e.bodies.some(b=>!b.dead),finish=h.age>=h.duration&&(!waiting||h.age>.48);
     if(finish){
      const edge=fxProject(e.path.pts[e.path.pts.length-1],stage),floor=floorAt(edge,stage,e.id),g=hangGeometry(edge,h.mass,1,floor,stage);
      drops.push({x:edge.x,y:edge.y+g.cy,vx:(fxSeed(e.id+fallCount+9)-.5)*10,vy:18,r:g.r, floor,age:0});
      if(drops.length>10)drops.shift();e.hanging=null;e.spawned=true;fallCount++
     }
    }
    if(!e.hanging&&e.bodies.every(b=>b.dead)){e.finished=true;e.fade=0}
   }
   for(const d of drops){
    if(d.dead)continue;
    d.age+=dT;d.vy+=370*dT;d.x+=d.vx*dT;d.y+=d.vy*dT;
    if(d.y+d.r>=d.floor){
     d.dead=true;landed.push({x:d.x,y:d.floor});landingCount++;
     splashes.push({x:d.x,y:d.floor,r:d.r,age:0,id:landingCount});if(splashes.length>8)splashes.shift()
    }
   }
  }
  leaks=leaks.filter(e=>{if(!e.finished||e.fade<.54)return true;addStain(stains,e);return false});
  drops=drops.filter(d=>!d.dead&&d.age<1.8);
  splashes.forEach(p=>p.age+=dt);splashes=splashes.filter(p=>p.age<3.2);
  return landed
 }
 function peachPath(c,stage){
  c.beginPath();const l=FX_CONTOURS;
  let p=fxWarp({x:l[0][1],y:l[0][0]},stage);c.moveTo(p.x,p.y);
  for(const row of l){p=fxWarp({x:row[1],y:row[0]},stage);c.lineTo(p.x,p.y)}
  for(let i=l.length-1;i>=0;i--){p=fxWarp({x:l[i][2],y:l[i][0]},stage);c.lineTo(p.x,p.y)}
  c.closePath();
 }
 function renderOnBun(target,stage={},texture){
  if(!leaks.length&&!stains.length)return;
  paintJuice(target,-160,-260,c=>paintLiquid(c,stage,texture),c=>peachPath(c,stage));
 }
 function paintLiquid(c,stage,texture){
  for(const e of stains)drawFilm(c,section(e.path,e.d),stage,texture,e.volume,.28+.26*Math.exp(-(performance.now()-e.born)*.00019),e.id,true);
  for(const e of leaks){
   const qualityTexture=e===leaks[leaks.length-1]?texture:null;
   const origin=fxWarp(e.source,stage),gather=fxClamp(e.age/.12,0,1),fade=e.finished?fxClamp(1-e.fade/.72,.24,1):1;
   c.save();c.globalAlpha*=fade;
   // A damp source patch on peach fuzz is visible before the first liquid
   // droplet separates. Several smaller convex beads then join the main run.
   const r=(4.7+e.volume*2.1)*(.7+gather*.3);
   fxEllipse(c,origin.x,origin.y,r,r*.72,fxGradient(c,origin.x-.8,origin.y-.6,r,[
    [0,'#a26a3049'],[.5,'#9f682a2e'],[.83,'#d8ae7330'],[1,'#e9be7b00']
   ]));
   if(e.wet>0.9)drawFilm(c,section(e.path,e.wet),stage,stage.hits?.length?null:qualityTexture,e.volume,.95,e.id);
   if(e.age<.30){
    const a=1-fxClamp((e.age-.11)/.19,0,1),p={x:origin.x-2.0,y:origin.y-.35};
    bead(c,p,e.source,Math.max(.7,2.05*e.volume*gather),.83,a,qualityTexture,stage,.2)
   }
   for(const b of e.bodies){
    if(b.dead||e.age<b.delay-.075)continue;
    if(!b.live){
     const t=fxClamp((e.age-b.delay+.075)/.075,0,1),r=wetRadius(b.mass)*t*.76;
     bead(c,{x:origin.x+2.4*(1-t),y:origin.y-1.0*(1-t)},e.source,r,.84,t,qualityTexture,stage,.1);continue
    }
    const q=segmentAt(e.path,b.d),head=fxWarp(q.p,stage),a=fxWarp(q.a,stage),z=fxWarp(q.b,stage);
    const angle=Math.atan2(z.y-a.y,z.x-a.x)-FX_PI/2;
    bead(c,head,q.p,wetRadius(b.mass),1.02+fxClamp(b.v/240,0,.47),1,b===e.bodies.find(x=>x.live&&!x.dead)?qualityTexture:null,stage,angle)
   }
   c.restore()
  }
 }
 function renderDrips(c,stage={}){
  for(const e of leaks)if(e.hanging){
   const edge=fxProject(e.path.pts[e.path.pts.length-1],stage),floor=floorAt(edge,stage,e.id),h=e.hanging;
   hanging(c,edge,h.mass,fxClamp(h.age/h.duration,0,1),floor,stage)
  }
  for(const d of drops)bead(c,{x:d.x,y:d.y},null,d.r,1.0+fxClamp(d.vy/290,0,.46),1);
  for(const p of splashes){
   const t=p.age,grow=1+fxClamp(t/.30,0,1)*1.15,a=fxClamp((3.2-t)/1.1,0,1),r=p.r*grow;
   c.save();c.globalAlpha*=a;
   // Small clear spreading puddle on the plate plus short ballistic droplets.
   fxEllipse(c,p.x,p.y,r*1.48,r*.43,fxGradient(c,p.x-.6,p.y-.3,r*1.45,[
    [0,'#fff4c75e'],[.46,'#e9ba6961'],[.77,'#dcad6550'],[1,'#a46e2730']
   ]));
   c.beginPath();c.ellipse(p.x,p.y,r*1.42,r*.41,0,.12*FX_PI,.79*FX_PI);c.strokeStyle='#fff9d491';c.lineWidth=.68;c.stroke();
   fxEllipse(c,p.x-r*.4,p.y-.6,r*.36,.48,'#ffffe2d1');
   if(t<.28)for(let i=0;i<4;i++){
    const v=(i-1.5)*28,dy=-(28+i*4)*t+130*t*t;
    bead(c,{x:p.x+v*t,y:p.y+dy},null,Math.max(.22,1.18*(1-t/.29)),1,1-t/.28)
   }
   c.restore()
  }
 }
 return {prepareLayers,reset,impact,update,renderOnBun,renderDrips,
  settling:()=>splashes.length>0,
  fading:()=>stains.some(e=>performance.now()-e.born<22000),
  active:()=>!!(leaks.length||drops.length||splashes.some(p=>p.age<.33)),
  inspect:()=>({leaks:leaks.map(e=>({age:e.age,gather:e.gather,slide:e.slide,hang:e.hang,spawned:e.spawned,wet:e.wet,bodies:e.bodies.filter(b=>!b.dead).length,hanging:!!e.hanging,merges:e.merges})),drops:drops.length,splashes:splashes.length,stains:stains.length,merges:mergeCount,falls:fallCount,landings:landingCount})
 }
}

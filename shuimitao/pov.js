// First-person food interaction sprites. Every pose is composed around the
// actual contact landmark rather than a floating icon; the arm crop stays
// beyond the camera edge. All coordinates are in stage logical pixels.
export const POV_ASSET_NAMES = ['pov-finger','pov-palm','pov-ruler','pov-tassel'];

const pov_META = {
  finger: {
    // Fingertip, projected forearm exit & pointing axis (normalized source).
    anchor:[.048,.022], base:[.946,.918], axis:[.095,.081],
    aspect:1000/563, cross:.76, cock:-.13, ready:105, side:12,
    hold:.022, overshoot:3.5, fallbackDuration:.48,
  },
  palm: {
    // Center of the fleshy palm seen from the back of the hand, not its wrist.
    anchor:[.263,.429], base:[.941,.920], axis:[.104,.020],
    aspect:1000/563, cross:.64, cock:-.32, ready:122, side:38,
    hold:.014, overshoot:5.8, fallbackDuration:.58,
  },
  ruler: {
    // The strike location is on the face of the ruler, ~1/3 along the blade.
    anchor:[.223,.202], base:[.942,.932], axis:[.037,.073],
    aspect:1000/667, cross:.80, cock:-.65, ready:145, side:69,
    hold:.010, overshoot:4.5, fallbackDuration:.53,
  },
  tassel: {
    // The photographic asset is the gripped soft-cloth accessory handle.
    // Anchor is the actual cotton socket; trails are animated separately.
    anchor:[.086,.133], base:[.944,.934], axis:[.038,.075],
    aspect:760/507, cross:.67, cock:-.88, ready:153, side:92,
    hold:.055, overshoot:4.8, fallbackDuration:.64,
  }
};
const pov_clamp01=n=>Math.max(0,Math.min(1,n));
const pov_lerp=(a,b,t)=>a+(b-a)*t;
const pov_smooth=t=>t*t*(3-2*t);
const pov_easeOut=t=>1-(1-t)*(1-t)*(1-t);
const pov_easeIn=t=>t*t;
function pov_quadratic(a,b,c,t){const q=1-t;return q*q*a+2*q*t*b+t*t*c;}
function pov_normal(x,y){const l=Math.hypot(x,y)||1;return [x/l,y/l,l]}
function pov_timing(hit,cfg,m){return {impact:Math.max(.035, Number(hit.impact)||.13),duration:Math.max((Number(hit.impact)||.13)+.08,Number(cfg?.duration??cfg?.[hit.kind]?.duration)||m.fallbackDuration)}}

// The cotton-strip accessory has an explicit lift / winding arc / forward
// stroke / short contact / two decaying return arcs. Its wrist motion is
// intentionally readable at mobile frame rates rather than a 1-frame snap.
function pov_tasselPoseAt(hit,cfg,W,H,age,m,impact,duration){
  const x=hit.x,y=hit.y,ex=W+135,ey=H+137;
  const [ux,uy,distance]=pov_normal(ex-x,ey-y),nx=-uy,ny=ux;
  const baseAngle=Math.atan2(uy,ux);
  const farX=W+178,farY=H+142;
  let qx=x,qy=y,turn=0,depth=0;
  const setPose=(along,side)=>{qx=x+ux*along+nx*side;qy=y+uy*along+ny*side;};
  if(age<impact){
    const a=age/impact;
    if(a<.21){
      // Rise into the near part of the camera first, grip still angled low.
      const q=pov_easeOut(a/.21);
      const tx=x+ux*177+nx*14,ty=y+uy*177+ny*14;
      qx=pov_lerp(farX,tx,q);qy=pov_lerp(farY,ty,q);
      turn=pov_lerp(.20,.06,q);depth=pov_lerp(.88,.54,q);
    }else if(a<.55){
      // Draw the hand around and up in a clearly visible curved wind-up.
      const q=pov_smooth((a-.21)/.34);
      setPose(pov_quadratic(177,183,131,q),pov_lerp(14,-88,q));
      turn=pov_lerp(.06,m.cock,q);depth=pov_lerp(.54,.34,q);
    }else{
      // Let the wrist accelerate around the final arc into the click point.
      const q=Math.pow((a-.55)/.45,1.62);
      setPose(pov_quadratic(131,65,0,q),pov_quadratic(-88,-46,0,q));
      turn=m.cock*(1-q);depth=.34*(1-q);
    }
  }else{
    const a=age-impact;
    if(a<m.hold){
      const q=a/m.hold,f=Math.sin(q*Math.PI);
      setPose(-m.overshoot*f,5*f);turn=.16*f;depth=-.024*f;
    }else{
      const t=pov_clamp01((a-m.hold)/Math.max(.02,duration-impact-m.hold));
      const elapsed=a-m.hold;
      // Two gentle damped wrist arcs before it leaves the camera. A late
      // accelerated exit keeps the flexible tail motion visibly in frame.
      const returnArc=26*Math.sin(elapsed*2*Math.PI/.126)
        * Math.exp(-elapsed*5.5)*Math.min(1,elapsed/.025)
        * (1-pov_smooth(pov_clamp01((t-.70)/.30)));
      const roll=.34*Math.sin(elapsed*2*Math.PI/.126)
        * Math.exp(-elapsed*4.7)*Math.min(1,elapsed/.02);
      if(t<.70){
        const q=pov_smooth(t/.70);
        setPose(112*q,-30*q+returnArc);
      }else{
        const q=pov_easeIn((t-.70)/.30);
        const nearX=x+ux*112-nx*30,nearY=y+uy*112-ny*30;
        qx=pov_lerp(nearX,farX,q)+nx*returnArc;
        qy=pov_lerp(nearY,farY,q)+ny*returnArc;
      }
      turn=roll;depth=.85*t;
    }
  }
  return {qx,qy,angle:baseAngle+turn,length:distance*(1+depth*.19),
          crossRatio:m.cross*(1+depth*.17),m};
}

// An offscreen shoulder/camera exit is intentionally >100 logical px beyond
// the actual stage, avoiding the chopped wrist on mobile aspect ratios.
// Arm length is solved once from the hit target; distance-to-camera increases
// sprite size during preparation and withdrawal (foreshortening). 
function pov_poseAt(hit,cfg,W,H,age=hit.age) {
  const m=pov_META[hit.kind]; if(!m||age<0)return null;
  const {impact,duration}=pov_timing(hit,cfg,m);if(age>=duration)return null;
  if(hit.kind==='tassel')return pov_tasselPoseAt(hit,cfg,W,H,age,m,impact,duration);
  const x=hit.x,y=hit.y,ex=W+135,ey=H+137;
  const [ux,uy,distance]=pov_normal(ex-x,ey-y),vx=-uy,vy=ux;
  const farX=W+178,farY=H+142;
  const readyX=x+ux*m.ready-vx*m.side,readyY=y+uy*m.ready-vy*m.side;
  let qx=x,qy=y,turn=0,depth=0;

  if(age<impact){
    const u=pov_clamp01(age/impact);
    const wind=hit.kind==='finger'?.28:.40;
    if(u<wind){
      const t=pov_easeOut(u/wind);
      // The hand appears from the camera, raises into its ready position.
      qx=pov_lerp(farX,readyX,t);qy=pov_lerp(farY,readyY,t);
      depth=pov_lerp(.82,.43,t);
      turn=m.cock*pov_lerp(.35,1,t);
    }else{
      const p=pov_clamp01((u-wind)/(1-wind));
      const t=hit.kind==='finger'?pov_smooth(p):pov_easeIn(p);
      // A curved stroke rather than translating a held object. The ruler
      // rotates through the wrist arc and has a noticeably lateral swing.
      const cx=pov_lerp(readyX,x,.54)-vx*m.side*.21;
      const cy=pov_lerp(readyY,y,.54)-vy*m.side*.21;
      qx=pov_quadratic(readyX,cx,x,t);qy=pov_quadratic(readyY,cy,y,t);
      turn=m.cock*(1-t);depth=.43*(1-t);
    }
  }else{
    const a=age-impact;
    if(a<m.hold){
      // Finger lingers in the indentation, palm and ruler only briefly
      // transfer momentum. The precise contact pose occurs at a=0.
      const f=Math.sin(Math.PI*a/m.hold);
      qx=x-ux*m.overshoot*f;qy=y-uy*m.overshoot*f;
      turn=.045*f;depth=-.025*f;
    }else{
      const p=pov_clamp01((age-impact-m.hold)/Math.max(.025,duration-impact-m.hold));
      const t=pov_smooth(p);
      const cx=x+ux*m.ready*.85-vx*m.side*.30;
      const cy=y+uy*m.ready*.85-vy*m.side*.30;
      qx=pov_quadratic(x,cx,farX,t);qy=pov_quadratic(y,cy,farY,t);
      turn=-(m.cock*.44)*Math.sin(p*Math.PI);depth=.85*t;
    }
  }
  return {qx,qy,angle:Math.atan2(uy,ux)+turn,length:distance*(1+depth*.19),crossRatio:m.cross*(1+depth*.17),m};
}

function pov_geometry(pose,w,h){
  const {m}=pose,ax=m.anchor[0]*w,ay=m.anchor[1]*h;
  const dx=m.base[0]*w-ax,dy=m.base[1]*h-ay;
  const [ux,uy,len]=pov_normal(dx,dy);
  const along=pose.length/len,across=along*pose.crossRatio;
  return {ax,ay,sourceAngle:Math.atan2(uy,ux),along,across};
}

// Exact angle of the contact image's palm/ruler axis, matching the retained
// dough imprint. drawMark's axes point straight up at angle 0.
export function contactMarkAngle(hit,W=390,H=660){
  const m=pov_META[hit.kind];if(!m)return hit.angle||0;
  const impact=Number(hit.impact)||.13;
  const pose=pov_poseAt({...hit,impact},null,W,H,impact);if(!pose)return hit.angle||0;
  if(hit.kind==='tassel')return pose.angle-Math.PI/2;
  const w=1000,h=w/m.aspect,g=pov_geometry(pose,w,h);
  const vx=m.axis[0]*w-g.ax,vy=m.axis[1]*h-g.ay;
  const cs=Math.cos(g.sourceAngle),sn=Math.sin(g.sourceAngle);
  const a=(cs*vx+sn*vy)*g.along,b=(-sn*vx+cs*vy)*g.across;
  const xx=Math.cos(pose.angle)*a-Math.sin(pose.angle)*b;
  const yy=Math.sin(pose.angle)*a+Math.cos(pose.angle)*b;
  return Math.atan2(yy,xx)+Math.PI/2;
}

function pov_renderPose(c,im,p,alpha){
  if(!p||alpha<=0)return;
  const g=pov_geometry(p,im.width,im.height);
  c.save();c.globalAlpha*=alpha;
  c.translate(p.qx,p.qy);c.rotate(p.angle);c.scale(g.along,g.across);
  c.rotate(-g.sourceAngle);c.drawImage(im,-g.ax,-g.ay);c.restore();
}

function pov_contactShadow(c,hit,p,impact){
  const a=hit.age-impact;
  if(a<-.075||a>.085)return;
  const near=pov_clamp01(1-Math.abs(a)/.085);
  const r=hit.kind==='finger'?13:hit.kind==='palm'?42:hit.kind==='tassel'?25:32;
  c.save();c.globalAlpha*=near*.22;c.translate(hit.x+2,hit.y+3);
  c.rotate(hit.kind==='ruler'||hit.kind==='tassel'?contactMarkAngle(hit):p.angle);
  c.scale(hit.kind==='ruler'?.34:hit.kind==='tassel'?.84:1,hit.kind==='ruler'?1.6:hit.kind==='tassel'?1.05:.74);
  const g=c.createRadialGradient(0,0,0,0,0,r);
  g.addColorStop(0,'#583719');g.addColorStop(.5,'#6d4a24aa');g.addColorStop(1,'#6d4a2400');
  c.fillStyle=g;c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fill();c.restore();
}

// Soft cloth accessory: the hand and wooden grip are photographic, while the
// five independent cotton tails are projected with delayed and damped curves.
// No frame-global physics state is needed, so this remains deterministic at
// 30/60fps and on an interrupted animation.
const pov_tasselCloth=[
  {fan:-36,length:.91,width:6.1,delay:.034,contactAlong:4,light:'#e5c397',mid:'#b99163',dark:'#8c6844'},
  {fan:-18,length:1.04,width:5.7,delay:.014,contactAlong:-3,light:'#f0dfbd',mid:'#c9ae81',dark:'#a68762'},
  {fan:0,length:1,width:6.5,delay:0,contactAlong:0,light:'#f0dcb0',mid:'#c6a16d',dark:'#9c7748'},
  {fan:20,length:1.02,width:5.8,delay:.017,contactAlong:-2,light:'#f5e2be',mid:'#d1b68a',dark:'#ac9068'},
  {fan:36,length:.94,width:6.2,delay:.039,contactAlong:5,light:'#e0c293',mid:'#bc9867',dark:'#906942'},
];
function pov_tasselHandle(p){
  // The stage contact landmark belongs to the cloth tips, NOT to the grip.
  const u=Math.cos(p.angle),v=Math.sin(p.angle),n=118;
  return {p:{...p,qx:p.qx+u*n,qy:p.qy+v*n,length:Math.max(90,p.length-n)},
          u,v,n};
}
function pov_ribbon(c,points,w,palette,idx,time){
  const left=[],right=[];
  for(let i=0;i<points.length;i++){
    const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)];
    const [nx,ny]=pov_normal(-(b.y-a.y),b.x-a.x);
    const t=i/(points.length-1);
    // A soft folded ribbon gets thicker away from the twisted knot and
    // narrows very slightly on its free, rounded end.
    const width=w*(.45+.55*Math.sin(t*Math.PI*.85))*(.94+.06*Math.sin(t*9+time*15+idx));
    left.push({x:points[i].x+nx*width*.5,y:points[i].y+ny*width*.5});
    right.push({x:points[i].x-nx*width*.5,y:points[i].y-ny*width*.5});
  }
  const root=points[0],tip=points[points.length-1];
  const fill=c.createLinearGradient(root.x,root.y,tip.x||root.x+.01,tip.y||root.y+.01);
  fill.addColorStop(0,palette.dark);fill.addColorStop(.17,palette.mid);
  fill.addColorStop(.64,palette.light);fill.addColorStop(1,palette.mid);
  c.beginPath();c.moveTo(left[0].x,left[0].y);
  for(let i=1;i<left.length;i++)c.lineTo(left[i].x,left[i].y);
  c.quadraticCurveTo(tip.x,tip.y,right[right.length-1].x,right[right.length-1].y);
  for(let i=right.length-2;i>=0;i--)c.lineTo(right[i].x,right[i].y);
  c.closePath();c.fillStyle=fill;c.fill();
  c.strokeStyle=palette.dark;c.lineWidth=.57;c.stroke();
  // A fine luminous edge suggests soft woven textile instead of hard rope.
  c.beginPath();c.moveTo(left[2].x,left[2].y);
  for(let i=3;i<left.length-1;i++)c.lineTo(left[i].x,left[i].y);
  c.strokeStyle=palette.light;c.lineWidth=.75;c.stroke();
}
function pov_tasselDraw(c,hit,im,p,cfg,W,H,age,alpha=1){
  const m=pov_META.tassel,{impact,duration}=pov_timing(hit,cfg,m);
  const a=age-impact,handle=pov_tasselHandle(p),socket=handle.p;
  const u=handle.u,v=handle.v,n=handle.n,nx=-v,ny=u;
  const after=Math.max(0,a);
  const preLeft=pov_clamp01(-a/impact);
  const preBend=a<0?Math.sin(Math.PI*(1-preLeft))*
      pov_smooth(pov_clamp01(-a/.085)):0;

  // A moving grip creates a genuine shape delay along each flexible strip.
  // Centre and outer strips catch up at different moments instead of
  // looking like one rigid fan. The centre endpoint equals hit.x/y at impact.
  c.save();c.globalAlpha*=alpha;
  for(let j=0;j<pov_tasselCloth.length;j++){
    const q=pov_tasselCloth[j],points=[],phase=j*.77;
    const lagTime=.058+q.delay*.62;
    const old=pov_poseAt(hit,cfg,W,H,Math.max(0,age-lagTime));
    let lx=old?old.qx-p.qx:0,ly=old?old.qy-p.qy:0;
    const raw=Math.hypot(lx,ly)||1,cap=Math.min(1,94/raw);
    lx*=cap;ly*=cap;
    const lagGate=a<0?pov_smooth(pov_clamp01(-a/.040)):
      pov_smooth(pov_clamp01(a/.040));
    const lagPower=Math.min(1,raw/75);

    // Stagger the cloth ends across the fruit's surface at its contact
    // moment: the centre makes first contact exactly at the selected point.
    const rel=a-q.delay;
    const touch=rel<0?pov_smooth(pov_clamp01(1+rel/.042)):
      1-pov_smooth(pov_clamp01(rel/.078));
    const flare=a<0?.30+.70*pov_smooth(pov_clamp01(1+a/(impact*.46))):
      1+.22*Math.exp(-after*12)*Math.sin(after*35+j*.35);
    const settleStart=q.delay+.027,settleAge=Math.max(0,after-settleStart);
    const endFade=1-pov_smooth(pov_clamp01((age-(duration-.085))/.085));
    // At least two broad, naturally slowing return swings of the free ends.
    // Their phase is slightly offset strip-by-strip, so the ribbons do not
    // move as a glued bundle. Amplitude fades rather than flickering away.
    const damping=Math.exp(-settleAge*5.6)*Math.min(1,settleAge/.020)*endFade;
    const wave=Math.sin(settleAge*2*Math.PI/.128 - phase*.26)*damping;
    const trailing=a<0?lagGate:Math.min(1,after/.042);
    const endSwing=(a<0?preBend*9*Math.sin(phase+.65):
      wave*33)*(1-touch*.78);

    // Free tip follows the earlier grip movement, then attaches smoothly
    // to a local point on the fruit for its brief cloth contact.
    const freeX=socket.qx-u*n*q.length+nx*(q.fan*flare+endSwing)
      +lx*lagGate*.80;
    const freeY=socket.qy-v*n*q.length+ny*(q.fan*flare+endSwing)
      +ly*lagGate*.80+12*lagPower*(1-touch);
    const hitX=hit.x+nx*q.fan*.67+u*q.contactAlong;
    const hitY=hit.y+ny*q.fan*.67+v*q.contactAlong;
    const tipX=pov_lerp(freeX,hitX,touch);
    const tipY=pov_lerp(freeY,hitY,touch);

    // Flexible centreline: long smooth bow, then a second, smaller S-curve
    // near the free end. Root remains fixed to the real handle's cotton cap.
    const bowPre=preBend*(24+30*lagPower)*Math.sin(phase*.19+.9);
    const bowAfter=wave*(42+4*Math.sin(phase));
    const bow=(a<0?bowPre:bowAfter)*(1-touch*.63);
    const skinBow=touch*(5+1.5*Math.abs(j-2));
    const secondary=(a<0?preBend*12:wave*16)*(1-touch*.55);
    const sag=(10+11*lagPower)*trailing*(1-touch*.9);
    for(let i=0;i<=14;i++){
      const t=i/14;
      const arch=Math.sin(Math.PI*t),curl=Math.sin(2*Math.PI*t);
      const b=(bow+skinBow)*arch+secondary*curl;
      const side=b+Math.sin(phase+age*13+t*2)*1.7*arch;
      points.push({x:pov_lerp(socket.qx,tipX,t)+nx*side,
                   y:pov_lerp(socket.qy,tipY,t)+ny*side+sag*arch});
    }
    pov_ribbon(c,points,q.width,q,j,age);
  }
  c.restore();
  // Actual photographic grip is composited on top, hiding the procedural
  // seams at its cotton attachment ring.
  pov_renderPose(c,im,handle.p,alpha);
}

// The foreground uses four complete, real first-person photographic assets.
// A tiny two-sample velocity trail appears only during the fast forward stroke;
// this avoids general opacity tricks, leaving a crisp contact pose.
export function drawPOV(c,hit,art,cfg,W=390,H=660){
  if(!hit)return false;
  const m=pov_META[hit.kind],im=art?.['pov-'+hit.kind];if(!m||!im||!im.width||!im.height)return false;
  const p=pov_poseAt(hit,cfg,W,H);if(!p)return false;
  const {impact}=pov_timing(hit,cfg,m);
  pov_contactShadow(c,hit,p,impact);
  if(hit.kind==='tassel'){
    if(hit.age<impact&&hit.age>impact*.60){
      const q=pov_poseAt(hit,cfg,W,H,hit.age-.014);
      if(q&&Math.hypot(q.qx-p.qx,q.qy-p.qy)>10)
        pov_tasselDraw(c,hit,im,q,cfg,W,H,hit.age-.014,.07);
    }
    pov_tasselDraw(c,hit,im,p,cfg,W,H,hit.age,1);return true;
  }
  if(hit.kind!=='finger'&&hit.age<impact){
    for(const [lag,alpha] of [[.014,.10]]){
      const q=pov_poseAt(hit,cfg,W,H,hit.age-lag);
      if(q&&Math.hypot(q.qx-p.qx,q.qy-p.qy)>9)pov_renderPose(c,im,q,alpha);
    }
  }
  pov_renderPose(c,im,p,1);return true;
}

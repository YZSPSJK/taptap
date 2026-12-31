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
    scale:2, cross:.88, fallbackDuration:.64,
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

// 等长短节沿切线累积。中心带命中时保持一条小弧，按同一弧长反推握柄位置。
const linkCount=20,clothLength=192;
const bend=s=>.32*Math.sin(2*Math.PI*s);
let reach=0;
for(let i=0;i<linkCount;i++)reach+=Math.cos(bend((i+.5)/linkCount))*clothLength/linkCount;
const ramp=t=>pov_smooth(pov_clamp01(t));

function pov_tasselPoseAt(hit,W,H,age,m,impact,duration){
  const a=age-impact;
  // 靠右的落点让腕部更接近竖直，避免握柄没入工具栏。
  const axis=Math.acos(Math.max(.05,Math.min(.54,(250-hit.x)/(reach*m.scale))));
  const lift=ramp(age/(impact*.4)),snap=ramp(-a/.116);
  const pull=ramp((a-.044)/.225),exit=pov_easeIn(ramp((a-.255)/(duration-impact-.255)));
  const recoil=Math.max(0,a);
  const spring=Math.exp(-14*recoil)*Math.sin(42*recoil);
  const x=hit.x+reach*Math.cos(axis)+(snap*39-13*spring+pull*60)/m.scale;
  const y=hit.y+reach*Math.sin(axis)-snap*96+12*spring+pull*24;
  const angle=axis+.66*snap-.34*Math.sin(snap*Math.PI)-.24*spring+.28*Math.sin(pull*Math.PI);
  return {qx:pov_lerp(W+230,x,lift*(1-exit)),qy:pov_lerp(H+230,y,lift*(1-exit)),
          angle,axis,length:590+55*snap+35*pull,crossRatio:m.cross,m};
}

// An offscreen shoulder/camera exit is intentionally >100 logical px beyond
// the actual stage, avoiding the chopped wrist on mobile aspect ratios.
// Arm length is solved once from the hit target; distance-to-camera increases
// sprite size during preparation and withdrawal (foreshortening). 
function pov_poseAt(hit,cfg,W,H,age=hit.age) {
  const m=pov_META[hit.kind]; if(!m||age<0)return null;
  const {impact,duration}=pov_timing(hit,cfg,m);if(age>=duration)return null;
  if(hit.kind==='tassel')return pov_tasselPoseAt(hit,W,H,age,m,impact,duration);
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

// 各条带的长度、弯折方向和传播时间略有差别，避免末端排成直线。
const pov_tasselCloth=[
  {fan:-.24,length:172,width:10,delay:.023,light:'#ffd698',mid:'#c08849',dark:'#74401d'},
  {fan:.22,length:183,width:10,delay:.017,light:'#ffe3af',mid:'#c3945b',dark:'#87542b'},
  {fan:-.11,length:202,width:9,delay:.009,light:'#fff1cf',mid:'#d5b27a',dark:'#986437'},
  {fan:.10,length:210,width:9,delay:.013,light:'#ffde9e',mid:'#c9904b',dark:'#855025'},
  {fan:0,length:clothLength,width:11,delay:0,light:'#fff0cc',mid:'#dbb678',dark:'#916035'}
];

function tasselPoints(p,q,elapsed){
  let x=p.qx,y=p.qy;
  const points=[{x,y}],step=q.length/linkCount;
  const a=elapsed-q.delay;
  for(let i=0;i<linkCount;i++){
    const s=(i+.5)/linkCount;
    // 手腕先动，弯折波在约 85ms 内传到自由端。落下时先拉直，再沿桃面反弹。
    const t=a+(.085+q.delay*.4)*(1-s);
    const wind=.86*ramp(-t/.064)-3.05*ramp((-t-.067)/.096);
    const bounce=Math.max(0,a-.042*(1-s));
    const kick=-.48*Math.exp(-bounce*11)*Math.sin(bounce*(43+q.fan*17));
    const release=Math.max(0,a-.057-.098*s);
    // 回收时带根先被牵走，末端沿原方向滞留，最后才卷回。
    const follow=ramp(release/.098)*(.32+.46*s)+.52*Math.sin(release*35)*Math.exp(-release*9)
      -.98*ramp((release-.127)/.105)+.62*s*ramp((release-.177)/.096);
    const twist=q.fan*(.32+1.13*s+1.48*Math.sin(6.1*s+q.fan*7-13*a));
    const angle=p.axis+wind+kick+follow+twist+bend(s);
    x-=step*Math.cos(angle);
    y-=step*Math.sin(angle);
    points.push({x,y});
  }
  return points;
}

function pov_ribbon(c,points,w,palette,idx,time){
  const left=[],right=[];
  for(let i=0;i<points.length;i++){
    const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)];
    const [nx,ny]=pov_normal(-(b.y-a.y),b.x-a.x);
    const t=i/(points.length-1);
    // A soft folded ribbon gets thicker away from the twisted knot and
    // narrows very slightly on its free, rounded end.
    const fold=Math.sin(t*8-time*20+idx*1.7);
    const width=w*(.44+.56*ramp(t*5))*(1-.42*t*t)*(.7+.3*fold*fold);
    left.push({x:points[i].x+nx*width*.5,y:points[i].y+ny*width*.5});
    right.push({x:points[i].x-nx*width*.5,y:points[i].y-ny*width*.5});
  }
  const root=points[0],tip=points[points.length-1];
  const fill=c.createLinearGradient(root.x,root.y,tip.x||root.x+.01,tip.y||root.y+.01);
  const glint=.38+.12*Math.sin(time*21-idx);
  fill.addColorStop(0,palette.dark);fill.addColorStop(.14,palette.mid);
  fill.addColorStop(glint,palette.light);fill.addColorStop(glint+.14,palette.mid);
  fill.addColorStop(.78,palette.light);fill.addColorStop(1,palette.mid);
  c.beginPath();c.moveTo(left[0].x,left[0].y);
  for(let i=1;i<left.length;i++)c.lineTo(left[i].x,left[i].y);
  c.quadraticCurveTo(tip.x,tip.y,right[right.length-1].x,right[right.length-1].y);
  for(let i=right.length-2;i>=0;i--)c.lineTo(right[i].x,right[i].y);
  c.closePath();c.fillStyle=fill;c.fill();
  c.strokeStyle=palette.dark;c.lineWidth=.8;c.stroke();
  // 受光面和背光面随沿带传播的扭转交替，保留侧缘厚度。
  c.beginPath();c.moveTo(right[0].x,right[0].y);
  for(let i=1;i<right.length;i++)c.lineTo(right[i].x,right[i].y);
  for(let i=right.length-1;i>=0;i--){
    const shade=.24+.18*Math.sin(i*.4-time*20+idx*1.7);
    c.lineTo(pov_lerp(right[i].x,left[i].x,shade),pov_lerp(right[i].y,left[i].y,shade));
  }
  c.closePath();c.save();c.globalAlpha*=.35;c.fillStyle='#592b0f';c.fill();c.restore();
  // A fine luminous edge suggests soft woven textile instead of hard rope.
  c.beginPath();c.moveTo(left[2].x,left[2].y);
  for(let i=3;i<left.length-1;i++)c.lineTo(left[i].x,left[i].y);
  c.strokeStyle=palette.light;c.lineWidth=.75;c.stroke();
}
function pov_tasselDraw(c,hit,im,p,impact){
  // 先绘制握柄，带根扎在照片中木柄的圆孔上。
  pov_renderPose(c,im,p,1);
  const elapsed=hit.age-impact;
  const near=pov_clamp01(1-Math.abs(elapsed-.01)/.078);
  for(let j=0;j<pov_tasselCloth.length;j++){
    const q=pov_tasselCloth[j],points=tasselPoints(p,q,elapsed);
    if(near>0){
      c.save();c.globalAlpha*=near*.26;c.strokeStyle='#512208';c.lineWidth=q.width*.86;
      const start=Math.floor(linkCount*.7);
      c.beginPath();c.moveTo(points[start].x+2,points[start].y+4);
      for(let i=start+1;i<=linkCount;i++)c.lineTo(points[i].x+2,points[i].y+4);
      c.stroke();c.restore();
    }
    pov_ribbon(c,points,q.width,q,j,hit.age);
  }
  c.save();c.translate(p.qx,p.qy);c.rotate(p.angle);
  for(let i=0;i<4;i++){
    c.beginPath();c.ellipse(-i*2,0,2,7+i*.45,0,0,2*Math.PI);
    c.fillStyle=i%2?'#d79747':'#8f5629';c.fill();
  }
  c.restore();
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
    // 以桃面命中点为缩放中心，握柄与五条鞭尾同比放大，落点保持不变。
    c.save();
    c.translate(hit.x,hit.y);c.scale(m.scale,m.scale);c.translate(-hit.x,-hit.y);
    pov_tasselDraw(c,hit,im,p,impact);
    c.restore();
    return true;
  }
  if(hit.kind!=='finger'&&hit.age<impact){
    for(const [lag,alpha] of [[.014,.10]]){
      const q=pov_poseAt(hit,cfg,W,H,hit.age-lag);
      if(q&&Math.hypot(q.qx-p.qx,q.qy-p.qy)>9)pov_renderPose(c,im,q,alpha);
    }
  }
  pov_renderPose(c,im,p,1);return true;
}

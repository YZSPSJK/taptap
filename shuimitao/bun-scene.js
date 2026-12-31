import {clearLayer,createLayerCache,createMaskedLayer} from './layer-cache.js';
import {drawPOV, POV_ASSET_NAMES, contactMarkAngle} from './pov.js';
import {createFoodFX, fxInside} from './food-fx.js';
const foodFX=createFoodFX();
// Procedural Canvas artwork and spring animation. The target is an inanimate fresh peach.
const W=390,H=660,CX=112,BASE=450,ZOOM=1.25;
const PEACH_CONTOUR=[[-233, 0, 0], [-228, -34.56, 65.28], [-223, -52.48, 76.8], [-218, -63.15, 83.63], [-213, -70.83, 89.6], [-208, -77.65, 94.72], [-203, -83.2, 98.99], [-198, -87.89, 102.4], [-193, -92.16, 105.39], [-188, -96.0, 107.52], [-183, -99.84, 110.08], [-178, -102.83, 112.64], [-173, -105.81, 115.63], [-168, -108.37, 118.61], [-163, -110.93, 121.17], [-158, -113.07, 121.6], [-153, -114.77, 122.03], [-148, -116.48, 108.37], [-143, -118.19, 109.65], [-138, -119.47, 110.51], [-133, -120.32, 111.36], [-128, -121.17, 112.21], [-123, -121.6, 112.21], [-118, -122.03, 112.64], [-113, -122.03, 112.21], [-108, -122.03, 111.79], [-103, -121.6, 111.36], [-98, -120.75, 110.08], [-93, -119.89, 108.8], [-88, -118.61, 107.52], [-83, -116.91, 105.81], [-78, -115.2, 103.68], [-73, -113.07, 101.55], [-68, -110.93, 99.41], [-63, -107.95, 96.43], [-58, -104.96, 93.44], [-53, -101.55, 90.03], [-48, -97.71, 87.04], [-43, -93.01, 82.77], [-38, -87.89, 78.51], [-33, -82.77, 73.81], [-28, -77.23, 67.84], [-23, -71.68, 61.01], [-18, -60.16, 52.91], [-13, -54.19, 44.8], [-8, -47.36, 34.56], [-3, -37.97, 19.2], [1, -23.89, -12.8]];
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const smooth=t=>t*t*(3-2*t);
const PI=Math.PI;
const config={
 finger:{label:'手指',subtitle:'轻戳',sound:'poke',duration:.32,squish:1.95,k:195,d:15,shake:1.4,particles:2,color:'#e4a85c',text:'啵'},
 palm:{label:'巴掌',subtitle:'重拍',sound:'whip',duration:.37,squish:5.4,k:146,d:11,shake:3.7,particles:4,color:'#e5a14d',text:'啪'},
 ruler:{label:'戒尺',subtitle:'弹一弹',sound:'ruler',duration:.34,squish:3.7,k:270,d:15,shake:3.1,particles:3,color:'#b78a53',text:'嗒'},
 tassel:{label:'多尾鞭',subtitle:'轻甩',sound:'whip',duration:.64,squish:3.5,k:172,d:13,shake:3.1,particles:2,color:'#c4ac86',text:'嗖'}
};
const names=['finger','palm','ruler','tassel'];
const state={mode:'finger',springMode:'finger',count:0,hits:[],particles:[],s:0,sv:0,x:0,xv:0,tilt:0,tv:0,shake:0,t:0,press:null,pending:null,acc:0};
Object.assign(state,{damage:0,broken:false,recoveryTimer:0,recovered:0,recoverySaid:false,voiceBand:-1});
let audio={},lastWhip=-1;

const voiceFiles=["台妹-2026-12-31-16-39-[語氣輕柔，帶點撒嬌]欸～輕輕拍就好啦，這顆水蜜桃很軟耶！.mp3", "台妹-2026-12-31-16-39-[輕笑]哎唷，你挺會的嘛！.mp3", "台妹-2026-12-31-16-40-[慢條斯理，帶點撒嬌]慢慢來啦，別急嘛～.mp3", "台妹-2026-12-31-16-40-[語氣提醒，略帶嗔怪]欸欸，你力道有點大囉！.mp3", "台妹-2026-12-31-16-40-[誇張地吐槽]齁～你是不是想直接做果汁啦？.mp3", "台妹-2026-12-31-16-40-[又氣又好笑]你也太用力了吧，桃桃都快扁了啦！.mp3", "台妹-2026-12-31-16-40-[急忙提醒]欸，你拍得太快了啦，桃桃都快變成果醬了！.mp3", "台妹-2026-12-31-16-40-[放慢語速，溫柔提醒]慢一點嘛，這顆已經熟透了啦！.mp3", "台妹-2026-12-31-16-40-[驚訝又帶點撒嬌]哎唷，桃桃快爆汁了啦！.mp3", "台妹-2026-12-31-16-41-[安撫地]好啦好啦，先休息一下嘛！.mp3", "台妹-2026-12-31-16-41-[輕聲安撫]嗯～讓桃桃緩一緩啦。.mp3", "台妹-2026-12-31-16-41-[滿意又鼓勵]這樣就對了嘛，慢慢來呀！.mp3", "台妹-2026-12-31-16-41-[誇張哀叫]齁！桃子都被你拍爛了啦！.mp3", "台妹-2026-12-31-16-41-[無奈又好笑]哎呀，這下真的只能做果汁了！.mp3", "台妹-2026-12-31-16-41-[熱情鼓勵]來，換顆新鮮的水蜜桃，再試一次囉！.mp3"];
const damageByTool={finger:1,palm:5,ruler:7,tassel:11};
let voice=null, voicePlaying=false, lastVoice=-Infinity, queuedVoice=null;
function say(indices,force=false){
 if(!force&&voicePlaying)return false;
 if(!force&&state.t-lastVoice<5)return false;
 try{
  if(voice){voice.stop();voice.destroy?.()}
  const a=dy.createInnerAudioContext();voice=a;voicePlaying=true;
  a.src='assets/people_sound/'+voiceFiles[indices[Math.floor(Math.random()*indices.length)]-1];
  a.onEnded?.(()=>{if(voice===a){voicePlaying=false;if(queuedVoice){const next=queuedVoice;queuedVoice=null;say(next,true)}}});
  a.onError?.(()=>{if(voice===a)voicePlaying=false});
  lastVoice=state.t;a.play();return true;
 }catch(error){voicePlaying=false;console.warn('配音播放失败',error);return false}
}
function stopVoice(){queuedVoice=null;if(voice){try{voice.stop();voice.destroy?.()}catch(_){}voice=null}voicePlaying=false}
function band(d){return d<30?0:d<60?1:d<80?2:3}
const lines=[[1,2,3],[4,5,6],[8,9],[7,10]];
function damageHit(){
 const before=state.damage;state.damage=Math.min(100,before+damageByTool[state.springMode]);
 state.recoveryTimer=1;state.recovered=0;state.recoverySaid=false;
 if(state.damage===100){
  state.broken=true;state.pending=null;queuedVoice=null;
  for(let i=0;i<26;i++){const angle=Math.PI*2*i/26, speed=90+Math.random()*200;state.particles.push({x:CX,y:BASE-125,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed-100,life:.55+Math.random()*.45,max:1,r:3+Math.random()*5,col:'#ffc35b'})}
  say([13,14],true);return;
 }
 const b=band(state.damage);
 if(state.voiceBand!==b){state.voiceBand=b;if(voicePlaying)queuedVoice=lines[b];else say(lines[b],true)}
 else if(Math.random()<.3)say(lines[b]);
}

const whipClips=[{name:"whip-01",lead:.105},{name:"whip-02",lead:.075},{name:"whip-03",lead:.065}];
function nextWhip(){const n=(lastWhip+1+Math.floor(Math.random()*2))%3;lastWhip=n;return whipClips[n]}
const art={}; let artReady=null, photoLayer=null, markLayer=null, photoDirty=true;
let paintFallback,backdrop=null,backdropKey='';
function loadArt(name){
 return new Promise((resolve,reject)=>{
  const im=dy.createImage();
  const fail=()=>{clearTimeout(timer);reject(new Error('图片加载失败 '+name))};
  const timer=setTimeout(fail,5000);
  im.onload=()=>{clearTimeout(timer);resolve(im)};
  im.onerror=fail;
  im.src=typeof BUN_ART!=='undefined'?BUN_ART[name]:'assets/'+name+'.png';
 });
}
export function prepareAssets(){
 if(!artReady){
  const files=['bao','peach-broken','plate','tool-finger','tool-palm','tool-ruler','tool-tassel',...POV_ASSET_NAMES];
  artReady=Promise.all(files.map(name=>loadArt(name).catch(()=>loadArt(name))))
   .then(images=>{files.forEach((name,i)=>{art[name]=images[i]});uiKey=''})
   .catch(error=>{artReady=null;throw error});
 }
 return artReady;
}
function newLayer(){return document.createElement('canvas')}
function photoWithMarks(){
 if(!art.bao)return null;
 if(!photoLayer){photoLayer=newLayer();photoLayer.width=art.bao.width;photoLayer.height=art.bao.height;}
 if(photoDirty){
  const c=clearLayer(photoLayer);c.drawImage(art.bao,0,0,photoLayer.width,photoLayer.height);
  if(markLayer){
   c.save();c.globalCompositeOperation='source-atop';c.globalAlpha=.74;
   c.drawImage(markLayer.canvas,0,0,photoLayer.width,photoLayer.height);c.restore();
  }
  photoDirty=false;
 }
 return photoLayer;
}
// Radial viscoelastic traveling-wave field; distance-dependent arrival time,
// exponentially damped crest/trough and local compression. All mesh nodes and
// juice anchors query the same material-space field.
const waveProfile={
 finger:{speed:375,hz:10,amplitude:4.0,decay:15,range:65,dimple:3.8},
 palm:{speed:305,hz:6.8,amplitude:13.5,decay:7.2,range:210,dimple:10},
 ruler:{speed:415,hz:9.8,amplitude:9.8,decay:10.8,range:165,dimple:7},
 tassel:{speed:345,hz:8.2,amplitude:9.1,decay:8.8,range:185,dimple:6.2}
};
function warpPoint(point,hits=state.hits){
 let x=point.x,y=point.y;
 for(const hit of hits){
  const age=hit.age-hit.impact;if(age<0||age>.80)continue;
  const w=waveProfile[hit.kind],dx=point.x-hit.lx,dy=point.y-hit.ly,r=Math.hypot(dx,dy);
  const local=age-r/w.speed;
  let ripple=0;if(local>0&&local<.64){
   ripple=-w.amplitude*Math.sin(Math.PI*2*w.hz*local)*Math.exp(-local*w.decay-r/w.range)*(1-Math.exp(-42*local));
  }
  const sigma=hit.kind==='finger'?18:hit.kind==='palm'?39:28;
  const indent=-w.dimple*Math.exp(-r*r/(2*sigma*sigma))*Math.min(1,age/.042)*Math.exp(-age*13);
  const d=r>1?((ripple+indent)/r):0;
  x+=dx*d;y+=dy*d;
 }
 return {x,y};
}
function waveHits(){return state.hits.filter(h=>h.age>=h.impact&&h.age<h.impact+.8)}
function renderDoughMesh(c,img){
 const hits=waveHits(),w=256,h=235,l=-128,t=-233,iw=img.width,ih=img.height;
 if(!hits.length){c.drawImage(img,l,t,w,h);return}
 // Mobile-friendly strip mesh: the vertical row boundaries are shared.
 // Horizontal travel is sampled radially at each row center; a tiny overlap
 // hides texture seams. No per-patch clipping or expensive affine triangles.
 const geomHits=hits.filter(hit=>hit.age-hit.impact<.52);
 if(!geomHits.length)c.drawImage(img,l,t,w,h);else{
 const nx=3,ny=6,dx=w/nx,dy=h/ny;
 function rowY(y){
  let yy=y;
  for(const hit of geomHits){const a=warpPoint({x:hit.lx,y},[hit]);yy+=(a.y-y)*.48}
  return yy;
 }
 for(let j=0;j<ny;j++){
  const y0=t+j*dy,y1=t+(j+1)*dy,ym=(y0+y1)/2,dy0=rowY(y0),dy1=rowY(y1),sy=j*ih/ny,sh=ih/ny;
  for(let i=0;i<nx;i++){
   const x0=l+i*dx,x1=l+(i+1)*dx,px0=warpPoint({x:x0,y:ym},geomHits).x,px1=warpPoint({x:x1,y:ym},geomHits).x;
   const sx=i*iw/nx,sw=iw/nx,ex=i<nx-1?.66:0,ey=j<ny-1?.66:0;
   c.drawImage(img,sx,sy,Math.min(iw-sx,sw+ex*iw/w),Math.min(ih-sy,sh+ey*ih/h),px0,dy0,Math.max(.1,px1-px0+ex),Math.max(.1,dy1-dy0+ey));
  }
 }
 }
 // Moving light/shadow on the displaced surface. It is not an outline or
 // graphic ring: the narrow low-opacity bands imitate traveling curvature.
 c.save();c.beginPath();let p=warpPoint({x:PEACH_CONTOUR[0][1],y:PEACH_CONTOUR[0][0]},hits);c.moveTo(p.x,p.y);
 for(const row of PEACH_CONTOUR){p=warpPoint({x:row[1],y:row[0]},hits);c.lineTo(p.x,p.y)}
 for(let i=PEACH_CONTOUR.length-1;i>=0;i--){const row=PEACH_CONTOUR[i];p=warpPoint({x:row[2],y:row[0]},hits);c.lineTo(p.x,p.y)}c.closePath();
 for(const hit of hits){
  const age=hit.age-hit.impact,pr=waveProfile[hit.kind],r=age*pr.speed,front=r+23;
  if(front>285||r<4)continue;
  const strength=(hit.kind==='palm'?.25:hit.kind==='ruler'?.21:.12)*Math.exp(-r/pr.range);
  const g=c.createRadialGradient(hit.lx,hit.ly,0,hit.lx,hit.ly,front);
  const lo=Math.max(0,(r-27)/front),mid=Math.max(lo,(r-10)/front),hi=Math.min(.99,(r+4)/front);
  g.addColorStop(0,'rgba(255,238,200,0)');g.addColorStop(lo,'rgba(255,238,200,0)');
  g.addColorStop(mid,'rgba(72,30,9,'+strength*.68+')');g.addColorStop(hi,'rgba(255,239,214,'+strength+')');g.addColorStop(1,'rgba(255,239,214,0)');
  c.fillStyle=g;c.fill()
 }
 c.restore();
}
function sound(name,app,pan=0){try{
 if(app.playSound){app.playSound(name,pan);return}
 let a=audio[name];
 if(a){a.stop();a.seek(0)}else{a=dy.createInnerAudioContext();a.src='assets/'+name+'.mp3';a.volume=name==='drip'?.50:name==='swish'?.29:.90;audio[name]=a;}
 if('playbackRate' in a) a.playbackRate=name.startsWith('whip-')?1:.965+Math.random()*.07;a.play();
 }catch(error){console.warn("音效播放失败",name,error)}}

function stopSound(app){stopVoice();for(const a of Object.values(audio))try{a.stop()}catch(_){}app?.stopAllSound?.();app?.stopSteam?.();}
function rr(c,x,y,w,h,r){r=Math.min(r,w/2,h/2);c.beginPath();c.moveTo(x+r,y);c.lineTo(x+w-r,y);c.quadraticCurveTo(x+w,y,x+w,y+r);c.lineTo(x+w,y+h-r);c.quadraticCurveTo(x+w,y+h,x+w-r,y+h);c.lineTo(x+r,y+h);c.quadraticCurveTo(x,y+h,x,y+h-r);c.lineTo(x,y+r);c.quadraticCurveTo(x,y,x+r,y);c.closePath()}
function rounded(c,x,y,w,h,r,fill,stroke){rr(c,x,y,w,h,r);c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=1.2;c.stroke()}}
function ellipse(c,x,y,rx,ry,fill){c.beginPath();c.ellipse(x,y,rx,ry,0,0,PI*2);c.fillStyle=fill;c.fill()}
function gradient(c,x,y,r,stops){const g=c.createRadialGradient(x,y,0,x,y,r);for(const [t,k] of stops)g.addColorStop(t,k);return g}
function linear(c,x,y,x2,y2,stops){const g=c.createLinearGradient(x,y,x2,y2);for(const [t,k] of stops)g.addColorStop(t,k);return g}
function txt(c,t,x,y,size,color,font,weight='normal',align='center'){c.textAlign=align;c.textBaseline='middle';c.font=weight+' '+size+'px '+font;c.fillStyle=color;c.fillText(t,x,y)}
function line(c,x,y,x2,y2,color,w){c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.strokeStyle=color;c.lineWidth=w;c.lineCap='round';c.stroke()}
// hand silhouettes are graphic tool icons, not characters. Marks are shallow dough impressions.
function handPath(c){
 c.beginPath();c.moveTo(-19,18);c.quadraticCurveTo(-32,3,-36,-7);c.quadraticCurveTo(-38,-14,-31,-16);c.quadraticCurveTo(-26,-17,-20,-7);c.lineTo(-21,-36);c.quadraticCurveTo(-21,-45,-14,-45);c.quadraticCurveTo(-8,-45,-8,-36);c.lineTo(-6,-20);c.lineTo(-5,-48);c.quadraticCurveTo(-4,-56,3,-55);c.quadraticCurveTo(10,-55,10,-47);c.lineTo(10,-20);c.lineTo(15,-42);c.quadraticCurveTo(17,-50,24,-47);c.quadraticCurveTo(30,-44,27,-35);c.lineTo(23,-15);c.lineTo(28,-29);c.quadraticCurveTo(31,-36,36,-33);c.quadraticCurveTo(42,-29,38,-21);c.lineTo(31,9);c.quadraticCurveTo(28,25,16,30);c.lineTo(15,42);c.lineTo(-15,42);c.lineTo(-15,30);c.closePath();
}
function fingerPath(c){
 c.beginPath();c.moveTo(-16,31);c.quadraticCurveTo(-26,15,-25,5);c.quadraticCurveTo(-25,-4,-17,-2);c.lineTo(-14,3);c.lineTo(-13,-37);c.quadraticCurveTo(-13,-49,-3,-49);c.quadraticCurveTo(7,-48,7,-38);c.lineTo(7,-8);c.quadraticCurveTo(16,-15,19,-5);c.quadraticCurveTo(28,-10,29,3);c.quadraticCurveTo(36,0,35,11);c.quadraticCurveTo(32,31,18,34);c.lineTo(17,42);c.lineTo(-16,42);c.closePath();
}
function toolIcon(c,name,x,y,s=1,angle=0,impact=false){c.save();c.translate(x,y);c.rotate(angle);c.scale(s,s);
 const im=art['tool-'+name];
 if(im){const h=name==='ruler'?112:100,w=h*im.width/im.height;if(impact&&name==='finger')c.drawImage(im,-w*.88,-h*.92,w,h);else c.drawImage(im,-w/2,-h/2,w,h);c.restore();return;}
 if(name==='ruler'){
 const g=linear(c,-13,-55,15,55,[[0,'#fbca7f'],[.5,'#df9f52'],[1,'#a96432']]);rounded(c,-14,-56,28,112,4,g,'#8b572c');line(c,-9,-49,-9,48,'#ffe5a8',1.2);for(let i=0;i<12;i++)line(c,13,-49+i*8.3,(i%3===0?-2:5),-49+i*8.3,'#875025',1.6);rounded(c,-5,45,10,4,2,'#ae733c');
 }else{(name==='palm'?handPath:fingerPath)(c);c.fillStyle=linear(c,-20,-40,25,40,[[0,'#fff0d2'],[.45,'#f7c28d'],[1,'#db9361']]);c.fill();c.lineWidth=2.5;c.strokeStyle='#a86c45';c.stroke();line(c,-10,12,9,25,'#e4a16f',2);if(name==='palm'){line(c,-16,3,12,3,'#e7aa7c',2.2);line(c,0,-17,3,-9,'#e7aa7c',2);}else{rounded(c,-9,-44,12,19,6,'#fff3d8');}}
 c.restore();}
function background(c,width,height){
 const g=linear(c,0,0,0,height,[[0,'#171513'],[.4,'#30271d'],[1,'#211914']]);c.fillStyle=g;c.fillRect(0,0,width,height);
}
// 元旦装饰只在背景缓存重建时绘制，不占用打击动画的逐帧预算。
function glow(c,x,y,r,color){
 c.fillStyle=gradient(c,x,y,r,[[0,color],[1,'#ff692000']]);
 c.fillRect(x-r,y-r,2*r,2*r);
}
function firework(c,x,y,r){
 glow(c,x,y,r,'#ff822a44');
 c.save();c.globalAlpha=.8;
 for(let i=0;i<36;i++){
  const a=i*PI/18,len=r*(.65+.35*Math.sin(73*i)**2);
  const dx=Math.cos(a)*len,dy=Math.sin(a)*len;
  for(let j=0;j<3;j++){
   const t=.22+j*.27,u=t+.21-j*.06;
   line(c,x+dx*t,y+dy*t+12*t*t,x+dx*u,y+dy*u+12*u*u,i%3?'#ffd38499':'#ff927ca0',1.2-j*.2);
  }
  ellipse(c,x+dx,y+dy+12,1.3,1.3,'#ffda8f');
 }
 c.restore();
 glow(c,x,y,13,'#fff3b4da');
}
function lantern(c,x,y,s){
 c.save();c.translate(x,y);c.scale(s,s);
 glow(c,0,0,102,'#ff441576');
 line(c,0,-550,0,49,'#dc8b3f',1.8);
 const gold=linear(c,-16,0,16,0,[[0,'#ae4d18'],[.36,'#fff2a2'],[.62,'#ffc15a'],[1,'#a64511']]);
 ellipse(c,0,0,36,32,gradient(c,-6,-6,45,[[0,'#ffbd54'],[.43,'#ff5522'],[.75,'#cb1220'],[1,'#680c23']]));
 for(let i=-3;i<=3;i++){
  c.beginPath();c.moveTo(i*3,-30);c.bezierCurveTo(i*14,-22,i*14,22,i*3,30);
  c.strokeStyle='#8b0b246b';c.lineWidth=1.4;c.stroke();
 }
 for(const sign of [-1,1]){
  rounded(c,-16,sign*31-4,32,8,2,gold);
  line(c,-14,sign*31,14,sign*31,'#9c3319',1.5);
  c.beginPath();c.moveTo(-31,sign*16);c.quadraticCurveTo(0,sign*25,31,sign*16);
  c.strokeStyle='#ffda73c9';c.lineWidth=1.5;c.stroke();
 }
 ellipse(c,0,43,4,4,'#ffbd53');
 for(let i=-3;i<=3;i++)line(c,i,50,i*1.75,81-Math.abs(i),i%2?'#f5391f':'#af1425',1.8);
 rounded(c,-4,48,8,5,1,gold);
 c.restore();
}
function newYearGreeting(c){
 // 原字体是游戏用字子集，用独立笔画绘制“元旦快乐”，不依赖系统字体。
 c.save();c.translate(195,19);
 for(const sign of [-1,1]){
  line(c,sign*60,0,sign*90,0,'#ebb363',1);
  ellipse(c,sign*55,0,2,2,'#ffda82');
 }
 c.translate(-46,-9);
 const strokes=[
  [[2,1,16,1],[0,7,18,7],[6,7,5,14,1,18],[12,7,12,17,18,17,18,14]],
  [[2,0,16,0,16,13,2,13,2,0],[2,6,16,6],[0,18,18,18]],
  [[1,5,0,10],[4,0,4,18],[6,5,7,8],[8,4,16,4,16,10],[7,10,19,10],[11,0,11,10,10,14,7,18],[12,10,15,15,19,18]],
  [[16,0,3,2,2,9,18,9],[10,5,10,18,7,17],[5,12,1,17],[14,12,18,17]]
 ];
 c.strokeStyle='#ffda89';c.lineWidth=2;c.lineJoin='round';c.lineCap='round';
 for(const glyph of strokes){
  for(const p of glyph){
   c.beginPath();c.moveTo(p[0],p[1]);
   for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);
   c.stroke();
  }
  c.translate(25,0);
 }
 c.restore();
}
function sceneBackground(c){
 const g=linear(c,0,-180,0,410,[[0,'#140f29'],[.37,'#411430'],[.76,'#852338'],[1,'#c95832']]);c.fillStyle=g;c.fillRect(-W*2,-H*2,W*5,H*5);
 firework(c,83,-35,85);firework(c,309,-65,108);firework(c,418,154,73);firework(c,-43,202,68);
 glow(c,175,260,240,'#ffae5240');
 c.save();
 for(let i=0;i<90;i++){
  const x=(i*173)%610-110,y=(i*i*79)%480-85;
  if(y>-10&&y<160&&x>85&&x<305)continue;
  const r=i%7===0?4:1.2;
  c.globalAlpha=r>2?.24:.67;
  ellipse(c,x,y,r,r,r>2?'#ffcc6b':'#ffdd94');
 }
 c.restore();
 lantern(c,33,54,1.1);lantern(c,354,80,.92);
 const table=linear(c,0,410,0,H+150,[[0,'#995238'],[.23,'#653128'],[1,'#361525']]);c.fillStyle=table;c.fillRect(-W*2,410,W*5,H*4);
 for(let i=0;i<17;i++){const y=413+i*16;line(c,-W*2,y,W*2,y+1.5,i%5?'#20140c30':'#e7b88620',i%5?1.0:1.6)}
 for(let i=0;i<46;i++){
  const x=(i*137)%630-125,y=490+(i*i*37)%310;
  if(x>40&&x<295&&y<615)continue;
  c.save();c.translate(x,y);c.rotate(i*1.7);c.globalAlpha=.7;c.fillStyle=i%3?'#efb450':'#f64639';c.fillRect(-2,-4,4,8);c.restore();
 }
 const vig=gradient(c,150,330,490,[[0,'#00000000'],[.52,'#00000000'],[1,'#07050380']]);c.fillStyle=vig;c.fillRect(-W,-H,W*3,H*3);
 newYearGreeting(c);
}
function steamer(c){
 const im=art.plate;if(!im)return;
 const w=350,h=w*im.height/im.width,x=CX-w/2,y=BASE-57;
 // Plate photographic texture and grounded environmental shadow.
 ellipse(c,CX+5,y+h-3,163,23,gradient(c,CX+5,y+h-3,165,[[0,'#0a0706b8'],[.65,'#0a070655'],[1,'#0a070600']]));
 c.drawImage(im,x,y,w,h);
}
function bunPath(c){
 c.beginPath();c.moveTo(-99,-20);
 c.bezierCurveTo(-133,-54,-109,-107,-77,-132);
 c.bezierCurveTo(-61,-149,-35,-166,-17,-170);
 c.bezierCurveTo(-7,-181,9,-181,17,-171);
 c.bezierCurveTo(39,-168,61,-151,78,-132);
 c.bezierCurveTo(110,-106,130,-57,102,-22);
 c.bezierCurveTo(85,0,36,8,0,6);
 c.bezierCurveTo(-40,8,-83,0,-99,-20);c.closePath();
}
function drawPleats(c){
 // Soft carved ridges converge around a twisted crown; warm shaded grooves and glossy left lips.
 const ridge=[[-91,-94,-75,-130],[-68,-115,-59,-143],[-46,-132,-36,-156],[-23,-138,-19,-164],[8,-139,9,-164],[37,-130,34,-158],[64,-112,58,-143],[90,-89,77,-126]];
 for(const [x,y,mx,my] of ridge){c.beginPath();c.moveTo(x,y);c.bezierCurveTo(mx,my,mx*.34,-162,3,-168);c.lineWidth=6;c.strokeStyle='#b89a7045';c.stroke();c.beginPath();c.moveTo(x-2,y-3);c.bezierCurveTo(mx-3,my-3,mx*.34-2,-164,1,-170);c.lineWidth=2.8;c.strokeStyle='#fffaf1c0';c.stroke();}
 ellipse(c,0,-170,12,7,'#d3b991');ellipse(c,-1,-173,10,5,'#f9ead4');line(c,-4,-171,5,-168,'#b3936e55',1.3);
}
// 红印累积在桃皮坐标上。合成时统一限制不透明度，让反复拍打的位置仍有果皮纹理。
function stampMark(hit){
 if(!markLayer){
  markLayer=createLayerCache();
  markLayer.resize(256,235,2);
 }
 const c=markLayer.ctx;
 c.save();c.scale(2,2);c.translate(128+hit.lx,233+hit.ly);c.rotate(hit.angle);
 c.lineCap='round';
 if(hit.kind==='palm'){
  // 掌根、指腹和掌心的压力不同，指缝保留原色。
  ellipse(c,0,5,36,34,gradient(c,0,4,34,[[0,'#bc082189'],[.61,'#bd091ab3'],[.81,'#d91b237d'],[1,'#ed202000']]));
  const fingers=[[-17,12,-37,-8,13],[-17,-8,-22,-39,10],[-5,-11,-6,-49,11],[8,-10,12,-45,10],[19,-4,29,-32,8]];
  for(const [x,y,tx,ty,w] of fingers){
   line(c,x,y,tx,ty,'#fa253324',w+7);
   line(c,x,y,tx,ty,'#de0b2248',w+3);
   line(c,x,y,tx,ty,'#b000166e',w);
   line(c,x,y,tx,ty,'#98001854',w*.68);
   ellipse(c,tx,ty,w*.42,w*.42,'#a5001728');
  }
  ellipse(c,-10,14,13,13,'#a700183b');
  ellipse(c,9,16,12,12,'#a7001833');
  c.beginPath();c.moveTo(-16,-1);c.quadraticCurveTo(0,3,17,-4);
  c.strokeStyle='#ffd4a921';c.lineWidth=1.5;c.stroke();
 }else if(hit.kind==='ruler'){
  // 两侧受力较深，保留中间稍浅的长条压痕。
  const pressure=linear(c,0,-50,0,50,[[0,'#ed172000'],[.12,'#c807208c'],[.53,'#a30019bf'],[.88,'#c807208c'],[1,'#ed172000']]);
  rounded(c,-11,-50,22,100,4,pressure);
  rounded(c,-15,-49,30,98,7,'#ef14262f');
  rounded(c,-18,-51,36,102,9,'#fc273319');
  for(const side of [-1,1]){
   line(c,side*9,-42,side*9,42,'#cb001735',8);
   line(c,side*9,-40,side*9,40,'#93001569',4);
  }
 }else if(hit.kind==='tassel'){
  // 五条不同长度的印子从落点向握柄收拢，边缘比中心更淡。
  const trail=linear(c,0,-40,0,40,[[0,'#d40c191a'],[.23,'#a6001acd'],[.58,'#940014e0'],[1,'#c808191c']]);
  for(let i=0;i<5;i++){
   const x=(i-2)*10;
   c.beginPath();c.moveTo(x*1.15,-32+Math.cos(i*2)*7);
   c.bezierCurveTo(x-5,-11,x*.7+6,12,x*.56,31+Math.sin(i*3.5)*8);
   c.strokeStyle='#fb28332b';c.lineWidth=11;c.stroke();
   c.strokeStyle='#d0042059';c.lineWidth=6.5;c.stroke();
   c.strokeStyle=trail;c.lineWidth=3.6;c.stroke();
  }
 }
 c.restore();photoDirty=true;
}
function fxStage(){return {cx:CX+state.x,base:BASE,s:state.s,tilt:state.tilt,hits:state.hits,zoom:ZOOM,warp:warpPoint,plateFloor:edge=>BASE+15+Math.min(9,Math.abs(edge.x-CX)*.055)};}
function renderBun(c,stage){
 const S=state.s,sx=1/Math.max(.59,1+S),sy=1+S;
 c.save();c.translate(CX+state.x,BASE);c.rotate(state.tilt);c.scale(sx*ZOOM,sy*ZOOM);
 if(state.broken&&art['peach-broken']){c.drawImage(art['peach-broken'],-128,-200,256,200);c.restore();return}
 if(art.bao){
  const layer=photoWithMarks();renderDoughMesh(c,layer);
  for(const hit of state.hits){const t=hit.age-hit.impact;if(t<0||t>.27)continue;const q=Math.sin(Math.PI*Math.min(1,t/.27));const r=hit.kind==='finger'?18:hit.kind==='palm'?40:25;
   c.save();c.globalAlpha=q;const shade=gradient(c,hit.lx,hit.ly,r,[[0,'#7650353b'],[.45,'#97704a22'],[1,'#97704a00']]);ellipse(c,hit.lx,hit.ly,r,r*.69,shade);c.strokeStyle='#fff9e23f';c.lineWidth=1.4;c.beginPath();c.ellipse(hit.lx,hit.ly+1,r*.66,r*.43,0,.15*PI,.85*PI);c.stroke();c.restore();}
  foodFX.renderOnBun(c,stage,layer);c.restore();return;
 }
 bunPath(c);
 c.fillStyle=linear(c,-49,-163,62,5,[[0,'#fffdf6'],[.22,'#fff6e2'],[.54,'#f2e0c3'],[.83,'#daba8c'],[1,'#c8a276']]);c.fill();
 paintFallback(c,-160,-260,c=>{
 c.fillStyle=gradient(c,-48,-117,155,[[0,'#fffef4d9'],[.42,'#ffffff40'],[1,'#fff3dc00']]);c.fillRect(-145,-185,290,200);
 c.fillStyle=gradient(c,86,-16,100,[[0,'#a66b4233'],[.65,'#a66b4212'],[1,'#a66b4200']]);c.fillRect(-145,-185,290,200);
 drawPleats(c);
 for(let i=0;i<83;i++){const x=(i*61.417)%222-111,y=(i*37.283)%155-149;ellipse(c,x,y,.33+(i%4)*.16,.46,'#ba9b6e30')}
 // Retained impressions are clipped to the dough, and follow squash/stretch.
 if(markLayer)c.drawImage(markLayer.canvas,-128,-233,256,235);
 for(const hit of state.hits){
   const t=hit.age-hit.impact;if(t<0||t>.32)continue;const q=Math.max(0,Math.sin(PI*(t/.32)));
   let rad=hit.kind==='finger'?25:hit.kind==='palm'?55:34;const g=gradient(c,hit.lx,hit.ly,rad,[[0,'#9b734c'+Math.round(q*48).toString(16).padStart(2,'0')],[.7,'#d0aa710e'],[1,'#d0aa7100']]);ellipse(c,hit.lx,hit.ly,rad,rad*.86,g);
   if(hit.kind==='finger'){c.save();c.globalAlpha=q*.55;c.strokeStyle='#b99260';c.lineWidth=1.6;c.beginPath();c.ellipse(hit.lx,hit.ly,12+q*9,9+q*6,0,PI*1.06,PI*1.92);c.stroke();c.strokeStyle='#fff9e8';c.beginPath();c.ellipse(hit.lx,hit.ly+1,13+q*10,9+q*6,0,.10*PI,.9*PI);c.stroke();c.restore()}
 }
 foodFX.renderOnBun(c,stage);
 },bunPath);bunPath(c);c.lineWidth=1.6;c.strokeStyle='#aa85503b';c.stroke();
 c.restore();
}
function reset(){stopVoice();state.damage=0;state.broken=false;state.recoveryTimer=0;state.recovered=0;state.recoverySaid=false;state.voiceBand=-1;state.count=0;state.springMode=state.mode;if(markLayer)clearLayer(markLayer.canvas);photoDirty=true;state.hits=[];state.pending=null;state.particles=[];state.s=state.sv=state.x=state.xv=state.tilt=state.tv=state.shake=state.acc=0;foodFX.reset();}
function materialPoint(x,y){
 const dx=x-CX-state.x,dy=y-BASE,cos=Math.cos(state.tilt),sin=Math.sin(state.tilt),sx=1/Math.max(.59,1+state.s),sy=1+state.s;
 return {lx:(dx*cos+dy*sin)/(sx*ZOOM),ly:(-dx*sin+dy*cos)/(sy*ZOOM)};
}
function surfacePoint(lx,ly){
 const cos=Math.cos(state.tilt),sin=Math.sin(state.tilt),sx=1/Math.max(.59,1+state.s),sy=1+state.s;
 const p=warpPoint({x:lx,y:ly});return {x:CX+state.x+ZOOM*(cos*p.x*sx-sin*p.y*sy),y:BASE+ZOOM*(sin*p.x*sx+cos*p.y*sy)};
}
function trackTarget(h){const p=surfacePoint(h.lx,h.ly);h.x=p.x;h.y=p.y;}
function activeArm(){for(let i=state.hits.length-1;i>=0;i--){const h=state.hits[i];if(h.age<config[h.kind].duration)return h;}return null;}
function startHit(h,app){
 h.age=0;h.applied=false;trackTarget(h);h.angle=contactMarkAngle(h,W,H);state.hits.push(h);
 if(config[h.kind].sound==='whip'){
  const clip=nextWhip();
  h.whipClip=clip.name;
  h.audioAt=Math.max(0,h.impact-clip.lead);
  scheduleWhipSound(app,h);
 }else if(h.kind!=='finger')sound('swish',app,clamp((h.x-W/2)/(W/2),-.7,.7));
}
function scheduleWhipSound(app,h){if(h.whipClip&&!h.audioPlayed&&h.age>=h.audioAt){h.audioPlayed=true;sound(h.whipClip,app,clamp((h.x-W/2)/(W/2),-.7,.7))}}
function schedule(name,x,y,app){
 // quiet idle: no artificial steam hiss.
 const local=materialPoint(x,y);
 const hit={kind:name,x,y,age:0,impact:name==='finger'?.078:name==='palm'?.105:name==='tassel'?.24:.092,applied:false,lx:clamp(local.lx,-119,119),ly:clamp(local.ly,-218,-5),angle:0};
 // One physical arm is visible. At most one intentional next tap is buffered,
 // so rapid input never spawns detached or overlapping tools.
 if(name!=='finger')foodFX.prepareLayers();
 if(activeArm()){if(!state.pending)state.pending=hit;return}
 startHit(hit,app);
}
function applyImpact(app,h){
 const cfg=config[h.kind];h.angle=contactMarkAngle(h,W,H)-state.tilt;h.applied=true;state.count++;state.springMode=h.kind;state.sv-=cfg.squish*.43;state.xv+=((h.x-CX)/110)*95*(h.kind==='finger'?.25:h.kind==='palm'?1:.65);state.tv+=((h.x-CX)/110)*(h.kind==='finger'?.6:h.kind==='palm'?2.6:1.8);state.shake=Math.max(state.shake,cfg.shake);
 if(h.kind!=='finger')stampMark(h);
 damageHit();
 for(let i=0;i<(h.kind==='finger'?0:Math.min(2,cfg.particles));i++){const a=(i/cfg.particles)*PI*2+state.count*.7,sp=(h.kind==='finger'?40:100)+(i%5)*20;state.particles.push({x:h.x,y:h.y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp-38,life:.25+(i%5)*.065,max:.58,r:1.5+(i%4)*1.1,col:'#ffe3b1'})}
 const pan=clamp((h.x-W/2)/(W/2),-.75,.75);
 if(!h.whipClip)sound(cfg.sound,app,pan);
 app.vibrate(h.kind);
 foodFX.impact(h);
 
}
function advance(app,dt){
 state.t+=dt;
 if(!state.broken&&state.damage>0){
  state.recoveryTimer-=dt;
  while(state.recoveryTimer<=0&&state.damage>0){
   const amount=Math.min(state.damage,5+Math.floor(Math.random()*6));state.damage-=amount;state.recovered+=amount;state.recoveryTimer+=1;
   if(state.recovered>=15&&!state.recoverySaid){state.recoverySaid=true;if(voicePlaying)queuedVoice=[11,12];else say([11,12],true)}
  }
 }
 state.acc+=Math.min(.10,dt);const cfg=config[state.springMode];
 while(state.acc>=1/120){const d=1/120;state.acc-=d;state.sv+=(-cfg.k*state.s-cfg.d*state.sv)*d;state.s=clamp(state.s+state.sv*d,-.39,.26);state.xv+=(-120*state.x-15*state.xv)*d;state.x+=state.xv*d;state.tv+=(-155*state.tilt-14*state.tv)*d;state.tilt=clamp(state.tilt+state.tv*d,-.17,.17);}
 state.shake*=Math.exp(-dt*19);
 for(const h of state.hits){trackTarget(h);h.age+=dt;scheduleWhipSound(app,h);if(!h.applied&&h.age>=h.impact)applyImpact(app,h)}
 if(!state.broken&&!activeArm()&&state.pending){const pending=state.pending;state.pending=null;startHit(pending,app)}
 for(const landed of foodFX.update(dt,fxStage()))sound('drip',app,clamp((landed.x-W/2)/(W/2),-.7,.7));
 state.hits=state.hits.filter(h=>h.age<h.impact+.81);
 for(const p of state.particles){p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=200*dt;p.vx*=Math.exp(-dt*2.5)}
 state.particles=state.particles.filter(p=>p.life>0);
 const moving=state.hits.length||state.particles.length||Math.abs(state.s)>0.001||Math.abs(state.sv)>0.01||Math.abs(state.x)>0.1||Math.abs(state.xv)>.3||Math.abs(state.tilt)>.001||Math.abs(state.tv)>.005||state.shake>.1;
 if(!moving){state.s=state.sv=state.x=state.xv=state.tilt=state.tv=state.shake=state.acc=0}
 return !!(moving||state.pending||foodFX.active()||foodFX.settling()||(!state.broken&&state.damage>0));
}
function fastMotion(){return !!(foodFX.active()||state.pending||state.hits.length||state.particles.length||Math.abs(state.s)>.004||Math.abs(state.sv)>.02||Math.abs(state.x)>.12||Math.abs(state.xv)>.5||Math.abs(state.tilt)>.002||Math.abs(state.tv)>.01||state.shake>.2);}
function effects(c,font){
 for(const p of state.particles){c.save();c.globalAlpha=clamp(p.life/.3,0,1)*.55;ellipse(c,p.x,p.y,p.r*.75,p.r*.55,p.col);c.restore();}
}
const rail={x:297,w:78,h:70,ys:[190,268,346,424]};
function hitbox(x,y,b){return x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h}
function drawUI(c,font){
 txt(c,'拍拍水蜜桃',195,70,31,'#f4dec2',font,'bold');
 txt(c,'鲜果 · ASMR',195,107,13,'#b9936e',font);
 rounded(c,133,130,124,31,15,'#100e0ba0','#96704c55');txt(c,'已拍 '+state.count+' 次',195,145,13,'#edc99f',font,'bold');
 for(let i=0;i<names.length;i++){const n=names[i],y=rail.ys[i],active=state.mode===n;
  rounded(c,rail.x,y+3,rail.w,rail.h,15,'#130e0b55');rounded(c,rail.x,y,rail.w,rail.h,15,active?'#684c30':'#241a14',active?'#f0bb75':'#9d765236');
  if(active){ellipse(c,rail.x+rail.w-11,y+11,4,4,'#c58b4e')}
  if(n==='tassel')toolIcon(c,n,rail.x+rail.w/2,y+23,.52,-.32);
  else toolIcon(c,n,rail.x+rail.w/2,y+24,n==='ruler'?.35:.39,n==='ruler'?-.46:.05);
  txt(c,config[n].label,rail.x+rail.w/2,y+54,14,active?'#f7d7a7':'#c0a183',font,'bold');
 }
 rounded(c,rail.x,507,rail.w,43,12,'#2b2119','#92735475');txt(c,'换一个',rail.x+39,529,14,'#dcc2a1',font,'bold');
 // minimal one-line affordance
 txt(c,'点按水蜜桃 · '+config[state.mode].subtitle,162,578,15,'#e9cb9f',font,'bold');
 
}
let uiCache=null,uiKey='';
function paintUI(c,font){
 const key=[state.mode,state.count,font].join('|');
 if(!uiCache){uiCache=newLayer();uiCache.width=585;uiCache.height=990;}
 if(uiKey!==key){const u=clearLayer(uiCache);u.scale(1.5,1.5);drawUI(u,font);uiKey=key;}
 c.drawImage(uiCache,0,0,W,H);
}
function drawStage(c,font){
 const dx=Math.sin(state.t*126)*state.shake,dy=Math.cos(state.t*143)*state.shake*.4,stage=fxStage();
 c.save();c.translate(dx,dy);
 // Fresh fruit has no cooking steam.
 steamer(c);
 ellipse(c,CX+state.x+4,BASE+4,103,19,gradient(c,CX+state.x+4,BASE+4,103,[[0,'#23150b80'],[.55,'#36201632'],[1,'#36201600']]));
 ellipse(c,CX+state.x,BASE+1,47,9,gradient(c,CX+state.x,BASE+1,47,[[0,'#281a13a8'],[1,'#281a1300']]));
 renderBun(c,stage);foodFX.renderDrips(c,stage);effects(c,font);c.restore();
 // Foreground first-person view: hand/wrist emerges from camera edges,
 // follows material target including current shake, and never covers the UI.
 const h=activeArm();if(h)drawPOV(c,{...h,x:h.x+dx,y:h.y+dy},art,config[h.kind],W,H);
 paintUI(c,font);
 if(state.broken){rounded(c,55,237,250,100,18,'#321811e8','#f0bb75');txt(c,'桃子烂了！',180,263,22,'#fff0d4',font,'bold');rounded(c,100,281,160,42,14,'#b75335','#ffd497');txt(c,'再玩一局',180,302,17,'#fff0d4',font,'bold');}
}
export function createBunScene(mode){
 let app=null,layout=null,press=null;
 function relayout(){if(!app?.box){layout=null;return}const b=app.box,k=Math.min((b.right-b.left)/W,(b.bottom-b.top)/H);layout={k,x:(b.left+b.right-W*k)/2,y:(b.top+b.bottom-H*k)/2};}
 function local(p){return{x:(p.x-layout.x)/layout.k,y:(p.y-layout.y)/layout.k}}
 function action(q){
  if(state.broken)return hitbox(q.x,q.y,{x:100,y:281,w:160,h:42})?'replay':null;
  for(let i=0;i<names.length;i++)if(hitbox(q.x,q.y,{x:rail.x,y:rail.ys[i],w:rail.w,h:rail.h}))return names[i];
  if(hitbox(q.x,q.y,{x:rail.x,y:507,w:rail.w,h:43}))return 'reset';
  const {lx,ly}=materialPoint(q.x,q.y);
  if(ly>-219&&fxInside(lx,ly,2))return 'hit';
  return null
 }
 let failed=false,fadeTimer=null;
 function cancelPress(){
  clearTimeout(fadeTimer);fadeTimer=null;
  press=null;state.pending=null;state.hits=state.hits.filter(h=>h.applied);stopSound(app);
 }
 function load(){
  press=null;failed=false;
  prepareAssets().then(()=>{
   if(!app)return;
   app.invalidate();
  }).catch(error=>{
   console.warn('Photo assets unavailable',error);
   if(!app)return;
   failed=true;app.invalidate();
  });
 }
 return {
  mount(host){
   app=host;relayout();
   if(!paintFallback)paintFallback=createMaskedLayer(320,290);
   load();
  },
  isReady(){return !!layout},
  onLayout(){press=null;uiKey='';relayout();app.invalidate()},
  cancelPress,
  unmount(){cancelPress();app=null},
  update(dt){
   const moving=advance(app,dt);
   // 水渍缓慢变淡时只需间歇刷新，静止后完全停止绘制。
   if(!moving&&foodFX.fading()&&fadeTimer===null){
    fadeTimer=setTimeout(()=>{fadeTimer=null;app?.invalidate()},500);
   }
   return moving;
  },
  needsFastFrame(){return fastMotion()},
  onPointer(type,p,e){
  if(!layout||!app)return;
  if(failed){if(type==='pointerup'&&app.isPointInteractive(p)){load();app.invalidate()}return}
  const q=local(p);
  if(type==='pointerdown'){if(!app.isPointInteractive(p))return;const a=action(q);if(a)press={id:e.pointerId,x:q.x,y:q.y,time:e.timeStamp,a,moved:false};return}
  if(!press||press.id!==e.pointerId)return;
  if(type==='pointermove'&&Math.hypot(q.x-press.x,q.y-press.y)>11)press.moved=true;
  if(type==='pointercancel'){press=null;return}
  if(type==='pointerup'){const a=press.a,ok=!press.moved&&Math.hypot(q.x-press.x,q.y-press.y)<13&&e.timeStamp-press.time<=700&&app.isPointInteractive(p);press=null;
   if(ok&&action(q)===a){if(a==='replay'){reset();stopSound(app);say([15],true)}else if(a==='reset'){reset();stopSound(app)}else if(a==='hit'){schedule(state.mode,q.x,q.y,app)}else state.mode=a;app.invalidate()}
  }
 },render(c){
  c.setTransform(1,0,0,1,0,0);if(!layout){background(c,app.canvas.width,app.canvas.height);return}
  const key=[app.canvas.width,app.canvas.height,layout.x,layout.y,layout.k].join(',');
  if(key!==backdropKey){if(!backdrop)backdrop=newLayer();backdrop.width=app.canvas.width;backdrop.height=app.canvas.height;const b=backdrop.getContext('2d');app.applyDesignTransform(b);b.save();b.translate(layout.x,layout.y);b.scale(layout.k,layout.k);sceneBackground(b);b.restore();backdropKey=key;}
  c.drawImage(backdrop,0,0);app.applyDesignTransform(c);c.save();c.translate(layout.x,layout.y);c.scale(layout.k,layout.k);drawStage(c,app.font);
  if(failed){
   rounded(c,64,296,262,68,15,'#241a14','#f0bb75');
   txt(c,'加载失败 · 点按重试',195,330,20,'#f7d7a7',app.font,'bold');
  }
  c.restore()
 }}
}

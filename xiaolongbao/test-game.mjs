import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const source=fs.readFileSync(new URL('./dist/index.html',import.meta.url),'utf8').match(/<script>([\s\S]*)<\/script>/)[1];
const grad={addColorStop(){}};const alpha=new Uint8ClampedArray(360*360*4);for(let i=3;i<alpha.length;i+=4)alpha[i]=255;
const context2d=new Proxy({createLinearGradient:()=>grad,createRadialGradient:()=>grad,getImageData:()=>({data:alpha})},{get:(o,k)=>o[k]??(()=>{})});
const elements=new Map();function node(id){if(!elements.has(id))elements.set(id,{style:{},hidden:false,textContent:'',innerHTML:'',querySelector:()=>node(id+'span'),addEventListener(){},setAttribute(){},getContext(){return context2d},getBoundingClientRect(){return {width:390,height:844,left:0,top:0}}});return elements.get(id)}
class A{play(){return Promise.resolve()}pause(){}};class Img{set src(x){this.onload?.()}};const ctx=vm.createContext({console,Math,document:{querySelector:()=>node('canvas'),querySelectorAll:()=>[],getElementById:node,createElement:()=>node('bg')},window:{addEventListener(){}},Audio:A,Image:Img,navigator:{vibrate(){}},devicePixelRatio:2,setTimeout(){},requestAnimationFrame(){}});
vm.runInContext(source,ctx);const run=s=>vm.runInContext(s,ctx),state=()=>ctx.window.gameState(),advance=s=>run('for(let i=0;i<'+Math.ceil(s*120)+';i++) update(1/120)');
function hit(kind,u=.5,v=.40,seconds=.45){run('setTool('+JSON.stringify(kind)+');{const p=warp('+u+','+v+');tap({clientX: p.x*scale+ox,clientY:p.y*scale+oy})}');advance(seconds)}
assert.equal(state().opened,false);hit('sip');assert.equal(state().soup,100);hit('poke');assert.equal(state().holes.length,0);
hit('sticks',.50,.40);assert.equal(state().opened,true);assert.equal(state().holes.length,1);assert(Math.abs(state().holes[0].u-.50)<.001);assert(Math.abs(state().holes[0].v-.40)<.001);
hit('sip',.8,.60);assert.equal(state().drunk,0);
hit('sip',.50,.40);assert(state().drunk>=9.9);assert(state().pressure>0);
for(let i=0;i<10 &&state().state==='play';i++){advance(.48);hit('sip',.5,.4)}
assert.equal(state().state,'win');assert(state().drunk>=90);assert(state().lost<=10.01);
run('reset()');hit('sticks',.5,.3);for(let i=0;i<10&&state().state==='play';i++)hit('sip',.5,.3,.32);assert.equal(state().state,'lose');assert.equal(run('ending.reason'),'burst');assert(run('bubbleBurst')>0);
run('reset()');hit('sticks',.5,.4);hit('sticks',.52,.41);assert.equal(state().holes.length,1);hit('sticks',.7,.7);assert.equal(state().holes.length,2);advance(20.1);assert.equal(state().state,'lose');
run('reset()');assert.equal(state().soup,100);assert.equal(state().holes.length,0);assert.equal(state().pressure,0);assert.equal(state().time,20);assert.equal(state().opened,false);assert.equal(state().drunk,0);console.log('PASS: no sipping before puncture, no puncture by finger, UV mapping, location gating, success, pressure burst, enlargement/multiple holes, failure and full reset');

assert(!fs.readFileSync(new URL('./dist/index.html',import.meta.url),'utf8').includes('id="soup"'));

const { createRound, interact, LEAK_RESERVE, releaseSuction, tick } = await import('./douyin/play/round.js');
const conserve = round => assert(Math.abs(round.soup + round.drunk + round.lost - 100) < 1e-6);

let round = createRound();
tick(round, 30);
assert.equal(round.seconds, 0);
assert.equal(interact(round, 'sip', .5, .4).type, 'closed');
assert.equal(interact(round, 'poke', .5, .4).type, 'poke');
assert.equal(round.soup, 100);
assert.equal(interact(round, 'sticks', .38, .31).first, true);
assert.equal(interact(round, 'sip', .5, .4).type, 'miss');
assert.equal(interact(round, 'sip', .38, .31).type, 'sip');
tick(round, 1.5);
assert.equal(round.drunk, 20);
assert.equal(round.seconds, 1.5);
releaseSuction(round);
tick(round, 25);
assert.equal(round.drunk, 20);
assert.equal(round.seconds, 26.5);
assert.equal(round.finished, false);
for (let i = 2; i <= 5; i++) {
  interact(round, 'sip', .38, .31);
  assert.equal(round.finished, i === 5);
  tick(round, .6);
  releaseSuction(round);
  conserve(round);
}
assert.equal(round.finished, true);
assert.equal(round.soup, 0);
assert.equal(round.suction, null);
const finishTime = round.seconds;
assert(finishTime < 30);
tick(round, 60);
assert.equal(round.seconds, finishTime);
conserve(round);

round = createRound();
const first = interact(round, 'sticks', .5, .71).hole;
interact(round, 'sticks', .51, .72);
assert.equal(round.holes.length, 1);
interact(round, 'sticks', .7, .72);
assert.equal(round.holes.length, 2);
interact(round, 'sip', .5, .71);
assert.equal(round.suction, first);
tick(round, 1);
assert.equal(round.drunk, 20);
assert(round.lost > 0);
releaseSuction(round);
tick(round, 3600);
assert.equal(round.finished, false);
assert.equal(round.soup, LEAK_RESERVE);
interact(round, 'sip', .5, .71);
tick(round, 1);
assert.equal(round.finished, true);
assert.equal(round.drunk, 20 + LEAK_RESERVE);
conserve(round);
console.log('PASS: 无时限、空嘬、每次只喝一口、实际用时、多个孔位、漏汤保护和汤量守恒');

const { createWrapper } = await import('./douyin/play/wrapper.js');
globalThis.document = ctx.document;
const wrapper = createWrapper(context2d, {});
for (const soup of [100, 30]) {
  const testRound = { ...createRound(), soup };
  for (const [u,v] of [[.24,.5],[.78,.5],[.5,.26],[.5,.75],[.33,.36],[.65,.34],[.33,.71],[.77,.72]]) {
    wrapper.sync(testRound, null);
    const center = wrapper.warp(.5, .5);
    const p = wrapper.warp(u, v);
    const hit = wrapper.hit(p.x, p.y, 'sip');
    assert(hit);
    const action = { kind:'sip', ...hit, contact:.13, age:.13 };
    wrapper.sync(testRound, action);
    const displacement = () => {
      const q = wrapper.warp(u, v);
      const dx = p.x - center.x, dy = p.y - center.y;
      assert(Math.abs((q.x-p.x)*dy-(q.y-p.y)*dx) < 1e-6);
      return ((q.x-p.x)*dx+(q.y-p.y)*dy)/Math.hypot(dx,dy);
    };
    assert(displacement() > 43);
    action.age += 10;
    assert(displacement() > 43);
    wrapper.release();
    action.age += .13;
    assert(displacement() < 0);
    action.age += .3;
    assert(Math.abs(displacement()) < 2);
  }
}
const pierced = createRound();
interact(pierced, 'sticks', .66, .55);
wrapper.sync(pierced, null);
const nearHole = wrapper.warp(.63, .49);
const target = wrapper.hit(nearHole.x, nearHole.y, 'sip');
assert.equal(target.wet, true);
assert.equal(target.u, .66);
assert(Math.abs(target.angle - Math.atan2(.13, .01)) < 1e-6);
const face = wrapper.warp(.5, .5);
const finger = {kind:'poke', u:.5, v:.5, age:.3, contact:.1, dwell:.22};
wrapper.sync(pierced, finger);
assert(wrapper.warp(.5, .5).y > face.y + 25);
finger.age = .43;
assert(wrapper.warp(.5, .5).y < face.y);
wrapper.dispose();
delete globalThis.document;
console.log('PASS: 满汤和瘪包的八方向拉扯、空嘬保持、松开阻尼回弹');

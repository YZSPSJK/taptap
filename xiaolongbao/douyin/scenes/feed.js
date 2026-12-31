import { clamp, drawBurst, drawDrops, drawSteamer, label, oval, rand, roundBox } from '../kitchen.js';
import { createRound, interact, LEAK_RESERVE, releaseSuction, tick } from '../play/round.js';
import { createWrapper } from '../play/wrapper.js';
import { createAudio, LINES } from '../play/voice.js';
import { drawToolIcon } from '../play/tool-icons.js';

const TOOLS = [
  { id: 'poke', x: 14 },
  { id: 'sip', x: 139 },
  { id: 'sticks', x: 264 }
];
const TOOL_WIDTH = 112;
const TOOL_Y = 472;
const TOOL_HEIGHT = 90;
const NARRATION_GAP = 5.5;
const EXPRESSIONS = { 2: 2, 4: 1, 7: 1, 8: 3, 12: 3, 15: 3 };

export function createScene(ctx, app) {
  const wrapper = createWrapper(ctx, app.kitchen);
  const audio = createAudio();
  let round = createRound();
  let selected = 'poke', action = null;
  let clock = 0, spokenAt = -Infinity, speech = 0;
  let spoken = new Set(), speechCount = 0;
  let endingAge = Infinity;
  let drops = [], steam = [], puddles = [], burst = null;
  let steamClock = 0, steamSide = false, leakClock = 0, lastDrip = -Infinity, sipCount = 0, shake = 0;
  wrapper.sync(round, action);

  function speak(id) {
    if (speech || speechCount >= 3 || spoken.has(id) || clock - spokenAt < NARRATION_GAP) return;
    spoken.add(id);
    speechCount++;
    spokenAt = clock;
    speech = id;
    audio.speak(id, () => { if (speech === id) speech = 0; });
  }

  function emit(point, mode, count) {
    for (let i = 0; i < count && drops.length < 78; i++) {
      const speed = mode === 'sip' ? rand(90, 145) : 0;
      drops.push({
        x: point.x, y: point.y,
        vx: mode === 'burst' ? rand(-220, 220) : rand(-12, 12) + (speed ? Math.sin(action.angle) * speed : 0),
        vy: mode === 'burst' ? rand(-260, -75) : speed ? -Math.cos(action.angle) * speed : rand(30, 55),
        r: rand(1.4, mode === 'burst' ? 5.4 : 3.2), life: mode === 'sip' ? .32 : rand(.65, 1.2), mode
      });
    }
  }

  function puff(x, y, background, count = 1) {
    for (let i = 0; i < count && steam.length < 32; i++) {
      steam.push({
        x: x + rand(-9, 9), y, vx: rand(-12, 15), vy: rand(-58, -36),
        width: background ? rand(23, 45) : rand(12, 22), age: 0,
        duration: background ? rand(1.35, 2.3) : rand(.55, .95), background
      });
    }
  }

  function punch(point, duration, radius) {
    burst = { ...point, age: 0, duration, radius };
  }

  function stopSuction() {
    releaseSuction(round);
    wrapper.release();
  }

  function complete(point) {
    endingAge = 0;
    stopSuction();
    punch(point, .52, 53);
    puff(point.x, point.y, false, 3);
    audio.effect('bubble', .29);
    if (round.lost < .15) speak(12);
    else speak(8);
    app.vibrate();
  }

  function sip(point) {
    audio.stopSipping();
    audio.effect(sipCount++ % 2 === 0 ? 'sip' : 'sip2', .63);
    emit(point, 'sip', 4);
  }

  function impact() {
    action.done = true;
    const event = interact(round, action.kind, action.u, action.v);
    if (!event) return;
    const point = event.hole ? wrapper.warp(event.hole.u, event.hole.v) : wrapper.warp(action.u, action.v);
    switch (event.type) {
      case 'pierce':
        wrapper.markDirty();
        punch(point, .37, event.first ? 62 : 36);
        emit(point, 'burst', event.first ? 18 : 8);
        puff(point.x, point.y, false, 3);
        shake = event.first ? 3.5 : 2;
        audio.effect('swish', .25);
        audio.effect('pop', .52);
        if (event.first) {
          if (speech === 2) {
            audio.stopVoice();
            speech = 0;
          }
          speak(4);
        }
        app.vibrate();
        break;
      case 'poke':
        audio.effect('press', .78);
        break;
      case 'closed':
        audio.effect('sip-air', .72);
        speak(2);
        break;
      case 'miss':
        audio.effect('sip-air', .65);
        speak(7);
        break;
      case 'sip':
        sip(point);
        if (round.finished) complete(point);
        else app.vibrate();
        break;
    }
  }

  function reset() {
    round = createRound();
    selected = 'poke';
    action = burst = null;
    drops = []; puddles = [];
    leakClock = sipCount = shake = 0;
    lastDrip = -Infinity;
    endingAge = Infinity;
    spoken = new Set();
    speechCount = 0;
    speak(15);
    wrapper.sync(round, action);
  }

  function tap(x, y) {
    if (round.finished) {
      if (endingAge >= .38 && x >= 30 && x <= 360 && y >= 467 && y <= 558) reset();
      return;
    }
    if (y >= TOOL_Y && y <= TOOL_Y + TOOL_HEIGHT) {
      const tool = TOOLS.find(item => x >= item.x && x <= item.x + TOOL_WIDTH);
      if (tool) {
        if (action?.kind === 'sip') stopSuction();
        selected = tool.id;
      }
      return;
    }
    if (action?.kind === 'sip') {
      if (action.releaseAge == null) {
        if (!action.wet) {
          stopSuction();
          return;
        }
        // 连续点中洞口时，先结清还在靠近面皮的上一口。
        if (!action.done) impact();
        if (round.finished) return;
      }
    } else if (action && action.age < action.duration) {
      return;
    }
    const hit = wrapper.hit(x, y, selected);
    if (!hit) return;
    if (round.suction) stopSuction();
    action = {
      kind: selected, ...hit, age: 0, done: false,
      contact: selected === 'sip' ? .13 : selected === 'sticks' ? .11 : .10,
      dwell: selected === 'poke' ? .22 : 0,
      duration: selected === 'sip' ? .44 : .34
    };
    wrapper.sync(round, action);
  }

  function update(dt, elapsed) {
    clock += dt;
    if (speech && clock - spokenAt >= 6) speech = 0;
    shake *= Math.pow(.003, dt);
    if (burst && (burst.age += dt) >= burst.duration) burst = null;
    steamClock += dt;
    if (steamClock >= .38) {
      steamClock = 0;
      steamSide = !steamSide;
      puff(steamSide ? rand(82, 106) : rand(284, 307), rand(333, 352), true);
    }
    if (!round.finished) {
      tick(round, elapsed);
      if (round.holes.length) {
        leakClock += dt;
        if (leakClock >= .29) {
          leakClock = 0;
          for (const hole of round.holes) {
            const point = wrapper.warp(hole.u, hole.v);
            if (hole === round.suction) continue;
            if (round.soup > LEAK_RESERVE) emit(point, 'drip', hole.rate > 1.1 ? 2 : 1);
            puff(point.x, point.y, false);
          }
        }
      }
    } else endingAge += dt;

    if (action) {
      action.age += dt;
      if (!action.done && action.releaseAge == null && action.age >= action.contact) impact();
      if (round.suction && action.age >= action.contact + .32) stopSuction();
      const finished = action.kind === 'sip'
        ? action.releaseAge != null && action.age - action.releaseAge >= action.duration
        : action.age >= action.duration + action.dwell;
      if (finished) {
        action = null;
        wrapper.sync(round, action);
      }
    }
    for (const drop of drops) {
      drop.life -= dt;
      drop.x += drop.vx * dt;
      if (drop.mode !== 'sip') drop.vy += 430 * dt;
      drop.y += drop.vy * dt;
      if (drop.mode !== 'sip' && drop.vy > 0 && drop.y > 363 + Math.abs(drop.x - 195) * .055) {
        drop.life = 0;
        if (puddles.length < 20) puddles.push({ x: drop.x, y: drop.y, age: 0, r: drop.r });
        if (drop.mode === 'drip' && clock - lastDrip > 1.2 && !round.finished) {
          lastDrip = clock;
          audio.effect('drip', .25);
        }
      }
    }
    drops = drops.filter(drop => drop.life > 0);
    for (const cloud of steam) {
      cloud.age += dt;
      cloud.x += cloud.vx * dt + Math.sin(cloud.age * 3.5) * dt * 13;
      cloud.y += cloud.vy * dt;
    }
    steam = steam.filter(cloud => cloud.age < cloud.duration);
    for (const puddle of puddles) puddle.age += dt;
    puddles = puddles.filter(puddle => puddle.age < 1.55);
  }

  function drawSteam(background) {
    for (const cloud of steam) {
      if (cloud.background !== background) continue;
      const age = cloud.age / cloud.duration;
      const width = cloud.width * (.7 + age * .75);
      const height = width * (1.7 + age);
      ctx.globalAlpha = Math.sin(age * Math.PI) * (background ? .43 : .30);
      ctx.drawImage(app.kitchen.steam, cloud.x - width / 2, cloud.y - height / 2, width, height);
    }
    ctx.globalAlpha = 1;
  }

  function drawFood() {
    drawSteamer(ctx, app.kitchen, 195, 348);
    ctx.fillStyle = '#743f2126';
    oval(ctx, 195, 357, 101, 20);
    ctx.fill();
    for (const puddle of puddles) {
      ctx.globalAlpha = .42 * (1 - puddle.age / 1.55);
      ctx.fillStyle = '#a45922';
      oval(ctx, puddle.x, puddle.y, puddle.r * 2 + puddle.age * 7, puddle.r * .8 + puddle.age * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    drawSteam(true);
    ctx.save();
    if (shake > .15) ctx.translate(Math.sin(clock * 73) * shake, Math.cos(clock * 94) * shake * .45);
    wrapper.drawBun();
    if (!round.finished) {
      for (const hole of round.holes) {
        const p = wrapper.warp(hole.u, hole.v);
        if (round.soup > LEAK_RESERVE && hole !== round.suction) {
          const end = wrapper.warp(hole.u + (hole.u - .5) * .03, hole.v + Math.min(.2, (1 - hole.v) * .75));
          ctx.lineCap = 'round';
          ctx.strokeStyle = '#bb782f82';
          ctx.lineWidth = Math.min(6, 2 + hole.rate * 2);
          ctx.beginPath();
          ctx.moveTo(p.x, p.y + 1);
          ctx.quadraticCurveTo(p.x + 4, (p.y + end.y) / 2, end.x, end.y);
          ctx.stroke();
          ctx.strokeStyle = '#ffedb4a8';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(p.x - 1, p.y + 1);
          ctx.quadraticCurveTo(p.x + 2, (p.y + end.y) / 2, end.x - 1, end.y);
          ctx.stroke();
        }
        ctx.strokeStyle = hole === round.suction ? '#ffe492' : '#fff3cc99';
        ctx.lineWidth = hole === round.suction ? 1.9 : 1.35;
        const pulse = hole === round.suction ? .8 * Math.sin(clock * 18) : 0;
        oval(ctx, p.x, p.y, hole.r + 3.5 + pulse, hole.r * .75 + 2.4 + pulse * .65);
        ctx.stroke();
      }
    }
    wrapper.drawTool();
    ctx.restore();
    drawSteam(false);
    drawDrops(ctx, drops);
    drawBurst(ctx, burst, '#ffebbd');
  }

  function drawComic(tableY) {
    const portrait = app.kitchen.narrator;
    const expression = EXPRESSIONS[speech] ?? (round.finished ? 3 : 0);
    if (portrait?.width && portrait.height) {
      const w = portrait.width / 2, h = portrait.height / 2;
      const size = 305, visible = .9;
      ctx.drawImage(portrait, expression % 2 * w, Math.floor(expression / 2) * h, w, h * visible,
        56 - size / 2, tableY - size * visible, size, size * visible);
    }
    if (!speech) return;
    const words = LINES[speech - 1][1];
    const lines = [];
    let line = '';
    ctx.font = '650 19px ' + app.font;
    for (const word of words) {
      if (line && ctx.measureText(line + word).width > 187 && !'，。！？、'.includes(word)) {
        lines.push(line);
        line = '';
      }
      line += word;
    }
    if (line) lines.push(line);
    const height = 16 + lines.length * 25;
    const y = clamp(tableY - 233, 0, 12);
    roundBox(ctx, 160, y, 224, height + 2, 21, '#6a402c');
    roundBox(ctx, 161.8, y + 1.8, 220.4, height - 1.6, 20, '#fff7e8');
    ctx.fillStyle = '#6a402c';
    ctx.beginPath();
    ctx.moveTo(164, y + 22); ctx.lineTo(139, y + 43); ctx.lineTo(170, y + 37);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff7e8';
    ctx.beginPath();
    ctx.moveTo(165, y + 24); ctx.lineTo(145, y + 40); ctx.lineTo(171, y + 35);
    ctx.closePath(); ctx.fill();
    lines.forEach((text, i) => label(ctx, app.font, text, 272, y + 21 + i * 25, 19, '#4d2b20', 650));
  }

  function drawEnd() {
    const slide = Math.min(1, endingAge / .16);
    const y = 480 + (1 - slide) * 12;
    const drunk = Math.floor(round.drunk + 1e-6);
    ctx.globalAlpha = .65 + slide * .35;
    roundBox(ctx, 30, y, 330, 62, 23, '#fff1da');
    label(ctx, app.font, round.seconds.toFixed(1) + ' 秒 · 喝了 ' + drunk + ' ml', 170, y + 31, 22, '#633926', 740);
    roundBox(ctx, 302, y + 11, 43, 40, 15, '#ad4d2f');
    ctx.strokeStyle = '#fff4dd';
    ctx.lineWidth = 2.3;
    ctx.beginPath(); ctx.arc(323, y + 31, 8, -.45, 5.15); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(331, y + 20); ctx.lineTo(327, y + 24); ctx.lineTo(322, y + 21);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function draw(tableY) {
    drawComic(tableY);
    drawFood();
    if (round.finished) {
      drawEnd();
      return;
    }
    for (const tool of TOOLS) {
      const on = tool.id === selected;
      roundBox(ctx, tool.x + 5, TOOL_Y + 9, TOOL_WIDTH - 10, 75, 22, on ? '#a84b2f' : '#fff0d8f0');
      if (on) {
        const holding = tool.id === 'sip' && action?.kind === 'sip' && action.releaseAge == null;
        roundBox(ctx, tool.x + 8, TOOL_Y + 12, TOOL_WIDTH - 16, 69, 19, holding ? '#eaa066' : '#ffd493');
      }
      drawToolIcon(ctx, tool.id, tool.x + TOOL_WIDTH / 2, TOOL_Y + 46);
    }
  }

  return {
    height: 568, draw, update, tap,
    hasToolAnimation: () => !!burst || !!action && (action.kind !== 'sip' || action.age <= .3 || action.releaseAge != null),
    pause() {
      if (action?.kind === 'sip') stopSuction();
      audio.pause();
      speech = 0;
    },
    dispose() { audio.dispose(); wrapper.dispose(); }
  };
}

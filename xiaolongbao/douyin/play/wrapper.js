import { TAU, clamp, drawPlaceholderBun, oval } from '../kitchen.js';
import { alphaRows } from './bun-mask.js';
import { SIP_RADIUS } from './round.js';
import { drawChopsticks, drawFinger, drawLips } from './tool-icons.js';

const SURF = 360;
const DIAGONAL = 512; // 旋转后的面皮也能完全落在画布内
const PAD = 75;
const STRIP = 4;
const BX = 40, BY = 83, BW = 310, BH = 310; // the entire square asset, visible contour inset by alpha

export function createWrapper(ctx, kitchen) {
  const art = document.createElement('canvas');
  art.width = art.height = SURF;
  const actx = art.getContext('2d');
  const rotated = document.createElement('canvas');
  rotated.width = rotated.height = DIAGONAL;
  const rotateCtx = rotated.getContext('2d');
  const warped = document.createElement('canvas');
  warped.width = DIAGONAL;
  warped.height = DIAGONAL + 2 * PAD;
  const warpCtx = warped.getContext('2d');
  let round, action, paintedImage, rotatedFor;
  let stageDirty = true;

  function deflate() {
    return .83 + .17 * clamp(round.soup / 100, 0, 1);
  }

  function topY() {
    return BY + BH * .91 * (1 - deflate());
  }

  function elastic(a) {
    if (a.kind === 'sip') {
      if (a.releaseAge != null) {
        const t = a.age - a.releaseAge;
        return a.releaseForce * Math.exp(-t * 7.8) * Math.cos(t * 23);
      }
      if (a.age >= a.contact) return 1 + .055 * Math.sin((a.age - a.contact) * 9);
    }
    if (a.age < a.contact) return Math.sin(clamp(a.age / a.contact, 0, 1) * Math.PI / 2);
    const t = Math.max(0, a.age - a.contact - a.dwell);
    return Math.exp(-t * 11) * Math.cos(t * 26);
  }

  function profile() {
    const sip = action.kind === 'sip';
    const size = sip ? DIAGONAL : SURF;
    const angle = sip ? action.angle : 0;
    const c = Math.cos(angle), s = Math.sin(angle);
    const dx = (action.u - .5) * SURF, dy = (action.v - .5) * SURF;
    const x = size / 2 + c * dx + s * dy;
    const pivot = clamp(Math.round(size / 2 - s * dx + c * dy), 1, size - 1);
    const power = sip ? -64 : action.kind === 'poke' ? 32 : 16;
    return { size, angle, c, s, pivot, shift: power * elastic(action), x, width: (sip ? .155 : .115) * SURF };
  }

  function edges(x, bend) {
    const distance = (x - bend.x) / bend.width;
    const middle = bend.pivot + bend.shift * Math.exp(-.5 * distance * distance);
    return {
      top: Math.min(0, middle - bend.pivot * .5),
      middle,
      bottom: Math.max(bend.size, middle + (bend.size - bend.pivot) * .5)
    };
  }

  function warp(u, v) {
    let x = u * SURF, y = v * SURF;
    if (action) {
      const bend = profile();
      const dx = x - SURF / 2, dy = y - SURF / 2;
      const edge = edges(bend.size / 2 + bend.c * dx + bend.s * dy, bend);
      const localY = bend.size / 2 - bend.s * dx + bend.c * dy;
      const offset = (localY < bend.pivot
        ? edge.top + localY / bend.pivot * (edge.middle - edge.top)
        : edge.middle + (localY - bend.pivot) / (bend.size - bend.pivot) * (edge.bottom - edge.middle)) - localY;
      x -= bend.s * offset;
      y += bend.c * offset;
    }
    return { x: BX + x / SURF * BW, y: topY() + y / SURF * BH * deflate() };
  }

  function buildSurface() {
    actx.clearRect(0, 0, SURF, SURF);
    if (kitchen.bun) actx.drawImage(kitchen.bun, 0, 0, SURF, SURF);
    else drawPlaceholderBun(actx, 0, 0, SURF, SURF);
    // Local material-space holes live on the original texture, so the wet rim deforms with the skin.
    for (const hole of round.holes) {
      const x = hole.u * SURF, y = hole.v * SURF, r = hole.r * SURF / BW;
      actx.save();
      actx.globalCompositeOperation = 'destination-out';
      actx.beginPath();
      for (let k = 0; k < 13; k++) {
        const angle = k / 13 * TAU;
        const radius = r * (.87 + .15 * Math.sin(k * 3.7 + hole.seed));
        const px = x + Math.cos(angle) * radius, py = y + Math.sin(angle) * radius * .7;
        if (k) actx.lineTo(px, py);
        else actx.moveTo(px, py);
      }
      actx.closePath();
      actx.fill();
      actx.globalCompositeOperation = 'destination-over';
      actx.fillStyle = '#68401f';
      oval(actx, x, y, r * 1.03, r * .75);
      actx.fill();
      actx.restore();
      actx.strokeStyle = '#fff1cfab';
      actx.lineWidth = 1.6;
      actx.beginPath();
      actx.ellipse(x - .3, y + .8, r * 1.02, r * .78, 0, .12, 2.95);
      actx.stroke();
      actx.fillStyle = '#ffdf8b';
      oval(actx, x - r * .09, y + r * .24, r * .43, r * .17);
      actx.fill();
    }
    stageDirty = false;
    rotatedFor = null;
  }

  function drawBun() {
    if (stageDirty || kitchen.bun !== paintedImage) {
      buildSurface();
      paintedImage = kitchen.bun;
    }
    const height = BH * deflate();
    if (!action) {
      ctx.drawImage(art, BX, topY(), BW, height);
      return;
    }
    // 先让拉扯轴转到正上方，沿轴连续拉伸，再整体转回。每次点击只需预旋转一次。
    const bend = profile();
    const size = bend.size;
    const source = action.kind === 'sip' ? rotated : art;
    if (source === rotated && rotatedFor !== action) {
      rotateCtx.clearRect(0, 0, size, size);
      rotateCtx.save();
      rotateCtx.translate(size / 2, size / 2);
      rotateCtx.rotate(-bend.angle);
      rotateCtx.drawImage(art, -SURF / 2, -SURF / 2);
      rotateCtx.restore();
      rotatedFor = action;
    }
    warpCtx.clearRect(0, 0, warped.width, warped.height);
    for (let x = 0; x < size; x += STRIP) {
      const edge = edges(x + STRIP / 2, bend);
      const middle = PAD + Math.round(edge.middle);
      const top = Math.min(middle - 1, PAD + Math.round(edge.top));
      const bottom = Math.max(middle + 1, PAD + Math.round(edge.bottom));
      warpCtx.drawImage(source, x, 0, STRIP, bend.pivot, x, top, STRIP, middle - top);
      warpCtx.drawImage(source, x, bend.pivot, STRIP, size - bend.pivot, x, middle, STRIP, bottom - middle);
    }
    ctx.save();
    ctx.translate(BX + BW / 2, topY() + height / 2);
    ctx.scale(BW / SURF, height / SURF);
    ctx.rotate(bend.angle);
    ctx.drawImage(warped, 0, 0, size, size + 2 * PAD, -size / 2, -size / 2 - PAD, size, size + 2 * PAD);
    ctx.restore();
  }

  function drawTool() {
    if (!action) return;
    const t = action.age - action.contact;
    const approach = action.kind === 'sip'
      ? action.releaseAge == null
        ? clamp(action.age / action.contact, 0, 1)
        : Math.max(0, 1 - (action.age - action.releaseAge) / .23)
      : t < 0 ? action.age / action.contact : clamp(1 - (t - action.dwell) / .23, 0, 1);
    if (approach <= 0) return;
    const point = warp(action.u, action.v);
    ctx.save();
    if (action.kind === 'sip') {
      const reach = 4 + (1 - approach) * 44;
      ctx.translate(point.x + Math.sin(action.angle) * reach, point.y - Math.cos(action.angle) * reach * deflate());
      ctx.rotate(.36 * Math.sin(action.angle));
      ctx.scale(1 + .10 * approach, .7 + .25 * (1 - Math.max(0, elastic(action))));
      ctx.globalAlpha = approach * .68;
      drawLips(ctx, '#8f5543', '#fff5e2');
    } else if (action.kind === 'sticks') {
      ctx.translate(point.x + (1 - approach) * 42, point.y - (1 - approach) * 42);
      ctx.globalAlpha = approach;
      ctx.rotate(.69);
      ctx.scale(2.05, 2.05);
      ctx.translate(-6, -22);
      drawChopsticks(ctx);
    } else {
      ctx.translate(point.x + (1 - approach) * 55, point.y + (1 - approach) * 38);
      ctx.rotate(-.8);
      ctx.scale(1.65, 1.65);
      ctx.translate(5, 24);
      ctx.globalAlpha = approach;
      drawFinger(ctx);
    }
    ctx.restore();
  }

  function isFood(u, v) {
    if (u < 0 || u >= 1 || v < 0 || v >= 1) return false;
    const row = alphaRows[Math.floor(v * alphaRows.length)];
    const col = Math.floor(u * alphaRows.length);
    for (let i = 0; i < row.length; i += 2) {
      if (col >= row[i] && col <= row[i + 1]) return true;
    }
    return false;
  }

  return {
    sync(nextRound, nextAction) {
      if (round !== nextRound) stageDirty = true;
      round = nextRound;
      action = nextAction;
    },
    markDirty() { stageDirty = true; },
    release() {
      if (action?.kind === 'sip' && action.releaseAge == null) {
        action.releaseForce = elastic(action);
        action.releaseAge = action.age;
      }
    },
    hit(x, y, tool) {
      const u = (x - BX) / BW;
      const v = (y - topY()) / (BH * deflate());
      if (tool === 'sip') {
        // 在原图空间取点击方向，绘制时的纵向缩放会一起作用于向量和包子。
        const angle = u === .5 && v === .5 ? 0 : Math.atan2(u - .5, .5 - v);
        let nearest, distance = SIP_RADIUS;
        for (const hole of round.holes) {
          const p = warp(hole.u, hole.v);
          const d = Math.min(Math.hypot(p.x - x, p.y - y), Math.hypot(u - hole.u, v - hole.v) * BW);
          if (d <= distance) {
            nearest = hole;
            distance = d;
          }
        }
        if (nearest) return { u: nearest.u, v: nearest.v, angle, wet: true };
        return isFood(u, v) ? { u, v, angle } : null;
      }
      return isFood(u, v) ? { u, v } : null;
    },
    warp,
    drawBun,
    drawTool,
    dispose() {
      art.width = art.height = rotated.width = rotated.height = warped.width = warped.height = 1;
      paintedImage = null;
    }
  };
}

export const TAU = Math.PI * 2;
export const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
export const rand = (low, high) => low + Math.random() * (high - low);

export function oval(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
}

export function roundBox(ctx, x, y, width, height, radius, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.fill();
}

export function label(ctx, font, value, x, y, size, color = '#4d2819', weight = 600) {
  ctx.font = weight + ' ' + size + 'px ' + font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
}

export function createKitchen() {
  const kitchen = { bun: null, background: null, steamer: null, narrator: null, steam: createSteam() };
  function loadImage(key, src, onChange) {
    const image = dy.createImage();
    image.onload = () => { kitchen[key] = image; onChange(); };
    image.onerror = error => console.warn('素材加载失败', src, error);
    image.src = src;
  }
  kitchen.load = onChange => {
    loadImage('background', 'assets/breakfast.jpg', onChange);
    loadImage('bun', 'assets/bun.png', onChange);
    loadImage('steamer', 'assets/steamer.png', onChange);
    loadImage('narrator', 'assets/narrator.png', onChange);
  };
  return kitchen;
}

export function drawKitchen(ctx, kitchen, width, height) {
  const image = kitchen.background;
  ctx.fillStyle = '#e7af72';
  ctx.fillRect(0, 0, width, height);
  if (image?.width && image.height) {
    const scale = Math.max(width / image.width, height / image.height);
    const w = image.width * scale;
    const h = image.height * scale;
    ctx.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
    // breakfast.jpg 的前景桌沿位于原图第 439 行。
    return (height - h) / 2 + h * 439 / 960;
  }
  return height * 439 / 960;
}

function createSteam() {
  const layer = document.createElement('canvas');
  layer.width = 64;
  layer.height = 104;
  const q = layer.getContext('2d');
  q.scale(1, 1.65);
  const mist = q.createRadialGradient(32, 34, 1, 32, 34, 29);
  mist.addColorStop(0, '#fff8e8');
  mist.addColorStop(.5, '#fff8e875');
  mist.addColorStop(1, '#fff8e800');
  q.fillStyle = mist;
  q.fillRect(0, 0, 64, 64);
  return layer;
}

export function drawSteamer(ctx, kitchen, x, y) {
  ctx.fillStyle = '#75461f30';
  oval(ctx, x, y + 83, 151, 27);
  ctx.fill();
  if (kitchen.steamer) {
    ctx.drawImage(kitchen.steamer, x - 187, y - 85, 374, 193);
    return;
  }
  ctx.fillStyle = '#c18c57';
  oval(ctx, x, y + 21, 171, 74);
  ctx.fill();
  ctx.fillStyle = '#efc98b';
  oval(ctx, x, y + 1, 170, 67);
  ctx.fill();
  ctx.fillStyle = '#b98a56';
  oval(ctx, x, y, 150, 54);
  ctx.fill();
}

export function drawPlaceholderBun(ctx, x, y, width, height) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(width / 310, height / 310);
  ctx.fillStyle = '#efbd7b'; oval(ctx, 155, 202, 106, 58); ctx.fill();
  ctx.fillStyle = '#ffe4b2'; oval(ctx, 155, 192, 103, 62); ctx.fill();
  ctx.strokeStyle = '#d69f69'; ctx.lineWidth = 4;
  for (let i = 0; i < 9; i++) {
    const dx = (i - 4) * 20;
    ctx.beginPath();
    ctx.moveTo(155 + dx * .22, 151 + Math.abs(dx) * .07);
    ctx.quadraticCurveTo(155 + dx, 164, 155 + dx * 1.1, 191);
    ctx.stroke();
  }
  ctx.fillStyle = '#d39862'; oval(ctx, 155, 152, 18, 6); ctx.fill();
  ctx.restore();
}

export function drawDrops(ctx, drops) {
  for (const drop of drops) {
    ctx.globalAlpha = clamp(drop.life * 2.5, 0, 1);
    ctx.fillStyle = '#bd681c';
    oval(ctx, drop.x, drop.y, drop.r, drop.r * 1.38); ctx.fill();
    ctx.fillStyle = '#ffd474';
    oval(ctx, drop.x - .5, drop.y - 1, drop.r * .76, drop.r); ctx.fill();
    ctx.fillStyle = '#fff0bb';
    oval(ctx, drop.x - drop.r * .25, drop.y - drop.r * .55, drop.r * .3, drop.r * .38); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawBurst(ctx, burst, accent) {
  if (!burst) return;
  const progress = Math.min(1, burst.age / burst.duration);
  ctx.save();
  ctx.globalAlpha = (1 - progress) * .9;
  ctx.strokeStyle = accent;
  ctx.lineWidth = (1 - progress) * 3 + 1;
  for (let i = 0; i < 2; i++) {
    const radius = (i ? 10 : 22) + Math.sqrt(progress) * burst.radius;
    oval(ctx, burst.x, burst.y, radius, radius * .65);
    ctx.stroke();
  }
  for (let i = 0; i < 10; i++) {
    const angle = TAU * i / 10;
    const r = 28 + progress * burst.radius;
    ctx.beginPath();
    ctx.moveTo(burst.x + Math.cos(angle) * r, burst.y + Math.sin(angle) * r * .7);
    ctx.lineTo(burst.x + Math.cos(angle) * (r + 15), burst.y + Math.sin(angle) * (r + 15) * .7);
    ctx.stroke();
  }
  ctx.restore();
}

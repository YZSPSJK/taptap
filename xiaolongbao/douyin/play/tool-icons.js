export function drawChopsticks(ctx) {
  for (const x of [-9, 8]) {
    ctx.fillStyle = '#75401f';
    ctx.beginPath();
    ctx.moveTo(x - 4, -27);
    ctx.lineTo(x + 3, -27);
    ctx.lineTo(x + 1, 25);
    ctx.lineTo(x - 2, 25);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#be824a';
    ctx.fillRect(x - 3, -24, 2, 45);
    ctx.fillStyle = '#e3ba71';
    ctx.fillRect(x - 4, -22, 7, 4);
  }
}

export function drawFinger(ctx) {
  ctx.fillStyle = '#d89265';
  ctx.beginPath();
  ctx.moveTo(-12, 24);
  ctx.bezierCurveTo(-25, 13, -29, 6, -23, 2);
  ctx.quadraticCurveTo(-17, 0, -14, 11);
  ctx.lineTo(-14, -16);
  ctx.quadraticCurveTo(-14, -26, -6, -26);
  ctx.quadraticCurveTo(2, -26, 2, -16);
  ctx.lineTo(2, 0);
  ctx.bezierCurveTo(12, -4, 25, 3, 23, 12);
  ctx.lineTo(19, 24);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f5c5a0';
  ctx.beginPath();
  ctx.roundRect(-12, -24, 12, 15, 6);
  ctx.fill();
  ctx.strokeStyle = '#a9623d';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-10, -2);
  ctx.quadraticCurveTo(-6, -4, -1, -2);
  ctx.stroke();
}

export function drawLips(ctx, outline, crease) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-25, 0);
  ctx.quadraticCurveTo(-13, -6, -9, -11);
  ctx.quadraticCurveTo(-5, -13, 0, -8);
  ctx.quadraticCurveTo(5, -13, 9, -11);
  ctx.quadraticCurveTo(13, -6, 25, 0);
  ctx.quadraticCurveTo(16, 14, 0, 15);
  ctx.quadraticCurveTo(-16, 14, -25, 0);
  ctx.stroke();
  ctx.strokeStyle = crease;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(-24, 0);
  ctx.quadraticCurveTo(-11, 5, 0, 0);
  ctx.quadraticCurveTo(11, 5, 24, 0);
  ctx.stroke();
}

export function drawToolIcon(ctx, tool, x, y) {
  ctx.save();
  ctx.translate(x, y);
  if (tool === 'sticks') {
    ctx.rotate(.54);
    drawChopsticks(ctx);
  } else if (tool === 'poke') {
    ctx.rotate(-.29);
    drawFinger(ctx);
  } else {
    ctx.fillStyle = '#ce715c';
    ctx.beginPath();
    ctx.moveTo(-25, 0);
    ctx.quadraticCurveTo(-11, -16, 0, -8);
    ctx.quadraticCurveTo(11, -16, 25, 0);
    ctx.quadraticCurveTo(0, 29, -25, 0);
    ctx.fill();
    drawLips(ctx, '#854332', '#ffe1c7');
  }
  ctx.restore();
}


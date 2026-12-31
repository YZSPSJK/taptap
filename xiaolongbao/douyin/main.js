import { createScene as createFeed } from './scenes/feed.js';
import { createKitchen, drawKitchen } from './kitchen.js';
import { pointerToCanvasUV } from './pointer-coordinates.js';
import { isPointInteractive, resolveSafeRegions, safeBox } from './safe-layout.js';

const ready = dy.deferFeedReady();
const canvas = document.querySelector('#game');
const ctx = canvas.getContext('2d', { alpha: false });
const kitchen = createKitchen();
let font = 'sans-serif';
let snapshot, regions, view, frameId, lastTime;
let visible = false, firstFrame = true;
let press = null;
let lastVibration = -Infinity;

const app = {
  kitchen,
  get font() { return font; },
  vibrate() {
    const now = performance.now();
    if (now - lastVibration < 65) return;
    lastVibration = now;
    dy.vibrateShort?.({});
  },
};
const active = createFeed(ctx, app);

function layout() {
  const width = Math.max(1, window.innerWidth);
  const height = Math.max(1, window.innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 2, 2048 / Math.max(width, height));
  const pixelsWide = Math.max(1, Math.round(width * dpr));
  const pixelsHigh = Math.max(1, Math.round(height * dpr));
  if (canvas.width !== pixelsWide) canvas.width = pixelsWide;
  if (canvas.height !== pixelsHigh) canvas.height = pixelsHigh;
  const viewport = { left: 0, top: 0, right: width, bottom: height };
  regions = resolveSafeRegions(viewport, snapshot, 'feed');
  const box = safeBox(regions, snapshot, 'feed', { minWidth: 76, minHeight: 180 });
  if (!box) {
    view = { width, height, dpr, scale: 0, x: 0, y: 0 };
    return;
  }
  const stageHeight = active.height;
  const scale = Math.min((box.right - box.left) / 390, (box.bottom - box.top) / stageHeight, 1.55);
  view = {
    width, height, dpr, scale,
    x: (box.left + box.right - 390 * scale) / 2,
    y: (box.top + box.bottom - stageHeight * scale) / 2
  };
}

function render() {
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  const tableY = drawKitchen(ctx, kitchen, view.width, view.height);
  if (view.scale) {
    ctx.translate(view.x, view.y);
    ctx.scale(view.scale, view.scale);
    active.draw((tableY - view.y) / view.scale);
  }
}

function invalidate() {
  if (visible && frameId == null) frameId = requestAnimationFrame(frame);
}

function frame(now) {
  frameId = null;
  if (!visible) return;
  const elapsed = lastTime == null ? 0 : Math.max(0, (now - lastTime) / 1000);
  if (lastTime != null && elapsed < 1 / 32 && !active.hasToolAnimation()) {
    invalidate();
    return;
  }
  lastTime = now;
  active.update(Math.min(.1, elapsed), elapsed);
  render();
  if (firstFrame && view.scale) {
    firstFrame = false;
    ready();
    kitchen.load(invalidate);
  }
  invalidate();
}

function pointerPosition(event) {
  if (!visible || !view?.scale) return null;
  const uv = pointerToCanvasUV(event, canvas);
  if (!uv) return null;
  const point = { x: uv.x * view.width, y: uv.y * view.height };
  if (!isPointInteractive(point, regions, snapshot, 'feed')) return null;
  return { x: (point.x - view.x) / view.scale, y: (point.y - view.y) / view.scale };
}

canvas.addEventListener('pointerdown', event => {
  if (press || event.button > 0 || event.isPrimary === false) return;
  const point = pointerPosition(event);
  if (point) press = { ...point, time: performance.now(), id: event.pointerId };
});
canvas.addEventListener('pointermove', event => {
  if (!press || event.pointerId !== press.id) return;
  const point = pointerPosition(event);
  if (!point || Math.hypot(press.x - point.x, press.y - point.y) * view.scale > 12) press = null;
});
canvas.addEventListener('pointercancel', () => { press = null; });
canvas.addEventListener('pointerup', event => {
  if (!press || event.pointerId !== press.id) return;
  const start = press;
  press = null;
  const point = pointerPosition(event);
  if (!point || performance.now() - start.time > 600 ||
      Math.hypot(start.x - point.x, start.y - point.y) * view.scale > 12) return;
  active.tap(point.x, point.y);
  invalidate();
});

function relayout() {
  press = null;
  layout();
  invalidate();
}
const safeAreaSub = dy.watchSafeArea(next => {
  snapshot = next;
  relayout();
});
window.addEventListener('resize', () => {
  if (!safeAreaSub?.supportsChanges) snapshot = dy.refreshSafeArea();
  relayout();
});
window.addEventListener('pagehide', event => {
  if (!event.persisted) {
    safeAreaSub?.unsubscribe();
    active.dispose();
  }
});
dy.onLifecycleChange(state => {
  visible = state.visible;
  if (!visible) {
    press = null;
    active.pause();
    if (frameId != null) cancelAnimationFrame(frameId);
    frameId = lastTime = null;
    return;
  }
  relayout();
});
if (typeof dy.loadFont === 'function') {
  const family = dy.loadFont('fonts/GameFont.otf');
  if (family) {
    font = JSON.stringify(family) + ', sans-serif';
    invalidate();
  }
}

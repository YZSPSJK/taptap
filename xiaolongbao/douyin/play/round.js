export const TOTAL = 100;
export const LEAK_RESERVE = 8;
const SIP_VOLUME = 20;
const MESH_SIZE = 310;
export const SIP_RADIUS = 34;

export function createRound() {
  return { soup: TOTAL, drunk: 0, lost: 0, seconds: 0, holes: [], suction: null, finished: false };
}

function closestHole(round, u, v) {
  let hole, distance = Infinity;
  for (const candidate of round.holes) {
    const separation = Math.hypot(candidate.u - u, candidate.v - v) * MESH_SIZE;
    if (separation < distance) {
      hole = candidate;
      distance = separation;
    }
  }
  return { hole, distance };
}

export function tick(round, dt) {
  if (round.finished || !round.holes.length) return;
  round.seconds += dt;
  // 留下最后一点汤供玩家喝完，张开的其他小洞仍会自然滴漏。
  const rate = round.holes.reduce((sum, hole) => sum + (hole === round.suction ? 0 : hole.rate), 0);
  const leak = Math.min(Math.max(0, round.soup - LEAK_RESERVE),
    rate * dt * (.35 + .65 * round.soup / TOTAL));
  round.soup -= leak;
  round.lost += leak;
}

export function releaseSuction(round) {
  round.suction = null;
}

export function interact(round, tool, u, v) {
  if (round.finished) return null;
  if (tool === 'poke') return { type: 'poke' };
  const { hole, distance } = closestHole(round, u, v);
  if (tool === 'sticks') {
    const first = round.holes.length === 0;
    if (distance < 16) {
      hole.r = Math.min(13, hole.r + 2.2);
      hole.rate = Math.min(1.3, hole.rate + .33);
      return { type: 'pierce', hole, first };
    }
    const target = {
      u, v, r: 6, rate: .23 + Math.max(0, Math.min(1, (v - .35) / .45)) * .58,
      seed: round.holes.length * 1.7
    };
    round.holes.push(target);
    return { type: 'pierce', hole: target, first };
  }
  if (!round.holes.length) return { type: 'closed' };
  if (distance > SIP_RADIUS) return { type: 'miss' };
  round.suction = hole;
  const amount = Math.min(round.soup, SIP_VOLUME);
  round.soup -= amount;
  round.drunk += amount;
  if (round.soup === 0) {
    round.finished = true;
    releaseSuction(round);
  }
  return { type: 'sip', hole };
}

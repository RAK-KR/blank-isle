// 움직이는 것들의 바탕과 충돌 도우미. 좌표는 방 좌표, (x, y)는 발밑 가운데.
export class Ent {
  constructor(x, y) {
    this.x = x; this.y = y;
    this.hw = 6; this.hh = 8;   // 충돌 상자 반폭, 높이
    this.solid = false;          // 다른 것이 못 지나감
    this.dead = false;
    this.layer = 0;              // 0 바닥 위, -1 바닥에 붙은 것(먼저 그림)
  }
  rect() { return [this.x - this.hw, this.y - this.hh, this.x + this.hw, this.y]; }
  cx() { return this.x; }
  cy() { return this.y - this.hh / 2; }
  update() {}
  draw() {}
}

export const overlap = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

export function collides(G, e, x, y, opts = {}) {
  const r = [x - e.hw, y - e.hh, x + e.hw, y];
  if (G.room.blocked(r[0], r[1], r[2], r[3], opts)) return true;
  for (const o of G.ents) {
    if (o === e || o.dead || !o.solid) continue;
    if (opts.ignore && opts.ignore(o)) continue;
    if (overlap(r, o.rect())) return true;
  }
  for (const b of G.barriers) if (overlap(r, b)) return true;
  return false;
}

/** 축을 나눠 움직이고, 모서리에 걸리면 옆으로 살짝 밀어줌(nudge) */
export function moveBox(G, e, dx, dy, opts = {}) {
  let hitX = false, hitY = false;
  if (dx) {
    if (!collides(G, e, e.x + dx, e.y, opts)) e.x += dx;
    else {
      hitX = true;
      if (opts.nudge && !dy) {
        for (let s = 1; s <= 6; s++) for (const sg of [-1, 1]) {
          if (!collides(G, e, e.x + dx, e.y + s * sg, opts)) { e.y += Math.sign(sg) * Math.min(Math.abs(dx), 1); return { hitX, hitY, nudged: true }; }
        }
      }
    }
  }
  if (dy) {
    if (!collides(G, e, e.x, e.y + dy, opts)) e.y += dy;
    else {
      hitY = true;
      if (opts.nudge && !dx) {
        for (let s = 1; s <= 6; s++) for (const sg of [-1, 1]) {
          if (!collides(G, e, e.x + s * sg, e.y + dy, opts)) { e.x += Math.sign(sg) * Math.min(Math.abs(dy), 1); return { hitX, hitY, nudged: true }; }
        }
      }
    }
  }
  return { hitX, hitY };
}

export const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
export const dirOf = (dx, dy) => Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');

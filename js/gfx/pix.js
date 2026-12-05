// 보스처럼 큰 그림을 그리는 작은 도구.
// 글자 0~3 명암(0 가장 어두움), '.' 투명. 결과는 sprites.js의 spr()에 넘기는 줄 배열.
// 모양(mask)은 (i, j) → 참/거짓 함수. vol()은 빛 방향으로 가장자리까지의 거리를 재서
// 둥근 덩어리처럼 명암을 넣고, 단계 사이는 4×4 바둑 무늬로 섞음.

const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]].map(r => r.map(v => (v + 0.5) / 16));
export const dither = (i, j) => BAYER[((j % 4) + 4) % 4][((i % 4) + 4) % 4];

export class Pix {
  constructor(w, h) { this.w = w; this.h = h; this.g = Array.from({ length: h }, () => Array(w).fill('.')); }
  in(i, j) { return i >= 0 && j >= 0 && i < this.w && j < this.h; }
  get(i, j) { return this.in(i, j) ? this.g[j][i] : '.'; }
  set(i, j, s) { i = Math.round(i); j = Math.round(j); if (this.in(i, j)) this.g[j][i] = s === null || s === '.' ? '.' : String(s); }
  rows() { return this.g.map(r => r.join('')); }
  each(mask, fn) { for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) if (mask(i, j)) fn(i, j); }

  /** 한 가지 명암으로 채움 */
  flat(mask, s) { this.each(mask, (i, j) => this.set(i, j, s)); return this; }
  /** 둥근 덩어리 명암. ramp: 밝은 쪽 → 어두운 쪽 명암 목록 */
  vol(mask, ramp = [3, 2, 1, 0], o = {}) {
    let [lx, ly] = o.light || [-0.7, -1]; const n = Math.hypot(lx, ly); lx /= n; ly /= n;
    const maxD = o.depth || 8, bias = o.bias || 0, noise = o.noise || 0;
    const reach = (i, j, dx, dy) => { let k = 1; while (k <= maxD && mask(Math.round(i + dx * k), Math.round(j + dy * k))) k++; return k; };
    this.each(mask, (i, j) => {
      const dl = reach(i, j, lx, ly), ds = reach(i, j, -lx, -ly);
      let t = dl / (dl + ds) + bias + (noise ? (((i * 73 + j * 151) % 17) / 17 - 0.5) * noise : 0);
      t = Math.max(0, Math.min(0.999, t));
      // 단계는 또렷하게, 경계 근처(soft 폭)만 무늬로 섞음
      const soft = o.soft ?? 0.35, n = ramp.length, f = t * n, b = Math.min(n - 1, Math.floor(f)), fr = f - b;
      const mix = b < n - 1 && fr > 1 - soft && (fr - (1 - soft)) / soft > dither(i, j);
      this.set(i, j, mix ? ramp[b + 1] : ramp[b]);
    });
    return this;
  }
  /** 모양 안쪽 테두리(바깥이 투명이 아닌 곳만): 앞에 그린 것과 나누는 선 */
  contour(mask, s = 0, onlyOver = true) {
    const out = [];
    this.each(mask, (i, j) => {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (!mask(i + dx, j + dy) && (!onlyOver || this.get(i + dx, j + dy) !== '.')) { out.push([i, j]); break; }
      }
    });
    for (const [i, j] of out) this.set(i, j, s);
    return this;
  }
  /** 모양 바깥 테두리 한 줄 */
  rim(mask, s = 0) {
    const out = [];
    for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) {
      if (mask(i, j)) continue;
      if (mask(i + 1, j) || mask(i - 1, j) || mask(i, j + 1) || mask(i, j - 1)) out.push([i, j]);
    }
    for (const [i, j] of out) this.set(i, j, s);
    return this;
  }
  /** 빛 쪽 가장자리만 밝게 */
  shine(mask, s = 3, light = [-1, -1]) {
    const out = [];
    this.each(mask, (i, j) => { if (!mask(i + light[0], j + light[1]) || !mask(i, j + light[1])) out.push([i, j]); });
    for (const [i, j] of out) this.set(i, j, s);
    return this;
  }
  line(x0, y0, x1, y1, s, th = 1) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let k = 0; k <= n; k++) {
      const x = x0 + (x1 - x0) * k / n, y = y0 + (y1 - y0) * k / n;
      for (let a = 0; a < th; a++) for (let b = 0; b < th; b++) this.set(Math.round(x - (th - 1) / 2 + a), Math.round(y - (th - 1) / 2 + b), s);
    }
    return this;
  }
  /** 2차 곡선 */
  curve(x0, y0, cx, cy, x1, y1, s, th = 1) {
    let px = x0, py = y0;
    for (let k = 1; k <= 24; k++) {
      const t = k / 24, x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x1, y = (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t * t * y1;
      this.line(px, py, x, y, s, th); px = x; py = y;
    }
    return this;
  }
  dots(list, s) { for (const [i, j] of list) this.set(i, j, s); return this; }
  /** 이미 칠한 곳만 골라 바꿈 */
  recolor(mask, from, to) { this.each(mask, (i, j) => { if (from.includes(this.get(i, j))) this.set(i, j, to); }); return this; }
  clear(mask) { this.each(mask, (i, j) => this.set(i, j, '.')); return this; }
  /** 좌우 뒤집기 (복사본) */
  mirror() { const p = new Pix(this.w, this.h); p.g = this.g.map(r => r.slice().reverse()); return p; }
}

// 모양 만들기
export const ell = (cx, cy, rx, ry) => (i, j) => ((i + 0.5 - cx) / rx) ** 2 + ((j + 0.5 - cy) / ry) ** 2 <= 1;
export const rect = (x, y, w, h) => (i, j) => i >= x && i < x + w && j >= y && j < y + h;
export const poly = pts => (i, j) => {
  const x = i + 0.5, y = j + 0.5; let c = false;
  for (let a = 0, b = pts.length - 1; a < pts.length; b = a++) {
    const [xi, yi] = pts[a], [xj, yj] = pts[b];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
};
export const or = (...ms) => (i, j) => ms.some(m => m(i, j));
export const and = (...ms) => (i, j) => ms.every(m => m(i, j));
export const sub = (a, ...bs) => (i, j) => a(i, j) && !bs.some(b => b(i, j));
/** 두 점 사이 굵은 막대 (끝이 둥근) */
export const capsule = (x0, y0, x1, y1, r0, r1 = r0) => (i, j) => {
  const px = i + 0.5, py = j + 0.5, dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / L));
  const r = r0 + (r1 - r0) * t;
  return (px - x0 - dx * t) ** 2 + (py - y0 - dy * t) ** 2 <= r * r;
};

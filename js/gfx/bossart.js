// 보스 그림 (원래 크기로 직접 그림, 2배 늘리지 않음). 줄 배열을 돌려주고, sprites.js가 캔버스로 만듦.
import { Pix, ell, rect, poly, or, and, sub, capsule, dither } from './pix.js';

// ================= 덩굴갑옷 멧돼지 (왼쪽을 봄) 56×38 =================
export const BOAR_W = 56, BOAR_H = 38;
// 판 가운데 (그림 안 좌표, 왼쪽을 볼 때)
export const BOAR_PLATES = [[27, 6], [36, 7], [45, 11]];
export function boarRows(phase) {
  const p = new Pix(BOAR_W, BOAR_H);
  const sw = phase === 0 ? [0, 0, 0, 0] : phase === 1 ? [-3, 2, 2, -3] : [2, -3, -3, 2];
  const lift = phase === 0 ? [0, 0, 0, 0] : phase === 1 ? [1, 0, 0, 1] : [0, 1, 1, 0];
  // 다리: 허벅지(굵음) → 정강이 → 발굽
  const leg = (x, k, far) => {
    const fx = x + sw[k], by = 36 - lift[k];
    const thigh = poly([[x - 1, 24], [x + 6, 24], [x + 5 + sw[k] * 0.3, 31], [x + sw[k] * 0.3, 31]]);
    const shin = poly([[x + sw[k] * 0.3, 30], [x + 5 + sw[k] * 0.3, 30], [fx + 4, by - 2], [fx, by - 2]]);
    const m = or(thigh, shin);
    if (far) p.flat(m, 0);
    else { p.flat(m, 1); p.flat(and(m, (i, j) => i <= x + 1 + sw[k] * (j - 24) / 12), 2); p.contour(m, 0); }
    p.flat(rect(fx - 1, by - 2, 6, 3), 0);
    if (!far) { p.set(fx + 2, by, '.'); p.set(fx, by - 2, 2); }
  };
  leg(13, 0, true); leg(42, 1, true);
  // 몸 전체 윤곽 (머리 포함)
  const sil = poly([[2, 21], [8, 16], [13, 12], [18, 8], [24, 4], [31, 4], [38, 6], [45, 9], [50, 11], [54, 15], [55, 21], [53, 27], [48, 30], [40, 31], [28, 31], [20, 30], [14, 31], [8, 31], [3, 30], [0, 27], [0, 23]]);
  p.flat(sil, 1);
  // 등줄기 밝은 면
  p.shine(sil, 2, [0, -1]); p.shine(sil, 2, [-1, 0]);
  for (const [x, y] of [[20, 10], [26, 7], [33, 8], [40, 11], [46, 14], [16, 14], [10, 18]]) p.dots([[x, y], [x + 1, y], [x + 2, y + 1]], 2);
  // 아래쪽 그늘 (배, 턱 밑, 엉덩이)
  p.flat(and(sil, poly([[4, 29], [14, 28], [21, 27], [30, 27], [40, 28], [47, 26], [52, 23], [56, 20], [56, 38], [0, 38]])), 0);
  p.flat(and(sil, ell(47, 22, 6, 7), (i, j) => i > 46), 0);
  // 머리와 몸을 나누는 주름 (목)
  p.curve(13, 13, 19, 20, 16, 30, 0, 1);
  p.curve(15, 14, 20, 21, 18, 29, 2, 1);
  // 납작한 코
  const disc = ell(2.5, 25.5, 2.4, 3.6);
  p.flat(disc, 2); p.set(1, 23, 3); p.dots([[2, 24], [2, 27]], 0);
  p.line(5, 22, 5, 29, 0);
  // 입
  p.line(6, 29, 13, 28, 0);
  // 귀 (뒤로 젖힘)
  const ear = poly([[16, 11], [22, 2], [25, 11]]);
  p.flat(ear, 1); p.flat(and(ear, (i, j) => i < 20), 2); p.line(21, 5, 22, 9, 0); p.contour(ear, 0);
  // 성난 눈
  p.flat(ell(11.5, 19.5, 3.4, 2.3), 0);
  p.dots([[10, 19], [11, 19], [10, 20], [11, 20], [12, 20]], 3); p.set(12, 19, 2);
  p.line(6, 17, 15, 16, 0); p.line(7, 16, 13, 15, 0); p.line(8, 15, 13, 14, 2);
  // 갈기: 등을 따라 뒤로 누운 톱니 털
  const tops = [];
  for (let x = 0; x < BOAR_W; x++) { let t = 0; while (t < BOAR_H && !sil(x, t)) t++; tops.push(t); }
  for (let x = 14; x <= 52; x++) {
    const ph = (x - 14) % 5, amp = x < 18 ? 2 : x > 47 ? 2 : 5;
    const h = Math.round(amp * (1 - ph / 5)) + 1;
    for (let k = 1; k <= h; k++) p.set(x, tops[x] - k + 1, k === 1 ? 0 : (ph === 0 || k === h ? 0 : 1));
    p.set(x, tops[x] - h, 0);
  }
  // 근육: 어깨 불룩한 면과 넓적다리 주름
  const shoulder = and(sil, ell(24, 16, 8, 8));
  p.shine(shoulder, 2, [-1, -1]);
  p.curve(18, 26, 31, 26, 32, 12, 0, 1);
  p.curve(40, 27, 38, 18, 44, 12, 0, 1);
  p.curve(41, 26, 39, 18, 45, 13, 2, 1);
  // 덩굴 갑옷: 몸통을 둥글게 감은 덩굴 두 줄 (앞으로 불룩), 가시
  for (const [x0, x1, bulge] of [[29, 26, -4], [41, 37, -3]]) {
    const top = tops[x0] + 2; let bot = BOAR_H - 1; while (bot > 0 && !sil(x1, bot)) bot--;
    let px = x0, py = top;
    for (let k = 1; k <= 24; k++) {
      const t = k / 24, x = x0 + (x1 - x0) * t + Math.sin(t * Math.PI) * bulge, y = top + (bot - top) * t;
      p.line(px, py, x, y, 0, 2); p.line(px + 1, py, x + 1, y, 2, 1); px = x; py = y;
    }
    for (const t of [0.22, 0.5, 0.78]) {
      const x = Math.round(x0 + (x1 - x0) * t + Math.sin(t * Math.PI) * bulge), y = Math.round(top + (bot - top) * t);
      p.dots([[x - 1, y], [x - 2, y - 1]], 0); p.set(x + 1, y - 1, 3);
    }
  }
  // 앞 다리
  leg(18, 2, false); leg(44, 3, false);
  // 엄니: 굵고 크게 휜 상아
  const tusk = or(capsule(12, 29, 5, 32, 1.8, 1.6), capsule(5, 32, 1, 28, 1.6, 1.3), capsule(1, 28, 0.5, 20, 1.3, 0.6));
  p.flat(tusk, 3); p.recolor(and(tusk, (i, j) => j >= 31 || (i <= 0 && j > 22)), ['3'], 2); p.contour(tusk, 0);
  // 꼬리
  p.curve(54, 15, 56, 11, 52, 10, 0, 1);
  return p.rows();
}
// 덩굴 판 13×9: 나무껍질 판, 가시
export function plateRows() {
  const p = new Pix(13, 9);
  const m = poly([[0, 7], [2, 3], [6.5, 1], [11, 3], [13, 7], [10, 9], [3, 9]]);
  p.flat(m, 2); p.shine(m, 3, [0, -1]);
  p.flat(and(m, (i, j) => j >= 7), 1);
  p.line(6, 2, 6, 7, 0); p.line(3, 5, 5, 4, 0); p.line(9, 5, 7, 4, 0);
  p.dots([[6, 0], [2, 2], [10, 2]], 3);
  return p.rows();
}
// ================= 책벌레 여왕 (앞에서, 날아다님) 64×42 =================
export const QUEEN_EYES = [[28, 9], [34, 9]];   // 어둠 속에서 반짝이는 눈 (2×2, 그림 안 좌표)
export function queenRows(ph) {
  const p = new Pix(64, 42), up = ph === 0, C = 32;
  for (const sd of [-1, 1]) {
    const X = x => C + sd * x;
    // 아래 날개 (작은 책장)
    const lw = poly([[X(3), 21], [X(up ? 22 : 24), up ? 22 : 27], [X(up ? 25 : 26), up ? 30 : 35], [X(14), 35], [X(4), 27]]);
    p.flat(lw, 2); p.shine(lw, 3, [0, -1]);
    for (let y = 24; y <= 33; y += 3) p.line(X(7), y, X(up ? 19 : 20), y + (up ? 0 : 1), 1);
    p.contour(lw, 0, false);
    // 위 날개 (큰 책장, 귀퉁이 찢김)
    const tipY = up ? 1 : 9, tipX = up ? 29 : 31;
    const uw = poly([[X(4), 10], [X(tipX - 6), tipY], [X(tipX), tipY + 2], [X(tipX - 1), tipY + 9], [X(tipX + 0.5), tipY + 11], [X(tipX - 3), up ? 21 : 25], [X(6), 22]]);
    p.flat(uw, 3);
    p.flat(and(uw, (i, j) => j > (up ? 16 : 20) || Math.abs(i + 0.5 - C) < 11), 2);
    // 글줄
    for (let k = 0; k < 4; k++) {
      const y0 = (up ? 6 : 12) + k * 3;
      p.line(X(9), y0 + 3, X(tipX - 4 - k), y0 + (up ? 0 : 1), 1);
    }
    // 눈알 무늬 (겁주는 무늬)
    const ex = X(up ? 18 : 19), ey = up ? 11 : 15;
    p.flat(ell(ex + 0.5, ey + 0.5, 3.2, 3.2), 0); p.flat(ell(ex + 0.5, ey + 0.5, 2, 2), 1); p.dots([[ex, ey], [ex - sd, ey - 1]], 3);
    // 날개 뼈대(책 등)
    p.line(X(5), 11, X(tipX - 6), tipY + 1, 0);
    p.contour(uw, 0, false);
    // 다리 세 쌍
    for (const [y, l] of [[16, 5], [19, 6], [22, 5]]) p.line(X(3), y, X(3 + l), y + 3, 0);
  }
  // 몸통: 가슴 + 마디진 배
  const thorax = ell(32, 17, 5.5, 6.5);
  p.flat(thorax, 1); p.shine(thorax, 2, [-1, -1]); p.contour(thorax, 0, false);
  const segs = [[25, 5], [30, 4.4], [34.5, 3.6], [38.3, 2.6]];
  segs.forEach(([y, r], k) => { const m = ell(32, y, r, 2.8); p.flat(m, k % 2 ? 0 : 1); p.shine(m, 2, [0, -1]); });
  // 머리
  const head = ell(32, 9.5, 5, 4.4);
  p.flat(head, 0);
  for (const [ex, ey] of QUEEN_EYES) { p.flat(rect(ex, ey, 2, 2), 3); p.set(ex + 1, ey + 1, 2); p.set(ex - 1, ey - 1, 0); }
  p.dots([[30, 13], [34, 13], [30, 14], [34, 14]], 3); p.dots([[31, 14], [33, 14]], 0);
  p.dots([[31, 12], [32, 12]], 1);
  // 찢긴 종이 왕관
  p.flat(rect(27, 3, 10, 2), 3);
  for (const [x, h] of [[27, 2], [29, 3], [32, 4], [35, 3], [36, 2]]) p.line(x, 3, x, 3 - h, 3);
  p.line(27, 5, 36, 5, 2); p.dots([[30, 3], [34, 3]], 1);
  // 깃털 더듬이
  for (const sd of [-1, 1]) {
    p.curve(32 + sd * 3, 5, 32 + sd * 7, 0, 32 + sd * 14, 1, 0);
    for (let k = 0; k < 4; k++) p.set(32 + sd * (7 + k * 2), k < 2 ? 1 : 0, 0);
  }
  return p.rows();
}

// ================= 목판 거인 (앞에서) 48×52. 가슴 판에 ㄱ자 새김, 사본은 좌우 반대 =================
const box = (p, x, y, w, h, o = {}) => {
  const m = rect(x, y, w, h);
  p.flat(m, o.fill ?? 1);
  p.flat(rect(x, y, w, o.top ?? 2), o.hi ?? 2); p.flat(rect(x, y, 1, h), o.hi ?? 2);
  p.flat(rect(x, y + h - (o.bot ?? 2), w, o.bot ?? 2), 0); p.flat(rect(x + w - 1, y, 1, h), 0);
  p.rim(m, 0);
  return m;
};
export function giantRows(step, mirror) {
  const p = new Pix(48, 52);
  const a = step ? -1 : 1;
  // 다리와 발 (도장 받침)
  box(p, 13, 38, 8, 10 + a); box(p, 27, 38, 8, 10 - a);
  box(p, 10, 47 + a, 13, 5 - a, { top: 1, bot: 1 }); box(p, 25, 47 - a, 13, 5 + a, { top: 1, bot: 1 });
  // 팔과 주먹
  for (const sd of [-1, 1]) {
    const x = sd < 0 ? 1 : 39;
    box(p, x + 1, 18, 7, 16 + (sd * a > 0 ? 1 : 0));
    const fy = 33 + (sd * a > 0 ? 1 : 0);
    box(p, x - 1, fy, 10, 10, { top: 2 });
    p.line(x + 1, fy + 4, x + 7, fy + 4, 0); p.line(x + 1, fy + 7, x + 7, fy + 7, 0);
  }
  // 몸통 (목판)
  const body = box(p, 7, 12, 34, 28, { top: 3, bot: 3 });
  for (const y of [16, 22, 28, 34]) for (let x = 9; x < 39; x++) if (!rect(13, 17, 22, 17)(x, y)) p.set(x, y + (Math.sin(x * 0.7 + y) > 0.6 ? 1 : 0), 0);
  // 어깨 덩어리
  box(p, 3, 10, 10, 9, { top: 3 }); box(p, 35, 10, 10, 9, { top: 3 });
  // 가슴 판: 움푹 새긴 칸 + 도드라진 ㄱ자
  p.flat(rect(13, 17, 22, 17), 0);
  p.flat(rect(14, 32, 21, 2), 2); p.flat(rect(34, 18, 1, 15), 2);
  const M = (x, y, w, h) => rect(mirror ? 48 - x - w : x, y, w, h);
  const glyph = or(M(16, 20, 13, 4), M(25, 20, 4, 11), M(16, 27, 5, 3));
  p.flat(glyph, 2); p.shine(glyph, 3, [0, -1]); p.shine(glyph, 3, [-1, 0]);
  p.flat(and(glyph, (i, j) => !glyph(i + 1, j) || !glyph(i, j + 1)), 1);
  // 먹물 흘러내림
  for (const [x, l] of [[16, 5], [21, 3], [30, 6], [33, 2]]) p.line(x, 34, x, 34 + l, 0);
  // 목과 머리 (도장 손잡이)
  box(p, 19, 8, 10, 5, { top: 1, bot: 1 });
  const knob = ell(24, 5.5, 8.5, 5.5);
  p.flat(knob, 1); p.shine(knob, 2, [-1, -1]); p.flat(and(knob, (i, j) => j >= 8), 0); p.rim(knob, 0);
  // 새긴 얼굴: 눈두덩 + 빛나는 눈
  p.flat(rect(17, 4, 6, 3), 0); p.flat(rect(26, 4, 6, 3), 0);
  p.flat(rect(18, 5, 4, 1), 3); p.flat(rect(27, 5, 4, 1), 3);
  p.line(16, 3, 22, 4, 0); p.line(26, 4, 32, 3, 0);
  p.flat(rect(21, 8, 7, 1), 0); p.set(24, 9, 0); p.set(24, 10, 0);
  return p.rows();
}

// ================= 회색 날개 (위에서 본 큰 새) 72×44. pose 0 날개 올림, 1 내림, 2 내리꽂기 =================
export function wingRows(pose) {
  const p = new Pix(72, 44), C = 36;
  const feather = (x0, y0, x1, y1, r0, r1, dark) => {
    const m = capsule(x0, y0, x1, y1, r0, r1);
    p.flat(m, dark ? 0 : 1); if (!dark) p.shine(m, 2, [0, -1]); p.contour(m, 0);
    return m;
  };
  const wing = (sd, sh, wr, tip, tr) => {
    const X = x => C + sd * x;
    // 날개 판 + 뒷전 톱니 홈
    const trail = [], N = 8;
    for (let k = 0; k <= N; k++) { const t = k / N; trail.push([tip[0] + (tr[0] - tip[0]) * t, tip[1] + (tr[1] - tip[1]) * t]); }
    const mid = [(tip[0] + tr[0]) / 2 + 3, (tip[1] + tr[1]) / 2 + 4];
    const base = poly([[X(sh[0]), sh[1]], [X(wr[0]), wr[1]], [X(tip[0]), tip[1]], [X(mid[0]), mid[1]], [X(tr[0]), tr[1]]]);
    const notches = [];
    for (let k = 0; k < N; k++) {
      const [ax, ay] = trail[k], [bx, by] = trail[k + 1], mx = (ax + bx) / 2, my = (ay + by) / 2;
      const nx = wr[0] - mx, ny = wr[1] - my, L = Math.hypot(nx, ny) || 1;
      notches.push(poly([[X(ax), ay], [X(mx + nx / L * 3.2), my + ny / L * 3.2], [X(bx), by], [X(mx - nx / L * 2), my - ny / L * 2]]));
    }
    const m = sub(base, ...notches.filter((_, k) => k % 1 === 0).map((n, k) => (i, j) => n(i, j) && !base(i, j) ? false : n(i, j) && k % 2 === 1));
    p.flat(m, 1);
    // 앞전(팔) 밝은 띠
    p.flat(and(m, capsule(X(sh[0]), sh[1] + 2, X(wr[0]), wr[1] + 2, 1, 0.8)), 2);
    p.flat(and(m, capsule(X(wr[0]), wr[1] + 2, X(tip[0] - 4), tip[1] + 2, 0.8, 0.5)), 2);
    // 덮깃 비늘
    for (let k = 1; k < 5; k++) { const t = k / 5, x = X(sh[0] + (wr[0] - sh[0]) * t), y = sh[1] + (wr[1] - sh[1]) * t + 3; p.dots([[x, y], [x + sd, y + 1], [x + 2 * sd, y + 1]], 0); }
    // 깃 사이 선: 팔에서 뒷전 홈으로
    for (let k = 1; k < trail.length - 1; k += 2) {
      const [tx, ty] = trail[k], t = (k / trail.length);
      const bx = wr[0] + (sh[0] - wr[0]) * Math.max(0, t - 0.25) * 1.3, by = wr[1] + (sh[1] - wr[1]) * Math.max(0, t - 0.25) * 1.3 + 2;
      p.line(X(bx), by, X(tx), ty, 0);
    }
    // 깃 끝은 어둡게
    p.recolor(and(m, (i, j) => { for (const [tx, ty] of trail) if (Math.hypot(i - X(tx), j - ty) < 2.5) return true; return false; }), ['1'], 0);
  };
  if (pose === 0) for (const sd of [-1, 1]) wing(sd, [4, 13], [17, 4], [35, 1], [6, 26]);
  else if (pose === 1) for (const sd of [-1, 1]) wing(sd, [4, 14], [19, 11], [35, 22], [6, 28]);
  else for (const sd of [-1, 1]) wing(sd, [4, 13], [10, 18], [14, 38], [5, 30]);
  // 꽁지깃
  for (let k = -2; k <= 2; k++) feather(C + k * 1.5, 26, C + k * 3.2, pose === 2 ? 43 : 39, 2, 1.2, false);
  // 몸통
  const body = ell(C, pose === 2 ? 21 : 20, 6.5, pose === 2 ? 11 : 10);
  p.flat(body, 1); p.shine(body, 2, [-1, -1]);
  for (const [x, y] of [[C - 3, 19], [C + 2, 21], [C - 1, 24], [C + 3, 17]]) p.dots([[x, y], [x + 1, y + 1]], 0);
  p.contour(body, 0);
  // 머리, 볏, 부리
  const hy = pose === 2 ? 11 : 9;
  for (const [dx, h] of [[-2, 4], [0, 6], [2, 4]]) p.line(C + dx, hy - 2, C + dx * 2, hy - 2 - h, 0);
  const head = ell(C, hy, 5, 4.6);
  p.flat(head, 1); p.shine(head, 2, [0, -1]); p.contour(head, 0);
  p.dots([[C - 4, hy], [C - 3, hy], [C + 3, hy], [C + 4, hy]], 0); p.dots([[C - 3, hy - 1], [C + 3, hy - 1]], 3);
  const beak = poly([[C - 2.5, hy + 2], [C + 2.5, hy + 2], [C + 1.5, hy + 6], [C, hy + 8.5], [C - 1.5, hy + 6]]);
  p.flat(beak, 3); p.flat(and(beak, (i, j) => i >= C || j > hy + 5), 2); p.rim(beak, 0);
  return p.rows();
}

// ================= 쌍둥이 기준석 28×50. lit: 표지가 빛남 =================
export function stoneRows(lit) {
  const p = new Pix(28, 50);
  const plinth = rect(2, 43, 24, 7);
  p.flat(plinth, 1); p.flat(rect(2, 43, 24, 2), 2); p.flat(rect(2, 48, 24, 2), 0); p.rim(plinth, 0);
  const ob = poly([[6, 44], [22, 44], [20.5, 10], [14, 2], [7.5, 10]]);
  p.flat(ob, 1);
  p.flat(and(ob, (i, j) => i < 10 + (j - 10) * 0.03), 2);       // 왼쪽 면 (빛)
  p.flat(and(ob, (i, j) => i > 18 - (44 - j) * 0.03), 0);       // 오른쪽 면 (그늘)
  p.flat(and(ob, (i, j) => j < 10 && i >= 14), 0); p.flat(and(ob, (i, j) => j < 10 && i < 14), 2);
  p.line(7.5, 10, 20.5, 10, 0);
  // 금
  p.line(17, 30, 15, 34, 0); p.line(15, 34, 16, 38, 0); p.line(9, 14, 11, 17, 0);
  // 이끼
  p.each(and(ob, (i, j) => j > 38), (i, j) => { if (dither(i, j) < 0.3 && p.get(i, j) !== '0') p.set(i, j, 2); });
  // 측량 표지: 원 + 십자
  const cx = 14, cy = 22, ring = (i, j) => { const d = Math.hypot(i + 0.5 - cx, j + 0.5 - cy); return d <= 5.2 && d >= 3.8; };
  p.flat(ell(cx, cy, 5.2, 5.2), lit ? 2 : 1);
  p.flat(ring, lit ? 3 : 0);
  p.line(cx - 4, cy - 0.5, cx + 3, cy - 0.5, lit ? 3 : 0); p.line(cx - 0.5, cy - 4, cx - 0.5, cy + 3, lit ? 3 : 0);
  if (lit) { for (const [x, y] of [[cx, 14], [cx, 30], [6, cy], [21, cy], [8, 16], [19, 16], [8, 28], [19, 28]]) p.set(x, y, 3); p.rim(ring, 1); }
  return p.rows();
}

// ================= 먹짐승 (앞에서) 몸 80×44 + 다리 12×24 + 핵 14×14 =================
export function beastRows(k) {
  const p = new Pix(80, 44), C = 40;
  const body = or(ell(C, 26, 33, 15), ell(C - 14, 18, 14, 11), ell(C + 14, 18, 14, 11), ell(C, 14, 16, 11));
  p.flat(body, 0);
  // 젖은 먹의 윤기: 굵은 반사 줄
  p.flat(and(body, ell(C - 14, 14, 9, 4)), 1); p.flat(and(body, ell(C + 15, 14, 8, 3.5)), 1);
  p.line(C - 20, 12, C - 12, 10, 2); p.line(C + 10, 11, C + 18, 11, 2); p.dots([[C - 21, 13], [C + 19, 12]], 3);
  // 몸에 비친 측량 눈금
  for (let x = 14; x <= 66; x += 8) p.each(and(body, (i, j) => i === x && j > 20 && j < 38), (i, j) => { if (j % 2) p.set(i, j, 1); });
  for (const y of [26, 33]) p.each(and(body, (i, j) => j === y && (i < C - 12 || i > C + 12)), (i, j) => { if (i % 2) p.set(i, j, 1); });
  // 등의 먹 가시
  for (let x = 12; x <= 68; x += 7) {
    let top = 0; while (top < 44 && !body(x, top)) top++;
    const h = 5 + ((x * 3) % 4) + (k ? 1 : 0), lean = (x < C ? -1 : 1) * (k ? 2 : 1);
    p.flat(poly([[x - 2, top + 2], [x + lean, top - h], [x + 2, top + 2]]), 0);
    p.set(x + lean * 0.5, top - h * 0.5, 1);
  }
  // 아래로 흘러내리는 먹
  for (let x = 10; x <= 70; x += 5) {
    let bot = 43; while (bot > 0 && !body(x, bot)) bot--;
    const l = 2 + ((x * 7 + k * 3) % 5);
    p.line(x, bot, x, Math.min(43, bot + l), 0); if (l > 3) p.set(x, Math.min(43, bot + l), 1);
  }
  // 종이 탈 (얼굴): 금 간 지도 조각
  const mask = poly([[C - 9, 13], [C - 3, 10], [C + 4, 11], [C + 10, 14], [C + 9, 25], [C + 3, 30], [C - 3, 30], [C - 9, 25]]);
  p.flat(mask, 3); p.flat(and(mask, (i, j) => j > 24 || i > C + 6), 2);
  p.line(C - 6, 15, C + 7, 15, 2); p.line(C - 5, 20, C + 7, 21, 2); p.line(C - 1, 11, C - 1, 29, 2);
  p.contour(mask, 0, false);
  // 눈구멍과 빛나는 눈
  for (const sd of [-1, 1]) {
    p.flat(ell(C + sd * 4.5, 18, 3, 2.6), 0);
    p.set(C + sd * 4.5 - 0.5, 18, 3); p.set(C + sd * 4.5 - 0.5 + (k ? sd : 0), 17, 3);
  }
  // 이빨
  p.flat(rect(C - 6, 24, 13, 4), 0);
  for (let x = C - 5; x <= C + 6; x += 2) { p.set(x, 24, 3); p.set(x, 25, 3); p.set(x + 1, 27, 2); }
  p.line(C - 3, 12, C - 5, 16, 0); p.line(C + 6, 25, C + 8, 29, 0);
  return p.rows();
}
export function beastLegRows() {
  const p = new Pix(12, 24);
  const m = or(poly([[2, 0], [10, 0], [9, 19], [3, 19]]), rect(1, 18, 10, 4));
  p.flat(m, 0); p.line(4, 2, 4, 15, 1); p.line(5, 3, 5, 9, 2);
  p.dots([[9, 6], [9, 7], [2, 12]], 1);
  for (const x of [1, 4, 7, 10]) { p.set(x, 22, 3); p.set(x, 23, 2); }
  return p.rows();
}
export function coreRows() {
  const p = new Pix(14, 14);
  p.flat(ell(7, 7, 6, 6), 0); p.flat(ell(7, 7, 4.6, 4.6), 3); p.flat(ell(7.5, 7.5, 2.6, 2.6), 2); p.dots([[5, 5], [6, 4]], 3); p.set(8, 8, 1);
  for (const [x, y] of [[7, 0], [7, 13], [0, 7], [13, 7]]) p.set(x, y, 0);
  return p.rows();
}

// ================= 바스크 (측량국 감찰관) 24×36. pose 1: 큰 도장을 머리 위로 =================
export function baskRows(pose) {
  const raise = pose === 1, H = raise ? 44 : 36, O = raise ? 8 : 0;
  const q = new Pix(24, H), C = 12;
  const p = { flat: (m, v) => q.flat((i, j) => m(i, j - O), v), line: (x0, y0, x1, y1, v, t) => q.line(x0, y0 + O, x1, y1 + O, v, t), set: (i, j, v) => q.set(i, j + O, v), rim: (m, v) => q.rim((i, j) => m(i, j - O), v) };
  // 외투 (긴 자락)
  const coat = poly([[C - 5, 13], [C + 5, 13], [C + 7, 33], [C + 3, 35], [C - 3, 35], [C - 7, 33]]);
  p.flat(coat, 0); p.flat(and(coat, (i, j) => i < C - 2 && j > 15), 1);
  p.line(C, 16, C, 34, 1);
  for (const y of [18, 22, 26]) p.set(C + 1, y, 3);
  // 옷깃과 측량국 휘장
  p.flat(poly([[C - 3, 13], [C, 18], [C + 3, 13]]), 2); p.line(C, 14, C, 17, 0);
  p.flat(rect(C - 5, 19, 3, 3), 2); p.set(C - 4, 20, 0);
  // 다리, 구두
  p.flat(rect(C - 3, 33, 2, 2), 0); p.flat(rect(C + 1, 33, 2, 2), 0);
  // 머리
  const head = ell(C, 9.5, 3.6, 3.8);
  p.flat(head, 2); p.flat(and(head, (i, j) => j > 11), 1);
  // 안경 (반짝) + 콧수염
  p.flat(rect(C - 3, 8, 2, 2), 3); p.flat(rect(C + 1, 8, 2, 2), 3); p.line(C - 1, 8, C, 8, 0);
  p.set(C - 3, 8, 0); p.set(C + 1, 8, 0);
  p.line(C - 2, 12, C + 2, 12, 0); p.set(C - 3, 13, 0); p.set(C + 3, 13, 0);
  // 납작 모자 (넓은 챙)
  p.flat(rect(C - 6, 5, 13, 2), 0); p.flat(rect(C - 4, 1, 9, 4), 0); p.line(C - 3, 2, C + 3, 2, 1); p.line(C - 4, 4, C + 4, 4, 2);
  if (!raise) {
    // 한 손에 서류 가방, 한 손은 뒷짐
    p.flat(rect(C - 9, 17, 3, 9), 0); p.flat(rect(C + 6, 17, 3, 7), 0);
    const bag = rect(C + 4, 24, 8, 7); p.flat(bag, 1); p.flat(rect(C + 4, 24, 8, 1), 2); p.rim(bag, 0); p.flat(rect(C + 7, 22, 2, 2), 0); p.set(C + 8, 27, 3);
  } else {
    // 두 팔을 들어 큰 도장
    p.line(C - 5, 15, C - 9, 4, 1, 2); p.line(C - 9, 4, C - 7, -2, 1, 2); p.line(C + 5, 15, C + 9, 4, 1, 2); p.line(C + 9, 4, C + 7, -2, 1, 2); p.flat(rect(C - 8, -3, 2, 2), 2); p.flat(rect(C + 7, -3, 2, 2), 2);
    p.flat(rect(C - 1, -3, 3, 2), 0);
    const st = rect(C - 9, -7, 19, 4); p.flat(st, 2); p.flat(rect(C - 9, -7, 19, 1), 3); p.flat(rect(C - 9, -4, 19, 1), 1); p.rim(st, 0);
    p.flat(rect(C - 2, -6, 5, 1), 0);
  }
  return q.rows();
}

function stamp(rows, part, cx, cy) {
  const g = rows.map(r => r.split('')), h = part.length, w = part[0].length, x0 = cx - (w >> 1), y0 = cy - (h >> 1);
  for (let j = -1; j <= h; j++) for (let i = -1; i <= w; i++) {
    const on = (a, b) => a >= 0 && b >= 0 && a < w && b < h && part[b][a] !== '.';
    const X = x0 + i, Y = y0 + j; if (Y < 0 || Y >= g.length || X < 0 || X >= g[0].length) continue;
    if (on(i, j)) g[Y][X] = part[j][i]; else if (on(i - 1, j) || on(i + 1, j) || on(i, j - 1) || on(i, j + 1)) g[Y][X] = '0';
  }
  return g.map(r => r.join(''));
}
export function PREVIEW() {
  let full = boarRows(0); for (const [x, y] of BOAR_PLATES) full = stamp(full, plateRows(), x, y);
  const beastFull = (() => { let g = beastRows(0).map(r => '..........' + r + '..........'); g = g.concat(Array(14).fill('.'.repeat(100))); const L = beastLegRows(); for (const [dx, dy] of [[-26, 0], [-10, 2], [10, 2], [26, 0]]) { const x0 = 50 + dx - 6, y0 = 44 - 24 + 12 + dy; const gg = g.map(r => r.split('')); for (let j = 0; j < L.length; j++) for (let i = 0; i < 12; i++) if (L[j][i] !== '.' && gg[y0 + j]) gg[y0 + j][x0 + i] = L[j][i]; g = gg.map(r => r.join('')); } return g; })();
  return [['boar', full], ['queen', queenRows(0)], ['giant', giantRows(0, false)], ['wing', wingRows(0)], ['stones', stoneRows(true)], ['beast', beastFull], ['bask', baskRows(1)]];
}

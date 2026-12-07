// 마지막 추격: 바스크가 잉크(진짜 지도)를 낚아채 등기실로 달아남. 조작은 방향키만.
// 방마다 한 구간. 떨어지거나 쓰러지거나 놓치면 그 구간(방) 처음부터 (game.restartChase).
//  1 회랑   : 지나온 바닥이 차례로 무너짐(뒤에서 쫓아옴). 바스크가 앞길에 물병을 던짐(그림자 → 깨짐).
//  2 수조   : 먹물이 밀려왔다(J→j) 빠지기를 되풀이. 빠졌을 때 건넘. 바스크가 지나간 섬 몇 개를 가라앉힘.
//  3 큰 홀  : 잉크가 먹을 뿜어 눈이 먼 바스크가 홀 둘레를 헤맴. 달리는 바스크에 닿으면 밀쳐짐.
//             잉크가 물어 비틀거릴 때만 붙잡을 수 있음. 앞에서 다가가면 돌아서 달아남.
//             시간이 지나면 등기함으로 향해 '등기 중'(막대) — 그 사이가 마지막 기회. 등기함 앞에 버티면 물병이 잦아짐.
import { Ent } from './entity.js';
import { NPC, INK } from '../gfx/sprites.js';
import { SHADES } from '../core/palette.js';
import { sfx } from '../core/audio.js';

const PX = (c, r) => [(c + 1) * 16 + 8, (r + 1) * 16 + 12];   // 안쪽 칸 → 발 위치

/** 바스크가 던지는 물병: 0.8초 동안 그림자가 커지고 깨짐 */
export class Bottle extends Ent {
  constructor(fx, fy, tx, ty) { super(tx, ty); this.fx = fx; this.fy = fy; this.t = 0; this.dur = 0.8; this.layer = -1; this.splashT = 0; this.chase = true; }
  update(G, dt) {
    if (G.busy || G.dialog.active) return;
    this.t += dt;
    if (this.splashT > 0) { this.splashT -= dt; if (this.splashT <= 0) this.dead = true; return; }
    if (this.t >= this.dur) {
      this.splashT = 0.35; sfx('splash'); G.debris(this.x, this.y - 2, [1, 2], 6);
      const p = G.player;
      if (p.fall <= 0 && Math.hypot(p.x - this.x, (p.y - 3) - this.y) < 12 && p.hurt(G, 1, this.x, this.y)) {
        p.kb = 0; p.slowT = 0.7;                         // 밀려나지 않고(구덩이 옆이라) 잠깐 느려짐
        if (!G.flags.chase_bottle_said) { G.flags.chase_bottle_said = true; G.toast('물에 젖어 발이 미끄럽다!'); }
      }
    }
  }
  draw(ctx) {
    const k = Math.min(1, this.t / this.dur);
    if (this.splashT > 0) {
      ctx.fillStyle = SHADES[1];
      const r = 6 + (0.35 - this.splashT) * 30;
      for (let a = 0; a < Math.PI * 2; a += 0.5) ctx.fillRect(Math.round(this.x + Math.cos(a) * r), Math.round(this.y + Math.sin(a) * r * 0.6), 2, 2);
      return;
    }
    // 바닥 그림자 (점점 커짐)
    const w = Math.round(4 + k * 10);
    ctx.fillStyle = SHADES[Math.floor(this.t * 12) % 2 ? 0 : 1];
    ctx.fillRect(Math.round(this.x - w / 2), Math.round(this.y - 1), w, 3);
    // 날아가는 병
    const bx = this.fx + (this.x - this.fx) * k, by = this.fy + (this.y - this.fy) * k - Math.sin(k * Math.PI) * 26;
    ctx.fillStyle = SHADES[0]; ctx.fillRect(Math.round(bx - 2), Math.round(by - 6), 5, 6);
    ctx.fillStyle = SHADES[3]; ctx.fillRect(Math.round(bx - 1), Math.round(by - 5), 2, 3);
    ctx.fillStyle = SHADES[0]; ctx.fillRect(Math.round(bx - 1), Math.round(by - 8), 3, 2);
  }
}

/** 잉크를 움켜쥔 바스크 */
export class Chaser extends Ent {
  constructor(x, y) { super(x, y); this.t = 0; this.hw = 6; this.hh = 10; this.stumble = 0; this.warnT = 0; this.reg = 0; this.solid = false; this.face = 1; }
  draw(ctx) {
    if (this.hidden) return;
    const b = NPC.bask, run = this.stumble > 0 ? 0 : Math.floor(this.t * 10) % 2;
    const sx = this.stumble > 0 ? (Math.floor(this.t * 24) % 2 ? 1 : -1) : 0;
    const x = Math.round(this.x + sx), y = Math.round(this.y - run);
    ctx.drawImage(b, x - Math.round(b.width / 2), y - b.height + 1);
    // 품에서 버둥거리는 잉크
    const ix = x + this.face * 6 - 6, iy = y - 18 + (Math.floor(this.t * 14) % 2);
    ctx.save(); ctx.translate(ix + 6, iy + 6); ctx.scale(0.75, 0.75); ctx.drawImage(INK.a, -6, -6); ctx.restore();
    if (this.warnT > 0 || this.stumble > 0) {   // 잉크가 무는 순간
      ctx.fillStyle = SHADES[0]; ctx.fillRect(x - 6, y - b.height - 11, 11, 10); ctx.fillStyle = SHADES[3]; ctx.fillRect(x - 5, y - b.height - 10, 9, 8);
      ctx.fillStyle = SHADES[0]; ctx.fillRect(x - 1, y - b.height - 9, 2, 4); ctx.fillRect(x - 1, y - b.height - 4, 2, 1);
    }
    if (this.reg > 0) {                          // 등기 중 막대
      ctx.fillStyle = SHADES[0]; ctx.fillRect(x - 13, y - b.height - 8, 26, 5);
      ctx.fillStyle = SHADES[3]; ctx.fillRect(x - 12, y - b.height - 7, Math.round(24 * this.reg), 3);
    }
  }
}

// ---------- 길(폴리라인) 도우미 ----------
function polyLen(pts) { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return L; }
function polyAt(pts, s) {
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], l = Math.hypot(x1 - x0, y1 - y0);
    if (s <= l || i === pts.length - 1) { const k = l ? Math.max(0, Math.min(1, s / l)) : 0; return [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k]; }
    s -= l;
  }
  return pts[pts.length - 1];
}
function polyNearest(pts, x, y) {   // 길 위에서 가장 가까운 자리까지의 거리(s)
  let best = 0, bd = 1e9, acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], l = Math.hypot(x1 - x0, y1 - y0) || 1;
    const k = Math.max(0, Math.min(1, ((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / (l * l)));
    const px = x0 + (x1 - x0) * k, py = y0 + (y1 - y0) * k, d = Math.hypot(px - x, py - y);
    if (d < bd) { bd = d; best = acc + k * l; }
    acc += l;
  }
  return best;
}

/** 구간 진행 (방마다 하나) */
export class ChaseCtl extends Ent {
  constructor(G, spec) {
    super(0, 0);
    this.spec = spec; this.kind = spec.kind; this.t = 0; this.layer = -2; this.hw = 0; this.hh = 0; this.solid = false;
    this.bask = G.spawn(new Chaser(...PX(...spec.baskStart)));
    this.throwT = spec.throwFirst ?? 2.2;
    this.over = false;
    if (this.kind === 'corridor') this.setupCorridor(G);
    if (this.kind === 'tide') this.setupTide(G);
    if (this.kind === 'hall') this.setupHall(G);
  }
  rect() { return [-99, -99, -98, -98]; }

  // ===== 1 회랑: 무너지는 바닥 =====
  setupCorridor(G) {
    const s = this.spec;
    this.path = s.path.map(([c, r]) => PX(c, r));
    this.L = polyLen(this.path);
    // 바닥 칸마다 무너지는 순서(길 위에서 가장 가까운 자리)
    this.fall = [];
    for (let r = 0; r < 9; r++) for (let c = 0; c < 14; c++) {
      const tx = c + 1, ty = r + 1;
      if (G.room.tile(tx, ty) !== '_') continue;
      const [x, y] = PX(c, r);
      this.fall.push({ tx, ty, s: polyNearest(this.path, x, y - 4), gone: false });
    }
    this.front = -s.headStart;       // 무너진 앞머리(길 위 거리, px)
    this.bs = s.baskLead;            // 바스크 위치(길 위 거리)
    this.moveBaskOnPath(this.bs);
  }
  updateCorridor(G, dt) {
    const s = this.spec, p = G.player;
    this.front += s.collapse * dt;
    for (const f of this.fall) {
      if (f.gone || f.s > this.front) continue;
      f.gone = true; G.room.setTile(f.tx, f.ty, 'P'); G.debris(f.tx * 16 + 8, f.ty * 16 + 8, [1, 2], 4);
      if (Math.random() < 0.3) sfx('collapse');
    }
    // 바스크: 솔보다 늘 앞(lead)에서 달림
    const ps = polyNearest(this.path, p.x, p.y);
    const want = ps + s.lead;
    const sp = this.bs < want ? 84 : 46;
    this.bs = Math.min(this.L + 40, this.bs + sp * dt);
    this.moveBaskOnPath(this.bs);
    // 물병: 솔 앞쪽 길 위
    this.throwT -= dt;
    if (this.throwT <= 0 && this.bs < this.L - 8) {
      this.throwT = s.throwEvery;
      const [tx, ty] = polyAt(this.path, Math.min(this.L - 4, ps + s.throwAhead));
      G.spawn(new Bottle(this.bask.x, this.bask.y - 16, tx, ty - 2)); sfx('swing');
    }
  }
  moveBaskOnPath(sv) {
    const b = this.bask;
    if (sv >= this.L) { b.hidden = true; b.x = -50; return; }     // 문 밖으로 빠져나감
    const [x, y] = polyAt(this.path, sv);
    if (Math.abs(x - b.x) > 0.1) b.face = x > b.x ? 1 : -1;
    b.x = x; b.y = y;
  }
  // 무너지기 직전 칸: 떨림
  drawCorridor(ctx) {
    ctx.fillStyle = SHADES[1];
    for (const f of this.fall) {
      if (f.gone || f.s > this.front + 22) continue;
      const j = Math.floor(this.t * 20 + f.tx) % 2;
      const X = f.tx * 16, Y = f.ty * 16;
      ctx.fillRect(X + 3 + j, Y + 4, 5, 1); ctx.fillRect(X + 7 + j, Y + 5, 1, 5); ctx.fillRect(X + 8, Y + 10 - j, 5, 1); ctx.fillRect(X + 11, Y + 2 + j, 1, 4);
    }
  }

  // ===== 2 수조: 밀물·썰물 =====
  setupTide(G) {
    const s = this.spec;
    this.tiles = [];
    for (let r = 0; r < 9; r++) for (let c = 0; c < 14; c++) if (G.room.tile(c + 1, r + 1) === 'J') this.tiles.push([c + 1, r + 1]);
    this.sunk = new Set();
    this.phase = 'in'; this.pt = s.firstIn;   // 처음엔 잠겨 있다가 곧 빠짐
    this.setTide(G, true);
    this.path = s.path.map(([c, r, dry]) => [...PX(c, r), dry]); this.wi = 0;   // dry: 섬 안 이동(물때 상관없음)
    const [bx, by] = this.path[0]; this.bask.x = bx; this.bask.y = by;
  }
  setTide(G, flood) {
    for (const [tx, ty] of this.tiles) G.room.setTile(tx, ty, flood || this.sunk.has(tx + ',' + ty) ? 'j' : 'J');
  }
  get dryLeft() { return this.phase === 'out' ? this.pt + this.spec.warn : this.phase === 'warn' ? this.pt : 0; }
  updateTide(G, dt) {
    const s = this.spec;
    this.pt -= dt;
    if (this.pt <= 0) {
      if (this.phase === 'in') { this.phase = 'out'; this.pt = s.out; this.setTide(G, false); sfx('splash'); }
      else if (this.phase === 'out') { this.phase = 'warn'; this.pt = s.warn; }
      else { this.phase = 'in'; this.pt = s.in; this.setTide(G, true); sfx('splash'); G.shake(0.2, 1); }
    }
    // 바스크: 섬에서 섬으로, 물이 빠졌을 때만 건넘
    const b = this.bask;
    if (this.wi >= this.path.length - 1) { if (!b.hidden) { b.y -= 70 * dt; if (b.y < 8) b.hidden = true; } return; }
    const [x1, y1] = this.path[this.wi + 1], d = Math.hypot(x1 - b.x, y1 - b.y);
    if (!this.moving) {
      if (!this.path[this.wi + 1][2] && (this.phase !== 'out' || this.dryLeft < d / 64 + 0.4)) return;
      this.moving = true;
    }
    const sp = 64 * dt;
    if (d <= sp) {
      b.x = x1; b.y = y1; this.wi++; this.moving = false;
      for (const dr of s.drops || []) if (dr.after === this.wi && !this.sunk.has(dr.tiles[0].join())) this.sink(G, dr.tiles);
    } else { b.face = x1 > b.x ? 1 : -1; b.x += (x1 - b.x) / d * sp; b.y += (y1 - b.y) / d * sp; }
  }
  sink(G, tiles) {
    // 솔이 이미 그 섬 위에 있으면 안 가라앉힘 (먼저 지나간 것)
    const p = G.player, ptx = Math.floor(p.x / 16), pty = Math.floor((p.y - 3) / 16);
    if (tiles.some(([c, r]) => c + 1 === ptx && r + 1 === pty)) return;
    for (const [c, r] of tiles) { const tx = c + 1, ty = r + 1; this.sunk.add(tx + ',' + ty); this.tiles.push([tx, ty]); G.room.setTile(tx, ty, 'j'); G.debris(tx * 16 + 8, ty * 16 + 8, [2, 1], 4); }
    sfx('collapse'); G.shake(0.3, 1);
    if (!G.flags.chase_sink_said) { G.flags.chase_sink_said = true; G.toast('바스크가 디딤돌을 걷어차 가라앉혔다!'); }
  }
  drawTide(ctx) {
    if (this.phase !== 'warn' && !(this.phase === 'in' && this.pt < 0.25)) return;
    // 밀려오기 직전: 마른 바닥 위로 물결 무늬
    ctx.fillStyle = SHADES[1];
    const k = Math.floor(this.t * 6) % 3;
    for (const [tx, ty] of this.tiles) {
      if (this.sunk.has(tx + ',' + ty)) continue;
      const X = tx * 16, Y = ty * 16;
      ctx.fillRect(X + 2 + k * 3, Y + 4, 5, 1); ctx.fillRect(X + 8 - k * 2, Y + 10, 6, 1);
    }
  }

  // ===== 3 큰 홀: 둘레를 헤매는 바스크 =====
  setupHall(G) {
    const s = this.spec;
    this.ring = s.ring.map(([c, r]) => PX(c, r)); this.ring.push(this.ring[0]);
    this.L = polyLen(this.ring);
    this.bs = s.baskS; this.dir = 1; this.hes = 0; this.turnCd = 0;
    this.stumbles = s.stumbles.slice();
    this.regS = s.regS;
    [this.bask.x, this.bask.y] = polyAt(this.ring, this.bs);
  }
  updateHall(G, dt) {
    const s = this.spec, b = this.bask, p = G.player;
    if (this.over) return;
    const dP = Math.hypot(p.x - b.x, p.y - b.y);
    if (b.reg > 0) {                       // 등기 중: 붙잡을 마지막 기회
      b.reg += dt / s.regTime;
      if (dP < 15) return this.caught(G);
      if (b.reg >= 1) { this.over = true; G.event('chase_fail'); }
      this.throwBottles(G, dt, 0.9);
      return;
    }
    if (b.warnT > 0) { b.warnT -= dt; if (b.warnT <= 0) { b.stumble = s.stumbleTime; sfx('ink_squeak'); } }
    if (this.stumbles.length && this.t >= this.stumbles[0]) { this.stumbles.shift(); b.warnT = 0.35; }
    if (b.stumble > 0) { b.stumble -= dt; if (dP < 15) return this.caught(G); return; }   // 잉크가 문 틈: 붙잡을 기회
    // 달리는 동안 몸이 닿으면 밀쳐 냄 (붙잡지 못함)
    if (this.shoveCd > 0) this.shoveCd -= dt;
    if (dP < 13 && !(this.shoveCd > 0)) {
      this.shoveCd = 0.5; const d = dP || 1;
      p.slowT = 0.8; sfx('push'); G.shake(0.15, 1);   // 밀쳐져 휘청 (구덩이 옆이라 튕겨 내지는 않음)
      if (!G.flags.chase_shove_said) { G.flags.chase_shove_said = true; G.toast('달리는 바스크에게 밀쳐졌다! 비틀거릴 때를 노리자.'); }
    }
    const ps = polyNearest(this.ring, p.x, p.y);
    const dash = this.t >= s.regAfter;
    if (dash && !this.dashSaid) {
      this.dashSaid = true;
      // 솔이 사이에 없는 쪽으로 등기함까지
      const fw = (((this.regS - this.bs) % this.L) + this.L) % this.L, pw = (((ps - this.bs) % this.L) + this.L) % this.L;
      this.dir = pw < fw ? -1 : 1;
      if (!G.flags.chase_reg_said) { G.flags.chase_reg_said = true; G.toast('바스크가 등기함 쪽으로 방향을 잡았다!'); }
    }
    if (this.hes > 0) { this.hes -= dt; return; }
    // 앞에서 다가오면 돌아섬 (소리를 듣고). 등기함으로 향할 때는 안 돌아섬
    if (this.turnCd > 0) this.turnCd -= dt;
    if (!dash) {
      const ahead = (((ps - this.bs) * this.dir) % this.L + this.L) % this.L;
      const [qx, qy] = polyAt(this.ring, ps), onRing = Math.hypot(qx - p.x, qy - p.y) < 30;
      if (onRing && ahead < s.turnDist && this.turnCd <= 0) { this.dir = -this.dir; this.hes = s.hesitate; this.turnCd = 1.2; return; }
    }
    const prev = this.bs;
    this.bs = ((this.bs + this.dir * s.speed * dt) % this.L + this.L) % this.L;
    const crossed = this.dir > 0 ? (prev <= this.regS && this.bs >= this.regS && this.bs - prev < 20) : (prev >= this.regS && this.bs <= this.regS && prev - this.bs < 20);
    const [x, y] = polyAt(this.ring, this.bs);
    if (Math.abs(x - b.x) > 0.1) b.face = x > b.x ? 1 : -1;
    b.x = x; b.y = y;
    if (crossed && dash) {
      const [rx, ry] = polyAt(this.ring, this.regS); b.x = rx; b.y = ry; b.reg = 0.001; sfx('slam');
      G.toast('바스크가 등기함에 지도를 넣으려 한다!');
    }
    // 물병: 등기함 가까이에 버티고 있으면 더 자주
    const nearReg = Math.hypot(p.x - 120, p.y - 44) < 70;
    this.throwBottles(G, dt, dash && nearReg ? 0.9 : s.throwEvery);
  }
  throwBottles(G, dt, every) {
    const b = this.bask, p = G.player;
    this.throwT -= dt;
    if (this.throwT > 0) return;
    this.throwT = every;
    const tx = Math.max(24, Math.min(232, p.x + this.pvx * 0.6)), ty = Math.max(30, Math.min(156, p.y + this.pvy * 0.6));
    G.spawn(new Bottle(b.x, b.y - 16, tx, ty - 2)); sfx('swing');
  }
  caught(G) { this.over = true; G.event('chase_caught', this.bask); }

  update(G, dt) {
    if (G.busy || G.dialog.active || this.over) return;
    this.t += dt; this.bask.t += dt;
    const p = G.player;   // 솔의 움직임 (물병을 앞질러 던질 때)
    if (this.lpx !== undefined && dt > 0) { this.pvx = (p.x - this.lpx) / dt; this.pvy = (p.y - this.lpy) / dt; } else { this.pvx = 0; this.pvy = 0; }
    this.lpx = p.x; this.lpy = p.y;
    if (this.kind === 'corridor') this.updateCorridor(G, dt);
    else if (this.kind === 'tide') this.updateTide(G, dt);
    else this.updateHall(G, dt);
  }
  draw() {}
  drawUnder(ctx) {
    if (this.kind === 'corridor') this.drawCorridor(ctx);
    if (this.kind === 'tide') this.drawTide(ctx);
  }
}

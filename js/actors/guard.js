// 측량국 캠프: 창병(시야로 지킴), 깡통 더미(소리로 꾀어냄), 뱃사공 배
// - 창병은 바라보는 쪽으로 부채꼴 시야를 가짐. 벽·목책·상자·수풀에 가려지면 못 봄
// - 시야 안에 잠깐(0.35초) 머물면 들킴 → 방 입구로 쫓겨남. 시야는 바닥에 점 무늬로 보임
// - 깡통 더미가 울리면 가까운 창병이 그쪽으로 가서 두리번거리다 제자리로 돌아감
import { Ent, moveBox, DIRS } from './entity.js';
import { GUARD, CANS } from '../gfx/sprites.js';
import { SHADES } from '../core/palette.js';
import { sfx } from '../core/audio.js';

export const SIGHT = 76, HALF = 0.56;       // 시야 길이, 반각(약 32도)
const ANG = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };
const RAYS = 19;

function angDiff(a, b) { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }
const dirFromAng = a => { const d = angDiff(a, 0); return Math.abs(d) < Math.PI / 4 ? 'right' : Math.abs(d) > Math.PI * 3 / 4 ? 'left' : d > 0 ? 'down' : 'up'; };

/** 시야를 가리는 칸: 막힌 칸 중 물·구덩이가 아닌 것 */
export function sightBlocked(G, x, y) {
  const inf = G.room.info(Math.floor(x / 16), Math.floor(y / 16));
  if (!inf) return true;
  return !!(inf.solid && !inf.water);
}

export class Guard extends Ent {
  /** o: { route: [[tx,ty],...] (두 곳 이상이면 오감), look: ['left','up',...] (서서 돌아봄), wait } */
  constructor(x, y, o = {}) {
    super(x, y);
    this.solid = true; this.hw = 6; this.hh = 10; this.guard = true;
    this.route = (o.route || []).map(([tx, ty]) => [tx * 16 + 8, ty * 16 + 15]);
    this.look = o.look || [o.face || 'down'];
    this.lookDur = o.lookDur || 1.8;
    this.home = { x, y };
    this.face = ANG[this.look[0]] ?? Math.PI / 2;
    this.ri = this.route.length > 1 ? 1 : 0; this.li = 0; this.lt = 0;
    this.state = 'post';        // post | check | search | back
    this.notice = 0; this.t = Math.random(); this.walkT = 0; this.moving = false;
    this.speed = o.speed || 34; this.pauseT = 0; this.rays = new Float32Array(RAYS);
    this.emote = null;
  }
  eye() { return [this.x, this.y - 8]; }
  dirName() { return dirFromAng(this.face); }

  update(G, dt) {
    this.t += dt;
    if (this.emote) { this.emote.t -= dt; if (this.emote.t <= 0) this.emote = null; }
    this.castRays(G);
    if (G.busy || G.caught) { this.moving = false; return; }
    this.think(G, dt);
    this.watch(G, dt);
  }

  think(G, dt) {
    this.moving = false;
    if (this.state === 'post') {
      if (this.route.length > 1) {
        if (this.pauseT > 0) { this.pauseT -= dt; this.turnTo(this.route[this.ri], dt, 6); return; }
        if (this.walkTo(G, this.route[this.ri], dt)) { this.ri = (this.ri + 1) % this.route.length; this.pauseT = 0.9; }
      } else {
        // 서서 지킴: 정해진 쪽들을 차례로 돌아봄
        this.lt += dt;
        if (this.lt > this.lookDur) { this.lt = 0; this.li = (this.li + 1) % this.look.length; }
        this.turnAng(ANG[this.look[this.li]], dt, 5);
      }
    } else if (this.state === 'check') {
      const n = this.noise, d = Math.hypot(n.x - this.x, n.y - this.y);
      if (d < 22 || this.walkTo(G, n, dt, 22) === 'stuck') { this.state = 'search'; this.st = 0; this.base = Math.atan2(n.y - this.y + 8, n.x - this.x); }
    } else if (this.state === 'search') {
      // 소리 난 쪽을 중심으로 두리번
      this.st += dt;
      const k = Math.floor(this.st / 1.1) % 4, off = [0, -0.9, 0, 0.9][k];
      this.turnAng(this.base + off, dt, 6);
      if (this.st > 4.2) { this.state = 'back'; this.setEmote('…', 1.2); }
    } else if (this.state === 'back') {
      const goal = this.route.length > 1 ? this.route[this.ri] : [this.home.x, this.home.y];
      const r = this.walkTo(G, goal, dt);
      if (r === true || r === 'stuck') {
        if (this.route.length <= 1) { this.x = this.home.x; this.y = this.home.y; this.li = 0; this.lt = 0; }
        this.state = 'post';
      }
    }
  }

  /** 목표로 걸어감. 도착하면 true, 막혀서 못 가면 'stuck' */
  walkTo(G, goal, dt, stopAt = 1) {
    const gx = goal.x ?? goal[0], gy = goal.y ?? goal[1];
    const dx = gx - this.x, dy = gy - this.y, d = Math.hypot(dx, dy);
    if (d <= stopAt) return true;
    this.turnTo([gx, gy], dt, 8);
    const s = Math.min(d - stopAt + 0.01, this.speed * dt);
    const ox = this.x, oy = this.y;
    // 가로세로 나눠 걷기 (먼저 긴 쪽)
    const mx = dx / d * s, my = dy / d * s;
    moveBox(G, this, mx, my, { ignore: o => o === G.player });   // 밀어 비켜 가기(nudge)는 안 씀: 펜 벽에 막혔을 때 상자 속으로 밀려 들어갔었음
    this.moving = true; this.walkT += dt;
    if (Math.hypot(this.x - ox, this.y - oy) < s * 0.2) { this.stuckT = (this.stuckT || 0) + dt; if (this.stuckT > 0.8) { this.stuckT = 0; return 'stuck'; } }
    else this.stuckT = 0;
    return false;
  }
  turnTo(pt, dt, rate) { const [x, y] = pt.x !== undefined ? [pt.x, pt.y] : pt; this.turnAng(Math.atan2(y - this.y, x - this.x), dt, rate); }
  turnAng(a, dt, rate) { const d = angDiff(a, this.face); this.face += Math.sign(d) * Math.min(Math.abs(d), rate * dt); }

  castRays(G) {
    const [ex, ey] = this.eye();
    for (let i = 0; i < RAYS; i++) {
      const a = this.face - HALF + (i / (RAYS - 1)) * HALF * 2, c = Math.cos(a), s = Math.sin(a);
      let r = 4;
      for (; r < SIGHT; r += 3) if (sightBlocked(G, ex + c * r, ey + s * r)) break;
      this.rays[i] = Math.min(r, SIGHT);
    }
  }
  /** (x, y)가 시야 안인가 */
  sees(x, y) {
    const [ex, ey] = this.eye(), dx = x - ex, dy = y - ey, d = Math.hypot(dx, dy);
    if (d > SIGHT) return false;
    if (d < 12) return true;
    const da = angDiff(Math.atan2(dy, dx), this.face);
    if (Math.abs(da) > HALF) return false;
    const i = Math.round((da + HALF) / (HALF * 2) * (RAYS - 1));
    return d <= this.rays[i] + 2;
  }
  watch(G, dt) {
    const p = G.player;
    if (!p || p.fall > 0 || G.graceT > 0) return;   // 화면에 막 들어온 1.5초는 봐줌
    // 몸 위·아래 두 점 중 하나라도 보이면
    const seen = this.sees(p.x, p.y - 3) || this.sees(p.x, p.y - 12);
    if (seen) {
      this.notice += dt;
      if (!this.emote) this.setEmote('?', 0.4);
      if (this.notice >= 0.35) { this.notice = 0; this.setEmote('!', 2); G.caughtBy(this); }
    } else this.notice = Math.max(0, this.notice - dt * 0.5);
  }
  hear(x, y) {
    if (this.state === 'check' || Math.hypot(x - this.x, y - this.y) > 120) return false;
    this.noise = { x, y }; this.state = 'check'; this.setEmote('?', 1.2);
    return true;
  }
  hit(G) { this.setEmote('!', 2); G.caughtBy(this); }
  setEmote(ch, t) { this.emote = { ch, t }; }

  // 바닥에 시야 (점 무늬)
  drawUnder(ctx) {
    const [ex, ey] = this.eye();
    ctx.fillStyle = SHADES[this.notice > 0 ? 0 : 1];
    const ph = Math.floor(this.t * 4) % 2;
    for (let i = 0; i < RAYS; i++) {
      const a = this.face - HALF + (i / (RAYS - 1)) * HALF * 2, c = Math.cos(a), s = Math.sin(a);
      const len = this.rays[i];
      for (let r = 10 + ((i + ph) % 2) * 3; r < len; r += 6) ctx.fillRect(Math.round(ex + c * r), Math.round(ey + 8 + s * r), 1, 1);
      // 시야 끝 테두리
      if (len >= SIGHT - 1) ctx.fillRect(Math.round(ex + c * len), Math.round(ey + 8 + s * len), 2, 1);
    }
  }
  draw(ctx) {
    const d = this.dirName(), step = this.moving ? Math.floor(this.walkT * 6) % 2 : 0;
    const img = GUARD[d][step];
    ctx.fillStyle = SHADES[1]; ctx.fillRect(Math.round(this.x - 5), Math.round(this.y), 10, 1);
    ctx.drawImage(img, Math.round(this.x - img.width / 2), Math.round(this.y - img.height + 1));
    if (this.emote) {
      const X = Math.round(this.x - 5), Y = Math.round(this.y - 34);
      ctx.fillStyle = SHADES[0]; ctx.fillRect(X, Y, 11, 10); ctx.fillStyle = SHADES[3]; ctx.fillRect(X + 1, Y + 1, 9, 8);
      ctx.fillStyle = SHADES[0];
      if (this.emote.ch === '!') { ctx.fillRect(X + 5, Y + 2, 1, 4); ctx.fillRect(X + 5, Y + 7, 1, 1); }
      else if (this.emote.ch === '?') { ctx.fillRect(X + 4, Y + 2, 3, 1); ctx.fillRect(X + 7, Y + 3, 1, 1); ctx.fillRect(X + 6, Y + 4, 1, 1); ctx.fillRect(X + 5, Y + 5, 1, 1); ctx.fillRect(X + 5, Y + 7, 1, 1); }
      else { ctx.fillRect(X + 2, Y + 5, 1, 1); ctx.fillRect(X + 5, Y + 5, 1, 1); ctx.fillRect(X + 8, Y + 5, 1, 1); }
    }
  }
}

/** 빈 깡통 더미: 칼로 치거나 잉크가 부딪치면 와르르 → 가까운 창병이 보러 옴 */
export class Cans extends Ent {
  constructor(x, y) { super(x, y); this.hw = 7; this.hh = 8; this.down = 0; this.solid = true; }
  ring(G) {
    if (this.down > 0) return false;
    this.down = 6; sfx('clatter'); G.shake(0.2, 1);
    let n = 0;
    for (const e of G.ents) if (e.guard && e.hear(this.x, this.y - 4)) n++;
    if (!G.flags.cans_said) { G.flags.cans_said = true; G.toast(n ? '와르르! 창병이 소리 난 쪽으로 간다.' : '와르르! 깡통이 굴러갔다.'); }
    return true;
  }
  hit(G) { this.ring(G); }
  inkHit(G) { return this.ring(G); }
  update(G, dt) { if (this.down > 0) this.down -= dt; }
  draw(ctx) {
    if (this.down > 0) ctx.drawImage(CANS.down, Math.round(this.x - 9), Math.round(this.y - 8));
    else ctx.drawImage(CANS.up, Math.round(this.x - 8), Math.round(this.y - 13));
  }
}

export { DIRS };

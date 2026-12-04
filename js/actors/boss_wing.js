// 던전 4 보스: 회색 날개 (등대를 지키는 먹 짐승)
// 높이 떠서 빙빙 돌 때는 칼이 닿지 않음. 솔을 겨눠 바닥에 점선을 긋고(겨눔) 그 선을 따라 내리꽂음.
// 내리꽂는 길에 잉크 펜으로 먹 벽을 그어 두면 부딪혀 떨어짐(기절) → 기절한 동안 네 대까지.
// 체력 절반 아래: 겨누기 전에 날갯짓으로 그어 둔 먹을 모두 날려 버리고, 두 번 연달아 내리꽂음.
import { Ent } from './entity.js';
import { WING, STAR } from '../gfx/sprites.js';
import { SHADES } from '../core/palette.js';
import { sfx } from '../core/audio.js';

const D = (ctx, img, x, y) => ctx.drawImage(img, Math.round(x - img.width / 2), Math.round(y - img.height + 1));
const X0 = 28, X1 = 228, Y0 = 40, Y1 = 152;      // 방 안쪽 (벽 한 칸 안)

export class GreyWing extends Ent {
  constructor(x, y) {
    super(x, y);
    this.maxHp = 28; this.hp = 28; this.boss = true; this.enemy = true; this.solid = false;
    this.hw = 16; this.hh = 14; this.z = 40; this.t = 0; this.st = 0; this.flash = 0; this.dying = 0;
    this.state = 'wait'; this.phase = 1; this.hits = 0; this.ang = 0; this.dives = 0;
    this.line = null;
  }
  start() { this.set('circle'); }
  set(s) { this.state = s; this.st = 0; }
  rect() { return [this.x - this.hw, this.y - this.z - 24, this.x + this.hw, this.y - this.z + 4]; }
  cy() { return this.y - this.z - 10; }
  get high() { return this.state === 'circle' || this.state === 'aim' || this.state === 'gust' || this.state === 'rise' || this.state === 'wait'; }

  update(G, dt) {
    if (G.dialog.active) return;
    this.t += dt; this.st += dt;
    if (this.flash > 0) this.flash -= dt;
    if (this.dying > 0) {
      this.dying -= dt; this.z = Math.max(0, this.z - dt * 30);
      if (Math.random() < dt * 9) G.poof(this.x + (Math.random() - 0.5) * 40, this.y - 10 - Math.random() * 20, true);
      if (this.dying <= 0) { this.dead = true; G.event('boss_dead', this); }
      return;
    }
    const p = G.player, p2 = this.phase === 2;
    switch (this.state) {
      case 'wait': this.z = 40; break;
      case 'circle': {
        this.z += (40 - this.z) * Math.min(1, dt * 3);
        this.ang += dt * (p2 ? 1.5 : 1.1);
        const cx = 128, cy = 100;
        this.x += (cx + Math.cos(this.ang) * 80 - this.x) * Math.min(1, dt * 2);
        this.y += (cy + Math.sin(this.ang) * 40 - this.y) * Math.min(1, dt * 2);
        if (this.st > (p2 ? 2.2 : 3)) { this.dives = 0; if (p2) this.set('gust'); else this.aim(G); }
        break;
      }
      case 'gust':
        // 크게 날갯짓: 그어 둔 먹을 모두 날려 버림
        if (this.st > 0.9 && !this.gusted) {
          this.gusted = true; sfx('gust'); G.shake(0.4, 2);
          const n = G.penClear ? G.penClear() : 0;
          const dx = p.x - this.x, dy = p.y - this.y, d = Math.hypot(dx, dy) || 1;
          G.pushPlayer && G.pushPlayer(dx / d * 26, dy / d * 26);
          if (n && !G.flags.wing_gust_said) { G.flags.wing_gust_said = true; G.toast('날갯바람에 그어 둔 먹이 날아갔다!'); }
        }
        if (this.st > 1.3) { this.gusted = false; this.aim(G); }
        break;
      case 'aim':
        if (this.st > (p2 ? 0.85 : 1.15)) { this.set('dive'); sfx('roar'); }
        break;
      case 'dive': {
        const L = this.line, sp = p2 ? 250 : 220;
        this.z += (6 - this.z) * Math.min(1, dt * 10);
        const step = sp * dt, n = Math.ceil(step / 3);
        for (let i = 0; i < n; i++) {
          this.x += L.dx * step / n; this.y += L.dy * step / n;
          // 먹 벽에 부딪힘?
          for (const [ox, oy] of [[0, -4], [-8, -4], [8, -4]]) {
            const tx = Math.floor((this.x + ox) / 16), ty = Math.floor((this.y + oy) / 16);
            const inf = G.room.info(tx, ty);
            if (inf && inf.pen && inf.solid) { this.crash(G, tx, ty); return; }
          }
          if (this.x < X0 || this.x > X1 || this.y < Y0 || this.y > Y1) {
            this.x = Math.max(X0, Math.min(X1, this.x)); this.y = Math.max(Y0, Math.min(Y1, this.y));
            sfx('slam'); G.shake(0.2, 1);
            this.dives++;
            if (p2 && this.dives < 2) this.aim(G); else this.set('rise');
            return;
          }
        }
        break;
      }
      case 'stun':
        this.z = 0;
        if (this.st > 3.2 || this.hits >= 4) { this.set('rise'); this.hits = 0; }
        break;
      case 'rise':
        this.z += (40 - this.z) * Math.min(1, dt * 3);
        if (this.st > 0.8) this.set('circle');
        break;
    }
  }
  aim(G) {
    const p = G.player, dx = p.x - this.x, dy = (p.y - 4) - this.y, d = Math.hypot(dx, dy) || 1;
    const ux = dx / d, uy = dy / d;
    // 벽까지 이어지는 선
    let ex = this.x, ey = this.y;
    for (let k = 0; k < 400; k += 2) { ex = this.x + ux * k; ey = this.y + uy * k; if (ex < X0 || ex > X1 || ey < Y0 || ey > Y1) break; }
    this.line = { x0: this.x, y0: this.y, x1: ex, y1: ey, dx: ux, dy: uy };
    this.set('aim'); sfx('alert');
    if (G.ink && !G.ink.hidden) G.ink.setEmote('!', 0.9);
  }
  crash(G, tx, ty) {
    G.penRemove && G.penRemove(tx, ty);
    this.set('stun'); this.hits = 0; this.z = 0;
    sfx('collapse'); G.shake(0.5, 3); G.debris(tx * 16 + 8, ty * 16 + 8, [0, 1], 12);
    if (!G.flags.wing_crash_said) { G.flags.wing_crash_said = true; G.toast('먹 벽에 부딪혀 떨어졌다! 지금이다!'); }
  }
  touchDamage() { return this.dying > 0 ? 0 : this.state === 'dive' ? 2 : 0; }
  hurt(G, dmg, fx, fy) {
    if (this.dying > 0) return false;
    if (this.state !== 'stun') {
      if (this.high && !G.flags.wing_high_said) { G.flags.wing_high_said = true; G.toast('너무 높이 떠 있어서 칼이 닿지 않는다.'); }
      return false;
    }
    if (this.flash > 0.05) return false;
    this.hp -= dmg; this.flash = 0.22; this.hits++;
    sfx('boss_hit'); G.hitSpark(fx, fy);
    if (this.hp <= this.maxHp / 2 && this.phase === 1) this.phase = 2;
    if (this.hp <= 0) { this.hp = 0; this.dying = 2.4; sfx('roar'); G.bossDying(this); }
    return true;
  }
  roped(G) { sfx('clink'); return 'bounce'; }
  erase(G) { sfx('clink'); }
  drawUnder(ctx) {
    // 그림자
    const r = Math.max(6, 16 - this.z / 5);
    ctx.fillStyle = SHADES[1];
    for (let i = -r; i <= r; i += 2) ctx.fillRect(Math.round(this.x + i), Math.round(this.y - 1 + ((i / 2) % 2 ? 1 : 0)), 1, 1);
    // 겨눈 선 (점선)
    if (this.state === 'aim' && this.line) {
      const L = this.line, len = Math.hypot(L.x1 - L.x0, L.y1 - L.y0);
      ctx.fillStyle = SHADES[Math.floor(this.st * 8) % 2 ? 0 : 1];
      for (let k = 0; k < len; k += 6) ctx.fillRect(Math.round(L.x0 + L.dx * k) - 1, Math.round(L.y0 + L.dy * k) - 1, 3, 3);
    }
  }
  draw(ctx) {
    const flap = Math.floor(this.t * (this.state === 'gust' ? 14 : 6)) % 2;
    let f = this.state === 'dive' ? WING.dive : this.state === 'stun' ? WING.down : flap ? WING.up : WING.down;
    let img = this.flash > 0 && Math.floor(this.flash * 40) % 2 ? f.f : f.n;
    if (this.dying > 0 && Math.floor(this.dying * 12) % 2) img = f.f;
    D(ctx, img, this.x, this.y - this.z + 6);
    if (this.state === 'stun') { const a = this.t * 8; for (let k = 0; k < 2; k++) ctx.drawImage(STAR, Math.round(this.x + Math.cos(a + k * 3) * 10 - 3), Math.round(this.y - 34 + Math.sin(a + k * 3) * 3)); }
  }
}

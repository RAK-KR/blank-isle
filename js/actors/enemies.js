// 필드·던전 적
import { Ent, moveBox, DIRS } from './entity.js';
import { MUSH, BIGMUSH, ROCKY, BEETLE, BAT, STAR } from '../gfx/sprites.js';
import { sfx } from '../core/audio.js';

const D = (ctx, img, x, y) => ctx.drawImage(img, Math.round(x - img.width / 2), Math.round(y - img.height + 1));
const DIR4 = ['up', 'down', 'left', 'right'];

export class Enemy extends Ent {
  constructor(x, y) {
    super(x, y);
    this.hp = 2; this.contact = 1; this.flash = 0; this.kb = 0; this.kvx = 0; this.kvy = 0;
    this.t = Math.random() * 2; this.fly = false; this.stun = 0; this.enemy = true; this.weight = 1;
    this.dropTable = 'common';
  }
  get moveOpts() { return { pitSolid: !this.fly, fly: this.fly }; }
  hurt(G, dmg, fx, fy, power = 150) {
    if (this.flash > 0.05 || this.dead) return false;
    this.hp -= dmg; this.flash = 0.25;
    const dx = this.x - fx, dy = this.cy() - fy, d = Math.hypot(dx, dy) || 1;
    this.kb = 0.16; this.kvx = dx / d * power / this.weight; this.kvy = dy / d * power / this.weight;
    sfx('hit');
    if (this.hp <= 0) this.die(G);
    return true;
  }
  die(G) {
    this.dead = true; sfx('kill');
    G.poof(this.x, this.y);
    if (this.flag) G.flags[this.flag] = true;
    G.drop(this.x, this.y, this.dropTable);
    G.onEnemyDead(this);
  }
  /** 측량 줄에 맞음: 기절시키고 끌어옴 */
  roped(G) { this.stun = 1.2; this.flash = 0.1; sfx('hook'); return 'drag'; }
  baseUpdate(G, dt) {
    this.t += dt;
    if (this.flash > 0) this.flash -= dt;
    if (this.kb > 0) { this.kb -= dt; moveBox(G, this, this.kvx * dt, this.kvy * dt, this.moveOpts); return true; }
    if (this.stun > 0) { this.stun -= dt; return true; }
    return false;
  }
  touchDamage() { return this.stun > 0 ? 0 : this.contact; }
  sprite() { return null; }
  draw(ctx) {
    const s = this.sprite();
    if (!s) return;
    D(ctx, this.flash > 0 && Math.floor(this.flash * 30) % 2 ? s.f : s.n, this.x, this.y);
    if (this.stun > 0) { const a = this.t * 8; ctx.drawImage(STAR, Math.round(this.x + Math.cos(a) * 6 - 3), Math.round(this.y - this.hh - 6 + Math.sin(a) * 2)); }
  }
}

// ---------- 버섯돌이: 느긋하게 돌아다님 ----------
export class Mush extends Enemy {
  constructor(x, y) { super(x, y); this.hp = 2; this.hw = 6; this.hh = 10; this.dir = DIR4[Math.floor(Math.random() * 4)]; this.walk = 1; this.speed = 22; }
  update(G, dt) {
    if (this.baseUpdate(G, dt)) return;
    this.walk -= dt;
    if (this.walk <= 0) { this.walk = 0.8 + Math.random() * 1.4; this.dir = Math.random() < 0.25 ? null : DIR4[Math.floor(Math.random() * 4)]; }
    if (this.dir) {
      const [dx, dy] = DIRS[this.dir];
      const h = moveBox(G, this, dx * this.speed * dt, dy * this.speed * dt, this.moveOpts);
      if (h.hitX || h.hitY) this.walk = 0;
    }
  }
  sprite() { return MUSH[this.dir ? Math.floor(this.t * 5) % 2 : 0]; }
}

// ---------- 큰 버섯돌이 (중간 보스: 체력만 많음) ----------
export class BigMush extends Mush {
  constructor(x, y) { super(x, y); this.hp = 10; this.hw = 13; this.hh = 20; this.speed = 34; this.contact = 2; this.weight = 2.5; this.dropTable = 'big'; this.hop = 2.5; }
  update(G, dt) {
    if (this.baseUpdate(G, dt)) return;
    this.hop -= dt;
    if (this.hop <= 0) {
      // 플레이어 쪽으로 성큼
      this.hop = 2.2 + Math.random();
      const p = G.player, dx = p.x - this.x, dy = p.y - this.y;
      this.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
      this.walk = 0.6; this.rush = 0.6;
    }
    const sp = this.rush > 0 ? 80 : this.speed;
    if (this.rush > 0) this.rush -= dt;
    this.walk -= dt;
    if (this.walk <= 0) { this.walk = 0.8 + Math.random(); this.dir = DIR4[Math.floor(Math.random() * 4)]; }
    const [dx, dy] = DIRS[this.dir];
    const h = moveBox(G, this, dx * sp * dt, dy * sp * dt, this.moveOpts);
    if (h.hitX || h.hitY) { this.walk = 0; this.rush = 0; }
  }
  roped(G) { sfx('clink'); return 'bounce'; }
  sprite() { return BIGMUSH[Math.floor(this.t * (this.rush > 0 ? 10 : 4)) % 2]; }
}

// ---------- 몽돌이: 느리지만 쫓아옴, 단단함 ----------
export class Rocky extends Enemy {
  constructor(x, y) { super(x, y); this.hp = 3; this.hw = 6; this.hh = 10; this.weight = 1.8; this.speed = 14; this.dir = 'down'; this.walk = 1; }
  update(G, dt) {
    if (this.baseUpdate(G, dt)) return;
    const p = G.player, dx = p.x - this.x, dy = p.y - this.y, d = Math.hypot(dx, dy);
    if (d < 70) { moveBox(G, this, dx / d * this.speed * dt, dy / d * this.speed * dt, this.moveOpts); return; }
    this.walk -= dt;
    if (this.walk <= 0) { this.walk = 1 + Math.random() * 1.5; this.dir = Math.random() < 0.4 ? null : DIR4[Math.floor(Math.random() * 4)]; }
    if (this.dir) { const [ex, ey] = DIRS[this.dir]; const h = moveBox(G, this, ex * 10 * dt, ey * 10 * dt, this.moveOpts); if (h.hitX || h.hitY) this.walk = 0; }
  }
  sprite() { return ROCKY[Math.floor(this.t * 3) % 2]; }
}

// ---------- 가시벌레: 일직선에 서면 돌진 ----------
export class Beetle extends Enemy {
  constructor(x, y) { super(x, y); this.hp = 2; this.hw = 6; this.hh = 10; this.dir = 'down'; this.walk = 1; this.charge = 0; this.rest = 0; }
  update(G, dt) {
    if (this.baseUpdate(G, dt)) return;
    if (this.rest > 0) { this.rest -= dt; return; }
    const p = G.player, dx = p.x - this.x, dy = (p.y - 4) - (this.y - 5);
    if (this.charge > 0) {
      this.charge -= dt;
      const [ex, ey] = DIRS[this.dir];
      const h = moveBox(G, this, ex * 120 * dt, ey * 120 * dt, this.moveOpts);
      if (h.hitX || h.hitY || this.charge <= 0) { this.charge = 0; this.rest = 0.7; if (h.hitX || h.hitY) sfx('clink'); }
      return;
    }
    if ((Math.abs(dx) < 7 && Math.abs(dy) < 110) || (Math.abs(dy) < 7 && Math.abs(dx) < 110)) {
      this.dir = Math.abs(dx) < 7 ? (dy > 0 ? 'down' : 'up') : (dx > 0 ? 'right' : 'left');
      this.charge = 1.2; this.rest = 0.25; return;
    }
    this.walk -= dt;
    if (this.walk <= 0) { this.walk = 0.6 + Math.random() * 1.2; this.dir = DIR4[Math.floor(Math.random() * 4)]; }
    const [ex, ey] = DIRS[this.dir];
    const h = moveBox(G, this, ex * 26 * dt, ey * 26 * dt, this.moveOpts);
    if (h.hitX || h.hitY) this.walk = 0;
  }
  sprite() { return BEETLE[Math.floor(this.t * (this.charge > 0 ? 16 : 6)) % 2][this.dir]; }
}

// ---------- 박쥐: 구덩이 위로 날아다님 ----------
export class Bat extends Enemy {
  constructor(x, y) { super(x, y); this.hp = 1; this.hw = 6; this.hh = 8; this.fly = true; this.tx = x; this.ty = y; this.wait = Math.random(); this.speed = 46; }
  update(G, dt) {
    if (this.baseUpdate(G, dt)) return;
    if (this.wait > 0) { this.wait -= dt; return; }
    const dx = this.tx - this.x, dy = this.ty - this.y, d = Math.hypot(dx, dy);
    if (d < 3) {
      // 다음 목표: 가끔 플레이어 쪽
      const p = G.player;
      if (Math.random() < 0.45) { this.tx = p.x + (Math.random() - 0.5) * 30; this.ty = p.y + (Math.random() - 0.5) * 30; }
      else { this.tx = 24 + Math.random() * 208; this.ty = 28 + Math.random() * 130; }
      this.wait = Math.random() < 0.3 ? 0.6 : 0;
      return;
    }
    const s = Math.min(d, this.speed * dt);
    const h = moveBox(G, this, dx / d * s, dy / d * s, this.moveOpts);
    if (h.hitX || h.hitY) this.tx = this.x, this.ty = this.y;
  }
  sprite() { return BAT[this.wait > 0 ? 0 : Math.floor(this.t * 8) % 2]; }
  draw(ctx) { // 그림자를 바닥에 찍고 몸은 위로
    const s = this.sprite();
    ctx.fillStyle = '#306230'; ctx.fillRect(Math.round(this.x - 3), Math.round(this.y - 1), 6, 1);
    D(ctx, this.flash > 0 && Math.floor(this.flash * 30) % 2 ? s.f : s.n, this.x, this.y - 6 + Math.round(Math.sin(this.t * 6)));
  }
}

export const ENEMY_KINDS = { mush: Mush, bigmush: BigMush, rocky: Rocky, beetle: Beetle, bat: Bat };

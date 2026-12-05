// 필드·던전 적
import { Ent, moveBox, DIRS } from './entity.js';
import { MUSH, BIGMUSH, ROCKY, BEETLE, BAT, STAR, FROG, SPIDER, PAGE, CRAB, SLIME, BIGSLIME, JELLY, JELLYQ, BIGROCK } from '../gfx/sprites.js';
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

// ---------- 늪 개구리: 쉬었다가 폴짝. 반은 솔 쪽으로 ----------
export class Frog extends Enemy {
  constructor(x, y) { super(x, y); this.hp = 2; this.hw = 6; this.hh = 9; this.rest = 0.5 + Math.random(); this.jump = 0; this.vx = 0; this.vy = 0; }
  update(G, dt) {
    if (this.baseUpdate(G, dt)) return;
    if (this.jump > 0) {
      this.jump -= dt;
      const h = moveBox(G, this, this.vx * dt, this.vy * dt, this.moveOpts);
      if (h.hitX) this.vx = -this.vx * 0.5; if (h.hitY) this.vy = -this.vy * 0.5;
      if (this.jump <= 0) this.rest = 0.7 + Math.random() * 0.9;
      return;
    }
    this.rest -= dt;
    if (this.rest > 0) return;
    const p = G.player, toward = Math.random() < 0.55;
    let a = Math.random() * Math.PI * 2;
    if (toward) a = Math.atan2(p.y - this.y, p.x - this.x) + (Math.random() - 0.5) * 0.8;
    this.vx = Math.cos(a) * 70; this.vy = Math.sin(a) * 70; this.jump = 0.38;
    if (Math.hypot(p.x - this.x, p.y - this.y) < 110) sfx('frog');
  }
  touchDamage() { return this.stun > 0 ? 0 : 1; }
  sprite() { return FROG[this.jump > 0 ? 1 : 0]; }
  draw(ctx) {
    const s = this.sprite(), z = this.jump > 0 ? Math.round(Math.sin((1 - this.jump / 0.38) * Math.PI) * 6) : 0;
    if (z) { ctx.fillStyle = '#306230'; ctx.fillRect(Math.round(this.x - 4), Math.round(this.y - 1), 8, 1); }
    D(ctx, this.flash > 0 && Math.floor(this.flash * 30) % 2 ? s.f : s.n, this.x, this.y - z);
    if (this.stun > 0) { const a = this.t * 8; ctx.drawImage(STAR, Math.round(this.x + Math.cos(a) * 6 - 3), Math.round(this.y - this.hh - 6 + Math.sin(a) * 2)); }
  }
}

// ---------- 늪 큰 거미 (중간 보스: 체력 많고, 잰걸음으로 몰아붙임) ----------
export class Spider extends Enemy {
  constructor(x, y) { super(x, y); this.hp = 12; this.hw = 13; this.hh = 14; this.contact = 2; this.weight = 3; this.dropTable = 'big'; this.burst = 0; this.pause = 1.2; this.vx = 0; this.vy = 0; }
  update(G, dt) {
    if (this.baseUpdate(G, dt)) return;
    if (this.burst > 0) {
      this.burst -= dt;
      const h = moveBox(G, this, this.vx * dt, this.vy * dt, this.moveOpts);
      if (h.hitX || h.hitY || this.burst <= 0) { this.burst = 0; this.pause = 0.5 + Math.random() * 0.6; }
      return;
    }
    this.pause -= dt;
    if (this.pause > 0) return;
    const p = G.player, a = Math.atan2(p.y - this.y, p.x - this.x) + (Math.random() - 0.5) * 0.6;
    const sp = this.hp <= 6 ? 105 : 85;
    this.vx = Math.cos(a) * sp; this.vy = Math.sin(a) * sp; this.burst = 0.55;
  }
  roped(G) { sfx('clink'); return 'bounce'; }
  sprite() { return SPIDER[this.burst > 0 ? Math.floor(this.t * 14) % 2 : 0]; }
}

// ---------- 책장 나방: 여왕이 흩어지면 나옴. 베면 여왕이 약해짐 ----------
export class PageMoth extends Enemy {
  constructor(x, y, queen) { super(x, y); this.hp = 1; this.hw = 5; this.hh = 6; this.fly = true; this.queen = queen; this.a = Math.random() * 6.28; this.home = false; this.dropTable = 'none'; }
  update(G, dt) {
    if (this.baseUpdate(G, dt)) return;
    const p = G.player;
    let tx = p.x + Math.cos(this.a + this.t) * 26, ty = p.y - 6 + Math.sin(this.a * 1.3 + this.t * 1.7) * 18;
    if (this.home && this.queen) { tx = this.queen.x; ty = this.queen.y - 10; }
    const dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy) || 1, s = (this.home ? 120 : 52) * dt;
    this.x += dx / d * Math.min(s, d); this.y += dy / d * Math.min(s, d);
    if (this.home && d < 4) { this.dead = true; this.returned = true; }
  }
  die(G) { this.dead = true; sfx('page'); G.poof(this.x, this.y); if (this.queen) this.queen.pageCut(G); }
  sprite() { return PAGE[Math.floor(this.t * 10) % 2]; }
}

// ---------- 바위 게: 옆으로만 걷고, 옆에서 치면 등딱지에 막힘. 위아래에서 쳐야 함 ----------
export class Crab extends Enemy {
  constructor(x, y) { super(x, y); this.hp = 3; this.hw = 7; this.hh = 8; this.vx = Math.random() < 0.5 ? -26 : 26; this.pause = 0; }
  update(G, dt) {
    if (this.baseUpdate(G, dt)) return;
    if (this.pause > 0) { this.pause -= dt; return; }
    const h = moveBox(G, this, this.vx * dt, 0, this.moveOpts);
    if (h.hitX || Math.random() < dt * 0.4) { this.vx = -this.vx; this.pause = 0.4; }
    // 플레이어와 같은 줄이면 빨라짐
    const p = G.player; this.vx = Math.sign(this.vx) * (Math.abs(p.y - this.y) < 10 ? 52 : 26);
  }
  hurt(G, dmg, fx, fy, power) {
    if (Math.abs(fx - this.x) > Math.abs(fy - this.cy()) + 2) {   // 옆에서 침 → 등딱지
      if (this.flash <= 0) { sfx('clink'); this.flash = 0.06; }
      if (!G.flags.crab_said) { G.flags.crab_said = true; G.toast('딱딱한 등딱지에 칼이 튕겨 나갔다.'); }
      return false;
    }
    return super.hurt(G, dmg, fx, fy, power);
  }
  sprite() { return CRAB[this.pause > 0 ? 0 : Math.floor(this.t * 6) % 2]; }
}

// ---------- 먹 슬라임: 통통 튀어 다가옴. 지우개에 닿으면 한 번에 지워짐 ----------
export class Slime extends Enemy {
  constructor(x, y) { super(x, y); this.hp = 2; this.hw = 6; this.hh = 7; this.hopT = 0.5 + Math.random(); this.vx = 0; this.vy = 0; this.inky = true; }
  update(G, dt) {
    if (this.baseUpdate(G, dt)) return;
    this.hopT -= dt;
    if (this.hopT <= 0) { const p = G.player, a = Math.atan2(p.y - this.y, p.x - this.x) + (Math.random() - 0.5); this.vx = Math.cos(a) * 40; this.vy = Math.sin(a) * 40; this.hopT = 0.9 + Math.random() * 0.6; this.go = 0.3; }
    if (this.go > 0) { this.go -= dt; moveBox(G, this, this.vx * dt, this.vy * dt, this.moveOpts); }
  }
  erase(G) { this.hp = 0; sfx('erase'); this.die(G); }
  sprite() { return SLIME[this.go > 0 ? 1 : 0]; }
}

// ---------- 먹 슬라임 덩어리 (중간 보스): 맞을수록 작아지고 빨라짐 ----------
export class BigSlime extends Enemy {
  constructor(x, y) { super(x, y); this.hp = 12; this.maxHp = 12; this.hw = 13; this.hh = 18; this.contact = 2; this.weight = 3; this.dropTable = 'big'; this.inky = true; this.hopT = 1.5; this.vx = 0; this.vy = 0; }
  get size() { return this.hp > 8 ? 0 : this.hp > 4 ? 1 : 2; }
  update(G, dt) {
    if (this.baseUpdate(G, dt)) return;
    const sz = this.size; this.hw = [13, 10, 7][sz]; this.hh = [18, 14, 11][sz];
    this.hopT -= dt;
    if (this.hopT <= 0) {
      const p = G.player, a = Math.atan2(p.y - this.y, p.x - this.x) + (Math.random() - 0.5) * 0.5, sp = [55, 75, 100][sz];
      this.vx = Math.cos(a) * sp; this.vy = Math.sin(a) * sp; this.go = 0.5; this.hopT = [1.6, 1.2, 0.8][sz];
    }
    if (this.go > 0) { this.go -= dt; const h = moveBox(G, this, this.vx * dt, this.vy * dt, this.moveOpts); if (h.hitX) this.vx = -this.vx; if (h.hitY) this.vy = -this.vy; }
  }
  erase(G) { this.flash = 0; this.hurt(G, 3, G.player.x, G.player.y); sfx('erase'); }
  roped(G) { sfx('clink'); return 'bounce'; }
  sprite() { const f = BIGSLIME[this.size]; return f[this.go > 0 ? 1 : 0]; }
}

// ---------- 안개 해파리: 구덩이 위로 둥둥, 천천히 다가옴 ----------
export class Jelly extends Enemy {
  constructor(x, y) { super(x, y); this.hp = 2; this.hw = 5; this.hh = 9; this.fly = true; this.ph = Math.random() * 6; }
  update(G, dt) {
    if (this.baseUpdate(G, dt)) return;
    const p = G.player, dx = p.x - this.x, dy = p.y - this.y, d = Math.hypot(dx, dy) || 1, sp = 18 + Math.sin(this.t * 2 + this.ph) * 10;
    moveBox(G, this, dx / d * sp * dt + Math.sin(this.t * 1.3 + this.ph) * 12 * dt, dy / d * sp * dt, this.moveOpts);
  }
  roped(G) { sfx('clink'); return 'bounce'; }
  sprite() { return JELLY[Math.floor(this.t * 3) % 2]; }
}
/** 해파리 여왕 (중간 보스): 맞을 때마다 작은 해파리를 하나씩 내놓음 */
export class JellyQueen extends Enemy {
  constructor(x, y) { super(x, y); this.hp = 9; this.maxHp = 9; this.hw = 11; this.hh = 20; this.fly = true; this.contact = 2; this.weight = 4; this.dropTable = 'big'; }
  update(G, dt) {
    if (this.baseUpdate(G, dt)) return;
    const p = G.player, dx = p.x - this.x, dy = p.y - this.y, d = Math.hypot(dx, dy) || 1, sp = 22 + (9 - this.hp) * 3;
    moveBox(G, this, dx / d * sp * dt + Math.cos(this.t * 1.1) * 20 * dt, dy / d * sp * dt, this.moveOpts);
  }
  hurt(G, dmg, fx, fy) {
    const ok = super.hurt(G, dmg, fx, fy, 90);
    if (ok && !this.dead && G.ents.filter(e => e instanceof Jelly && !e.dead).length < 4) {
      const j = new Jelly(this.x + (Math.random() - 0.5) * 20, this.y - 4); G.spawn(j); G.poof(j.x, j.y - 6);
    }
    return ok;
  }
  roped(G) { sfx('clink'); return 'bounce'; }
  sprite() { return JELLYQ[Math.floor(this.t * 2) % 2]; }
}

/** 몽돌이 대왕 (중간 보스): 웅크렸다가 크게 굴러 옴. 벽에 부딪히면 잠깐 어지러움 */
export class BigRock extends Enemy {
  constructor(x, y) { super(x, y); this.hp = 10; this.maxHp = 10; this.hw = 13; this.hh = 20; this.contact = 2; this.weight = 5; this.dropTable = 'big'; this.st = 1.2; this.mode = 'wait'; this.vx = 0; this.vy = 0; }
  update(G, dt) {
    if (this.baseUpdate(G, dt)) return;
    this.st -= dt;
    if (this.mode === 'wait' && this.st <= 0) {
      const p = G.player, dx = p.x - this.x, dy = p.y - this.y, d = Math.hypot(dx, dy) || 1, sp = this.hp > 5 ? 95 : 125;
      this.vx = dx / d * sp; this.vy = dy / d * sp; this.mode = 'roll'; this.st = 1.4; sfx('push');
    } else if (this.mode === 'roll') {
      const h = moveBox(G, this, this.vx * dt, this.vy * dt, this.moveOpts);
      if (h.hitX || h.hitY || this.st <= 0) { if (h.hitX || h.hitY) { sfx('slam'); G.shake(0.2, 1); this.stun = 0.9; } this.mode = 'wait'; this.st = 0.9; }
    }
  }
  roped(G) { sfx('clink'); return 'bounce'; }
  sprite() { return BIGROCK[this.mode === 'roll' ? Math.floor(this.t * 8) % 2 : 0]; }
}

export const ENEMY_KINDS = { mush: Mush, bigmush: BigMush, rocky: Rocky, beetle: Beetle, bat: Bat, frog: Frog, spider: Spider, crab: Crab, slime: Slime, bigslime: BigSlime, jelly: Jelly, jellyq: JellyQueen, bigrock: BigRock };

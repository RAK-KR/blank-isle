// 최종 보스: 잉크샘의 먹짐승 → 감찰관 바스크
// 1단계 먹짐승(핵 체력 15): 다리 넷을 지우개로 지우면 주저앉음 → 등불로 비추면 배 속 핵이 드러남
//   → 측량 줄로 핵을 끌어내 칼로 침(한 번에 다섯 대까지). 그 뒤 바스크가 다리를 다시 그림.
// 2단계 바스크(체력 18): 도장을 높이 들었다 내리찍음(바닥에 동그라미 예고) → 내리찍은 뒤 잠깐 칠 수 있음(세 대까지).
//   잉크를 노려 물병을 던짐 — 칼로 쳐서 깨면 막을 수 있고, 잉크에 맞으면 잉크가 번지고 바스크가 2 회복.
//   체력 절반 아래: 도장을 두 번 연달아 찍음.
import { Ent, moveBox } from './entity.js';
import { BEAST, BEASTLEG, CORE, BASK, BOTTLE, STAR } from '../gfx/sprites.js';
import { SHADES } from '../core/palette.js';
import { sfx } from '../core/audio.js';

const D = (ctx, img, x, y) => ctx.drawImage(img, Math.round(x - img.width / 2), Math.round(y - img.height + 1));
const LEGS = [[-26, 0], [-10, 2], [10, 2], [26, 0]];

class BeastLeg extends Ent {
  constructor(boss, i) { super(0, 0); this.boss = boss; this.i = i; this.hw = 6; this.hh = 18; this.gone = false; this.flash = 0; this.rubs = 0; }
  update(G, dt) { const [ox, oy] = LEGS[this.i]; this.x = this.boss.bx + ox; this.y = this.boss.by + oy; if (this.flash > 0) this.flash -= dt; }
  rect() { return this.gone ? [-99, -99, -98, -98] : super.rect(); }
  erase(G) {
    if (this.gone || this.boss.stage !== 'beast') return;
    this.rubs++; this.flash = 0.2; sfx('erase'); G.debris(this.x, this.y - 10, [0, 1], 6);
    if (this.rubs >= 2) { this.gone = true; G.poof(this.x, this.y - 8); if (!G.flags.legs_said) { G.flags.legs_said = true; G.toast('먹으로 그린 다리가 지워진다!'); } }
  }
  hurt(G) { if (!this.gone && this.flash <= 0) { sfx('clink'); this.flash = 0.1; if (!G.flags.leg_sword_said) { G.flags.leg_sword_said = true; G.toast('칼로는 먹 다리가 베이지 않는다.'); } } return false; }
  touchDamage() { return 0; }
  draw(ctx) { if (this.gone || this.boss.stage !== 'beast') return; D(ctx, this.flash > 0 ? BEASTLEG.f : BEASTLEG.n, this.x, this.y); }
}

class Core extends Ent {
  constructor(boss) { super(0, 0); this.boss = boss; this.hw = 6; this.hh = 10; this.reveal = 0; this.out = 0; this.flash = 0; this.hits = 0; this.carriedBy = false; this.enemy = false; }
  get exposed() { return this.boss.stage === 'beast' && this.boss.state === 'slump'; }
  update(G, dt) {
    if (this.flash > 0) this.flash -= dt;
    if (!this.exposed) { this.reveal = 0; this.out = 0; return; }
    const p = G.player;
    if (p.lampT > 0 && Math.hypot(p.x - this.x, p.y - this.y) < 64 && !this.out) { if (this.reveal <= 0) { sfx('lamp'); if (!G.flags.core_said) { G.flags.core_said = true; G.toast('등불 빛에 배 속의 핵이 비쳤다!'); } } this.reveal = 3; }
    if (this.reveal > 0) this.reveal -= dt;
    if (this.out > 0) { this.out -= dt; if (this.out <= 0 || this.hits >= 5) this.boss.regrow(G); }
    else if (!this.carriedBy) { this.x = this.boss.bx; this.y = this.boss.by - 8; }
  }
  rect() { return (this.reveal > 0 || this.out > 0) ? super.rect() : [-99, -99, -98, -98]; }
  roped(G) {
    if (this.out > 0) return 'bounce';
    if (this.reveal <= 0) return 'bounce';
    this.out = 4; this.hits = 0; sfx('pull');
    if (!G.flags.core_rope_said) { G.flags.core_rope_said = true; G.toast('핵을 끌어냈다! 지금 쳐라!'); }
    return 'drag';
  }
  hurt(G, dmg, fx, fy) {
    if (this.out <= 0 || this.flash > 0.05) { if (this.reveal > 0 && this.out <= 0) sfx('clink'); return false; }
    this.flash = 0.2; this.hits++; this.boss.coreHp -= 1; this.boss.hp = this.boss.coreHp + this.boss.baskHp;
    sfx('boss_hit'); G.hitSpark(fx, fy);
    if (this.boss.coreHp <= 0) this.boss.toBask(G);
    return true;
  }
  touchDamage() { return 0; }
  draw(ctx) {
    if (!this.exposed) return;
    if (this.out > 0) { D(ctx, this.flash > 0 ? CORE.f : CORE.n, this.x, this.y); return; }
    if (this.reveal > 0 && Math.floor(this.reveal * 8) % 2) D(ctx, CORE.n, this.x, this.y);
  }
}

class Bottle extends Ent {
  constructor(x, y, tx, ty, boss) { super(x, y); this.x0 = x; this.y0 = y; this.tx = tx; this.ty = ty; this.t = 0; this.dur = 1.0; this.boss = boss; this.hw = 5; this.hh = 8; }
  update(G, dt) {
    this.t += dt; const k = Math.min(1, this.t / this.dur);
    this.x = this.x0 + (this.tx - this.x0) * k; this.y = this.y0 + (this.ty - this.y0) * k;
    this.z = Math.sin(k * Math.PI) * 30;
    if (k >= 1) {
      this.dead = true; sfx('splash'); G.debris(this.x, this.y - 4, [2, 3], 10);
      const ink = G.ink;
      if (ink && !ink.hidden && Math.hypot(ink.x - this.x, ink.y - this.y) < 18) {
        ink.smear = 3; ink.setEmote('sweat', 2);
        this.boss.baskHp = Math.min(18, this.boss.baskHp + 2); this.boss.hp = this.boss.coreHp + this.boss.baskHp;
        G.toast('물이 잉크에 튀었다! 잉크가 번졌다…');
      }
    }
  }
  hit(G) { if (this.dead) return; this.dead = true; sfx('pot'); G.debris(this.x, this.y - 4 - this.z, [2, 3], 8); if (!G.flags.bottle_said) { G.flags.bottle_said = true; G.toast('물병을 깨뜨렸다. 잉크를 지켜야 한다!'); } }
  rect() { return [this.x - 6, this.y - this.z - 10, this.x + 6, this.y - this.z + 4]; }
  draw(ctx) {
    ctx.fillStyle = SHADES[1]; ctx.fillRect(Math.round(this.tx - 4), Math.round(this.ty), 9, 1);
    ctx.drawImage(BOTTLE, Math.round(this.x - 2), Math.round(this.y - 7 - this.z));
  }
}

export class FinalBoss extends Ent {
  constructor() {
    super(128, 70);
    this.boss = true; this.enemy = true; this.solid = false; this.hw = 0; this.hh = 0;
    this.coreHp = 15; this.baskHp = 18; this.maxHp = 33; this.hp = 33;
    this.stage = 'beast'; this.state = 'wait'; this.st = 0; this.t = 0; this.flash = 0; this.dying = 0;
    this.bx = 128; this.by = 92; this.dir = 1; this.rings = []; this.atk = 2.5;
    this.kx = 128; this.ky = 48;      // 바스크 자리
    this.parts = null;
  }
  rect() {
    if (this.stage === 'bask') return [this.kx - 8, this.ky - 30, this.kx + 8, this.ky];
    return [-99, -99, -98, -98];
  }
  setup(G) { this.legs = LEGS.map((_, i) => G.spawn(new BeastLeg(this, i))); this.core = G.spawn(new Core(this)); }
  start() { this.state = 'walk'; this.st = 0; }
  regrow(G) {
    for (const l of this.legs) { l.gone = false; l.rubs = 0; }
    this.core.out = 0; this.core.reveal = 0; this.core.carriedBy = false;
    this.state = 'walk'; this.st = 0; sfx('scribble');
    G.toast('바스크가 먹짐승의 다리를 다시 그렸다!');
  }
  toBask(G) {
    this.stage = 'trans'; this.st = 0; this.state = 'trans';
    for (const l of this.legs) l.dead = true; this.core.dead = true;
    G.event('final_phase2', this);
  }
  update(G, dt) {
    if (G.dialog.active) return;
    this.t += dt; this.st += dt;
    if (!this.legs) this.setup(G);
    if (this.flash > 0) this.flash -= dt;
    if (this.dying > 0) { this.dying -= dt; if (this.dying <= 0) { this.dead = true; G.event('boss_dead', this); } return; }
    for (const r of this.rings) {
      if (r.warn > 0) { r.warn -= dt; if (r.warn <= 0) { sfx('slam'); G.shake(0.3, 2); const p = G.player; if (Math.hypot(p.x - r.x, (p.y - r.y) * 1.4) < r.r) p.hurt(G, 2, r.x, r.y); r.done = 0.25; } }
      else r.done -= dt;
    }
    this.rings = this.rings.filter(r => r.warn > 0 || r.done > 0);
    if (this.stage === 'beast') this.updateBeast(G, dt);
    else if (this.stage === 'bask') this.updateBask(G, dt);
  }
  updateBeast(G, dt) {
    if (this.state === 'walk') {
      this.bx += this.dir * 22 * dt;
      if (this.bx > 196) this.dir = -1; if (this.bx < 60) this.dir = 1;
      this.atk -= dt;
      if (this.atk <= 0) {   // 발 구르기: 솔 발밑에 동그라미
        const p = G.player; this.rings.push({ x: p.x, y: p.y, r: 22, warn: 0.9 }); this.atk = 2.4;
      }
      if (this.legs.every(l => l.gone)) { this.state = 'slump'; this.st = 0; sfx('collapse'); G.shake(0.5, 2); if (!G.flags.slump_said) { G.flags.slump_said = true; G.toast('먹짐승이 주저앉았다. 배 속이 어둡다…'); } }
    } else if (this.state === 'slump') {
      if (this.st > 9 && !(this.core.out > 0)) this.regrow(G);
    }
  }
  updateBask(G, dt) {
    const p = G.player, p2 = this.baskHp <= 9;
    if (this.state === 'move') {
      // 솔과 거리를 두고 옆으로
      const tx = p.x < 128 ? 190 : 66, ty = 50 + Math.sin(this.t) * 10;
      this.kx += Math.sign(tx - this.kx) * Math.min(Math.abs(tx - this.kx), 45 * dt); this.ky += (ty - this.ky) * Math.min(1, dt * 2);
      if (this.st > 1.6) { this.state = Math.random() < 0.45 && G.ink && !G.ink.hidden ? 'throw' : 'raise'; this.st = 0; this.stamps = p2 ? 2 : 1; }
    } else if (this.state === 'raise') {
      if (this.st < 0.05) { const q = { x: p.x, y: p.y, r: 30, warn: 1.0 }; this.rings.push(q); this.target = q; sfx('alert'); }
      if (this.st > 1.0) { this.kx = this.target.x; this.ky = this.target.y - 2; this.stamps--; this.state = this.stamps > 0 ? 'raise' : 'stuck'; this.st = 0; this.hits = 0; }
    } else if (this.state === 'stuck') {
      if (this.st > 1.4 || this.hits >= 3) { this.state = 'move'; this.st = 0; }
    } else if (this.state === 'throw') {
      if (this.st > 0.5) {
        const ink = G.ink, tx = ink ? ink.x : p.x, ty = ink ? ink.y : p.y;
        G.spawn(new Bottle(this.kx, this.ky - 20, tx, ty, this)); sfx('rope');
        this.state = 'move'; this.st = 0;
      }
    }
  }
  hurt(G, dmg, fx, fy) {
    if (this.stage !== 'bask' || this.dying > 0) return false;
    if (this.state !== 'stuck') { sfx('clink'); if (!G.flags.bask_block_said) { G.flags.bask_block_said = true; G.toast('바스크가 도장으로 칼을 막았다.'); } return false; }
    if (this.flash > 0.05) return false;
    this.flash = 0.22; this.hits++; this.baskHp -= 1; this.hp = this.baskHp;
    sfx('boss_hit'); G.hitSpark(fx, fy);
    if (this.baskHp <= 0) { this.baskHp = 0; this.hp = 0; this.dying = 1.6; sfx('roar'); G.bossDying(this); }
    return true;
  }
  roped(G) { sfx('clink'); return 'bounce'; }
  touchDamage() { return this.stage === 'beast' && this.state === 'walk' ? 0 : 0; }
  drawUnder(ctx) {
    for (const r of this.rings) {
      ctx.fillStyle = SHADES[r.warn > 0 ? (Math.floor(r.warn * 10) % 2 ? 0 : 1) : 0];
      const step = r.warn > 0 ? 0.25 : 0.12;
      for (let a = 0; a < Math.PI * 2; a += step) ctx.fillRect(Math.round(r.x + Math.cos(a) * r.r), Math.round(r.y + Math.sin(a) * r.r / 1.4), 2, 2);
    }
  }
  draw(ctx) {
    if (this.stage === 'beast' || this.stage === 'trans') {
      const slump = this.state === 'slump' ? 10 : 0;
      const f = BEAST[Math.floor(this.t * 2) % 2];
      const img = this.stage === 'trans' && Math.floor(this.st * 10) % 2 ? f.f : f.n;
      if (this.stage === 'beast' || this.st < 1.2) ctx.drawImage(img, Math.round(this.bx - img.width / 2), Math.round(this.by - img.height + slump - 12));
      if (this.state === 'slump') { const a = this.t * 6; ctx.drawImage(STAR, Math.round(this.bx + Math.cos(a) * 14), Math.round(this.by - 50 + Math.sin(a) * 3)); }
    }
    // 바스크
    const pose = this.stage === 'bask' && this.state === 'raise' ? 1 : 0;
    const b = BASK[pose];
    const img = this.flash > 0 && Math.floor(this.flash * 40) % 2 ? b.f : b.n;
    if (!(this.dying > 0 && Math.floor(this.dying * 10) % 2)) D(ctx, img, this.kx, this.ky);
    if (this.stage === 'bask' && this.state === 'stuck') { const a = this.t * 8; ctx.drawImage(STAR, Math.round(this.kx + Math.cos(a) * 8 - 3), Math.round(this.ky - 38)); }
  }
}

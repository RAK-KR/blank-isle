// 던전 1 보스: 덩굴갑옷 멧돼지
// 줄을 맞춰 돌진 → 벽에 박혀 멈춤 → 측량 줄로 등의 덩굴 판 3장을 뜯음 → 다 뜯으면 쓰러져 공격 기회
import { Ent, moveBox } from './entity.js';
import { BOAR, PLATE, PLATE_SPOTS, BOAR_W, BOAR_H, STAR, THORN } from '../gfx/sprites.js';
import { sfx } from '../core/audio.js';

const MIN_X = 16, MAX_X = 240, MIN_Y = 16, MAX_Y = 160;

export class Thorn extends Ent {
  constructor(x, y, vx, vy) { super(x, y); this.vx = vx; this.vy = vy; this.hw = 3; this.hh = 5; this.t = 0; this.projectile = true; this.contact = 1; }
  update(G, dt) {
    this.t += dt;
    this.x += this.vx * dt; this.y += this.vy * dt;
    if (this.x < MIN_X || this.x > MAX_X || this.y < MIN_Y + 4 || this.y > MAX_Y + 4 || this.t > 3) this.dead = true;
  }
  touchDamage() { return this.contact; }
  draw(ctx) { ctx.drawImage(THORN, Math.round(this.x - 3), Math.round(this.y - 6)); }
}

export class Boar extends Ent {
  constructor(x, y) {
    super(x, y);
    this.hw = 21; this.hh = 26; this.maxHp = 16; this.hp = 16;
    this.state = 'wait'; this.st = 0; this.face = 'left';
    this.plates = 3; this.flash = 0; this.t = 0; this.boss = true; this.enemy = true;
    this.phase = 1; this.secondCharge = false; this.dying = 0;
  }
  get moveOpts() { return { pitSolid: true }; }
  start() { this.state = 'align'; this.st = 0; }
  set(s) { this.state = s; this.st = 0; }

  update(G, dt) {
    this.t += dt; this.st += dt;
    if (this.flash > 0) this.flash -= dt;
    const p = G.player;
    if (this.dying > 0) {
      this.dying -= dt;
      if (Math.random() < dt * 8) G.poof(this.x + (Math.random() - 0.5) * 50, this.y - Math.random() * 30, true);
      if (this.dying <= 0) { this.dead = true; G.event('boss_dead', this); }
      return;
    }
    switch (this.state) {
      case 'wait': break;
      case 'align': {
        this.face = p.x < this.x ? 'left' : 'right';
        const dy = p.y - this.y;
        if (Math.abs(dy) > 4) moveBox(G, this, 0, Math.sign(dy) * Math.min(Math.abs(dy), 55 * dt), this.moveOpts);
        if ((Math.abs(dy) <= 6 && this.st > 0.4) || this.st > 1.6) this.set('windup');
        break;
      }
      case 'windup':
        if (this.st > (this.phase === 2 ? 0.45 : 0.65)) { this.set('charge'); sfx('roar'); }
        if (Math.random() < dt * 14) G.debris(this.x + (this.face === 'left' ? 22 : -22), this.y - 2, [2, 3], 1);
        break;
      case 'charge': {
        const dir = this.face === 'left' ? -1 : 1;
        const mv = moveBox(G, this, dir * (this.phase === 2 ? 200 : 170) * dt, 0, this.moveOpts);
        const hit = mv.hitX || (dir < 0 ? this.x - this.hw <= MIN_X + 1 : this.x + this.hw >= MAX_X - 1) || this.st > 3;
        if (hit) {
          sfx('slam'); G.shake(0.35, 3);
          const ix = dir < 0 ? MIN_X + 2 : MAX_X - 2;
          G.debris(ix, this.y - 14, [1, 2], 8);
          if (this.phase === 2) {
            for (const a of [-0.6, -0.2, 0.2, 0.6]) {
              const ang = (dir < 0 ? 0 : Math.PI) + a;
              G.spawn(new Thorn(ix - dir * 6, this.y - 12, Math.cos(ang) * 85, Math.sin(ang) * 85));
            }
          }
          if (this.phase === 2 && !this.secondCharge) { this.secondCharge = true; this.face = this.face === 'left' ? 'right' : 'left'; this.set('windup'); this.st = 0.2; }
          else {
            this.secondCharge = false; this.set('stuck');
            if (!G.flags.boar_hint) { G.flags.boar_hint = true; G.toast('벽에 박혀 멈췄다! 측량 줄로 등의 덩굴 판을 뜯자'); }
          }
        }
        break;
      }
      case 'stuck':
        if (this.plates <= 0) { this.set('down'); sfx('roar'); break; }
        if (this.st > 2.4) this.set('align');
        break;
      case 'down':
        if (this.st > 3.4) { this.plates = 3; G.debris(this.x, this.y - 30, [2, 1], 10); sfx('plate'); this.set('align'); }
        break;
    }
  }

  vulnerable() { return this.state === 'down'; }
  touchDamage() { return this.state === 'charge' || this.state === 'align' || this.state === 'windup' ? 2 : 0; }

  hurt(G, dmg, fx, fy) {
    if (this.dying > 0) return false;
    if (!this.vulnerable()) { if (this.flash <= 0) { sfx('clink'); this.flash = 0.08; } return false; }
    if (this.flash > 0.12) return false;
    this.hp -= dmg; this.flash = 0.22; sfx('boss_hit');
    G.hitSpark(fx, fy);
    if (this.hp <= this.maxHp / 2 && this.phase === 1) { this.phase = 2; }
    if (this.hp <= 0) { this.hp = 0; this.dying = 2.2; sfx('roar'); G.bossDying(this); }
    return true;
  }

  roped(G) {
    if (this.state === 'stuck' && this.plates > 0) {
      this.plates--; sfx('plate'); G.shake(0.12, 1);
      const px = this.platePos(this.plates);
      G.debris(px[0], px[1], [2, 0, 1], 9);
      return 'plate';
    }
    sfx('clink');
    return 'bounce';
  }

  platePos(i) {
    // 그림 왼쪽 위 기준 → 판 왼쪽 위
    const [cx, cy] = PLATE_SPOTS[i];
    const sx = this.face === 'left' ? cx : BOAR_W + 1 - cx;
    return [this.x - (BOAR_W + 2) / 2 + sx - 7, this.y - (BOAR_H + 2) + 1 + cy - 5];
  }

  draw(ctx) {
    const frames = BOAR[this.face];
    const moving = this.state === 'charge' || this.state === 'align';
    const fr = moving ? frames[1 + Math.floor(this.t * (this.state === 'charge' ? 12 : 6)) % 2] : frames[0];
    let img = this.flash > 0 && Math.floor(this.flash * 40) % 2 ? fr.f : fr.n;
    if (this.dying > 0 && Math.floor(this.dying * 12) % 2) img = fr.f;
    const sink = this.state === 'down' ? 3 : 0;
    const shakeX = this.state === 'windup' ? (Math.floor(this.t * 30) % 2 ? 1 : -1) : 0;
    const bob = moving ? (Math.floor(this.t * 12) % 2) : 0;
    ctx.drawImage(img, Math.round(this.x - img.width / 2 + shakeX), Math.round(this.y - img.height + 1 + sink - bob));
    for (let i = 0; i < this.plates; i++) {
      const [px, py] = this.platePos(i);
      ctx.drawImage(PLATE, Math.round(px + shakeX), Math.round(py + sink - bob));
    }
    if (this.state === 'stuck' || this.state === 'down') {
      for (let k = 0; k < 3; k++) {
        const a = this.t * 6 + k * 2.1, hx = this.face === 'left' ? this.x - 16 : this.x + 16;
        ctx.drawImage(STAR, Math.round(hx + Math.cos(a) * 10 - 3), Math.round(this.y - 36 + Math.sin(a) * 3 + sink));
      }
    }
  }
}

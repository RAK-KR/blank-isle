// 던전 3 보스: 목판 거인
// 평소에는 단단한 목판이라 칼이 튕김. 자기 먹 사본을 찍어 내고 사본들과 뒤섞여 다가옴(섞임).
// 섞여 있을 때 진짜를 찾아 치면 균형을 잃고 쓰러짐 → 쓰러진 동안 네 대까지.
// 사본은 가슴 무늬가 거울처럼 반대. 지우개로 지워지고, 칼로 치면 터지며 먹이 튐. 진짜는 지우개로 안 지워짐.
// 체력 절반 아래: 사본 셋, 섞인 뒤 한 번 더 자리를 바꿈, 걸음이 빨라짐.
import { Ent, moveBox } from './entity.js';
import { GIANT } from '../gfx/sprites.js';
import { sfx } from '../core/audio.js';

const D = (ctx, img, x, y) => ctx.drawImage(img, Math.round(x - img.width / 2), Math.round(y - img.height + 1));
const SPOTS = [[48, 70], [208, 70], [48, 150], [208, 150], [128, 60], [128, 158], [80, 110], [176, 110]];

// 맞는 상자는 보이는 그림(48×52)에 맞춤. 서 있을 땐 머리·팔까지, 쓰러지면 바닥에 누운 그림 크기.
// 벽 충돌(hw·hh)은 따로 작게 둠.
class Figure extends Ent {
  constructor(x, y) { super(x, y); this.hw = 15; this.hh = 40; this.t = 0; this.flash = 0; this.step = 0; }
  rect() {
    if (this.state === 'down') return [this.x - 24, this.y - 24, this.x + 24, this.y];
    return [this.x - 19, this.y - 48, this.x + 19, this.y];
  }
  cy() { return this.state === 'down' ? this.y - 12 : this.y - 24; }
  // 솔과 몸 사이 틈 (0 이하면 겹침)
  gap(p) {
    const r = this.rect();
    const gx = Math.max(r[0] - (p.x + 5), (p.x - 5) - r[2]);
    const gy = Math.max(r[1] - p.y, (p.y - 7) - r[3]);
    return Math.max(gx, gy);
  }
  // 몸으로 밀고 들어오지 않고 칼이 닿는 거리(틈 8px)에서 멈춰 섬 → 먼저 다가가 치면 맞힐 수 있음
  walkTo(G, dt, sp) {
    const p = G.player, dx = p.x - this.x, dy = (p.y - 4) - (this.y - 24), d = Math.hypot(dx, dy) || 1;
    if (this.gap(p) <= 8) return;
    moveBox(G, this, dx / d * sp * dt, dy / d * sp * dt, { pitSolid: true });
    this.step += dt * sp / 10;
  }
}

// 먹 사본
export class GiantCopy extends Figure {
  constructor(x, y, boss) { super(x, y); this.boss = boss; this.enemy = true; this.inky = true; }
  update(G, dt) {
    this.t += dt; if (this.flash > 0) this.flash -= dt;
    if (G.dialog.active || this.boss.dying > 0) return;
    if (this.boss.state === 'mingle') this.walkTo(G, dt, this.boss.speed);
  }
  touchDamage() { return this.boss.state === 'mingle' ? 1 : 0; }
  erase(G) { this.dead = true; sfx('erase'); G.poof(this.x, this.y - 20); G.debris(this.x, this.y - 20, [0, 1], 8); }
  hurt(G) {
    // 칼로 치면 터지며 먹이 튐
    this.dead = true; sfx('splash'); G.poof(this.x, this.y - 20); G.debris(this.x, this.y - 20, [0, 1], 12);
    const p = G.player;
    if (Math.hypot(p.x - this.x, p.y - this.y) < 40) p.hurt(G, 1, this.x, this.y - 10);
    if (!G.flags.giant_copy_said) { G.flags.giant_copy_said = true; G.toast('가짜였다! 먹이 사방으로 튀었다.'); }
    return true;
  }
  draw(ctx) { const f = GIANT.copy[Math.floor(this.step) % 2]; D(ctx, this.flash > 0 ? f.f : f.n, this.x, this.y); }
}

export class Giant extends Figure {
  constructor(x, y) {
    super(x, y);
    this.maxHp = 24; this.hp = 24; this.boss = true; this.enemy = true; this.solid = false;
    this.state = 'wait'; this.st = 0; this.phase = 1; this.dying = 0; this.copies = []; this.downHits = 0; this.layer = 0;
  }
  get speed() { return this.phase === 2 ? 30 : 22; }
  start() { this.set('walk'); }
  set(s) { this.state = s; this.st = 0; }

  update(G, dt) {
    if (G.dialog.active) return;
    this.t += dt; this.st += dt;
    if (this.flash > 0) this.flash -= dt;
    if (this.dying > 0) {
      this.dying -= dt;
      if (Math.random() < dt * 10) { G.poof(this.x + (Math.random() - 0.5) * 40, this.y - Math.random() * 40, true); if (Math.random() < 0.4) sfx('slam'); }
      if (this.dying <= 0) { this.dead = true; G.event('boss_dead', this); }
      return;
    }
    this.copies = this.copies.filter(c => !c.dead);
    const p2 = this.phase === 2;
    switch (this.state) {
      case 'wait': break;
      case 'walk':
        this.walkTo(G, dt, this.speed);
        if (this.st > (p2 ? 3 : 4)) { this.set('windup'); sfx('roar'); if (G.ink && this.gap(G.player) < 40) G.ink.setEmote('!', 0.8); }
        break;
      case 'windup':   // 팔을 들어 도장 찍을 준비
        if (this.st > 0.8) this.print(G);
        break;
      case 'mingle':   // 사본과 섞여 다가옴
        this.walkTo(G, dt, this.speed);
        if (p2 && !this.reshuffled && this.st > 3) { this.reshuffled = true; this.shuffle(G); }
        if (this.st > 10 || !this.copies.length && this.st > 1.5) { this.melt(G); this.set('walk'); }
        break;
      case 'down':     // 쓰러짐: 칠 기회
        if (this.st > (p2 ? 2.2 : 2.6) || this.downHits >= 4) { this.set('walk'); this.downHits = 0; sfx('roar'); G.shake(0.3, 1); }
        break;
    }
  }

  print(G) {
    const n = this.phase === 2 ? 3 : 2;
    sfx('slam'); G.shake(0.4, 2);
    // 팔을 들고 있을 때 바로 앞에 있으면 내리찍기에 맞음 (물러서면 피함)
    if (this.gap(G.player) < 14) G.player.hurt(G, 2, this.x, this.y - 10);
    for (let i = 0; i < n; i++) { const c = new GiantCopy(this.x, this.y, this); this.copies.push(c); G.spawn(c); }
    this.reshuffled = false;
    this.shuffle(G);
    this.set('mingle');
  }
  shuffle(G) {
    // 진짜와 사본이 먹 연기 속에서 자리를 바꿈
    const figs = [this, ...this.copies.filter(c => !c.dead)];
    const spots = SPOTS.slice().sort(() => Math.random() - 0.5).filter(([x, y]) => Math.hypot(x - G.player.x, y - G.player.y) > 50);
    figs.forEach((f, i) => { G.poof(f.x, f.y - 20); const s = spots[i % spots.length]; f.x = s[0]; f.y = s[1]; G.poof(f.x, f.y - 20); });
    sfx('ink');
  }
  melt(G) { for (const c of this.copies) if (!c.dead) { c.dead = true; G.poof(c.x, c.y - 20); } this.copies = []; }

  // 몸에 부딪히면 1 (아픈 건 예고가 보이는 내리찍기 2)
  touchDamage() { return this.dying > 0 || this.state === 'wait' || this.state === 'down' ? 0 : 1; }
  erase(G) {
    // 진짜는 지워지지 않음
    sfx('clink');
    if (!G.flags.giant_erase_said) { G.flags.giant_erase_said = true; G.toast('지우개로 문질러도 지워지지 않는다!'); }
  }
  hurt(G, dmg, fx, fy) {
    if (this.dying > 0 || this.state === 'wait') return false;
    if (this.state === 'mingle') {
      // 진짜를 찾음 → 균형을 잃고 쓰러짐, 사본은 녹아내림
      this.melt(G); this.set('down'); this.downHits = 0; this.flash = 0.2;
      sfx('boss_hit'); G.shake(0.3, 2); G.hitSpark(fx, fy);
      if (!G.flags.giant_found_said) { G.flags.giant_found_said = true; G.toast('진짜다! 거인이 휘청이며 쓰러졌다.'); }
      return true;
    }
    if (this.state !== 'down') {
      if (this.flash <= 0) { sfx('clink'); this.flash = 0.08; }
      if (!G.flags.giant_armor_said) { G.flags.giant_armor_said = true; G.toast('단단한 목판이라 칼이 튕겨 나간다.'); }
      return false;
    }
    if (this.flash > 0.05) return false;
    this.hp -= dmg; this.flash = 0.22; this.downHits++;
    sfx('boss_hit'); G.hitSpark(fx, fy);
    if (this.hp <= this.maxHp / 2 && this.phase === 1) this.phase = 2;
    if (this.hp <= 0) { this.hp = 0; this.dying = 2.4; this.melt(G); sfx('roar'); G.bossDying(this); }
    return true;
  }
  roped(G) { sfx('clink'); return 'bounce'; }
  draw(ctx) {
    let f = GIANT.real[this.state === 'walk' || this.state === 'mingle' ? Math.floor(this.step) % 2 : 0];
    let img = this.flash > 0 && Math.floor(this.flash * 40) % 2 ? f.f : f.n;
    if (this.dying > 0 && Math.floor(this.dying * 12) % 2) img = f.f;
    if (this.state === 'down') {
      // 뒤로 넘어짐: 낮게 눕힌 그림
      // 뒤로 넘어져 누운 몸: 옆으로 눕혀 납작하게 (x ±26, 바닥에서 높이 24)
      ctx.save(); ctx.translate(Math.round(this.x), Math.round(this.y - 12)); ctx.rotate(-Math.PI / 2); ctx.scale(0.5, 1);
      ctx.drawImage(img, -img.width / 2, -img.height / 2); ctx.restore();
      return;
    }
    const lift = this.state === 'windup' ? Math.round(Math.sin(this.st * 20)) : 0;
    D(ctx, img, this.x, this.y + lift);
  }
}

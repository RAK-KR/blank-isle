// 던전 2 보스: 책벌레 여왕
// 깜깜한 서고. 네 귀퉁이 횃불 중 두 개 이상이 켜져 있을 때만 모습이 드러나고 칼이 닿음.
// 여왕은 켜진 횃불로 날아가 날갯짓으로 끔. 급강하 뒤 잠깐 낮게 떠 있을 때가 치기 좋은 때.
// 체력 절반 아래: 횃불을 더 자주 끄고, 가끔 책장 나방 떼로 흩어짐(베면 여왕이 약해짐).
// 높이 떠다닐 때는 닿아도 안 다치고, 예고 뒤 급강하만 아픔. 횃불 끄러 가는 중에 맞으면 멈춤. 네 번 연달아 맞으면 가까운 횃불 둘을 끔.
import { Ent } from './entity.js';
import { QUEEN, QUEEN_EYES } from '../gfx/sprites.js';
import { SHADES } from '../core/palette.js';
import { sfx } from '../core/audio.js';
import { PageMoth } from './enemies.js';

const TORCHES = [[2, 2], [13, 2], [2, 8], [13, 8]];

export class Queen extends Ent {
  constructor(x, y) {
    super(x, y);
    this.hw = 14; this.hh = 22; this.maxHp = 20; this.hp = 20;
    this.state = 'wait'; this.st = 0; this.t = 0; this.flash = 0;
    this.boss = true; this.enemy = true; this.phase = 1; this.dying = 0;
    this.gustCD = 5; this.diveCD = 2.5; this.scatterCD = 0; this.pages = [];
    this.layer = 2; this.streak = 0; this.streakT = 0;
  }
  rect() { return [this.x - this.hw, this.y - 28, this.x + this.hw, this.y - 6]; }
  cy() { return this.y - 17; }
  start() { this.set('drift'); }
  set(s) { this.state = s; this.st = 0; }
  litCount(G) { return TORCHES.filter(([c, r]) => G.room.tile(c, r) === 't').length; }
  visible(G) { return this.state !== 'scatter' && this.state !== 'wait' && this.litCount(G) >= 2; }

  update(G, dt) {
    if (G.dialog.active) return;
    this.t += dt; this.st += dt;
    if (this.flash > 0) this.flash -= dt;
    if (this.dying > 0) {
      this.dying -= dt;
      if (Math.random() < dt * 10) { G.poof(this.x + (Math.random() - 0.5) * 50, this.y - Math.random() * 30, true); if (Math.random() < 0.5) sfx('page'); }
      if (this.dying <= 0) { this.dead = true; G.event('boss_dead', this); }
      return;
    }
    const p = G.player, p2 = this.phase === 2;
    const fly = (tx, ty, sp) => {
      const dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy);
      if (d < 0.5) return 0;
      const s = Math.min(d, sp * dt); this.x += dx / d * s; this.y += dy / d * s;
      return d - s;
    };
    if (this.streakT > 0) { this.streakT -= dt; if (this.streakT <= 0) this.streak = 0; }
    if (this.timers > 0) { this.timers -= dt; if (this.timers <= 0) { this.scatter(G); return; } }
    if (this.state !== 'scatter') { this.gustCD -= dt; this.diveCD -= dt; }
    if (p2) this.scatterCD -= dt;

    switch (this.state) {
      case 'wait': break;
      case 'drift': {
        fly(128 + Math.cos(this.t * 0.7) * 72, 92 + Math.sin(this.t * 1.1) * 30, 55);
        if (p2 && this.scatterCD <= 0) { this.scatter(G); break; }
        if (this.gustCD <= 0 && this.litCount(G) > 0) { this.target = this.nearestLit(G); this.set('toTorch'); break; }
        if (this.diveCD <= 0) { this.set('windup'); if (G.ink) G.ink.setEmote('!', 0.8); sfx('gust'); }
        break;
      }
      case 'toTorch': {
        const [c, r] = this.target;
        if (G.room.tile(c, r) !== 't') { this.set('drift'); this.gustCD = 0.6; break; }
        const left = fly(c * 16 + 8 + (c < 8 ? 18 : -18), r * 16 + 26, p2 ? 95 : 80);
        if (left < 2) this.set('gust');
        break;
      }
      case 'gust':
        if (this.st > (p2 ? 0.75 : 1.0)) {
          const [c, r] = this.target;
          if (G.room.tile(c, r) === 't') { G.room.setTile(c, r, 'u'); sfx('gust'); G.debris(c * 16 + 8, r * 16 + 2, [2, 1], 6); }
          this.gustCD = p2 ? 4 : 6.5;
          this.set('drift');
        }
        break;
      case 'windup':
        if (this.st > 0.85) { const dx = p.x - this.x, dy = p.y - this.y, d = Math.hypot(dx, dy) || 1; this.vx = dx / d * 190; this.vy = dy / d * 190; this.set('dive'); }
        break;
      case 'dive':
        this.x += this.vx * dt; this.y += this.vy * dt;
        this.x = Math.max(28, Math.min(228, this.x)); this.y = Math.max(44, Math.min(164, this.y));
        if (this.st > 0.55) { this.set('recover'); }
        break;
      case 'recover':
        fly(this.x, this.y, 0);
        if (this.st > 1.3) { this.diveCD = p2 ? 2.5 : 3.4; this.set('drift'); }
        break;
      case 'burst':
        // 연달아 맞으면 크게 날갯짓: 횃불이 모두 꺼지고 솔이 밀려남
        if (this.st > 0.35 && !this.blown) {
          this.blown = true;
          const near = TORCHES.filter(([c, r]) => G.room.tile(c, r) === 't').sort((a, b) => Math.hypot(a[0] * 16 + 8 - this.x, a[1] * 16 + 8 - this.y) - Math.hypot(b[0] * 16 + 8 - this.x, b[1] * 16 + 8 - this.y)).slice(0, 2);
          for (const [c, r] of near) { G.room.setTile(c, r, 'u'); G.debris(c * 16 + 8, r * 16 + 2, [2, 1], 4); }
          sfx('gust'); sfx('roar'); G.shake(0.4, 2);
          const dx = p.x - this.x, dy = p.y - this.y, d = Math.hypot(dx, dy) || 1;
          if (d < 80) { p.kb = 0.18; p.kvx = dx / d * 150; p.kvy = dy / d * 150; }
        }
        if (this.st > 0.9) { this.blown = false; this.gustCD = 3; this.diveCD = 1.6; this.set('drift'); }
        break;
      case 'scatter': {
        const alive = this.pages.filter(m => !m.dead);
        if (this.st > 6 && !this.calling) { this.calling = true; alive.forEach(m => { m.home = true; }); }
        if (!alive.length) { this.pages = []; this.calling = false; this.scatterCD = 11; this.set('drift'); sfx('gust'); }
        break;
      }
    }
  }

  nearestLit(G) {
    let best = null, bd = 1e9;
    for (const t of TORCHES) if (G.room.tile(t[0], t[1]) === 't') { const d = Math.hypot(t[0] * 16 + 8 - this.x, t[1] * 16 + 8 - this.y); if (d < bd) { bd = d; best = t; } }
    return best;
  }

  scatter(G) {
    this.set('scatter'); this.calling = false; sfx('page'); sfx('gust');
    this.pages = [];
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2;
      const m = new PageMoth(this.x + Math.cos(a) * 14, this.y - 14 + Math.sin(a) * 10, this);
      m.a = a; this.pages.push(m); G.spawn(m);
    }
  }
  pageCut(G) {
    if (this.dying > 0) return;
    this.hp -= 1; sfx('boss_hit');
    if (this.hp <= 0) this.kill(G);
  }

  touchDamage() {
    // 높이 떠다니는 동안은 몸에 닿아도 안 다침: 예고(날갯짓 소리·잉크 '!') 뒤 급강하만 아픔
    if (this.dying > 0 || this.state !== 'dive') return 0;
    return this.phase === 2 ? 2 : 1;
  }

  hurt(G, dmg, fx, fy) {
    if (this.dying > 0 || this.state === 'scatter') return false;
    if (!this.visible(G)) {
      if (this.flash <= 0) { sfx('error'); this.flash = 0.1; }
      if (!G.flags.queen_dark) { G.flags.queen_dark = true; G.toast('칼이 어둠만 가른다. 아무것도 닿지 않는다.'); }
      return false;
    }
    if (this.flash > 0.1) return false;
    this.hp -= dmg; this.flash = 0.24; sfx('boss_hit');
    G.hitSpark(fx, fy);
    this.streak++; this.streakT = 2.5;
    if (this.streak >= 4 && this.hp > 0 && this.state !== 'burst') { this.streak = 0; this.set('burst'); }
    if (this.state === 'recover') this.st = Math.max(this.st, 0.5); // 맞으면 조금 일찍 날아오름
    if (this.state === 'toTorch' || this.state === 'gust') { this.gustCD = 3; this.set('drift'); }   // 끄러 가다 맞으면 멈춤
    if (this.hp <= this.maxHp / 2 && this.phase === 1) { this.phase = 2; this.timers = 0.35; }
    if (this.hp <= 0) this.kill(G);
    return true;
  }
  kill(G) {
    this.hp = 0; this.dying = 2.4; sfx('roar'); G.bossDying(this);
    for (const m of this.pages) m.dead = true;
    for (const [c, r] of TORCHES) G.room.setTile(c, r, 't');
  }

  draw() { /* 어둠 위에 그림 (drawOverDark) */ }
  drawOverDark(ctx, G) {
    if (this.state === 'scatter') return;
    const flap = this.state === 'gust' || this.state === 'windup' || this.state === 'burst' ? 14 : this.state === 'dive' ? 0 : 5;
    const fr = QUEEN[flap ? Math.floor(this.t * flap) % 2 : 1];
    const lowY = this.state === 'recover' ? 4 : 0;
    const X = Math.round(this.x - fr.n.width / 2), Y = Math.round(this.y - fr.n.height + 1 - 6 + lowY + Math.sin(this.t * 3) * 2);
    if (this.visible(G) || this.dying > 0) {
      let img = this.flash > 0 && Math.floor(this.flash * 40) % 2 ? fr.f : fr.n;
      if (this.dying > 0 && Math.floor(this.dying * 12) % 2) img = fr.f;
      ctx.drawImage(img, X, Y);
    } else if (this.state === 'windup' || this.state === 'dive' || Math.floor(this.t * 3) % 5) {
      // 어둠 속: 눈만 반짝
      ctx.fillStyle = SHADES[3];
      for (const [ex, ey] of QUEEN_EYES) ctx.fillRect(X + ex + 1, Y + ey + 1, 2, 2);   // 그림 바깥선 1칸 포함
    }
  }
}

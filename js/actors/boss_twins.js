// 던전 5 보스: 쌍둥이 기준석
// 방 양 끝에 선 돌기둥 둘. 한쪽만 치면 표시가 잠깐 빛나고 끝(1초). 빛나는 동안 다른 쪽을 치면 둘 다 금이 감(3).
// 걸어서는 1초 안에 못 닿음 → 디바이더 다리를 한쪽 옆에 꽂아 두고, 다른 쪽을 친 뒤 순간이동.
// 공격: 번갈아 땅을 울려 퍼지는 고리. 닿는 범위가 정해져 있고(예고 때 바닥에 점선으로 보임),
//       그 밖으로 걸어 나가거나 디바이더로 순간이동해 피함.
// 체력 절반 아래: 땅속으로 가라앉았다 자리를 바꿔 솟음, 고리가 둘씩, 굴러오는 돌 조각.
import { Ent } from './entity.js';
import { STONE, ITEM } from '../gfx/sprites.js';
import { SHADES } from '../core/palette.js';
import { sfx } from '../core/audio.js';

const D = (ctx, img, x, y) => ctx.drawImage(img, Math.round(x - img.width / 2), Math.round(y - img.height + 1));
const SPOTS = [[40, 104], [216, 104], [128, 56], [128, 150]];

export class Stone extends Ent {
  constructor(x, y, ctl, idx) { super(x, y); this.ctl = ctl; this.idx = idx; this.hw = 12; this.hh = 40; this.solid = true; this.flash = 0; this.lit = 0; this.sink = 0; this.enemy = false; }
  hurt(G, dmg, fx, fy) { return this.ctl.onHit(G, this, fx, fy); }
  roped(G) { sfx('clink'); return 'bounce'; }
  erase(G) { sfx('clink'); }
  update(G, dt) { if (this.flash > 0) this.flash -= dt; if (this.lit > 0) this.lit -= dt; }
  draw(ctx) {
    if (this.sink >= 1) return;
    const s = this.lit > 0 ? STONE.lit : STONE.dark, img = this.flash > 0 && Math.floor(this.flash * 40) % 2 ? s.f : s.n;
    const cut = Math.round(this.sink * (img.height - 2));
    ctx.drawImage(img, 0, 0, img.width, img.height - cut, Math.round(this.x - img.width / 2), Math.round(this.y - img.height + 1 + cut), img.width, img.height - cut);
    if (this.lit > 0) { ctx.fillStyle = SHADES[0]; const w = Math.round(22 * this.lit); ctx.fillRect(Math.round(this.x - 11), Math.round(this.y + 3), w, 2); }
  }
}

/** 굴러오는 돌 조각 */
class Pebble extends Ent {
  constructor(x, y, vx, vy) { super(x, y); this.vx = vx; this.vy = vy; this.hw = 4; this.hh = 6; this.life = 3; this.projectile = true; this.t = 0; }
  update(G, dt) {
    this.t += dt; this.life -= dt; this.x += this.vx * dt; this.y += this.vy * dt;
    if (this.life <= 0 || this.x < 18 || this.x > 238 || this.y < 22 || this.y > 166) this.dead = true;
  }
  touchDamage() { return 1; }
  draw(ctx) { ctx.drawImage(ITEM.stonebit, Math.round(this.x - 4), Math.round(this.y - 6 - Math.abs(Math.sin(this.t * 12)) * 2)); }
}

export class Twins extends Ent {
  constructor() {
    super(128, 100);
    this.maxHp = 30; this.hp = 30; this.boss = true; this.enemy = true; this.solid = false; this.hw = 0; this.hh = 0;
    this.state = 'wait'; this.st = 0; this.t = 0; this.phase = 1; this.dying = 0; this.rings = []; this.turn = 0; this.atk = 2;
    this.stones = null;
  }
  rect() { return [-99, -99, -98, -98]; }   // 조종 역할만: 칼에 안 닿음
  setup(G) {
    this.stones = [new Stone(SPOTS[0][0], SPOTS[0][1], this, 0), new Stone(SPOTS[1][0], SPOTS[1][1], this, 1)];
    for (const s of this.stones) G.spawn(s);
  }
  start() { this.state = 'fight'; this.st = 0; }
  onHit(G, stone, fx, fy) {
    if (this.dying > 0 || this.state === 'wait' || stone.sink > 0.2) return false;
    if (stone.flash > 0.05) return false;
    const other = this.stones[1 - stone.idx];
    stone.flash = 0.2;
    if (other.lit > 0) {
      // 둘 다 금이 감
      other.lit = 0; stone.lit = 0; other.flash = 0.3;
      this.hp -= 3; sfx('boss_hit'); G.shake(0.4, 2); G.hitSpark(fx, fy);
      G.debris(stone.x, stone.y - 20, [0, 1, 2], 8); G.debris(other.x, other.y - 20, [0, 1, 2], 8);
      if (!G.flags.twins_hit_said) { G.flags.twins_hit_said = true; G.toast('두 돌이 한꺼번에 금이 갔다!'); }
      if (this.hp <= this.maxHp / 2 && this.phase === 1) { this.phase = 2; this.swapT = 1.5; }
      if (this.hp <= 0) { this.hp = 0; this.dying = 2.6; sfx('collapse'); G.bossDying(this); }
      return true;
    }
    stone.lit = 1.0; sfx('clink');
    if (!G.flags.twins_lit_said) { G.flags.twins_lit_said = true; G.toast('돌의 표지가 잠깐 빛나다 꺼졌다.'); }
    return true;
  }
  update(G, dt) {
    if (G.dialog.active) return;
    this.t += dt; this.st += dt;
    if (!this.stones) this.setup(G);
    if (this.dying > 0) {
      this.dying -= dt;
      for (const s of this.stones) s.sink = Math.min(1, s.sink + dt * 0.4);
      if (Math.random() < dt * 8) { const s = this.stones[Math.random() < 0.5 ? 0 : 1]; G.poof(s.x + (Math.random() - 0.5) * 20, s.y - Math.random() * 40, true); }
      if (this.dying <= 0) { this.dead = true; for (const s of this.stones) s.dead = true; G.event('boss_dead', this); }
      return;
    }
    if (this.state !== 'fight') return;
    // 고리 공격
    this.atk -= dt;
    if (this.atk <= 0) {
      const p2 = this.phase === 2;
      const who = p2 ? this.stones : [this.stones[this.turn++ % 2]];
      const R = p2 ? 76 : 84;   // 2단계는 두 돌이 함께 울리므로 범위를 줄여 사이에 피할 띠를 남김
      // 2단계 돌 조각은 한 번에 하나, 솔에게서 먼 돌에서 (두 방향에서 동시에 오면 비킬 데가 없음)
      const pl0 = G.player, far = who.filter(s => s.sink < 0.5).sort((a, b) => Math.hypot(b.x - pl0.x, b.y - pl0.y) - Math.hypot(a.x - pl0.x, a.y - pl0.y))[0];
      for (const s of who) if (s.sink < 0.5) this.rings.push({ x: s.x, y: s.y - 4, r: 6, warn: 1.1, max: R, pebble: p2 && s === far, from: s });
      // 범위 안에 있으면 잉크가 미리 알려 줌
      const pl = G.player;
      if (G.ink && this.rings.some(r => r.warn > 0 && Math.hypot(pl.x - r.x, (pl.y - r.y) * 1.6) < r.max + 8)) G.ink.setEmote('!', 0.9);
      sfx('slam'); G.shake(0.2, 1);
      this.atk = p2 ? 3.0 : 2.6;
    }
    for (const r of this.rings) {
      if (r.warn > 0) {
        r.warn -= dt;
        // 2단계: 고리가 퍼지기 시작할 때 돌 조각이 솔 쪽으로 굴러 나옴 (옆으로 비켜서 피함)
        if (r.warn <= 0 && r.pebble && r.from.sink < 0.5) {
          const s = r.from, p = G.player, dx = p.x - s.x, dy = p.y - s.y, d = Math.hypot(dx, dy) || 1;
          G.spawn(new Pebble(s.x, s.y - 2, dx / d * 55, dy / d * 55));
        }
        continue;
      }
      r.r += dt * 58;   // 걷는 속도(66)보다 느림: 예고 때 바로 걸어 나가면 피함
      const p = G.player, d = Math.hypot(p.x - r.x, (p.y - r.y) * 1.6);
      if (r.r <= r.max && Math.abs(d - r.r) < 5 && p.fall <= 0) p.hurt(G, 1, r.x, r.y);
    }
    this.rings = this.rings.filter(r => r.r < r.max + 6);
    // 2단계: 가라앉았다 자리를 바꿈
    if (this.phase === 2) {
      this.swapT -= dt;
      if (this.swapT <= 0 && !this.swapping) { this.swapping = 1; sfx('collapse'); }
      if (this.swapping) {
        for (const s of this.stones) s.sink = Math.min(1, s.sink + dt * 1.2);
        if (this.stones[0].sink >= 1 && this.swapping === 1) {
          this.swapping = 2;
          const p = G.player;
          // 솔에게서 먼 두 자리
          const order = SPOTS.map((sp, i) => [i, Math.hypot(sp[0] - p.x, sp[1] - p.y)]).sort((a, b) => b[1] - a[1]);
          const a = SPOTS[order[0][0]], b = SPOTS[order[1][0]];
          this.stones[0].x = a[0]; this.stones[0].y = a[1]; this.stones[1].x = b[0]; this.stones[1].y = b[1];
          for (const s of this.stones) { s.lit = 0; s.solid = true; }
        }
        if (this.swapping === 2) {
          for (const s of this.stones) s.sink = Math.max(0, s.sink - dt * 2.4);
          if (this.stones[0].sink <= 0) { this.swapping = 0; this.swapT = 6; sfx('slam'); }
        }
      }
    }
  }
  touchDamage() { return 0; }
  drawUnder(ctx) {
    // 닿는 범위: 예고하는 동안 바닥에 성긴 점선 (퍼지는 동안에도 끝자리를 흐리게)
    for (const r of this.rings) {
      if (r.warn <= 0 && Math.floor(this.t * 8) % 2) continue;
      // 바닥 무늬에 묻히지 않게 짙은 끊긴 줄 (짧은 줄 사이를 비움)
      ctx.fillStyle = SHADES[0];
      for (let a = 0; a < Math.PI * 2; a += 0.05) {
        if (Math.floor(a / 0.05) % 4 === 3) continue;
        const px = r.x + Math.cos(a) * r.max, py = r.y + Math.sin(a) * r.max / 1.6;
        if (px < 16 || px > 238 || py < 16 || py > 158) continue;   // 벽 위에는 안 그림
        ctx.fillRect(Math.round(px), Math.round(py), 2, 2);
      }
    }
    for (const r of this.rings) {
      ctx.fillStyle = SHADES[r.warn > 0 ? (Math.floor(r.warn * 12) % 2 ? 0 : 1) : 0];
      const rr = r.warn > 0 ? 14 : r.r;
      for (let a = 0; a < Math.PI * 2; a += 0.12) ctx.fillRect(Math.round(r.x + Math.cos(a) * rr), Math.round(r.y + Math.sin(a) * rr / 1.6), 2, 2);
    }
  }
  draw() {}
}

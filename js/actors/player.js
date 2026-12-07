// 주인공 솔
import { Ent, moveBox, DIRS, overlap } from './entity.js';
import { HERO, SWORD, ITEM } from '../gfx/sprites.js';
import { input } from '../core/input.js';
import { sfx } from '../core/audio.js';
import { fireRope, updateRope, drawRope } from '../items/rope.js';
import { Block } from './objects.js';
import { useLamp } from '../items/lamp.js';
import { useEraser } from '../items/eraser.js';

const SPEED = 66, SWING = 0.22, HAND = 6;
const DIR_ANG = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };

export class Player extends Ent {
  constructor(x, y) {
    super(x, y);
    this.hw = 5; this.hh = 7;
    this.dir = 'down'; this.moving = false; this.walkT = 0;
    this.swing = 0; this.hitSet = new Set();
    this.iframes = 0; this.kb = 0; this.kvx = 0; this.kvy = 0;
    this.rope = null; this.ropeLock = false; this.pulled = false;
    this.fall = 0; this.pushT = 0; this.getItem = null; this.canPick = true;
    this.frozen = false;
  }

  swingAngle() {
    const p = 1 - Math.max(this.swing, 0) / SWING;
    const s = this.dir === 'left' ? -1 : 1, e = 1 - (1 - p) * (1 - p);
    return DIR_ANG[this.dir] + s * (-1.15 + 2.3 * e);
  }

  frontPoint(dist = 10) { const [dx, dy] = DIRS[this.dir]; return [this.x + dx * dist, this.y - 4 + dy * dist]; }

  update(G, dt) {
    if (this.iframes > 0) this.iframes -= dt;
    if (this.lampT > 0) this.lampT -= dt;
    if (this.eraseT > 0) this.eraseT -= dt;
    if (this.fall > 0) {
      this.fall -= dt;
      if (this.fall <= 0) G.afterFall();
      return;
    }
    if (this.getItem) return;
    // 넉백
    if (this.kb > 0) { this.kb -= dt; moveBox(G, this, this.kvx * dt, this.kvy * dt, { offEdge: false }); return; }
    // 줄
    if (this.rope) {
      updateRope(G, this, dt);
      if (this.pulled) { this.moving = false; return; }
      if (this.rope && this.rope.phase === 'tug') {
        this.moving = false;
        const key = G.inv.slots.b === 'rope' ? 'b' : 'c';
        if (input.pressed(key)) this.rope.tugTarget.tugPress();
        return;
      }
    }
    if (G.busy || this.frozen) { this.moving = false; this.queued = null; return; }

    // 칼 휘두르는 중
    if (this.swing > 0) {
      this.swing -= dt;
      this.swordHits(G);
      this.moving = false;
      // 휘두르는 중에 누른 도구 버튼은 기억해 두었다가 휘두르기가 끝나면 씀 (디바이더 연달아 치기 등)
      for (const b of ['b', 'c']) if (input.pressed(b)) this.queued = b;
      return;
    }
    const queued = this.queued; this.queued = null;
    // 버튼
    if (input.pressed('a')) {
      if (G.tryInteract()) return;
      if (G.inv.sword) { this.swing = SWING; this.hitSet = new Set(); sfx('sword'); this.swordHits(G); return; }
    }
    for (const b of ['b', 'c']) {
      if (!input.pressed(b) && queued !== b) continue;
      const it = G.inv.slots[b];
      if (it === 'rope' && !this.rope) { fireRope(G, this); return; }
      if (it === 'lamp') { useLamp(G, this); return; }
      if (it === 'eraser') { if (!(this.eraseT > 0)) useEraser(G, this); return; }
      if (it === 'inkcmd') { if (G.ink) G.ink.command(G); return; }
      if (it === 'pen') { G.usePen(); return; }
      if (it === 'divider') { G.useDivider(); return; }
      if (!it) G.toast('비어 있는 칸이다. 메뉴(Enter)에서 도구를 고르자.');
    }
    if (this.ropeLock) { this.moving = false; return; }

    // 이동
    let [ix, iy] = input.dir();
    this.moving = !!(ix || iy);
    if (this.moving) {
      // 바라보는 쪽: 대각선이면 지금 방향 유지
      const cand = [];
      if (ix) cand.push(ix > 0 ? 'right' : 'left');
      if (iy) cand.push(iy > 0 ? 'down' : 'up');
      if (!cand.includes(this.dir)) this.dir = cand[cand.length === 2 ? 1 : 0];
      const len = Math.hypot(ix, iy);
      if (this.slowT > 0) this.slowT -= dt;
      const sp = SPEED * (this.slowT > 0 ? 0.55 : 1) * dt;   // 물병에 젖으면 잠깐 느려짐
      const h = moveBox(G, this, ix / len * sp, iy / len * sp, { nudge: true, offEdge: true, ignore: o => o.pickup });
      this.walkT += dt;
      // 밀기
      if ((h.hitX && !iy) || (h.hitY && !ix)) {
        const [fx, fy] = this.frontPoint(8);
        const blk = G.ents.find(e => e instanceof Block && !e.moving && fx > e.x - 8 && fx < e.x + 8 && fy > e.y - 16 && fy < e.y);
        if (blk) { this.pushT += dt; if (this.pushT > 0.3) { this.pushT = 0; blk.tryPush(G, Math.sign(ix), Math.sign(iy)); } }
        else this.pushT = 0;
      } else this.pushT = 0;
    } else { this.walkT = 0; this.pushT = 0; }

    // 구덩이
    const ft = G.room.info(Math.floor(this.x / 16), Math.floor((this.y - 3) / 16));
    if (ft && ft.pit && !this.pulled && !(ft.bridge && G.inv.lamp) && !(ft.fogstep && G.fogThick)) { this.startFall(G); return; }
  }

  startFall(G) {
    this.fall = 0.7; this.rope = null; this.ropeLock = false; sfx('fall');
    const t = G.room.tile(Math.floor(this.x / 16), Math.floor((this.y - 3) / 16));
    // 구덩이 가운데로 빨려 들어가게
    this.x = Math.floor(this.x / 16) * 16 + 8; this.y = Math.floor((this.y - 3) / 16) * 16 + 12;
    return t;
  }

  swordHits(G) {
    const a = this.swingAngle(), hx = this.x, hy = this.y - HAND;
    const pts = [6, 11, 16].map(r => [hx + Math.cos(a) * r, hy + Math.sin(a) * r]);
    for (const e of G.ents) {
      if (e.dead || e === this || this.hitSet.has(e)) continue;
      if (!e.hurt && !e.hit) continue;
      const rc = e.rect(), pad = 2;
      if (pts.some(([x, y]) => x > rc[0] - pad && x < rc[2] + pad && y > rc[1] - pad && y < rc[3] + pad)) {
        this.hitSet.add(e);
        if (e.hurt) e.hurt(G, G.flags.up_sword ? 2 : 1, this.x, this.y - 4);
        else if (e.hit) e.hit(G);
      }
    }
    // 풀숲 베기
    for (const [x, y] of pts.slice(1)) {
      const tx = Math.floor(x / 16), ty = Math.floor(y / 16), key = tx + ',' + ty;
      if (this.hitSet.has(key)) continue;
      const inf = G.room.info(tx, ty);
      if (inf && inf.cut) { this.hitSet.add(key); G.cutBush(tx, ty); }
    }
  }

  hurt(G, dmg, fx, fy) {
    if (this.iframes > 0 || this.fall > 0 || this.getItem) return false;
    if (G.busy || G.dialog.active) return false;   // 대화·장면 중에는 다치지 않음
    G.inv.hp -= dmg; this.iframes = 1.1; sfx('hurt');
    const dx = this.x - fx, dy = this.y - 4 - fy, d = Math.hypot(dx, dy) || 1;
    if (!this.pulled) { this.kb = 0.14; this.kvx = dx / d * 170; this.kvy = dy / d * 170; }
    G.shake(0.15, 2);
    if (G.inv.hp <= 0) { G.inv.hp = 0; G.gameOver(); }
    return true;
  }

  draw(ctx, G) {
    if (this.fall > 0) {
      const k = this.fall / 0.7, s = HERO.down.idle.n;
      const w = Math.max(2, Math.round(s.width * k)), h = Math.max(2, Math.round(s.height * k));
      ctx.drawImage(s, Math.round(this.x - w / 2), Math.round(this.y - h), w, h);
      return;
    }
    const blink = this.iframes > 0 && Math.floor(this.iframes * 16) % 2;
    if (this.getItem) {
      const s = HERO.get;
      ctx.drawImage(blink ? s.f : s.n, Math.round(this.x - s.n.width / 2), Math.round(this.y - s.n.height + 1));
      const it = this.getItem;
      if (it) ctx.drawImage(it, Math.round(this.x - it.width / 2), Math.round(this.y - s.n.height - it.height - 1));
      return;
    }
    let sword = null;
    if (this.swing > 0) {
      const a = this.swingAngle();
      const idx = ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8, sw = SWORD[idx];
      const hx = this.x + Math.cos(a) * 4, hy = this.y - HAND + Math.sin(a) * 4;
      sword = () => ctx.drawImage(sw.img, Math.round(hx - sw.ax), Math.round(hy - sw.ay));
    }
    if (sword && this.dir === 'up') sword();
    if (this.rope && this.dir === 'up') drawRope(ctx, this);
    const fr = this.moving || this.pulled ? ['w1', 'idle', 'w2', 'idle'][Math.floor(this.walkT * 8) % 4] : 'idle';
    const s = HERO[this.dir][this.pulled ? 'idle' : fr];
    let lunge = this.swing > 0 ? 1 : 0;
    const [ldx, ldy] = DIRS[this.dir];
    if (this.rope && this.rope.phase === 'tug') lunge = -1 - (Math.floor(G.t * 20) % 2);
    ctx.drawImage(blink ? s.f : s.n, Math.round(this.x - s.n.width / 2 + ldx * lunge), Math.round(this.y - s.n.height + 1 + ldy * lunge));
    if (sword && this.dir !== 'up') sword();
    if (this.lampT > 0) { const [lx, ly] = this.frontPoint(9); ctx.drawImage(ITEM.lamp, Math.round(lx - 5), Math.round(ly - 8)); }
    if (this.eraseT > 0) { const [lx, ly] = this.frontPoint(9 + Math.round(Math.sin(this.eraseT * 40) * 2)); ctx.drawImage(ITEM.eraser, Math.round(lx - 5), Math.round(ly - 6)); }
    if (this.rope && this.dir !== 'up') drawRope(ctx, this);
  }
}

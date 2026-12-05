// 동료 잉크
// - 따라다니다가 오래 서 있으면 납작 엎드려 잠
// - 물가에서는 솔 머리 위로 올라탐 (물을 싫어함)
// - 어두운 곳에서 희미하게 빛남 (빛 계산은 game.js의 어둠 그리기에서)
// - "잉크 보내기": 바라보는 쪽으로 콩콩 뛰어감. 갈대·책장 구멍은 지나가고, 물·구덩이 앞에서는 멈춤.
//   발판을 누르고, 작은 물건을 물어 오고, 숨은 상자를 찾아냄
// - 머리 위 말풍선: ! ? … 땀방울
import { Ent, DIRS } from './entity.js';
import { INK } from '../gfx/sprites.js';
import { SHADES } from '../core/palette.js';
import { sfx } from '../core/audio.js';

export const INK_RANGE = 104, INK_SPEED = 120;

export class Ink extends Ent {
  constructor(x, y) {
    super(x, y);
    this.t = 0; this.idle = 0; this.flat = false; this.hidden = false; this.hop = 0;
    this.layer = 0; this.blink = 2; this.hw = 3; this.hh = 4;
    this.mode = 'follow';   // follow | go | stop | back
    this.emote = null; this.carry = null; this.ride = false; this.z = 0;
    this.fear = false; this.scanT = 0;
  }
  setEmote(ch, dur = 1.4) { this.emote = { ch, t: dur }; }
  /** 지우개를 피함: 옆으로 폴짝 */
  dodge(G, p) {
    const side = (p.dir === 'up' || p.dir === 'down') ? [18, 0] : [0, 14];
    const s = Math.random() < 0.5 ? 1 : -1;
    this.x += side[0] * s; this.y += side[1] * s; this.z = 6;
    this.setEmote('sweat', 1.2); sfx('ink_squeak');
    if (!G.flags.ink_eraser_said) { G.flags.ink_eraser_said = true; G.toast('잉크가 질겁하며 피했다.'); }
  }
  reset() { if (this.carry) this.carry.carriedBy = false; this.mode = 'follow'; this.carry = null; this.z = 0; this.emote = null; }
  get busy() { return this.mode !== 'follow'; }

  /** 잉크 보내기 (도구 칸) */
  command(G) {
    if (this.hidden || this.scripted) return;
    if (this.mode === 'go' || this.mode === 'stop') { this.mode = 'back'; sfx('ink_squeak'); return; }
    if (this.mode !== 'follow') return;
    const p = G.player, [dx, dy] = DIRS[p.dir];
    // 솔 발밑에서 출발. 가는 줄은 칸 가운데에 맞춰 구멍을 잘 통과하게
    this.x = dx ? p.x : Math.floor(p.x / 16) * 16 + 8;
    this.y = dy ? p.y - 3 : Math.floor((p.y - 3) / 16) * 16 + 11;
    this.dx = dx; this.dy = dy; this.went = 0; this.mode = 'go'; this.ride = false; this.flat = false; this.idle = 0;
    sfx('ink_squeak');
  }

  inkPass(G, x, y) {
    const tx = Math.floor(x / 16), ty = Math.floor(y / 16);
    const inf = G.room.info(tx, ty);
    if (!inf) return 'edge';
    if (G.room.closedDoorAt(tx, ty)) return 'wall';
    if (inf.water) return 'water';
    if (inf.pit && !inf.bridge && !(inf.fogstep && G.fogThick)) return 'pit';
    if (inf.solid && !inf.inkPass) return 'wall';
    return null;
  }

  update(G, dt) {
    this.t += dt;
    if (this.emote) { this.emote.t -= dt; if (this.emote.t <= 0) this.emote = null; }
    if (this.smear > 0) this.smear -= dt;
    this.blink -= dt;
    if (this.blink < -0.12) this.blink = 2 + Math.random() * 3;
    const p = G.player;
    if (this.scripted) { this.ride = false; this.flat = false; }
    if (this.hidden || !p || this.scripted) return;

    if (this.mode === 'go') return this.updateGo(G, dt);
    if (this.mode === 'stop') { this.stopT -= dt; if (this.stopT <= 0) this.mode = 'back'; return; }
    if (this.mode === 'back') {
      const tx = p.x, ty = p.y - 2, dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy);
      const s = 170 * dt;
      this.z = Math.abs(Math.sin(this.t * 14)) * 4;
      if (this.carry) { this.carry.x = this.x; this.carry.y = this.y - 6 - this.z; }
      if (d <= s + 2) {
        this.x = tx; this.y = ty; this.z = 0; this.mode = 'follow';
        if (this.carry) { const c = this.carry; c.x = p.x; c.y = p.y; c.z = 0; c.carriedBy = false; this.carry = null; }
        return;
      }
      this.x += dx / d * s; this.y += dy / d * s;
      return;
    }

    // ---------- 따라다니기 ----------
    const still = !p.moving && !G.busy;
    this.idle = still ? this.idle + dt : 0;
    // 물가: 머리 위로
    const near = (cx, cy) => { const i = G.room.info(Math.floor(cx / 16), Math.floor(cy / 16)); return i && i.water; };
    const wet = [[0, 0], [-14, 0], [14, 0], [0, -16], [0, 12], [-12, -12], [12, -12], [-12, 10], [12, 10]].some(([ox, oy]) => near(p.x + ox, p.y - 4 + oy));
    this.ride = (wet || (G.raining && G.raining())) && !p.fall;
    this.flat = !this.ride && this.idle > 6;
    if (this.ride) {
      const k = Math.min(1, dt * 12);
      this.x += (p.x - this.x) * k; this.y += (p.y + 0.5 - this.y) * k;
      if (Math.random() < dt * 0.25) this.setEmote('sweat', 0.8);
    } else {
      const behind = { up: [0, 12], down: [0, -10], left: [14, -2], right: [-14, -2] }[p.dir] || [0, 0];
      const gx = p.x + behind[0], gy = p.y + behind[1] + (p.dir === 'down' ? -2 : 0);
      const k = Math.min(1, dt * 4);
      this.x += (gx - this.x) * k;
      this.y += (gy - this.y) * k;
    }
    // 근처에 숨은 것이 있으면 "!"
    this.scanT -= dt;
    if (this.scanT <= 0) {
      this.scanT = 0.3;
      if (G.ents.some(e => e.hidden && e.noClear && !e.blind && !e.dead && Math.hypot(e.x - p.x, e.y - p.y) < 64)) this.setEmote('!', 0.5);
    }
  }

  updateGo(G, dt) {
    const step = INK_SPEED * dt, n = Math.ceil(step / 2);
    this.z = Math.abs(Math.sin(this.t * 16)) * 3;
    for (let i = 0; i < n; i++) {
      const nx = this.x + this.dx * step / n, ny = this.y + this.dy * step / n;
      // 앞을 살짝 내다보고 판정
      const why = this.inkPass(G, nx + this.dx * 3, ny - 4 + this.dy * 3);
      if (why) { this.halt(why); return; }
      this.x = nx; this.y = ny; this.went += step / n;
      const box = [this.x - 4, this.y - 8, this.x + 4, this.y];
      for (const e of G.ents) {
        if (e.dead) continue;
        const r = e.rect();
        if (!(box[0] < r[2] && box[2] > r[0] && box[1] < r[3] && box[3] > r[1])) continue;
        if (e.inkHit) {
          if (e.inkHit(G)) this.setEmote('!', 1); else this.setEmote('?', 0.8);
          this.mode = 'stop'; this.stopT = 0.8; this.z = 0; return;
        }
        if (e.inkSwitch && !e.pressed) {
          this.x = e.x; this.y = e.y - 1; e.press(G); this.setEmote('!', 1); this.mode = 'stop'; this.stopT = 0.9; this.z = 0; return;
        }
        if (e.hidden && e.noClear && !e.blind) {
          e.reveal(G); this.setEmote('!', 1.2); this.mode = 'stop'; this.stopT = 0.8; this.z = 0; return;
        }
        if (e.kind && e.life !== undefined && !e.carriedBy) {
          this.carry = e; e.carriedBy = true; this.mode = 'back'; sfx('ink'); return;
        }
      }
      if (this.went >= INK_RANGE) { this.halt('far'); return; }
    }
  }
  halt(why) {
    this.mode = 'stop'; this.z = 0;
    this.stopT = why === 'far' ? 0.5 : 0.9;
    if (why === 'water') { this.setEmote('sweat', 1); sfx('error'); }
    else if (why === 'pit') this.setEmote('…', 1);
    else this.setEmote('?', 0.9);
  }

  draw(ctx, G) {
    if (this.hidden) return;
    const p = G && G.player;
    let x = this.x, y = this.y;
    if (this.mode === 'follow' && this.ride && p) { x = p.x; y = p.y - 15; }
    if (this.fear) x += (Math.floor(this.t * 30) % 2) ? 1 : -1;
    if (this.flat && this.mode === 'follow') {
      ctx.drawImage(INK.flat, Math.round(x - 8), Math.round(y - 6));
      if (Math.floor(this.t * 1.5) % 2) { ctx.fillStyle = SHADES[1]; ctx.fillRect(Math.round(x + 6), Math.round(y - 12), 3, 1); ctx.fillRect(Math.round(x + 8), Math.round(y - 11), 1, 1); ctx.fillRect(Math.round(x + 6), Math.round(y - 10), 3, 1); }
      this.drawEmote(ctx, x, y - 6);
      return;
    }
    const bob = this.mode === 'follow' ? Math.round(Math.sin(this.t * 4) * 1.5) : -Math.round(this.z);
    if (!(this.mode === 'follow' && this.ride)) { ctx.fillStyle = SHADES[1]; ctx.fillRect(Math.round(x - 3), Math.round(y), 6, 1); }
    const img = this.blink < 0 ? INK.blink : INK.a;
    if (this.smear > 0 && Math.floor(this.t * 12) % 2) { ctx.globalAlpha = 0.5; ctx.drawImage(img, Math.round(x - 8), Math.round(y - 17 + bob)); ctx.drawImage(img, Math.round(x - 6), Math.round(y - 19 + bob)); ctx.globalAlpha = 1; }
    ctx.drawImage(img, Math.round(x - 7), Math.round(y - 18 + bob));
    this.drawEmote(ctx, x, y - 18 + bob);
  }

  /** 어두운 방: 어둠 위에 말풍선만 다시 그림 */
  drawEmoteAbove(ctx, G) {
    if (this.hidden || !this.emote) return;
    const p = G.player;
    let x = this.x, y = this.y;
    if (this.mode === 'follow' && this.ride && p) { x = p.x; y = p.y - 15; }
    if (this.flat && this.mode === 'follow') return this.drawEmote(ctx, x, y - 6);
    const bob = this.mode === 'follow' ? Math.round(Math.sin(this.t * 4) * 1.5) : -Math.round(this.z);
    this.drawEmote(ctx, x, y - 18 + bob);
  }

  drawEmote(ctx, x, top) {
    const e = this.emote;
    if (!e) return;
    const P = (s, i, j, w = 1, h = 1) => { ctx.fillStyle = SHADES[s]; ctx.fillRect(Math.round(i), Math.round(j), w, h); };
    if (e.ch === 'sweat') { // 머리 옆 땀방울
      const X = x + 6, Y = top + 1 + Math.floor((1 - e.t) * 4) % 3;
      P(0, X, Y, 3, 4); P(3, X + 1, Y + 1, 1, 2); P(0, X + 1, Y - 1, 1, 1);
      return;
    }
    const X = Math.round(x - 1), Y = Math.round(top - 13);
    P(0, X, Y, 11, 10); P(3, X + 1, Y + 1, 9, 8); P(0, X + 1, Y + 10, 2, 1); P(0, X + 1, Y + 11, 1, 1);
    if (e.ch === '!') { P(0, X + 5, Y + 2, 1, 4); P(0, X + 5, Y + 7, 1, 1); }
    else if (e.ch === '?') { P(0, X + 4, Y + 2, 3, 1); P(0, X + 7, Y + 3, 1, 1); P(0, X + 6, Y + 4, 1, 1); P(0, X + 5, Y + 5, 1, 1); P(0, X + 5, Y + 7, 1, 1); }
    else if (e.ch === '…') { P(0, X + 2, Y + 5, 1, 1); P(0, X + 5, Y + 5, 1, 1); P(0, X + 8, Y + 5, 1, 1); }
  }
}

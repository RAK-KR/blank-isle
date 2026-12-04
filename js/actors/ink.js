// 동료 잉크: 솔을 따라다니고, 오래 서 있으면 바닥에 납작 엎드려 잠
import { Ent } from './entity.js';
import { INK } from '../gfx/sprites.js';
import { SHADES } from '../core/palette.js';

export class Ink extends Ent {
  constructor(x, y) {
    super(x, y);
    this.t = 0; this.idle = 0; this.flat = false; this.hidden = false; this.hop = 0;
    this.layer = 0; this.blink = 2;
  }
  update(G, dt) {
    this.t += dt;
    const p = G.player;
    if (this.hidden || !p || this.scripted) return;
    const still = !p.moving && !G.busy;
    this.idle = still ? this.idle + dt : 0;
    this.flat = this.idle > 6;
    const behind = { up: [0, 12], down: [0, -10], left: [14, -2], right: [-14, -2] }[p.dir] || [0, 0];
    const gx = p.x + behind[0], gy = p.y + behind[1] + (p.dir === 'down' ? -2 : 0);
    const k = Math.min(1, dt * 4);
    this.x += (gx - this.x) * k;
    this.y += (gy - this.y) * k;
    this.blink -= dt;
    if (this.blink < -0.12) this.blink = 2 + Math.random() * 3;
  }
  draw(ctx, G) {
    if (this.hidden) return;
    if (this.flat) {
      ctx.drawImage(INK.flat, Math.round(this.x - 8), Math.round(this.y - 6));
      // 쿨쿨
      if (Math.floor(this.t * 1.5) % 2) { ctx.fillStyle = SHADES[1]; ctx.fillRect(Math.round(this.x + 6), Math.round(this.y - 12), 3, 1); ctx.fillRect(Math.round(this.x + 8), Math.round(this.y - 11), 1, 1); ctx.fillRect(Math.round(this.x + 6), Math.round(this.y - 10), 3, 1); }
      return;
    }
    const bob = Math.round(Math.sin(this.t * 4) * 1.5);
    ctx.fillStyle = SHADES[1];
    ctx.fillRect(Math.round(this.x - 3), Math.round(this.y), 6, 1);
    const img = this.blink < 0 ? INK.blink : INK.a;
    ctx.drawImage(img, Math.round(this.x - 7), Math.round(this.y - 18 + bob));
  }
}

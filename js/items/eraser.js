// 지우개: 선생님이 먹으로 그린 벽을 지우고, 먹으로 된 적을 지움.
// 들보를 받친 먹 기둥은 지우면 안 됨 (처음엔 잉크가 막아섬, 그래도 지우면 들보가 내려앉음).
import { sfx } from '../core/audio.js';

export function useEraser(G, p) {
  p.eraseT = 0.25;
  sfx('erase');
  const [fx, fy] = p.frontPoint(12);
  // 잉크가 앞에 있으면 질겁하고 피함 (잉크는 먹이니까)
  const ink = G.ink;
  if (ink && !ink.hidden && ink.mode === 'follow' && !ink.ride && Math.hypot(ink.x - fx, ink.y - 6 - fy) < 14) { ink.dodge(G, p); return; }
  // 먹으로 된 적
  const box = [fx - 10, fy - 10, fx + 10, fy + 10];
  for (const e of G.ents) {
    if (e.dead || !e.erase) continue;
    const r = e.rect();
    if (box[0] < r[2] && box[2] > r[0] && box[1] < r[3] && box[3] > r[1]) { e.erase(G); return; }
  }
  // 먹 벽
  for (const dist of G.flags.up_eraser ? [10, 20, 32] : [10, 20]) {
    const [ax, ay] = p.frontPoint(dist), tx = Math.floor(ax / 16), ty = Math.floor(ay / 16), inf = G.room.info(tx, ty);
    if (!inf) continue;
    if (inf.erase) { G.eraseWall(tx, ty, inf); return; }
    if (inf.solid) break;
  }
}

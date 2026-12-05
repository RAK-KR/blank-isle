// 측량 줄: 바라보는 쪽으로 갈고리를 던짐. 말뚝에 걸리면 몸이 끌려가고(구덩이·물 위로),
// 작은 적은 기절시켜 끌어오고, 주울 것은 가져옴. 보스는 보스가 알아서 처리.
import { DIRS, overlap } from '../actors/entity.js';
import { SHADES } from '../core/palette.js';
import { sfx } from '../core/audio.js';

export const ROPE_RANGE = 100, ROPE_SPEED = 300, PULL_SPEED = 210;

export function fireRope(G, p) {
  if (p.rope) return;
  const [dx, dy] = DIRS[p.dir];
  const sx = p.x + dx * 4, sy = p.y - 6 + dy * 2;
  p.rope = { sx, sy, dx, dy, d: 0, phase: 'out', carry: null };
  p.ropeLock = true;
  sfx('rope');
}

export function updateRope(G, p, dt) {
  const r = p.rope;
  if (!r) return;
  const hx = () => r.sx + r.dx * r.d, hy = () => r.sy + r.dy * r.d;
  if (r.phase === 'out') {
    const step = ROPE_SPEED * dt, n = Math.ceil(step / 3);
    for (let i = 0; i < n; i++) {
      r.d += step / n;
      const x = hx(), y = hy();
      const tx = Math.floor(x / 16), ty = Math.floor(y / 16);
      const inf = G.room.info(tx, ty);
      // 맞는 것
      const pt = [x - 2, y - 2, x + 2, y + 2];
      let done = false;
      for (const e of G.ents) {
        if (e.dead || e === p) continue;
        if (!overlap(pt, e.rect())) continue;
        if (e.roped) {
          const res = e.roped(G);
          if (res === 'drag') { r.carry = e; r.phase = 'back'; }
          else if (res === 'tug') { r.phase = 'tug'; r.tugTarget = e; e.tugKey = G.inv.slots.b === 'rope' ? 'X' : 'C'; }
          else r.phase = 'back';
          done = true; break;
        }
        if (e.kind && e.life !== undefined && !e.carriedBy) { r.carry = e; e.carriedBy = true; r.phase = 'back'; done = true; break; }
        if (e.solid) { sfx('clink'); r.phase = 'back'; done = true; break; }
      }
      if (done) break;
      if (!inf) { r.phase = 'back'; break; }
      if (inf.hook) {
        // 말뚝: 몸을 말뚝 앞 칸으로 끌어감
        sfx('hook');
        const lx = tx * 16 + 8 - r.dx * 16, ly = ty * 16 + 14 - r.dy * 16 + (r.dy < 0 ? 0 : 0);
        r.phase = 'pull'; r.tx = lx; r.ty = ly; r.hookX = tx * 16 + 8; r.hookY = ty * 16 + 6;
        p.pulled = true; sfx('pull');
        break;
      }
      if (inf.solid && !inf.water && !inf.pit || G.room.closedDoorAt(tx, ty)) {
        if (inf.cut) { G.cutBush(tx, ty); }
        sfx('clink'); r.phase = 'back'; break;
      }
      if (r.d >= ROPE_RANGE * (G.flags.up_rope ? 1.4 : 1)) { r.phase = 'back'; break; }
    }
  } else if (r.phase === 'tug') {
    // 팽팽하게 당기는 중: 갈고리는 판에 걸린 채, 솔은 못 움직임
    const e = r.tugTarget;
    if (!e || e.dead || !e.tug) { r.phase = 'back'; return; }
    const [px, py] = e.platePos(e.plates - 1);
    const tx = px + 7, ty = py + 5;
    r.d = Math.max(4, Math.abs(r.dx) ? Math.abs(tx - r.sx) : Math.abs(ty - r.sy));
    p.tugShake = (p.tugShake || 0) + dt;
  } else if (r.phase === 'back') {
    r.d -= ROPE_SPEED * 1.2 * dt;
    if (r.carry) {
      const c = r.carry;
      if (c.dead) r.carry = null;
      else { c.x = hx(); c.y = hy() + 6; if (c.kb !== undefined) { c.kb = 0; } }
    }
    if (r.d <= 0) {
      if (r.carry && r.carry.kind) r.carry.carriedBy = false;
      p.rope = null; p.ropeLock = false;
    }
  } else if (r.phase === 'pull') {
    const dx = r.tx - p.x, dy = r.ty - p.y, d = Math.hypot(dx, dy);
    const s = PULL_SPEED * dt;
    if (d <= s) {
      p.x = r.tx; p.y = r.ty; p.rope = null; p.ropeLock = false; p.pulled = false;
    } else { p.x += dx / d * s; p.y += dy / d * s; }
    r.sx = p.x + r.dx * 4; r.sy = p.y - 6 + r.dy * 2;
    r.d = Math.hypot(r.hookX - r.sx, r.hookY - r.sy);
  }
}

export function drawRope(ctx, p) {
  const r = p.rope;
  if (!r) return;
  const ex = r.sx + r.dx * r.d, ey = r.sy + r.dy * r.d;
  ctx.fillStyle = SHADES[1];
  const n = Math.floor(r.d / 4);
  for (let i = 1; i < n; i++) ctx.fillRect(Math.round(r.sx + r.dx * i * 4) - 1, Math.round(r.sy + r.dy * i * 4) - 1, 2, 2);
  // 갈고리
  ctx.fillStyle = SHADES[0];
  ctx.fillRect(Math.round(ex) - 3, Math.round(ey) - 3, 6, 6);
  ctx.fillStyle = SHADES[2];
  ctx.fillRect(Math.round(ex) - 2, Math.round(ey) - 2, 4, 4);
  ctx.fillStyle = SHADES[0];
  ctx.fillRect(Math.round(ex + r.dx * 2) - 1, Math.round(ey + r.dy * 2) - 1, 2, 2);
}

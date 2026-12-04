// 위 화면: 지도와 손 메모
// 섬 지도: 8×8 화면, 화면 하나 = 32×22px (타일 하나 = 2px) → 256×176
// 던전 지도: 층마다 방 상자. 메모는 보기(view)마다 따로 저장.
import { top, topCanvas, toCanvas, W } from '../core/screens.js';
import { SHADES } from '../core/palette.js';
import { text, FONT_S, FONT, box } from '../core/text.js';
import { OVERWORLD, OW_W, OW_H, DUNGEONS, roomDef, parseId, miniShade } from '../world/world.js';
import { sfx } from '../core/audio.js';
import { ITEM } from '../gfx/sprites.js';

const MAP_Y = 16, MAP_H = 176;
const memos = {};           // view → canvas
let tool = 'pen';           // pen | eraser
let clearArm = 0;
let drawing = null;
let viewFloor = null;       // 던전에서 보고 있는 층
let toastT = 0, toastMsg = '';
let G = null;

function memoFor(view) {
  if (!memos[view]) { const c = document.createElement('canvas'); c.width = W; c.height = MAP_H; memos[view] = c; }
  return memos[view];
}
export function currentView() {
  if (!G || !G.room) return 'ow';
  const r = G.room;
  if (r.dungeon) return `${r.area}:${viewFloor ?? r.p.floor}`;
  if (r.area === 'pro') return 'pro';
  return 'ow';
}
export function memoData() {
  const out = {};
  for (const [k, c] of Object.entries(memos)) out[k] = c.toDataURL();
  return out;
}
export function loadMemos(data = {}) {
  for (const [k, url] of Object.entries(data)) {
    const img = new Image();
    img.onload = () => memoFor(k).getContext('2d').drawImage(img, 0, 0);
    img.src = url;
  }
}
export function memoSnapshot() { return memoFor('ow').toDataURL(); }
export function clearAllMemos() { for (const k of Object.keys(memos)) delete memos[k]; }
export function memoInk(view = 'ow') {
  // 그린 양 (픽셀 수) — 판정·통계용
  const c = memos[view]; if (!c) return 0;
  const d = c.getContext('2d').getImageData(0, 0, W, MAP_H).data;
  let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++;
  return n;
}

function line(ctx, x0, y0, x1, y1, erase) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  ctx.fillStyle = SHADES[0];
  for (;;) {
    if (erase) ctx.clearRect(x0 - 3, y0 - 3, 7, 7); else ctx.fillRect(x0, y0, 1, 1);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}

// 위 화면 단추 영역
const BTN = [
  { id: 'pen', x: 168, w: 26, label: '펜' },
  { id: 'eraser', x: 196, w: 30, label: '지움' },
  { id: 'clear', x: 228, w: 26, label: '비움' },
];

export function initTop(game) {
  G = game;
  topCanvas.addEventListener('pointerdown', e => {
    const [x, y] = toCanvas(topCanvas, e);
    e.preventDefault();
    if (y < MAP_Y) {
      for (const b of BTN) if (x >= b.x && x < b.x + b.w) {
        if (b.id === 'clear') {
          if (clearArm > 0) { memoFor(currentView()).getContext('2d').clearRect(0, 0, W, MAP_H); clearArm = 0; sfx('door'); }
          else { clearArm = 2; toast('한 번 더 누르면 이 지도의 메모를 모두 지워요'); sfx('select'); }
        } else { tool = b.id; sfx('select'); }
      }
      return;
    }
    // 던전 층 고르기 (왼쪽 탭)
    if (G.room && G.room.dungeon && x < 34) {
      const floors = knownFloors();
      floors.forEach((f, i) => { const ty = MAP_Y + 8 + i * 18; if (y >= ty && y < ty + 16) { viewFloor = f; sfx('select'); } });
      return;
    }
    if (!G.canMemo()) return;
    topCanvas.setPointerCapture(e.pointerId);
    drawing = [x, y - MAP_Y];
    line(memoFor(currentView()).getContext('2d'), x, y - MAP_Y, x, y - MAP_Y, tool === 'eraser');
    G.onMemo && G.onMemo();
  });
  topCanvas.addEventListener('pointermove', e => {
    if (!drawing) return;
    const [x, y] = toCanvas(topCanvas, e);
    line(memoFor(currentView()).getContext('2d'), drawing[0], drawing[1], x, y - MAP_Y, tool === 'eraser');
    drawing = [x, y - MAP_Y];
  });
  const end = () => { drawing = null; };
  topCanvas.addEventListener('pointerup', end);
  topCanvas.addEventListener('pointercancel', end);
}
export function toast(msg) { toastMsg = msg; toastT = 2.5; }
export function resetViewFloor() { viewFloor = null; }

function knownFloors() {
  const r = G.room, dg = r.dungeon, fl = [];
  for (const f of Object.keys(dg.floors).map(Number).sort((a, b) => b - a)) {
    const any = Object.keys(dg.rooms).some(k => k.startsWith(f + ':') && (G.flags[`visit_${r.area}:${k}`] || (G.inv.maps[r.area] && dg.plan[k])));
    if (any || f === r.p.floor) fl.push(f);
  }
  return fl;
}

// ---------- 그리기 ----------
export function drawTop(dt) {
  if (clearArm > 0) clearArm -= dt;
  if (toastT > 0) toastT -= dt;
  const ctx = top;
  ctx.fillStyle = SHADES[3]; ctx.fillRect(0, 0, W, 192);
  const view = currentView();
  if (G.mode === 'title') { drawTitleTop(ctx); return; }
  if (G.room.area === 'pro' || G.room.area === 'scene') drawChart(ctx);
  else if (G.room.dungeon) drawDungeon(ctx);
  else drawIsland(ctx);
  ctx.drawImage(memoFor(view), 0, MAP_Y);
  // 머리줄
  ctx.fillStyle = SHADES[0]; ctx.fillRect(0, 0, W, MAP_Y);
  const name = G.room.dungeon ? `${G.room.dungeon.name} · ${G.room.dungeon.floors[viewFloor ?? G.room.p.floor]}` : (G.room.area === 'pro' ? '대륙 바다 지도' : G.mapTitle());
  text(ctx, name, 5, 3, 3, FONT_S);
  for (const b of BTN) {
    const on = b.id === tool;
    ctx.fillStyle = SHADES[on ? 3 : 1]; ctx.fillRect(b.x, 2, b.w - 2, 12);
    text(ctx, b.label, b.x + (b.w - 2) / 2, 3, on ? 0 : 3, FONT_S, 'center');
  }
  if (toastT > 0) { box(ctx, 8, 168, 240, 20, 3, 0); text(ctx, toastMsg, 128, 172, 0, FONT_S, 'center'); }
}

function drawTitleTop(ctx) {
  ctx.fillStyle = SHADES[2]; ctx.fillRect(0, 0, W, 192);
  // 바다 격자와 빈칸
  ctx.fillStyle = SHADES[1];
  for (let x = 0; x < W; x += 16) ctx.fillRect(x, 0, 1, 192);
  for (let y = 0; y < 192; y += 16) ctx.fillRect(0, y, W, 1);
  ctx.fillStyle = SHADES[3]; ctx.fillRect(96, 56, 64, 48);
  ctx.fillStyle = SHADES[0]; ctx.fillRect(96, 56, 64, 1); ctx.fillRect(96, 103, 64, 1); ctx.fillRect(96, 56, 1, 48); ctx.fillRect(159, 56, 1, 48);
  text(ctx, '?', 128, 72, 0, FONT, 'center');
  text(ctx, '모든 바다 지도에 같은 빈칸이 있다', 128, 150, 0, FONT_S, 'center');
}

// 프롤로그: 대륙 쪽 바다 지도 (섬 자리가 빈칸)
function drawChart(ctx) {
  ctx.fillStyle = SHADES[2]; ctx.fillRect(0, MAP_Y, W, MAP_H);
  ctx.fillStyle = SHADES[1];
  for (let x = 0; x < W; x += 16) ctx.fillRect(x, MAP_Y, 1, MAP_H);
  for (let y = MAP_Y; y < 192; y += 16) ctx.fillRect(0, y, W, 1);
  // 대륙 해안
  ctx.fillStyle = SHADES[3];
  for (let y = MAP_Y; y < 192; y++) { const w = 40 + Math.round(Math.sin(y * 0.11) * 8 + Math.sin(y * 0.031) * 14); ctx.fillRect(0, y, w, 1); }
  ctx.fillStyle = SHADES[0];
  for (let y = MAP_Y; y < 192; y++) { const w = 40 + Math.round(Math.sin(y * 0.11) * 8 + Math.sin(y * 0.031) * 14); ctx.fillRect(w, y, 1, 1); }
  text(ctx, '대륙', 8, 100, 0, FONT_S);
  // 빈칸
  ctx.fillStyle = SHADES[3]; ctx.fillRect(150, 70, 56, 40);
  ctx.fillStyle = SHADES[0];
  for (let i = 150; i < 206; i += 3) { ctx.fillRect(i, 70, 1, 1); ctx.fillRect(i, 109, 1, 1); }
  for (let j = 70; j < 110; j += 3) { ctx.fillRect(150, j, 1, 1); ctx.fillRect(205, j, 1, 1); }
  if (G.flags.pro_coord) {
    if (Math.floor(G.t * 3) % 2) { ctx.fillStyle = SHADES[0]; ctx.fillRect(176, 88, 4, 4); }
    text(ctx, '여기!', 184, 92, 0, FONT_S);
  } else text(ctx, '?', 178, 84, 1, FONT);
  // 작업실 위치
  ctx.fillStyle = SHADES[0]; ctx.fillRect(30, 140, 3, 3);
  text(ctx, '작업실', 36, 137, 0, FONT_S);
}

function drawIsland(ctx) {
  const cw = 32, ch = 22;
  // 빈칸 바탕: 아주 옅은 격자
  ctx.fillStyle = SHADES[2];
  for (let gx = 1; gx < OW_W; gx++) for (let y = MAP_Y; y < 192; y += 2) ctx.fillRect(gx * cw, y, 1, 1);
  for (let gy = 1; gy < OW_H; gy++) for (let x = 0; x < W; x += 2) ctx.fillRect(x, MAP_Y + gy * ch, 1, 1);
  // 잉크가 흐릿하게 그린 곳 (점선 테두리)
  for (const key of G.inkSketch()) {
    const [gx, gy] = key.split(',').map(Number);
    const X = gx * cw, Y = MAP_Y + gy * ch;
    ctx.fillStyle = SHADES[1];
    for (let i = 0; i < cw; i += 3) { ctx.fillRect(X + i, Y + 1, 1, 1); ctx.fillRect(X + i, Y + ch - 2, 1, 1); }
    for (let j = 0; j < ch; j += 3) { ctx.fillRect(X + 1, Y + j, 1, 1); ctx.fillRect(X + cw - 2, Y + j, 1, 1); }
    // 탑 모양
    if (key === '1,4') { ctx.fillRect(X + 13, Y + 5, 6, 12); ctx.fillStyle = SHADES[3]; ctx.fillRect(X + 15, Y + 13, 2, 4); }
  }
  // 가 본 화면
  for (const key of Object.keys(OVERWORLD)) {
    if (!G.flags['visit_ow:' + key]) continue;
    const [gx, gy] = key.split(',').map(Number);
    const def = OVERWORLD[key];
    const X = gx * cw, Y = MAP_Y + gy * ch;
    for (let r = 0; r < 11; r++) for (let c = 0; c < 16; c++) {
      ctx.fillStyle = SHADES[miniShade(def.map[r][c])];
      ctx.fillRect(X + c * 2, Y + r * 2, 2, 2);
    }
  }
  // 선생님 서쪽 지도 (시험판 끝에서 얻음): 점선 지름길
  if (G.inv.westMap) {
    ctx.fillStyle = SHADES[0];
    const pts = [[1 * cw + 16, MAP_Y + 4 * ch + 12], [2 * cw + 10, MAP_Y + 4 * ch + 18], [3 * cw + 4, MAP_Y + 4 * ch + 6], [4 * cw + 20, MAP_Y + 3 * ch + 14]];
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], n = Math.hypot(x1 - x0, y1 - y0);
      for (let k = 0; k < n; k += 4) ctx.fillRect(Math.round(x0 + (x1 - x0) * k / n), Math.round(y0 + (y1 - y0) * k / n), 2, 1);
    }
    text(ctx, '지름길 — G', pts[3][0] - 20, pts[3][1] - 14, 0, FONT_S);
  }
  // 지금 위치
  const pr = G.mapRoom();
  if (pr) {
    const X = pr[0] * cw, Y = MAP_Y + pr[1] * ch;
    if (Math.floor(G.t * 2.5) % 2) {
      ctx.fillStyle = SHADES[0];
      ctx.fillRect(X, Y, cw, 1); ctx.fillRect(X, Y + ch - 1, cw, 1); ctx.fillRect(X, Y, 1, ch); ctx.fillRect(X + cw - 1, Y, 1, ch);
    }
    const [px, py] = G.mapPos();
    ctx.fillStyle = SHADES[0]; ctx.fillRect(X + Math.round(px / 8) - 1, Y + Math.round(py / 8) - 1, 3, 3);
    ctx.fillStyle = SHADES[3]; ctx.fillRect(X + Math.round(px / 8), Y + Math.round(py / 8), 1, 1);
  }
}

function drawDungeon(ctx) {
  const r = G.room, dg = r.dungeon, area = r.area;
  const floor = viewFloor ?? r.p.floor;
  const hasMap = G.inv.maps[area];
  // 층 탭
  knownFloors().forEach((f, i) => {
    const ty = MAP_Y + 8 + i * 18, on = f === floor;
    box(ctx, 3, ty, 30, 16, on ? 0 : 3, 0);
    text(ctx, dg.floors[f], 18, ty + 3, on ? 3 : 0, FONT_S, 'center');
    if (f === r.p.floor) { ctx.fillStyle = SHADES[on ? 3 : 0]; ctx.fillRect(5, ty + 6, 2, 3); }
  });
  // 방 격자 범위
  const keys = Object.keys(dg.rooms).filter(k => k.startsWith(floor + ':'));
  const cells = keys.map(k => { const [x, y] = k.split(':')[1].split(',').map(Number); return { k, x, y }; });
  if (!cells.length) return;
  const minX = Math.min(...cells.map(c => c.x)), maxX = Math.max(...cells.map(c => c.x));
  const minY = Math.min(...cells.map(c => c.y)), maxY = Math.max(...cells.map(c => c.y));
  const BW = 52, BH = 34, GAP = 8;
  const totalW = (maxX - minX + 1) * BW + (maxX - minX) * GAP, totalH = (maxY - minY + 1) * BH + (maxY - minY) * GAP;
  const ox = 40 + Math.round((W - 44 - totalW) / 2), oy = MAP_Y + Math.round((MAP_H - totalH) / 2);
  for (const c of cells) {
    const id = `${area}:${c.k}`;
    const visited = G.flags['visit_' + id];
    const planned = hasMap && dg.plan[c.k];
    if (!visited && !planned) continue;
    const X = ox + (c.x - minX) * (BW + GAP), Y = oy + (c.y - minY) * (BH + GAP);
    const def = dg.rooms[c.k];
    if (visited) { ctx.fillStyle = SHADES[0]; ctx.fillRect(X, Y, BW, BH); ctx.fillStyle = SHADES[2]; ctx.fillRect(X + 2, Y + 2, BW - 4, BH - 4); }
    else { ctx.fillStyle = SHADES[1]; for (let i = 0; i < BW; i += 3) { ctx.fillRect(X + i, Y, 1, 1); ctx.fillRect(X + i, Y + BH - 1, 1, 1); } for (let j = 0; j < BH; j += 3) { ctx.fillRect(X, Y + j, 1, 1); ctx.fillRect(X + BW - 1, Y + j, 1, 1); } }
    // 문 표시
    ctx.fillStyle = SHADES[visited ? 2 : 3];
    for (const d of Object.keys(def.doors || {})) {
      if (d === 'n') ctx.fillRect(X + BW / 2 - 4, Y - 1, 8, 3);
      if (d === 's' && def.doors.s !== 'exit') ctx.fillRect(X + BW / 2 - 4, Y + BH - 2, 8, 3);
      if (d === 'w') ctx.fillRect(X - 1, Y + BH / 2 - 3, 3, 6);
      if (d === 'e') ctx.fillRect(X + BW - 2, Y + BH / 2 - 3, 3, 6);
    }
    if (def.doors && def.doors.n && visited) { ctx.fillStyle = SHADES[visited ? 2 : 3]; ctx.fillRect(X + BW / 2 - 4, Y - GAP, 8, GAP); }
    if (def.doors && def.doors.e && visited) { ctx.fillStyle = SHADES[2]; ctx.fillRect(X + BW, Y + BH / 2 - 3, GAP, 6); }
    // 도면 표시
    if (planned === 'bigkey') {
      if (G.flags.d1_inkfix) { // 잉크가 먹으로 덮은 표시
        ctx.fillStyle = SHADES[0];
        for (let j = -6; j <= 6; j++) for (let i = -9; i <= 9; i++) if ((i * i) / 81 + (j * j) / 36 <= 1 + ((i * 7 + j * 3) % 5) * 0.06) ctx.fillRect(X + BW / 2 + i, Y + BH / 2 + j, 1, 1);
        ctx.fillRect(X + BW / 2 + 11, Y + BH / 2 + 4, 2, 2); ctx.fillRect(X + BW / 2 - 13, Y + BH / 2 - 5, 2, 2);
      } else { ctx.drawImage(ITEM.bigkey, X + BW / 2 - 4, Y + 6); text(ctx, '큰 열쇠?', X + BW / 2, Y + BH - 11, 0, FONT_S, 'center'); }
    }
    if (planned === 'boss') { text(ctx, '?!', X + BW / 2, Y + 10, 0, FONT, 'center'); }
    if (def.stairs || (def.flagTiles && G.flags[def.flagTiles[0].flag])) { ctx.fillStyle = SHADES[0]; for (let k = 0; k < 3; k++) ctx.fillRect(X + BW - 12, Y + 6 + k * 3, 8 - k * 2, 2); }
    // 지금 방
    if (id === r.id && Math.floor(G.t * 2.5) % 2) {
      const [px, py] = G.mapPos();
      ctx.fillStyle = SHADES[0]; ctx.fillRect(X + Math.round(px / 256 * BW) - 2, Y + Math.round(py / 176 * BH) - 2, 5, 5);
      ctx.fillStyle = SHADES[3]; ctx.fillRect(X + Math.round(px / 256 * BW) - 1, Y + Math.round(py / 176 * BH) - 1, 3, 3);
    }
  }
  if (!hasMap) text(ctx, '도면이 없다. 직접 그려 가며 다니자.', 40 + (W - 40) / 2, 180, 1, FONT_S, 'center');
}

// 위 화면: 지도와 손 메모
// 섬 지도: 8×8 화면, 화면 하나 = 32×22px (타일 하나 = 2px) → 256×176
// 던전 지도: 층마다 방 상자. 메모는 보기(view)마다 따로 저장.
import { top, topCanvas, toCanvas, W } from '../core/screens.js';
import { SHADES } from '../core/palette.js';
import { text, FONT_S, FONT, box, width as textW } from '../core/text.js';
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
  if (G.topPage === 'chart') return 'pro';   // 지도책이 다른 쪽으로 펼쳐져 있음
  if (G.topPage === 'copy') return 'copy';   // 측량국 천막의 사본
  if (G.penMode) return 'pen';
  if (G.fakeMode) return 'fake';
  if (G.topPage === 'final' || G.mode === 'credits') return 'ow';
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
// 측량국 사본: 밤사이 베껴 간 메모 그림
let copyImg = null, copyUrl = null;
function copyImage() {
  const url = G.flags.mira_copy_memo;
  if (!url) return null;
  if (url !== copyUrl) { copyUrl = url; copyImg = new Image(); copyImg.src = url; }
  return copyImg.complete ? copyImg : null;
}
/** 사본에 든 메모 양(픽셀 수) */
export function copyInk() {
  const img = copyImage(); if (!img) return 0;
  const c = document.createElement('canvas'); c.width = W; c.height = MAP_H;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, W, MAP_H).data; let n = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i]) n++;
  return n;
}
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

// 위 화면 단추 영역 (등불은 얻은 뒤에만)
const BTN_ALL = [
  { id: 'lamp', x: 134, w: 32, label: '등불' },
  { id: 'pen', x: 168, w: 26, label: '펜' },
  { id: 'eraser', x: 196, w: 30, label: '지움' },
  { id: 'clear', x: 228, w: 26, label: '비움' },
];
const buttons = () => BTN_ALL.filter(b => b.id !== 'lamp' || (G && G.inv.lamp));

// ---------- 등불로 문질러 드러나는 숨은 글씨 ----------
const reveal = {};     // view → 문지른 자리 캔버스
let rubMoves = 0, rubPos = null, rubEmptySaid = false;
function revealFor(view) {
  if (!reveal[view]) { const c = document.createElement('canvas'); c.width = W; c.height = MAP_H; c.getContext('2d', { willReadFrequently: true }); reveal[view] = c; }
  return reveal[view];
}
/** 지금 이 보기(view)에 숨어 있는 글씨들 */
function hiddenTexts(view) {
  const out = [];
  if (view === 'ow' && G.flags.boss_d2 && G.inv.westMap) out.push({ id: 'act1', x: 128, y: 112, lines: ['이 지도는 일부러 틀리게 그렸다.', '틀린 곳마다 등불을 비춰라.  — G'] });
  return out;
}
const hiddenCache = {};
function hiddenCanvas(h) {
  if (hiddenCache[h.id]) return hiddenCache[h.id];
  const c = document.createElement('canvas'); c.width = W; c.height = MAP_H;
  const x = c.getContext('2d');
  // 종이 쪽지 위에 쓴 글씨 (지도 그림 위에서도 읽히게)
  x.font = FONT_S;
  const w = Math.ceil(Math.max(...h.lines.map(l => x.measureText(l).width))) + 12, hh = h.lines.length * 13 + 6;
  const X = Math.round(h.x - w / 2), Y = h.y - 4;
  x.fillStyle = SHADES[3]; x.fillRect(X, Y, w, hh);
  x.fillStyle = SHADES[1];
  for (let i = 0; i < w; i += 2) { x.fillRect(X + i, Y, 1, 1); x.fillRect(X + i, Y + hh - 1, 1, 1); }
  for (let j = 0; j < hh; j += 2) { x.fillRect(X, Y + j, 1, 1); x.fillRect(X + w - 1, Y + j, 1, 1); }
  h.lines.forEach((ln, i) => text(x, ln, h.x, h.y + i * 13, 0, FONT_S, 'center'));
  const d = x.getImageData(0, 0, W, MAP_H).data, px = [];
  for (let i = 0; i < W * MAP_H; i++) if (d[i * 4 + 3] > 0) px.push(i);
  hiddenCache[h.id] = { c, px };
  return hiddenCache[h.id];
}
function rub(view, x, y) {
  const m = revealFor(view).getContext('2d');
  m.fillStyle = '#000'; m.beginPath(); m.arc(x, y, 10, 0, Math.PI * 2); m.fill();
  if (++rubMoves % 6 === 0) checkReveal(view);
}
function checkReveal(view) {
  const hs = hiddenTexts(view);
  if (!hs.length) return;
  const md = revealFor(view).getContext('2d').getImageData(0, 0, W, MAP_H).data;
  for (const h of hs) {
    if (G.flags['revealed_' + h.id]) continue;
    const { px } = hiddenCanvas(h);
    let n = 0; for (const i of px) if (md[i * 4 + 3] > 0) n++;
    if (n / px.length > 0.6) { G.flags['revealed_' + h.id] = true; G.onReveal && G.onReveal(h.id); }
  }
}

// ---------- 잉크가 지도에 끄적인 표시 ----------
const markStart = new WeakMap();
export function addInkMark(mark) {
  G.flags.inkmarks = G.flags.inkmarks || [];
  G.flags.inkmarks.push(mark);
  markStart.set(mark, G.t);
}
function drawInkMarks(ctx, view) {
  for (const m of G.flags.inkmarks || []) {
    if (m.view !== view) continue;
    if (!markStart.has(m)) markStart.set(m, -99);
    const prog = Math.min(1, (G.t - markStart.get(m)) / 1.2);
    ctx.fillStyle = SHADES[0];
    const dot = (x, y) => ctx.fillRect(Math.round(x), Math.round(MAP_Y + y), 2, 2);
    if (m.kind === 'circle') {
      const n = Math.floor(90 * prog);
      for (let k = 0; k < n; k++) {
        const a = -1.2 + k / 80 * Math.PI * 2, wob = 1 + Math.sin(k * 0.7 + (m.seed || 0)) * 0.05;
        dot(m.x + Math.cos(a) * m.rx * wob, m.y + Math.sin(a) * m.ry * wob);
      }
    } else if (m.kind === 'plate') {      // 찍어 낸 판 모양 (다섯 칸 중 하나)
      if (prog < 0.3) continue;
      for (let k = 0; k < 5; k++) { const X = m.x - 24 + k * 10, Y = MAP_Y + m.y; ctx.fillRect(X, Y, 8, 1); ctx.fillRect(X, Y + 7, 8, 1); ctx.fillRect(X, Y, 1, 8); ctx.fillRect(X + 7, Y, 1, 8); if (k === m.idx) ctx.fillRect(X + 2, Y + 2, 4, 4); }
    } else if (m.kind === 'hatch') {      // 새까맣게 덧칠 (빗금을 촘촘히)
      const rows = Math.floor((m.ry * 2 / 2) * prog);
      for (let k = 0; k < rows; k++) {
        const yy = m.y - m.ry + k * 2, half = m.rx * Math.sqrt(Math.max(0, 1 - ((yy - m.y) / m.ry) ** 2));
        const wob = Math.round(Math.sin(k * 1.7 + (m.seed || 0)) * 4);
        ctx.fillRect(Math.round(m.x - half + wob), Math.round(MAP_Y + yy), Math.max(0, Math.round(half * 2 - Math.abs(wob))), 1);
        if (k % 3 === 0) ctx.fillRect(Math.round(m.x - half * 0.9), Math.round(MAP_Y + yy + 1), Math.round(half * 1.6), 1);
      }
    } else if (m.kind === 'scribble') {
      const n = Math.floor(60 * prog);
      for (let k = 0; k < n; k++) {
        const u = k / 60;
        dot(m.x - m.rx + u * m.rx * 2 + Math.sin(k * 1.9) * 3, m.y + Math.sin(k * 2.7 + (m.seed || 0)) * m.ry);
      }
    }
  }
}

export function initTop(game) {
  G = game;
  topCanvas.addEventListener('pointerdown', e => {
    const [x, y] = toCanvas(topCanvas, e);
    e.preventDefault();
    if (y < MAP_Y) {
      for (const b of buttons()) if (x >= b.x && x < b.x + b.w) {
        if (b.id === 'clear') {
          if (clearArm > 0) { memoFor(currentView()).getContext('2d').clearRect(0, 0, W, MAP_H); clearArm = 0; sfx('door'); }
          else { clearArm = 2; toast('한 번 더 누르면 이 지도의 메모를 모두 지워요'); sfx('select'); }
        } else { tool = b.id; sfx('select'); }
      }
      return;
    }
    // 잉크 펜: 칸을 눌러 끌어서 직선
    if (G.penMode) {
      const c = Math.max(0, Math.min(15, Math.floor(x / 16))), rr = Math.max(0, Math.min(10, Math.floor((y - MAP_Y) / 16)));
      G.penMode.start = [c, rr]; G.penMode.cx = c; G.penMode.cy = rr; G.penMode.drag = true;
      topCanvas.setPointerCapture(e.pointerId);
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
    if (tool === 'lamp') { rubPos = [x, y - MAP_Y]; rub(currentView(), x, y - MAP_Y); return; }
    line(memoFor(currentView()).getContext('2d'), x, y - MAP_Y, x, y - MAP_Y, tool === 'eraser');
    G.onMemo && G.onMemo();
  });
  topCanvas.addEventListener('pointermove', e => {
    if (G.penMode && G.penMode.drag) {
      const [x, y] = toCanvas(topCanvas, e);
      G.penMode.cx = Math.max(0, Math.min(15, Math.floor(x / 16))); G.penMode.cy = Math.max(0, Math.min(10, Math.floor((y - MAP_Y) / 16)));
      return;
    }
    if (!drawing) return;
    const [x, y] = toCanvas(topCanvas, e);
    if (tool === 'lamp') { rubPos = [x, y - MAP_Y]; rub(currentView(), x, y - MAP_Y); drawing = [x, y - MAP_Y]; return; }
    line(memoFor(currentView()).getContext('2d'), drawing[0], drawing[1], x, y - MAP_Y, tool === 'eraser');
    drawing = [x, y - MAP_Y];
  });
  const end = () => {
    if (G.penMode && G.penMode.drag) { const m = G.penMode; m.drag = false; G.penStroke(m.start[0], m.start[1], m.cx, m.cy); return; }
    if (drawing && tool === 'lamp') {
      const v = currentView();
      checkReveal(v);
      if (!hiddenTexts(v).length && !rubEmptySaid) { rubEmptySaid = true; toast('등불을 비춰 봤지만 아무것도 떠오르지 않는다.'); }
      revealFor(v).getContext('2d').clearRect(0, 0, W, MAP_H);
    }
    drawing = null; rubPos = null;
  };
  topCanvas.addEventListener('pointerup', end);
  topCanvas.addEventListener('pointercancel', end);
}
let scratchCv = null;
function scratch() { if (!scratchCv) { scratchCv = document.createElement('canvas'); scratchCv.width = W; scratchCv.height = MAP_H; } return scratchCv; }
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
  if (G.mode === 'credits') { drawIsland(ctx, true); drawNames(ctx); drawInkMarks(ctx, 'ow'); ctx.drawImage(memoFor('ow'), 0, MAP_Y); drawCreditRoll(ctx); return; }
  if (G.room.area === 'pro' || G.room.area === 'scene' || G.topPage === 'chart') drawChart(ctx);
  else if (G.room.dungeon && G.topPage !== 'final') drawDungeon(ctx);
  else drawIsland(ctx);
  if (view === 'copy') drawCopy(ctx);
  if (G.topPage === 'final') drawNames(ctx);
  if (view === 'fake') drawFake(ctx);
  if (view === 'pen') { drawPen(ctx); return; }
  // 숨은 글씨: 다 드러난 것은 그대로, 아니면 문지른 자리만
  for (const h of hiddenTexts(view)) {
    const { c } = hiddenCanvas(h);
    if (G.flags['revealed_' + h.id]) { if (tool === 'lamp') ctx.drawImage(c, 0, MAP_Y); continue; } // 등불을 들었을 때만 보임
    const tmp = scratch(); const tx = tmp.getContext('2d');
    tx.clearRect(0, 0, W, MAP_H); tx.globalCompositeOperation = 'source-over'; tx.drawImage(c, 0, 0);
    tx.globalCompositeOperation = 'destination-in'; tx.drawImage(revealFor(view), 0, 0); tx.globalCompositeOperation = 'source-over';
    ctx.drawImage(tmp, 0, MAP_Y);
  }
  drawInkMarks(ctx, view);
  ctx.drawImage(memoFor(view), 0, MAP_Y);
  if (rubPos) { // 등불 빛
    ctx.fillStyle = SHADES[1];
    for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2 + G.t * 2; ctx.fillRect(Math.round(rubPos[0] + Math.cos(a) * 11), Math.round(MAP_Y + rubPos[1] + Math.sin(a) * 11), 1, 1); }
  }
  // 머리줄
  ctx.fillStyle = SHADES[0]; ctx.fillRect(0, 0, W, MAP_Y);
  const name = view === 'fake' ? '미라에게 넘길 지도' : view === 'copy' ? '측량국 사본 · 필사 M' : G.room.dungeon ? `${G.room.dungeon.short || G.room.dungeon.name} · ${G.room.dungeon.floors[viewFloor ?? G.room.p.floor]}` : (G.room.area === 'pro' ? '대륙 바다 지도' : G.mapTitle());
  text(ctx, name, 5, 3, 3, FONT_S);
  if (tool === 'lamp' && !G.inv.lamp) tool = 'pen';
  for (const b of buttons()) {
    const on = b.id === tool;
    ctx.fillStyle = SHADES[on ? 3 : 1]; ctx.fillRect(b.x, 2, b.w - 2, 12);
    text(ctx, b.label, b.x + (b.w - 2) / 2, 3, on ? 0 : 3, FONT_S, 'center');
  }
  if (toastT > 0) { box(ctx, 8, 168, 240, 20, 3, 0); text(ctx, toastMsg, 128, 172, 0, FONT_S, 'center'); }
}

// ---------- 가짜 길 (3막): 캠프에서 북쪽 수로까지 ----------
export const FAKE = { start: [112, 33], goal: [208, 11], gate: [176, 55], r: 14 };
const FAKE_GUIDE = [[112, 33], [120, 22], [140, 14], [165, 9], [190, 9], [208, 11]];
function drawFake(ctx) {
  const ring = (x, y, r, dash) => { for (let a = 0; a < Math.PI * 2; a += dash) ctx.fillRect(Math.round(x + Math.cos(a) * r), Math.round(MAP_Y + y + Math.sin(a) * r), 2, 2); };
  ctx.fillStyle = SHADES[0];
  const label = (s, x, y) => { const w = Math.ceil(textW(ctx, s, FONT_S)) + 6; box(ctx, x - 3, MAP_Y + y - 3, w, 16, 3, 0); text(ctx, s, x, MAP_Y + y, 0, FONT_S); };
  ring(...FAKE.start, 7, 0.4); label('캠프', FAKE.start[0] - 40, FAKE.start[1] - 6);
  ring(...FAKE.goal, 9, 0.25); label('북쪽 수로', FAKE.goal[0] - 22, FAKE.goal[1] + 12);
  ctx.fillStyle = SHADES[1]; ring(...FAKE.gate, 6, 0.6);
  // 방향키 붓 끝 (깜빡이는 십자)
  if (G.fakeMode && Math.floor(G.t * 4) % 2) {
    const m = G.fakeMode, kx = Math.round(m.kx), ky = Math.round(MAP_Y + m.ky);
    ctx.fillStyle = SHADES[0]; ctx.fillRect(kx - 3, ky, 7, 1); ctx.fillRect(kx, ky - 3, 1, 7);
  }
  if (G.fakeMode && G.fakeMode.guide) {
    ctx.fillStyle = SHADES[2];
    for (let i = 1; i < FAKE_GUIDE.length; i++) {
      const [x0, y0] = FAKE_GUIDE[i - 1], [x1, y1] = FAKE_GUIDE[i], n = Math.hypot(x1 - x0, y1 - y0);
      for (let k = 0; k < n; k += 3) ctx.fillRect(Math.round(x0 + (x1 - x0) * k / n), Math.round(MAP_Y + y0 + (y1 - y0) * k / n), 1, 1);
    }
  }
}
/** 그린 길 판정: 'ok' | 'empty' | 'start' | 'goal' | 'gate' */
export function judgeFake() {
  const c = memoFor('fake'), d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, MAP_H).data;
  const CW = 4, gw = Math.ceil(W / CW), gh = Math.ceil(MAP_H / CW), cell = new Uint8Array(gw * gh);
  let any = 0;
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3]) { cell[Math.floor(y / CW) * gw + Math.floor(x / CW)] = 1; any++; }
  if (any < 20) return 'empty';
  const near = (i, [px, py], r) => { const cx = (i % gw) * CW + 2, cy = Math.floor(i / gw) * CW + 2; return Math.hypot(cx - px, cy - py) <= r; };
  const q = [], seen = new Uint8Array(gw * gh);
  for (let i = 0; i < cell.length; i++) if (cell[i] && near(i, FAKE.start, FAKE.r)) { q.push(i); seen[i] = 1; }
  if (!q.length) return 'start';
  let reached = false, gate = false;
  while (q.length) {
    const i = q.shift(), x = i % gw, y = Math.floor(i / gw);
    if (near(i, FAKE.goal, FAKE.r)) reached = true;
    if (near(i, FAKE.gate, 12)) gate = true;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) continue;
      const j = ny * gw + nx; if (cell[j] && !seen[j]) { seen[j] = 1; q.push(j); }
    }
  }
  if (gate) return 'gate';
  return reached ? 'ok' : 'goal';
}
export function clearFake() { memoFor('fake').getContext('2d').clearRect(0, 0, W, MAP_H); }
// 방향키로 긋기 (마우스·손가락 없이)
export function fakeKeyLine(x0, y0, x1, y1) { line(memoFor('fake').getContext('2d'), x0, y0, x1, y1, false); }
export function fakeGuideDraw() {
  const x = memoFor('fake').getContext('2d');
  for (let i = 1; i < FAKE_GUIDE.length; i++) line(x, FAKE_GUIDE[i - 1][0], FAKE_GUIDE[i - 1][1], FAKE_GUIDE[i][0], FAKE_GUIDE[i][1], false);
}
export function fakeSnapshot() { return memoFor('fake').toDataURL(); }

// 잉크 펜: 지금 방을 1:1로 펼치고 직선을 그음
function drawPen(ctx) {
  const r = G.room, m = G.penMode;
  if (!r.cache) r.cache = r.renderStatic();
  ctx.drawImage(r.cache, 0, MAP_Y);
  for (let rr = 0; rr < 11; rr++) for (let c = 0; c < 16; c++) {   // 물·안개 발판도 보이게
    const inf = r.info(c, rr);
    if (inf && inf.water) { ctx.fillStyle = SHADES[1]; ctx.fillRect(c * 16, MAP_Y + rr * 16, 16, 16); }
  }
  ctx.fillStyle = SHADES[0];
  for (const e of G.ents) if (!e.dead && (e.enemy || e.boss || e.solid)) ctx.fillRect(Math.round(e.x) - 3, MAP_Y + Math.round(e.y) - 8, 6, 6);
  const p = G.player;
  ctx.fillStyle = SHADES[3]; ctx.fillRect(Math.round(p.x) - 3, MAP_Y + Math.round(p.y) - 10, 7, 9);
  ctx.fillStyle = SHADES[0]; ctx.fillRect(Math.round(p.x) - 2, MAP_Y + Math.round(p.y) - 9, 5, 7);
  // 그을 줄 미리 보기
  const left = G.penLeft();
  if (m.start) {
    const cells = G.penLine(m.start[0], m.start[1], m.cx, m.cy).slice(0, G.inv.penMax || 5);
    cells.forEach(([c, rr], i) => { ctx.fillStyle = SHADES[Math.floor(G.t * 6 + i) % 2 ? 0 : 1]; ctx.fillRect(c * 16 + 3, MAP_Y + rr * 16 + 3, 10, 10); });
  }
  const blink = Math.floor(G.t * 4) % 2;
  ctx.fillStyle = SHADES[blink ? 0 : 3];
  const X = m.cx * 16, Y = MAP_Y + m.cy * 16;
  ctx.fillRect(X, Y, 16, 2); ctx.fillRect(X, Y + 14, 16, 2); ctx.fillRect(X, Y, 2, 16); ctx.fillRect(X + 14, Y, 2, 16);
  ctx.fillStyle = SHADES[0]; ctx.fillRect(0, 0, W, MAP_Y);
  text(ctx, `잉크 펜 · 먹 ${left}/${G.inv.penMax || 5}칸`, 5, 3, 3, FONT_S);
  text(ctx, 'X·C: 그만', 250, 3, 3, FONT_S, 'right');
  box(ctx, 8, 172, 240, 18, 3, 0);
  text(ctx, m.start ? '끝 칸을 고르세요 (Z)' : '긋기 시작할 칸을 고르세요 (Z)', 128, 175, 0, FONT_S, 'center');
}

// 사본: 섬 지도 위에 베껴 간 메모, 측량국 도장
function drawCopy(ctx) {
  const img = copyImage();
  if (img) ctx.drawImage(img, 0, MAP_Y);
  ctx.fillStyle = SHADES[0];
  const X = 200, Y = MAP_Y + 132;
  ctx.fillRect(X, Y, 44, 1); ctx.fillRect(X, Y + 29, 44, 1); ctx.fillRect(X, Y, 1, 30); ctx.fillRect(X + 43, Y, 1, 30);
  text(ctx, '측량국', X + 22, Y + 4, 0, FONT_S, 'center');
  text(ctx, '사본', X + 22, Y + 16, 0, FONT_S, 'center');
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

// ---------- 엔딩: 섬 사람들이 처음으로 붙인 이름 ----------
const PLACE_NAMES = [
  ['먹골', 3.6, 6.3], ['나루', 4.3, 7.3], ['속삭이는 숲', 1.6, 5.4], ['옛 측량탑', 1, 4.1], ['안개 늪', 6.4, 6.6],
  ['기록보관소', 6.1, 5.2], ['붉은 절벽', 0.6, 2.5], ['북쪽 바닷가', 2.2, 0.4], ['등대곶', 7.2, 3.3], ['중앙산', 4, 3.7], ['잉크샘', 5.3, 2.0],
];
function drawNames(ctx) {
  if (!G.flags.names) return;
  if (G.namesT === undefined) G.namesT = G.t;
  const n = Math.min(PLACE_NAMES.length, Math.floor((G.t - G.namesT) / 0.3));
  for (let i = 0; i < n; i++) {
    const [s, gx, gy] = PLACE_NAMES[i], w = Math.ceil(textW(ctx, s, FONT_S)) + 6, x = Math.round(Math.max(1, Math.min(W - w - 1, gx * 32 + 16 - w / 2))), y = Math.round(MAP_Y + gy * 22);
    box(ctx, x, y - 3, w, 16, 3, 0); text(ctx, s, x + 3, y, 0, FONT_S);
  }
}
const CREDITS = ['빈칸섬', 'BLANK ISLE', '', '기획 · 이야기 · 플레이', '형락', '', '만든 이', 'Claude', '', '글꼴', 'Galmuri (SIL OFL)', '', '효과', 'pixelfx (MIT)', '', '음악', '모두 새로 지은 곡', '',
  '그리고', '이 지도에 메모를 남긴', '당신', '', '', '고맙습니다'];
function drawCreditRoll(ctx) {
  const t = G.credT || 0, y0 = 192 - t * 12;
  for (let i = 0; i < CREDITS.length; i++) {
    const y = Math.round(y0 + i * 14);
    if (y < MAP_Y || y > 180 || !CREDITS[i]) continue;
    const w = Math.ceil(textW(ctx, CREDITS[i], FONT_S)) + 10;
    box(ctx, 128 - Math.floor(w / 2), y - 3, w, 16, 3, 0); text(ctx, CREDITS[i], 128, y, 0, FONT_S, 'center');
  }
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
    if (key === '6,5') { ctx.fillRect(X + 9, Y + 5, 14, 3); ctx.fillRect(X + 10, Y + 8, 2, 7); ctx.fillRect(X + 20, Y + 8, 2, 7); ctx.fillRect(X + 15, Y + 10, 3, 5); for (let i = 6; i < 26; i += 3) ctx.fillRect(X + i, Y + 17, 2, 1); }
  }
  // 가 본 화면
  for (const key of Object.keys(OVERWORLD)) {
    if (!G.flags['visit_ow:' + key] && !G.flags.map_full) continue;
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
  // 다음 할 일: 가야 할 칸에 깜빡이는 ✕ (지금 그 칸에 있으면 안 그림)
  const goal = G.goal && G.goal();
  if (goal && goal.ow && G.mode === 'play' && !(pr && pr[0] + ',' + pr[1] === goal.ow)) {
    const [gx, gy] = goal.ow.split(',').map(Number);
    const cx = gx * cw + cw / 2, cy = MAP_Y + gy * ch + ch / 2;
    if (Math.floor(G.t * 2) % 3) {
      ctx.fillStyle = SHADES[3];
      for (let k = -5; k <= 5; k++) { ctx.fillRect(cx + k - 1, cy + k - 1, 3, 3); ctx.fillRect(cx + k - 1, cy - k - 1, 3, 3); }
      ctx.fillStyle = SHADES[0];
      for (let k = -4; k <= 4; k++) { ctx.fillRect(cx + k, cy + k, 2, 2); ctx.fillRect(cx + k, cy - k, 2, 2); }
    }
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
  // 방 상자 크기: 층이 넓으면 화면 안에 들어오게 줄임
  const GAP = 8, nx = maxX - minX + 1, ny = maxY - minY + 1;
  const BW = Math.min(52, Math.floor((W - 46 - GAP * (nx - 1)) / nx)), BH = Math.min(34, Math.floor((MAP_H - 12 - GAP * (ny - 1)) / ny));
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

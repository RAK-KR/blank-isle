// 방(한 화면) 불러오기, 타일 충돌, 방 그리기
import { OVERWORLD, OW_W, OW_H } from './rooms/overworld.js';
import { INTERIORS } from './rooms/interiors.js';
import { D1 } from './rooms/dungeon1.js';
import { D2 } from './rooms/dungeon2.js';
import { D3 } from './rooms/dungeon3.js';
import { D4 } from './rooms/dungeon4.js';
import { D5 } from './rooms/dungeon5.js';
import { D6 } from './rooms/dungeon6.js';
import { tileInfo } from './tiles.js';
import { TILE, BIGTREE, SMALLTREE, BUSH, ROCK, POST, cv, DOOR_LOCK, DOOR_BOSS, FLAME } from '../gfx/sprites.js';
import { SHADES } from '../core/palette.js';

export const TS = 16, COLS = 16, ROWS = 11, RW = COLS * TS, RH = ROWS * TS;
export const DUNGEONS = { d1: D1, d2: D2, d3: D3, d4: D4, d5: D5, d6: D6 };

/** 방 id → { area, key, floor, gx, gy } */
export function parseId(id) {
  const [area, rest] = id.split(':').length === 2 ? id.split(':') : [id.split(':')[0], id.split(':').slice(1).join(':')];
  if (area === 'ow') { const [x, y] = rest.split(',').map(Number); return { area, key: rest, gx: x, gy: y }; }
  if (DUNGEONS[area]) {
    const [f, xy] = rest.split(':');
    const [x, y] = xy.split(',').map(Number);
    return { area, key: rest, floor: +f, gx: x, gy: y };
  }
  return { area, key: id };
}
export function roomDef(id) {
  const p = parseId(id);
  if (p.area === 'ow') return OVERWORLD[p.key];
  if (DUNGEONS[p.area]) return DUNGEONS[p.area].rooms[p.key];
  return INTERIORS[id];
}
export function roomExists(id) { return !!roomDef(id); }

const DOOR_CELLS = { n: [[7, 0], [8, 0]], s: [[7, 10], [8, 10]], w: [[0, 5]], e: [[15, 5]] };

export class Room {
  constructor(id, flags) {
    this.id = id;
    this.p = parseId(id);
    this.area = this.p.area;
    this.def = roomDef(id);
    this.dungeon = DUNGEONS[this.area] || null;
    this.name = this.def.name;
    this.music = this.def.music || (this.dungeon && this.dungeon.music) || 'village';
    this.grid = this.buildGrid(flags);
    this.doors = {};       // 방향 → { type, id, open }
    if (this.dungeon) this.setupDoors(flags);
    this.cache = null;     // 바닥 그림 캐시 (물·문 제외)
  }

  buildGrid(flags) {
    const d = this.def;
    let g;
    if (this.dungeon) {
      g = [];
      for (let r = 0; r < ROWS; r++) {
        let row = '';
        for (let c = 0; c < COLS; c++) {
          if (r === 0 || r === ROWS - 1 || c === 0 || c === COLS - 1) row += 'W';
          else row += d.map[r - 1][c - 1];
        }
        g.push(row.split(''));
      }
      for (const dir of Object.keys(d.doors || {})) for (const [c, r] of DOOR_CELLS[dir]) g[r][c] = '_';
      for (const c of d.windows || []) g[0][c] = 'y';     // 바람이 드는 창
    } else {
      g = d.map.map(r => r.split(''));
    }
    // 특수 글자 → 물건으로 바꾸고 바닥만 남김
    this.markers = [];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const ch = g[r][c];
      if (ch === 'o' || ch === 'B' || ch === 'Z') { this.markers.push({ ch, tx: c, ty: r }); g[r][c] = this.dungeon ? '_' : '.'; }
    }
    for (const ft of d.flagTiles || []) if (flags[ft.flag]) g[ft.ty][ft.tx] = ft.ch;
    // 물 빼기: 스위치를 누른 뒤로는 물이 바닥이 됨
    if (d.drain && flags[d.drain]) for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (g[r][c] === 'w') g[r][c] = this.dungeon ? '_' : '.';
    // 태운 거미줄
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (g[r][c] === 'Y' && flags[`web_${this.id}_${c}_${r}`]) g[r][c] = this.dungeon || this.area === 'in' ? '_' : '.';
    // 지운 먹 벽, 목판으로 메운 구덩이
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      if (g[r][c] === 'm' && flags[`erase_${this.id}_${c}_${r}`]) g[r][c] = this.dungeon ? '_' : '.';
      if (g[r][c] === 'P' && flags[`fill_${this.id}_${c}_${r}`]) g[r][c] = 'F';
    }
    // 다 맞춘 횃불
    if (d.torchPuzzle && flags[d.torchPuzzle.flag]) for (const [c, r] of d.torchPuzzle.torches) g[r][c] = 't';
    if (d.trapPit && flags[d.trapChest || 'd1_trap']) {
      const t = d.trapPit;
      for (let y = t.y0; y <= t.y1; y++) for (let x = t.x0; x <= t.x1; x++) g[y][x] = 'P';
    }
    return g;
  }

  setupDoors(flags) {
    for (const [dir, spec] of Object.entries(this.def.doors || {})) {
      const [type, lid] = spec.split(':');
      let open = type === 'open' || type === 'exit';
      if (type === 'locked') open = !!flags['lock_' + this.area + '_' + lid];
      if (type === 'boss') open = !!flags['bossdoor_' + this.area];
      if (type === 'shut') open = !!(this.def.guard && flags[this.def.guard]) || (this.def.boss && flags['boss_' + this.area]);
      this.doors[dir] = { dir, type, lid, open };
    }
  }

  tile(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) return null;
    return this.grid[ty][tx];
  }
  info(tx, ty) { const ch = this.tile(tx, ty); return ch == null ? null : tileInfo(ch); }
  setTile(tx, ty, ch) { this.grid[ty][tx] = ch; this.cache = null; }

  /** 닫힌 문 칸인가 */
  closedDoorAt(tx, ty) {
    for (const d of Object.values(this.doors)) {
      if (d.open) continue;
      for (const [c, r] of DOOR_CELLS[d.dir]) if (c === tx && r === ty) return d;
    }
    return null;
  }
  doorCells(dir) { return DOOR_CELLS[dir]; }

  /** 걸어서 지나갈 수 없는 칸인가 (opts.fly: 구덩이·물 무시, opts.pitSolid: 구덩이도 막힘) */
  solidTile(tx, ty, opts = {}) {
    const inf = this.info(tx, ty);
    if (!inf) return !opts.offEdge;
    if (this.closedDoorAt(tx, ty)) return true;
    if (inf.solid) return !(opts.fly && (inf.water));
    if (inf.pit && opts.pitSolid && !opts.fly) return true;
    return false;
  }

  /** 사각형이 막혔는가 (px 단위, 방 좌표) */
  blocked(x0, y0, x1, y1, opts = {}) {
    const tx0 = Math.floor(x0 / TS), tx1 = Math.floor((x1 - 0.01) / TS);
    const ty0 = Math.floor(y0 / TS), ty1 = Math.floor((y1 - 0.01) / TS);
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
      if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) { if (opts.offEdge) continue; return true; }
      if (this.solidTile(tx, ty, opts)) return true;
    }
    return false;
  }

  // ---------- 그리기 ----------
  drawGround(ctx, t, ox = 0, oy = 0) {
    if (!this.cache) this.cache = this.renderStatic();
    ctx.drawImage(this.cache, ox, oy);
    // 물 (움직임)
    const wf = Math.floor(t * 1.6) % 2;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      if (this.grid[r][c] !== 'w') continue;
      const X = ox + c * TS, Y = oy + r * TS;
      ctx.drawImage(TILE.water[wf], X, Y);
      ctx.fillStyle = SHADES[3];
      const land = (cc, rr) => { const ch = this.tile(cc, rr); return ch != null && ch !== 'w'; };
      if (land(c, r - 1)) ctx.fillRect(X, Y, 16, 2);
      if (land(c - 1, r)) ctx.fillRect(X, Y, 2, 16);
      if (land(c + 1, r)) ctx.fillRect(X + 14, Y, 2, 16);
      if (land(c, r + 1)) ctx.fillRect(X, Y + 15, 16, 1);
    }
    // 횃불 불꽃
    const ff = Math.floor(t * 8) % 2;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (this.grid[r][c] === 't') ctx.drawImage(FLAME[(ff + c) % 2], ox + c * TS + 4, oy + r * TS - 4);
    // 문
    for (const d of Object.values(this.doors)) this.drawDoor(ctx, d, ox, oy);
  }

  /** 등불 빛 안의 투명 먹 다리만 그림 */
  drawBridges(ctx, ox, oy, cx, cy, r) {
    for (let rr = 0; rr < ROWS; rr++) for (let c = 0; c < COLS; c++) {
      if (this.grid[rr][c] !== 'i') continue;
      if (Math.hypot(c * TS + 8 - cx, rr * TS + 8 - cy) > r) continue;
      ctx.drawImage(TILE.bridge, ox + c * TS, oy + rr * TS);
    }
  }

  drawDoor(ctx, d, ox, oy) {
    const cells = DOOR_CELLS[d.dir];
    if (d.open) return;
    const [c0, r0] = cells[0];
    const X = ox + c0 * TS, Y = oy + r0 * TS;
    const P = (s, x, y, w, h) => { ctx.fillStyle = SHADES[s]; ctx.fillRect(x, y, w, h); };
    if (d.type === 'locked' || d.type === 'boss') {
      const img = d.type === 'boss' ? DOOR_BOSS : DOOR_LOCK;
      if (d.dir === 'n' || d.dir === 's') { ctx.drawImage(img, X, Y + (d.dir === 'n' ? 3 : 2)); ctx.drawImage(img, X + 16, Y + (d.dir === 'n' ? 3 : 2)); P(0, X + 15, Y + 2, 2, 12); }
      else { P(0, X, Y, 16, 16); P(1, X + 1, Y + 1, 14, 14); P(2, X + 5, Y + 4, 6, 8); P(0, X + 7, Y + 6, 2, 3); }
    } else {
      // 쇠창살
      const w = (d.dir === 'n' || d.dir === 's') ? 32 : 16;
      P(1, X, Y, w, 16);
      for (let i = 2; i < w; i += 4) P(0, X + i, Y, 2, 16);
      P(0, X, Y + 4, w, 1); P(0, X, Y + 11, w, 1);
    }
  }

  renderStatic() {
    const c = cv(RW, RH), x = c.getContext('2d');
    const P = (s, px, py, w, h) => { x.fillStyle = SHADES[s]; x.fillRect(px, py, w, h); };
    const g = this.grid;
    const inside = this.dungeon || this.area === 'in' || this.area === 'pro';
    const cave = this.dungeon && this.dungeon.style === 'cave';
    const later = [];
    for (let r = 0; r < ROWS; r++) for (let col = 0; col < COLS; col++) {
      const ch = g[r][col], inf = tileInfo(ch), X = col * TS, Y = r * TS;
      const v = (col * 7 + r * 13) % 3;
      // 바닥 먼저
      const under = (inf.draw === 'grass' || inf.solid || inf.cut || inf.door || inf.draw === 'none' || inf.draw === 'post') && !inside ? 'grass' : null;
      if (under) x.drawImage(TILE.grass[v], X, Y);
      switch (inf.draw) {
        case 'grass': break;
        case 'flower': x.drawImage(TILE.flower[v % 2], X, Y); break;
        case 'path': x.drawImage(TILE.path[v % 2], X, Y); this.edge(x, col, r, '=', 1); break;
        case 'sand': x.drawImage(TILE.sand[v % 2], X, Y); break;
        case 'wood': x.drawImage(TILE.wood[(col + r) % 2], X, Y); break;
        case 'cliff': x.drawImage(TILE.cliff[col % 2], X, Y); break;
        case 'smalltree': later.push(() => x.drawImage(SMALLTREE, X, Y)); break;
        case 'bigtree': later.push(() => x.drawImage(BIGTREE, X - 1, Y - 1)); break;
        case 'bush': later.push(() => x.drawImage(BUSH, X, Y + 1)); break;
        case 'rock': later.push(() => x.drawImage(ROCK, X, Y + 2)); break;
        case 'post': if (inside) x.drawImage(TILE.floor[v % 2], X, Y); later.push(() => x.drawImage(POST, X + 4, Y)); break;
        case 'floor': x.drawImage(cave ? TILE.cavefloor[v % 2] : TILE.floor[v % 2], X, Y); break;
        case 'crack': x.drawImage(TILE.floor[0], X, Y); P(1, X + 3, Y + 5, 4, 1); P(1, X + 6, Y + 6, 1, 3); P(1, X + 9, Y + 9, 3, 1); P(1, X + 11, Y + 4, 1, 3); break;
        case 'wall': x.drawImage(cave ? TILE.cavewall : TILE.wall, X, Y); break;
        case 'statue': x.drawImage(TILE.floor[0], X, Y); P(0, X + 1, Y + 1, 14, 15); P(2, X + 2, Y + 2, 12, 12); P(3, X + 2, Y + 2, 12, 2); P(1, X + 2, Y + 12, 12, 3); P(1, X + 12, Y + 4, 2, 8); P(0, X + 6, Y + 6, 4, 4); P(3, X + 7, Y + 7, 1, 1); break;
        case 'torch': x.drawImage(TILE.floor[0], X, Y); P(0, X + 5, Y + 6, 6, 10); P(1, X + 6, Y + 7, 4, 8); P(0, X + 3, Y + 4, 10, 3); P(2, X + 4, Y + 5, 8, 1); break;
        case 'pit': x.drawImage(TILE.pit, X, Y); if (r > 0 && tileInfo(g[r - 1][col]).pit) P(0, X, Y, 16, 2); break;
        case 'stairsUp': x.drawImage(TILE.stairsUp, X, Y); break;
        case 'stairsDown': x.drawImage(TILE.stairsDown, X, Y); break;
        case 'innerWall': x.drawImage(TILE.innerWall, X, Y); break;
        case 'rug': x.drawImage(TILE.rug, X, Y); break;
        case 'table': x.drawImage(TILE.wood[0], X, Y); P(0, X, Y + 1, 16, 14); P(2, X + 1, Y + 2, 14, 7); P(1, X + 1, Y + 9, 14, 5); P(3, X + 3, Y + 4, 4, 3); break;
        case 'shelf': P(0, X, Y, 16, 16); P(1, X + 1, Y + 1, 14, 14); for (let k = 0; k < 3; k++) { P(0, X + 1, Y + 5 + k * 5, 14, 1); P(2, X + 2 + k * 3, Y + 2 + k * 5, 2, 3); P(3, X + 7 + k * 2, Y + 2 + k * 5, 2, 3); } break;
        case 'exit': x.drawImage(TILE.wood[0], X, Y); P(1, X, Y + 8, 16, 8); P(0, X, Y + 12, 16, 4); break;
        case 'water': P(1, X, Y, 16, 16); break;
        case 'reeds': x.drawImage(TILE.reeds, X, Y); break;
        case 'cave': x.drawImage(TILE.cliff[col % 2], X, Y); x.drawImage(TILE.cave, X, Y); break;
        case 'rockcrack': x.drawImage(TILE.rockcrack, X, Y); break;
        case 'inkwall': if (inside) x.drawImage(TILE.floor[0], X, Y); x.drawImage(TILE.inkwall, X, Y); break;
        case 'inkbeam': if (inside) x.drawImage(TILE.floor[0], X, Y); x.drawImage(TILE.inkbeam, X, Y); break;
        case 'paper': x.drawImage(TILE.paper, X, Y); break;
        case 'stake': x.drawImage(TILE.stake, X, Y); break;
        case 'stakegap': x.drawImage(TILE.stakegap, X, Y); break;
        case 'crate': x.drawImage(TILE.crate, X, Y); break;
        case 'fogstep': x.drawImage(TILE.fogstep, X, Y); break;
        case 'crumble': x.drawImage(TILE.crumble, X, Y); break;
        case 'wetfloor': x.drawImage(TILE.floor[v % 2], X, Y); P(1, X + 2 + v * 3, Y + 3, 3, 1); P(1, X + 9 - v, Y + 9, 4, 1); P(1, X + 5, Y + 13 - v * 2, 2, 1); break;
        case 'inkpool': P(0, X, Y, 16, 16); P(1, X + 2 + v * 2, Y + 4, 5, 1); P(1, X + 8 - v, Y + 11, 6, 1); if (r > 0 && !tileInfo(g[r - 1][col]).pit) P(1, X, Y, 16, 1); break;
        case 'contwall': if (inside) x.drawImage(TILE.floor[0], X, Y); x.drawImage(TILE.contwall, X, Y); break;
        case 'penbridge': x.drawImage(TILE.penbridge, X, Y); break;
        case 'penwall': if (inside) x.drawImage(TILE.floor[0], X, Y); x.drawImage(TILE.penwall, X, Y); break;
        case 'window': x.drawImage(TILE.window, X, Y); break;
        case 'filled': x.drawImage(TILE.floor[0], X, Y); P(1, X, Y, 16, 16); P(2, X + 1, Y + 1, 14, 14); for (let j = 3; j < 15; j += 3) P(1, X + 2, Y + j, 12, 1); P(0, X + 5, Y + 5, 2, 5); P(0, X + 5, Y + 5, 5, 2); break;
        case 'hole': x.drawImage(TILE.hole, X, Y); break;
        case 'web': if (inside) x.drawImage(TILE.floor[0], X, Y); x.drawImage(TILE.web, X, Y); break;
        case 'torchOff': x.drawImage(TILE.floor[0], X, Y); P(0, X + 5, Y + 6, 6, 10); P(1, X + 6, Y + 7, 4, 8); P(0, X + 3, Y + 4, 10, 3); P(1, X + 4, Y + 5, 8, 1); P(0, X + 6, Y + 2, 4, 2); break;
        default: break;
      }
    }
    later.forEach(f => f());
    // 던전 벽 테두리 그림자
    if (this.dungeon) {
      P(0, 15, 15, RW - 30, 1); P(0, 15, 15, 1, RH - 30); P(0, RW - 16, 15, 1, RH - 30); P(0, 15, RH - 16, RW - 30, 1);
      if (this.def.roof) { // 옥상: 벽 대신 낮은 난간
        for (let i = 0; i < COLS; i++) { P(2, i * 16, 0, 16, 16); P(0, i * 16, 12, 16, 4); P(1, i * 16 + 2, 2, 12, 10); P(2, i * 16, RH - 16, 16, 16); P(0, i * 16, RH - 16, 16, 3); }
        for (let j = 0; j < ROWS; j++) { P(2, 0, j * 16, 16, 16); P(0, 12, j * 16, 4, 16); P(2, RW - 16, j * 16, 16, 16); P(0, RW - 16, j * 16, 4, 16); }
      }
      // 문틀
      for (const d of Object.keys(this.def.doors || {})) {
        const cells = DOOR_CELLS[d];
        for (const [c0, r0] of cells) {
          const X = c0 * TS, Y = r0 * TS;
          x.drawImage(TILE.floor[0], X, Y);
          if (d === 'n') { P(0, X, Y, 16, 3); P(1, X, Y + 3, 16, 2); }
          if (d === 's') { P(0, X, Y + 13, 16, 3); }
        }
        if (d === 'n' || d === 's') { const X = cells[0][0] * TS, Y = cells[0][1] * TS; P(0, X - 2, Y, 2, 16); P(0, X + 32, Y, 2, 16); }
        else { const X = cells[0][0] * TS, Y = cells[0][1] * TS; P(0, X, Y - 2, 16, 2); P(0, X, Y + 16, 16, 2); }
      }
    }
    return c;
  }
  // 길 가장자리 선
  edge(x, col, r, same, shade) {
    const g = this.grid, P = (px, py, w, h) => { x.fillStyle = SHADES[shade]; x.fillRect(px, py, w, h); };
    const X = col * TS, Y = r * TS;
    const other = (cc, rr) => { if (cc < 0 || rr < 0 || cc >= COLS || rr >= ROWS) return false; return g[rr][cc] !== same; };
    if (other(col, r - 1)) P(X, Y, 16, 1);
    if (other(col, r + 1)) P(X, Y + 15, 16, 1);
    if (other(col - 1, r)) P(X, Y, 1, 16);
    if (other(col + 1, r)) P(X + 15, Y, 1, 16);
  }
}

// ---------- 방 이웃 ----------
export function neighborId(room, dir) {
  const p = room.p;
  const d = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] }[dir];
  if (p.area === 'ow') {
    const nx = p.gx + d[0], ny = p.gy + d[1];
    if (nx < 0 || ny < 0 || nx >= OW_W || ny >= OW_H) return null;
    const id = `ow:${nx},${ny}`;
    return roomExists(id) ? id : null;
  }
  if (room.dungeon) {
    const id = `${p.area}:${p.floor}:${p.gx + d[0]},${p.gy + d[1]}`;
    return roomExists(id) ? id : null;
  }
  return null;
}

/** 위 화면 작은 지도에 찍을 명암 (1px = 1타일) */
export function miniShade(ch) { return tileInfo(ch).mini ?? 3; }
export { OVERWORLD, OW_W, OW_H, INTERIORS, tileInfo };

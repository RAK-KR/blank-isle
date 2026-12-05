// 상자, 항아리, 미는 돌, 표지판, 주울 것, 장식들
import { Ent, collides } from './entity.js';
import { HATCH, CHEST, POT, SIGN, BLOCK, ITEM, SURVEY, HOUSE, TOWER, BOAT, WELL, FLAG, NPC, PLATE, SWITCH, GATE, ARCHIVE, WOODBLOCK, LEVER, PRESSHOUSE, makePlate, TENT, DESKMAP, PAPERS, LIGHTHOUSE, FLOORPLATE, LEG, BASESTONE, FORTRESS, REGISTRY } from '../gfx/sprites.js';
import { SHADES } from '../core/palette.js';
import { sfx } from '../core/audio.js';

const D = (ctx, img, x, y) => ctx.drawImage(img, Math.round(x - img.width / 2), Math.round(y - img.height + 1));

// ---------- 주울 것 ----------
const PICK_IMG = { ink: 'ink', ink5: 'ink5', heart: 'heart', key: 'key', bigkey: 'bigkey', piece: 'piece', container: 'container', vine: 'vine', scale: 'scale', woodchip: 'woodchip', feather: 'feather', stonebit: 'stonebit' };
export class Pickup extends Ent {
  constructor(x, y, kind, opts = {}) {
    super(x, y);
    this.kind = kind; this.hw = 5; this.hh = 8;
    this.life = opts.life ?? (kind === 'ink' || kind === 'ink5' || kind === 'heart' ? 9 : Infinity);
    this.z = opts.pop ? 10 : 0; this.vz = opts.pop ? 60 : 0;
    this.t = 0; this.id = opts.id || null;
    this.layer = -1;
  }
  update(G, dt) {
    this.t += dt;
    if (this.vz || this.z > 0) { this.vz -= 300 * dt; this.z += this.vz * dt; if (this.z <= 0) { this.z = 0; this.vz = this.vz < -40 ? -this.vz * 0.35 : 0; } }
    this.life -= dt;
    if (this.life <= 0) { this.dead = true; return; }
    if (this.z < 4 && !G.busy && G.player.canPick && overlapP(G.player, this)) { G.collect(this); this.dead = true; }
  }
  draw(ctx, G) {
    if (this.life < 2 && Math.floor(this.t * 10) % 2) return;
    const img = ITEM[PICK_IMG[this.kind]];
    const bob = this.kind === 'container' || this.kind === 'bigkey' || this.kind === 'piece' || this.kind === 'scale' || this.kind === 'woodchip' || this.kind === 'feather' || this.kind === 'stonebit' ? Math.round(Math.sin(this.t * 3) * 1.5) : 0;
    D(ctx, img, this.x, this.y - this.z + bob);
  }
}
function overlapP(p, o) { const a = p.rect(), b = o.rect(); return a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]; }

// ---------- 상자 ----------
export class Chest extends Ent {
  constructor(x, y, id, item, opts = {}) {
    super(x, y); this.id = id; this.item = item; this.solid = true; this.hw = 8; this.hh = 11;
    this.hidden = !!opts.hidden; this.trap = !!opts.trap;
    this.opened = false;
  }
  init(G) { this.opened = !!G.flags['chest_' + this.id]; if (this.hidden && (this.opened || G.flags['shown_' + this.id])) this.hidden = false; this.solid = !this.hidden; }
  reveal(G) { if (!this.hidden) return; this.hidden = false; this.solid = true; G.flags['shown_' + this.id] = true; G.secret(this.x, this.y - 6); }
  interact(G) {
    if (this.hidden) return false;
    if (this.opened) { G.say(null, '빈 상자다.'); return true; }
    this.opened = true; G.flags['chest_' + this.id] = true; sfx('chest');
    if (this.trap) G.event('trap_chest', this);
    else G.giveItem(this.item);
    return true;
  }
  draw(ctx) { if (!this.hidden) D(ctx, this.opened ? CHEST.open : CHEST.closed, this.x, this.y); }
}

// ---------- 항아리 ----------
export class Pot extends Ent {
  constructor(x, y) { super(x, y); this.solid = true; this.hw = 7; this.hh = 9; }
  hit(G) { this.dead = true; sfx('pot'); G.debris(this.x, this.y - 5, [1, 2, 0]); G.drop(this.x, this.y, 'pot'); return true; }
  draw(ctx) { D(ctx, POT, this.x, this.y); }
}

// ---------- 미는 돌 ----------
export class Block extends Ent {
  constructor(x, y) { super(x, y); this.solid = true; this.hw = 8; this.hh = 16; this.moving = null; }
  tryPush(G, dx, dy) {
    if (this.moving) return false;
    const nx = this.x + dx * 16, ny = this.y + dy * 16;
    const tx = Math.floor(nx / 16), ty = Math.floor((ny - 1) / 16);
    const inf = G.room.info(tx, ty);
    if (!inf || inf.solid || (inf.pit && (!this.fills || inf.bridge)) || G.room.closedDoorAt(tx, ty)) return false;
    if (tx <= 0 || ty <= 0 || tx >= 15 || ty >= 10) return false; // 벽 줄·출입구에는 못 들어감 (문을 막아 갇히지 않게)
    // 문 바로 앞 칸에도 못 둠
    const FRONT = { n: [[7, 1], [8, 1]], s: [[7, 9], [8, 9]], w: [[1, 5]], e: [[14, 5]] };
    for (const dir of Object.keys(G.room.doors || {})) if (FRONT[dir].some(([c, r]) => c === tx && r === ty)) return false;
    const self = this;
    if (collides(G, { x: nx, y: ny, hw: 7, hh: 15 }, nx, ny, { ignore: o => o === self || o === G.player })) return false;
    this.moving = { fx: this.x, fy: this.y, tx: nx, ty: ny, t: 0 };
    sfx('push');
    return true;
  }
  update(G, dt) {
    if (!this.moving) return;
    const m = this.moving; m.t += dt / 0.35;
    const k = Math.min(1, m.t);
    this.x = m.fx + (m.tx - m.fx) * k; this.y = m.fy + (m.ty - m.fy) * k;
    if (k >= 1) { this.moving = null; this.landed(G); }
  }
  landed() {}
  draw(ctx) { ctx.drawImage(BLOCK, Math.round(this.x - 8), Math.round(this.y - 16)); }
}

// 목판: 미는 돌과 같지만 구덩이에 밀어 넣으면 구덩이를 메움
export class WoodBlock extends Block {
  constructor(x, y) { super(x, y); this.fills = true; }
  landed(G) {
    const tx = Math.floor(this.x / 16), ty = Math.floor((this.y - 1) / 16), inf = G.room.info(tx, ty);
    if (!inf || !inf.pit) return;
    G.room.setTile(tx, ty, 'F'); G.flags[`fill_${G.room.id}_${tx}_${ty}`] = true;
    this.dead = true; sfx('slam'); G.shake(0.2, 1); G.debris(this.x, this.y - 4, [2, 1], 6);
    if (!G.flags.woodfill_said) { G.flags.woodfill_said = true; G.toast('목판이 구덩이에 꼭 맞게 박혔다.'); }
  }
  draw(ctx) { ctx.drawImage(WOODBLOCK, Math.round(this.x - 8), Math.round(this.y - 16)); }
}

// ---------- 읽는 것 ----------
export class Sign extends Ent {
  constructor(x, y, text, kind = 'sign', dim = null) { super(x, y); this.text = text; this.kind = kind; this.dim = dim; this.solid = kind === 'sign'; this.hw = 7; this.hh = 10; }
  interact(G) {
    // 등불 글씨: 등불을 가졌을 때만 읽힘 (선생님이 등불로만 읽히게 남긴 글씨)
    if (this.kind === 'lampwrite') { if (G.inv.lamp) { G.say(null, '등불을 비추자 글씨가 떠올랐다.\n' + this.text); } else G.say(null, this.dim); return true; }
    G.say(null, this.text); return true;
  }
  draw(ctx, G) {
    if (this.kind === 'sign') D(ctx, SIGN, this.x, this.y);
    else if (this.kind === 'lampwrite' && G.inv.lamp) { // 등불 빛에 떠오른 글씨
      ctx.fillStyle = SHADES[0];
      for (let i = 0; i < 7; i++) ctx.fillRect(Math.round(this.x - 10 + i * 3), Math.round(this.y - 11 + (i % 3 === 1 ? 1 : 0)), 2, 2);
    }
    else if (this.kind === 'faint' || this.kind === 'lampwrite') { // 벽의 희미한 글씨
      ctx.fillStyle = SHADES[2];
      for (let i = 0; i < 5; i++) ctx.fillRect(Math.round(this.x - 6 + i * 3), Math.round(this.y - 10 + (i % 2)), 2, 1);
    }
  }
}
export class Survey extends Ent {
  constructor(x, y) { super(x, y); this.solid = true; this.hw = 6; this.hh = 8; }
  interact(G) { G.event('survey'); return true; }
  draw(ctx) { D(ctx, SURVEY, this.x, this.y); }
}

// ---------- 사람 ----------
export class Npc extends Ent {
  constructor(x, y, id) { super(x, y); this.id = id; this.solid = true; this.hw = 6; this.hh = 10; this.t = Math.random() * 3; }
  interact(G) { G.talk(this.id, this); return true; }
  update(G, dt) { this.t += dt; }
  draw(ctx) {
    const img = NPC[this.id === 'villager' || this.id === 'keeper' ? 'fisher' : this.id];
    if (!img) return;
    const bob = Math.floor(this.t * 1.5) % 2;
    ctx.drawImage(img, Math.round(this.x - img.width / 2), Math.round(this.y - img.height + 1 - bob), img.width, img.height + bob);
  }
}

// ---------- 가게 물건 ----------
export class Ware extends Ent {
  constructor(x, y, o) { super(x, y); Object.assign(this, { wid: o.id, price: o.price, wname: o.name, desc: o.desc }); this.solid = false; this.hw = 7; this.hh = 8; this.layer = -1; }
  interact(G) { G.event('shop', this); return true; }
  draw(ctx) {
    if (this.wid === 'potion') D(ctx, ITEM.potion, this.x, this.y - 4);
    else { ctx.fillStyle = SHADES[1]; ctx.fillRect(this.x - 5, this.y - 12, 10, 9); ctx.fillStyle = SHADES[3]; ctx.fillRect(this.x - 3, this.y - 10, 6, 5); }
  }
}
export class Rack extends Ent {
  constructor(x, y) { super(x, y); this.solid = true; this.hw = 7; this.hh = 8; }
  interact(G) { G.event('rack'); return true; }
  draw(ctx, G) {
    ctx.fillStyle = SHADES[0]; ctx.fillRect(this.x - 7, this.y - 14, 14, 3);
    if (!G.inv.sword) ctx.drawImage(ITEM.sword, this.x - 5, this.y - 15);
  }
}

// ---------- 장식 ----------
export class Decor extends Ent {
  constructor(x, y, kind) { super(x, y); this.kind = kind; this.layer = kind === 'boat' ? -1 : 0; this.t = 0; }
  update(G, dt) { this.t += dt; }
  draw(ctx) {
    const k = this.kind;
    if (k === 'house-a' || k === 'house-b') ctx.drawImage(k === 'house-a' ? HOUSE.a : HOUSE.b, this.x, this.y);
    else if (k === 'tower') ctx.drawImage(TOWER, this.x, this.y);
    else if (k === 'archive') ctx.drawImage(ARCHIVE, this.x, this.y);
    else if (k === 'presshouse') ctx.drawImage(PRESSHOUSE, this.x, this.y);
    else if (k === 'tent') ctx.drawImage(TENT.small, this.x, this.y);
    else if (k === 'lighthouse') ctx.drawImage(LIGHTHOUSE, this.x, this.y);
    else if (k === 'tentbig') ctx.drawImage(TENT.big, this.x, this.y);
    else if (k === 'boat') ctx.drawImage(BOAT, Math.round(this.x - 16), Math.round(this.y - 13 + Math.round(Math.sin(this.t * 2))));
    else if (k === 'flag') { const f = Math.floor(this.t * 3) % 2; ctx.drawImage(FLAG, this.x, this.y + f, FLAG.width, FLAG.height - f); }
  }
}
export class Well extends Ent {
  constructor(x, y) { super(x, y); this.solid = true; this.hw = 7; this.hh = 10; }
  interact(G) { G.say(null, '깊은 우물이다. 물이 까맣게 보인다.\n들여다보니 잉크가 조금 겁을 먹었다.'); return true; }
  draw(ctx) { D(ctx, WELL, this.x, this.y); }
}

// 보스 문에 들러붙은 덩굴 판: 칼은 튕기고, 측량 줄로만 뜯어짐
export class DoorVine extends Ent {
  constructor(x, y, flag) { super(x, y); this.flag = flag; this.hw = 10; this.hh = 16; this.t = 0; this.layer = 1; this.doorVine = true; }
  update(G, dt) { this.t += dt; }
  interact(G) { G.say(null, '문에 덩굴 판이 단단히 들러붙어\n열쇠 구멍이 보이지 않는다.'); return true; }
  hit(G) { sfx('clink'); if (!G.flags.doorvine_clink) { G.flags.doorvine_clink = true; G.toast('칼이 덩굴 판에 튕겨 나간다!'); } return false; }
  roped(G) {
    this.dead = true; G.flags[this.flag] = true;
    sfx('plate'); G.debris(this.x, this.y - 8, [2, 0, 1], 12); G.shake(0.2, 1);
    G.say(null, '덩굴 판이 우두둑 뜯겨 나갔다.');
    return 'bounce';
  }
  draw(ctx) {
    const w = Math.round(Math.sin(this.t * 3));
    ctx.drawImage(PLATE, Math.round(this.x - PLATE.width / 2) - 4, Math.round(this.y - 14) + w);
    ctx.drawImage(PLATE, Math.round(this.x - PLATE.width / 2) + 5, Math.round(this.y - 10) - w);
  }
}

// 잉크 발판: 잉크(또는 솔)가 올라서면 딸깍. 한 번 누르면 그대로 (물 빼기, 빗장문 열기)
export class InkSwitch extends Ent {
  constructor(x, y, id, on) { super(x, y); this.id = id; this.on = on; this.hw = 6; this.hh = 6; this.layer = -1; this.inkSwitch = true; this.pressed = false; }
  init(G) { this.pressed = !!G.flags[this.id]; }
  press(G) {
    if (this.pressed) return false;
    this.pressed = true; G.flags[this.id] = true;
    sfx('switch');
    G.switchOn(this);
    return true;
  }
  update(G) { if (!this.pressed) { const a = G.player.rect(), b = this.rect(); if (a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]) this.press(G); } }
  draw(ctx) { D(ctx, this.pressed ? SWITCH.down : SWITCH.up, this.x, this.y); }
}

// 나무 빗장문: 깃발이 서면 위로 올라가 사라짐
export class Gate extends Ent {
  constructor(x, y, flag) { super(x, y); this.flag = flag; this.hw = 16; this.hh = 14; this.solid = true; this.lift = 0; this.layer = 0; }
  init(G) { if (G.flags[this.flag]) this.dead = true; }
  update(G, dt) {
    if (G.flags[this.flag]) { this.solid = false; this.lift += dt * 30; if (this.lift > 22) this.dead = true; }
  }
  interact(G) { if (this.solid) { G.say(null, '굵은 빗장이 걸린 나무문이다.\n빗장 줄이 갈대숲 안쪽으로\n이어져 있다.'); return true; } return false; }
  draw(ctx) {
    const h = Math.max(0, GATE.height - Math.round(this.lift));
    if (h > 0) ctx.drawImage(GATE, 0, Math.round(this.lift), GATE.width, h, Math.round(this.x - 16), Math.round(this.y - 22), GATE.width, h);
  }
}

// ---------- 옛 인쇄소 ----------
// 벽에 걸린 다섯 칸 판: printed=false면 목판(새긴 것), true면 찍어 낸 종이
export class Plate extends Ent {
  constructor(x, y, idx, printed) { super(x, y); this.idx = idx; this.printed = printed; this.img = makePlate(idx, printed); this.hw = 15; this.hh = 10; this.layer = -1; }
  interact(G) {
    G.say(null, this.printed ? '목판으로 찍어 낸 종이다.\n다섯 칸 중 한 칸이 까맣게 찍혀 있다.' : '나무에 새긴 목판이다.\n다섯 칸 중 한 칸이 움푹 파여 있다.');
    return true;
  }
  draw(ctx) { ctx.drawImage(this.img, Math.round(this.x - 15), Math.round(this.y - 22)); }
}

// 레버: 당기면 방의 레버 퍼즐에 알림
export class Lever extends Ent {
  constructor(x, y, idx) { super(x, y); this.idx = idx; this.solid = true; this.hw = 5; this.hh = 7; this.down = false; }
  interact(G) { if (this.down || G.leverBusy) return true; this.down = true; sfx('switch'); G.pullLever(this); return true; }
  draw(ctx) { D(ctx, this.down ? LEVER.down : LEVER.up, this.x, this.y); }
}

// 미라가 세운 표지판: 비가 온 뒤로는 글씨가 번져 있음 (대륙 먹)
export class MiraSign extends Sign {
  constructor(x, y) { super(x, y, '', 'sign'); this.mira = true; }
  interact(G) {
    if (G.flags.rain_done) {
      G.say(null, '글씨가 빗물에 번져서 읽을 수 없다.\n…저쪽 표지판은 멀쩡한데.');
      if (G.ink) G.ink.setEmote('?', 1.5);
    } else G.say(null, '"필사가 미라 — 지도 베껴 드려요.\n잃어버리기 전에! 공짜!"');
    return true;
  }
  draw(ctx, G) {
    super.draw(ctx, G);
    if (G && G.flags.rain_done) { ctx.fillStyle = '#306230'; ctx.fillRect(Math.round(this.x - 5), Math.round(this.y - 16), 10, 4); ctx.fillRect(Math.round(this.x - 3), Math.round(this.y - 12), 6, 3); }
  }
}

// ---------- 2막 중반: 캠프 ----------
/** 대륙 먹으로 쓴 표지판: 비를 맞아 번져 있음 */
export class SmudgeSign extends Sign {
  constructor(x, y, text) { super(x, y, text, 'sign'); }
  interact(G) {
    G.say(null, this.text);
    if (G.ink && !G.flags.smudge_said) { G.flags.smudge_said = true; G.ink.setEmote('?', 1.6); G.toast('미라 집 앞 표지판도 이렇게 번져 있었다.'); }
    return true;
  }
  draw(ctx, G) {
    super.draw(ctx, G);
    ctx.fillStyle = '#306230'; ctx.fillRect(Math.round(this.x - 5), Math.round(this.y - 16), 10, 4); ctx.fillRect(Math.round(this.x - 1), Math.round(this.y - 12), 5, 3);
  }
}
/** 책상 위 지도 (사본) */
export class CopyMap extends Ent {
  constructor(x, y) { super(x, y - 4); this.hw = 8; this.hh = 10; this.layer = 1; }
  interact(G) { G.event('copy_found'); return true; }
  draw(ctx) { ctx.drawImage(DESKMAP, Math.round(this.x - 9), Math.round(this.y - 13)); }
}
export class Papers extends Ent {
  constructor(x, y) { super(x, y - 4); this.hw = 8; this.hh = 10; this.layer = 1; }
  interact(G) { G.event('camp_papers'); return true; }
  draw(ctx) { ctx.drawImage(PAPERS, Math.round(this.x - 8), Math.round(this.y - 12)); }
}
/** 미라가 남긴 쪽지 */
export class MiraNote extends Ent {
  constructor(x, y) { super(x, y - 4); this.hw = 8; this.hh = 10; this.layer = 1; }
  interact(G) { G.event('mira_note'); return true; }
  draw(ctx) { ctx.fillStyle = SHADES[0]; ctx.fillRect(Math.round(this.x - 5), Math.round(this.y - 10), 10, 7); ctx.fillStyle = SHADES[3]; ctx.fillRect(Math.round(this.x - 4), Math.round(this.y - 9), 8, 5); ctx.fillStyle = SHADES[1]; ctx.fillRect(Math.round(this.x - 3), Math.round(this.y - 8), 6, 1); ctx.fillRect(Math.round(this.x - 3), Math.round(this.y - 6), 4, 1); }
}

// ---------- 3막: 기준점 동굴 ----------
/** 바닥 발판: 솔이 밟으면 눌림, 떠나도 1초 동안 눌린 채. 같은 무리가 모두 눌리면 풀림 */
export class FloorPlate extends Ent {
  constructor(x, y, group) { super(x, y - 4); this.group = group; this.hw = 7; this.hh = 6; this.layer = -1; this.hold = 0; }
  update(G, dt) {
    if (G.flags[this.group]) { this.hold = 9; return; }
    const p = G.player, on = Math.abs(p.x - this.x) < 8 && Math.abs(p.y - (this.y + 2)) < 8 && p.fall <= 0;
    if (on) { if (this.hold <= 0) sfx('switch'); this.hold = 1.0; }
    else if (this.hold > 0) { this.hold -= dt; if (this.hold <= 0) sfx('error'); }
    const all = G.ents.filter(e => e instanceof FloorPlate && e.group === this.group);
    if (all.every(e => e.hold > 0)) G.platesDone(this.group);
  }
  draw(ctx) { const img = this.hold > 0 ? FLOORPLATE.down : FLOORPLATE.up; ctx.drawImage(img, Math.round(this.x - 7), Math.round(this.y - 4)); if (this.hold > 0 && this.hold < 9) { ctx.fillStyle = SHADES[0]; ctx.fillRect(Math.round(this.x - 7), Math.round(this.y + 5), Math.round(14 * this.hold), 1); } }
}
/** 꽂아 둔 디바이더 다리 */
export class Leg extends Ent {
  constructor(x, y) { super(x, y); this.layer = -1; this.t = 0; }
  update(G, dt) { this.t += dt; }
  draw(ctx) { ctx.drawImage(LEG, Math.round(this.x - 1), Math.round(this.y - 8)); if (Math.floor(this.t * 3) % 2) { ctx.fillStyle = SHADES[1]; ctx.fillRect(Math.round(this.x - 4), Math.round(this.y), 9, 1); } }
}
/** 산꼭대기 기준점 */
export class BaseStone extends Ent {
  constructor(x, y) { super(x, y); this.solid = true; this.hw = 7; this.hh = 10; }
  interact(G) { G.event('baseline'); return true; }
  draw(ctx) { ctx.drawImage(BASESTONE, Math.round(this.x - 8), Math.round(this.y - 21)); }
}
/** 칼데라 요새 성문 (장식) */
export class Fortress extends Ent {
  constructor(x, y) { super(x, y); this.layer = -1; }
  draw(ctx) { ctx.drawImage(FORTRESS, this.x, this.y); }
}
/** 왕립 등기함 */
export class Registry extends Ent {
  constructor(x, y) { super(x, y); this.solid = true; this.hw = 11; this.hh = 12; }
  interact(G) { G.event('registry_touch'); return true; }
  draw(ctx) { ctx.drawImage(REGISTRY, Math.round(this.x - 12), Math.round(this.y - 29)); }
}
/** 등기함으로 달려가는 바스크 (마지막 경주) */
export class Runner extends Ent {
  constructor(x, y, path, reg) { super(x, y); this.path = path; this.i = 0; this.reg = reg; this.t = 0; this.hw = 6; this.hh = 10; }
  update(G, dt) {
    this.t += dt;
    if (G.raceDone || G.busy) return;
    const p = G.player;
    if (Math.hypot(p.x - this.reg.x, p.y - (this.reg.y + 10)) < 24) { G.raceDone = 'sol'; G.event('race_end', 'sol'); return; }
    const w = this.path[this.i];
    if (!w) { G.raceDone = 'bask'; G.event('race_end', 'bask'); return; }
    const dx = w[0] - this.x, dy = w[1] - this.y, d = Math.hypot(dx, dy), s = 62 * dt;
    if (d <= s) { this.x = w[0]; this.y = w[1]; this.i++; } else { this.x += dx / d * s; this.y += dy / d * s; }
  }
  draw(ctx) {
    const b = NPC.bask, bob = Math.floor(this.t * 10) % 2;
    ctx.drawImage(b, Math.round(this.x - b.width / 2), Math.round(this.y - b.height + 1 - bob));
  }
}

// ---------- 선생님의 뒷길: 보스를 깨면 보스 방 바닥에 열림, 밟으면 던전 입구 밖으로 ----------
export class Hatch extends Ent {
  constructor(x, y, to) { super(x, y); this.to = to; this.solid = false; this.layer = -1; this.hw = 6; this.hh = 6; this.armed = false; this.pop = 0; }
  update(G, dt) {
    if (this.pop > 0) this.pop -= dt;
    const p = G.player, on = Math.abs(p.x - this.x) < 6 && Math.abs(p.y - (this.y + 4)) < 7;
    if (!on) { this.armed = true; return; }   // 드러날 때 위에 서 있었으면 한 번 벗어나야 작동
    if (!this.armed || G.busy || G.mode !== 'play' || G.fadeTo || p.fall > 0) return;
    this.armed = false; sfx('stairs');
    G.warpTo(this.to.to, this.to.x, this.to.y);
  }
  draw(ctx) {
    const s = this.pop > 0 ? Math.round(this.pop * 6) : 0;
    ctx.drawImage(HATCH, Math.round(this.x - 9), Math.round(this.y - 9 + s));
  }
}

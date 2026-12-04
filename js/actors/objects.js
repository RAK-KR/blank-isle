// 상자, 항아리, 미는 돌, 표지판, 주울 것, 장식들
import { Ent, collides } from './entity.js';
import { CHEST, POT, SIGN, BLOCK, ITEM, SURVEY, HOUSE, TOWER, BOAT, WELL, FLAG, NPC, PLATE } from '../gfx/sprites.js';
import { SHADES } from '../core/palette.js';
import { sfx } from '../core/audio.js';

const D = (ctx, img, x, y) => ctx.drawImage(img, Math.round(x - img.width / 2), Math.round(y - img.height + 1));

// ---------- 주울 것 ----------
const PICK_IMG = { ink: 'ink', ink5: 'ink5', heart: 'heart', key: 'key', bigkey: 'bigkey', piece: 'piece', container: 'container', vine: 'vine' };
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
    const bob = this.kind === 'container' || this.kind === 'bigkey' || this.kind === 'piece' ? Math.round(Math.sin(this.t * 3) * 1.5) : 0;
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
    if (!inf || inf.solid || inf.pit || G.room.closedDoorAt(tx, ty)) return false;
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
    if (k >= 1) this.moving = null;
  }
  draw(ctx) { ctx.drawImage(BLOCK, Math.round(this.x - 8), Math.round(this.y - 16)); }
}

// ---------- 읽는 것 ----------
export class Sign extends Ent {
  constructor(x, y, text, kind = 'sign') { super(x, y); this.text = text; this.kind = kind; this.solid = kind !== 'faint'; this.hw = 7; this.hh = 10; }
  interact(G) { G.say(null, this.text); return true; }
  draw(ctx, G) {
    if (this.kind === 'sign') D(ctx, SIGN, this.x, this.y);
    else if (this.kind === 'faint') { // 벽의 희미한 글씨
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
    const img = NPC[this.id === 'villager' ? 'fisher' : this.id];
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

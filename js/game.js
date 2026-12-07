// 게임 전체 상태와 흐름: 방 이동, 물건 생성, 그리기, 상태 표시줄, 메뉴, 저장
import { bot, top, W, H } from './core/screens.js';
import { gbify, SHADES } from './core/palette.js';
import { input } from './core/input.js';
import { sfx, playMusic, playJingle, stopMusic, initAudio, setMuted, isMuted } from './core/audio.js';
import { text, box, FONT, FONT_S, width as textWidth } from './core/text.js';
import { spawnFx, updateFx, drawFx, clearFx } from './core/fx.js';
import { writeSave, loadSave, hasSave, clearSave } from './core/save.js';
import { Room, neighborId, parseId, roomExists, RW, RH, DUNGEONS } from './world/world.js';
import { currentGoal } from './story/goals.js';
import { Player } from './actors/player.js';
import { Ink } from './actors/ink.js';
import { ENEMY_KINDS } from './actors/enemies.js';
import { Boar } from './actors/boss_boar.js';
import { Queen } from './actors/boss_queen.js';
import { Giant } from './actors/boss_giant.js';
import { Guard, Cans } from './actors/guard.js';
import { GreyWing } from './actors/boss_wing.js';
import { Twins } from './actors/boss_twins.js';
import { FinalBoss } from './actors/boss_final.js';
import { drawDark } from './world/light.js';
import { BAYER } from './world/bayer.js';
import { LAMP_R } from './items/lamp.js';
import { Pickup, Chest, Pot, Block, Sign, Survey, Npc, Ware, Rack, Decor, Well, DoorVine, InkSwitch, Gate, WoodBlock, Plate, Lever, MiraSign, SmudgeSign, CopyMap, Papers, MiraNote, FloorPlate, Leg, BaseStone, Fortress, Registry, Hatch } from './actors/objects.js';
import { overlap, moveBox, collides } from './actors/entity.js';
import { Dialog } from './story/dialog.js';
import { EVENTS, TALK, ITEM_INFO } from './story/events.js';
import { drawTop, memoData, loadMemos, toast as topToast, resetViewFloor, clearAllMemos, memoSnapshot, addInkMark, judgeFake, clearFake, fakeSnapshot, fakeKeyLine, FAKE } from './map/topscreen.js';
import { ITEM, HERO, TILE } from './gfx/sprites.js';

const OY = 16; // 방이 그려지는 아래 화면 y 시작 (위 16px = 상태 표시줄)
const CRED_SLIDES = [
  { text: '안개가 걷힌 아침.\n섬 지도 이름 칸에\n처음으로 이름이 적혔다.' },
  { text: '측량국 함대는 돌아갔다.\n봉인된 등기함은\n아무도 고칠 수 없으니까.' },
  { text: '미라네 배는 풀려났다.\n미라는 섬에 남아\n필사방을 다시 열었다.' },
  { text: '선생님은 마을에 머물며\n아이들에게 측량을\n가르치기 시작했다.' },
  { chart: true, text: '얼마 뒤 대륙에서 새로 찍은\n바다 지도에서 빈칸이 사라졌다.' },
  { chart: true, drop: true, text: '…섬 모서리, 작은 먹 방울\n하나가 깜빡였다.' },
  { end: true },
];
const CRED_LEN = 6 * 6 + 2;

function newInv() {
  return { hp: 6, maxHp: 6, ink: 0, sword: false, rope: false, slots: { b: null, c: null }, keys: {}, bigkeys: {}, maps: {}, pieces: 0, westMap: false, potion: 0, vine: 0, lamp: false, inkcmd: false, scale: 0, eraser: false, wood: 0 };
}

export class Game {
  constructor() {
    this.mode = 'title';
    this.t = 0;
    this.flags = {};
    this.inv = newInv();
    this.ents = []; this.barriers = []; this.doors = []; this.zones = [];
    this.dialog = new Dialog();
    this.busy = false; this.scripts = 0;
    this.fade = 0; this.trans = null; this.shakeT = 0; this.shakeA = 0;
    this.titleSel = 0; this.menu = null; this.banner = null; this.bossBar = null;
    this.timers = [];
    this.room = null; this.player = null; this.ink = null;
    this.entry = null;
    this.titleT = 0;
    this.scene = null; this.boss = null;
  }

  // ================== 흐름 ==================
  newGame() {
    clearSave(); clearAllMemos();
    this.flags = {}; this.inv = newInv();
    this.mode = 'play';
    this.player = new Player(128, 120);
    this.ink = new Ink(128, 120); this.ink.hidden = true;
    this.enterRoom('pro:workshop', 200, 150);
    this.event('intro');
  }
  continueGame() {
    const s = loadSave();
    if (!s) return this.newGame();
    this.trans = null; this.fadeTo = null; this.fade = 0; this.menu = null; this.scene = null; this.banner = null;
    this.flags = s.flags; this.inv = Object.assign(newInv(), s.inv);
    loadMemos(s.memos);
    this.mode = 'play';
    this.player = new Player(s.x, s.y);
    this.ink = new Ink(s.x, s.y); this.ink.hidden = !this.flags.has_ink;
    this.inv.hp = Math.max(this.inv.hp, 6);
    this.enterRoom(s.room, s.x, s.y);
  }
  save() {
    if (this.mode !== 'play' || !this.room || this.room.area === 'pro' || this.room.area === 'scene') return;
    const e = this.entry || { room: this.room.id, x: this.player.x, y: this.player.y };
    writeSave({ flags: this.flags, inv: this.inv, room: e.room, x: e.x, y: e.y, memos: memoData() });
  }

  // ================== 방 ==================
  enterRoom(id, x, y) {
    this.room = new Room(id, this.flags);
    this.player.x = x; this.player.y = y;
    this.player.rope = null; this.player.ropeLock = false; this.player.pulled = false;
    this.entry = { room: id, x, y };
    this.topPage = null;
    this.flags['visit_' + id] = true;
    if (this.room.area === 'in' || this.room.area === 'pro') { /* 실내는 바깥 화면을 지도에 표시 */ }
    resetViewFloor();
    this.spawnRoom();
    if (this.ink) { this.ink.reset(); if (!this.ink.hidden) { this.ink.x = x; this.ink.y = y - 4; } }
    const music = this.room.def.boss && !this.flags['boss_' + this.room.area] ? 'tension' : this.room.music;
    playMusic(music);
    this.save();
    this.onEnter();
  }

  spawnRoom() {
    const r = this.room, d = r.def;
    this.leverBusy = false; this.graceT = 1.5; this.penTiles = []; this.penMode = null; this.windT = 0; this.leg = null; this.crumbles = new Map();
    this.ents = []; this.barriers = []; this.doors = []; this.zones = []; this.bossBar = null; this.fogLevel = 0; this.barrierSaid = false; this.torchSeq = []; this.torchResetting = false;
    clearFx('room');
    const at = (tx, ty) => [tx * 16 + 8, ty * 16 + 15];
    for (const o of d.objs || []) {
      if ((o.unless && this.flags[o.unless]) || (o.if && !this.flags[o.if])) continue;
      const [x, y] = o.tx !== undefined ? at(o.tx, o.ty) : [o.x, o.y];
      switch (o.t) {
        case 'npc': { const n = new Npc(x, y, o.id); if (o.wide) n.hw = o.wide; this.ents.push(n); break; }
        case 'sign': this.ents.push(new Sign(x, y, o.text)); break;
        case 'faint': this.ents.push(new Sign(x, y, o.text, 'faint')); break;
        case 'house': this.ents.push(Object.assign(new Decor(o.tx * 16, o.ty * 16 + 4, 'house-' + o.img), { layer: -1 })); break;
        case 'tower': this.ents.push(Object.assign(new Decor(o.x, o.y, 'tower'), { layer: -1 })); break;
        case 'boat': this.ents.push(new Decor(o.x, o.y, 'boat')); break;
        case 'flag': this.ents.push(Object.assign(new Decor(o.x, o.y, 'flag'), { layer: -1 })); break;
        case 'door': this.doors.push(o); break;
        case 'chest': { const c = new Chest(x, y, o.id, o.item); c.init(this); this.ents.push(c); break; }
        case 'hiddenchest': { const c = new Chest(x, y, o.id, o.item, { hidden: true }); c.noClear = true; c.blind = !!o.blind; c.sw = o.sw; c.init(this); this.ents.push(c); break; }
        case 'keypick': if (!this.flags['got_' + o.id]) this.ents.push(new Pickup(x, y, 'key', { id: o.id })); break;
        case 'inkswitch': { const sw = new InkSwitch(x, y, o.id, o.on); sw.init(this); this.ents.push(sw); break; }
        case 'gate': { const g = new Gate(o.x, o.y, o.flag); g.init(this); if (!g.dead) this.ents.push(g); break; }
        case 'archive': this.ents.push(Object.assign(new Decor(o.x, o.y, 'archive'), { layer: -1 })); break;
        case 'lampwrite': this.ents.push(new Sign(x, y, o.text, 'lampwrite', o.dim)); break;
        case 'faint': this.ents.push(new Sign(x, y, o.text, 'faint')); break;
        case 'plate': this.ents.push(new Plate(x, y, o.idx, o.printed)); break;
        case 'lever': { const lv = new Lever(x, y, o.idx); if (d.leverPuzzle && this.flags[d.leverPuzzle.flag] && lv.idx === d.leverPuzzle.answer) lv.down = true; this.ents.push(lv); break; }
        case 'mirasign': this.ents.push(new MiraSign(x, y)); break;
        case 'presshouse': this.ents.push(Object.assign(new Decor(o.x, o.y, 'presshouse'), { layer: -1 })); break;
        case 'lighthouse': this.ents.push(Object.assign(new Decor(o.x, o.y, 'lighthouse'), { layer: -1 })); break;
        case 'tent': case 'tentbig': this.ents.push(Object.assign(new Decor(o.x, o.y, o.t), { layer: -1 })); break;
        case 'guard': this.ents.push(new Guard(x, y, o)); break;
        case 'fplate': this.ents.push(new FloorPlate(x, y, o.group)); break;
        case 'baseline': this.ents.push(new BaseStone(x, y)); break;
        case 'fortress': this.ents.push(new Fortress(o.x, o.y)); break;
        case 'registry': this.ents.push(new Registry(x, y)); break;
        case 'cans': this.ents.push(new Cans(x, y)); break;
        case 'smudge': this.ents.push(new SmudgeSign(x, y, o.text)); break;
        case 'copymap': this.ents.push(new CopyMap(x, y)); break;
        case 'papers': this.ents.push(new Papers(x, y)); break;
        case 'mironote': this.ents.push(new MiraNote(x, y)); break;
        case 'clearchest': { const c = new Chest(x, y, o.id, o.item, { hidden: true }); c.init(this); this.ents.push(c); break; }
        case 'trapchest': { const c = new Chest(x, y, o.id, null, { trap: true }); c.init(this); if (!c.opened) this.ents.push(c); break; }
        case 'piece': if (!this.flags['got_' + o.id]) this.ents.push(new Pickup(x, y, 'piece', { id: o.id })); break;
        case 'well': this.ents.push(new Well(x, y)); break;
        case 'enemy': if (!(o.flag && this.flags[o.flag])) { const E = ENEMY_KINDS[o.k]; const e = new E(x, y); if (o.flag) e.flag = o.flag; this.placeFree(e); this.ents.push(e); } break;
        case 'event': this.zones.push(o); break;
        case 'barrier': this.barriers.push([o.x, o.y, o.x + o.w, o.y + o.h]); break;
        case 'fog': this.fogLevel = o.level ?? 0.55; break;
        case 'survey': this.ents.push(new Survey(x, y)); break;
        case 'ware': this.ents.push(new Ware(x, y, o)); break;
        case 'rack': this.ents.push(new Rack(x, y - 12)); break;
        case 'doorvine': if (!this.flags[o.flag] && !this.flags['bossdoor_' + r.area]) this.ents.push(new DoorVine(o.x, o.y, o.flag)); break;
      }
    }
    for (const m of r.markers) {
      const [x, y] = at(m.tx, m.ty);
      if (m.ch === 'o') this.ents.push(new Pot(x, y));
      if (m.ch === 'B') this.ents.push(new Block(x, y + 1));
      if (m.ch === 'Z' && !Object.keys(this.flags).some(k => k.startsWith(`fill_${this.room.id}_`))) this.ents.push(new WoodBlock(x, y + 1));
    }
    this.boss = null;
    if (d.boss && !this.flags['boss_' + r.area]) {
      this.boss = d.boss === 'boar' ? new Boar(128, 96) : d.boss === 'queen' ? new Queen(128, 70) : d.boss === 'wing' ? new GreyWing(128, 70) : d.boss === 'twins' ? new Twins() : d.boss === 'final' ? new FinalBoss() : new Giant(128, 80);
      this.ents.push(this.boss);
    }
    if (d.rewards && this.flags['boss_' + r.area]) this.spawnRewards(false, true);
    if (this.secretOpen()) this.spawnHatch(false);
  }

  /** 보스 보상 놓기 (이미 주운 것은 빼고). withChest: 상자도 함께 */
  /** 선생님의 뒷길: 던전 1~5 보스 방, 보스를 깬 뒤 (등대는 선생님 이야기가 끝난 뒤) */
  secretOpen() {
    const r = this.room;
    if (!r.def.boss || !/^d[1-5]$/.test(r.area) || !this.flags['boss_' + r.area]) return false;
    return r.area !== 'd4' || !!this.flags.act2_done;
  }
  spawnHatch(pop) {
    const r = this.room, d = DUNGEONS[r.area];
    const ent = Object.values(d.rooms).find(x => x.doors && x.doors.s === 'exit' && x.exit);
    if (!ent || this.ents.some(e => e instanceof Hatch)) return null;
    const [tx, ty] = r.def.secret || [11, 7];
    const h = new Hatch(tx * 16 + 8, ty * 16 + 8, ent.exit);
    if (pop) h.pop = 0.5;
    this.ents.push(h); return h;
  }
  /** 보스 쓰러뜨린 장면 끝에 부름: 잉크가 G 표시를 문지르면 뒷길이 드러남 */
  async revealSecret(S) {
    if (!this.secretOpen()) return;
    const h = this.spawnHatch(true); if (!h) return;
    sfx('slam'); this.shake(0.3, 1); this.debris(h.x, h.y, [2, 1], 8);
    const first = !this.flags.secret_seen;
    this.flags.secret_seen = true;
    if (first) {
      this.ink.setEmote('!', 1.6);
      await S.say(null, '잉크가 바닥의 "G" 표시를 문지르자\n돌판이 열리며 아래로 계단이 드러났다.');
      await S.say(null, '선생님이 파 둔 뒷길이다.\n(밟으면 던전 입구 밖으로 나간다)');
    } else this.toast('바닥에 선생님의 뒷길이 열렸다.');
  }

  spawnRewards(pop, withChest) {
    for (const rw of this.room.def.rewards || []) {
      if (rw.kind && !this.flags['got_' + rw.id]) this.ents.push(new Pickup(rw.x, rw.y, rw.kind, { id: rw.id, pop }));
      if (rw.chest && withChest) { const c = new Chest(rw.x, rw.y, rw.chest, rw.item); c.init(this); this.ents.push(c); }
    }
  }

  /** 막힌 자리에 생긴 것을 가장 가까운 빈 칸으로 옮김 (나무에 박히는 일 방지) */
  placeFree(e) {
    const opts = e.moveOpts || {};
    const free = (x, y) => !this.room.blocked(x - e.hw, y - e.hh, x + e.hw, y, opts);
    if (free(e.x, e.y)) return;
    for (let rad = 1; rad <= 6; rad++) for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== rad) continue;
      const x = e.x + dx * 16, y = e.y + dy * 16;
      if (free(x, y)) { e.x = x; e.y = y; console.warn('spawn moved', this.room.id, e.constructor.name); return; }
    }
  }

  onEnter() {
    // 방에 들어올 때 장면은 하나만 (두 장면이 한꺼번에 대사창을 쓰면 멈춤)
    const r = this.room, f = this.flags;
    if (r.id === 'd1:0:0,1') f.d1_b1 = true;
    const ev =
      r.def.boss && !f['boss_' + r.area] ? 'boss_intro'
      : r.id === 'ow:4,7' && f.arrived && !f.met_kid ? 'arrive_kid'
      : r.area === 'd1' && !f.d1_first ? 'd1_first'
      : r.id === 'd1:0:0,1' && !f.b1_seen ? 'b1_landed'
      : r.area === 'd2' && !f.d2_first ? 'd2_first'
      : r.id === 'd2:1:0,2' && !f.d2_dark_seen ? 'd2_dark'
      : r.id === 'd2:1:1,0' && !this.inv.lamp && !f.d2_bridge_seen ? 'd2_bridge_dark'
      : r.area === 'ow' && f.boss_d2 && !f.act1_done && !f.act1_rub && this.inv.westMap ? 'act1_rub'
      : f.act1_done && !f.rain_seen && ['ow:3,6', 'ow:4,6', 'ow:4,7', 'ow:3,7'].includes(r.id) ? 'rain_start'
      : r.area === 'd3' && !f.d3_first ? 'd3_first'
      : r.id === 'd4:3:1,-1' && f.boss_d4 && !f.act2_done ? 'grey_again'
      : r.area === 'd4' && !f.d4_first ? 'd4_first'
      : r.def.fogCycle && r.area === 'd4' && !f.d4_fog_seen ? 'd4_fog'
      : r.area === 'd5' && !f.d5_first ? 'd5_first'
      : r.def.chase && f.boss_d6 && !f.race_done ? 'chase_start'
      : r.area === 'd6' && !f.d6_first ? 'd6_first'
      : r.id === 'ow:4,2' && !f.summit_seen ? 'summit_first'
      : r.id === 'ow:5,2' && f.fake_done && !f.army_gone_seen ? 'army_gone'
      : r.id === 'ow:1,1' && !f.north_coast_seen ? 'north_coast'
      : r.id === 'ow:2,1' && !f.camp_first ? 'camp_first'
      : r.id === 'ow:4,1' && f.camp_escaped && !f.met_haro ? 'haro_meet'
      : r.id === 'in:mira' && f.camp_done && !f.mira_gone_seen ? 'mira_gone'
      : null;
    if (ev) this.event(ev);
  }

  // ================== 갱신 ==================
  update(dt) {
    this.t += dt;
    input.poll();
    for (const tm of this.timers) tm.t -= dt;
    const due = this.timers.filter(tm => tm.t <= 0);
    this.timers = this.timers.filter(tm => tm.t > 0);
    due.forEach(tm => tm.f());
    if (this.shakeT > 0) this.shakeT -= dt;
    if (this.graceT > 0 && !this.busy && !this.trans && !this.fadeTo) this.graceT -= dt;
    if (this.banner) { this.banner.t -= dt; if (this.banner.t <= 0) this.banner = null; }

    if (this.mode === 'title') return this.updateTitle(dt);
    if (this.mode === 'credits') return this.updateCredits(dt);
    if (this.mode === 'gameover') return this.updateGameOver(dt);
    updateFx(dt);
    if (this.fadeTo) {
      const f = this.fadeTo;
      f.t += dt;
      this.fade = f.dir > 0 ? Math.min(3, f.t / f.dur * 3) : Math.max(0, 3 - f.t / f.dur * 3);
      if (f.t >= f.dur) { this.fadeTo = null; f.done(); }
      return;
    }
    if (this.trans) return this.updateTrans(dt);
    if (this.menu) return this.updateMenu(dt);
    if (this.dialog.active) { this.dialog.update(dt); }
    else if (!this.busy && !this.penMode && input.pressed('start') && this.inv.sword) { this.openMenu(); return; }   // 펜을 든 동안 메뉴키는 펜을 닫음
    if (this.scene) { this.scene.t += dt; return; }

    // 가짜 길 그리기 (3막): 위 화면에 그리고 Z로 넘김
    if (this.fakeMode && !this.dialog.active) { this.updateFake(dt); return; }
    // 잉크 펜: 위 화면에 직선을 긋는 동안은 멈춤 (보스 방에서는 느려짐)
    if (this.penMode) {
      this.updatePen(dt);
      if (!this.penMode || !this.penMode.slow) return;
      dt *= 0.25;
    }
    this.updateFog(dt);
    const p = this.player;
    if (!this.penMode) p.update(this, dt);
    this.updateWind(dt);
    this.updateCrumble(dt);
    if (this.ink) this.ink.update(this, dt);
    // 대화·장면 중에는 일반 적과 날아오는 것을 멈춤 (끝나자마자 맞지 않게). 보스·장면 인물은 그대로
    const hush = this.busy || this.dialog.active;
    if (hush) this.sceneGrace = 0.8;
    else if (this.sceneGrace > 0) this.sceneGrace -= dt;
    for (const e of this.ents) if (!e.dead && !(hush && (e.enemy || e.projectile) && !e.scripted)) e.update(this, dt);
    this.ents = this.ents.filter(e => !e.dead);
    if (this.ink && this.room.def.camp && !this.ink.scripted) {   // 측량국 사람 가까이에서는 떪
      const p2 = this.player;
      this.ink.fear = this.ents.some(e => e.guard && Math.hypot(e.x - p2.x, e.y - p2.y) < 96);
    } else if (this.ink && this.inkCampFear) this.ink.fear = false;
    this.inkCampFear = !!(this.room.def.camp);
    if (this.mode !== 'play') return;

    if (!this.busy && !this.dialog.active) this.checkTouches();
    if (!this.busy && this.barriers.length && !this.barrierSaid) {
      const pr = p.rect(), near = [pr[0] - 2, pr[1], pr[2] + 2, pr[3]];
      if (this.barriers.some(b => overlap(near, b))) { this.barrierSaid = true; this.say(null, '더 들어가면 길을 잃을 것 같다.'); }
    }
    this.checkTiles();
    this.checkEdges();
  }

  checkTouches() {
    const p = this.player, pr = p.rect();
    if (p.fall > 0 || p.getItem) return;
    for (const e of this.ents) {
      if (e.dead || !e.touchDamage) continue;
      if (this.sceneGrace > 0 && (e.enemy || e.projectile)) continue;   // 장면이 끝난 직후 잠깐은 일반 적에게 안 다침
      const dmg = e.touchDamage();
      if (!dmg) continue;
      const er = e.rect();
      const shrink = [er[0] + 2, er[1] + 2, er[2] - 2, er[3] - 1];
      if (overlap(pr, shrink)) { if (p.hurt(this, dmg, e.x, e.cy())) { if (e.projectile) e.dead = true; } }
    }
    for (const z of this.zones) {
      if (this.flags['zone_' + z.id]) continue;
      if (overlap(pr, [z.x, z.y, z.x + z.w, z.y + z.h])) { this.flags['zone_' + z.id] = true; this.event(z.id); }
    }
  }

  checkTiles() {
    const p = this.player;
    if (this.busy || p.fall > 0 || p.pulled) return;
    const tx = Math.floor(p.x / 16), ty = Math.floor((p.y - 3) / 16);
    const ch = this.room.tile(tx, ty);
    if (this.room.info(tx, ty) && this.room.info(tx, ty).door) {
      const d = this.doors.find(o => o.tx === tx && o.ty === ty);
      if (d) {
        if (d.event && !this.flags['ev_' + d.event]) { this.flags['ev_' + d.event] = true; this.event(d.event, d); return; }
        this.warpTo(d.to, d.ax, d.ay);
      }
    }
    if (ch === 'E' && input.down('down')) {
      const ex = this.room.def.exit;
      if (ex.to === 'scene:boat') this.event('leave_workshop');
      else this.warpTo(ex.to, ex.x, ex.y);
    }
    // 계단을 탄 뒤 방향키를 계속 누르고 있으면 도착한 층의 계단을 바로 다시 타던 것 방지: 손을 한 번 떼야 다시 탐
    if (this.stairLock && !['up', 'down', 'left', 'right'].some(k => input.down(k))) this.stairLock = false;
    if ((ch === 'U' || ch === 'V') && !p.onStairs && !this.stairLock) {
      const st = this.room.def.stairs || {};
      const to = ch === 'U' ? st.up : st.down;
      if (to) {
        sfx('stairs'); this.stairLock = true;
        const target = new Room(`${this.room.area}:${to}`, this.flags);
        let ax = 128, ay = 100;
        for (let r2 = 0; r2 < 11; r2++) for (let c2 = 0; c2 < 16; c2++) if (target.tile(c2, r2) === (ch === 'U' ? 'V' : 'U')) {
          // 계단 옆 빈 칸에 내려놓기 (아래 → 위 → 왼쪽 → 오른쪽)
          for (const [ox2, oy2] of [[0, 1], [0, -1], [-1, 0], [1, 0]]) {
            const inf = target.info(c2 + ox2, r2 + oy2);
            if (inf && !inf.solid && !inf.pit && !inf.stairs) { ax = (c2 + ox2) * 16 + 8; ay = (r2 + oy2) * 16 + 14; break; }
          }
        }
        this.warpTo(`${this.room.area}:${to}`, ax, ay);
      }
    }
    p.onStairs = ch === 'U' || ch === 'V';
  }

  checkEdges() {
    const p = this.player;
    if (this.busy || p.fall > 0) return;
    let dir = null;
    if (p.x < 2) dir = 'w'; else if (p.x > RW - 2) dir = 'e'; else if (p.y - p.hh < 1) dir = 'n'; else if (p.y > RH - 1) dir = 's';
    if (!dir) return;
    const r = this.room;
    if (r.dungeon && dir === 's' && r.def.doors.s === 'exit') { const ex = r.def.exit; this.warpTo(ex.to, ex.x, ex.y); return; }
    const ee = r.def.edgeExits && r.def.edgeExits[dir];
    if (ee && (!r.doors[dir] || r.doors[dir].open)) { this.warpTo(ee.to, ee.x, ee.y); return; }
    const nid = neighborId(r, dir);
    if (!nid) { p.x = Math.max(2, Math.min(RW - 2, p.x)); p.y = Math.max(p.hh + 1, Math.min(RH - 1, p.y)); return; }
    this.startScroll(dir, nid);
  }

  startScroll(dir, nid) {
    const p = this.player;
    const to = new Room(nid, this.flags);
    const np = { x: p.x, y: p.y };
    // 던전은 문 칸(가장자리 한 칸) 안쪽에 내려놓아야 닫히는 문에 끼지 않음
    const inset = to.dungeon ? 18 : 0;
    if (dir === 'w') np.x = RW - 8 - inset; if (dir === 'e') np.x = 8 + inset;
    if (dir === 'n') np.y = RH - 4 - inset; if (dir === 's') np.y = p.hh + 6 + inset;
    // 내려설 자리가 막혀 있으면 가장자리를 따라 가까운 빈 곳으로 (나무·말뚝에 끼지 않게)
    const free = (x, y) => !to.blocked(x - p.hw, y - p.hh, x + p.hw, y, { offEdge: true });
    if (!free(np.x, np.y)) {
      const along = dir === 'n' || dir === 's' ? 'x' : 'y';
      let found = false;
      for (let k = 1; k <= 48 && !found; k++) for (const sg of [-1, 1]) {
        const c = { x: np.x, y: np.y }; c[along] += sg * k;
        if (free(c.x, c.y)) { np.x = c.x; np.y = c.y; found = true; break; }
      }
      if (!found) { p.x = Math.max(2, Math.min(RW - 2, p.x)); p.y = Math.max(p.hh + 1, Math.min(RH - 1, p.y)); return; }
    }
    this.trans = { dir, from: this.room, to, t: 0, dur: 0.55, p0: { x: p.x, y: p.y }, p1: np };
    p.rope = null; p.ropeLock = false;
    this.ents = this.ents.filter(e => e instanceof Decor);
    clearFx('room');
  }
  updateTrans(dt) {
    const tr = this.trans;
    tr.t += dt;
    const p = this.player;
    p.moving = true; p.walkT += dt;
    if (tr.t >= tr.dur) {
      this.trans = null;
      this.enterRoom(tr.to.id, tr.p1.x, tr.p1.y);
      if (this.room.dungeon) this.closeShutters();
    }
  }
  closeShutters() {
    const r = this.room;
    const shut = Object.values(r.doors).filter(d => d.type === 'shut' && !d.open);
    if (shut.length) sfx('door');
  }

  warpTo(id, x, y, opts = {}) {
    if (this.fadeTo) return;
    this.busy = true;
    this.fadeTo = { t: 0, dur: 0.25, dir: 1, done: () => {
      this.enterRoom(id, x, y);
      this.player.dir = opts.dir || this.player.dir;
      this.fadeTo = { t: 0, dur: 0.25, dir: -1, done: () => { if (!this.scripts) this.busy = false; } };
    } };
  }

  // ================== 상호작용 ==================
  tryInteract() {
    const p = this.player;
    const [fx, fy] = p.frontPoint(9);
    for (const e of this.ents) {
      if (e.dead || !e.interact) continue;
      const r = e.rect();
      if (fx > r[0] - 3 && fx < r[2] + 3 && fy > r[1] - 4 && fy < r[3] + 6) { if (e.interact(this)) return true; }
    }
    // 계산대·탁자 너머의 사람: 바로 앞 칸이 막혀 있으면 한 칸 더 멀리까지
    const [gx, gy] = p.frontPoint(25), [mx, my] = p.frontPoint(15), mid = this.room.info(Math.floor(mx / 16), Math.floor(my / 16));
    if (mid && mid.solid) for (const e of this.ents) {
      if (e.dead || !(e instanceof Npc)) continue;
      const r = e.rect();
      if (gx > r[0] - 3 && gx < r[2] + 3 && gy > r[1] - 4 && gy < r[3] + 6) { if (e.interact(this)) return true; }
    }
    // 잠긴 문
    const tx = Math.floor(fx / 16), ty = Math.floor(fy / 16);
    const door = this.room.closedDoorAt(tx, ty);
    if (door) return this.tryDoor(door);
    return false;
  }
  tryDoor(door) {
    const area = this.room.area;
    if (door.type === 'locked') {
      if ((this.inv.keys[area] || 0) > 0) { this.inv.keys[area]--; this.flags[`lock_${area}_${door.lid}`] = true; door.open = true; sfx('unlock'); this.room.cache = null; return true; }
      this.say(null, '잠겨 있다. 작은 열쇠가 필요하다.'); return true;
    }
    if (door.type === 'boss') {
      const vine = this.ents.find(e => e.doorVine && !e.dead);
      if (vine) return vine.interact(this);
      if (this.inv.bigkeys[area]) { this.flags['bossdoor_' + area] = true; door.open = true; sfx('unlock'); sfx('door'); return true; }
      this.say(null, '커다란 자물쇠가 걸려 있다.\n큰 열쇠가 있어야 열릴 것 같다.'); return true;
    }
    if (door.type === 'shut') { this.say(null, '쇠창살이 내려와 있다.'); return true; }
    return false;
  }

  cutBush(tx, ty) {
    this.room.setTile(tx, ty, this.room.dungeon ? '_' : '.');
    sfx('bush');
    this.debris(tx * 16 + 8, ty * 16 + 8, [2, 1, 3], 7);
    this.drop(tx * 16 + 8, ty * 16 + 15, 'bush');
  }

  // ================== 생성·효과 ==================
  spawn(e) { this.ents.push(e); return e; }
  poof(x, y, big = false) { spawnFx('poof', x, y + 4, { light: 0.3, life: big ? 1.2 : 0.8 }); }
  hitSpark(x, y) { spawnFx('hitFlash', x, y, { light: 0.4 }); }
  secret(x, y) { playJingle('secret'); spawnFx('collectBurst', x, y + 6, { light: 0.3 }); }
  debris(x, y, shades, n = 6) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 30 + Math.random() * 60;
      this.ents.push(new Bit(x, y, Math.cos(a) * s, Math.sin(a) * s - 40, shades[i % shades.length]));
    }
  }
  bossDying() { stopMusic(0.8); }
  endTug(won) {
    const p = this.player;
    if (p.rope) p.rope.phase = 'back';
    if (!won) { p.kb = 0.12; const [dx, dy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[p.dir]; p.kvx = dx * 160; p.kvy = dy * 160; this.shake(0.2, 2); }
  }
  shake(t, a) { this.shakeT = Math.max(this.shakeT, t); this.shakeA = a; }

  // ---------- 잉크 발판 · 등불 ----------
  switchOn(sw) {
    if (sw.on === 'drain') {
      // 물이 빠짐: 이 방과 같은 수문을 쓰는 방들
      this.shake(0.8, 1); sfx('drain');
      const r = this.room;
      for (let y = 0; y < 11; y++) for (let x = 0; x < 16; x++) if (r.tile(x, y) === 'w') r.setTile(x, y, r.dungeon ? '_' : '.');
      this.timers.push({ t: 0.9, f: () => this.say(null, '어딘가에서 물이 빠지는 소리가 난다.\n쿠르르르…') });
    }
    if (sw.on === 'gate') { this.timers.push({ t: 0.3, f: () => sfx('door') }); }
    if (sw.on === 'reveal') { for (const c of this.ents) if (c instanceof Chest && c.sw === sw.id && c.hidden) this.timers.push({ t: 0.6, f: () => c.reveal(this) }); }
  }
  lightTorch(tx, ty) {
    const r = this.room, tp = r.def.torchPuzzle;
    r.setTile(tx, ty, 't'); sfx('fire');
    spawnFx('collectBurst', tx * 16 + 8, ty * 16 + OY - 2, { light: 0.4 });
    if (!tp || this.flags[tp.flag] || this.torchResetting) return;
    // 순서 맞추기
    this.torchSeq = this.torchSeq || [];
    this.torchSeq.push([tx, ty]);
    const i = this.torchSeq.length - 1, want = tp.order[i];
    if (want[0] !== tx || want[1] !== ty) {
      this.torchSeq = []; this.torchResetting = true;
      this.timers.push({ t: 0.5, f: () => { for (const [c, rr] of tp.torches) r.setTile(c, rr, 'u'); this.torchSeq = []; this.torchResetting = false; sfx('gust'); this.toast('불이 한꺼번에 꺼졌다. 순서가 틀린 것 같다.'); } });
      return;
    }
    if (this.torchSeq.length === tp.order.length) {
      this.torchSeq = []; this.flags[tp.flag] = true;
      const c = this.ents.find(e => e instanceof Chest && e.hidden && e.blind);
      this.timers.push({ t: 0.5, f: () => { if (c) c.reveal(this); } });
    }
  }
  burnWeb(tx, ty) {
    const r = this.room;
    r.setTile(tx, ty, r.dungeon || r.area === 'in' ? '_' : '.'); this.flags[`web_${r.id}_${tx}_${ty}`] = true;
    sfx('burn'); this.debris(tx * 16 + 8, ty * 16 + 8, [3, 2], 8);
    spawnFx('poof', tx * 16 + 8, ty * 16 + OY + 4, { light: 0.6, life: 0.6 });
  }
  // ---------- 지우개 · 레버 ----------
  eraseWall(tx, ty, inf) {
    const r = this.room, f = this.flags, p = this.player;
    if (inf.pen) { this.penRemove(tx, ty); sfx('erase'); return; }
    if (inf.cont) {   // 대륙 먹: 번지기만 하고 안 지워짐
      sfx('erase'); this.debris(tx * 16 + 8, ty * 16 + 8, [1], 4);
      if (this.ink && !this.ink.hidden) this.ink.setEmote('?', 1);
      if (!f.cont_said) { f.cont_said = true; this.toast('대륙 먹이라 번지기만 한다.'); }
      return;
    }
    if (inf.support) {
      // 들보를 받친 기둥: 처음엔 잉크가 막아섬
      if (!f.ink_beam_block && this.ink && !this.ink.hidden) {
        f.ink_beam_block = true;
        this.run(async S => {
          const ink = this.ink; ink.scripted = true;
          await S.walk(ink, tx * 16 + 8, ty * 16 + 30, 120);
          ink.setEmote('…', 2.2); sfx('ink_squeak');
          await S.say(null, '잉크가 기둥 앞을 막아섰다.\n…이 기둥 위에 굵은 들보가 얹혀 있다.');
          await S.walk(ink, p.x - 12, p.y - 2, 100); ink.scripted = false;
        });
        return;
      }
      // 그래도 지우면 들보가 내려앉음 (다치고, 기둥 자리는 도로 막힘)
      sfx('collapse'); this.shake(0.6, 3); this.debris(tx * 16 + 8, ty * 16 + 2, [1, 2], 14);
      p.hurt(this, 2, tx * 16 + 8, ty * 16 + 8);
      this.toast('들보가 내려앉았다! 길은 그대로 막혔다.');
      return;
    }
    // 곶 길 먹 벽: 캠프 일을 끝내고 미라 쪽지를 보기 전에는 잉크가 막아섬 (2막 순서 건너뛰기 방지)
    if (r.id === 'ow:7,5' && !f.mira_note_done) {
      sfx('ink_squeak');
      if (!f.ink_cape_block && this.ink && !this.ink.hidden) {
        f.ink_cape_block = true;
        this.run(async S => {
          const ink = this.ink; ink.scripted = true;
          await S.walk(ink, tx * 16 + 8, ty * 16 + 30, 120);
          ink.setEmote('…', 2.2);
          await S.say(null, '잉크가 벽 앞을 막아섰다.\n고개를 서쪽으로 돌린다.');
          await S.say(null, '…먼저 들를 곳이 있다는 듯하다.\n붉은 절벽 위 오솔길 너머일까.');
          await S.walk(ink, p.x - 12, p.y - 2, 100); ink.scripted = false;
        });
      } else this.toast('잉크가 벽 앞을 막아선다.');
      return;
    }
    r.setTile(tx, ty, r.dungeon || r.area === 'in' ? '_' : '.');
    f[`erase_${r.id}_${tx}_${ty}`] = true;
    sfx('erase'); this.debris(tx * 16 + 8, ty * 16 + 8, [0, 1], 10);
    if (!f.erase_said) { f.erase_said = true; this.toast('먹 벽이 깨끗이 지워졌다.'); }
  }
  pullLever(lv) {
    const lp = this.room.def.leverPuzzle;
    if (!lp) return;
    if (this.flags[lp.flag]) { if (lv.idx !== lp.answer) this.timers.push({ t: 0.4, f: () => { lv.down = false; } }); return; }
    if (lv.idx === lp.answer) {
      this.flags[lp.flag] = true; sfx('unlock');
      const c = this.ents.find(e => e instanceof Chest && e.hidden && e.blind);
      this.timers.push({ t: 0.5, f: () => { if (c) c.reveal(this); } });
      for (const o of this.ents) if (o instanceof Lever && o !== lv) o.locked = true;
      return;
    }
    // 틀림: 레버가 되돌아가고 먹 슬라임이 쏟아짐 (되돌아가는 동안 다른 레버는 안 움직임)
    this.leverBusy = true;
    const roomId = this.room.id;
    this.timers.push({ t: 0.5, f: () => {
      this.leverBusy = false;
      if (this.room.id !== roomId) return;
      for (const o of this.ents) if (o instanceof Lever) o.down = false;
      sfx('error'); this.shake(0.3, 1);
      for (const [x, y] of [[40, 120], [216, 120]]) { const sl = new ENEMY_KINDS.slime(x, y); this.ents.push(sl); this.poof(x, y - 4); }
      this.toast('덜컹! 먹 슬라임이 쏟아졌다.');
      this.leverMiss = (this.leverMiss || 0) + 1;
      if (this.leverMiss === 1 && !this.flags.ink_plate_hint && this.ink && !this.ink.hidden) {
        this.flags.ink_plate_hint = true;
        addInkMark({ view: this.room.area + ':' + this.room.p.floor, kind: 'plate', x: 54, y: 34, idx: 4 - 1 });
        this.timers.push({ t: 0.8, f: () => { this.ink.setEmote('!', 1.5); sfx('scribble'); this.toast('잉크가 위 화면에 무언가를 찍었다.'); } });
      }
    } });
  }
  // ---------- 등대: 안개 주기, 바람 ----------
  updateFog(dt) {
    const d = this.room.def;
    if (!d.fogCycle) { this.fogThick = false; return; }
    this.fogT = (this.fogT || 0) + dt;
    const ph = this.fogT % 8, was = this.fogThick;
    this.fogThick = ph >= 4.5;
    this.fogLevel = this.fogThick ? 0.42 : 0.1;
    const ink = this.ink;
    if (ink && !ink.hidden && !this.busy) {
      if (this.fogThick && !was) { ink.setEmote('!', 0.8); sfx('gust'); }
      if (ph > 7.1 && ph - dt <= 7.1) ink.setEmote('sweat', 0.9);      // 곧 옅어짐
    }
  }
  updateWind(dt) {
    const w = this.room.def.wind;
    if (!w) { this.gust = 0; return; }
    this.windT += dt;
    const ph = this.windT % w.period;
    this.gust = ph < w.dur ? 1 : 0;
    if (ph >= w.period - 0.6 && ph - dt < w.period - 0.6) { sfx('pull'); if (this.ink && !this.ink.hidden) this.ink.setEmote('!', 0.6); }
    if (this.gust && ph - dt < 0) sfx('gust');
    if (this.gust && ph - dt <= 0.0001 && ph < dt * 1.5) sfx('gust');
    const p = this.player;
    if (!this.gust || this.busy || p.fall > 0) return;
    if (this.sheltered(p.x, p.y - 4)) return;
    moveBox(this, p, 0, 72 * dt, { offEdge: true });
  }
  /** 바람(위 창에서 아래로)을 막아 주는 것이 위쪽에 있나 */
  sheltered(x, y) {
    const tx = Math.floor(x / 16), ty = Math.floor(y / 16);
    for (let r = ty - 1; r >= 1; r--) { const inf = this.room.info(tx, r); if (inf && inf.solid) return true; }
    return !(this.room.def.windows || []).includes(tx);
  }

  // ---------- 가짜 길 ----------
  updateFake(dt) {
    const m = this.fakeMode;
    if (m.kx === undefined) { m.kx = FAKE.start[0]; m.ky = FAKE.start[1]; }
    if (input.pressed('b') || input.pressed('c')) { clearFake(); m.kx = FAKE.start[0]; m.ky = FAKE.start[1]; sfx('page'); input.eatAll(); return; }
    // 방향키로 붓 끝을 움직이며 긋기 (캠프 동그라미에서 시작)
    const vx = (input.down('right') ? 1 : 0) - (input.down('left') ? 1 : 0), vy = (input.down('down') ? 1 : 0) - (input.down('up') ? 1 : 0);
    if (vx || vy) {
      const sp = 34 * dt / (vx && vy ? Math.SQRT2 : 1);
      const nx = Math.max(2, Math.min(W - 3, m.kx + vx * sp)), ny = Math.max(2, Math.min(173, m.ky + vy * sp));
      fakeKeyLine(m.kx, m.ky, nx, ny); m.kx = nx; m.ky = ny;
    }
    if (!input.pressed('a')) return;
    input.eatAll();
    const r = judgeFake();
    if (r === 'ok') { sfx('unlock'); this.flags.fake_memo = fakeSnapshot(); const res = m.resolve; this.fakeMode = null; res(); return; }
    sfx('error');
    this.toast({ empty: '아직 아무것도 그리지 않았다.', start: '길은 캠프(동그라미)에서 시작해야 한다.', goal: '북쪽 수로까지 이어지지 않았다.', gate: '진짜 길(요새 성문) 가까이를 지난다!' }[r]);
    if (r === 'empty') return;    // 아무것도 안 그리고 Z만 누른 건 시도로 치지 않음 (연타로 넘어가지 않게)
    m.tries++;
    if (m.tries >= 3 && !m.guide) {
      m.guide = true;
      if (this.ink) this.ink.setEmote('!', 1.5);
      this.timers.push({ t: 1.2, f: () => this.toast('잉크가 연하게 길을 그려 주었다.') });
    }
  }

  // ---------- 기준점 동굴: 무너지는 바닥, 발판, 디바이더 ----------
  updateCrumble(dt) {
    const p = this.player, r = this.room;
    if (p.fall <= 0 && !this.busy) {
      for (const [ox, oy] of [[-4, -3], [4, -3], [-4, -1], [4, -1]]) {
        const tx = Math.floor((p.x + ox) / 16), ty = Math.floor((p.y + oy) / 16), k = tx + ',' + ty;
        if (r.tile(tx, ty) === 'z' && !this.crumbles.has(k)) { this.crumbles.set(k, 0.55); sfx('push'); }
      }
    }
    for (const [k, t] of this.crumbles) {
      if (t <= 0) continue;
      const nt = t - dt; this.crumbles.set(k, nt);
      if (nt <= 0) { const [tx, ty] = k.split(',').map(Number); if (r.tile(tx, ty) === 'z') { r.setTile(tx, ty, 'P'); this.debris(tx * 16 + 8, ty * 16 + 8, [1, 2], 6); } }
    }
  }
  platesDone(group) {
    if (this.flags[group]) return;
    this.flags[group] = true; sfx('unlock');
    for (const c of this.ents) if (c instanceof Chest && c.sw === group && c.hidden) this.timers.push({ t: 0.5, f: () => c.reveal(this) });
    this.toast('두 발판이 함께 눌렸다!');
  }
  useDivider() {
    if (!this.inv.divider) return;
    const p = this.player;
    if (!this.leg) {
      const inf = this.room.info(Math.floor(p.x / 16), Math.floor((p.y - 3) / 16));
      if (!inf || inf.pit || inf.crumble) { sfx('error'); this.toast('여기에는 다리를 꽂을 수 없다.'); return; }
      this.leg = this.spawn(new Leg(p.x, p.y)); sfx('hook');
      if (!this.flags.leg_said) { this.flags.leg_said = true; this.toast('다리를 꽂았다. 다시 누르면 돌아온다.'); }
      return;
    }
    const L = this.leg;
    // 꽂아 둔 자리가 그 사이 막혔으면(펜 벽, 옮겨 온 돌기둥) 못 돌아감
    if (collides(this, p, L.x, L.y, { ignore: o => o === L || o.pickup })) { sfx('error'); this.toast('다리 자리가 막혀서 돌아갈 수 없다.'); return; }
    this.leg = null; L.dead = true;
    this.poof(p.x, p.y - 4); sfx('stairs');
    p.x = L.x; p.y = L.y; p.rope = null; p.ropeLock = false; p.kb = 0; p.iframes = Math.max(p.iframes || 0, 0.3);
    if (this.ink && !this.ink.hidden) { this.ink.reset(); this.ink.x = p.x - 10; this.ink.y = p.y - 2; }
    this.poof(p.x, p.y - 4);
  }

  // ---------- 잉크 펜 ----------
  usePen() {
    if (!this.inv.pen || this.penMode) return;
    const p = this.player;
    this.penMode = { cx: Math.floor(p.x / 16), cy: Math.floor((p.y - 3) / 16), start: null, slow: !!this.room.def.boss };
    sfx('menu');
    if (!this.flags.pen_help) { this.flags.pen_help = true; this.toast('위 화면에 줄을 긋자. 방향키+Z로도 된다.'); }
  }
  penLeft() { return (this.inv.penMax || 5) - this.penTiles.length; }
  updatePen() {
    const m = this.penMode;
    if (input.pressed('b') || input.pressed('c') || input.pressed('start')) { this.penMode = null; input.eatAll(); sfx('select'); return; }
    for (const [k, dx, dy] of [['left', -1, 0], ['right', 1, 0], ['up', 0, -1], ['down', 0, 1]]) if (input.pressed(k)) { m.cx = Math.max(0, Math.min(15, m.cx + dx)); m.cy = Math.max(0, Math.min(10, m.cy + dy)); }
    if (input.pressed('a')) {
      input.eatAll();
      if (!m.start) { m.start = [m.cx, m.cy]; sfx('select'); }
      else this.penStroke(m.start[0], m.start[1], m.cx, m.cy);
    }
  }
  /** 펜으로 그은 칸들 (곧은 줄로 맞춤) */
  penLine(x0, y0, x1, y1) {
    const out = [];
    const horiz = Math.abs(x1 - x0) >= Math.abs(y1 - y0);
    const n = horiz ? Math.abs(x1 - x0) : Math.abs(y1 - y0), s = horiz ? Math.sign(x1 - x0) : Math.sign(y1 - y0);
    for (let k = 0; k <= n; k++) out.push(horiz ? [x0 + s * k, y0] : [x0, y0 + s * k]);
    return out;
  }
  penStroke(x0, y0, x1, y1) {
    const r = this.room, made = [];
    const occupied = (tx, ty) => {
      const box = [tx * 16, ty * 16, tx * 16 + 16, ty * 16 + 16];   // 칸 전체: 가장자리에 걸쳐 선 것도 막음 (벽 속에 갇힘 방지)
      if (overlap(box, this.player.rect())) return true;
      return this.ents.some(e => !e.dead && (e.solid || e.enemy || e instanceof Pickup || e instanceof Leg || e.interact) && !e.boss && overlap(box, e.rect()));
    };
    for (const [tx, ty] of this.penLine(x0, y0, x1, y1)) {
      if (made.length >= (this.inv.penMax || 5)) break;
      if (tx < 1 || ty < 1 || tx > 14 || ty > 9) continue;
      const ch = r.tile(tx, ty), inf = r.info(tx, ty);
      if (!inf || inf.pen || inf.door || inf.stairs || inf.exit || r.closedDoorAt(tx, ty)) continue;
      let nc = null;
      if (inf.pit || inf.water) nc = 'L';
      else if (!inf.solid && !occupied(tx, ty)) nc = 'M';
      if (!nc) continue;
      made.push({ tx, ty, orig: ch });
      r.setTile(tx, ty, nc);
    }
    this.penMode = null;
    if (!made.length) { sfx('error'); this.toast('거기에는 그을 수 없다.'); return; }
    this.penTiles.push(...made);
    while (this.penTiles.length > (this.inv.penMax || 5)) { const o = this.penTiles.shift(); this.penRevert(o); }
    sfx('scribble');
    if (this.ink && !this.ink.hidden) this.ink.setEmote('!', 0.7);
  }
  penRevert(o) { if (this.room.tile(o.tx, o.ty) === 'L' || this.room.tile(o.tx, o.ty) === 'M') { this.room.setTile(o.tx, o.ty, o.orig); this.debris(o.tx * 16 + 8, o.ty * 16 + 8, [0, 1], 4); } }
  penRemove(tx, ty) {
    const i = this.penTiles.findIndex(o => o.tx === tx && o.ty === ty);
    if (i >= 0) { this.penRevert(this.penTiles[i]); this.penTiles.splice(i, 1); }
  }
  penClear() { const n = this.penTiles.length; for (const o of this.penTiles) this.penRevert(o); this.penTiles = []; return n; }
  pushPlayer(dx, dy) { moveBox(this, this.player, dx, dy, { offEdge: true }); }

  /** 창병에게 들킴: 그 방 입구로 쫓겨남 */
  caughtBy(g) {
    if (this.caught || this.busy || this.mode !== 'play') return;
    this.caught = true;
    const n = this.flags.caught_n = (this.flags.caught_n || 0) + 1;
    sfx('alert'); this.player.moving = false;
    const lines = ['거기 누구냐!', '꼬마? 여기서 뭐 하는 거냐!', '또 너냐! 나가!'];
    this.run(async S => {
      try {
        await S.wait(0.4);
        await S.say('측량국 창병', lines[Math.min(n, 3) - 1]);
        if (n === 1) await S.say(null, '솔은 목덜미를 잡혀 끌려 나왔다.');
        const sf = this.room.def.safe, e = sf ? { room: this.room.id, x: sf[0], y: sf[1] } : this.entry;
        await S.fade(1, 0.3);
        this.enterRoom(e.room, e.x, e.y);
        await S.fade(-1, 0.3);
        if (this.ink && !this.ink.hidden && !this.flags.ink_caught_hint) {
          this.flags.ink_caught_hint = true;
          this.ink.setEmote('!', 1.6); sfx('ink_squeak');
          this.toast('잉크가 바닥의 점 무늬를 가리킨다.');
        } else if (this.room.id === 'ow:2,1' && n >= 2 && !this.flags.ink_gap_hint && this.ink) {
          this.flags.ink_gap_hint = true; this.ink.setEmote('!', 1.6); sfx('ink_squeak');
          this.toast('잉크가 목책 아래 틈을 자꾸 쳐다본다.');
        }
      } finally { this.caught = false; }
    });
  }
  raining() { return !!this.flags.raining && this.room && this.room.area === 'ow'; }

  lights() {
    const L = [], p = this.player;
    L.push({ x: p.x, y: p.y - 6, r: this.inv.lamp ? LAMP_R + (this.flags.up_lamp ? 18 : 0) : 14 });
    if (this.ink && !this.ink.hidden) { const ix = this.ink.ride && this.ink.mode === 'follow' ? p.x : this.ink.x, iy = this.ink.ride && this.ink.mode === 'follow' ? p.y - 22 : this.ink.y - 10; L.push({ x: ix, y: iy, r: 28 }); }
    const g = this.room.grid;
    for (let y = 0; y < 11; y++) for (let x = 0; x < 16; x++) if (g[y][x] === 't') L.push({ x: x * 16 + 8, y: y * 16 + 4, r: 44 });
    return L;
  }

  drop(x, y, table) {
    const r = Math.random();
    let kind = null;
    if (table === 'common') kind = r < 0.32 ? 'ink' : r < 0.42 ? 'heart' : r < 0.46 ? 'ink5' : null;
    else if (table === 'bush') kind = r < 0.18 ? 'ink' : r < 0.26 ? 'heart' : null;
    else if (table === 'pot') kind = r < 0.4 ? 'ink' : r < 0.6 ? 'heart' : null;
    else if (table === 'big') kind = 'ink5';
    if (kind) this.ents.push(new Pickup(x, y - 2, kind, { pop: true }));
  }

  collect(pk) {
    const inv = this.inv;
    if (pk.id) this.flags['got_' + pk.id] = true;
    switch (pk.kind) {
      case 'ink': inv.ink = Math.min(999, inv.ink + 1); sfx('ink'); break;
      case 'ink5': inv.ink = Math.min(999, inv.ink + 5); sfx('ink'); break;
      case 'heart': inv.hp = Math.min(inv.maxHp, inv.hp + 2); sfx('heart'); break;
      case 'piece': this.flags['got_' + pk.id] = true; this.giveItem('piece'); break;
      case 'container': this.giveItem('container'); break;
      case 'vine': this.giveItem('vine'); break;
      case 'key': if (pk.id) this.flags['got_' + pk.id] = true; this.giveItem('key'); break;
      case 'scale': this.giveItem('scale'); break;
      case 'woodchip': this.giveItem('woodchip'); break;
      case 'feather': this.giveItem('feather'); break;
      case 'stonebit': this.giveItem('stonebit'); break;
    }
  }

  onEnemyDead(e) {
    const left = this.ents.some(x => x.enemy && !x.dead && x !== e);
    if (left) return;
    // 방 정리됨
    let opened = false;
    for (const c of this.ents) if (c instanceof Chest && c.hidden && !c.noClear) { c.reveal(this); opened = true; }
    const r = this.room;
    if (r.def.guard) this.flags[r.def.guard] = true;
    for (const d of Object.values(r.doors)) if (d.type === 'shut' && !d.open && !r.def.boss) { d.open = true; opened = true; }
    if (opened) { this.timers.push({ t: 0.3, f: () => sfx('door') }); }
  }

  // ================== 스크립트 ==================
  /** 장면 실행: 실행 중엔 플레이어가 멈춤 */
  run(fn) {
    this.scripts++; this.busy = true;
    const S = this.scriptApi();
    return Promise.resolve().then(() => fn(S, this)).catch(err => console.error(err)).finally(() => {
      this.scripts--; if (!this.scripts && !this.fadeTo) this.busy = false;
    });
  }
  scriptApi() {
    const G = this;
    return {
      say: (who, str, choices, pos) => G.dialog.show(who, str, choices, pos),
      ask: (who, str, choices) => G.dialog.show(who, str, choices),
      wait: s => new Promise(res => G.timers.push({ t: s, f: res })),
      fade: (dir, dur = 0.4) => new Promise(res => { G.fadeTo = { t: 0, dur, dir, done: res }; }),
      banner: (str, t = 2.2) => { G.banner = { str, t }; },
      walk: (ent, x, y, speed = 50) => new Promise(res => {
        const step = () => {
          const dx = x - ent.x, dy = y - ent.y, d = Math.hypot(dx, dy);
          if (d < 1) { ent.x = x; ent.y = y; if (ent === G.player) G.player.moving = false; return res(); }
          const s = Math.min(d, speed / 60);
          ent.x += dx / d * s; ent.y += dy / d * s;
          if (ent === G.player) { G.player.moving = true; G.player.walkT += 1 / 60; G.player.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); }
          G.timers.push({ t: 1 / 60, f: step });
        };
        step();
      }),
      jingle: name => playJingle(name),
      music: name => playMusic(name),
      sfx,
    };
  }
  say(who, str) { return this.run(S => S.say(who, str)); }
  event(id, arg) { const ev = EVENTS[id]; if (ev) return this.run(S => ev(S, this, arg)); }
  talk(id, npc) { const f = TALK[id]; if (f) return this.run(S => f(S, this, npc)); }
  toast(msg) { topToast(msg); }
  onReveal(id) { if (id === 'act1' && !this.flags.act1_done) this.event('act1_end'); }

  giveItem(item) {
    const info = ITEM_INFO[item];
    return this.run(async S => {
      const inv = this.inv;
      const img = info && info.img ? info.img() : null;
      if (info && info.big) {
        this.player.getItem = img || ITEM.heart; this.player.dir = 'down';
        playJingle(info.jingle || 'item');
        await S.wait(0.5);
      } else sfx('key');
      if (info && info.apply) info.apply(this, inv);
      if (info && info.text) await S.say(null, typeof info.text === 'function' ? info.text(this) : info.text);
      this.player.getItem = null;
      this.save();
      if (info && info.after) await info.after(S, this);
    });
  }

  // ================== 쓰러짐·떨어짐 ==================
  afterFall() {
    const fallTo = this.room.def.fallTo;
    if (fallTo && this.room.def.trapPit) {
      this.warpTo(`${this.room.area}:${fallTo.room}`, fallTo.x, fallTo.y);
      return;
    }
    // 마지막 추격: 떨어지면 체력은 그대로, 그 구간(방) 처음부터
    if (this.room.def.chase && this.flags.boss_d6 && !this.flags.race_done) { this.restartChase('떨어졌다! 이 구간 처음부터.'); return; }
    this.inv.hp -= 1; sfx('hurt');
    if (this.inv.hp <= 0) { this.inv.hp = 0; this.gameOver(); return; }
    const e = this.entry;
    // 무너진 바닥이 있는 방은 처음 모습으로 (건널 길이 사라져 갇히지 않게)
    if ([...this.crumbles.values()].some(t => t <= 0)) { this.enterRoom(e.room, e.x, e.y); this.player.iframes = 1; return; }
    this.player.x = e.x; this.player.y = e.y; this.player.iframes = 1;
  }
  restartChase(msg) {
    const e = this.entry;
    if (msg) this.toast(msg);
    this.warpTo(e.room, e.x, e.y, { dir: 'up' });
  }
  gameOver() {
    // 보스 방(최종 보스 뒤 등기실 경주 포함)에서 쓰러지면 다시 일어날 때 체력을 가득 채움
    this.goFull = !!this.room.def.boss || (!!this.room.def.chase && !this.flags.race_done);
    this.mode = 'gameover'; this.goT = 0; stopMusic();
    playJingle('gameover', false);
  }
  updateGameOver(dt) {
    this.goT += dt;
    if (this.goT > 1.5 && input.pressed('a')) {
      this.inv.hp = this.goFull ? this.inv.maxHp : Math.min(this.inv.maxHp, 6); this.mode = 'play';
      const e = this.entry;
      this.player = Object.assign(new Player(e.x, e.y), { dir: 'down' });
      this.enterRoom(e.room, e.x, e.y);
    }
  }

  // ================== 제목 화면 ==================
  // ---------- 엔딩 크레딧 ----------
  startCredits() {
    this.entry = { room: 'ow:4,6', x: 104, y: 90 };     // 끝난 뒤 이어하면 마을에서
    this.save();
    this.mode = 'credits'; this.credT = 0; this.fade = 0; this.fadeTo = null; this.busy = false;
    playMusic('ending');
  }
  updateCredits(dt) {
    this.credT += dt * (input.down('a') ? 3 : 1);
    if (this.credT > CRED_LEN && input.pressed('a')) { this.mode = 'title'; this.titleSel = 0; this.titleConfirm = false; stopMusic(); sfx('menu'); }
  }
  drawCredits(ctx) {
    ctx.fillStyle = SHADES[0]; ctx.fillRect(0, 0, W, H);
    const t = this.credT, i = Math.min(CRED_SLIDES.length - 1, Math.floor(t / 6)), k = t - i * 6;
    const sl = CRED_SLIDES[i];
    if (sl.chart) {
      ctx.fillStyle = SHADES[2]; ctx.fillRect(16, 16, 224, 112);
      ctx.fillStyle = SHADES[1]; for (let x = 16; x < 240; x += 16) ctx.fillRect(x, 16, 1, 112); for (let y = 16; y < 128; y += 16) ctx.fillRect(16, y, 224, 1);
      ctx.fillStyle = SHADES[3]; for (let y = 16; y < 128; y++) ctx.fillRect(16, y, 30 + Math.round(Math.sin(y * 0.1) * 6), 1);
      // 빈칸이던 자리에 섬이 그려져 있음
      ctx.fillStyle = SHADES[3]; ctx.fillRect(150, 56, 56, 40); ctx.fillStyle = SHADES[0];
      for (const [x, y, w, h] of [[156, 62, 20, 8], [164, 70, 34, 10], [158, 80, 30, 8], [170, 88, 14, 4]]) ctx.fillRect(x, y, w, h);
      if (sl.drop && Math.floor(t * 2) % 2) { ctx.fillStyle = SHADES[0]; ctx.fillRect(202, 92, 3, 3); }
    }
    if (sl.end) {
      text(ctx, '끝', 128, 70, 3, FONT, 'center');
      if (t > CRED_LEN && Math.floor(t * 2) % 2) text(ctx, 'Z 버튼: 제목으로', 128, 120, 2, FONT_S, 'center');
      return;
    }
    const a = Math.min(1, k / 0.8, (6 - k) / 0.8);
    const lines = sl.text.split('\n');
    lines.forEach((ln, j) => text(ctx, ln, 128, (sl.chart ? 140 : 80) + j * 16, a > 0.5 ? 3 : 2, FONT, 'center'));
  }
  updateTitle(dt) {
    this.titleT += dt;
    const opts = this.titleOptions();
    if (input.pressed('up') || input.pressed('down')) { this.titleSel = (this.titleSel + 1) % opts.length; sfx('select'); }
    if (input.pressed('a') || input.pressed('start')) {
      initAudio();
      sfx('menu');
      const o = opts[this.titleSel];
      if (o.id === 'new' && hasSave()) { this.titleConfirm = true; this.titleSel = 0; }   // 저장이 있으면 한 번 더 묻기
      else if (o.id === 'new' || o.id === 'wipe') { this.titleConfirm = false; this.newGame(); }
      else if (o.id === 'back') { this.titleConfirm = false; this.titleSel = 0; }
      else this.continueGame();
    }
  }
  titleOptions() {
    if (this.titleConfirm) return [{ id: 'back', label: '그만두기' }, { id: 'wipe', label: '지우고 처음부터' }];
    return hasSave() ? [{ id: 'cont', label: '이어하기' }, { id: 'new', label: '처음부터' }] : [{ id: 'new', label: '처음부터' }];
  }

  // ================== 메뉴 ==================
  openMenu() { this.menu = { sel: 0 }; sfx('menu'); }
  menuItems() {
    const items = [];
    if (this.inv.rope) items.push({ id: 'rope', name: '측량 줄', img: ITEM.rope, desc: '말뚝에 걸면 끌려간다. 작은 적은 기절.' });
    if (this.inv.inkcmd) items.push({ id: 'inkcmd', name: '잉크 보내기', img: ITEM.inkcmd, desc: '갈대·구멍 너머로 심부름. 발판 누르기.' });
    if (this.inv.lamp) items.push({ id: 'lamp', name: '등불', img: ITEM.lamp, desc: '어둠을 밝힌다. 횃불 켜기, 거미줄 태우기.' });
    if (this.inv.eraser) items.push({ id: 'eraser', name: '지우개', img: ITEM.eraser, desc: '먹으로 그린 벽과 먹 괴물을 지운다.' });
    if (this.inv.pen) items.push({ id: 'pen', name: '잉크 펜', img: ITEM.pen, desc: '위 화면에 줄을 그어 다리와 벽을 만든다.' });
    if (this.inv.divider) items.push({ id: 'divider', name: '디바이더', img: ITEM.divider, desc: '다리를 꽂고, 다시 누르면 돌아온다.' });
    items.push({ id: 'sound', name: isMuted() ? '소리 켜기' : '소리 끄기' });
    items.push({ id: 'title', name: '저장하고 제목으로' });
    items.push({ id: 'close', name: '닫기' });
    return items;
  }
  updateMenu() {
    const m = this.menu, items = this.menuItems();
    if (input.pressed('up') || input.pressed('left')) { m.sel = (m.sel + items.length - 1) % items.length; sfx('select'); }
    if (input.pressed('down') || input.pressed('right')) { m.sel = (m.sel + 1) % items.length; sfx('select'); }
    const it = items[m.sel];
    for (const b of ['b', 'c']) if (input.pressed(b) && it && it.img) {
      const other = b === 'b' ? 'c' : 'b';
      if (this.inv.slots[other] === it.id) this.inv.slots[other] = null;
      this.inv.slots[b] = it.id; sfx('menu');
    }
    if (input.pressed('a')) {
      if (it.id === 'sound') { setMuted(!isMuted()); sfx('select'); }
      else if (it.id === 'title') { this.save(); this.menu = null; this.mode = 'title'; this.titleSel = 0; this.titleConfirm = false; stopMusic(); }
      else if (it.id === 'close') { this.menu = null; }
      else if (it.img) { if (!this.inv.slots.b || this.inv.slots.b === it.id) this.inv.slots.b = it.id; else this.inv.slots.c = it.id; sfx('menu'); }
    }
    if (input.pressed('start')) { this.menu = null; sfx('select'); }
  }

  // ================== 위 화면 도우미 ==================
  canMemo() { return this.mode === 'play'; }
  mapTitle() { return `섬 · ${this.room.name}`; }
  mapRoom() {
    const r = this.room;
    if (r.area === 'ow') return [r.p.gx, r.p.gy];
    if (r.area === 'in') { const p = parseId(r.def.exit.to); return [p.gx, p.gy]; }
    return null;
  }
  mapPos() {
    const r = this.room;
    if (r.area === 'in') return [r.def.exit.x, r.def.exit.y];
    return [this.player.x, this.player.y];
  }
  inkSketch() {
    const out = [];
    if (this.flags.sketch_tower && !this.flags['visit_ow:1,4']) out.push('1,4');
    if (this.flags.sketch_archive && !this.flags['visit_ow:6,5']) out.push('6,5');
    return out;
  }

  // ================== 그리기 ==================
  draw() {
    const ctx = bot;
    ctx.fillStyle = SHADES[3]; ctx.fillRect(0, 0, W, H);
    if (this.mode === 'title') { this.drawTitle(ctx); gbify(ctx); drawTop(1 / 60); return; }
    if (this.mode === 'credits') { this.drawCredits(ctx); gbify(ctx); drawTop(1 / 60); gbify(top); return; }
    let sx = 0, sy = 0;
    if (this.shakeT > 0) { sx = Math.round((Math.random() - 0.5) * 2 * this.shakeA); sy = Math.round((Math.random() - 0.5) * 2 * this.shakeA); }
    if (this.scene) { this.scene.draw(ctx, this); drawFx(ctx, 'front', 0, OY); if (this.scene.fog) drawFog(ctx, this.t, this.scene.fog, OY); }
    else if (this.trans) this.drawTrans(ctx);
    else {
      this.room.drawGround(ctx, this.t, sx, OY + sy);
      ctx.save(); ctx.translate(sx, OY + sy);
      const list = this.ents.filter(e => !e.dead);
      list.push(this.player);
      if (this.ink && !this.ink.hidden) list.push(this.ink);
      list.sort((a, b) => (a.layer - b.layer) || (a.y - b.y));
      for (const e of list) if (e.drawUnder) e.drawUnder(ctx, this);   // 창병 시야
      if (this.inv.lamp) this.room.drawBridges(ctx, 0, 0, this.player.x, this.player.y - 6, LAMP_R - 4 + (this.flags.up_lamp ? 18 : 0));
      if (this.fogThick) for (let r = 0; r < 11; r++) for (let c = 0; c < 16; c++) if (this.room.tile(c, r) === 'v') ctx.drawImage(TILE.fogsolid, c * 16, r * 16);
      if (this.gust) this.drawGust(ctx);
      if (this.fakeMode) { ctx.restore(); ctx.save(); box(ctx, 8, OY + 114, 240, 58, 3, 0); text(ctx, '위 화면에 캠프에서 북쪽 수로까지', 128, OY + 120, 0, FONT, 'center'); text(ctx, '가짜 길을 그려 주세요.', 128, OY + 135, 0, FONT, 'center'); text(ctx, '방향키로 긋기  Z: 다 그렸다  X: 지우기', 128, OY + 152, 0, FONT_S, 'center'); ctx.translate(sx, OY + sy); }
      for (const e of list) e.draw(ctx, this);
      ctx.restore();
      drawFx(ctx, 'front', sx, OY + sy);
      if (this.room.def.dark) {
        drawDark(ctx, this.lights(), OY + sy);
        ctx.save(); ctx.translate(sx, OY + sy);
        for (const e of list) if (e.drawOverDark) e.drawOverDark(ctx, this);
        if (this.ink && !this.ink.hidden && this.ink.emote) this.ink.drawEmoteAbove(ctx, this);
        ctx.restore();
      }
      if (this.fogLevel) drawFog(ctx, this.t, this.fogLevel, OY);
      if (this.raining()) drawRain(ctx, this.t, OY);
    }
    this.drawHud(ctx);
    if (this.banner) this.drawBanner(ctx);
    this.dialog.draw(ctx);
    if (this.menu) this.drawMenu(ctx);
    if (this.mode === 'gameover') this.drawGameOver(ctx);
    gbify(ctx, Math.round(this.fade));
    drawTop(1 / 60);
    gbify(top);
  }

  drawGust(ctx) {
    ctx.fillStyle = SHADES[3];
    for (const c of this.room.def.windows || []) for (let k = 0; k < 4; k++) {
      const y = ((this.t * 220 + k * 47 + c * 13) % 150) + 18, x = c * 16 + 3 + ((k * 5) % 10);
      if (!this.sheltered(x, y)) ctx.fillRect(x, Math.round(y), 1, 7);
    }
  }
  drawTrans(ctx) {
    const tr = this.trans, k = Math.min(1, tr.t / tr.dur);
    const dx = { w: -RW, e: RW, n: 0, s: 0 }[tr.dir], dy = { n: -RH, s: RH, w: 0, e: 0 }[tr.dir];
    // 지난 방은 (-dx·k) 만큼, 새 방은 (dx·(1-k)) 만큼 밀려 그려짐
    const fx = Math.round(-dx * k), fy = Math.round(-dy * k), tx = fx + dx, ty = fy + dy;
    ctx.save(); ctx.beginPath(); ctx.rect(0, OY, W, RH); ctx.clip();
    tr.from.drawGround(ctx, this.t, fx, OY + fy);
    tr.to.drawGround(ctx, this.t, tx, OY + ty);
    const p = this.player, sx = p.x, sy = p.y;
    p.x = (tr.p0.x + fx) * (1 - k) + (tr.p1.x + tx) * k;
    p.y = (tr.p0.y + fy) * (1 - k) + (tr.p1.y + ty) * k;
    ctx.translate(0, OY);
    p.draw(ctx, this);
    p.x = sx; p.y = sy;
    ctx.restore();
  }

  drawHud(ctx) {
    ctx.fillStyle = SHADES[3]; ctx.fillRect(0, 0, W, OY);
    ctx.fillStyle = SHADES[0]; ctx.fillRect(0, OY - 1, W, 1);
    if (!this.player) return;
    const inv = this.inv;
    // 하트
    for (let i = 0; i < inv.maxHp / 2; i++) {
      const x = 4 + (i % 8) * 9, y = i < 8 ? 3 : 9;
      const v = Math.max(0, Math.min(2, inv.hp - i * 2));
      drawHeart(ctx, x, y, v);
    }
    // 잉크 방울 수
    ctx.drawImage(ITEM.ink, 80, 3);
    text(ctx, String(inv.ink).padStart(3, '0'), 89, 2, 0, FONT_S);
    // 열쇠 (던전)
    if (this.room && this.room.dungeon) {
      const a = this.room.area;
      ctx.drawImage(ITEM.key, 114, 2);
      text(ctx, '×' + (inv.keys[a] || 0), 122, 2, 0, FONT_S);
      if (inv.bigkeys[a]) ctx.drawImage(ITEM.bigkey, 138, 0);
    }
    // 보스 체력
    if (this.bossBar) {
      const b = this.bossBar, bx = 150, bw = 46;
      ctx.fillStyle = SHADES[0]; ctx.fillRect(bx, 4, bw + 2, 7);
      ctx.fillStyle = SHADES[3]; ctx.fillRect(bx + 1, 5, bw, 5);
      ctx.fillStyle = SHADES[0]; ctx.fillRect(bx + 1, 5, Math.round(bw * b.ent.hp / b.ent.maxHp), 5);
    }
    // 도구 칸
    for (const [i, b] of [['b', 'X'], ['c', 'C']].entries()) {
      const x = 204 + i * 26;
      ctx.fillStyle = SHADES[0]; ctx.fillRect(x, 1, 24, 13); ctx.fillStyle = SHADES[3]; ctx.fillRect(x + 1, 2, 22, 11);
      text(ctx, b[1], x + 2, 2, 1, FONT_S);
      const it = inv.slots[b[0]];
      if (it === 'rope') ctx.drawImage(ITEM.rope, x + 9, 1, 12, 13);
      if (it === 'lamp') ctx.drawImage(ITEM.lamp, x + 11, 2);
      if (it === 'inkcmd') ctx.drawImage(ITEM.inkcmd, x + 10, 3);
      if (it === 'eraser') ctx.drawImage(ITEM.eraser, x + 10, 4);
      if (it === 'pen') ctx.drawImage(ITEM.pen, x + 11, 3);
      if (it === 'divider') ctx.drawImage(ITEM.divider, x + 11, 2);
    }
  }
  drawBanner(ctx) {
    const b = this.banner;
    ctx.font = FONT;
    const w = Math.ceil(ctx.measureText(b.str).width) + 24;
    box(ctx, 128 - w / 2, 64, w, 24, 0, 0);
    text(ctx, b.str, 128, 70, 3, FONT, 'center');
  }
  goal() { return currentGoal(this); }
  drawMenu(ctx) {
    box(ctx, 16, 24, 224, 150, 3, 0);
    text(ctx, '소지품', 28, 30, 0, FONT);
    const inv = this.inv;
    const items = this.menuItems();
    text(ctx, `하트 조각 ${inv.pieces % 4}/4  잉크 방울 ${inv.ink}`, 228, 33, 1, FONT_S, 'right');
    // 도구는 두 줄 칸으로, 설정은 아래 한 줄로 (도구가 늘어도 설명 줄과 겹치지 않게)
    const tools = items.filter(it => it.img), opts = items.filter(it => !it.img);
    const rows = Math.max(1, Math.ceil(tools.length / 2));
    tools.forEach((it, i) => {
      const x = 22 + (i % 2) * 106, y = 50 + Math.floor(i / 2) * 16;
      if (items.indexOf(it) === this.menu.sel) { ctx.fillStyle = SHADES[2]; ctx.fillRect(x, y - 2, 104, 15); }
      ctx.drawImage(it.img, x + 4, y - 1, 12, 13);
      text(ctx, it.name, x + 20, y, 0, FONT);
      const tag = inv.slots.b === it.id ? 'X' : inv.slots.c === it.id ? 'C' : '';
      if (tag) { ctx.fillStyle = SHADES[0]; ctx.fillRect(x + 94, y + 1, 9, 10); text(ctx, tag, x + 98, y + 1, 3, FONT_S, 'center'); }
    });
    const oy = 50 + rows * 16 + 6;
    ctx.fillStyle = SHADES[1]; ctx.fillRect(24, oy - 4, 208, 1);
    let ox = 26;
    for (const it of opts) {
      const w = textWidth(ctx, it.name, FONT) + 10;
      if (items.indexOf(it) === this.menu.sel) { ctx.fillStyle = SHADES[2]; ctx.fillRect(ox - 4, oy - 2, w, 15); }
      text(ctx, it.name, ox + 1, oy, 0, FONT);
      ox += w + 4;
    }
    // 다음 할 일 (위 화면 지도에는 ✕ 표시). 도구가 여섯 개(세 줄)여도 설명 줄 위에 들어감
    const gy = oy + 18;
    ctx.fillStyle = SHADES[1]; ctx.fillRect(24, gy - 4, 208, 1);
    text(ctx, '할 일: ' + this.goal().text, 28, gy, 0, FONT_S);
    const cur = items[this.menu.sel];
    if (cur && cur.desc) text(ctx, cur.desc, 28, 147, 1, FONT_S);
    text(ctx, cur && cur.img ? 'X·C: 그 칸에 끼우기   Enter: 닫기' : 'Z: 고르기   Enter: 닫기', 28, 160, 1, FONT_S);
  }
  drawGameOver(ctx) {
    ctx.fillStyle = SHADES[0]; ctx.fillRect(0, 0, W, H);
    text(ctx, '쓰러졌다…', 128, 70, 3, FONT, 'center');
    if (this.goT > 1.5 && Math.floor(this.goT * 2) % 2) text(ctx, 'Z 버튼으로 다시 일어나기', 128, 110, 2, FONT_S, 'center');
  }
  drawTitle(ctx) {
    ctx.fillStyle = SHADES[3]; ctx.fillRect(0, 0, W, H);
    // 제목
    ctx.fillStyle = SHADES[0];
    ctx.font = '24px Galmuri11'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.fillText('빈칸섬', 128, 28);
    text(ctx, 'BLANK ISLE', 128, 58, 1, FONT_S, 'center');
    // 작은 섬과 잉크
    ctx.drawImage(HERO.down.idle.n, 112, 92);
    const bob = Math.round(Math.sin(this.titleT * 4) * 1.5);
    ctx.drawImage(ITEM.ink5, 134, 98 + bob);
    const opts = this.titleOptions();
    opts.forEach((o, i) => {
      const y = 126 + i * 16;
      text(ctx, o.label, 128, y, 0, FONT, 'center');
      if (i === this.titleSel && Math.floor(this.titleT * 3) % 2 === 0) { ctx.fillStyle = SHADES[0]; ctx.fillRect(128 - textWidth(ctx, o.label) / 2 - 10, y + 4, 4, 5); }
    });
    if (this.titleConfirm) text(ctx, '저장된 진행이 모두 지워집니다', 128, 112, 0, FONT_S, 'center');
  }
}

// 비: 비스듬한 빗줄기
export function drawRain(ctx, t, oy) {
  for (let i = 0; i < 90; i++) {
    const x = ((i * 53 + t * 200) % 290) - 20, y = ((i * 97 + t * 360) % 210) - 15;
    ctx.fillStyle = SHADES[i % 4 ? 3 : 0];
    for (let k = 0; k < 6; k++) ctx.fillRect(Math.round(x - k), Math.round(oy + y + k * 2), 1, 2);
  }
}

// 게임보이식 안개: 흐르는 구름 무늬를 점 격자(디더)로 찍음
const fogCv = document.createElement('canvas'); fogCv.width = 128; fogCv.height = 88;
const fogCtx = fogCv.getContext('2d');
const fogImg = fogCtx.createImageData(128, 88);
export function drawFog(ctx, t, level, oy) {
  const d = fogImg.data, c = [155, 188, 15];
  for (let j = 0; j < 88; j++) for (let i = 0; i < 128; i++) {
    const x = i * 2, y = j * 2;
    const n = (Math.sin(x * 0.045 + t * 0.5) + Math.sin(y * 0.07 - t * 0.27 + x * 0.012) + Math.sin((x - y) * 0.021 + t * 0.15)) / 6 + 0.5;
    const v = n * 0.9 + level - 0.55 + (x / 256 - 0.5) * 0.35;
    const k = (j * 128 + i) * 4;
    if (v > BAYER[(j & 3) * 4 + (i & 3)]) { d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; d[k + 3] = 255; } else d[k + 3] = 0;
  }
  fogCtx.putImageData(fogImg, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(fogCv, 0, oy, 256, 176);
}

function drawHeart(ctx, x, y, v) {
  const M = ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'];
  for (let j = 0; j < 6; j++) for (let i = 0; i < 7; i++) {
    if (M[j][i] !== 'X') continue;
    const edge = (i === 0 || i === 6 || j === 5 || M[j][i - 1] !== 'X' || M[j][i + 1] !== 'X' || (j > 0 && M[j - 1][i] !== 'X') || (j < 5 && M[j + 1][i] !== 'X'));
    let s;
    if (v === 2) s = 0; else if (v === 1) s = i < 4 ? 0 : (edge ? 0 : 3); else s = edge ? 1 : 3;
    ctx.fillStyle = SHADES[s]; ctx.fillRect(x + i, y + j, 1, 1);
  }
}

// 튀는 조각 (풀잎, 항아리 파편)
class Bit {
  constructor(x, y, vx, vy, shade) { this.x = x; this.y = y; this.vx = vx; this.vy = vy; this.s = shade; this.life = 0.5 + Math.random() * 0.3; this.layer = 1; this.dead = false; this.z = 0; }
  rect() { return [0, 0, 0, 0]; }
  update(G, dt) { this.life -= dt; this.x += this.vx * dt; this.y += this.vy * dt; this.vy += 260 * dt; if (this.life <= 0) this.dead = true; }
  draw(ctx) { ctx.fillStyle = SHADES[this.s]; ctx.fillRect(Math.round(this.x), Math.round(this.y), 2, 2); }
}

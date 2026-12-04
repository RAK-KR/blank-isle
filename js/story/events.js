// 이야기 장면, 사람들 대사, 아이템 설명
import { ITEM, INK, NPC, BOAT, TILE, HERO } from '../gfx/sprites.js';
import { Npc, Chest, Pickup } from '../actors/objects.js';
import { Ent, moveBox } from '../actors/entity.js';
import { spawnFx, clearFx } from '../core/fx.js';
import { memoSnapshot } from '../map/topscreen.js';
import { SHADES } from '../core/palette.js';
import { stopMusic } from '../core/audio.js';

// ================= 아이템 =================
export const ITEM_INFO = {
  sword: { big: true, img: () => ITEM.sword, apply: (G, inv) => { inv.sword = true; },
    text: '선생님의 측량용 칼을 챙겼다!\nZ 버튼(또는 Space)으로 휘두른다.\n사람이나 물건 앞에서 누르면 말을 걸거나 살펴본다.' },
  rope: { big: true, img: () => ITEM.rope, apply: (G, inv) => { inv.rope = true; if (!inv.slots.b) inv.slots.b = 'rope'; else if (!inv.slots.c) inv.slots.c = 'rope'; },
    text: G => `측량 줄을 얻었다!\n${G.inv.slots.b === 'rope' ? 'X' : 'C'} 버튼으로 바라보는 쪽에 던진다.\n말뚝에 걸리면 몸이 끌려가 구덩이도 건넌다. 작은 적은 기절시켜 끌어온다.` },
  map: { big: true, img: () => ITEM.map, apply: (G, inv) => { inv.maps[G.room.area] = true; },
    text: '선생님의 탑 도면을 얻었다!\n위 화면에 탑의 방들이 그려졌다.\n구석에 "큰 열쇠 — 2층 서쪽 방"이라고 적혀 있다.' },
  key: { big: false, apply: (G, inv) => { const a = G.room.area; inv.keys[a] = (inv.keys[a] || 0) + 1; }, text: '작은 열쇠를 얻었다.' },
  bigkey: { big: true, img: () => ITEM.bigkey, apply: (G, inv) => { inv.bigkeys[G.room.area] = true; }, text: '큰 열쇠를 얻었다!\n…도면에 없던 방에 있었다.' },
  ink20: { big: false, apply: (G, inv) => { inv.ink = Math.min(999, inv.ink + 20); }, text: '잉크 방울 20개를 얻었다.' },
  piece: { big: true, img: () => ITEM.piece, apply: (G, inv) => { inv.pieces++; if (inv.pieces % 4 === 0) { inv.maxHp += 2; inv.hp = inv.maxHp; } },
    text: G => G.inv.pieces % 4 === 0 ? '하트 조각 네 개가 모여 하트가 하나 늘었다!' : `하트 조각을 얻었다! (${G.inv.pieces % 4}/4)\n네 개를 모으면 하트가 하나 늘어난다.` },
  container: { big: true, img: () => ITEM.container, jingle: 'item', apply: (G, inv) => { inv.maxHp += 2; inv.hp = inv.maxHp; }, text: '하트 그릇을 얻었다!\n하트가 하나 늘었다.' },
  vine: { big: true, img: () => ITEM.vine, apply: (G, inv) => { inv.vine = (inv.vine || 0) + 1; },
    text: '보스 전리품 "질긴 덩굴"을 얻었다!\n대장장이에게 가져가면 측량 줄을 늘일 수 있을 것 같다.\n(대장장이는 다음 업데이트에서)' },
  westmap: { big: true, img: () => ITEM.map, apply: (G, inv) => { inv.westMap = true; }, text: '선생님의 서쪽 지도를 얻었다!',
    after: (S, G) => G.event('trial_end') },
};

// ================= 프롤로그 잉크 쫓기 =================
class InkRunner extends Ent {
  constructor(x, y) { super(x, y); this.hw = 6; this.hh = 8; this.vx = 70; this.vy = 50; this.t = 0; this.turn = 0.8; }
  update(G, dt) {
    this.t += dt; this.turn -= dt;
    const p = G.player, dx = this.x - p.x, dy = this.y - p.y, d = Math.hypot(dx, dy) || 1;
    if (d < 40) { this.vx += dx / d * 220 * dt; this.vy += dy / d * 220 * dt; }
    if (this.turn <= 0) { this.turn = 0.6 + Math.random(); const a = Math.random() * Math.PI * 2; this.vx = Math.cos(a) * 70; this.vy = Math.sin(a) * 70; }
    const sp = Math.hypot(this.vx, this.vy); if (sp > 85) { this.vx *= 85 / sp; this.vy *= 85 / sp; }
    const h = moveBox(G, this, this.vx * dt, this.vy * dt, { pitSolid: true });
    if (h.hitX) this.vx = -this.vx; if (h.hitY) this.vy = -this.vy;
    if (!G.busy && Math.abs(p.x - this.x) < 11 && Math.abs((p.y - 4) - (this.y - 6)) < 12) { this.dead = true; G.event('ink_caught', this); }
  }
  draw(ctx) {
    const hop = Math.abs(Math.round(Math.sin(this.t * 14) * 3));
    ctx.fillStyle = SHADES[1]; ctx.fillRect(Math.round(this.x - 3), Math.round(this.y), 6, 1);
    ctx.drawImage(INK.a, Math.round(this.x - 7), Math.round(this.y - 14 - hop));
  }
}

// ================= 배 장면 =================
function boatScene() {
  return {
    t: 0,
    draw(ctx, G) {
      const t = this.t;
      for (let r = 0; r < 12; r++) for (let c = 0; c < 17; c++) {
        const off = Math.floor(t * 20) % 16;
        ctx.drawImage(TILE.water[(Math.floor(t * 1.6) + r) % 2], c * 16 - off, r * 16 + 16);
      }
      const bob = Math.round(Math.sin(t * 2) * 1.5);
      const bx = 112, by = 120 + bob;
      ctx.drawImage(BOAT, bx - 16, by - 13);
      ctx.drawImage(HERO.right.idle.n, bx - 14, by - 19);
      ctx.drawImage(this.inkGlow && Math.floor(t * 6) % 2 ? INK.blink : INK.a, bx + 4, by - 17 + Math.round(Math.sin(t * 5)));
      // 물보라
      ctx.fillStyle = SHADES[3];
      for (let i = 0; i < 4; i++) ctx.fillRect(bx - 22 - i * 7 - (Math.floor(t * 10) % 3), by - 1 + (i % 2), 4, 1);
      if (this.island) {
        const k = Math.min(1, (t - this.island) / 3);
        const ix = Math.round(250 - k * 60);
        ctx.fillStyle = SHADES[0]; ctx.fillRect(ix, 70, 80, 30);
        ctx.fillStyle = SHADES[1]; ctx.fillRect(ix + 4, 62, 30, 10); ctx.fillRect(ix + 40, 56, 20, 16);
      }
    },
  };
}

// ================= 장면 =================
export const EVENTS = {
  async intro(S, G) {
    const room = G.room;
    G.fade = 3;
    const grey = G.spawn(new Npc(120, 62, 'grey'));
    const official = G.spawn(new Npc(150, 104, 'official'));
    G.player.x = 120; G.player.y = 150; G.player.dir = 'up';
    await S.fade(-1, 0.8);
    S.banner('1년 전', 1.4);
    await S.wait(1.6);
    await S.say('측량국 관리', '그레이 측량사님, 측량국 원정 계약서입니다.\n여기 이름만 적으시면 됩니다.');
    await S.say('그레이', '…알겠소.');
    S.sfx('select'); await S.wait(0.4); S.sfx('select');
    await S.say('측량국 관리', '제자분도 같이 가시죠?\n견습이라도 계약서에 이름을 올리면 수당이 나옵니다.');
    await S.walk(G.player, 120, 118, 40);
    await S.wait(0.3);
    await S.say('그레이', '넌 아직 이르다.');
    await S.say(null, '선생님이 펜을 가져가 버렸다.\n솔은 조금 서운했다.');
    await S.say('측량국 관리', '…그럼 측량사님만 계약하신 걸로 하지요.\n배는 다음 달에 뜹니다.');
    await S.fade(1, 0.8);
    grey.dead = true; official.dead = true;
    G.player.x = 200; G.player.y = 150; G.player.dir = 'up';
    G.spawn(new Parcel(120, 94));
    await S.wait(0.3);
    await S.fade(-1, 0.6);
    S.banner('지금', 1.3);
    await S.wait(1.4);
    await S.say(null, '선생님이 섬을 찾아 떠난 지 1년.\n오늘 작은 소포가 하나 도착했다.\n(방향키로 움직이고, 책상 앞에서 Z 버튼)');
    G.flags.pro_parcel = true;
    void room;
  },

  async parcel(S, G, parcel) {
    await S.say('편지', '솔,\n잉크병을 열지 마라.\n열었다면 섬으로 와라.\n— 그레이');
    let c = await S.ask(null, '소포 안에 작은 잉크병이 하나 들어 있다.', ['연다', '열지 않는다']);
    if (c === 1) {
      await S.say(null, '…열지 말라니까 더 궁금하다.');
      c = await S.ask(null, '잉크병이 달그락 흔들린다.', ['연다', '연다']);
    }
    parcel.opened = true;
    S.sfx('ink_squeak');
    G.spawn(new InkRunner(120, 110));
    await S.wait(0.4);
    await S.say(null, '병에서 먹 방울이 튀어나와 작업실을 뛰어다닌다!\n붙잡아야 한다!');
  },

  async ink_caught(S, G, runner) {
    S.sfx('ink_squeak');
    G.ink.hidden = false; G.ink.x = runner.x; G.ink.y = runner.y;
    G.flags.has_ink = true;
    await S.say(null, '잡았다!\n먹 방울은 눈을 깜빡이더니 솔을 빤히 올려다본다.');
    await S.say(null, '이 녀석을 "잉크"라고 부르기로 했다.');
    G.ink.idle = 10;
    await S.wait(0.5);
    await S.say(null, '잉크가 책상 위 바다 지도에 납작 엎드렸다.\n…그러자 지도의 빈칸에 점 하나가 번졌다.');
    G.flags.pro_coord = true;
    S.sfx('ink');
    await S.say(null, '위 화면을 보자. 모든 바다 지도에 있는 그 빈칸,\n그 한가운데다.\n병뚜껑 안쪽에도 같은 좌표가 적혀 있다.');
    G.ink.idle = 0;
    await S.say(null, '벽걸이에 선생님이 두고 간 측량용 칼이 있다.\n챙겨서 문(아래쪽)으로 나가자.');
  },

  async rack(S, G) {
    if (!G.flags.has_ink) { await S.say(null, '선생님이 쓰던 측량용 칼이 걸려 있다.'); return; }
    if (G.inv.sword) { await S.say(null, '칼을 걸어 두던 빈 걸이다.'); return; }
    G.giveItem('sword');
  },

  async leave_workshop(S, G) {
    if (!G.flags.has_ink) { await S.say(null, '먼저 책상 위 소포를 열어 보자.'); G.player.y -= 10; return; }
    if (!G.inv.sword) { await S.say(null, '벽에 걸린 칼을 두고 갈 수는 없다.'); G.player.y -= 10; return; }
    await S.fade(1, 0.6);
    G.scene = boatScene();
    G.ink.hidden = true;
    G.scene.fog = 0.75;
    S.music('workshop');
    await S.fade(-1, 0.6);
    await S.wait(1.2);
    await S.say(null, '빈칸을 향해 작은 배를 띄웠다.\n사흘째, 안개가 벽처럼 앞을 막는다.');
    G.scene.inkGlow = true;
    S.sfx('ink_squeak');
    await S.wait(0.8);
    await S.say(null, '잉크가 뱃머리로 뛰어올랐다.\n…안개가 잉크를 피하듯 갈라진다!');
    for (let k = 0; k < 20; k++) { G.scene.fog -= 0.04; await S.wait(0.06); }
    G.scene.fog = 0;
    G.scene.island = G.scene.t;
    await S.wait(3.2);
    await S.say(null, '섬이다.\n지도 어디에도 없던 섬.');
    await S.fade(1, 0.8);
    G.scene = null;
    G.flags.arrived = true;
    G.ink.hidden = false;
    G.enterRoom('ow:4,7', 104, 116);
    G.player.dir = 'up';
    await S.fade(-1, 0.6);
  },

  async arrive_kid(S, G) {
    G.flags.met_kid = true;
    await S.wait(0.5);
    const kid = G.spawn(new Npc(120, 16, 'kid'));
    await S.walk(kid, 120, 70, 70);
    await S.say('아이', '외지 사람이다!\n안개를 뚫고 배가 들어왔어!');
    await S.say('아이', '할머니한테 알려야지!\n할머니 집은 여기서 바로 위쪽,\n지붕 까만 집이야!');
    await S.walk(kid, 120, -10, 90);
    kid.dead = true;
    await S.say(null, '위 화면은 섬 지도다. 가 본 곳이 하나씩 채워진다.\n마우스나 손가락으로 위 화면에 직접 메모할 수 있다.');
  },

  async forest_doodle(S, G) {
    if (G.flags.sketch_tower) return;
    S.sfx('ink_squeak');
    await S.say(null, '잉크가 갑자기 위 화면 지도로 뛰어들더니\n무언가를 끄적였다.');
    G.flags.sketch_tower = true;
    S.sfx('ink');
    await S.say(null, '숲 북서쪽에 탑 같은 그림이 흐릿하게 생겼다.\n…가 본 적 없는 곳인데?');
  },

  async tower_enter(S, G, door) {
    await S.say(null, '이끼 낀 돌탑이다. 문이 조금 열려 있다.');
    G.warpTo(door.to, door.ax, door.ay);
  },

  async d1_first(S, G) {
    G.flags.d1_first = true;
    await S.wait(0.4);
    await S.say(null, '안은 서늘하고 먼지 냄새가 난다.\n벽 여기저기에 선생님 글씨 쪽지가 붙어 있다.');
  },

  async survey(S) {
    await S.say(null, '망가진 측량기다.\n바늘이 섬 한가운데를 가리킨 채 멈춰 있다.');
  },

  async trap_chest(S, G, chest) {
    await S.say(null, '…빈 상자다?\n도면에는 분명 큰 열쇠가 있다고 적혀 있었는데.');
    S.sfx('collapse'); G.shake(1.2, 2);
    await S.wait(0.5);
    G.flags.d1_trap = true;
    const t = G.room.def.trapPit;
    for (let y = t.y0; y <= t.y1; y++) for (let x = t.x0; x <= t.x1; x++) G.room.setTile(x, y, 'P');
    chest.dead = true;
    await S.wait(0.2);
    G.player.startFall(G);
  },

  async b1_landed(S, G) {
    G.flags.b1_seen = true;
    const ink = G.ink;
    await S.wait(0.8);
    await S.say(null, '아래층으로 떨어졌다.\n도면 어디에도 없던 방이다.');
    // 잉크가 위 화면 도면으로 뛰어들어 고침
    ink.scripted = true;
    S.sfx('ink_squeak');
    await S.walk(ink, ink.x, ink.y - 30, 90);
    ink.hidden = true;
    G.flags.d1_inkfix = true;
    S.sfx('ink');
    await S.wait(0.4);
    await S.say(null, '잉크가 위 화면 도면으로 뛰어들어\n2층 "큰 열쇠" 표시를 먹으로 덮어 버렸다.\n그리고 이 지하 방을 도면에 그려 넣었다.');
    ink.hidden = false; ink.x = G.player.x; ink.y = G.player.y - 30;
    await S.walk(ink, 120, 110, 70);
    for (let k = 0; k < 3; k++) { S.sfx('ink_squeak'); await S.wait(0.35); }
    const chest = G.ents.find(e => e.id === 'd1_bigkey');
    if (chest) chest.reveal(G);
    await S.wait(0.6);
    ink.scripted = false;
    await S.say(null, '잉크가 콩콩 뛴 자리에 상자가 있었다.\n…잉크는 이 탑의 진짜 모양을 알고 있는 것 같다.');
    await S.say(null, '선생님 도면이 틀린 걸까.\n아니면, 일부러 틀리게 그린 걸까.');
  },

  async shop(S, G, ware) {
    if (ware.wid === 'soldout') { await S.say('가게 주인', `${ware.wname}? ${ware.desc}`); return; }
    const c = await S.ask('가게 주인', `${ware.wname} — 잉크 방울 ${ware.price}개.\n${ware.desc}`, ['산다', '안 산다']);
    if (c !== 0) { await S.say('가게 주인', '구경만 해도 괜찮아.'); return; }
    if (G.inv.ink < ware.price) { await S.say('가게 주인', '잉크 방울이 모자라.\n풀숲이나 항아리를 뒤져 보라고.'); return; }
    G.inv.ink -= ware.price; G.inv.hp = G.inv.maxHp; S.sfx('heart');
    await S.say(null, '하트 약을 마셨다. 하트가 가득 찼다!');
  },

  async boss_intro(S, G) {
    const b = G.boss;
    await S.wait(0.6);
    await S.say(null, '탑 꼭대기.\n덩굴에 뒤덮인 커다란 멧돼지가 콧김을 뿜는다!');
    await S.say(null, '등에 붙은 덩굴 판이 덜렁거린다.\n…저걸 줄로 걸어 떼어 낼 수만 있다면.');
    S.sfx('roar'); G.shake(0.6, 2);
    S.banner('덩굴갑옷 멧돼지', 2);
    S.music('boss');
    G.bossBar = { ent: b };
    await S.wait(1.2);
    b.start();
  },

  async boar_hint(S) {
    await S.say(null, '멧돼지가 벽에 박혀 버둥거린다!\n등의 덩굴 판이 들썩인다.\n문에 붙어 있던 것처럼 측량 줄로 뜯을 수 있을 것 같다.');
  },

  async boss_dead(S, G) {
    G.flags['boss_' + G.room.area] = true;
    for (const d of Object.values(G.room.doors)) d.open = true;
    stopMusic();
    S.jingle('victory');
    G.bossBar = null;
    G.spawn(new Pickup(128, 100, 'container', { pop: true }));
    G.spawn(new Pickup(100, 100, 'vine', { pop: true }));
    await S.wait(2.2);
    const c = new Chest(128 + 40, 70, 'd1_westmap', 'westmap');
    c.hidden = true; c.solid = false; G.spawn(c); c.reveal(G);
    await S.say(null, '탑 꼭대기에 상자가 하나 남아 있다.');
  },

  async trial_end(S, G) {
    await S.say(null, '선생님이 쓰던 서쪽 지도다.\n위 화면 지도에 선생님의 표시가 겹쳐졌다.');
    await S.say(null, '숲을 가로질러 동쪽으로 가는 "지름길"이 그려져 있다.\n…그런데 그런 길이 정말 있었나?');
    G.flags.trial_done = true;
    G.save();
    S.banner('— 시험판 끝 —', 3);
    await S.wait(2.4);
    await S.say(null, '여기까지 해 주셔서 고맙습니다!\n섬은 계속 돌아다닐 수 있습니다.\n(늪부터는 다음 업데이트에서)');
  },
};

// 책상 위 소포
class Parcel extends Ent {
  constructor(x, y) { super(x, y); this.hw = 10; this.hh = 10; this.solid = false; this.opened = false; this.layer = -1; }
  interact(G) { if (this.opened) { G.say(null, '빈 소포 상자다.'); return true; } G.event('parcel', this); return true; }
  draw(ctx) {
    ctx.fillStyle = SHADES[0]; ctx.fillRect(this.x - 6, this.y - 9, 12, 8);
    ctx.fillStyle = SHADES[this.opened ? 1 : 2]; ctx.fillRect(this.x - 5, this.y - 8, 10, 6);
    if (!this.opened) { ctx.fillStyle = SHADES[0]; ctx.fillRect(this.x - 1, this.y - 8, 2, 6); }
  }
}

// ================= 사람들 =================
export const TALK = {
  async kid(S, G) {
    if (!G.flags.met_bori) await S.say('아이', '할머니는 지붕 까만 집에 있어!\n해변에서 올라오면 바로 보이는 집.');
    else await S.say('아이', '북쪽 바닷가에 깃발 꽂은 사람들이 왔대.\n할머니가 가까이 가지 말래.');
  },
  async bori(S, G) {
    const f = G.flags;
    if (!f.met_bori) {
      f.met_bori = true;
      await S.say('할멈', '배가 안개를 뚫고 들어왔다고?\n…그 까만 먹 녀석 덕분이로구나.');
      await S.say('할멈', '그레이? 1년 전에 왔던 측량사 말이냐.\n서쪽 숲의 옛 측량탑에 오래 머물렀지.\n그러다 어느 날 감쪽같이 사라졌어.');
      await S.say('할멈', '하나만 일러두마.\n여기선 장소에 이름을 붙이지 않는다.\n이름이 생기면, 지도에 실리니까.');
      await S.say('할멈', '숲은 마을 서쪽이다.\n버섯돌이들이 많으니 조심하거라.');
      return;
    }
    if (f.trial_done) { await S.say('할멈', '탑 꼭대기에서 그레이의 지도를 찾았다고?\n…그 사람, 뭘 그렇게 숨기고 싶었을까.'); return; }
    if (G.inv.rope) { await S.say('할멈', '그 줄이면 동쪽 물길도 건너겠구나.\n늪은 안개가 짙으니 조심하고.'); return; }
    await S.say('할멈', '숲은 마을 서쪽이다.\n탑은 숲 깊숙이, 북쪽에 있어.');
  },
  async mira(S, G) {
    const f = G.flags;
    if (!f.met_mira) {
      f.met_mira = true;
      await S.say('미라', '어머, 대륙 사람이네요!\n저도 반년 전에 배가 부서져서 여기 눌러살아요.\n필사가 미라예요.');
      await S.say('미라', '이 마을, 저는 "먹골"이라고 불러요.\n섬 사람들은 이름을 안 붙이지만,\n이름이 없으면 불편하잖아요?');
    }
    if (f.mira_copied) { await S.say('미라', '베껴 둔 지도는 잘 보관하고 있어요.\n걱정 마요. 아무한테도 안 보여 줄게요.'); return; }
    const c = await S.ask('미라', '지도는 잃어버리면 끝이에요.\n제가 한 부 베껴 둘게요. 공짜로요!', ['부탁해요', '괜찮아요']);
    if (c === 0) {
      await S.say('미라', '잠깐만요…');
      S.sfx('select'); await S.wait(0.5); S.sfx('select'); await S.wait(0.5);
      f.mira_copied = true;
      f.mira_copy_memo = memoSnapshot();
      await S.say('미라', '다 됐어요! 원본은 돌려 드릴게요.\n지도가 늘어나면 또 들러요.');
    } else {
      await S.say('미라', '그래요? 마음 바뀌면 언제든 와요.');
    }
  },
  async shop(S) {
    await S.say('가게 주인', '어서 와.\n물건은 계산대 위에 있어. 앞에 서서 Z 버튼.');
  },
  async fisher(S, G) {
    if (!G.flags.fisher1) {
      G.flags.fisher1 = true;
      await S.say('어부', '안개가 밤마다 꼭 같은 때 짙어져.\n등대는 백 년 전에 꺼졌다던데…\n밤에 깜빡이는 걸 봤다니까.');
      return;
    }
    await S.say('어부', '외지 배가 안개를 뚫은 건 처음 봐.\n그 까만 녀석 덕분인가?');
  },
  async villager(S) {
    await S.say('마을 사람', '북쪽 벼랑에 올라가면 낯선 깃발이 보여.\n측량국인가 뭔가 하는 사람들이래.\n섬을 재러 왔다나.');
  },
};

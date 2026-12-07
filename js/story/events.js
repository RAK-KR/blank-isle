// 이야기 장면, 사람들 대사, 아이템 설명
import { ITEM, INK, NPC, BOAT, TILE, HERO } from '../gfx/sprites.js';
import { Npc, Chest, Pickup } from '../actors/objects.js';
import { Ent, moveBox } from '../actors/entity.js';
import { spawnFx, clearFx } from '../core/fx.js';
import { memoSnapshot, addInkMark, copyInk } from '../map/topscreen.js';
import { ChaseCtl } from '../actors/chase.js';
import { SHADES } from '../core/palette.js';
import { stopMusic } from '../core/audio.js';

// ================= 아이템 =================
export const ITEM_INFO = {
  sword: { big: true, img: () => ITEM.sword, apply: (G, inv) => { inv.sword = true; },
    text: '선생님의 측량용 칼을 챙겼다!\nZ 버튼(또는 Space)으로 휘두른다.',
    after: async S => { await S.say(null, '사람이나 물건 앞에서 누르면\n말을 걸거나 살펴본다.'); } },
  rope: { big: true, img: () => ITEM.rope, apply: (G, inv) => { inv.rope = true; if (!inv.slots.b) inv.slots.b = 'rope'; else if (!inv.slots.c) inv.slots.c = 'rope'; },
    text: G => `측량 줄을 얻었다!\n${G.inv.slots.b === 'rope' ? 'X' : 'C'} 버튼으로 바라보는 쪽에 던진다.\n말뚝에 걸면 끌려가서 구덩이를 건넌다.`,
    after: async S => { await S.say(null, '작은 적에게 던지면\n기절시켜 끌어올 수 있다.'); } },
  map: { big: true, img: () => ITEM.map, apply: (G, inv) => { inv.maps[G.room.area] = true; },
    text: G => G.room.area === 'd1' ? '선생님의 탑 도면을 얻었다!\n위 화면에 탑의 방들이 그려졌다.\n구석 메모: "큰 열쇠 — 2층 서쪽 방"'
      : G.room.area === 'd2' ? '기록보관소의 옛 배치도를 얻었다!\n위 화면에 방들이 그려졌다.\n물에 젖어 군데군데 번져 있다.'
      : G.room.area === 'd4' ? '등대 층별 배치도를 얻었다!\n위 화면에 층마다 방들이 그려졌다.'
      : G.room.area === 'd5' ? '동굴 측량도를 얻었다!\n위 화면에 굴들이 그려졌다.'
      : G.room.area === 'd6' ? '요새 배치도를 얻었다!\n위 화면에 방들이 그려졌다.'
      : '인쇄소 작업 배치도를 얻었다!\n위 화면에 방들이 그려졌다.' },
  pen: { big: true, img: () => ITEM.pen, apply: (G, inv) => { inv.pen = true; inv.penMax = inv.penMax || 5; if (!inv.slots.c) inv.slots.c = 'pen'; else if (!inv.slots.b) inv.slots.b = 'pen'; },
    text: G => G.inv.slots.b === 'pen' || G.inv.slots.c === 'pen'
      ? `잉크 펜을 얻었다!\n${G.inv.slots.b === 'pen' ? 'X' : 'C'} 버튼을 누르고 위 화면에 곧은 줄을\n그으면 다리나 벽이 생긴다.`
      : '잉크 펜을 얻었다!\n메뉴(Enter)에서 X나 C 칸에 끼우고\n위 화면에 곧은 줄을 그어 쓴다.',
    after: async (S, G) => {
      G.ink.setEmote('!', 1.2); S.sfx('ink_squeak');
      await S.say(null, '잉크가 펜촉에 폴짝 뛰어들었다 나왔다.\n…펜에 먹이 가득 찼다.');
      await S.say(null, '구덩이 위에 그으면 다리,\n바닥에 그으면 벽이 된다.\n먹은 다섯 칸까지.');
      await S.say(null, '새로 그으면 먼저 그은 것부터\n사라진다. 방을 나가도 사라진다.\n(방향키와 Z로도 그을 수 있다)');
    } },
  divider: { big: true, img: () => ITEM.divider, apply: (G, inv) => { inv.divider = true; if (!inv.slots.c) inv.slots.c = 'divider'; else if (!inv.slots.b) inv.slots.b = 'divider'; },
    text: G => G.inv.slots.b === 'divider' || G.inv.slots.c === 'divider'
      ? `디바이더(두 발 컴퍼스)를 얻었다!\n${G.inv.slots.b === 'divider' ? 'X' : 'C'} 버튼으로 다리 하나를 꽂고,\n한 번 더 누르면 그 자리로 돌아온다.`
      : '디바이더를 얻었다!\n메뉴(Enter)에서 X나 C 칸에 끼우면\n꽂아 둔 자리로 순간이동한다.',
    after: async (S, G) => {
      await S.say(null, '손잡이에 선생님 글씨가 있다.\n"한 발은 기준에, 한 발은 앞으로."');
      await S.say(null, '다리는 같은 방 안에서만 쓸 수 있다.\n방을 나가면 저절로 접힌다.');
    } },
  stonebit: { big: true, img: () => ITEM.stonebit, apply: (G, inv) => { inv.stone = (inv.stone || 0) + 1; },
    text: '보스 전리품 "기준석 파편"을 얻었다!\n디바이더를 더 멀리 꽂을 수 있을 것 같다.\n(마을 해변의 대장장이 둔에게 가져가자)' },
  feather: { big: true, img: () => ITEM.feather, apply: (G, inv) => { inv.feather = (inv.feather || 0) + 1; },
    text: '보스 전리품 "회색 깃털"을 얻었다!\n잉크 펜을 더 길게 그을 수 있을 것 같다.\n(마을 해변의 대장장이 둔에게 가져가자)' },
  eraser: { big: true, img: () => ITEM.eraser, apply: (G, inv) => { inv.eraser = true; if (!inv.slots.c) inv.slots.c = 'eraser'; else if (!inv.slots.b) inv.slots.b = 'eraser'; },
    text: G => G.inv.slots.b === 'eraser' || G.inv.slots.c === 'eraser'
      ? `지우개를 얻었다!\n${G.inv.slots.b === 'eraser' ? 'X' : 'C'} 버튼으로 앞을 문지르면\n먹으로 그린 벽과 먹 괴물이 지워진다.`
      : '지우개를 얻었다!\n메뉴(Enter)에서 X나 C 칸에 끼우면\n먹으로 그린 벽과 먹 괴물을 지운다.',
    after: async S => { await S.say(null, '지우개 귀퉁이에 선생님 글씨가 있다.\n"내가 그린 벽은 내가 지운다."'); } },
  woodchip: { big: true, img: () => ITEM.woodchip, apply: (G, inv) => { inv.wood = (inv.wood || 0) + 1; },
    text: '보스 전리품 "단단한 목판 조각"을 얻었다!\n지우개를 키우는 데 쓸 수 있을 것 같다.\n(마을 해변의 대장장이 둔에게 가져가자)' },
  key: { big: false, apply: (G, inv) => { const a = G.room.area; inv.keys[a] = (inv.keys[a] || 0) + 1; }, text: '작은 열쇠를 얻었다.' },
  bigkey: { big: true, img: () => ITEM.bigkey, apply: (G, inv) => { inv.bigkeys[G.room.area] = true; }, text: G => G.room.area === 'd1' ? '큰 열쇠를 얻었다!\n…도면에 없던 방에 있었다.' : '큰 열쇠를 얻었다!' },
  lamp: { big: true, img: () => ITEM.lamp, apply: (G, inv) => { inv.lamp = true; if (!inv.slots.c) inv.slots.c = 'lamp'; else if (!inv.slots.b) inv.slots.b = 'lamp'; },
    text: G => G.inv.slots.b === 'lamp' || G.inv.slots.c === 'lamp'
      ? `등불을 얻었다! 둘레가 밝아진다.\n${G.inv.slots.b === 'lamp' ? 'X' : 'C'} 버튼으로 앞을 비추면\n꺼진 횃불을 켜고 거미줄을 태운다.`
      : '등불을 얻었다! 둘레가 밝아진다.\n메뉴(Enter)에서 X나 C 칸에 끼우면\n앞을 비춰 횃불을 켜고 거미줄을 태운다.',
    after: async S => { await S.say(null, '등잔 밑에 선생님 글씨가\n작게 새겨져 있다.\n"빛이 닿아야 읽히는 것도 있다."'); } },
  inkcmd: { big: true, img: () => ITEM.inkcmd, apply: (G, inv) => { inv.inkcmd = true; if (!inv.slots.c) inv.slots.c = 'inkcmd'; else if (!inv.slots.b) inv.slots.b = 'inkcmd'; },
    text: G => `잉크에게 심부름을 시킬 수 있게 되었다!\n${G.inv.slots.c === 'inkcmd' ? 'C 버튼' : G.inv.slots.b === 'inkcmd' ? 'X 버튼' : '메뉴에서 칸에 끼우고'}: 잉크가 앞으로 뛰어간다.\n갈대·작은 구멍을 지나 발판을 밟는다.`,
    after: async S => { await S.say(null, '작은 물건은 물어 오기도 한다.\n물과 구덩이 앞에서는 멈춰 버린다.\n(한 번 더 누르면 바로 돌아온다)'); } },
  scale: { big: true, img: () => ITEM.scale, apply: (G, inv) => { inv.scale = (inv.scale || 0) + 1; },
    text: '보스 전리품 "빛나는 비늘"을 얻었다!\n등불을 더 밝게 만들 수 있을 것 같다.\n(마을 해변의 대장장이 둔에게 가져가자)' },
  ink20: { big: false, apply: (G, inv) => { inv.ink = Math.min(999, inv.ink + 20); }, text: '잉크 방울 20개를 얻었다.' },
  piece: { big: true, img: () => ITEM.piece, apply: (G, inv) => { inv.pieces++; if (inv.pieces % 4 === 0) { inv.maxHp += 2; inv.hp = inv.maxHp; } },
    text: G => G.inv.pieces % 4 === 0 ? '하트 조각 네 개가 모였다!\n하트가 하나 늘었다.' : `하트 조각을 얻었다! (${G.inv.pieces % 4}/4)\n네 개를 모으면 하트가 하나 늘어난다.` },
  container: { big: true, img: () => ITEM.container, jingle: 'item', apply: (G, inv) => { inv.maxHp += 2; inv.hp = inv.maxHp; }, text: '하트 그릇을 얻었다!\n하트가 하나 늘었다.' },
  vine: { big: true, img: () => ITEM.vine, apply: (G, inv) => { inv.vine = (inv.vine || 0) + 1; },
    text: '보스 전리품 "질긴 덩굴"을 얻었다!\n측량 줄을 늘이는 데 쓸 수 있을 것 같다.\n(마을 해변의 대장장이 둔에게 가져가자)' },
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
    await S.say('측량국 관리', '그레이 측량사님,\n측량국 원정 계약서입니다.\n여기 이름만 적으시면 됩니다.');
    await S.say('그레이', '…알겠소.');
    S.sfx('select'); await S.wait(0.4); S.sfx('select');
    await S.say('측량국 관리', '제자분도 같이 가시죠?\n견습도 계약서에 이름을 올리면\n수당이 나옵니다.');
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
    await S.say(null, '병에서 먹 방울이 튀어나와\n작업실을 뛰어다닌다!\n붙잡아야 한다!');
  },

  async ink_caught(S, G, runner) {
    S.sfx('ink_squeak');
    G.ink.hidden = false; G.ink.x = runner.x; G.ink.y = runner.y;
    G.flags.has_ink = true;
    await S.say(null, '잡았다!\n먹 방울이 눈을 깜빡이더니\n솔을 빤히 올려다본다.');
    await S.say(null, '이 녀석을 "잉크"라고 부르기로 했다.');
    G.ink.idle = 10;
    await S.wait(0.5);
    await S.say(null, '잉크가 책상 위 바다 지도에\n납작 엎드렸다.\n…그러자 빈칸에 점 하나가 번졌다.');
    G.flags.pro_coord = true;
    S.sfx('ink');
    await S.say(null, '위 화면을 보자. 바다 지도의 그 빈칸,\n바로 한가운데다.\n병뚜껑 안쪽에도 같은 좌표가 있다.');
    G.ink.idle = 0;
    await S.say(null, '벽걸이에 선생님이 두고 간\n측량용 칼이 있다.\n챙겨서 문(아래쪽)으로 나가자.');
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
    await S.say(null, '위 화면은 섬 지도다.\n가 본 곳이 하나씩 채워진다.\n마우스나 손가락으로 메모도 할 수 있다.');
  },

  async forest_doodle(S, G) {
    if (G.flags.sketch_tower) return;
    S.sfx('ink_squeak');
    await S.say(null, '잉크가 갑자기 위 화면 지도로 뛰어들더니\n무언가를 끄적였다.');
    G.flags.sketch_tower = true;
    S.sfx('ink');
    await S.say(null, '숲 북서쪽에 탑 같은 그림이\n흐릿하게 생겼다.\n…가 본 적 없는 곳인데?');
  },

  async tower_enter(S, G, door) {
    await S.say(null, '이끼 낀 돌탑이다. 문이 조금 열려 있다.');
    G.warpTo(door.to, door.ax, door.ay);
  },

  async d1_first(S, G) {
    G.flags.d1_first = true;
    await S.wait(0.4);
    await S.say(null, '안은 서늘하고 먼지 냄새가 난다.\n벽 여기저기에\n선생님 글씨 쪽지가 붙어 있다.');
  },

  async survey(S) {
    await S.say(null, '망가진 측량기다.\n바늘이 섬 한가운데를 가리킨 채\n멈춰 있다.');
  },

  async trap_chest(S, G, chest) {
    await S.say(null, '…빈 상자다?\n도면에는 분명 큰 열쇠가 있다고\n적혀 있었는데.');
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
    await S.say(null, '잉크가 콩콩 뛴 자리에 상자가 있었다.\n…잉크는 이 탑의 진짜 모양을\n알고 있는 것 같다.');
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
    if (G.room.area === 'd2') return EVENTS.queen_intro(S, G);
    if (G.room.area === 'd3') return EVENTS.giant_intro(S, G);
    if (G.room.area === 'd4') return EVENTS.wing_intro(S, G);
    if (G.room.area === 'd5') return EVENTS.twins_intro(S, G);
    if (G.room.area === 'd6') return EVENTS.final_intro(S, G);
    const b = G.boss;
    await S.wait(0.6);
    await S.say(null, '탑 꼭대기.\n덩굴에 뒤덮인 커다란 멧돼지가\n콧김을 뿜는다!');
    await S.say(null, '등에 붙은 덩굴 판이 덜렁거린다.\n…저걸 줄로 걸어 떼어 낼 수만 있다면.');
    S.sfx('roar'); G.shake(0.6, 2);
    S.banner('덩굴갑옷 멧돼지', 2);
    S.music('boss');
    G.bossBar = { ent: b };
    await S.wait(1.2);
    b.start();
  },

  async boss_dead(S, G, boss) {
    if (G.room.area === 'd2') return EVENTS.queen_dead(S, G);
    if (G.room.area === 'd3') return EVENTS.giant_dead(S, G);
    if (G.room.area === 'd4') return EVENTS.wing_dead(S, G);
    if (G.room.area === 'd5') return EVENTS.twins_dead(S, G);
    if (G.room.area === 'd6') return EVENTS.final_dead(S, G, boss);
    G.flags['boss_' + G.room.area] = true;
    for (const d of Object.values(G.room.doors)) d.open = true;
    stopMusic();
    S.jingle('victory');
    G.bossBar = null;
    G.spawnRewards(true, false);
    await S.wait(2.2);
    const c = new Chest(128 + 40, 70, 'd1_westmap', 'westmap');
    c.hidden = true; c.solid = false; G.spawn(c); c.reveal(G);
    G.ink.setEmote('!', 1.6);
    await S.say(null, '흩어진 덩굴 밑동에\n먹으로 쓴 글자가 남아 있다. "G"');
    await S.say(null, '…선생님 글씨다.\n탑 꼭대기에 상자가 하나 남아 있다.');
    await G.revealSecret(S);
  },

  async trial_end(S, G) {
    await S.say(null, '선생님이 쓰던 서쪽 지도다.\n위 화면 지도에 선생님 표시가 겹쳐졌다.');
    await S.say(null, '숲을 가로질러 동쪽으로 가는\n"지름길"이 그려져 있다.\n…그런데 그런 길이 정말 있었나?');
    G.flags.trial_done = true;
    G.save();
    await S.wait(0.4);
    G.ink.setEmote('…', 1.6);
    await S.say(null, '잉크가 지도 동쪽, 늪 쪽을 자꾸 쳐다본다.\n할멈도 늪 이야기를 했었다.\n(마을 동쪽 물길은 줄로 건널 수 있다)');
  },

  // ================= 2단계: 안개 늪 =================
  async bask_meet(S, G) {
    if (G.flags.met_bask) return;
    G.flags.met_bask = true;
    const p = G.player, ink = G.ink;
    p.dir = 'right';
    await S.say(null, '안개 너머에서 발소리가 다가온다.');
    const bask = G.spawn(new Npc(280, 90, 'bask'));
    const o1 = G.spawn(new Npc(300, 74, 'official'));
    const o2 = G.spawn(new Npc(300, 108, 'official'));
    ink.scripted = true;
    S.walk(ink, p.x - 13, p.y - 1, 90);
    await Promise.all([S.walk(bask, p.x + 44, p.y, 45), S.walk(o1, p.x + 64, p.y - 16, 45), S.walk(o2, p.x + 64, p.y + 16, 45)]);
    ink.fear = true; ink.setEmote('…', 99);
    await S.say('감찰관', '안개를 뚫고 배가 들어왔다더니.\n…아이였군.');
    await S.say('감찰관', '견습증.');
    await S.say(null, '솔은 품에서 견습증을 꺼내 내밀었다.');
    await S.say('감찰관', '견습 측량사 솔. 그레이 측량사무소.\n계약은…');
    await S.wait(0.8);
    await S.say('감찰관', '없음.');
    await S.wait(0.6);
    await S.say('감찰관', '…흥미롭군.');
    await S.say('바스크', '측량국 감찰관 바스크다.\n이 섬은 곧 측량국 지도에 실린다.\n지도에 없는 땅은 아무것도 아니니까.');
    const c = await S.ask('바스크', '그레이는 어디 있지?', ['모릅니다', '(입을 다문다)']);
    await S.say('바스크', c === 0 ? '그렇겠지.' : '…스승을 닮았군.');
    await S.say('바스크', '그레이 사무소 견습 하나 추가.\n계약 없음으로 적어 둬.');
    await S.say('측량국 관리', '예.');
    await Promise.all([S.walk(bask, 290, p.y, 55), S.walk(o1, 300, p.y - 16, 55), S.walk(o2, 300, p.y + 16, 55)]);
    bask.dead = true; o1.dead = true; o2.dead = true;
    await S.wait(0.4);
    ink.fear = false; ink.emote = null;
    await S.say(null, '잉크가 솔 다리 뒤에서 덜덜 떨고 있었다.');
    ink.setEmote('!', 1);
    S.sfx('ink_squeak');
    await S.walk(ink, ink.x, ink.y - 30, 100);
    ink.hidden = true;
    S.sfx('scribble');
    addInkMark({ view: 'ow', kind: 'scribble', x: 112, y: 9, rx: 34, ry: 5, seed: 1 });
    await S.wait(1.4);
    await S.say(null, '잉크가 위 화면 지도로 뛰어들어\n북쪽 바닷가를 마구 덧칠했다.\n…저 사람들이 싫은가 보다.');
    G.flags.sketch_archive = true; S.sfx('scribble');
    await S.wait(0.8);
    await S.say(null, '그러고는 늪 북동쪽에\n반쯤 물에 잠긴 집을\n흐릿하게 그려 넣었다.');
    ink.hidden = false; ink.x = p.x; ink.y = p.y - 30;
    await S.walk(ink, p.x - 12, p.y - 2, 90);
    ink.scripted = false;
  },

  async ink_lesson(S, G) {
    if (G.inv.inkcmd) return;
    const ink = G.ink, p = G.player;
    const sw = G.ents.find(e => e.inkSwitch);
    ink.scripted = true; ink.setEmote('!', 1.4); S.sfx('ink_squeak');
    await S.say(null, '잉크가 갈대숲 안쪽을 빤히 보고 있다.');
    await S.walk(ink, 184, 78, 80);
    ink.setEmote('!', 0.8);
    await S.walk(ink, 184, 32, 55);
    if (sw) sw.press(G);
    await S.wait(0.8);
    await S.say(null, '잉크가 갈대 사이로 비집고 들어가\n무언가를 밟았다.\n덜컥— 북쪽 빗장문이 올라간다!');
    await S.walk(ink, 184, 78, 80);
    await S.walk(ink, p.x - 12, p.y - 2, 80);
    ink.scripted = false;
    G.giveItem('inkcmd');
  },

  // ================= 2막 전반: 비 오는 날, 붉은 절벽, 옛 인쇄소 =================
  async rain_start(S, G) {
    G.flags.rain_seen = true; G.flags.raining = true;
    await S.wait(0.5);
    S.sfx('splash');
    await S.say(null, '후두둑— 비가 내리기 시작했다.');
    G.ink.setEmote('sweat', 1.6);
    await S.say(null, '잉크가 솔 머리 위로 뛰어올라\n모자 밑으로 쏙 숨어 버렸다.');
    if (!G.flags.met_mira) {
      // 1막에서 미라를 못 만났어도 2막 반전이 통하도록, 비 오는 길에 스쳐 만남
      G.flags.met_mira = true;
      await S.say(null, '머리에 보따리를 인 여자가\n빗속을 뛰어오다 멈춰 섰다.');
      await S.say('미라', '어머, 대륙 사람이네요!\n저는 필사가 미라예요.\n저도 배가 부서져 눌러사는 처지고요.');
      await S.say('미라', '지도 그리는 분이죠?\n비 그치면 우리 집에 들러요.\n마을 서쪽 동네예요!');
      await S.say(null, '미라는 서쪽으로 뛰어갔다.');
    }
    await S.say(null, '할멈 집에서 비를 피하자.');
  },

  async sleep(S, G, first) {
    await S.fade(1, 0.8);
    await S.wait(0.8);
    G.inv.hp = G.inv.maxHp;
    const nightCopy = first;
    if (first) {
      G.flags.raining = false; G.flags.rain_done = true; G.flags.slept = true;
      G.flags.mira_copy_memo = memoSnapshot();   // 밤사이 누군가 지도를 베낌
      G.topPage = 'chart';
    }
    await S.fade(-1, 0.8);
    S.banner('다음 날 아침', 2);
    await S.wait(1.4);
    if (nightCopy) {
      await S.say(null, '비는 그쳤다.');
      await S.say(null, '…위 화면 지도책이 바다 지도 쪽으로\n펼쳐져 있다.\n어젯밤엔 섬 지도를 펴 두고 잤는데.');
      G.ink.setEmote('!', 2.2);
      await S.say(null, '잉크가 문 쪽을 가만히 노려보고 있다.');
      await S.say('할멈', '잘 잤느냐.\n붉은 절벽 위에 옛 인쇄소가 있다.\n그레이가 자주 드나들던 곳이지.');
    } else await S.say(null, '푹 자고 나니 몸이 가뿐하다.');
  },

  async cave_enter(S, G, door) {
    await S.say(null, '절벽 속으로 굴이 이어진다.\n안은 칠흑같이 깜깜하다.');
    G.warpTo(door.to, door.ax, door.ay);
  },

  async press_enter(S, G, door) {
    await S.say(null, '굴뚝이 달린 낡은 목조 건물.\n문틈에서 먹 냄새가 진하게 풍긴다.');
    G.warpTo(door.to, door.ax, door.ay);
  },

  async d3_first(S, G) {
    G.flags.d3_first = true;
    await S.wait(0.4);
    await S.say(null, '종이와 목판이 산더미처럼 쌓여 있다.\n벽마다 새까만 먹 자국이 번져 있다.');
    G.ink.setEmote('…', 1.6);
    await S.say(null, '잉크가 먹 자국을 유심히 보고 있다.');
  },

  async giant_intro(S, G) {
    const b = G.boss;
    await S.wait(0.6);
    await S.say(null, '조판실 한가운데\n사람 몸집만 한 목판이 우뚝 서 있다.');
    S.sfx('slam'); G.shake(0.6, 2);
    await S.say(null, '목판이 쿵— 하고 걸어 나왔다!\n가슴에 새긴 무늬가 번들거린다.');
    S.banner('목판 거인', 2);
    S.music('boss');
    G.bossBar = { ent: b };
    await S.wait(1.2);
    b.start();
  },

  async giant_dead(S, G) {
    G.flags.boss_d3 = true;
    for (const d of Object.values(G.room.doors)) d.open = true;
    stopMusic();
    S.jingle('victory');
    G.bossBar = null;
    G.spawnRewards(true, false);
    await S.wait(2.4);
    await S.say(null, '목판 거인이 조각조각 흩어졌다.\n부서진 판 뒷면에 무언가 새겨져 있다.');
    await S.say('목판 글씨', '"측량국 전진 캠프 — 북쪽 바닷가.\n사본은 감찰관 천막에."');
    await S.say(null, '판 귀퉁이에 "G"가 새겨져 있다.\n…선생님이 숨겨 둔 판이었다.');
    const ink = G.ink, p = G.player;
    ink.scripted = true; ink.setEmote('!', 1.5); S.sfx('ink_squeak');
    await S.walk(ink, ink.x, ink.y - 30, 100);
    ink.hidden = true; S.sfx('scribble');
    addInkMark({ view: 'ow', kind: 'circle', x: 112, y: 10, rx: 40, ry: 9, seed: 3 });
    await S.wait(1.4);
    ink.hidden = false; ink.x = p.x; ink.y = p.y - 30;
    await S.walk(ink, p.x - 12, p.y - 2, 90); ink.scripted = false;
    await S.say(null, '잉크가 위 화면 북쪽 바닷가에\n동그라미를 쳤다.');
    G.save();
    await S.say(null, '인쇄소 앞에서 북쪽으로\n오솔길이 나 있었다.');
    await G.revealSecret(S);
  },

  // ================= 3막: 중앙산, 기준점 동굴 =================
  async cave5_enter(S, G, door) {
    await S.say(null, '산허리에 뚫린 굴.\n입구 돌에 십자 표시가 새겨져 있다.');
    G.warpTo(door.to, door.ax, door.ay);
  },
  async d5_first(S, G) {
    G.flags.d5_first = true;
    await S.wait(0.4);
    await S.say(null, '서늘한 바람이 굴 안쪽에서 불어온다.\n벽마다 옛 측량 표시가 남아 있다.');
    G.ink.setEmote('!', 1.2);
    await S.say(null, '잉크가 표시를 하나하나\n코로 짚어 보고 있다.');
  },
  async twins_intro(S, G) {
    const b = G.boss;
    await S.wait(0.6);
    await S.say(null, '굴 끝, 양쪽 벽에\n똑같은 돌기둥이 하나씩 서 있다.');
    S.sfx('slam'); G.shake(0.6, 2);
    await S.say(null, '두 기둥이 함께 땅을 울렸다!\n…서로 너무 멀리 떨어져 있다.');
    S.banner('쌍둥이 기준석', 2);
    S.music('boss');
    G.bossBar = { ent: b };
    await S.wait(1.2);
    b.start();
  },
  async twins_dead(S, G) {
    const f = G.flags;
    f.boss_d5 = true; G.save();
    for (const d of Object.values(G.room.doors)) d.open = true;
    stopMusic(); S.jingle('victory');
    G.bossBar = null;
    G.spawnRewards(true, false);
    await S.wait(2.4);
    await S.say(null, '두 기준석이 무너져 내렸다.\n깨진 밑동에 "G" 표시가 새겨져 있다.');
    await S.say(null, '북쪽 벽 너머로 바람 소리가 난다.');
    G.ink.setEmote('!', 1.4);
    await S.say(null, '…산꼭대기로 이어지는 길이다.');
    await G.revealSecret(S);
  },

  // ================= 3막: 잉크샘 요새, 마지막 =================
  async d6_first(S, G) {
    G.flags.d6_first = true;
    await S.wait(0.4);
    await S.say(null, '요새 안은 먹 냄새로 가득하다.\n바닥 틈마다 잉크샘의 먹이 배어 나온다.');
    G.ink.setEmote('!', 1.4);
    await S.say(null, '잉크의 몸빛이 한결 진해졌다.');
  },
  async final_intro(S, G) {
    const b = G.boss;
    await S.wait(0.6);
    await S.say(null, '잉크샘.\n시커먼 먹이 끝없이 솟아오른다.');
    await S.say('바스크', '…계약 없는 견습.\n결국 여기까지 왔군.');
    await S.say('바스크', '지도에 없는 땅은 아무것도 아니다.\n이 샘도, 이 섬도, 그 까만 것도.');
    await S.say('바스크', '그레이는 섬의 먹으로\n파수꾼을 세웠다지. 좋은 수다.\n…나도 그렇게 하지.');
    S.sfx('roar'); G.shake(0.8, 3);
    await S.say(null, '바스크가 샘의 먹을 붓에 찍어\n거대한 짐승을 그려 냈다!');
    await S.say(null, '…먹으로 그린 다리다.\n바스크 허리춤에는 물병이 주렁주렁.');
    S.banner('먹짐승', 2);
    S.music('boss');
    G.bossBar = { ent: b };
    await S.wait(1.2);
    b.start();
  },
  async final_phase2(S, G, b) {
    await S.wait(0.8);
    await S.say(null, '먹짐승이 샘 속으로 녹아내렸다.');
    await S.say('바스크', '…그렇다면 내 손으로 하지.');
    await S.say('바스크', '그 까만 것부터 지워 주마.\n물에 젖은 지도는 아무것도 아니니까.');
    G.ink.setEmote('sweat', 2);
    S.banner('감찰관 바스크', 2);
    b.stage = 'bask'; b.state = 'move'; b.st = 0;
  },
  async final_dead(S, G, boss) {
    const f = G.flags, ink = G.ink, p = G.player;
    f.boss_d6 = true; G.save();
    for (const d of Object.values(G.room.doors)) d.open = true;
    G.bossBar = null;
    const bx = boss ? boss.kx : 128, by = boss ? boss.ky : 48;
    const bask = G.spawn(new Npc(bx, by, 'bask'));
    await S.wait(1.0);
    await S.say('바스크', '…아직이다.');
    await S.say(null, '바스크가 품에서 지도를 꺼내 펼쳤다.');
    await S.say('바스크', '…북쪽 수로? 물에 잠긴 수로로\n본대를 보냈다고?');
    await S.say('바스크', '필사가 녀석… 가짜를 쥐여 줬군.');
    ink.setEmote('sweat', 2);
    await S.say('바스크', '그렇다면 진짜를 넣으면 되지.\n…그 까만 것 말이다.');
    // 낚아챔
    ink.scripted = true;
    S.sfx('swing');
    await S.walk(bask, ink.x, ink.y, 160);
    ink.hidden = true; S.sfx('ink_squeak');
    await S.say(null, '바스크가 잉크를 움켜쥐었다!');
    S.sfx('collapse'); G.shake(1.0, 3);
    await S.say(null, '잉크샘이 무너지기 시작했다!');
    await S.walk(bask, 128, 20, 110);
    bask.dead = true;
    await S.say(null, '바스크가 잉크를 들고\n북쪽 등기실로 달아났다! 쫓아가자!');
    await S.fade(1, 0.4);
    G.enterRoom('d6:1:1,-1', 128, 156);
    G.player.dir = 'up';
    await S.fade(-1, 0.4);
  },

  // ---------- 마지막 추격: 방(구간)마다 시작 ----------
  async chase_start(S, G) {
    const f = G.flags, ink = G.ink, spec = G.room.def.chase;
    ink.reset(); ink.scripted = true; ink.hidden = true;     // 잉크는 바스크 품에
    G.inv.hp = Math.max(G.inv.hp, 2);
    S.music('boss');
    G.player.dir = 'up';
    const ctl = G.spawn(new ChaseCtl(G, spec));
    const key = 'chase_said_' + spec.kind;
    if (!f[key]) {
      f[key] = true;
      if (spec.kind === 'corridor') { await S.say(null, '지나온 바닥이 무너져 내린다!\n멈추지 말고 달리자.'); await S.say(null, '바스크가 뒤로 물병을 던진다.\n바닥에 그림자가 생기면 조심.'); }
      if (spec.kind === 'tide') await S.say(null, '먹물이 밀려왔다 빠지기를 되풀이한다.\n빠졌을 때 섬에서 섬으로 건너자.');
      if (spec.kind === 'hall') {
        S.sfx('ink_squeak');
        await S.say(null, '잉크가 바스크 얼굴에\n먹을 뿜었다!');
        await S.say('바스크', '…크윽, 앞이…!');
        await S.say(null, '눈이 먼 바스크가 홀을 헤맨다.\n등기함을 찾기 전에 붙잡자!');
      }
    } else G.toast({ corridor: '무너지는 회랑', tide: '밀물 수조', hall: '등기실' }[spec.kind]);
    return ctl;
  },
  async chase_fail(S, G) {
    S.sfx('slam');
    await S.say('바스크', '등기한다…!\n빈칸의 섬, 측량국 제출…!');
    await S.say(null, '안 돼! 한 번 더!');
    G.restartChase();
  },
  async chase_caught(S, G, chaser) {
    const f = G.flags, p = G.player, ink = G.ink;
    f.race_done = true;
    stopMusic();
    for (const e of G.ents) if (e.chase || e.constructor.name === 'ChaseCtl') e.dead = true;
    const bx = chaser.x, by = chaser.y;
    chaser.dead = true;
    const bask = G.spawn(new Npc(bx, by, 'bask'));
    S.sfx('slam'); G.shake(0.4, 2);
    await S.say(null, '솔이 바스크의 외투 자락을\n붙잡았다!');
    await S.say(null, '바스크가 넘어지며 잉크를 놓쳤다.');
    ink.hidden = false; ink.x = bx; ink.y = by - 6; ink.scripted = true; ink.setEmote('!', 1.4); S.sfx('ink_squeak');
    await S.walk(ink, (p.x + bx) / 2, Math.min(p.y, by) - 4, 90);
    await S.say('바스크', '…그 까만 것이 지도라니.\n그레이 녀석…');
    await S.say(null, '바스크가 그 자리에 주저앉았다.');
    await S.wait(0.4);
    await S.say(null, '이제 진짜 지도를 넣을 차례다.');
    S.sfx('ink_squeak');
    await S.walk(ink, 120, 46, 60);
    await S.say(null, '잉크가 등기함 위 빈 종이로\n폴짝 뛰어올랐다.');
    await S.say(null, '…늘 그렇게 자던 것처럼\n종이 위에 납작 엎드렸다.');
    ink.flat = true; ink.mode = 'follow';
    f.ink_map = true;
    S.sfx('scribble'); G.shake(0.5, 1);
    await S.wait(1.0);
    G.topPage = 'final';
    S.sfx('scribble');
    await S.say(null, '먹이 종이 끝까지 번져 나간다.\n길, 숲, 늪, 절벽, 산…\n빈칸 없는 섬 지도가 되었다.');
    await EVENTS.ending(S, G);
  },
  async ending(S, G) {
    const f = G.flags;
    await S.say('그레이', '…잘했다.');
    const grey = G.spawn(new Npc(128, 190, 'grey'));
    await S.walk(grey, 150, 146, 50);
    await S.say(null, '선생님이 마을 사람들과 함께\n들어왔다. 할멈, 하로, 아이…\n미라도 있다.');
    await S.say('그레이', '등대 불은 하로에게 맡겼다.\n…이제 소유자 칸이 남았다.');
    await S.say('할멈', '지도에 실리면… 이름이 필요하겠구먼.');
    await S.say('할멈', '좋다. 오늘 처음으로\n이름을 붙이자.');
    f.names = true;
    S.sfx('scribble');
    await S.say(null, '위 화면 지도에 사람들이\n이름을 하나씩 적어 넣는다.');
    await S.wait(3.2);
    const c = await S.ask('그레이', '소유자 칸에는 누구 이름을 쓰겠느냐.', ['먹골 사람들', '솔', '잉크']);
    if (c === 0) await S.say('할멈', '…우리 이름이라.\n고맙다, 꼬마 측량사.');
    else if (c === 1) { await S.say('그레이', '…그것도 네 선택이다.'); await S.say(null, '솔은 잠깐 펜을 멈췄다가\n"먹골 사람들"이라고 고쳐 썼다.'); }
    else { await S.say(null, '잉크가 종이 위에서 꼬물거렸다.\n…싫다는 것 같다.'); await S.say(null, '솔은 "먹골 사람들"이라고 썼다.'); }
    f.owner = '먹골 사람들';
    S.sfx('slam');
    await S.say('등기함', '"등기 완료.\n빈칸의 섬 — 소유자: 먹골 사람들.\n봉인."');
    await S.say('미라', '…이걸로 우리 배도 풀려나겠지.\n고마워, 솔. 그리고 미안해.');
    await S.say(null, '안개가 걷히기 시작했다.');
    f.ending_done = true;
    G.save();
    await S.fade(1, 1.2);
    G.startCredits();
  },
  async registry_touch(S, G) {
    await S.say(null, '봉인된 왕립 등기함.\n소유자 칸에 "먹골 사람들"이라고\n적혀 있다.');
  },

  // ================= 3막: 산 정상, 미라, 가짜 길 =================
  async summit_first(S, G) {
    G.flags.summit_seen = true;
    await S.wait(0.5);
    await S.say(null, '산꼭대기.\n섬 전체가 한눈에 내려다보인다.');
    await S.say(null, '동쪽 아래 칼데라 안, 잉크샘 위에\n측량국 요새가 시커멓게 서 있다.');
    G.ink.setEmote('…', 1.6);
    await S.say(null, '한가운데 십자 표시가 새겨진\n돌이 하나 서 있다.');
  },
  async baseline(S, G) {
    const f = G.flags, ink = G.ink, p = G.player;
    if (f.fake_done) { await S.say(null, '옛 기준점이다.\n섬 지도는 여기서 시작해서\n여기서 끝난다.'); return; }
    if (f.map_full) { await EVENTS.mira_summit(S, G); return; }
    await S.say(null, '돌에 새겨진 십자 표시.\n선생님 지도의 기준점이다.');
    ink.scripted = true; ink.setEmote('!', 1.2); S.sfx('ink_squeak');
    const st = G.ents.find(e => e.constructor.name === 'BaseStone');
    await S.walk(ink, st.x, st.y - 20, 80);
    await S.say(null, '잉크가 기준점 위에 폴짝 올라앉았다.');
    S.sfx('scribble'); G.shake(0.4, 1);
    f.map_full = true;
    await S.wait(1.2);
    S.sfx('scribble');
    await S.say(null, '위 화면 섬 지도가 저절로\n빈칸 없이 채워졌다.\n가 보지 않은 곳까지.');
    await S.say(null, '…잉크는 정말로 이 섬의 지도다.');
    await S.walk(ink, p.x - 12, p.y - 2, 80); ink.scripted = false;
    G.save();
    await EVENTS.mira_summit(S, G);
  },
  async mira_summit(S, G) {
    const f = G.flags, p = G.player, ink = G.ink;
    await S.wait(0.6);
    await S.say('???', '솔…!');
    const mira = G.spawn(new Npc(250, 125, 'mira'));
    await S.walk(mira, p.x + 34, p.y, 50);
    p.dir = 'right';
    ink.fear = true;
    await S.say('미라', '여기까지 왔구나.\n…다 알지? 네 지도, 내가 베꼈어.\n측량국에 넘기려고.');
    const c = await S.ask('미라', '', ['왜요?', '…']);
    if (c === 0) await S.say('미라', '우리 집 배가 측량국에 잡혀 있어.\n빚도 있고. 지도를 넘기면\n다 풀어 준다고 했어.');
    else await S.say('미라', '…변명은 안 할게.\n우리 집 배하고 빚이 측량국에\n잡혀 있어.');
    await S.say('미라', '바스크가 내일 아침 본대를 끌고\n잉크샘 요새로 들어가.\n내가 가져갈 네 새 지도를 보고.');
    await S.say(null, '선생님은 틀린 지도를 퍼뜨려\n측량국을 속였다.');
    await S.say(null, '…선생님처럼 해 보자.');
    ink.fear = false; ink.setEmote('!', 1.4); S.sfx('ink_squeak');
    await S.say('미라', '…가짜 길을 그려 주겠다고?\n본대를 엉뚱한 데로 보내자는 거구나.');
    await S.say(null, '캠프에서 출발해 북쪽 수로로\n빠지는 길. 밀물이면 물에 잠기는 곳이다.\n요새 성문 근처는 지나지 않게.');
    G.topPage = null;
    await new Promise(res => { G.fakeMode = { tries: 0, guide: false, resolve: res }; });
    await S.wait(0.4);
    await S.say('미라', '…북쪽 수로. 밀물이면 다 잠기는 곳.\n그럴듯해.');
    await S.say('미라', '알고 넘길게. 이번엔 알면서.');
    await S.say('미라', '본대가 빠지면 성문엔 몇 명 안 남아.\n…솔, 조심해.');
    f.fake_done = true; G.save();
    await S.walk(mira, 260, p.y + 10, 55);
    mira.dead = true;
    await S.say(null, '미라는 가짜 길이 그려진 지도를\n품에 안고 동쪽으로 내려갔다.');
  },
  async army_gone(S, G) {
    G.flags.army_gone_seen = true;
    await S.wait(0.4);
    await S.say(null, '성문 앞이 텅 비었다.\n멀리 북쪽에서 행군 소리가 들린다.');
    G.ink.setEmote('!', 1.2);
    await S.say(null, '…본대가 북쪽 수로로 갔다.');
  },
  async fortress_enter(S, G, door) {
    await S.say(null, '잉크샘 요새.\n성문 틈으로 진한 먹 냄새가 흘러나온다.');
    G.ink.setEmote('…', 1.6);
    await S.say(null, '잉크가 솔 손등에 몸을 꼭 붙였다.');
    G.warpTo(door.to, door.ax, door.ay);
  },

  // ================= 2막 후반: 등대곶, 등대, 선생님 =================
  async cape_wall(S, G) {
    await S.say(null, G.flags.camp_done ? '길을 먹 벽이 가로막고 있다.\n오솔길에서 본 것과 같은 먹이다.' : '길을 먹 벽이 가로막고 있다.\n누군가 일부러 그어 놓은 먹이다.');
    if (!G.inv.eraser) await S.say(null, '이대로는 지나갈 수 없다.');
  },
  async lighthouse_enter(S, G, door) {
    await S.say(null, '백 년 전에 꺼졌다는 등대.\n…꼭대기 유리 너머가 희미하게 밝다.');
    G.ink.setEmote('!', 1.4); S.sfx('ink_squeak');
    await S.say(null, '잉크가 등대 꼭대기를 올려다보며\n몸을 부르르 떨었다.\n무서워서가 아닌 것 같다.');
    G.warpTo(door.to, door.ax, door.ay);
  },
  async d4_first(S, G) {
    G.flags.d4_first = true;
    await S.wait(0.4);
    await S.say(null, '등대 안은 습하고 바닷바람이 샌다.\n계단마다 새 먹 자국이 묻어 있다.');
  },
  async d4_fog(S, G) {
    G.flags.d4_fog_seen = true;
    await S.wait(0.3);
    await S.say(null, '바닥이 뚫려 아래로 바다가 보인다.\n…안개가 짙어지는 틈에 무언가\n떠오르는 것 같다.');
    G.ink.setEmote('…', 1.4);
  },
  async wing_intro(S, G) {
    const b = G.boss;
    await S.wait(0.6);
    await S.say(null, '꼭대기 등불실.\n커다란 등불이 천천히 돌고 있다.');
    S.sfx('gust'); G.shake(0.5, 2);
    await S.say(null, '등불 그림자 속에서\n회색 날개가 펼쳐졌다!');
    await S.say(null, '…앞만 보고 내리꽂을 기세다.');
    S.banner('회색 날개', 2);
    S.music('boss');
    G.bossBar = { ent: b };
    await S.wait(1.2);
    b.start();
  },
  async wing_dead(S, G) {
    const f = G.flags, p = G.player, ink = G.ink;
    f.boss_d4 = true; G.save();          // 긴 장면 도중 새로고침해도 보스를 다시 잡지 않게
    for (const d of Object.values(G.room.doors)) d.open = true;
    stopMusic();
    S.jingle('victory');
    G.bossBar = null;
    G.penClear();
    G.spawnRewards(true, false);
    await S.wait(2.4);
    await S.say(null, '회색 날개가 먹물로 흩어졌다.');
    await S.wait(0.6);
    S.sfx('door');
    await S.say('???', '…역시 왔구나.');
    const grey = G.spawn(new Npc(128, 190, 'grey'));
    ink.scripted = true;
    await S.walk(grey, 128, 128, 40);
    p.dir = 'down';
    await S.say('그레이', '솔.');
    await S.say(null, '선생님이다.\n1년 전보다 많이 야위었다.');
    await S.say('그레이', '그 녀석은 내가 그린 거다.\n등불을 지키라고.\n…미안하다. 많이 다쳤지.');
    await S.say('그레이', '탑의 멧돼지, 서고의 여왕,\n인쇄소의 목판도 내가 깨웠다.\n섬의 먹으로.');
    await S.say('그레이', '측량국이 내 단서에 손대지 못하게.\n줄과 등불과 지우개를 쥔 사람만\n넘어오도록 했다.');
    await S.say('그레이', '…산의 기준석 둘도 마찬가지다.\n두 발로 함께 디딜 줄 알아야 한다.');
    ink.setEmote('!', 2); S.sfx('ink_squeak');
    await S.walk(ink, 128, 120, 80);
    await S.say(null, '잉크가 선생님 발치로 달려가\n빙빙 돌았다.');
    await S.say('그레이', '잘 지냈구나.\n…솔, 이 녀석이 뭔지 아느냐.');
    const c = await S.ask('그레이', '', ['먹 정령이요', '…모르겠어요']);
    await S.say('그레이', c === 0 ? '반만 맞았다.' : '그럴 테지.');
    await EVENTS.grey_truth(S, G, grey);
  },
  async grey_again(S, G) {
    await S.wait(0.5);
    const grey = G.ents.find(e => e.id === 'grey');
    await S.say('그레이', '…어디까지 말했더라.');
    await EVENTS.grey_truth(S, G, grey);
  },
  async grey_truth(S, G, grey) {
    const f = G.flags, ink = G.ink, p = G.player;
    await S.say('그레이', '처음부터 말하마.\n측량국은 이 섬을 가지려 한다.\n잉크샘의 먹 때문이지.');
    await S.say('그레이', '나는 측량국과 계약했다.\n그러니 내가 지도를 완성해 등기함에\n넣으면, 섬은 측량국 것이 된다.');
    await S.say('그레이', '원정대는 내 지도를 몰래 베꼈다.\n그래서 일부러 틀리게 그렸다.\n진짜 길은 등불로만 읽히게 했고.');
    await S.say('그레이', '진짜 완성 지도는 이미 그렸다.\n빼앗기지 않으려고 그 지도를\n다시 먹으로 녹였다.');
    await S.say('그레이', '녹인 먹을 병에 담아 너에게 보냈다.');
    ink.setEmote('…', 3);
    await S.wait(0.8);
    await S.say('그레이', '그게 잉크다.');
    await S.wait(0.6);
    await S.say(null, '잉크가 솔을 올려다보았다.');
    await S.say('그레이', '나는 여기를 떠날 수 없다.\n이 등불이 꺼지면 안개가 걷히고\n측량국 함대가 들어온다.');
    const c = await S.ask('그레이', '왜 너를 불렀는지 아느냐.', ['…', '계약서요?']);
    await S.say('그레이', c === 1 ? '그래. 계약서.' : '…계약서다.');
    await S.say('그레이', '그날 네 펜을 빼앗은 건\n네가 미워서가 아니었다.');
    await S.say('그레이', '이 섬 지도를 낼 수 있는 사람은\n계약서에 이름이 없는 사람뿐이다.\n…너 하나다.');
    f.grey_met = true; f.act2_done = true;
    G.save();
    await S.say('그레이', '섬 한가운데 중앙산 꼭대기에\n옛 기준점이 있다. 지도는 거기서\n시작해서 거기서 끝난다.');
    await S.say('그레이', '마을 북쪽 산길로 올라가거라.\n산지기에게는 내가 말해 두마.');
    ink.scripted = true; ink.setEmote('!', 1.2); S.sfx('ink_squeak');
    await S.walk(ink, ink.x, ink.y - 30, 100);
    ink.hidden = true; S.sfx('scribble');
    addInkMark({ view: 'ow', kind: 'circle', x: 128, y: 72, rx: 18, ry: 12, seed: 6 });
    await S.wait(1.4);
    ink.hidden = false; ink.x = p.x; ink.y = p.y - 30;
    await S.walk(ink, p.x - 12, p.y - 2, 90); ink.scripted = false;
    await S.say(null, '잉크가 위 화면 섬 한가운데에\n동그라미를 쳤다.');
    await S.say('그레이', '그리고… 이름 칸은 비워 두어라.\n누구 이름을 쓸지는\n네가 정해라.');
    G.save();
    // 장면 나눔: 글자 없이 어둡게, 잠깐 고요
    stopMusic();
    await S.fade(1, 1.2);
    await S.wait(1.6);
    await S.fade(-1, 1.0);
    S.music(G.room.music);
    await G.revealSecret(S);
  },

  // ================= 2막 중반: 측량국 캠프 =================
  async north_wall(S, G) {
    await S.say(null, '길 한가운데 먹 벽이 서 있다.\n인쇄소에서 본 것과 같은 먹이다.');
    if (G.ink) G.ink.setEmote('!', 1.4);
    if (!G.inv.eraser) await S.say(null, '이대로는 지나갈 수 없다.');
  },
  async north_coast(S, G) {
    G.flags.north_coast_seen = true;
    await S.wait(0.4);
    await S.say(null, '바닷가 너머로 천막들이 보인다.\n측량국 깃발이 바람에 펄럭인다.');
    G.ink.fear = true; G.ink.setEmote('sweat', 1.6);
    await S.say(null, '잉크가 솔 다리 뒤로 숨었다.');
    G.ink.fear = false;
  },
  async camp_first(S, G) {
    G.flags.camp_first = true;
    await S.wait(0.4);
    await S.say(null, '측량국 전진 캠프다.\n울타리 문을 창병 둘이 지키고 있다.');
    await S.say(null, '창병 앞 바닥의 점 무늬가\n창병이 보고 있는 곳이다.\n저 안에 들어가면 들킨다.');
    G.ink.setEmote('…', 1.6);
  },
  async copy_found(S, G) {
    const f = G.flags;
    if (!f.mira_copy_memo) f.mira_copy_memo = memoSnapshot();
    if (f.copy_seen) {
      G.topPage = 'copy';
      await S.say(null, '솔의 지도 사본이다.\n잉크가 새까맣게 덧칠해 놓았다.');
      if (!f.papers_seen) await S.say(null, '옆 책상의 서류도 살펴보자.');
      return;
    }
    f.copy_seen = true;
    await S.say(null, '책상 위에 섬 지도가 펼쳐져 있다.\n…어디서 많이 본 지도다.');
    G.topPage = 'copy'; S.sfx('page');
    await S.wait(0.9);
    const n = copyInk();
    if (n > 30) await S.say(null, '위 화면 지도에 적은 메모까지\n획 하나 틀리지 않고 베껴져 있다.');
    else await S.say(null, '가 본 길이 빠짐없이 옮겨져 있다.\n솔의 지도책을 그대로 베낀 것이다.');
    await S.say(null, '구석에 작은 글씨.\n"필사 — M. 측량국 제출용."');
    const ink = G.ink, p = G.player;
    ink.scripted = true; ink.fear = false; ink.setEmote('!', 1.2); S.sfx('ink_squeak');
    await S.walk(ink, ink.x, ink.y - 30, 110);
    ink.hidden = true; S.sfx('scribble');
    addInkMark({ view: 'copy', kind: 'hatch', x: 110, y: 80, rx: 104, ry: 62, seed: 7 });
    await S.wait(0.6); S.sfx('scribble');
    await S.wait(0.4); S.sfx('scribble');
    await S.wait(1.4);
    ink.hidden = false; ink.x = p.x; ink.y = p.y - 30;
    await S.walk(ink, p.x - 12, p.y - 2, 90); ink.scripted = false;
    await S.say(null, '잉크가 사본 위를 새까맣게\n덧칠해 버렸다.');
    if (f.papers_seen) await EVENTS.tent_escape(S, G);
    else await S.say(null, '옆 책상에도 서류가 쌓여 있다.');
  },
  async camp_papers(S, G) {
    const f = G.flags;
    await S.say(null, '서류 더미. 글씨가 전부 번져 있다.\n천막 틈으로 빗물이 샌 모양이다.');
    if (f.papers_seen) return;
    f.papers_seen = true;
    await S.say(null, '번진 글씨 사이로 몇 글자가 겨우 보인다.\n"…견습… 계약 없음…\n…지도책은 밤에…"');
    await S.say(null, '맨 아래 서명만은 또렷하다.\n"보고자: 필사가 미라"');
    G.ink.setEmote('?', 1.6);
    await S.say(null, '미라 집 앞 표지판도\n이렇게 번져 있었다.');
    if (f.copy_seen) await EVENTS.tent_escape(S, G);
    else await S.say(null, '가운데 책상에 지도가 펼쳐져 있다.');
  },
  async tent_escape(S, G) {
    const f = G.flags, p = G.player, ink = G.ink;
    await S.wait(0.5);
    S.sfx('door');
    await S.say(null, '천막 밖에서 발소리가 다가온다!');
    await S.say('바스크', '…사본은 책상 위에 두었겠지.');
    await S.say('측량국 창병', '예. 필사가가 새벽에 가져왔습니다.');
    ink.fear = true; ink.setEmote('sweat', 2);
    await S.say(null, '솔은 천막 뒤쪽 자락을 들추고\n밖으로 기어 나갔다.');
    ink.scripted = true;
    S.walk(ink, 176, 44, 90);
    await S.walk(p, 184, 50, 80);
    ink.scripted = false; ink.fear = false;
    f.camp_escaped = true;
    G.topPage = null;
    await S.fade(1, 0.5);
    G.enterRoom('ow:4,1', 40, 100);
    p.dir = 'right';
    await S.fade(-1, 0.5);
  },
  async haro_meet(S, G) {
    const f = G.flags;
    f.met_haro = true; G.save();
    await S.wait(0.5);
    await S.say('하로', '어이, 꼬마!\n측량국 천막에서 기어 나오다니\n간도 크구나.');
    await S.say('하로', '나는 뱃사공 하로다.\n할멈 심부름으로 고기 잡으러 왔지.');
    const c = await S.ask('하로', '그놈들 오기 전에 마을로 가자.\n타라!', ['타요', '조금 있다가']);
    if (c === 0) await EVENTS.boat_ride(S, G, 'ow:4,7', 104, 108);
  },
  async boat_ride(S, G, to, x, y) {
    const first = to === 'ow:4,7' && !G.flags.camp_done;
    if (first) G.flags.camp_done = true;      // 옮기기 전에 표시해야 도착하자마자 저장됨
    await S.fade(1, 0.6);
    S.sfx('splash');
    await S.wait(0.6);
    G.enterRoom(to, x, y);
    G.player.dir = 'up';
    S.banner(to === 'ow:4,7' ? '남쪽 해변' : '캠프 뒤 바위 해안', 1.6);
    await S.fade(-1, 0.6);
    if (first) {
      await S.say('하로', '다 왔다.\n그 까만 녀석이랑 잘 다녀라.');
      await S.say(null, '…미라를 만나 봐야겠다.');
    }
  },
  async mira_gone(S, G) {
    G.flags.mira_gone_seen = true;
    await S.wait(0.4);
    await S.say(null, '필사방이 텅 비어 있다.\n책상 위에 쪽지가 한 장 놓여 있다.');
  },
  async mira_note(S, G) {
    const f = G.flags;
    await S.say('쪽지', '"솔에게. 급한 일로 잠시 떠나요.\n지도는 잘 간수해요. 정말로요.\n— 미라"');
    if (f.mira_note_done) return;
    f.mira_note_done = true;
    await S.say(null, '이 쪽지의 글씨는 번지지 않았다.\n…비를 맞지 않았을 뿐이다.');
    const ink = G.ink, p = G.player;
    ink.scripted = true; ink.setEmote('!', 1.2); S.sfx('ink_squeak');
    await S.walk(ink, ink.x, ink.y - 30, 100);
    ink.hidden = true; S.sfx('scribble');
    addInkMark({ view: 'ow', kind: 'circle', x: 240, y: 55, rx: 15, ry: 12, seed: 4 });
    await S.wait(1.4);
    ink.hidden = false; ink.x = p.x; ink.y = p.y - 30;
    await S.walk(ink, p.x - 12, p.y - 2, 90); ink.scripted = false;
    await S.say(null, '잉크가 위 화면 동쪽 곶에\n동그라미를 쳤다.\n어부가 말한, 밤마다 깜빡이는 등대다.');
    G.save();
    await S.say(null, '등대곶은 늪 동쪽 끝에서\n북쪽으로 올라가는 길이다.');
  },

  async archive_enter(S, G, door) {
    await S.say(null, '물에 반쯤 잠긴 돌 건물이다.\n문틈으로 서늘한 바람이 새어 나온다.');
    G.warpTo(door.to, door.ax, door.ay);
  },

  async d2_first(S, G) {
    G.flags.d2_first = true;
    await S.wait(0.4);
    await S.say(null, '눅눅한 종이 냄새가 난다.\n섬사람들이 옛 기록을 모아 두던 곳 같다.');
  },

  async d2_dark(S, G) {
    G.flags.d2_dark_seen = true;
    await S.wait(0.3);
    await S.say(null, '깜깜하다. 발밑이 거의 보이지 않는다.\n…잉크 둘레만 희미하게 밝다.');
    if (G.inv.inkcmd && !G.inv.lamp) { G.ink.setEmote('!', 1.2); await S.say(null, '잉크를 앞으로 보내면\n가는 길을 비춰 줄지도 모른다.'); }
  },

  async d2_bridge_dark(S, G) {
    G.flags.d2_bridge_seen = true;
    await S.wait(0.3);
    await S.say(null, '발밑이 온통 낭떠러지 같다.\n…빛이 있어야 길이 보일 것 같다.');
    if (G.inv.inkcmd) { G.ink.setEmote('…', 1.4); }
  },

  async queen_intro(S, G) {
    const b = G.boss;
    await S.wait(0.6);
    await S.say(null, '가장 깊은 서고.\n머리 위 어둠 속에서\n책장 넘기는 소리가 난다.');
    G.ink.setEmote('!', 1.5);
    await S.say(null, '네 귀퉁이에 꺼진 횃불이 서 있다.\n…밝기만 하면 모습이 보일 텐데.');
    S.sfx('gust'); G.shake(0.5, 1);
    S.banner('책벌레 여왕', 2);
    S.music('boss');
    G.bossBar = { ent: b };
    await S.wait(1.2);
    b.start();
  },

  async queen_dead(S, G) {
    G.flags.boss_d2 = true;
    for (const d of Object.values(G.room.doors)) d.open = true;
    stopMusic();
    S.jingle('victory');
    G.bossBar = null;
    G.spawnRewards(true, false);
    await S.wait(2.4);
    await S.say(null, '여왕이 흩어진 자리에\n책장이 수북이 쌓였다.');
    await S.say(null, '전부 선생님 글씨다. 귀퉁이마다 "G".\n…그런데 그려진 길이 다 다르다.');
    G.ink.setEmote('!', 2);
    await S.say(null, '잉크가 솔 소매를 잡아끈다.\n밖으로 나가자는 것 같다.');
    await G.revealSecret(S);
  },

  async act1_rub(S, G) {
    G.flags.act1_rub = true;
    const ink = G.ink, p = G.player;
    await S.wait(0.6);
    ink.scripted = true; ink.setEmote('!', 1.5); S.sfx('ink_squeak');
    await S.say(null, '잉크가 선생님 지도가 펼쳐진\n위 화면으로 뛰어들었다!');
    await S.walk(ink, ink.x, ink.y - 30, 100);
    ink.hidden = true; S.sfx('scribble');
    addInkMark({ view: 'ow', kind: 'circle', x: 128, y: 124, rx: 100, ry: 20, seed: 2 });
    await S.wait(1.5);
    ink.hidden = false; ink.x = p.x; ink.y = p.y - 30;
    await S.walk(ink, p.x - 12, p.y - 2, 90);
    ink.scripted = false;
    await S.say(null, '선생님이 그린 "지름길" 아래에\n커다란 동그라미를 쳐 놓았다.');
    await S.say(null, '위 화면의 "등불" 단추를 누르고\n동그라미 친 곳을 문질러 보자.');
  },

  async act1_end(S, G) {
    if (G.flags.act1_done) return;
    G.flags.act1_done = true;
    S.jingle('secret');
    await S.wait(1.0);
    await S.say(null, '등불 빛 아래로 선생님 글씨가 떠올랐다.');
    await S.say('선생님 글씨', '"이 지도는 일부러 틀리게 그렸다.\n틀린 곳마다 등불을 비춰라. — G"');
    G.ink.setEmote('…', 2.5);
    await S.wait(1.2);
    await S.say(null, '…누구를 속이려고?');
    G.save();
    // 장면 나눔: 글자 없이 어둡게, 잠깐 고요
    stopMusic();
    await S.fade(1, 1.2);
    await S.wait(1.6);
    await S.fade(-1, 1.0);
    S.music(G.room.music);
    // 잉크가 소매를 마을 쪽(서쪽)으로 끌어당김
    const ink = G.ink, p = G.player;
    ink.scripted = true; ink.setEmote('!', 1.2); S.sfx('ink_squeak');
    await S.walk(ink, p.x - 26, p.y + 4, 80);
    await S.wait(0.3);
    await S.walk(ink, p.x - 12, p.y - 2, 80);
    await S.walk(ink, p.x - 30, p.y + 4, 90);
    ink.scripted = false;
    await S.say(null, '잉크가 솔 소매를 물고\n마을 쪽으로 당긴다.');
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
      // 처음 만난 게 한참 뒤라면(시험을 끝낸 뒤) 숲 안내 대신 지금 할 이야기로 이어 감
      if (!f.trial_done) {
        await S.say('할멈', '숲은 마을 서쪽이다.\n버섯돌이들이 많으니 조심하거라.');
        return;
      }
    }
    if (f.raining) {
      const c = await S.ask('할멈', '비가 그칠 때까지 자고 가거라.', ['잔다', '괜찮아요']);
      if (c === 0) await EVENTS.sleep(S, G, true);
      return;
    }
    if (f.slept) {
      if (f.boss_d5) {
        await S.say('할멈', '산꼭대기에 다녀왔느냐.\n…얼굴을 보니 큰일을 앞뒀구나.');
      } else if (f.act2_done) {
        await S.say('할멈', '그레이를 만났다고?\n…그래, 등대였구먼. 밤마다 깜빡이던 게.');
        await S.say('할멈', '중앙산은 마을 북쪽, 섬 한가운데다.\n길이 험하니 단단히 채비하거라.');
      } else if (f.camp_done) {
        await S.say('할멈', '미라 말이냐? 새벽에 짐을 싸서\n북쪽으로 가더구나. 인사도 없이.');
        await S.say('할멈', '…동쪽 곶 등대 가는 길도\n이상한 먹 벽이 막고 있다지.\n그 벽, 그레이가 그린 것일 게다.');
      } else if (f.boss_d3) await S.say('할멈', '북쪽 바닷가에 측량국 천막이 늘었더구나.\n인쇄소 앞에서 북쪽으로 길이 있다.\n…조심하거라.');
      else await S.say('할멈', '붉은 절벽은 측량탑에서 더 서쪽이다.\n절벽 굴은 깜깜하니 등불을 챙기거라.');
      const c = await S.ask('할멈', '피곤하면 자고 가도 된다.', ['잔다', '괜찮아요']);
      if (c === 0) await EVENTS.sleep(S, G, false);
      return;
    }
    if (f.act1_done) { await S.say('할멈', '그레이가 지도를 일부러 틀리게 그렸다고?\n…그 사람, 처음부터 섬 편이었구먼.'); return; }
    if (f.met_bask) { await S.say('할멈', '측량국 감찰관을 만났다고?\n늪 속 가라앉은 집은 옛 기록 창고다.\n그자들보다 먼저 가 보거라.'); return; }
    if (f.trial_done) { await S.say('할멈', '탑 꼭대기에서 그레이의 지도를 찾았다고?\n…그 사람, 뭘 그렇게 숨기고 싶었을까.\n늪에도 그 사람이 드나들던 곳이 있다.'); return; }
    if (G.inv.rope) { await S.say('할멈', '그 줄이면 동쪽 물길도 건너겠구나.\n늪은 안개가 짙으니 조심하고.'); return; }
    await S.say('할멈', '숲은 마을 서쪽이다.\n탑은 숲 깊숙이, 북쪽에 있어.');
  },
  async mira(S, G) {
    const f = G.flags;
    if (!f.met_mira) {
      f.met_mira = true;
      await S.say('미라', '어머, 대륙 사람이네요!\n저도 반년 전에 배가 부서져서\n여기 눌러살아요. 필사가 미라예요.');
      await S.say('미라', '이 마을, 저는 "먹골"이라고 불러요.\n섬 사람들은 이름을 안 붙이지만,\n이름이 없으면 불편하잖아요?');
    }
    if (f.slept && !f.camp_done) { await S.say('미라', '어젯밤 비 대단했죠?\n저는 초저녁부터 푹 잤어요.'); if (G.ink) G.ink.setEmote('…', 1.6); return; }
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
  async grey(S, G) {
    if (G.flags.ending_done) { await S.say('그레이', '아이들이 측량을 꽤 한다.\n…너만 하겠냐마는.'); return; }
    if (G.flags.act3_started) { await S.say('그레이', '등불은 내가 지킨다.\n너는 앞만 보고 가라.'); return; }
    await S.say('그레이', '중앙산 기준점이다.\n산길은 섬 한가운데로 나 있다.');
  },
  async dun(S, G) {
    const f = G.flags, inv = G.inv;
    if (!f.met_dun) { f.met_dun = true; await S.say('둔', '대장장이 둔이다.\n보스 놈들 전리품을 가져오면\n네 도구를 손봐 주지.'); }
    const jobs = [
      ['vine', inv.vine > 0 && !f.up_rope, '질긴 덩굴로 측량 줄을\n더 길게 꼬아 주마.', () => { f.up_rope = true; }, '측량 줄이 더 멀리 날아간다!'],
      ['scale', inv.scale > 0 && !f.up_lamp, '빛나는 비늘을 등잔에 박아\n더 밝게 해 주마.', () => { f.up_lamp = true; }, '등불이 더 넓게 비춘다!'],
      ['wood', inv.wood > 0 && !f.up_eraser, '단단한 목판 조각으로\n지우개 손잡이를 늘여 주마.', () => { f.up_eraser = true; }, '지우개가 더 멀리까지 닿는다!'],
      ['feather', inv.feather > 0 && !f.up_pen, '회색 깃털로 펜대를 갈아 주마.\n먹이 더 오래 간다.', () => { f.up_pen = true; inv.penMax = 7; }, '잉크 펜으로 일곱 칸까지 그을 수 있다!'],
      ['stone', inv.stone > 0 && !f.up_sword, '기준석 파편으로 칼날을\n벼려 주마. 강철 펜촉 검이다.', () => { f.up_sword = true; }, '칼이 두 배로 세졌다!'],
    ].filter(j => j[1]);
    if (!jobs.length) { await S.say('둔', f.up_sword ? '더 손볼 게 없구나.\n…좋은 도구는 쓰는 사람이 만든다.' : '전리품이 생기면 가져오너라.\n보스 놈들이 하나씩 떨군다더라.'); return; }
    for (const [id, , say, apply, done] of jobs) {
      await S.say('둔', say);
      S.sfx('slam'); await S.wait(0.3); S.sfx('clink'); await S.wait(0.3); S.sfx('slam');
      apply(); S.jingle('item');
      await S.say(null, done);
    }
    G.save();
  },
  async soldier(S, G) {
    await S.say('측량국 병사', '여긴 측량국 요새다.\n본대가 떠날 때까지 아무도 못 들어간다.');
  },
  async haro(S, G) {
    const f = G.flags;
    if (G.room.id === 'ow:4,7') {
      const c = await S.ask('하로', '캠프 뒤 해안까지 태워 줄까?', ['타요', '괜찮아요']);
      if (c === 0) await EVENTS.boat_ride(S, G, 'ow:4,1', 40, 100);
      return;
    }
    const c = await S.ask('하로', f.camp_done ? '마을로 돌아갈 테냐?' : '마을까지 태워 줄까?', ['타요', '조금 있다가']);
    if (c === 0) await EVENTS.boat_ride(S, G, 'ow:4,7', 104, 108);
  },
  async shop(S) {
    await S.say('가게 주인', '어서 와.\n물건은 계산대 위에 있어.\n앞에 서서 Z 버튼.');
  },
  async fisher(S, G) {
    if (!G.flags.fisher1) {
      G.flags.fisher1 = true;
      await S.say('어부', '안개가 밤마다 꼭 같은 때 짙어져.\n등대는 백 년 전에 꺼졌다던데…\n밤에 깜빡이는 걸 봤다니까.');
      return;
    }
    await S.say('어부', '외지 배가 안개를 뚫은 건 처음 봐.\n그 까만 녀석 덕분인가?');
  },
  async keeper(S, G) {
    if (!G.flags.met_keeper) {
      G.flags.met_keeper = true;
      await S.say('산지기', '산은 섬 한가운데다.\n섬 사람도 함부로 안 올라간다.');
    }
    if (G.flags.boss_d4) await S.say('산지기', '등대에 불이 다시 켜졌다고?\n…할멈한테 먼저 말씀드려라.');
    else if (G.inv.pen) await S.say('산지기', '등대에 사람이 있다는 소문이다.\n그 일이 먼저 아니냐?');
    else await S.say('산지기', '할멈이 보낸 사람이라면 몰라도,\n지금은 들여보낼 수 없다.');
  },
  async villager(S) {
    await S.say('마을 사람', '북쪽 벼랑에 올라가면 낯선 깃발이 보여.\n측량국인가 뭔가 하는 사람들이래.\n섬을 재러 왔다나.');
  },
};

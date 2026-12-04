// 던전 4: 등대 (등대곶). 키 "층:x,y". 방 안쪽 14×9 (바깥 벽은 자동).
// 물건 좌표 tx, ty는 벽까지 포함한 16×11 격자 기준 (안쪽 칸 + 1).
// 새 글자: v 안개 발판(안개가 짙을 때만 밟힘), windows 위 벽의 창(바람이 아래로 붊)
// 진행: 1층 안개 기관실(작은 열쇠) → 2층 서쪽 잠긴 문 → 해파리 여왕 → 잉크 펜
//      → 2층 무너진 바닥에 펜으로 다리 → 3층 → 서쪽 안개 다리 방(펜 + 안개, 큰 열쇠) → 보스
//      (곁가지: 1층 창고 = 배치도, 3층 바람 방 = 펜으로 바람막이를 세우며 하트 조각)
// 작은 열쇠는 하나뿐.
const OPEN = '______________';
export const D4 = {
  name: '등대', short: '등대', music: 'lighthouse',
  floors: { 1: '1층', 2: '2층', 3: '3층' },
  plan: { '1:1,0': 1, '1:0,0': 1, '1:2,0': 1, '2:1,0': 1, '2:0,0': 1, '2:0,-1': 1, '3:1,0': 1, '3:0,0': 'bigkey', '3:2,0': 1, '3:1,-1': 'boss' },
  rooms: {
    '1:1,0': {
      name: '등대 1층', doors: { w: 'open', e: 'open', s: 'exit' },
      exit: { to: 'ow:7,3', x: 120, y: 126 },
      stairs: { up: '2:1,0' },
      map: ['______U_______', '_X__________X_', OPEN, OPEN, OPEN, OPEN, OPEN, '_X__________X_', OPEN],
      objs: [
        { t: 'sign', tx: 4, ty: 8, text: '등대지기 일지 한 장.\n"불은 백 년 전에 꺼졌다."\n…계단에 새 먹 자국이 나 있다.' },
        { t: 'enemy', k: 'jelly', tx: 4, ty: 4 }, { t: 'enemy', k: 'jelly', tx: 11, ty: 5 },
      ],
    },
    '1:0,0': {
      name: '서쪽 창고', doors: { e: 'open' },
      map: ['oo__________oo', 'o____________o', '___X______X___', OPEN, OPEN, OPEN, '___X______X___', 'o____________o', 'oo__________oo'],
      objs: [
        { t: 'chest', tx: 7, ty: 5, id: 'd4_map', item: 'map' },
        { t: 'enemy', k: 'jelly', tx: 5, ty: 3 }, { t: 'enemy', k: 'jelly', tx: 10, ty: 7 },
      ],
    },
    '1:2,0': {
      name: '안개 기관실', doors: { w: 'open' }, fogCycle: true,
      map: Array(9).fill('____vvvvvv____'),
      objs: [
        { t: 'sign', tx: 2, ty: 2, text: '"등대 불빛이 한 바퀴 돌 때마다\n안개가 짙어진다."\n바닥 아래로 바다가 보인다.' },
        { t: 'chest', tx: 13, ty: 5, id: 'd4_key1', item: 'key' },
      ],
    },
    '2:1,0': {
      name: '2층 계단참', doors: { w: 'locked:A' },
      stairs: { down: '1:1,0', up: '3:1,0' },
      map: ['______U_______', OPEN, 'PPPPPPPPPPPPPP', 'PPPPPPPPPPPPPP', OPEN, OPEN, '_X__________X_', OPEN, '______V_______'],
      objs: [
        { t: 'sign', tx: 12, ty: 6, text: '계단 앞 바닥이 무너져 있다.\n건너편까지 두 칸.' },
        { t: 'enemy', k: 'jelly', tx: 10, ty: 3 },
      ],
    },
    '2:0,0': {
      name: '해파리 방', doors: { e: 'shut', n: 'shut' }, guard: 'd4_midboss',
      map: [OPEN, '_PP________PP_', OPEN, OPEN, OPEN, OPEN, OPEN, '_PP________PP_', OPEN],
      objs: [{ t: 'enemy', k: 'jellyq', tx: 7, ty: 4, flag: 'd4_midboss' }],
    },
    '2:0,-1': {
      name: '펜 보관실', doors: { s: 'open' },
      map: ['_________P____', '_________P____', '_________PPPPP', OPEN, OPEN, OPEN, '__X________X__', OPEN, OPEN],
      objs: [
        { t: 'chest', tx: 6, ty: 6, id: 'd4_pen', item: 'pen' },
        { t: 'chest', tx: 12, ty: 2, id: 'd4_ink', item: 'ink20' },
      ],
    },
    '3:1,0': {
      name: '3층', doors: { w: 'open', e: 'open', n: 'boss' },
      stairs: { down: '2:1,0' },
      map: [OPEN, '_X__________X_', OPEN, OPEN, OPEN, OPEN, OPEN, '_X__________X_', '______V_______'],
      objs: [
        { t: 'lampwrite', tx: 3, ty: 3, text: '"그 녀석은 앞만 보고\n내리꽂는다. — G"', dim: '벽에 무언가 긁힌 자국이 있다.\n어두워서 읽을 수 없다.' },
        { t: 'enemy', k: 'jelly', tx: 5, ty: 5 }, { t: 'enemy', k: 'jelly', tx: 10, ty: 5 },
      ],
    },
    '3:0,0': {
      name: '안개 다리 방', doors: { e: 'open' }, fogCycle: true,
      map: Array(9).fill('__vvvPPPPP____'),
      objs: [
        { t: 'chest', tx: 1, ty: 5, id: 'd4_bigkey', item: 'bigkey' },
        { t: 'enemy', k: 'jelly', tx: 7, ty: 3 },
      ],
    },
    '3:2,0': {
      name: '바람 방', doors: { w: 'open' }, wind: { period: 4.5, dur: 1.8 }, windows: [4, 5, 6, 7, 8, 9, 10, 11, 12, 13],
      map: [OPEN, '_____X________', OPEN, '__________X___', OPEN, OPEN, OPEN, 'PPPPPPPPPPPPPP', 'PPPPPPPPPPPPPP'],
      objs: [
        { t: 'chest', tx: 13, ty: 2, id: 'd4_piece', item: 'piece' },
        { t: 'sign', tx: 2, ty: 2, text: '창마다 바닷바람이 세차게 들이친다.\n무언가 뒤에 숨으면 괜찮을 텐데.' },
      ],
    },
    '3:1,-1': {
      name: '등불실', doors: { s: 'shut' }, boss: 'wing', music: 'boss',
      rewards: [{ kind: 'container', id: 'd4_heart', x: 128, y: 100 }, { kind: 'feather', id: 'd4_feather', x: 100, y: 100 }],
      map: [OPEN, OPEN, OPEN, OPEN, OPEN, OPEN, OPEN, OPEN, OPEN],
      objs: [{ t: 'npc', id: 'grey', tx: 8, ty: 7, if: 'boss_d4' }],
    },
  },
};

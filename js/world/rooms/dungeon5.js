// 던전 5: 기준점 동굴 (중앙산). 키 "층:x,y". 방 안쪽 14×9 (바깥 벽은 자동).
// 물건 좌표 tx, ty는 벽까지 포함한 16×11 격자 기준 (안쪽 칸 + 1).
// 새 글자: z 무너지는 바닥(밟으면 곧 꺼짐, 방을 나갔다 오면 돌아옴)
// 진행: 입구 → 동쪽 무너지는 다리(작은 열쇠) → 서쪽 잠긴 문 → 몽돌이 대왕 → 디바이더
//      → 큰 굴 동쪽 쌍 발판 방(디바이더로 두 발판을 거의 동시에, 큰 열쇠) → 보스 → 북쪽으로 산 정상
//      (곁가지: 디바이더 방의 무너지는 벼랑 끝 = 잉크 방울 상자)
const OPEN = '______________';
export const D5 = {
  name: '기준점 동굴', short: '동굴', music: 'cavern', style: 'cave',
  floors: { 1: '1층' },
  plan: { '1:1,2': 1, '1:2,2': 1, '1:0,2': 1, '1:0,1': 1, '1:1,1': 1, '1:2,1': 'bigkey', '1:1,0': 'boss' },
  rooms: {
    '1:1,2': {
      name: '입구', doors: { n: 'open', w: 'locked:A', e: 'open', s: 'exit' },
      exit: { to: 'ow:4,3', x: 120, y: 46 },
      map: [OPEN, '_X__________X_', OPEN, OPEN, OPEN, OPEN, OPEN, '_X__________X_', OPEN],
      objs: [
        { t: 'sign', tx: 4, ty: 2, text: '옛 측량사들이 새긴 글.\n"기준은 둘이 함께 서야\n흔들리지 않는다."' },
        { t: 'enemy', k: 'rocky', tx: 5, ty: 6 }, { t: 'enemy', k: 'rocky', tx: 10, ty: 4 }, { t: 'enemy', k: 'bat', tx: 8, ty: 3 },
      ],
    },
    '1:2,2': {
      name: '무너지는 다리', doors: { w: 'open' },
      map: ['PPPPPPPPPPPPPP', 'PPPPPPPPPPPPPP', 'PPPPPPPPPPPPPP', '___PPPPPPPP___', '___zzzzzzzz___', '___PPPPPPPP___', '___zzzzzzzz___', '___PPPPPPPP___', 'PPPPPPPPPPPPPP'],
      objs: [
        { t: 'chest', tx: 13, ty: 6, id: 'd5_key1', item: 'key' },
        { t: 'sign', tx: 1, ty: 4, text: '금 간 돌판이다.\n밟으면 곧 무너질 것 같다.\n…멈추지 말고 건너자.' },
      ],
    },
    '1:0,2': {
      name: '몽돌이 굴', doors: { e: 'shut', n: 'shut' }, guard: 'd5_midboss',
      map: [OPEN, '__X________X__', OPEN, OPEN, OPEN, OPEN, OPEN, '__X________X__', OPEN],
      objs: [{ t: 'enemy', k: 'bigrock', tx: 7, ty: 5, flag: 'd5_midboss' }],
    },
    '1:0,1': {
      name: '디바이더 보관실', doors: { s: 'open', e: 'open' },
      map: ['_______PPPPPPP', '_______PPPPPPP', '_______zzzzz__', '_______PPPPPPP', OPEN, OPEN, '__X___________', OPEN, OPEN],
      objs: [
        { t: 'chest', tx: 4, ty: 6, id: 'd5_divider', item: 'divider' },
        { t: 'chest', tx: 14, ty: 3, id: 'd5_ink', item: 'ink20' },
      ],
    },
    '1:1,1': {
      name: '큰 굴', doors: { s: 'open', w: 'open', e: 'open', n: 'boss' },
      map: [OPEN, '__X__X____X__X', OPEN, '_____zz_zz____', OPEN, OPEN, '__X________X__', OPEN, OPEN],
      objs: [
        { t: 'lampwrite', tx: 7, ty: 7, text: '"탑 꼭대기 바늘이 가리키던 곳.\n기준점은 그 위, 산꼭대기다. — G"', dim: '바닥에 무언가 새겨져 있다.\n어두워서 읽을 수 없다.' },
        { t: 'lampwrite', tx: 9, ty: 2, text: '"두 돌은 내가 세운 기준이다.\n두 발로 함께 디뎌야 넘어간다. — G"', dim: '벽에 무언가 새겨져 있다.\n어두워서 읽을 수 없다.' },
        { t: 'enemy', k: 'rocky', tx: 4, ty: 5 }, { t: 'enemy', k: 'rocky', tx: 11, ty: 5 }, { t: 'enemy', k: 'bat', tx: 7, ty: 3 },
      ],
    },
    '1:2,1': {
      name: '쌍 발판 방', doors: { w: 'open' },
      map: [OPEN, '_____X________', '_____X___XXXX_', '_____X___X____', '_____X___X____', '_____X___X____', '_____X___X____', '_________X____', OPEN],
      objs: [
        { t: 'fplate', tx: 2, ty: 8, group: 'd5_plates' }, { t: 'fplate', tx: 13, ty: 2, group: 'd5_plates' },
        { t: 'hiddenchest', tx: 12, ty: 6, id: 'd5_bigkey', item: 'bigkey', blind: true, sw: 'd5_plates' },
        { t: 'sign', tx: 3, ty: 2, text: '발판 두 개가 멀리 떨어져 있다.\n"두 발로 동시에 디딜 것."' },
      ],
    },
    '1:1,0': {
      name: '기준석 방', doors: { s: 'shut', n: 'shut' }, boss: 'twins', music: 'boss',
      edgeExits: { n: { to: 'ow:4,2', x: 120, y: 150 } },
      rewards: [{ kind: 'container', id: 'd5_heart', x: 128, y: 100 }, { kind: 'stonebit', id: 'd5_stone', x: 100, y: 100 }],
      map: [OPEN, OPEN, OPEN, OPEN, OPEN, OPEN, OPEN, OPEN, OPEN],
      objs: [],
    },
  },
};

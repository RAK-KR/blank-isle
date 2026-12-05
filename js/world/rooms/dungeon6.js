// 최종 던전: 잉크샘 요새 (칼데라). 키 "층:x,y". 방 안쪽 14×9 (바깥 벽은 자동).
// 물건 좌표 tx, ty는 벽까지 포함한 16×11 격자 기준 (안쪽 칸 + 1).
// 새 글자: N 대륙 먹 벽(테두리가 번져 있음, 지우개로 안 지워짐)
// 진행: 성문 안(창병) → 서쪽 대륙 먹 창고(섬 먹 벽만 지워 작은 열쇠) → 북쪽 잠긴 문 → 큰 마당
//      → 서쪽 발판 감옥(디바이더, 큰 열쇠) → 잉크샘 문 → 최종 보스 → 등기실(경주)
//      (곁가지: 동쪽 먹 수조 = 어둠·줄·펜으로 배치도, 측량국 사무실 = 창병 피해 하트 조각)
const OPEN = '______________';
export const D6 = {
  name: '잉크샘 요새', short: '요새', music: 'fortress',
  floors: { 1: '1층' },
  plan: { '1:1,3': 1, '1:0,3': 1, '1:2,3': 1, '1:1,2': 1, '1:0,2': 'bigkey', '1:2,2': 1, '1:1,1': 1, '1:1,0': 'boss', '1:1,-1': 1 },
  rooms: {
    '1:1,3': {
      name: '성문 안', doors: { n: 'locked:A', w: 'open', e: 'open', s: 'exit' }, camp: true, safe: [128, 150],
      exit: { to: 'ow:5,2', x: 120, y: 100 },
      map: [OPEN, OPEN, '___x______x___', OPEN, '___x______x___', OPEN, OPEN, OPEN, OPEN],
      objs: [
        { t: 'guard', tx: 2, ty: 4, route: [[2, 4], [13, 4]] },
        { t: 'sign', tx: 4, ty: 8, text: '"본대 출발. 성문 경비 셋."\n…창병이 하나뿐이다.' },
      ],
    },
    '1:0,3': {
      name: '대륙 먹 창고', doors: { e: 'open' },
      map: ['____N_________', '____N____NNNN_', '____N____N____', 'NmNNN____N_m__', OPEN, '_________mNNN_', '___N__________', '___N__________', '___N__________'],
      objs: [
        { t: 'chest', tx: 2, ty: 2, id: 'd6_key1', item: 'key' },
        { t: 'chest', tx: 12, ty: 3, id: 'd6_ink', item: 'ink20' },
        { t: 'sign', tx: 7, ty: 6, text: '대륙에서 가져온 먹으로 그린 벽.\n테두리가 번져 있다.\n섬 먹으로 그린 벽은 또렷하다.' },
        { t: 'enemy', k: 'slime', tx: 7, ty: 3 }, { t: 'enemy', k: 'slime', tx: 11, ty: 8 },
      ],
    },
    '1:2,3': {
      name: '먹 수조', doors: { w: 'open' }, dark: true,
      map: ['___wwwwwwwww__', '___wwwwwwwww__', '___wwwwwwwww__', '___www___www__', '___www_p_www__', '___www___www__', '___wwwwwwwww__', '___wwwwwwwww__', '___wwwwwwwww__'],
      objs: [
        { t: 'chest', tx: 13, ty: 5, id: 'd6_map', item: 'map' },
        { t: 'sign', tx: 2, ty: 3, text: '시커먼 먹물 수조.\n가운데 작은 섬에 말뚝이 보인다.' },
      ],
    },
    '1:1,2': {
      name: '큰 마당', doors: { s: 'locked:A', w: 'open', e: 'open', n: 'open' },
      map: [OPEN, '__X________X__', OPEN, OPEN, OPEN, OPEN, OPEN, '__X________X__', OPEN],
      objs: [
        { t: 'enemy', k: 'slime', tx: 4, ty: 4 }, { t: 'enemy', k: 'slime', tx: 11, ty: 6 }, { t: 'enemy', k: 'jelly', tx: 7, ty: 3 }, { t: 'enemy', k: 'rocky', tx: 9, ty: 7 },
      ],
    },
    '1:0,2': {
      name: '발판 감옥', doors: { e: 'open' },
      map: [OPEN, '______X_______', '______X_______', '______X_______', '______X_______', '______X_______', '______X_______', '______X_______', OPEN],
      objs: [
        { t: 'fplate', tx: 2, ty: 2, group: 'd6_plates' }, { t: 'fplate', tx: 12, ty: 8, group: 'd6_plates' },
        { t: 'hiddenchest', tx: 4, ty: 6, id: 'd6_bigkey', item: 'bigkey', blind: true, sw: 'd6_plates' },
        { t: 'enemy', k: 'jelly', tx: 10, ty: 3 },
      ],
    },
    '1:2,2': {
      name: '측량국 사무실', doors: { w: 'open' }, camp: true, safe: [30, 94],
      map: [OPEN, '___x_____x____', '___x_____x____', OPEN, OPEN, OPEN, '______x_______', '______x_______', OPEN],
      objs: [
        { t: 'guard', tx: 11, ty: 5, look: ['left', 'up', 'left', 'down'], lookDur: 1.7 },
        { t: 'cans', tx: 8, ty: 9 },
        { t: 'chest', tx: 13, ty: 2, id: 'd6_piece', item: 'piece' },
      ],
    },
    '1:1,1': {
      name: '잉크샘 문', doors: { s: 'open', n: 'boss' },
      map: [OPEN, '_X__________X_', OPEN, OPEN, OPEN, OPEN, OPEN, '_X__________X_', OPEN],
      objs: [
        { t: 'lampwrite', tx: 4, ty: 5, text: '"마지막은 네 손으로. — G"', dim: '벽에 희미한 글씨가 있다.\n어두워서 읽을 수 없다.' },
        { t: 'sign', tx: 11, ty: 5, text: '"왕립 등기함 — 측량국 임시 보관.\n관계자 외 출입 금지."' },
      ],
    },
    '1:1,0': {
      name: '잉크샘', doors: { s: 'shut', n: 'shut' }, boss: 'final', music: 'boss',
      map: [OPEN, OPEN, OPEN, OPEN, OPEN, OPEN, OPEN, OPEN, OPEN],
      objs: [],
    },
    '1:1,-1': {
      name: '등기실', doors: { s: 'open' },
      map: ['__________P___', '___P______P___', '___PPPPPPPP___', OPEN, OPEN, OPEN, OPEN, OPEN, OPEN],
      objs: [{ t: 'registry', tx: 7, ty: 1 }],
    },
  },
};

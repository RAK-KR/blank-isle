// 던전 2: 가라앉은 기록보관소 (안개 늪). 키 "층:x,y". 방 안쪽 14×9 (바깥 벽은 자동).
// 물건 좌표 tx, ty는 벽까지 포함한 16×11 격자 기준 (안쪽 칸 + 1).
// 새 글자: K 책장, O 책장 밑 작은 구멍(잉크만 지나감), Y 거미줄(등불로 태움),
//          u 꺼진 횃불(등불로 켬), i 투명 먹 다리(등불이 있으면 보이고 밟힘), w 물(수문으로 뺌)
export const D2 = {
  name: '가라앉은 기록보관소', short: '기록보관소', music: 'archive',
  floors: { 1: '1층' },
  plan: { '1:1,2': 1, '1:0,2': 1, '1:2,2': 1, '1:1,1': 1, '1:0,1': 1, '1:0,0': 1, '1:2,1': 1, '1:3,1': 1, '1:1,0': 1, '1:2,0': 1, '1:1,-1': 'boss' },
  rooms: {
    '1:1,2': {
      name: '입구', doors: { n: 'open', w: 'open', e: 'open', s: 'exit' },
      exit: { to: 'ow:6,5', x: 120, y: 86 },
      map: ['KK__________KK', 'K____________K', '______________', '__X________X__', '______________', '______________', '__X________X__', 'K____________K', 'KK__________KK'],
      objs: [
        { t: 'enemy', k: 'frog', tx: 4, ty: 5 }, { t: 'enemy', k: 'frog', tx: 11, ty: 7 },
        { t: 'sign', tx: 4, ty: 8, text: '벽에 물이 찼던 자국이\n줄무늬처럼 남아 있다.\n오래전에 물에 잠겼던 곳이다.' },
      ],
    },
    '1:0,2': {
      name: '어두운 서고', doors: { e: 'open' }, dark: true,
      map: ['_____P________', '_PPP_P_PPPPPP_', '_P___P_P______', '_P_PPP_P_PPPPP', '___P___P______', 'PP_P_PPP_PPPP_', '___P_____P____', '_PPPPPPP_P_PP_', '_________P____'],
      objs: [
        { t: 'chest', tx: 4, ty: 3, id: 'd2_key1', item: 'key' },
      ],
    },
    '1:2,2': {
      name: '수문실', doors: { w: 'open', n: 'open' }, drain: 'd2_drain',
      map: ['wwwwwwwwwwwwww', 'wwwwwwwwwwwwww', '______________', '______________', '______________', 'KKKKKKKOKKKKKK', '______________', '______________', '______________'],
      objs: [
        { t: 'inkswitch', tx: 8, ty: 8, id: 'd2_drain', on: 'drain' },
        { t: 'chest', tx: 13, ty: 4, id: 'd2_map', item: 'map' },
        { t: 'enemy', k: 'frog', tx: 4, ty: 4 },
        { t: 'sign', tx: 3, ty: 6, text: '책장 아래쪽에 작은 구멍이 나 있다.\n안쪽에서 무언가 딸깍거리는 소리가 난다.' },
      ],
    },
    '1:2,1': {
      name: '젖은 서고', doors: { s: 'open', e: 'open' }, drain: 'd2_drain',
      map: ['____K______K__', '____K______K__', '____K______K__', 'KKOKK__X___K__', '___________Y__', '______X____K__', 'K_K_K_K____K__', '___________K__', '______:____K__'],
      objs: [
        { t: 'keypick', tx: 3, ty: 2, id: 'd2_key2' },
        { t: 'enemy', k: 'bat', tx: 8, ty: 2 }, { t: 'enemy', k: 'frog', tx: 3, ty: 8 },
      ],
    },
    '1:3,1': {
      name: '횃불 방', doors: { w: 'open' }, dark: true,
      map: ['______________', '_u__________u_', '______________', '___K__KK__K___', '______________', '___K__KK__K___', '______________', '_u__________u_', '______________'],
      // 맞는 순서: 아래 줄부터, 해 뜨는 쪽(동쪽)부터
      torchPuzzle: { flag: 'd2_torch', torches: [[2, 2], [13, 2], [2, 8], [13, 8]], order: [[13, 8], [2, 8], [13, 2], [2, 2]] },
      objs: [
        { t: 'hiddenchest', tx: 8, ty: 5, id: 'd2_bigkey', item: 'bigkey', blind: true },
        { t: 'lampwrite', tx: 7, ty: 1, text: '"아래 줄부터, 해 뜨는 쪽부터. — G"', dim: '벽에 글씨 자국 같은 것이 있다.\n너무 희미해서 읽을 수 없다.' },
      ],
    },
    '1:1,1': {
      name: '큰 열람실', doors: { s: 'open', w: 'locked:A', n: 'locked:B' },
      map: ['______________', '_KK_KK__KK_KK_', '______________', '_KK_KK__KK_KK_', '______________', '_KK_KK__KK_KK_', '______________', '_o__________o_', '______________'],
      objs: [
        { t: 'enemy', k: 'frog', tx: 4, ty: 3 }, { t: 'enemy', k: 'frog', tx: 11, ty: 7 }, { t: 'enemy', k: 'bat', tx: 8, ty: 5 },
        { t: 'clearchest', tx: 8, ty: 7, id: 'd2_ink', item: 'ink20' },
      ],
    },
    '1:0,1': {
      name: '거미 방', doors: { e: 'shut', n: 'shut' }, guard: 'd2_midboss',
      map: ['Y____________Y', '______________', '__X________X__', '______________', '______________', '______________', '__X________X__', '______________', 'Y____________Y'],
      objs: [{ t: 'enemy', k: 'spider', tx: 7, ty: 4, flag: 'd2_midboss' }],
    },
    '1:0,0': {
      name: '등불 보관실', doors: { s: 'open' },
      map: ['KKKKKKKKKKKKKK', '______________', '_K_K_K__K_K_K_', '______________', '______________', '______________', '_K_K______K_K_', '______________', '______________'],
      objs: [{ t: 'chest', tx: 8, ty: 5, id: 'd2_lamp', item: 'lamp' }],
    },
    '1:1,0': {
      name: '먹 다리 방', doors: { s: 'locked:B', n: 'boss', e: 'open' }, dark: true,
      map: ['PPPPPP__PPPPPP', 'PPPPPPiiiPPPPP', 'PPPPPPPPiPPPPP', 'PPPPPPPPiiiiPP', 'PPPPPPPPPPiii_', 'PPPPPPPPPPiPPP', 'PPPPiiiiiiiPPP', 'PPPPPPPiPPPPPP', 'PPPPPP__PPPPPP'],
      objs: [{ t: 'enemy', k: 'bat', tx: 3, ty: 3 },
        { t: 'lampwrite', tx: 8, ty: 1, text: '"여왕은 내 틀린 지도를 먹고 컸다.\n빛 앞에서만 모습을 드러낸다. — G"', dim: '바닥에 무언가 적혀 있다.\n어두워서 읽을 수 없다.' }],
    },
    '1:2,0': {
      name: '거미줄 방', doors: { w: 'open' },
      map: ['______________', '_KKKKYKKKK____', '_K_______K____', '_K_______K____', '_Y_______Y____', '_K_______K____', '_K_______K____', '_KKKKKKKKK____', '______________'],
      objs: [
        { t: 'chest', tx: 6, ty: 5, id: 'd2_piece', item: 'piece' },
        { t: 'enemy', k: 'frog', tx: 12, ty: 3 }, { t: 'enemy', k: 'bat', tx: 12, ty: 8 },
      ],
    },
    '1:1,-1': {
      name: '가장 깊은 서고', doors: { s: 'shut' }, boss: 'queen', dark: true, music: 'boss',
      rewards: [{ kind: 'container', id: 'd2_heart', x: 128, y: 100 }, { kind: 'scale', id: 'd2_scale', x: 100, y: 100 }],
      map: ['______________', '_u__________u_', '______________', '______________', '______________', '______________', '______________', '_u__________u_', '______________'],
      objs: [],
    },
  },
};

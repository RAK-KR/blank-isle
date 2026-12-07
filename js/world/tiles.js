// 타일 글자 → 성질. mini는 위 화면 지도에 찍히는 명암.
// solid: 막힘, pit: 떨어짐, water: 물(막힘, 줄로 건널 수 있음), hook: 측량 줄이 걸림, cut: 칼로 베어짐
export const T = {
  '.': { draw: 'grass', mini: 3 },
  ',': { draw: 'flower', mini: 3 },
  '=': { draw: 'path', mini: 2 },
  's': { draw: 'sand', mini: 3 },
  'd': { draw: 'wood', mini: 2 },
  'w': { draw: 'water', mini: 1, solid: true, water: true },
  '#': { draw: 'cliff', mini: 0, solid: true },
  'T': { draw: 'smalltree', mini: 1, solid: true },
  '[': { draw: 'bigtree', mini: 1, solid: true }, ']': { draw: 'none', mini: 1, solid: true },
  '{': { draw: 'none', mini: 1, solid: true }, '}': { draw: 'none', mini: 1, solid: true },
  'b': { draw: 'bush', mini: 2, solid: true, cut: true },
  'r': { draw: 'rock', mini: 1, solid: true },
  'p': { draw: 'post', mini: 0, solid: true, hook: true },
  'h': { draw: 'grass', mini: 0, solid: true },     // 건물 밑
  'D': { draw: 'grass', mini: 0, door: true },      // 건물 문 (들어가면 이동)
  // 던전
  '_': { draw: 'floor', mini: 3 },
  ':': { draw: 'crack', mini: 3 },
  'W': { draw: 'wall', mini: 0, solid: true },
  'X': { draw: 'statue', mini: 1, solid: true },
  't': { draw: 'torch', mini: 1, solid: true },
  'P': { draw: 'pit', mini: 0, pit: true },
  'U': { draw: 'stairsUp', mini: 2, stairs: 'up' },
  'V': { draw: 'stairsDown', mini: 2, stairs: 'down' },
  's_': { draw: 'floor', mini: 3 },
  // 실내
  'H': { draw: 'wood', mini: 2 },
  'I': { draw: 'innerWall', mini: 0, solid: true },
  'R': { draw: 'rug', mini: 2 },
  'k': { draw: 'table', mini: 1, solid: true },
  'K': { draw: 'shelf', mini: 0, solid: true },
  'E': { draw: 'exit', mini: 2, exit: true },
  // 늪·기록보관소 (inkPass: 잉크만 지나감, burn: 등불로 태움, bridge: 등불이 있으면 밟을 수 있는 투명 먹 다리)
  'q': { draw: 'reeds', mini: 1, solid: true, inkPass: true },
  'O': { draw: 'hole', mini: 0, solid: true, inkPass: true },
  'Y': { draw: 'web', mini: 2, solid: true, burn: true },
  'u': { draw: 'torchOff', mini: 1, solid: true, unlit: true },
  'i': { draw: 'pit', mini: 0, pit: true, bridge: true },
  // 붉은 절벽·옛 인쇄소 (erase: 지우개로 지움, support: 들보를 받친 기둥이라 지우면 무너짐)
  'Q': { draw: 'cave', mini: 0, door: true },
  'c': { draw: 'rockcrack', mini: 1, solid: true, inkPass: true },
  'm': { draw: 'inkwall', mini: 0, solid: true, erase: true },
  'n': { draw: 'inkbeam', mini: 0, solid: true, erase: true, support: true },
  'A': { draw: 'paper', mini: 2, solid: true },
  'F': { draw: 'filled', mini: 2 },   // 목판으로 메운 구덩이
  // 측량국 캠프 (목책, 아래가 벌어진 목책은 잉크만 지나감, 보급 상자는 시야를 가림)
  'f': { draw: 'stake', mini: 0, solid: true },
  'g': { draw: 'stakegap', mini: 0, solid: true, inkPass: true },
  'x': { draw: 'crate', mini: 1, solid: true },
  // 등대 (v: 안개 발판 — 안개가 짙을 때만 밟힘, L/M: 잉크 펜으로 그은 다리·벽, y: 바람이 드는 창)
  'v': { draw: 'fogstep', mini: 0, pit: true, fogstep: true },
  'L': { draw: 'penbridge', mini: 1, pen: true },
  'M': { draw: 'penwall', mini: 0, solid: true, erase: true, pen: true },
  'y': { draw: 'window', mini: 0, solid: true },
  // 기준점 동굴 (z: 밟으면 곧 무너지는 바닥)
  'z': { draw: 'crumble', mini: 2, crumble: true },
  // 마지막 추격 수조: 먹물이 빠진 젖은 바닥 / 먹물이 차오른 칸(빠짐)
  'J': { draw: 'wetfloor', mini: 2 },
  'j': { draw: 'inkpool', mini: 0, pit: true, inkpool: true },
  // 잉크샘 요새 (N: 대륙 먹으로 그린 벽 — 지우개로 안 지워짐)
  'N': { draw: 'contwall', mini: 0, solid: true, erase: true, cont: true },
  // 프롤로그 바다
  'S': { draw: 'sea', mini: 1, solid: true },
};
export const tileInfo = ch => T[ch] || T['.'];

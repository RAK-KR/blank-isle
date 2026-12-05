// 배경음 데이터 (전부 이 게임을 위해 새로 쓴 곡)
// 토큰: "음이름옥타브/길이" 길이 단위는 16분음표. "."은 쉼표.
// 채널 type: p(사각파, duty 지정), w(파형 채널 = 베이스), n(잡음: k 킥, s 스네어, h 하이햇)

// 화음 → 아르페지오 (한 마디 = 16칸)
function arp(chords, pattern = [0, 1, 2, 1], len = 2) {
  const out = [];
  for (const c of chords) {
    let s = 0, i = 0;
    while (s < 16) { out.push(`${c[pattern[i % pattern.length]]}/${len}`); s += len; i++; }
  }
  return out.join(' ');
}
// 베이스: 마디마다 [근음, 5음]
function bass(roots, mode = 'quarter') {
  const out = [];
  for (const [r, f] of roots) {
    if (mode === 'half') out.push(`${r}/8 ${f}/8`);
    else if (mode === 'quarter') out.push(`${r}/4 ${f}/4 ${r}/4 ${f}/4`);
    else if (mode === 'eighth') out.push(`${r}/2 ${r}/2 ${f}/2 ${r}/2 ${r}/2 ${r}/2 ${f}/2 ${r}/2`);
    else if (mode === 'drone') out.push(`${r}/2 ${f}/2 ${r}/2 ${f}/2 ${r}/2 ${f}/2 ${r}/2 ${f}/2`);
  }
  return out.join(' ');
}
function drums(bars, pat) {
  // pat: 16글자, k/s/h/.
  const out = [];
  for (let b = 0; b < bars; b++) for (const ch of pat) out.push(ch === '.' ? './1' : `${ch}/1`);
  return out.join(' ');
}

const C = ['C4', 'E4', 'G4'], Em = ['B3', 'E4', 'G4'], Am = ['A3', 'C4', 'E4'], G = ['B3', 'D4', 'G4'],
  F = ['A3', 'C4', 'F4'], Dm = ['A3', 'D4', 'F4'], E = ['G#3', 'B3', 'E4'], Bb = ['Bb3', 'D4', 'F4'],
  Gm = ['Bb3', 'D4', 'G4'], A = ['A3', 'C#4', 'E4'], Bm = ['B3', 'D4', 'F#4'], B7 = ['B3', 'D#4', 'F#4'], D = ['A3', 'D4', 'F#4'];

export const SONGS = {
  // 선생의 작업실 / 바다 — 잔잔하게
  workshop: {
    bpm: 84, loop: true,
    ch: [
      { type: 'p', duty: 0.25, vol: 0.9, notes: `
        E5/4 D5/2 C5/2 D5/4 E5/4  G5/6 E5/2 D5/8
        C5/4 D5/2 E5/2 A4/4 C5/4  D5/12 ./4
        E5/4 G5/2 A5/2 G5/4 E5/4  D5/6 C5/2 A4/8
        C5/4 D5/2 E5/2 D5/4 C5/2 D5/2  C5/12 ./4` },
      { type: 'p', duty: 0.125, vol: 0.35, decay: 0.08, sustain: 0.3, notes: arp([C, Em, Am, G, C, F, F, C], [0, 1, 2, 1]) },
      { type: 'w', vol: 0.9, notes: bass([['C3', 'G3'], ['E3', 'B3'], ['A2', 'E3'], ['G2', 'D3'], ['C3', 'G3'], ['F2', 'C3'], ['F2', 'G2'], ['C3', 'G3']], 'half') },
    ],
  },
  // 먹골 마을 — 오음계로 따뜻하게
  village: {
    bpm: 108, loop: true,
    ch: [
      { type: 'p', duty: 0.5, vol: 0.75, notes: `
        G4/2 A4/2 C5/4 A4/2 G4/2 E4/4   D4/2 E4/2 G4/2 A4/2 G4/8
        G4/2 A4/2 C5/4 D5/2 C5/2 A4/4   G4/2 E4/2 D4/4 C4/8
        E5/4 D5/2 C5/2 D5/4 E5/4        G5/4 E5/2 D5/2 C5/8
        A4/2 C5/2 D5/4 C5/2 A4/2 G4/4   A4/2 G4/2 E4/4 G4/8` },
      { type: 'p', duty: 0.125, vol: 0.3, decay: 0.06, sustain: 0.25, notes: arp([C, G, F, C, Am, C, F, G], [0, 2, 1, 2]) },
      { type: 'w', vol: 0.9, notes: bass([['C3', 'G3'], ['G2', 'D3'], ['F2', 'C3'], ['C3', 'G3'], ['A2', 'E3'], ['C3', 'G3'], ['F2', 'C3'], ['G2', 'D3']], 'quarter') },
      { type: 'n', vol: 0.8, notes: drums(8, '..h...h...h...h.') },
    ],
  },
  // 속삭이는 숲 — 앞으로 나아가는 느낌
  forest: {
    bpm: 120, loop: true,
    ch: [
      { type: 'p', duty: 0.5, vol: 0.75, notes: `
        A4/6 E4/2 A4/4 B4/4   C5/6 B4/2 A4/4 G4/4
        F4/6 G4/2 A4/4 C5/4   B4/12 ./4
        A4/6 E5/2 D5/4 C5/4   B4/6 C5/2 D5/4 E5/4
        F5/4 E5/4 D5/4 B4/4   A4/12 ./4` },
      { type: 'p', duty: 0.25, vol: 0.28, decay: 0.05, sustain: 0.2, notes: arp([Am, G, F, E, Am, G, F, Am], [0, 1, 2, 1], 2) },
      { type: 'w', vol: 0.9, notes: bass([['A2', 'E3'], ['G2', 'D3'], ['F2', 'C3'], ['E2', 'B2'], ['A2', 'E3'], ['G2', 'D3'], ['F2', 'C3'], ['A2', 'E3']], 'eighth') },
      { type: 'n', vol: 0.9, notes: drums(8, 'k...h...s...h.h.') },
    ],
  },
  // 옛 측량탑 — 수수께끼
  dungeon: {
    bpm: 92, loop: true,
    ch: [
      { type: 'p', duty: 0.25, vol: 0.7, notes: `
        ./8 A4/4 F4/4   E4/8 D4/8
        ./8 Bb4/4 A4/4  G4/12 ./4
        ./4 D5/4 C5/4 A4/4   Bb4/8 G4/8
        A4/4 G4/4 F4/4 E4/4  D4/16` },
      { type: 'p', duty: 0.125, vol: 0.3, decay: 0.04, sustain: 0.2, notes: arp([Dm, Dm, Bb, ['C4', 'E4', 'G4'], Dm, Gm, A, Dm], [0, 1, 2, 1], 1) },
      { type: 'w', vol: 0.85, notes: bass([['D3', 'A3'], ['D3', 'A3'], ['Bb2', 'F3'], ['C3', 'G3'], ['D3', 'A3'], ['G2', 'D3'], ['A2', 'E3'], ['D3', 'A3']], 'drone') },
    ],
  },
  // 보스
  boss: {
    bpm: 150, loop: true,
    ch: [
      { type: 'p', duty: 0.5, vol: 0.75, notes: `
        E5/2 E5/2 D5/2 E5/2 G5/4 E5/4   D5/2 D5/2 C5/2 D5/2 B4/8
        E5/2 E5/2 D5/2 E5/2 A5/4 G5/4   F#5/4 D#5/4 B4/8
        C5/4 E5/4 A5/4 G5/4             F#5/4 D5/4 B4/8
        C5/2 D5/2 E5/2 F#5/2 G5/2 F#5/2 E5/2 D#5/2   E5/12 ./4` },
      { type: 'p', duty: 0.125, vol: 0.3, decay: 0.03, sustain: 0.2, notes: arp([Em, D, Em, B7, Am, Bm, ['C4', 'E4', 'G4'], Em], [0, 1, 2, 1], 1) },
      { type: 'w', vol: 0.95, notes: bass([['E2', 'B2'], ['D2', 'A2'], ['E2', 'B2'], ['B1', 'F#2'], ['A2', 'E3'], ['B2', 'F#3'], ['C3', 'G3'], ['E2', 'B2']], 'eighth') },
      { type: 'n', vol: 1, notes: drums(8, 'k.h.s.h.k.k.s.h.') },
    ],
  },
  // 안개 늪 — 느리고 축축하게, 6/8 느낌
  swamp: {
    bpm: 96, loop: true,
    ch: [
      { type: 'p', duty: 0.25, vol: 0.65, notes: `
        E4/6 G4/2 F#4/4 E4/4   B3/12 ./4
        C4/6 E4/2 D4/4 C4/4    B3/8 A3/8
        E4/6 G4/2 B4/4 A4/4    G4/6 F#4/2 E4/8
        C5/4 B4/4 A4/4 F#4/4   E4/12 ./4` },
      { type: 'p', duty: 0.125, vol: 0.25, decay: 0.12, sustain: 0.2, notes: arp([Em, Em, ['C4', 'E4', 'G4'], Bm, Em, Em, Am, Em], [0, 2, 1, 2], 2) },
      { type: 'w', vol: 0.85, notes: bass([['E2', 'B2'], ['E2', 'B2'], ['C3', 'G3'], ['B2', 'F#3'], ['E2', 'B2'], ['E2', 'B2'], ['A2', 'E3'], ['E2', 'B2']], 'half') },
      { type: 'n', vol: 0.6, notes: drums(8, 'k.....h.....h...') },
    ],
  },
  // 가라앉은 기록보관소 — 물방울 떨어지듯 띄엄띄엄
  archive: {
    bpm: 80, loop: true,
    ch: [
      { type: 'p', duty: 0.125, vol: 0.6, decay: 0.15, sustain: 0.3, notes: `
        ./4 B4/2 ./2 E5/2 ./6   ./4 D5/2 ./2 C5/2 ./6
        ./4 A4/2 ./2 C5/2 ./2 B4/4   G#4/16
        ./4 B4/2 ./2 E5/2 ./2 F5/4   E5/2 ./2 D5/2 ./2 C5/8
        ./4 A4/2 ./2 B4/2 ./2 G#4/4  A4/16` },
      { type: 'p', duty: 0.5, vol: 0.18, decay: 0.3, sustain: 0.4, notes: 'A3/16 A3/16 F3/16 E3/16 A3/16 D3/16 E3/16 A3/16' },
      { type: 'w', vol: 0.8, notes: bass([['A2', 'E3'], ['A2', 'E3'], ['F2', 'C3'], ['E2', 'B2'], ['A2', 'E3'], ['D2', 'A2'], ['E2', 'B2'], ['A2', 'E3']], 'half') },
    ],
  },
  // 잉크샘 요새 — 무겁게 걷는 행진, 단조
  fortress: {
    bpm: 108, loop: true,
    ch: [
      { type: 'p', duty: 0.5, vol: 0.45, notes: `
        C4/4 ./2 C4/2 Eb4/4 G4/4   F4/4 Eb4/4 D4/8
        C4/4 ./2 C4/2 Eb4/4 Ab4/4  G4/12 ./4
        Ab4/4 ./2 Ab4/2 G4/4 F4/4  Eb4/4 F4/4 G4/8
        F4/4 Eb4/4 D4/4 B3/4       C4/12 ./4` },
      { type: 'w', vol: 0.85, notes: bass([['C2', 'G2'], ['G1', 'D2'], ['C2', 'G2'], ['Eb2', 'Bb2'], ['Ab1', 'Eb2'], ['Eb2', 'Bb2'], ['G1', 'D2'], ['C2', 'G2']], 'quarter') },
      { type: 'n', vol: 0.55, notes: drums(8, 'k...k...s...k.s.') },
    ],
  },
  // 엔딩 — 처음으로 이름을 붙이는 노래, 장조로 넓게
  ending: {
    bpm: 84, loop: true,
    ch: [
      { type: 'p', duty: 0.5, vol: 0.5, notes: `
        G4/6 A4/2 B4/4 D5/4   C5/8 B4/8
        A4/6 B4/2 C5/4 E5/4   D5/16
        E5/6 D5/2 C5/4 B4/4   A4/8 G4/4 A4/4
        B4/6 C5/2 A4/4 F#4/4  G4/16` },
      { type: 'p', duty: 0.25, vol: 0.18, decay: 0.15, sustain: 0.3, notes: arp([['G3', 'B3', 'D4'], ['C4', 'E4', 'G4'], ['A3', 'C4', 'E4'], ['D4', 'F#4', 'A4'], ['C4', 'E4', 'G4'], ['A3', 'C4', 'E4'], ['D4', 'F#4', 'A4'], ['G3', 'B3', 'D4']], [0, 1, 2, 1], 2) },
      { type: 'w', vol: 0.75, notes: bass([['G2', 'D3'], ['C2', 'G2'], ['A1', 'E2'], ['D2', 'A2'], ['C2', 'G2'], ['A1', 'E2'], ['D2', 'A2'], ['G2', 'D3']], 'half') },
    ],
  },
  // 중앙산 — 오르막, 점점 올라가는 선율
  mountain: {
    bpm: 116, loop: true,
    ch: [
      { type: 'p', duty: 0.5, vol: 0.5, notes: `
        C4/4 E4/4 G4/4 C5/4   B4/6 A4/2 G4/8
        A4/4 C5/4 E5/4 D5/4   C5/12 ./4
        F4/4 A4/4 C5/4 F5/4   E5/6 D5/2 C5/8
        D5/4 C5/4 B4/4 D5/4   C5/12 ./4` },
      { type: 'p', duty: 0.25, vol: 0.2, decay: 0.12, sustain: 0.2, notes: arp([['C4', 'E4', 'G4'], ['G3', 'B3', 'D4'], ['A3', 'C4', 'E4'], ['A3', 'C4', 'E4'], ['F3', 'A3', 'C4'], ['C4', 'E4', 'G4'], ['G3', 'B3', 'D4'], ['C4', 'E4', 'G4']], [0, 1, 2, 1], 2) },
      { type: 'w', vol: 0.8, notes: bass([['C2', 'G2'], ['G1', 'D2'], ['A1', 'E2'], ['A1', 'E2'], ['F1', 'C2'], ['C2', 'G2'], ['G1', 'D2'], ['C2', 'G2']], 'eighth') },
      { type: 'n', vol: 0.5, notes: drums(8, 'k...s...k.k.s...') },
    ],
  },
  // 기준점 동굴 — 낮고 울리는 소리, 메아리처럼 따라붙는 둘째 소리
  cavern: {
    bpm: 88, loop: true,
    ch: [
      { type: 'p', duty: 0.25, vol: 0.45, notes: `
        E4/8 G4/4 F#4/4   E4/8 B3/8
        C4/8 E4/4 D4/4   B3/16
        E4/8 G4/4 A4/4   B4/8 A4/4 G4/4
        F#4/8 G4/4 F#4/4  E4/16` },
      { type: 'p', duty: 0.125, vol: 0.18, notes: `
        ./2 E4/8 G4/4 F#4/2   E4/8 B3/8
        ./2 C4/8 E4/4 D4/2   B3/16
        ./2 E4/8 G4/4 A4/2   B4/8 A4/4 G4/4
        ./2 F#4/8 G4/4 F#4/2  E4/16` },
      { type: 'w', vol: 0.85, notes: 'E2/16 E2/16 C2/16 B1/16 E2/16 E2/16 B1/16 E2/16' },
      { type: 'n', vol: 0.35, notes: drums(8, 'k.......h.......') },
    ],
  },
  // 등대곶 — 바닷바람, 넓게 벌린 화음
  cape: {
    bpm: 112, loop: true,
    ch: [
      { type: 'p', duty: 0.5, vol: 0.5, notes: `
        G4/6 A4/2 B4/4 D5/4   C5/6 B4/2 A4/8
        G4/6 A4/2 B4/4 G4/4   E4/12 ./4
        C5/6 D5/2 E5/4 D5/4   C5/4 B4/4 A4/8
        B4/6 A4/2 G4/4 F#4/4  G4/12 ./4` },
      { type: 'p', duty: 0.25, vol: 0.2, decay: 0.12, sustain: 0.2, notes: arp([['G3', 'B3', 'D4'], ['A3', 'C4', 'E4'], ['G3', 'B3', 'D4'], ['E3', 'G3', 'B3'], ['C4', 'E4', 'G4'], ['A3', 'C4', 'E4'], ['D4', 'F#4', 'A4'], ['G3', 'B3', 'D4']], [0, 1, 2, 1], 2) },
      { type: 'w', vol: 0.8, notes: bass([['G2', 'D3'], ['A2', 'E3'], ['G2', 'D3'], ['E2', 'B2'], ['C2', 'G2'], ['A1', 'E2'], ['D2', 'A2'], ['G2', 'D3']], 'eighth') },
      { type: 'n', vol: 0.4, notes: drums(8, 'k.......s.....h.') },
    ],
  },
  // 등대 — 돌아가는 불빛처럼 되풀이되는 분산화음
  lighthouse: {
    bpm: 100, loop: true,
    ch: [
      { type: 'p', duty: 0.125, vol: 0.45, notes: `
        D5/2 A4/2 F4/2 A4/2 D5/2 A4/2 F4/2 A4/2   C5/2 A4/2 E4/2 A4/2 C5/2 A4/2 E4/2 A4/2
        Bb4/2 F4/2 D4/2 F4/2 Bb4/2 F4/2 D4/2 F4/2   A4/2 E4/2 C#4/2 E4/2 A4/8
        D5/2 A4/2 F4/2 A4/2 E5/2 A4/2 F4/2 A4/2   F5/2 C5/2 A4/2 C5/2 E5/2 C5/2 A4/2 C5/2
        D5/2 Bb4/2 G4/2 Bb4/2 C#5/2 A4/2 E4/2 A4/2  D5/16` },
      { type: 'w', vol: 0.8, notes: bass([['D2', 'A2'], ['C2', 'G2'], ['Bb1', 'F2'], ['A1', 'E2'], ['D2', 'A2'], ['F2', 'C3'], ['G2', 'D3'], ['D2', 'A2']], 'quarter') },
      { type: 'n', vol: 0.4, notes: drums(8, 'k...h...s...h...') },
    ],
  },
  // 측량국 캠프 — 살금살금, 반음 내려가는 베이스
  camp: {
    bpm: 96, loop: true,
    ch: [
      { type: 'p', duty: 0.25, vol: 0.4, notes: `
        ./4 A4/2 ./2 C5/2 ./2 B4/2 ./2   ./4 G#4/2 ./2 A4/4 ./4
        ./4 A4/2 ./2 C5/2 ./2 D5/2 ./2   E5/4 D5/2 C5/2 B4/8
        ./4 E5/2 ./2 D5/2 ./2 C5/2 ./2   ./4 B4/2 ./2 A4/4 ./4
        ./4 F4/2 ./2 G#4/2 ./2 B4/2 ./2  A4/12 ./4` },
      { type: 'w', vol: 0.75, notes: `
        A2/4 ./4 A2/4 ./4   G#2/4 ./4 G#2/4 ./4   G2/4 ./4 G2/4 ./4   F#2/4 ./4 F2/4 E2/4
        A2/4 ./4 A2/4 ./4   G#2/4 ./4 G#2/4 ./4   F2/4 ./4 E2/4 ./4   A2/4 E2/4 A1/8` },
      { type: 'n', vol: 0.45, notes: drums(8, '..h...h...h...hh') },
    ],
  },
  // 붉은 절벽 — 바람 부는 높은 곳, 도리아 느낌
  cliff: {
    bpm: 120, loop: true,
    ch: [
      { type: 'p', duty: 0.5, vol: 0.55, notes: `
        D4/4 F4/2 G4/2 A4/6 C5/2   B4/4 A4/4 G4/8
        F4/4 G4/2 A4/2 C5/6 D5/2   A4/12 ./4
        D5/4 C5/2 A4/2 G4/6 F4/2   G4/4 A4/4 B4/8
        A4/4 G4/2 F4/2 E4/6 F4/2   D4/12 ./4` },
      { type: 'p', duty: 0.25, vol: 0.22, decay: 0.12, sustain: 0.2, notes: arp([['D4', 'F4', 'A4'], ['G4', 'B4', 'D5'], ['F4', 'A4', 'C5'], ['D4', 'F4', 'A4'], ['D4', 'F4', 'A4'], ['G4', 'B4', 'D5'], ['C4', 'E4', 'G4'], ['D4', 'F4', 'A4']], [0, 1, 2, 1], 2) },
      { type: 'w', vol: 0.85, notes: bass([['D2', 'A2'], ['G2', 'D3'], ['F2', 'C3'], ['D2', 'A2'], ['D2', 'A2'], ['G2', 'D3'], ['C2', 'G2'], ['D2', 'A2']], 'eighth') },
      { type: 'n', vol: 0.6, notes: drums(8, 'k...h.k.s...h.h.') },
    ],
  },
  // 옛 인쇄소 — 철컥철컥 인쇄기 박자
  press: {
    bpm: 104, loop: true,
    ch: [
      { type: 'p', duty: 0.125, vol: 0.5, notes: `
        E4/2 ./2 E4/2 G4/2 ./4 F#4/4   E4/2 ./2 B3/2 ./2 C4/8
        E4/2 ./2 E4/2 G4/2 ./4 A4/4   G4/2 ./2 F#4/2 ./2 E4/8
        C5/2 ./2 B4/2 A4/2 ./4 G4/4   F#4/2 ./2 G4/2 ./2 A4/8
        B4/2 ./2 A4/2 G4/2 ./4 F#4/4   E4/16` },
      { type: 'w', vol: 0.8, notes: bass([['E2', 'B2'], ['C2', 'G2'], ['E2', 'B2'], ['B1', 'F#2'], ['A1', 'E2'], ['D2', 'A2'], ['B1', 'F#2'], ['E2', 'B2']], 'eighth') },
      { type: 'n', vol: 0.7, notes: drums(8, 'k.h.s.h.k.h.s.hh') },
    ],
  },
  // 등장 전 긴장 (보스 방 앞, 컷신)
  tension: {
    bpm: 70, loop: true,
    ch: [
      { type: 'p', duty: 0.125, vol: 0.4, decay: 0.3, sustain: 0.4, notes: 'E4/8 F4/8 E4/8 D#4/8' },
      { type: 'w', vol: 0.8, notes: 'E2/16 E2/16' },
    ],
  },
};

export const JINGLES = {
  item: { bpm: 140, ch: [
    { type: 'p', duty: 0.5, notes: 'G4/2 C5/2 E5/2 G5/2 ./2 E5/2 G5/8' },
    { type: 'w', notes: 'C3/4 E3/4 G3/4 C4/8' } ] },
  small: { bpm: 160, ch: [
    { type: 'p', duty: 0.5, notes: 'C5/2 E5/2 G5/2 C6/6' } ] },
  secret: { bpm: 170, ch: [
    { type: 'p', duty: 0.25, notes: 'C5/1 E5/1 G5/1 C6/1 G5/1 C6/1 E6/6' } ] },
  victory: { bpm: 130, ch: [
    { type: 'p', duty: 0.5, notes: 'C5/2 C5/2 C5/2 G5/6 E5/2 F5/2 G5/2 C6/8' },
    { type: 'w', notes: 'C3/6 G3/6 F3/4 G3/4 C3/8' } ] },
  ink: { bpm: 180, ch: [
    { type: 'p', duty: 0.25, notes: 'E5/1 G5/1 B5/1 E6/3 D6/1 B5/4' } ] },
  gameover: { bpm: 80, ch: [
    { type: 'p', duty: 0.5, notes: 'G4/4 F4/4 E4/4 D4/4 C4/12' },
    { type: 'w', notes: 'C3/16 C2/12' } ] },
};

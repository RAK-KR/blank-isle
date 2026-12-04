// 시작점: 글꼴을 불러오고, 화면을 맞추고, 고정 간격으로 게임을 돌림
import { layout } from './core/screens.js';
import { loadFonts } from './core/text.js';
import { initAudio } from './core/audio.js';
import { input } from './core/input.js';
import { Game } from './game.js';
import { initTop } from './map/topscreen.js';

await loadFonts();
layout();
const G = new Game();
initTop(G);
window.__G = G; // 자동 테스트용

// 첫 입력에서 소리 켜기 (브라우저 정책)
const unlock = () => initAudio();
addEventListener('pointerdown', unlock, { once: true });
input.onAny(unlock);

const STEP = 1 / 60;
let acc = 0, last = performance.now();
function frame(now) {
  acc += Math.min(0.1, (now - last) / 1000);
  last = now;
  try {
    while (acc >= STEP) { G.update(STEP); acc -= STEP; }
    G.draw();
  } catch (err) { console.error(err); acc = 0; }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

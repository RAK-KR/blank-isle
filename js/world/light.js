// 어두운 방: 화면 전체를 가장 어두운 색으로 덮고, 빛(등불·횃불·잉크) 둘레만 뚫어 줌.
// 빛 가장자리는 점 격자(디더)로 흐려서 게임보이 느낌을 냄. 반 해상도(128×88)로 계산.
import { BAYER } from './bayer.js';

const BW = 128, BH = 88;
const cv = document.createElement('canvas'); cv.width = BW; cv.height = BH;
const cx = cv.getContext('2d');
const img = cx.createImageData(BW, BH);
const DARK = [15, 56, 15];

/** lights: [{x, y, r}] (방 좌표). 가장자리 25%는 디더 */
export function drawDark(ctx, lights, oy) {
  const d = img.data;
  const L = lights.map(l => ({ x: l.x / 2, y: l.y / 2, r: l.r / 2, r2: (l.r / 2) ** 2, in2: (l.r / 2 * 0.72) ** 2 }));
  for (let j = 0; j < BH; j++) for (let i = 0; i < BW; i++) {
    let best = 0;
    for (const l of L) {
      const dx = i + 0.5 - l.x, dy = j + 0.5 - l.y, dd = dx * dx + dy * dy;
      if (dd >= l.r2) continue;
      if (dd <= l.in2) { best = 1; break; }
      const v = (l.r - Math.sqrt(dd)) / (l.r * 0.28);
      if (v > best) best = v;
    }
    const k = (j * BW + i) * 4;
    const lit = best >= 1 || best > BAYER[(j & 3) * 4 + (i & 3)];
    if (lit) d[k + 3] = 0;
    else { d[k] = DARK[0]; d[k + 1] = DARK[1]; d[k + 2] = DARK[2]; d[k + 3] = 255; }
  }
  cx.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(cv, 0, oy, 256, 176);
}

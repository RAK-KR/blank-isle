// 등불: 들고 있으면 어두운 방에서 솔 둘레가 밝음(투명 먹 다리도 보임).
// 버튼을 누르면 앞을 비춤 → 꺼진 횃불을 켜고, 거미줄을 태움.
import { sfx } from '../core/audio.js';

export const LAMP_R = 46;

export function useLamp(G, p) {
  p.lampT = 0.3;
  sfx('lamp');
  // 바로 앞 칸, 그다음 칸 순서로 찾아봄
  for (const dist of [10, 20]) {
    const [fx, fy] = p.frontPoint(dist);
    const tx = Math.floor(fx / 16), ty = Math.floor(fy / 16);
    const inf = G.room.info(tx, ty);
    if (!inf) continue;
    if (inf.unlit) { G.lightTorch(tx, ty); return true; }
    if (inf.burn) { G.burnWeb(tx, ty); return true; }
    if (inf.solid) break;
  }
  return false;
}

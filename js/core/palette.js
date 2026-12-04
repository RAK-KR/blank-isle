// 게임보이 원래 4색. 0 = 가장 어두움, 3 = 가장 밝음.
export const SHADES = ['#0f380f', '#306230', '#8bac0f', '#9bbc0f'];
export const RGB = [[15, 56, 15], [48, 98, 48], [139, 172, 15], [155, 188, 15]];
// pixelfx 효과에 넘기는 색 띠 (어두움 → 밝음)
export const FX_RAMP = [...SHADES];

// 밝기 경계: 네 색의 밝기 중간값
const T0 = 58, T1 = 111, T2 = 151;
const cache = new Map();
function shadeOf(r, g, b) {
  const key = (r << 16) | (g << 8) | b;
  let k = cache.get(key);
  if (k === undefined) {
    const L = 0.299 * r + 0.587 * g + 0.114 * b;
    k = L < T0 ? 0 : L < T1 ? 1 : L < T2 ? 2 : 3;
    cache.set(key, k);
  }
  return k;
}

/**
 * 캔버스 전체를 4색으로 바꿉니다.
 * fade: 0이면 그대로, 1~3이면 그만큼 어둡게(음수면 밝게) 옮겨서 화면 전환에 씁니다.
 */
export function gbify(ctx, fade = 0) {
  const { width: w, height: h } = ctx.canvas;
  const img = ctx.getImageData(0, 0, w, h), d = img.data;
  for (let p = 0; p < d.length; p += 4) {
    let k = shadeOf(d[p], d[p + 1], d[p + 2]);
    if (fade) k = Math.max(0, Math.min(3, k - fade));
    const c = RGB[k];
    d[p] = c[0]; d[p + 1] = c[1]; d[p + 2] = c[2]; d[p + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}

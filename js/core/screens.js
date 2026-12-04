// 위·아래 두 화면 캔버스와 화면 크기 맞추기
export const W = 256, H = 192;

export const topCanvas = document.getElementById('top');
export const botCanvas = document.getElementById('bot');
export const top = topCanvas.getContext('2d', { willReadFrequently: true });
export const bot = botCanvas.getContext('2d', { willReadFrequently: true });
top.imageSmoothingEnabled = false;
bot.imageSmoothingEnabled = false;

export const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
document.body.classList.toggle('touch', isTouch);

export function layout() {
  const shell = document.getElementById('shell');
  const pad = document.getElementById('pad');
  const padH = isTouch ? pad.offsetHeight + 8 : 36;
  const vw = window.innerWidth, vh = window.innerHeight;
  const fit = v => (v >= 2 ? Math.floor(v) : Math.max(1, v));
  // 위아래로 쌓기 (DS 그대로)
  const stack = fit(Math.min((vw - 40) / W, (vh - padH - 70) / (H * 2)));
  // 넓은 화면에서는 좌우로 나란히 놓아 더 크게
  const side = fit(Math.min((vw - 80) / (W * 2), (vh - padH - 50) / H));
  const wide = !isTouch && side >= stack * 1.25;
  shell.classList.toggle('wide', wide);
  const scale = wide ? side : stack;
  const cw = Math.round(W * scale), ch = Math.round(H * scale);
  for (const c of [topCanvas, botCanvas]) { c.style.width = cw + 'px'; c.style.height = ch + 'px'; }
  shell.style.width = wide ? '' : (cw + 32) + 'px';
}
addEventListener('resize', layout);

/** 화면 좌표(clientX/Y) → 캔버스 픽셀 좌표 */
export function toCanvas(canvas, e) {
  const r = canvas.getBoundingClientRect();
  return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H];
}

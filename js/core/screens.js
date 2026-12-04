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
  const padH = isTouch ? pad.offsetHeight + 8 : 40;
  const vw = window.innerWidth, vh = window.innerHeight;
  // 두 화면 + 경첩 + 테두리 여백
  const chrome = 18 + 14 + 18 + 12;
  let scale = Math.min((vw - 24) / W, (vh - padH - chrome) / (H * 2));
  if (scale >= 2) scale = Math.floor(scale);
  scale = Math.max(1, scale);
  const cw = Math.round(W * scale), ch = Math.round(H * scale);
  for (const c of [topCanvas, botCanvas]) { c.style.width = cw + 'px'; c.style.height = ch + 'px'; }
  shell.style.width = (cw + 24) + 'px';
}
addEventListener('resize', layout);

/** 화면 좌표(clientX/Y) → 캔버스 픽셀 좌표 */
export function toCanvas(canvas, e) {
  const r = canvas.getBoundingClientRect();
  return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H];
}

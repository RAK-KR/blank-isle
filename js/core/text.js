// 도트 한글 글꼴(Galmuri) 그리기. 4색 변환에서 반투명 가장자리가 잘려 또렷해집니다.
import { SHADES } from './palette.js';

export const FONT = '12px Galmuri11';
export const FONT_S = '10px Galmuri9';
export const LINE = 13;

export async function loadFonts() {
  try {
    await Promise.all([document.fonts.load(FONT, '가나다ABC'), document.fonts.load(FONT_S, '가나다ABC')]);
  } catch (e) { /* 글꼴이 늦어도 게임은 진행 */ }
}

export function text(ctx, str, x, y, shade = 0, font = FONT, align = 'left') {
  ctx.font = font;
  ctx.textBaseline = 'top';
  ctx.textAlign = align;
  ctx.fillStyle = SHADES[shade];
  ctx.fillText(str, Math.round(x), Math.round(y));
}

export function width(ctx, str, font = FONT) {
  ctx.font = font;
  return ctx.measureText(str).width;
}

/** 폭에 맞춰 줄바꿈. 한글은 글자 단위, 공백 우선. \n은 강제 줄바꿈 */
export function wrap(ctx, str, maxW, font = FONT) {
  ctx.font = font;
  const out = [];
  for (const para of str.split('\n')) {
    let line = '';
    const words = para.split(/(\s+)/);
    for (const w of words) {
      if (!w) continue;
      const tryLine = line + w;
      if (ctx.measureText(tryLine).width <= maxW) { line = tryLine; continue; }
      if (line.trim()) { out.push(line.trimEnd()); line = ''; }
      // 한 단어가 너무 길면 글자 단위로 자름
      let piece = w.trimStart();
      while (ctx.measureText(piece).width > maxW) {
        let k = piece.length;
        while (k > 1 && ctx.measureText(piece.slice(0, k)).width > maxW) k--;
        out.push(piece.slice(0, k));
        piece = piece.slice(k);
      }
      line = piece;
    }
    out.push(line.trimEnd());
  }
  return out;
}

/** 테두리 있는 상자 */
export function box(ctx, x, y, w, h, fill = 3, border = 0) {
  ctx.fillStyle = SHADES[border];
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = SHADES[fill];
  ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
  ctx.fillStyle = SHADES[border];
  ctx.fillRect(x + 2, y + 2, w - 4, 1);
  ctx.fillRect(x + 2, y + h - 3, w - 4, 1);
  ctx.fillRect(x + 2, y + 2, 1, h - 4);
  ctx.fillRect(x + w - 3, y + 2, 1, h - 4);
}

// 대사창: 아래 화면 아래쪽 3줄. 글자가 한 자씩 나오고, 확인 버튼으로 넘김. 선택지 지원.
import { input } from '../core/input.js';
import { sfx } from '../core/audio.js';
import { box, text, wrap, FONT, LINE, FONT_S } from '../core/text.js';
import { SHADES } from '../core/palette.js';

const BOX_X = 4, BOX_W = 248, BOX_H = 50, LINES = 3;

export class Dialog {
  constructor() { this.cur = null; this.measure = document.createElement('canvas').getContext('2d'); }
  get active() { return !!this.cur; }

  /** 대사 보이기. 끝나면 resolve. choices가 있으면 고른 번호로 resolve */
  show(speaker, str, choices = null, pos = 'bottom') {
    return new Promise(resolve => {
      const lines = wrap(this.measure, str, BOX_W - 16, FONT);
      const pages = [];
      for (let i = 0; i < lines.length; i += LINES) pages.push(lines.slice(i, i + LINES));
      this.cur = { speaker, pages, page: 0, shown: 0, resolve, choices, sel: 0, pos, blink: 0, wait: 0.12 };
    });
  }

  update(dt) {
    const c = this.cur;
    if (!c) return;
    c.blink += dt;
    if (c.wait > 0) { c.wait -= dt; input.eatAll(); return; }
    const page = c.pages[c.page], total = page.join('').length;
    const last = c.page === c.pages.length - 1;
    if (c.shown < total) {
      const before = Math.floor(c.shown);
      c.shown = Math.min(total, c.shown + dt * (input.down('a') ? 90 : 38));
      if (Math.floor(c.shown) !== before && Math.floor(c.shown) % 2 === 0) sfx('text');
      if (input.pressed('a') || input.pressed('b')) { c.shown = total; input.eatAll(); }
      return;
    }
    if (last && c.choices) {
      if (input.pressed('up') || input.pressed('left')) { c.sel = (c.sel + c.choices.length - 1) % c.choices.length; sfx('select'); }
      if (input.pressed('down') || input.pressed('right')) { c.sel = (c.sel + 1) % c.choices.length; sfx('select'); }
    }
    if (input.pressed('a') || (!c.choices && input.pressed('b'))) {
      input.eatAll();
      if (!last) { c.page++; c.shown = 0; sfx('select'); return; }
      const r = c.choices ? c.sel : 0;
      this.cur = null;
      sfx('select');
      c.resolve(r);
    }
  }

  draw(ctx) {
    const c = this.cur;
    if (!c) return;
    const y = c.pos === 'top' ? 20 : 192 - BOX_H - 4;
    box(ctx, BOX_X, y, BOX_W, BOX_H, 3, 0);
    if (c.speaker) {
      ctx.font = FONT_S;
      const w = Math.ceil(ctx.measureText(c.speaker).width) + 10;
      box(ctx, BOX_X + 6, y - 11, w, 14, 0, 0);
      text(ctx, c.speaker, BOX_X + 11, y - 9, 3, FONT_S);
    }
    const page = c.pages[c.page];
    let left = Math.floor(c.shown);
    page.forEach((ln, i) => {
      const part = ln.slice(0, Math.max(0, left));
      left -= ln.length;
      text(ctx, part, BOX_X + 8, y + 6 + i * LINE, 0, FONT);
    });
    const total = page.join('').length;
    const done = c.shown >= total;
    const last = c.page === c.pages.length - 1;
    if (done && last && c.choices) {
      // 선택지 상자
      const ow = 90, oh = c.choices.length * 14 + 8, ox = 256 - ow - 8, oy = y - oh - 2;
      box(ctx, ox, oy, ow, oh, 3, 0);
      c.choices.forEach((o, i) => {
        text(ctx, o, ox + 16, oy + 5 + i * 14, 0, FONT);
        if (i === c.sel && Math.floor(c.blink * 4) % 2 === 0) { ctx.fillStyle = SHADES[0]; ctx.fillRect(ox + 7, oy + 8 + i * 14, 4, 5); }
      });
    } else if (done && Math.floor(c.blink * 3) % 2 === 0) {
      ctx.fillStyle = SHADES[0];
      const ax = BOX_X + BOX_W - 12, ay = y + BOX_H - 9;
      ctx.fillRect(ax, ay, 5, 1); ctx.fillRect(ax + 1, ay + 1, 3, 1); ctx.fillRect(ax + 2, ay + 2, 1, 1);
    }
  }
}

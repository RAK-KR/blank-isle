// pixelfx(MIT, js/vendor/pixelfx/LICENSE) 효과를 아래 화면에 얹는 얇은 포장.
// 효과는 원래 색으로 그려지고, 매 프레임 마지막 4색 변환에서 게임보이 색이 됩니다.
import { createFrame, clearFrame, createFx, composite } from '../vendor/pixelfx/core/index.js';
import * as poof from '../vendor/pixelfx/fx/spawn/poof.js';
import * as hitFlash from '../vendor/pixelfx/fx/impacts/hit-flash.js';
import * as keyGlint from '../vendor/pixelfx/fx/pickups/key-glint.js';
import * as heartPickup from '../vendor/pixelfx/fx/pickups/heart-pickup.js';
import * as collectBurst from '../vendor/pixelfx/fx/pickups/collect-burst.js';
import * as fog from '../vendor/pixelfx/fx/weather/fog.js';
import * as leaves from '../vendor/pixelfx/fx/weather/falling-leaves.js';
import * as torch from '../vendor/pixelfx/fx/fire/torch.js';
import * as splash from '../vendor/pixelfx/fx/water/splash.js';
import { FX_RAMP } from './palette.js';
import { W, H } from './screens.js';

export const FX = { poof, hitFlash, keyGlint, heartPickup, collectBurst, fog, leaves, torch, splash };

const frame = createFrame(W, H);
const img = new ImageData(W, H);
const layer = document.createElement('canvas');
layer.width = W; layer.height = H;
const lctx = layer.getContext('2d');

let live = [];

/** 효과 하나 띄우기. opts.ramp=false면 원래 색(4색 변환 때 밝기로만 반영) */
export function spawnFx(name, x, y, opts = {}) {
  const mod = FX[name];
  if (!mod) return null;
  const o = { x, y, light: 0.6, ...opts };
  if (opts.ramp !== false && !o.palette) o.palette = FX_RAMP;
  const fx = createFx(mod, o);
  const item = { fx, layer: opts.layer || 'front', tag: opts.tag || null, life: opts.life ?? Infinity, age: 0 };
  live.push(item);
  return item;
}
export function stopFx(item) { if (item) item.fx.stop(); }
export function clearFx(tag = null) { live = tag ? live.filter(i => i.tag !== tag) : []; }

export function updateFx(dt) {
  for (const i of live) { i.fx.update(dt); i.age += dt; if (i.age > i.life) i.fx.stop(); }
  live = live.filter(i => !i.fx.done());
}

export function drawFx(ctx, which = 'front', ox = 0, oy = 0) {
  const items = live.filter(i => i.layer === which);
  if (!items.length) return;
  clearFrame(frame);
  for (const i of items) i.fx.draw(frame);
  composite(frame, img.data, null, 1);
  lctx.clearRect(0, 0, W, H);
  lctx.putImageData(img, 0, 0);
  ctx.drawImage(layer, ox, oy);
}

// 키보드와 터치 버튼을 같은 논리 버튼으로 묶습니다.
// up/down/left/right, a(칼·확인), b(도구 1), c(도구 2), start(메뉴)
const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  KeyZ: 'a', Space: 'a', KeyJ: 'a',
  KeyX: 'b', KeyK: 'b',
  KeyC: 'c', KeyL: 'c',
  Enter: 'start', Escape: 'start',
};
const BUTTONS = ['up', 'down', 'left', 'right', 'a', 'b', 'c', 'start'];

const held = Object.fromEntries(BUTTONS.map(b => [b, 0]));   // 누르고 있는 출처 수
const pressedQ = new Set();
let pressedNow = new Set();
let anyListeners = [];

function press(b) { if (!held[b]) pressedQ.add(b); held[b]++; anyListeners.forEach(f => f()); }
function release(b) { held[b] = Math.max(0, held[b] - 1); }

addEventListener('keydown', e => {
  const b = KEYMAP[e.code];
  if (!b) return;
  e.preventDefault();
  if (e.repeat) return;
  press(b);
});
addEventListener('keyup', e => {
  const b = KEYMAP[e.code];
  if (!b) return;
  e.preventDefault();
  held[b] = 0;
});
addEventListener('blur', () => { for (const b of BUTTONS) held[b] = 0; });

// ---- 터치: 방향 패드 ----
const dpad = document.getElementById('dpad');
const padDirs = { up: false, down: false, left: false, right: false };
function setPad(dirs) {
  for (const d of ['up', 'down', 'left', 'right']) {
    if (dirs[d] && !padDirs[d]) press(d);
    if (!dirs[d] && padDirs[d]) release(d);
    padDirs[d] = dirs[d];
  }
  dpad.dataset.dir = Object.keys(dirs).filter(k => dirs[k]).join(' ');
}
function padFromEvent(e) {
  const r = dpad.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
  const dz = 0.12, dirs = { up: false, down: false, left: false, right: false };
  if (Math.hypot(x, y) < dz) return dirs;
  const a = Math.atan2(y, x), s = Math.PI / 8;
  // 8방향
  if (a > -3 * s && a < 3 * s) dirs.right = true;
  if (a > 5 * s || a < -5 * s) dirs.left = true;
  if (a > s && a < 7 * s) dirs.down = true;
  if (a < -s && a > -7 * s) dirs.up = true;
  return dirs;
}
if (dpad) {
  let pid = null;
  dpad.addEventListener('pointerdown', e => { pid = e.pointerId; dpad.setPointerCapture(pid); setPad(padFromEvent(e)); e.preventDefault(); });
  dpad.addEventListener('pointermove', e => { if (e.pointerId === pid) setPad(padFromEvent(e)); });
  const end = e => { if (e.pointerId === pid) { pid = null; setPad({ up: false, down: false, left: false, right: false }); } };
  dpad.addEventListener('pointerup', end);
  dpad.addEventListener('pointercancel', end);
}
// ---- 터치: 버튼 ----
document.querySelectorAll('[data-btn]').forEach(el => {
  const b = el.dataset.btn;
  const ids = new Set();
  el.addEventListener('pointerdown', e => { ids.add(e.pointerId); el.setPointerCapture(e.pointerId); el.classList.add('on'); press(b); e.preventDefault(); });
  const end = e => { if (ids.delete(e.pointerId)) { el.classList.remove('on'); release(b); } };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
});

export const input = {
  /** 매 업데이트 시작에 부름: 이번 프레임에 새로 눌린 버튼 확정 */
  poll() { pressedNow = new Set(pressedQ); pressedQ.clear(); },
  down(b) { return held[b] > 0; },
  pressed(b) { return pressedNow.has(b); },
  /** 이번 프레임의 눌림을 먹어서 다른 곳에서 다시 처리하지 않게 함 */
  eat(b) { pressedNow.delete(b); },
  eatAll() { pressedNow.clear(); },
  dir() {
    let x = 0, y = 0;
    if (held.left) x -= 1; if (held.right) x += 1;
    if (held.up) y -= 1; if (held.down) y += 1;
    return [x, y];
  },
  onAny(f) { anyListeners.push(f); },
  /** 자동 테스트용 */
  _press: press, _release: release, _held: held,
};

// 게임보이 소리 4채널 흉내: 사각파 2개(p1·p2), 파형 1개(w), 잡음 1개(n)
import { SONGS, JINGLES } from './music.js';

let ac = null, master = null, musicBus = null, sfxBus = null;
const duty = {};
let noiseBuf = null;
let muted = false;

export function initAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ac = new AC();
  master = ac.createGain(); master.gain.value = 0.22; master.connect(ac.destination);
  musicBus = ac.createGain(); musicBus.gain.value = 0.8; musicBus.connect(master);
  sfxBus = ac.createGain(); sfxBus.gain.value = 1.0; sfxBus.connect(master);
  for (const d of [0.125, 0.25, 0.5]) duty[d] = pulseWave(d);
  duty.wave = softWave();
  // 짧은 주기 잡음 (LFSR 느낌)
  noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const ch = noiseBuf.getChannelData(0);
  let lfsr = 0x7fff;
  for (let i = 0; i < ch.length; i++) {
    const bit = (lfsr ^ (lfsr >> 1)) & 1;
    lfsr = (lfsr >> 1) | (bit << 14);
    ch[i] = (lfsr & 1) ? 0.8 : -0.8;
  }
  setInterval(tick, 25);
}
export function setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : 0.22; }
export function isMuted() { return muted; }

function pulseWave(d) {
  const n = 64, re = new Float32Array(n), im = new Float32Array(n);
  for (let k = 1; k < n; k++) { re[k] = (2 / (k * Math.PI)) * Math.sin(2 * k * Math.PI * d); im[k] = (2 / (k * Math.PI)) * (1 - Math.cos(2 * k * Math.PI * d)); }
  return ac.createPeriodicWave(re, im);
}
function softWave() {
  // 파형 채널: 4비트 계단 삼각파 느낌
  const n = 32, re = new Float32Array(n), im = new Float32Array(n);
  for (let k = 1; k < n; k += 2) im[k] = 8 / (Math.PI * Math.PI * k * k) * (((k - 1) / 2) % 2 ? -1 : 1);
  im[2] = 0.08;
  return ac.createPeriodicWave(re, im);
}

const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function freq(name) {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) return 0;
  let s = NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  const midi = (+m[3] + 1) * 12 + s;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function tone(bus, t, f, len, { wave = 0.5, vol = 0.3, attack = 0.004, decay = 0.25, sustain = 0.6, release = 0.03, slide = 0 } = {}) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.setPeriodicWave(duty[wave]);
  o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t + len);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.linearRampToValueAtTime(vol * sustain, t + attack + Math.min(decay, len * 0.8));
  g.gain.setValueAtTime(vol * sustain, t + len);
  g.gain.linearRampToValueAtTime(0, t + len + release);
  o.connect(g); g.connect(bus);
  o.start(t); o.stop(t + len + release + 0.02);
}
function noise(bus, t, len, { vol = 0.25, rate = 1, decay = 0.1, hp = 0 } = {}) {
  const s = ac.createBufferSource(), g = ac.createGain();
  s.buffer = noiseBuf; s.loop = true; s.playbackRate.value = rate;
  let node = s;
  if (hp) { const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp; s.connect(f); node = f; }
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + Math.max(0.02, decay));
  node.connect(g); g.connect(bus);
  s.start(t, Math.random() * 0.5); s.stop(t + len + 0.05);
}

// ---------- 음악 순서기 ----------
let song = null, songName = null, startAt = 0, nextStep = 0, stepDur = 0, events = null, songLen = 0;

function compile(sg) {
  // 채널별 토큰 "C4/2 ./4" → [{step, len, note}]
  const ev = [];
  let total = 0;
  for (const ch of sg.ch) {
    let step = 0;
    const list = [];
    for (const tok of ch.notes.trim().split(/\s+/)) {
      const [n, l] = tok.split('/');
      const len = l ? +l : 1;
      if (n !== '.') list.push({ step, len, n });
      step += len;
    }
    total = Math.max(total, step);
    ev.push({ ch, list, idx: 0 });
  }
  return { ev, total };
}

export function playMusic(name) {
  if (!ac || name === songName) return;
  stopMusic();
  const sg = SONGS[name];
  if (!sg) return;
  songName = name; song = sg;
  const c = compile(sg);
  events = c.ev; songLen = c.total;
  stepDur = 60 / sg.bpm / 4;
  startAt = ac.currentTime + 0.08;
  nextStep = 0;
  musicBus.gain.cancelScheduledValues(ac.currentTime);
  musicBus.gain.setValueAtTime(0.8, ac.currentTime);
}
export function stopMusic(fade = 0) {
  if (!ac) return;
  if (fade && songName) {
    musicBus.gain.setValueAtTime(musicBus.gain.value, ac.currentTime);
    musicBus.gain.linearRampToValueAtTime(0, ac.currentTime + fade);
    const n = songName;
    setTimeout(() => { if (songName === n) { songName = null; song = null; } }, fade * 1000);
    return;
  }
  songName = null; song = null;
}
export function currentMusic() { return songName; }

function tick() {
  if (!ac || !song) return;
  const ahead = ac.currentTime + 0.15;
  while (startAt + nextStep * stepDur < ahead) {
    const loopStep = nextStep % songLen;
    const t = startAt + nextStep * stepDur;
    for (const e of events) {
      for (const n of e.list) {
        if (n.step !== loopStep) continue;
        playNote(e.ch, n, t);
      }
    }
    nextStep++;
    if (!song.loop && nextStep >= songLen) { song = null; songName = null; break; }
  }
}
function playNote(ch, n, t) {
  const len = n.len * stepDur;
  if (ch.type === 'n') {
    const kind = n.n;
    if (kind === 'k') noise(musicBus, t, 0.12, { vol: 0.35 * (ch.vol ?? 1), rate: 0.15, decay: 0.12 });
    else if (kind === 's') noise(musicBus, t, 0.12, { vol: 0.22 * (ch.vol ?? 1), rate: 0.6, decay: 0.1, hp: 800 });
    else if (kind === 'h') noise(musicBus, t, 0.05, { vol: 0.12 * (ch.vol ?? 1), rate: 1, decay: 0.035, hp: 5000 });
    return;
  }
  const f = freq(n.n);
  if (!f) return;
  if (ch.type === 'w') tone(musicBus, t, f, len * 0.95, { wave: 'wave', vol: 0.5 * (ch.vol ?? 1), decay: 0.05, sustain: 0.9, release: 0.02 });
  else tone(musicBus, t, f, len * (ch.gate ?? 0.9), { wave: ch.duty ?? 0.5, vol: 0.28 * (ch.vol ?? 1), decay: ch.decay ?? 0.2, sustain: ch.sustain ?? 0.55 });
}

// ---------- 짧은 곡(아이템 획득 등) ----------
export function playJingle(name, then = null) {
  if (!ac) return;
  const j = JINGLES[name];
  if (!j) return;
  const prev = songName;
  stopMusic();
  const sd = 60 / j.bpm / 4;
  const t0 = ac.currentTime + 0.05;
  let end = 0;
  for (const ch of j.ch) {
    let step = 0;
    for (const tok of ch.notes.trim().split(/\s+/)) {
      const [n, l] = tok.split('/');
      const len = l ? +l : 1;
      if (n !== '.') {
        const f = freq(n);
        if (ch.type === 'w') tone(sfxBus, t0 + step * sd, f, len * sd * 0.95, { wave: 'wave', vol: 0.45, decay: 0.05, sustain: 0.9 });
        else tone(sfxBus, t0 + step * sd, f, len * sd * 0.9, { wave: ch.duty ?? 0.5, vol: 0.3, decay: 0.3, sustain: 0.5 });
      }
      step += len;
    }
    end = Math.max(end, step * sd);
  }
  setTimeout(() => { if (then !== false) playMusic(then || prev); }, end * 1000 + 250);
  return end;
}

// ---------- 효과음 ----------
export function sfx(name) {
  if (!ac || muted) return;
  const t = ac.currentTime + 0.005, B = sfxBus;
  switch (name) {
    case 'sword': noise(B, t, 0.09, { vol: 0.25, rate: 0.9, decay: 0.08, hp: 2500 }); tone(B, t, 880, 0.05, { wave: 0.125, vol: 0.08, slide: 0.5 }); break;
    case 'hit': tone(B, t, 220, 0.08, { wave: 0.5, vol: 0.3, slide: 0.4 }); noise(B, t, 0.06, { vol: 0.2, rate: 0.5, decay: 0.06 }); break;
    case 'clink': tone(B, t, 1400, 0.05, { wave: 0.125, vol: 0.18 }); tone(B, t + 0.04, 1900, 0.05, { wave: 0.125, vol: 0.12 }); break;
    case 'kill': noise(B, t, 0.3, { vol: 0.3, rate: 0.35, decay: 0.28 }); tone(B, t, 440, 0.18, { wave: 0.5, vol: 0.15, slide: 0.25 }); break;
    case 'hurt': tone(B, t, 600, 0.06, { wave: 0.5, vol: 0.3 }); tone(B, t + 0.07, 300, 0.12, { wave: 0.5, vol: 0.3, slide: 0.6 }); break;
    case 'ink': tone(B, t, 1046, 0.05, { wave: 0.25, vol: 0.2 }); tone(B, t + 0.05, 1568, 0.08, { wave: 0.25, vol: 0.2 }); break;
    case 'heart': tone(B, t, 784, 0.07, { wave: 0.5, vol: 0.22 }); tone(B, t + 0.08, 1046, 0.1, { wave: 0.5, vol: 0.22 }); break;
    case 'key': [1046, 1318, 1568, 2093].forEach((f, i) => tone(B, t + i * 0.05, f, 0.05, { wave: 0.25, vol: 0.2 })); break;
    case 'door': noise(B, t, 0.25, { vol: 0.3, rate: 0.12, decay: 0.25 }); break;
    case 'unlock': tone(B, t, 523, 0.06, { wave: 0.5, vol: 0.25 }); tone(B, t + 0.07, 784, 0.12, { wave: 0.5, vol: 0.25 }); noise(B, t + 0.05, 0.1, { vol: 0.2, rate: 0.3, decay: 0.1 }); break;
    case 'chest': tone(B, t, 392, 0.06, { wave: 0.5, vol: 0.2 }); tone(B, t + 0.06, 523, 0.06, { wave: 0.5, vol: 0.2 }); break;
    case 'rope': tone(B, t, 300, 0.12, { wave: 0.125, vol: 0.18, slide: 3 }); noise(B, t, 0.1, { vol: 0.1, rate: 1.2, decay: 0.08, hp: 3000 }); break;
    case 'hook': tone(B, t, 1200, 0.03, { wave: 0.5, vol: 0.2 }); noise(B, t, 0.05, { vol: 0.2, rate: 0.8, decay: 0.04 }); break;
    case 'pull': tone(B, t, 400, 0.2, { wave: 0.25, vol: 0.12, slide: 1.8 }); break;
    case 'text': tone(B, t, 1200, 0.018, { wave: 0.5, vol: 0.06, attack: 0.001, decay: 0.01, release: 0.005 }); break;
    case 'select': tone(B, t, 1318, 0.04, { wave: 0.5, vol: 0.15 }); break;
    case 'fall': tone(B, t, 880, 0.6, { wave: 0.5, vol: 0.22, slide: 0.15 }); break;
    case 'stairs': [523, 659, 784].forEach((f, i) => tone(B, t + i * 0.08, f, 0.07, { wave: 0.25, vol: 0.15 })); break;
    case 'bush': noise(B, t, 0.12, { vol: 0.2, rate: 0.7, decay: 0.1, hp: 1500 }); break;
    case 'pot': noise(B, t, 0.15, { vol: 0.28, rate: 0.5, decay: 0.12 }); tone(B, t, 700, 0.05, { wave: 0.125, vol: 0.1 }); break;
    case 'push': noise(B, t, 0.2, { vol: 0.15, rate: 0.08, decay: 0.2 }); break;
    case 'boss_hit': tone(B, t, 160, 0.12, { wave: 0.5, vol: 0.35, slide: 0.5 }); noise(B, t, 0.12, { vol: 0.3, rate: 0.3, decay: 0.12 }); break;
    case 'slam': noise(B, t, 0.4, { vol: 0.45, rate: 0.08, decay: 0.35 }); tone(B, t, 90, 0.2, { wave: 0.5, vol: 0.3, slide: 0.5 }); break;
    case 'roar': tone(B, t, 140, 0.35, { wave: 0.125, vol: 0.25, slide: 0.6 }); noise(B, t, 0.35, { vol: 0.15, rate: 0.2, decay: 0.3 }); break;
    case 'plate': tone(B, t, 500, 0.1, { wave: 0.25, vol: 0.2, slide: 0.5 }); noise(B, t, 0.15, { vol: 0.25, rate: 0.6, decay: 0.12 }); break;
    case 'error': tone(B, t, 150, 0.12, { wave: 0.5, vol: 0.2 }); break;
    case 'menu': tone(B, t, 988, 0.04, { wave: 0.25, vol: 0.15 }); tone(B, t + 0.05, 1318, 0.05, { wave: 0.25, vol: 0.15 }); break;
    case 'splash': noise(B, t, 0.3, { vol: 0.25, rate: 0.5, decay: 0.28, hp: 600 }); break;
    case 'collapse': noise(B, t, 0.8, { vol: 0.4, rate: 0.06, decay: 0.7 }); break;
    case 'ink_squeak': tone(B, t, 1500, 0.05, { wave: 0.25, vol: 0.15, slide: 1.5 }); tone(B, t + 0.06, 1800, 0.06, { wave: 0.25, vol: 0.12, slide: 0.8 }); break;
    case 'switch': tone(B, t, 660, 0.04, { wave: 0.5, vol: 0.2 }); noise(B, t, 0.06, { vol: 0.2, rate: 0.4, decay: 0.05 }); tone(B, t + 0.06, 990, 0.06, { wave: 0.5, vol: 0.18 }); break;
    case 'drain': noise(B, t, 1.6, { vol: 0.3, rate: 0.1, decay: 1.5, hp: 200 }); tone(B, t, 220, 1.2, { wave: 0.125, vol: 0.08, slide: 0.4 }); break;
    case 'lamp': tone(B, t, 520, 0.08, { wave: 0.25, vol: 0.1, slide: 1.4 }); break;
    case 'fire': noise(B, t, 0.35, { vol: 0.25, rate: 0.3, decay: 0.3, hp: 900 }); tone(B, t, 300, 0.15, { wave: 0.5, vol: 0.1, slide: 2 }); break;
    case 'burn': noise(B, t, 0.5, { vol: 0.3, rate: 0.45, decay: 0.45, hp: 1200 }); break;
    case 'gust': noise(B, t, 0.4, { vol: 0.22, rate: 0.9, decay: 0.35, hp: 2500 }); break;
    case 'frog': tone(B, t, 180, 0.05, { wave: 0.5, vol: 0.12, slide: 1.8 }); tone(B, t + 0.07, 200, 0.05, { wave: 0.5, vol: 0.1, slide: 1.8 }); break;
    case 'page': noise(B, t, 0.12, { vol: 0.18, rate: 1.1, decay: 0.1, hp: 3500 }); break;
    case 'erase': for (let i = 0; i < 3; i++) noise(B, t + i * 0.06, 0.05, { vol: 0.16, rate: 0.7, decay: 0.05, hp: 1800 }); break;
    case 'clatter': for (let i = 0; i < 6; i++) { tone(B, t + i * 0.07, 1300 + (i % 3) * 400, 0.04, { wave: 0.125, vol: 0.12 }); noise(B, t + i * 0.07, 0.05, { vol: 0.14, rate: 0.9, decay: 0.04, hp: 2500 }); } break;
    case 'alert': tone(B, t, 880, 0.08, { wave: 0.5, vol: 0.25 }); tone(B, t + 0.1, 1175, 0.16, { wave: 0.5, vol: 0.25 }); break;
    case 'scribble': for (let i = 0; i < 4; i++) noise(B, t + i * 0.07, 0.05, { vol: 0.12, rate: 1.3, decay: 0.04, hp: 4000 }); break;
    default: break;
  }
}

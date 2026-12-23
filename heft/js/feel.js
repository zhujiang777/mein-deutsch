// 手感：提示音（现场合成）、振动、老师的红笔（圈、划、勾）、贴纸的小动作。时长和曲线全应用只用这几个（见 docs/design.md「手感」）。
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const wait = ms => new Promise(r => setTimeout(r, calm() ? 0 : ms));
export const EASE = { out: 'cubic-bezier(.2,.8,.3,1)', spring: 'cubic-bezier(.3,1.6,.5,1)', in: 'cubic-bezier(.5,0,.9,.5)' };
export const T = { press: 90, hop: 260, draw: 220, slip: 300, fly: 280, flipOut: 150, flipIn: 300 };

/* ================= 提示音（现场合成）+ 振动 ================= */
let ac = null;
const out = () => { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); return ac; };
// 木琴：基音 + 一点四倍频，起音快、衰减短
function note(f, at, { g = .11, len = .34 } = {}) {
  const c = out(), t = c.currentTime + at;
  [[1, g, len], [4, g * .22, len * .3]].forEach(([m, v, d]) => {
    const o = c.createOscillator(), a = c.createGain(); o.type = 'sine'; o.frequency.value = f * m;
    a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(v, t + .005); a.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(a).connect(c.destination); o.start(t); o.stop(t + d + .02);
  });
}
// 闷的一下：纸片落桌。iPhone 不能振动，就靠这一下补手感
function thud(at, { f = 170, g = .16, len = .09 } = {}) {
  const c = out(), t = c.currentTime + at, o = c.createOscillator(), a = c.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * .55, t + len);
  a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(a).connect(c.destination); o.start(t); o.stop(t + len + .02);
}
// 笔划纸：一小段滤过的噪声
function scratch(at, len, g = .05) {
  const c = out(), t = c.currentTime + at, n = Math.floor(c.sampleRate * len), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / n);
  const s = c.createBufferSource(), f = c.createBiquadFilter(), a = c.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = 3200; f.Q.value = .8; a.gain.value = g;
  s.connect(f).connect(a).connect(c.destination); s.start(t);
}
const STEPS = [523.25, 587.33, 659.25, 783.99, 880]; // 配对：连对一对往上走一个音
const SOUND = {
  tap: () => thud(0, { f: 420, g: .05, len: .035 }),
  ok: () => { thud(0); note(659.25, .02); note(987.77, .11, { g: .13, len: .5 }); scratch(.2, .07); scratch(.28, .13); },
  no: () => { note(246.94, 0, { g: .1, len: .16 }); note(207.65, .13, { g: .1, len: .24 }); scratch(.12, .12, .04); },
  pair: k => { thud(0, { g: .1 }); note(STEPS[k % 5], .01, { len: .3 }); },
  miss: () => note(207.65, 0, { g: .08, len: .16 }),
  pen: () => scratch(0, .1, .045),
  flip: () => scratch(0, .16, .028),
  stick: () => thud(0, { f: 260, g: .07, len: .05 }),
  stamp: () => { thud(0, { f: 130, g: .3, len: .16 }); scratch(.01, .05, .05); },
  done: () => { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => note(f, i * .085, { len: .5 })); },
};
export const fx = (k, n) => { try { SOUND[k]?.(n); } catch { /* 没声音不影响学习 */ } };
const BUZZ = { tap: 8, ok: [18, 45, 28], no: [70], pair: 16, miss: [40], stamp: 45, done: [18, 60, 18, 60, 40] };
export const buzz = k => { try { navigator.vibrate?.(BUZZ[k]); } catch { /* iPhone 网页没有振动 */ } };
export const feel = (k, n) => { fx(k, n); buzz(k); };

/* ================= 老师的红笔：圈、划、勾、弹出的短线 ================= */
const over = (el, cls, inner) => { const w = el.offsetWidth, h = el.offsetHeight; el.insertAdjacentHTML('beforeend', `<svg class="pen ${cls}" viewBox="0 0 ${w} ${h}" aria-hidden="true">${inner(w, h)}</svg>`); return el.lastElementChild; };
export const ring = (el, late = '') => over(el, `ring ${late}`, (w, h) => `<path pathLength="1" d="M${w * .16} -5C${w * .5} -11 ${w + 4} -10 ${w + 7} ${h * .3}C${w + 10} ${h * .8} ${w * .9} ${h + 8} ${w * .5} ${h + 7}C${w * .15} ${h + 7} -8 ${h + 5} -8 ${h * .55}C-8 ${h * .1} ${w * .02} -3 ${w * .3} -8"/>`);
/** 句子里的词写对了：下面划一道。圈会压到旁边的字，只用在单独一张的选项上。 */
export const under = el => over(el, 'under', (w, h) => `<path pathLength="1" d="M1 ${h * .93}C${w * .3} ${h * .87} ${w * .65} ${h * .98} ${w - 1} ${h * .9}"/>`);
export const strike = el => over(el, 'strike', (w, h) => `<path pathLength="1" d="M${Math.min(14, w * .1)} ${h * .6}C${w * .3} ${h * .46} ${w * .6} ${h * .6} ${w - Math.min(14, w * .1)} ${h * .4}"/>`);
export const bigTick = (cls = '') => `<svg class="pen tk ${cls}" viewBox="0 0 26 24" aria-hidden="true"><path pathLength="1" d="M3 13.5c2.4 1.6 4.4 3.8 6 6.5C13 12 17.6 6.6 23.5 3"/></svg>`;
export function burst(el) {
  if (calm()) return;
  const s = over(el, 'burst', (w, h) => [[w - 4, 2, -78], [w + 4, 4, -42], [w + 8, 14, -8], [4, h - 2, 102], [-4, h - 4, 138], [-8, h - 14, 172]]
    .map(([x, y, a], i) => { const r = a * Math.PI / 180, c = Math.cos(r), n = Math.sin(r), l = i % 3 === 1 ? 19 : 14; return `<path pathLength="1" d="M${x + c * 9} ${y + n * 9}L${x + c * (9 + l)} ${y + n * (9 + l)}"/>`; }).join(''));
  setTimeout(() => s.remove(), 700);
}
/** 一个东西从原来的位置飞到新位置（el 已经在新位置上）。 */
export function flyFrom(el, from, { dur = T.fly, ease = EASE.out, delay = 0 } = {}) {
  if (calm()) return;
  const b = el.getBoundingClientRect(), z = parseFloat(getComputedStyle(el).getPropertyValue('--r')) || 0;
  return el.animate([{ transform: `translate(${from.left + from.width / 2 - b.left - b.width / 2}px,${from.top + from.height / 2 - b.top - b.height / 2}px) rotate(${z}deg)` }, { transform: `rotate(${z}deg)` }], { duration: dur, easing: ease, delay, fill: 'backwards' });
}
export const hop = el => { if (!calm()) el.animate([{ translate: '0 0' }, { translate: '0 -9px', offset: .4, easing: EASE.in }, { translate: '0 0', offset: .78 }, { translate: '0 -2px', offset: .88 }, { translate: '0 0' }], { duration: T.hop, easing: EASE.out }); };
export const shake = el => { if (!calm()) el.animate({ translate: ['0', '-7px', '6px', '-4px', '2px', '0'] }, { duration: 320, easing: 'ease-out' }); };

/** 中文字号固定，德语太长就整行收小，直到放得下（不折行、不溢出）。 */
export function fit(el, min = 22) {
  if (!el) return;
  let s = parseFloat(getComputedStyle(el).fontSize);
  while (el.scrollWidth > el.clientWidth && s > min) { s -= 1; el.style.fontSize = `${s}px`; }
  if (el.scrollWidth > el.clientWidth) el.style.whiteSpace = 'normal';
}

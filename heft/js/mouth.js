// 会动的口型（设计第 36 轮，2026-12-23 作者定稿）。只有一种画面：头像里的 Lena 正脸，嘴画大。
// 舌头要用力的音，她张开嘴给你看：舌尖顶上去，或者舌头后部抬起来；蓝圈是要注意的地方。
// 不画嘴唇肉感、不画切开的侧面。加一个音 = 在 SP 里写一行时间表。颜色只用 tokens.css 和 sprites.js 里 Lena 自己的底色。
import { calm } from './feel.js';
const BG = '#f6ebd6', TEETH = '#fffdf8', SOFT = 'color-mix(in srgb,var(--illus-coral) 58%,var(--card))', DEEP = 'color-mix(in srgb,var(--illus-coral) 82%,var(--ink-2))', AIR = 'var(--sky-ink)', F = n => n.toFixed(2);
const pen = (w, d, more = '') => `<g fill="none" stroke="var(--ink)" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" filter="url(#rough-s)" ${more}>${d}</g>`;

/* ================= 正脸：嘴 =================
   w 半宽  u 往上张  l 往下张  k 圆不圆（.1 尖嘴角 → .56 圆）  c 嘴角往上翘  tu/tl 上下牙露多少  tg 舌头露多少  j 下巴往下掉  pu 嘴唇收圆  b 上牙碰下唇  tn 舌尖尖不尖  hb 舌头后部抬多高  */
const Q = ['w', 'u', 'l', 'k', 'c', 'tu', 'tl', 'tg', 'j', 'pu', 'b', 'tn', 'hb'], m_ = o => Q.map(q => o[q] || 0);
const FR = Object.fromEntries(Object.entries({
  rest: { w: 14, u: .7, l: .7, k: .1, c: 2 }, shut: { w: 16, u: .4, l: .4, k: .1 }, x: { w: 20, u: 5, l: 8, k: .42, tu: 4, tg: 3, j: 2 }, h: { w: 21, u: 9, l: 14, k: .46, tu: 5, tg: 7, j: 7 }, er: { w: 21, u: 9, l: 15, k: .46, tu: 5, tg: 8, j: 8 },
  a: { w: 23, u: 16, l: 26, k: .52, tu: 6.5, tg: 12, j: 14 }, ae: { w: 27, u: 11, l: 17, k: .42, tu: 6.5, tg: 8, j: 8 }, e: { w: 28, u: 7, l: 10, k: .34, c: 2, tu: 5.5, tg: 4, j: 3 }, i: { w: 34, u: 5.5, l: 7, k: .26, c: 4, tu: 5.8, tl: 4.6, j: 1 }, ich: { w: 27, u: 6, l: 7, k: .3, c: 2, tu: 5.8, tl: 4.6, j: 1 },
  o: { w: 12.5, u: 12.5, l: 13.5, k: .56, j: 6, pu: 1 }, oe: { w: 9.5, u: 9.5, l: 10.5, k: .56, j: 4, pu: 1 }, u: { w: 5.5, u: 5.5, l: 6, k: .56, j: 1, pu: 1 }, sch: { w: 12.5, u: 8, l: 9, k: .5, tu: 7.4, tl: 7.4, j: 2, pu: 1 }, op: { w: 26, u: 17, l: 24, k: .52, tu: 6.5, tg: 9, j: 14 }, tip: { w: 26, u: 17, l: 24, k: .52, tu: 6.5, tg: 34, tn: 1, j: 14 }, bk: { w: 26, u: 17, l: 24, k: .52, tu: 6.5, tl: 4, tg: 10, hb: 33, j: 14 }, ach: { w: 26, u: 17, l: 24, k: .52, tu: 6.5, tl: 4, tg: 10, hb: 26, j: 14 }, s: { w: 25, u: 7, l: 7.5, k: .34, c: 1, tu: 7, tl: 5.8, j: 1 },
  lt: { w: 25, u: 8, l: 3, k: .34, tu: 12, b: 1, j: -1 },
}).map(([k, v]) => [k, m_(v)]));
const hole = (w, u, l, k, c) => `M${F(-w)} ${F(-c)}C${F(-w)} ${F(-c - u * k)} ${F(-w * .62)} ${F(-u)} 0 ${F(-u)}C${F(w * .62)} ${F(-u)} ${F(w)} ${F(-c - u * k)} ${F(w)} ${F(-c)}C${F(w)} ${F(-c + l * k * 1.1)} ${F(w * .62)} ${F(l)} 0 ${F(l)}C${F(-w * .62)} ${F(l)} ${F(-w)} ${F(-c + l * k * 1.1)} ${F(-w)} ${F(-c)}Z`;
// Lena：和 sprites.js 的头像同一组线，放大 6 倍
const HAIR = 'M-51.600 -19.800C-57.600 -73.800 -33 -94.200 0 -94.200C33 -94.200 57.600 -73.800 51.600 -19.800C42 -49.800 24 -62.400 0 -62.400C-24 -62.400 -42 -49.800 -51.600 -19.800Z', SHLD = 'M-99 125C-93 73 -54 50 0 50C54 50 93 73 99 125';
const jaw = j => `M-48 -26C-48 -62 -27 -80 0 -80C27 -80 48 -62 48 -26C48 ${F(8 + j * .5)} 27 ${F(31 + j)} 0 ${F(31 + j)}C-27 ${F(31 + j)} -48 ${F(8 + j * .5)} -48 -26Z`;
const P = (k, attr = '') => `<path data-k="${k}" ${attr}/>`, G = (k, inner, attr = '') => `<g data-k="${k}" ${attr}>${inner}</g>`;
const faceSvg = (c, box) => `<svg viewBox="${box}" aria-hidden="true"><rect x="-20" y="-60" width="280" height="300" fill="${BG}"/><defs><clipPath id="${c}"><path data-k="clip"/></clipPath></defs><g transform="translate(120 104)">
  <path d="${SHLD}Z" transform="translate(4 3)" fill="var(--illus-mint)"/><path d="M-20 14L-19 54H19L20 14Z" fill="var(--card)"/>${P('ff', 'fill="var(--card)"')}<circle cx="4" cy="-104" r="26" fill="var(--illus-ochre)"/><path d="${HAIR}" transform="translate(4 3)" fill="var(--illus-ochre)"/>
  ${pen(2.4, `<path d="${SHLD}"/>${P('nk')}${P('fl')}<circle cx="0" cy="-107" r="26"/><path d="${HAIR}"/>`)}<circle cx="-18" cy="-25" r="3.3" fill="var(--ink)"/><circle cx="18" cy="-25" r="3.3" fill="var(--ink)"/>
  <g transform="translate(0 3)">${P('lp', `fill="${SOFT}"`)}${P('mh', 'fill="var(--ink-2)"')}<g clip-path="url(#${c})">${P('hb', `fill="${DEEP}"`)}${P('tg', `fill="${SOFT}"`)}${P('tu', `fill="${TEETH}"`)}${P('tl', `fill="${TEETH}"`)}</g>${pen(2.2, `${P('ll')}${P('ml')}${P('bt', 'd="M-15 9.500Q0 15 15 9.500" stroke-width="1.8"')}${P('tv', 'd="M-12 -5V2M-4 -5.500V3M4 -5.500V3M12 -5V2" stroke-width="1"')}${P('md', 'stroke-width="1.3"')}`)}<g clip-path="url(#${c})">${pen(1.7, `${P('hl')}${P('gl')}`)}</g>
  ${P('puff', `fill="none" stroke="${AIR}" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="5 4"`)}${P('nose', `d="M-5 -17L-9 -10M5 -17L9 -10" fill="none" stroke="${AIR}" stroke-width="2.2" stroke-linecap="round"`)}</g>
  <circle data-k="rg" cx="0" r="7.5" fill="none" stroke="${AIR}" stroke-width="2.4" filter="url(#rough-s)"/>
  ${G('bz', `<path d="${[0, 1, 2].map(i => [-1, 1].map(s => `M${s * (28 + i * 7)} ${38 - i * 2}C${s * (33 + i * 7)} 42 ${s * (33 + i * 7)} 47 ${s * (28 + i * 7)} ${51 + i * 2}`).join('')).join('')}" fill="none" stroke="${AIR}" stroke-width="2.4" stroke-linecap="round"/>`)}</g></svg>`;

/* ================= 每个音的时间表：[第几毫秒, 到这个样子]。没写的照前一格 =================
   f 嘴形  z 喉咙振动  u 送气（1 强 .6 一直送 .4 弱）  g 蓝圈  m 气从鼻子出  at 停在第几格最说明问题  tr 从哪滑到哪  len 长短 */
const stop = (f, u) => ({ at: 1, k: [[0, { f: 'x' }], [300, { f, g: 1 }], [640, {}], [760, { f: 'op', g: 0, u }], [1240, { u: 0 }], [1620, { f, g: 1 }]] });
const pop = u => ({ at: 1, k: [[0, { f: 'x' }], [260, { f: 'shut' }], [580, {}], [670, { f: 'x', u }], [1150, { u: 0 }], [1500, { f: 'shut' }]] });
const vow = f => ({ k: [[0, { f: 'rest' }], [340, { f }]] });
const glide = (a, b, la, lb) => ({ at: 1, tr: [la, lb], k: [[0, { f: 'rest' }], [240, { f: a }], [520, {}], [1000, { f: b }]] });
const blow = (f, z = 0) => ({ k: [[0, { f: 'rest' }], [320, { f }], [420, { u: .6, z }]] });
const lt = (z, u) => ({ k: [[0, { f: 'x' }], [320, { f: 'lt', z, u }]] });
const long = (f, end) => end ? { len: .28, at: 1, k: [[0, { f: 'rest' }], [170, { f }], [300, {}], [420, { f: end }]] } : { len: 1, k: [[0, { f: 'rest' }], [300, { f }]] };
const SP = {
  A: vow('a'), E: vow('e'), I: vow('i'), O: vow('o'), U: vow('u'), '-e': vow('x'), '-er': { k: [[0, { f: 'x' }], [260, { f: 'er' }]] }, ie: vow('i'),
  L: { k: [[0, { f: 'x' }], [340, { f: 'tip', g: 1 }], [440, { z: 1 }]] }, N: { k: [[0, { f: 'x' }], [340, { f: 'tip', g: 1 }], [440, { z: 1, m: 1 }]] }, M: { k: [[0, { f: 'x' }], [300, { f: 'shut' }], [420, { z: 1, m: 1 }]] },
  S: blow('s', 1), ß: blow('s'), F: lt(0, .6), V: lt(0, .6), W: lt(1, 0), T: stop('tip', 1), D: stop('tip', .4), P: pop(1), B: pop(.4), K: stop('bk', 1), G: stop('bk', .4), C: stop('bk', 1),
  H: { k: [[0, { f: 'rest' }], [260, { f: 'h', u: .8 }]] }, J: glide('i', 'a', 'j', 'a'), R: { k: [[0, { f: 'x' }], [340, { f: 'bk', g: 1 }], [440, { z: 1 }]] },
  Q: { at: 3, tr: ['k', 'w'], k: [[0, { f: 'x' }], [300, { f: 'bk', g: 1 }], [580, {}], [860, { f: 'lt', g: 0, z: 1 }]] },
  X: { at: 1, tr: ['k', 's'], k: [[0, { f: 'x' }], [300, { f: 'bk', g: 1 }], [580, {}], [860, { f: 's', g: 0 }], [940, { u: .6 }]] }, Z: { at: 1, tr: ['t', 's'], k: [[0, { f: 'x' }], [300, { f: 'tip', g: 1 }], [640, {}], [880, { f: 's', g: 0 }], [960, { u: .6 }]] },
  Ä: glide('e', 'ae', 'e', 'ä'), Ö: glide('e', 'oe', 'e', 'ö'), Ü: glide('i', 'u', 'i', 'ü'), ei: glide('a', 'i', 'a', 'i'), eu: glide('o', 'i', 'o', 'i'), au: glide('a', 'u', 'a', 'u'),
  ich: blow('ich'), sch: blow('sch'), ach: { k: [[0, { f: 'x' }], [340, { f: 'ach', g: 1 }], [440, { u: .6 }]] },
  pf: { at: 1, tr: ['p', 'f'], k: [[0, { f: 'x' }], [260, { f: 'shut' }], [620, {}], [700, { f: 'lt', u: .8 }]] },
  // 同一个嘴形，拉长和发短
  'o:': long('o'), 'u:': long('u'), 'a:': long('a'), 'o.': long('o', 'shut'), 'u.': long('u', 'x'), 'a.': long('a', 'x'), 'e.': long('er', 'x'),
};
Object.assign(SP, { Y: SP.Ü, '-ig': SP.ich });
export const hasMouth = id => !!SP[id];
export const trackOf = id => SP[id]?.tr || null;
export const lenOf = id => SP[id]?.len || 0;

/* ================= 画 ================= */
let uid = 0;
const EASE = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2, mix = (a, b, t) => a + (b - a) * t, mixA = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
/** 一个会动的口型。el = 放它的框；go() 从头动一遍，at(t) 停在 0–1 的某一处。card = 放在听辨卡片里（方的）。 */
export class Mouth {
  constructor(el, id, { still = false, card = false } = {}) {
    const s = this.s = SP[id]; this.id = id; this.el = el; this.k = []; let cur = { f: 'rest', z: 0, u: 0, g: 0, m: 0 };
    s.k.forEach(([t, x]) => this.k.push([t, cur = { ...cur, ...x }])); this.end = s.k.at(-1)[0];
    el.className = `mo ${card ? 'sqr' : ''}`; el.innerHTML = `<span class="md-mouth">${faceSvg(`mo${++uid}`, card ? '46 22 148 148' : '20 16 200 150')}</span>`;
    this.n = {}; el.querySelectorAll('[data-k]').forEach(e => { this.n[e.dataset.k] = e; });
    this.at(still || card || calm() ? this.key : 0);
  }
  /** 最能说明问题的那一格（静态图、减少动态效果时停在这儿）。 */
  get key() { const i = this.s.tr ? this.k.length - 1 : this.s.at ?? this.k.length - 1; return this.k[i][0] / this.end; }
  at(p, clock = 0) {
    const t = p * this.end; let i = this.k.findIndex(k => k[0] >= t); if (i < 0) i = this.k.length - 1; const [t1, b] = this.k[i], [t0, a] = this.k[Math.max(0, i - 1)], r = t1 === t0 ? 1 : (t - t0) / (t1 - t0);
    this.draw(a, b, Math.min(1, Math.max(0, r)), clock);
  }
  draw(a, b, r, clock) {
    const n = this.n, e = EASE(r), set = (k, v) => n[k]?.setAttribute('d', v), op = (k, v) => { if (n[k]) n[k].style.opacity = v; };
    const u = mix(a.u, b.u, r), g = mix(a.g, b.g, e), z0 = mix(a.z, b.z, e) * (this.z ?? 1), z = clock && z0 ? z0 * (.55 + .45 * Math.abs(Math.sin(clock / 70))) : z0;
    const [w, U, l, k, c, tu, tl, tg, j, pu, bt, tn, hb] = mixA(FR[a.f], FR[b.f], e), o = hole(w, U, l, k, c), J = jaw(j), lip = hole(w + 5.5, U + 5.5, l + 6, Math.max(k, .5), c);
      set('ff', J); set('fl', J); set('nk', `M-20 ${F(29 + j * .8)}L-19 51M20 ${F(29 + j * .8)}L19 51`); set('mh', o); set('clip', o); set('ml', o); set('lp', lip); set('ll', lip); op('lp', pu); op('ll', pu);
      // 舌头：平放时是一个圆丘；舌尖顶上去时收窄、往上伸。后部抬起来 = 后面再鼓一个深一点的丘
      const y = l + 5, hill = (b, h, q) => `M${F(-b)} ${F(y)}C${F(-b)} ${F(y - h * mix(.95, .3, q))} ${F(-b * mix(.6, .52, q))} ${F(y - h)} 0 ${F(y - h)}C${F(b * mix(.6, .52, q))} ${F(y - h)} ${F(b)} ${F(y - h * mix(.95, .3, q))} ${F(b)} ${F(y)}Z`, T = hill(w * .74, tg ? tg + 5 : 0, tn), H = hill(w * .8, hb ? hb + 5 : 0, 0);
      set('tg', T); set('gl', T); set('hb', H); set('hl', H); op('hb', Math.min(1, hb / 6)); op('hl', Math.min(1, hb / 6)); op('gl', Math.max(tn, Math.min(1, hb / 20)));
      n.rg.setAttribute('cy', F(hb > tn * 20 ? l - hb - (hb < 30 ? 2.5 : 0) : -U + tu + 1.500)); op('rg', g);
      set('tu', `M-44 -44H44V${F(-U + tu)}Q0 ${F(-U + tu + 2.2)} -44 ${F(-U + tu)}Z`); op('tu', tu > .3 ? 1 : 0); set('tl', `M-44 44H44V${F(l - tl)}H-44Z`); op('tl', tl > .3 ? 1 : 0);
      set('md', tl > .3 && tu > .3 ? `M${F(-w + 5)} ${F((-U + tu + l - tl) / 2 - c * .5)}Q0 ${F((-U + tu + l - tl) / 2 + 2)} ${F(w - 5)} ${F((-U + tu + l - tl) / 2 - c * .5)}` : 'M0 0'); op('md', U + l - tu - tl < 5 ? Math.min(tu, tl) / 6 : 0);
      op('bt', bt); op('tv', bt);
      const grow = clock && u > 0 ? 2.5 * Math.sin(clock / 90) : 0, py = l + 9 + 5 * bt + 6 * pu; set('puff', u > .02 ? [-1, 0, 1].map(q => `M${q * 13} ${F(py)}l${F(q * (5 + 8 * u))} ${F((q ? 8 : 11) + 11 * u + grow)}`).join('') : 'M0 0'); op('puff', Math.min(1, u * 2.4)); n.nose.setAttribute('transform', `translate(0 ${F(Math.min(0, 5 - U))})`); op('nose', mix(a.m, b.m, e)); op('bz', z);
  }
  /** 动一遍。hold = 末尾停住时，气流和喉咙再动多久。z：这个词里喉咙动不动（S 用）。 */
  go({ slow = 1, hold = 700, z = 1, on } = {}) {
    cancelAnimationFrame(this.raf); this.z = z; if (calm()) { this.at(this.key); on?.(this.key); return; }
    const t0 = performance.now(), D = this.end * slow; const f = now => { if (!this.el.isConnected) return; const t = Math.max(0, now - t0), p = Math.min(1, t / D); this.at(p, t + 1); on?.(p); if (t < D + hold * slow) this.raf = requestAnimationFrame(f); else this.at(1, 0); }; this.raf = requestAnimationFrame(f);
  }
  halt() { cancelAnimationFrame(this.raf); }
}
export const KINDS = Object.keys(SP);

// 不是题目的那几屏（设计第 34 轮）：课的封面卡（过渡屏、发音小节结束）、第 1 天完成页、整课完成页、可分动词拆开、钟点小钟。
import { STORY_LESSONS } from '../../data/story-lessons.js';
import { esc, artDe, acts, picFor, mark } from './screens.js';
import { sceneOf, key, q, ico, hydrate } from './art.js';
import { playLine, playWord } from './audio.js';
import { calm, wait, feel, fx, buzz, bigTick, flyFrom } from './feel.js';

/** 首页那幅画，放进别的屏用。 */
export const sceneHtml = (id, cls = '') => { const s = sceneOf(id); return s ? `<div class="scn ${cls}">${s.svg}${(s.labels || []).map(l => `<span style="left:${l.x * 100}%;top:${l.y * 100}%">${l.art ? `<b class="md-art ${l.art}">${l.art}</b> ` : ''}${esc(l.de.replace(/^(der|die|das) /, ''))}</span>`).join('')}</div>` : ''; };
export const planHtml = (list, lead = '') => `<p class="plan">${lead ? `<b>${lead}</b>` : ''}${list.map(x => `<span>${x}</span>`).join(ico('arrow'))}</p>`;
/** 课的封面卡：画 + 第几课 + 课名 + 今天学哪几样。leaf：上面盖着的那张纸翻过去才露出来。 */
export const coverCard = ({ id, no, title, plan, leaf = false }) => `<div class="turn"><article class="lesson"><i class="md-tape"></i>${sceneHtml(id)}<div class="ti"><p class="nn">${esc(no)}</p><h1>${esc(title)}</h1>${plan?.length ? planHtml(plan) : ''}</div></article>${leaf ? '<i class="leaf"></i>' : ''}</div>`;
const stamp = n => `<svg class="seal" viewBox="0 0 66 66"><use href="#stampsym"/><text class="n" x="33" y="42" text-anchor="middle" filter="url(#rough-s)">${n}</text></svg>`;

/* ---------- 完成页 ---------- */
export function finishPage({ lesson, step, body, foot, next, skin, cleanup }) {
  let left = false; cleanup(() => { left = true; });
  const later = (ms, f) => setTimeout(() => { if (!left) f(); }, calm() ? 0 : ms);
  if (step?.day === 1) {
    // 第 1 天：今天的词一张张贴上来，点了能听
    skin('dn');
    const has = lesson.words.filter(w => picFor(lesson, w)), rest = lesson.words.filter(w => !picFor(lesson, w));
    body.innerHTML = `<h1 class="fin">第 ${lesson.n} 课 · 第 1 天学完了</h1>${sceneHtml(lesson.id, 'hero')}<h3>今天的词</h3>
      ${has.length ? `<div class="stk">${has.map((w, i) => `<button type="button" style="--i:${i}" data-act="w" data-w="${esc(w.de)}"><span class="pc">${picFor(lesson, w)}</span><b>${artDe(w.de)}</b></button>`).join('')}</div>` : ''}
      <div class="wds">${rest.map((w, i) => `<button type="button" class="wd" style="--i:${has.length + i}" data-act="w" data-w="${esc(w.de)}">${artDe(w.de)}</button>`).join('')}</div>
      ${planHtml([...(lesson.packDay === 2 ? ['数字'] : []), '练习', '听写', '跟读', '复述'], '明天')}`;
    acts(body, { w: b => playWord(b.dataset.w) });
    foot('完成', next); feel('done');
    if (!calm()) lesson.words.forEach((_, i) => later(520 + i * 70, () => fx('stick')));
    return;
  }
  // 整课：封面画盖上课号章，每条“学会了”配一句课文
  skin('dn whole');
  const unit = STORY_LESSONS.filter(l => l.unit === lesson.unit), at = STORY_LESSONS.indexOf(lesson), after = STORY_LESSONS[at + 1], eg = lesson.canDo.map((_, i) => lesson.lines[lesson.canEg?.[i]] || null);
  body.innerHTML = `<h1 class="fin">第 ${lesson.n} 课学完了</h1><div class="stamped">${sceneHtml(lesson.id, 'hero')}${stamp(lesson.n)}</div>
    <h3>学会了</h3><ul class="can">${lesson.canDo.map((c, i) => `<li>${bigTick('')}<div><b>${esc(c)}</b>${eg[i] ? `<p>${q(esc(eg[i].de))}</p>` : ''}</div>${eg[i] ? key('a-spk', { cls: 's', act: 'eg', aria: '听', r: i % 2 ? 4 : -4 }).replace('<button', `<button data-i="${i}"`) : ''}</li>`).join('')}</ul>
    <div class="unit" style="--n:${unit.length}">${unit.map(l => `<div class="uc ${l.n <= lesson.n ? 'ok' : l === after ? 'nx' : ''}"><span>${l.n}</span>${l.n <= lesson.n || l === after ? sceneHtml(l.id, 'mini') : ''}</div>`).join('')}</div>
    ${after && after.unit === lesson.unit ? `<p class="nxt">接下来 · 第 ${after.n} 课<b>${esc(after.title)}</b></p>` : `<p class="nxt">接下来<b>第 ${lesson.unit} 单元小测</b></p>`}`;
  acts(body, { eg: b => playLine(eg[+b.dataset.i]) });
  foot('完成', next);
  later(640, () => { feel('stamp'); if (!calm()) body.querySelector('.stamped .hero')?.animate({ translate: ['0 0', '0 3px', '0 0'] }, { duration: 160 }); });
  later(900, () => feel('done'));
}

/* ---------- 可分动词：前缀和动词当面拆开，各自落到句子里的位置 ---------- */
/** 铅笔弧线：把拆开的两半连起来。换行了就不画，两半各自的底色已经说明是一对。 */
function arc(box, a, b, delay = 0) {
  const s = box.querySelector('.arc'), o = box.getBoundingClientRect(), x = a.getBoundingClientRect(), y = b.getBoundingClientRect();
  if (Math.abs(x.top - y.top) > 8) return;
  const x1 = x.left + x.width / 2 - o.left, x2 = y.left + y.width / 2 - o.left, t = x.top - o.top - 1;
  s.innerHTML = `<path pathLength="1" style="animation-delay:${delay}ms" d="M${x1} ${t}C${x1 + 14} ${t - 20} ${x2 - 14} ${t - 20} ${x2} ${t}"/>`;
}
export function splitVerb({ lesson, step, body, foot, next, skin, cleanup }) {
  const s = step.card.split, l = lesson.lines[s.line]; let left = false; cleanup(() => { left = true; });
  skin('gr tr');
  body.innerHTML = `<h2 class="nm">可分动词</h2>
    <button type="button" class="stage" data-act="again" aria-label="再看一遍"><i class="rep" data-k="a-again"></i><span class="whole"><span class="chip pre">${esc(s.pre)}</span><span class="chip st">${esc(s.stem)}</span></span><span class="zh1">${esc(s.zh)}</span>
      <span class="sline">${s.slots.map(([t, lab]) => `<span class="c"><b ${t === s.form || t === s.pre ? 'class="slot"' : ''}>${t === s.form ? `<span class="chip st">${esc(t)}</span>` : t === s.pre ? `<span class="chip pre">${esc(t)}</span>` : esc(t)}</b><small>${lab || '&nbsp;'}</small></span>`).join('')}</span><svg class="arc"></svg><span class="zh2">${esc(l.zh)}</span></button>
    <ol class="pts mini">${s.say.map((t, i) => `<li><i class="num">${i + 1}</i><p class="k">${esc(t[0])}${t[1] ? `<small>${esc(t[1])}</small>` : ''}</p></li>`).join('')}</ol>`;
  hydrate(body);
  const $ = x => body.querySelector(x), st = $('.stage'), lis = [...body.querySelectorAll('.mini li')], v2 = $('.sline .st'), p2 = $('.sline .pre'), p1 = $('.whole .pre'), v1 = $('.whole .st');
  let run = 0;
  const light = k => lis.forEach((x, i) => x.classList.toggle('on', i <= k));
  async function show() {
    const me = ++run, live = () => me === run && !left;
    st.className = 'stage s0'; light(0); await wait(900); if (!live()) return;
    fx('pen'); buzz('tap'); st.classList.add('cut'); await wait(420); if (!live()) return;
    light(1); st.classList.add('s1'); flyFrom(v2, v1.getBoundingClientRect(), { dur: 460 }); fx('flip'); await wait(760); if (!live()) return;
    light(2); st.classList.add('s2'); flyFrom(p2, p1.getBoundingClientRect(), { dur: 520 }); fx('flip'); await wait(560); if (!live()) return;
    fx('stick'); arc(st, v2, p2); st.classList.add('s3'); playLine(l);
  }
  acts(body, { again: show });
  foot('继续', next, { arrow: true }); show();
}
export function splitMore({ lesson, step, body, foot, next, skin }) {
  const s = step.card.split;
  skin('gr');
  body.innerHTML = `<h2 class="nm">更多可分动词</h2><div class="tvs">${s.more.map(([i, v, p, inf, zh, part]) => { const de = part || lesson.lines[i].de, [a, b] = de.split(new RegExp(`(?<=\\s)${v}(?=\\s)`)), tail = b.slice(0, b.lastIndexOf(p));
    return `<div class="tv"><p class="inf"><b><span class="md-hl word">${esc(p)}</span>${esc(inf.slice(p.length))}</b>${esc(zh)}${key('a-spk', { cls: 's', act: 'inf', aria: '听', r: -4 }).replace('<button', `<button data-w="${esc(inf)}"`)}</p><div class="tl"><p class="de">${esc(a)}<span class="v">${esc(v)}</span>${esc(tail)}<span class="p">${esc(p)}</span>.</p><svg class="arc"></svg></div></div>`; }).join('')}</div>`;
  hydrate(body);
  body.querySelectorAll('.tl').forEach((t, i) => arc(t, t.querySelector('.v'), t.querySelector('.p'), 150 + i * 160));
  acts(body, { inf: b => playWord(b.dataset.w) });
  foot('继续', next, { arrow: true });
}

/* ---------- 钟点：每行一个小钟，涂黄的那块就是“过了多少 / 还差多少” ---------- */
export function clock(h, m) {
  const P = (a, r) => [28 + r * Math.sin(a / 30 * Math.PI), 28 - r * Math.cos(a / 30 * Math.PI)].map(x => x.toFixed(1)).join(' ');
  const [from, to] = m === 15 ? [0, 15] : m === 30 ? [0, 30] : m === 45 ? [45, 60] : [0, 0];
  const w = from === to ? '' : `<path d="M28 28L${P(from, 20)}A20 20 0 0 1 ${P(to, 20)}Z" style="fill:var(--hl-word)"/>`;
  return `<svg viewBox="0 0 56 56" class="clk" aria-hidden="true"><circle cx="28" cy="28" r="24" style="fill:var(--card)"/>${w}<g filter="url(#rough-s)" style="fill:none;stroke:var(--ink-2);stroke-width:1.9;stroke-linecap:round"><circle cx="28" cy="28" r="24"/><path d="M28 6v3M50 28h-3M28 50v-3M6 28h3" style="stroke-width:1.4"/><path d="M28 28L${P((h % 12) * 5 + m / 12, 11)}" style="stroke-width:3"/><path d="M28 28L${P(m, 18)}"/></g></svg>`;
}
const WHY = { '00': ['', '整点：数字 + Uhr'], 15: ['nach', 'nach = 过'], 20: ['', '先说几点，再说几分'], 30: ['halb', '是八点半，不是九点半'], 45: ['vor', 'vor = 差'] };
/** 这一组全是钟点（中文写成 8:15 这样）就画小钟，不是就返回空。 */
export function clockRows(items) {
  if (!items.every(x => /^\d+:\d\d$/.test(x.zh || ''))) return '';
  return `<div class="pks">${items.map((x, i) => [x, i]).sort((a, b) => a[0].zh.padStart(5, '0') < b[0].zh.padStart(5, '0') ? -1 : 1).map(([x, i]) => { const [h, m] = x.zh.split(':'), [w, why] = WHY[m] || ['', '']; return `<button type="button" class="pk ck" data-act="it" data-i="${i}">${clock(+h, +m)}<span class="m"><b>${w ? mark(x.de, w) : esc(x.de)}</b><small>${why}</small></span><span class="tm">${x.zh}</span></button>`; }).join('')}</div>`;
}

// 每一种步骤怎么画。样式和结构照设计系统（css/ds.css 的 md-* 组件）和 lab/ds-explore 里对应的原型。
// 约定：render(ctx)。ctx = { lesson, step, body, foot(label, fn, opts), next(), result(ok) }。
// 界面上只写“要做什么”，不写教学法说明、安慰或提示性废话。
import { STORY_CAST, STORY_LESSONS, rowSay, drillSay, plainPoint } from '../../data/story-lessons.js';
import { avatar, key, q, tick, seal, hydrate, NAME, picOf, ico } from './art.js';
import { play, playLine, playWord, stop, duration, sayOf, sfx } from './audio.js';
import { player, timelineHtml, controlsHtml, mmss } from './player.js';
import { choiceUI, gapHtml, drillUI, matchUI, typing, gapTyping, speakUI, askHtml } from './play.js';
import { finishPage, splitVerb, splitMore, clockRows } from './pages.js';
import { feel, fx, buzz, wait, strike, burst, shake, bigTick, fit, calm, EASE as MOVE } from './feel.js';
import { pieces, entry, keyGaps, keyLine, picOfWord } from './flow.js';

export const artDe = de => { const e = entry(de); return `${e.art ? `<em class="md-art ${e.art}">${e.art}</em> ` : ''}${esc(e.lemma)}`; };
export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const shuffle = a => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
export const tilt = i => [-1.2, 1, -0.6, 1.4, -1, 0.7][i % 6];
export const hlClass = de => entry(de).art || 'word';
export const lower = s => s.toLocaleLowerCase('de-DE');
/** 系统开了「减少动态效果」：脚本里的位移动画也跳过。 */


/** 在一句话里把某个词用荧光笔标出来（找不到就原样返回）。 */
export function mark(de, needle, cls) {
  const n = needle.replace(/[?!.…]+$/, ''), at = lower(de).indexOf(lower(n));
  if (at < 0) return esc(de);
  return `${esc(de.slice(0, at))}<span class="md-hl ${cls}">${esc(de.slice(at, at + n.length))}</span>${esc(de.slice(at + n.length))}`;
}
/** 一行台词：头像 + 名字 + 句子（+ 中文）（+ 喇叭）。 */
export function row(line, { html, zh = true, spk = true, cls = '', big = false, name = true } = {}) {
  return `<div class="md-ln ${spk ? 'say' : ''} ${cls}">${avatar(line.who)}<div>${name ? `<span class="md-name">${NAME[line.who]}</span>` : ''}
    <p class="${big ? 'md-de' : 'md-ctx'}">${q(html ?? esc(line.de))}</p>${zh ? `<p class="md-zh">${esc(line.zh)}</p>` : ''}</div>
    ${spk ? key('a-spk', { cls: 's', act: 'say', aria: '听这一句', r: -4 }) : ''}</div>`;
}
/** 词条（大 / 小号）：冠词 + 词（荧光笔）→ 中文。 */
export function wordEntry(de, zh, size = 's') {
  const e = entry(de);
  return `<div class="md-entry ${size}"><p class="md-lm">${e.art ? `<em class="md-art ${e.art}">${e.art}</em> ` : ''}<span class="md-hl ${e.art || 'word'}">${esc(e.lemma)}</span>${key('a-spk', { cls: 's', act: 'word', aria: '听这个词', r: 5 })}</p><p class="md-mn">${esc(zh)}</p></div>`;
}
/** 大词条一行放不下（如 kommen aus …）就收小字号保持一行：折成两行时荧光笔只会画在第二行。 */
export function fitEntry(root) {
  root.querySelectorAll('.md-entry.l .md-lm, .hf-kk.front .md-lm').forEach(lm => {
    const hl = lm.querySelector('.md-hl'); let size = 40;
    while (hl && (hl.offsetHeight > (size + 10) * 1.4 || lm.scrollWidth > lm.clientWidth + 1 || lm.getBoundingClientRect().right > innerWidth) && size > 22) { size -= 2; lm.style.fontSize = `${size}px`; lm.style.lineHeight = `${size + 10}px`; }
  });
}
/** 点 data-act 的统一入口。 */
export function acts(body, map) {
  body.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && map[b.dataset.act]) { e.preventDefault(); map[b.dataset.act](b); } });
}

export const RENDER = {};

/* ---------- 预习：认人物 ---------- */
RENDER.who = ({ lesson, step, body, foot, next }) => {
  const c = STORY_CAST[step.who], parts = c.zh.split(' · ')[1].split('，'), d2 = parts.pop();
  const all = [...(lesson.cast || []), lesson.role];
  body.innerHTML = `<div class="md-who hf-who">${avatar(step.who)}<h2>${step.who === 'Lin' ? `你 · ${step.who}` : NAME[step.who]}</h2>
    ${lesson.major?.[step.who] ? `<p class="mj"><b>${esc(lesson.major[step.who][0])}</b> ${esc(lesson.major[step.who][1])}</p>` : ''}<p class="d">${esc(parts.join(' · '))}</p><p class="d2">${esc(d2)}</p>
    <div class="md-hi">${key('a-spk', { act: 'hi', aria: '听声音', r: -4 })}<p class="md-ctx">${q(esc(c.hi))}</p></div></div>
    <div class="md-cast hf-castdots">${all.map(w => avatar(w, w === step.who ? 'on' : '')).join('')}</div>`;
  const hi = () => play(step.who, c.hi);
  acts(body, { hi });
  foot('继续', next, { arrow: true });
  hi();
};

/* ---------- 预习：先见一面。「认识」打勾飞走，「继续」翻过；末尾配对先考没点「认识」的 ---------- */
const met = new Set(); // 这一次点过「认识」的词
const PIC_MORE = { möchten: 'bestellen', kosten: 'preis', 'das Stück': 'kuchen', zusammen: 'zusammen', getrennt: 'getrennt', essen: 'brot', müde: 'muede' };
/** 词卡、完成页上放的贴纸：预习画过的，加上几个能借用的。（看图选词只用预习画过的，见 flow.js picOfWord） */
export const picFor = (lesson, word) => picOf(picOfWord(lesson, word) || PIC_MORE[word.de]);
const GENUS = { der: '阳性', die: '阴性', das: '中性' };
export const lemmaHtml = de => { const e = entry(de); return `${e.art ? `<em class="md-art ${e.art}">${e.art}</em> ` : ''}<span class="md-hl ${e.art || 'word'}">${esc(e.lemma)}</span>`; };
RENDER.word = ctx => {
  const { lesson, step, body, footHtml, next, skin } = ctx, { item, i } = step, line = lesson.lines[item.line], pic = picOf(item.pic), id = `${lesson.id}:${item.de}`, e = entry(item.de);
  skin('pv');
  body.innerHTML = `<div class="tline"><p class="task">新词</p><span class="cnt">${i + 1} / ${lesson.preview.length}</span></div>
    <article class="kk front pvk"><i class="md-tape"></i>${pic ? `<div class="pc xl">${pic}</div>` : ''}<p class="big"><span class="t">${lemmaHtml(item.de)}</span></p>
      <p class="mn">${e.art ? `<small>名词 · ${GENUS[e.art]}</small>` : ''}${esc(item.zh)}</p>${item.pl ? `<p class="pl">复数 <em class="md-art pl">die</em> <b>${esc(item.pl)}</b></p>` : ''}${key('a-spk', { act: 'word', aria: '听', r: 4 })}</article>
    <div class="pvs">${row(line, { html: mark(line.de, e.lemma.replace(/ ….*$/, ''), hlClass(item.de)) })}</div>`;
  hydrate(body); fit(body.querySelector('.big .t'), 24);
  const card = body.querySelector('.pvk'); let gone = false;
  const go = async know => {
    if (gone) return; gone = true; stop();
    if (know) { met.add(id); fx('pen'); buzz('pair'); card.insertAdjacentHTML('beforeend', bigTick('oncard')); await wait(240); } else { met.delete(id); fx('flip'); }
    if (!calm() && card.isConnected) await card.animate({ transform: ['none', `translateX(${know ? 115 : -115}%) rotate(${know ? 9 : -9}deg)`] }, { duration: 230, easing: MOVE.in, fill: 'forwards' }).finished.catch(() => {});
    if (card.isConnected) next();
  };
  acts(body, { word: () => playWord(item.say || item.de), say: () => playLine(line) });
  const el = footHtml(`<div class="bts"><button type="button" class="md-btn sec">认识</button><button type="button" class="md-btn main">继续 ${ico('arrow')}</button></div>`);
  el.querySelector('.sec').onclick = () => go(true); el.querySelector('.main').onclick = () => go(false);
  if (!calm()) card.animate({ transform: ['translateY(14px) rotate(1.5deg)', 'none'], opacity: [0, 1] }, { duration: 260, easing: MOVE.out });
  playWord(item.say || item.de);
};
RENDER.pvMatch = ctx => {
  const { lesson } = ctx, all = lesson.preview.filter(p => !p.de.includes(' · ')), known = p => met.has(`${lesson.id}:${p.de}`), seen = new Set();
  const pairs = [...all.filter(p => !known(p)), ...all.filter(known)].filter(p => !seen.has(p.zh) && seen.add(p.zh)).slice(0, 5);
  matchUI(ctx, { pairs });
};

/* ---------- 带着一个问题听全文 ---------- */
export const TL_COLOR = { Lena: 'var(--illus-ochre)', Tom: 'var(--illus-sky)', Lin: 'var(--char-lin)', Krause: '#b9c7a4', Verk: '#eba595' };
export { mmss };
RENDER.listen = ctx => listenUI(ctx, { lesson: ctx.lesson, head: `<p class="hf-task">不看字幕，把这篇课文再听一遍</p><p class="hf-pre">听完回答：</p><p class="hf-qq">${esc(ctx.lesson.listenQuestion.prompt)}</p>` });
/** 听一整段对话：只看谁在说，不给原文。lesson 只用到 lines 和 preview（预习词听到时闪一下）。 */
export async function listenUI({ body, foot, next, flags }, { lesson, head }) {
  const speakers = [...new Set(lesson.lines.map(l => l.who))];
  const durs = await Promise.all(lesson.lines.map(l => duration(l.who, sayOf(l))));
  body.innerHTML = `${head}
    <div class="hf-cast">${speakers.map(w => `<div class="c" data-who="${w}">${avatar(w)}<span>${NAME[w]}</span><b style="background:${TL_COLOR[w]}"></b></div>`).join('')}</div>
    <p class="hf-flash" aria-live="polite"></p>
    ${timelineHtml(lesson.lines, durs, TL_COLOR)}${controlsHtml()}`;
  const cast = [...body.querySelectorAll('.hf-cast .c')], flash = body.querySelector('.hf-flash'), toggle = body.querySelector('[data-act=toggle]');
  const p = player({
    body, lines: lesson.lines, durs,
    onToggle: on => setToggle(toggle, on),
    onLine: (i, playing) => {
      cast.forEach(c => c.classList.toggle('on', playing && c.dataset.who === lesson.lines[i]?.who));
      const pv = playing && (lesson.preview || []).find(x => x.line === i);
      flash.innerHTML = pv ? `<span class="md-hl ${hlClass(pv.de)}">${esc(pv.de)}</span>` : '';
    },
    onEnd: () => { flags.heard = true; foot('回答问题', next); },
  });
  acts(body, p);
  foot('回答问题', next, { off: !flags.heard });
}
/** 播放键在「播放 / 暂停」之间换。 */
export const setToggle = (b, on) => { b.dataset.k = on ? 'a-pause' : 'a-spk'; b.innerHTML = on ? '暂停' : '播放'; hydrate(b.parentNode); };
/** 「再听一遍」只放答案所在的那几句（题目里的 from）；没写 from 就整篇重放。 */
export async function replayLines(lines, from) { for (const i of from || lines.keys()) if (!await playLine(lines[i])) return; }

/* ---------- 选择题：样子和反馈都在 play.js ---------- */
RENDER.listenQ = ctx => {
  const { lesson } = ctx, q = ctx.step.q || lesson.listenQuestion;
  choiceUI(ctx, {
    ex: q, replay: () => replayLines(lesson.lines, q.from),
    head: `<p class="task">听完回答</p><p class="qq">${esc(q.prompt)}</p>`,
    after: `<p class="hf-again">${key('a-spk', { cls: 's', act: 'replay', label: '再听一遍', r: -4 })}</p>`,
  });
};

/* ---------- 精读：一句一屏 ---------- */
RENDER.line = ({ lesson, step, body, foot, next }) => {
  const i = step.i, line = lesson.lines[i], words = lesson.words.filter(w => w.line === i);
  const formOf = t => words.find(w => lower(w.form).split(/\s+/).includes(lower(t)) || lower(w.form) === lower(t));
  const de = pieces(line.de).map(p => {
    if (!p.word) return esc(p.t);
    const w = formOf(p.t);
    return `<span class="hf-w ${w ? `md-hl ${hlClass(w.de)}` : ''}" data-act="gloss" data-w="${esc(lower(p.t))}">${esc(p.t)}</span>`;
  }).join('');
  const first = words[0];
  body.innerHTML = `<p class="hf-task">看懂这一句</p>
    <div class="hf-ctx">${lesson.lines.slice(Math.max(0, i - 2), i).map(l => row(l, { zh: false, spk: false, cls: 'prev' })).join('')}</div>
    <div class="md-cur"${first && entry(first.de).art ? ` data-link="${entry(first.de).art}"` : ' data-link="pencil"'}>
      ${row(line, { html: de, big: true })}
      ${words.map(w => wordEntry(w.de, w.zh)).join('')}
      <p class="hf-pop" hidden></p>
    </div>`;
  const pop = body.querySelector('.hf-pop');
  acts(body, {
    say: () => playLine(line),
    word: b => { const all = [...body.querySelectorAll('.md-entry [data-act=word]')]; playWord(words[all.indexOf(b)].de); },
    gloss: b => {
      const g = lesson.gloss[b.dataset.w]; if (!g) return;
      body.querySelectorAll('.hf-w.on').forEach(x => x.classList.remove('on')); b.classList.add('on');
      pop.innerHTML = `<b>${esc(b.textContent)}</b> ${esc(g)}`; pop.hidden = false;
    },
  });
  foot('继续', next, { arrow: true });
  playLine(line);
};

/* ---------- 语法点 / 发音点 / 小贴士 ---------- */
/** 讲解：一条只讲一件事，例句单独一行、点了能听（2026-12-23）。没拆条的旧卡还是一段。 */
const shine = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<span class="md-hl word">$1</span>');
export const pointsHtml = c => c.points ? `<ol class="hf-pts">${c.points.map(p => { const [t, de, zh] = [].concat(p);
  return `<li><p class="k">${shine(t)}</p>${de ? `<button type="button" class="eg" data-act="pt" data-say="${esc(plainPoint(de))}"><span class="de">${shine(de)}${zh ? `<small>${esc(zh)}</small>` : ''}</span>${key('a-spk', { cls: 's', r: -4 }).replace('<button', '<span').replace('</button>', '</span>')}</button>` : ''}</li>`; }).join('')}</ol>` : '';
function tableHtml(table, on) {
  return `<div class="md-tbl hf-tbl" style="--cols:${table.head.length - 1}">${table.rows.map((r, i) => {
    const lit = on.includes(i);
    return `<div class="r ${lit ? '' : 'off'}"><span class="p">${lit ? `<span class="md-sj">${esc(r[0])}</span>` : esc(r[0])}</span>${r.slice(1).map(v => `<span>${lit ? `<span class="md-hl word">${esc(v)}</span>` : esc(v)}</span>`).join('')}${lit ? key('a-spk', { cls: 's', act: 'row', aria: '听', r: 4 }) : '<span></span>'}</div>`;
  }).join('')}</div>`;
}
/* 语法卡「先做后讲」：课文原句 → 原句挖空选一个（答一道，表里亮一格）→ 整张表 → 规则一句 +「看整张表」。
   每一屏是一个步骤（step.part = src | q | full | rule），亮了哪几格由“做到第几道”算出来，不存状态。 */
export const cellKey = d => `${d.row}:${d.col || 1}`;
/** 一行里几格都是“变的词 + 同一个名词”（der Kuchen / ein Kuchen）：名词只写一次，格子里只放变的那个词。不是这种表返回 null。 */
export function nounOnce(t) {
  if (!t.labels) return null;
  const rows = t.rows.map(r => r.slice(1).map(v => v.split(' ')));
  return rows.every(cs => cs.every(c => c.length === 2 && c[1] === cs[0][1])) ? rows.map(cs => ({ noun: cs[0][1], cells: cs.map(c => c[0]) })) : null;
}
export function buildTbl(c, lit, { full = false, flash = -1, grow = false } = {}) {
  const t = c.table, cols = t.head.length - 1;
  // 行名那一列按最长的行名留宽（一个汉字算两格），剩下的地方都给德语
  const nouns = nounOnce(t), lab = nouns ? Math.max(8, ...nouns.map(x => x.noun.length + 1)) : Math.max(4, ...t.rows.map((r, i) => [...(t.labels?.[i] ?? r[0])].reduce((n, ch) => n + (/[\u4e00-\u9fff]/.test(ch) ? 2 : 1), 0)));
  return `<div class="md-tbl build hf-tbl hf-btbl" style="--lab:${lab};--cols:${cols}"><div class="r hd"><span></span>${t.head.slice(1).map(h => `<span>${esc(h)}</span>`).join('')}<span></span></div>${t.rows.map((r, i) => {
    const on = r.slice(1).map((_, k) => lit.has(`${i}:${k + 1}`));
    const once = nounOnce(t);
    if (once) return `<div class="r one ${on.some(Boolean) ? 'lit' : 'off'} ${i === flash ? 'flash' : ''} ${grow && !on.some(Boolean) ? 'grow' : ''}"><span class="p n"><b>${esc(once[i].noun)}</b><small>${esc(t.labels[i])}</small></span>${once[i].cells.map((v, k) => `<span class="v">${on[k] || full ? (on[k] && !(k && v === once[i].cells[0]) || (full && k && v !== once[i].cells[0]) || !k && on[k] ? `<span class="md-hl ${['der', 'die', 'das'][i] || 'word'}">${esc(v)}</span>` : `<i class="same">${esc(v)}</i>`) : ''}</span>`).join('')}${key('a-spk', { cls: 's', act: 'row', aria: '听这一行', r: i % 2 ? 3 : -4 }).replace('data-act="row"', `data-act="row" data-row="${i}"`)}</div>`;
    return `<div class="r ${on.some(Boolean) ? 'lit' : 'off'} ${i === flash ? 'flash' : ''} ${grow && !on.some(Boolean) ? 'grow' : ''}"><span class="p">${esc(t.labels?.[i] ?? r[0])}</span>${r.slice(1).map((v, k) => `<span class="v">${on[k] ? `<span class="md-hl ${t.labels ? hlClass(v) : 'word'}">${esc(v)}</span>` : full ? esc(v) : ''}</span>`).join('')}${key('a-spk', { cls: 's', act: 'row', aria: '听这一行', r: i % 2 ? 3 : -4 }).replace('data-act="row"', `data-act="row" data-row="${i}"`)}</div>`;
  }).join('')}</div>`;
}
function drillCard(ctx) {
  const { lesson, step, body, foot, next } = ctx;
  const c = step.card, ds = c.drill, t = c.table;
  if (step.part === 'split') return splitVerb(ctx);
  if (step.part === 'split2') return splitMore(ctx);
  const litUpTo = n => new Set(ds.slice(0, n).map(cellKey));
  let run = 0;
  // 一行怎么念：亮着的那几格；整张表时每一列都念
  const sayRow = async (i, lit, full) => { const mine = ++run; for (let k = 1; k < t.head.length; k++) if (full || lit.has(`${i}:${k}`)) { if (mine !== run || !await playWord(rowSay(t.rows[i], k))) return; } };
  const sayAll = async () => { const mine = ++run; for (let k = 1; k < t.head.length; k++) for (const r of t.rows) { if (mine !== run || !await playWord(rowSay(r, k))) return; } };

  if (step.part === 'src') {
    const lines = c.all ? lesson.lines.map((_, i) => i) : [...new Set(ds.map(d => d.line))];
    // 只在小题用到的那半句里标：动词刷荧光笔，主语用铅笔圈
    const marked = i => { const de = lesson.lines[i].de, mine = ds.filter(d => d.line === i).map(d => ({ d, from: de.indexOf(d.de), seen: new Set() })); let at = 0;
      return pieces(de).map(p => { const pos = at; at += p.t.length;
        const m = mine.find(x => pos >= x.from && pos < x.from + x.d.de.length && (x.d.v === p.t || x.d.sj === p.t) && !x.seen.has(p.t)); if (!m) return esc(p.t);
        m.seen.add(p.t); return p.t === m.d.v ? `<span class="md-hl word">${esc(p.t)}</span>` : `<span class="md-sj">${esc(p.t)}</span>`; }).join(''); };
    body.innerHTML = `<p class="hf-task">听这${['', '', '两', '三', '四'][lines.length] || '几'}句，看标出来的词</p>
      <div class="hf-gsrc">${lines.map(i => `<div data-i="${i}">${row(lesson.lines[i], { html: marked(i) })}</div>`).join('')}</div>`;
    acts(body, { say: b => playLine(lesson.lines[+b.closest('[data-i]').dataset.i]) });
    foot('继续', next, { arrow: true });
    playLine(lesson.lines[lines[0]]);
    return;
  }
  if (step.part === 'q') {
    const d = ds[step.n], lit = litUpTo(step.n);
    drillUI(ctx, { d, line: lesson.lines[d.line], hint: d.hint || `主语是 ${drillSay(d).split(' ')[0]}，动词用 ${lower(d.v)}。`,
      slot: after => buildTbl(c, after ? new Set([...lit, cellKey(d)]) : lit, after ? { flash: d.row } : {}) });
    acts(body, { row: b => sayRow(+b.dataset.row, litUpTo(step.n)) });
    return;
  }
  const lit = litUpTo(ds.length);
  if (step.part === 'full') {
    body.innerHTML = `<div class="hf-ph"><p class="hf-task">听一遍整张表</p>${key('a-spk', { label: '播放', act: 'all', r: -4 })}</div>${buildTbl(c, lit, { full: true, grow: true })}`;
    acts(body, { all: sayAll, row: b => sayRow(+b.dataset.row, lit, true) });
    foot('继续', next, { arrow: true });
    return;
  }
  // 规则：本课这几组大字 + 一句规则；想细看再拉出整张表
  const three = [...new Map(ds.map(d => [drillSay(d), d])).values()];
  body.innerHTML = `<div class="hf-grule">${c.points ? `<h2 class="hf-gname">${esc(c.title)}</h2>` : ''}<div class="md-three hf-three" ${c.points ? 'hidden' : ''}>${three.map((d, i) => `<p>${d.say ? `<span class="md-hl ${hlClass(d.say)}">${esc(lower(d.v))}</span> ${esc(d.sj)}` : `${esc(drillSay(d).split(' ')[0])} <span class="md-hl word">${esc(lower(d.v))}</span>`}${key('a-spk', { cls: 's', act: 'three', aria: '听', r: i % 2 ? 3 : -4 }).replace('data-act="three"', `data-act="three" data-n="${i}"`)}</p>`).join('')}</div>
    ${c.points ? pointsHtml(c) : `<p class="hf-gsay">${esc(c.body)}</p>`}
    ${c.contrast ? `<div class="hf-contrast">${c.contrast.map(([a, b]) => `<div class="pr"><button type="button" class="md-paper" data-act="con">${esc(a)}</button><button type="button" class="md-paper" data-act="con">${esc(b)}</button></div>`).join('')}</div>` : ''}
    <button type="button" class="md-more" data-act="more"><u>看整张表</u>${ico('arrow')}</button></div>`;
  acts(body, {
    pt: b => playWord(b.dataset.say),
    three: b => playWord(drillSay(three[+b.dataset.n])),
    con: b => playWord(b.textContent),
    more: () => {
      document.body.insertAdjacentHTML('beforeend', `<div class="md-pull"><div class="pp"><span class="md-tape"></span><button type="button" class="x" aria-label="关上" data-i="x"></button><h2>${t.head.slice(1).map(esc).join(' · ')}</h2>${buildTbl(c, lit, { full: true })}</div></div>`);
      const sh = document.body.lastElementChild; hydrate(sh);
      sh.addEventListener('click', e => { const r = e.target.closest('[data-act=row]'); if (r) return sayRow(+r.dataset.row, lit, true); if (e.target === sh || e.target.closest('.x')) sh.remove(); });
    },
  });
  foot('继续', () => { document.querySelector('.md-pull')?.remove(); next(); }, { arrow: true });
}
RENDER.card = (ctx) => {
  if (ctx.step.part) return drillCard(ctx);
  const { lesson, step, body, foot, next } = ctx;
  const c = step.card, src = lesson.lines[c.after] || null;
  const exLine = c.example ? { who: 'Lena', de: c.example, zh: '' } : null;
  let html = '';
  if (c.kind === 'tip') {
    html = `<div class="md-note hf-note"><span class="md-tape"></span><p>${esc(c.title)}</p>${c.points ? pointsHtml(c) : `<p class="b">${esc(c.body)}</p>`}${c.words ? `<p class="ws">${c.words.map(w => `<span><small>${{ der: '阳性', die: '阴性', das: '中性' }[hlClass(w)] || ''}</small><button type="button" class="md-hl ${hlClass(w)}" data-act="tw">${esc(w)}</button></span>`).join('')}</p>` : ''}</div>`;
  } else if (c.kind === 'grammar') {
    html = `<h2 class="hf-gname">${esc(c.title)}</h2><p class="md-rule">${esc(c.body)}</p>
      <div class="hf-src">${row(src, {})}</div>${tableHtml(c.table, c.on)}
      ${c.contrast ? `<div class="hf-contrast">${c.contrast.map(([a, b]) => `<div class="pr"><button type="button" class="md-paper" data-act="con">${esc(a)}</button><button type="button" class="md-paper" data-act="con">${esc(b)}</button></div>`).join('')}</div>` : ''}`;
  } else {
    html = `<h2 class="hf-gname">${esc(c.title)}</h2>${c.points ? pointsHtml(c) : `<p class="md-rule">${esc(c.body)}</p>`}
      ${c.pics ? `<div class="md-mouth hf-mouth"><svg viewBox="0 0 240 180"><use href="#${c.pics[0]}"/></svg></div>` : ''}
      <div class="md-pair hf-pair">${c.pairs.map(p => `<button type="button" class="md-paper c" data-act="pair"><p class="w">${esc(p)}</p>${key('a-spk', { cls: 's', aria: '听', r: -3 }).replace('<button', '<span').replace('</button>', '</span>')}</button>`).join('')}</div>
      <div class="hf-src">${exLine ? `<div class="md-ln say"><span></span><div><p class="md-ctx">${q(esc(c.example))}</p></div>${key('a-spk', { cls: 's', act: 'ex', aria: '听', r: -4 })}</div>` : ''}</div>`;
  }
  body.innerHTML = html;
  const lit = c.table ? c.on.map(i => c.table.rows[i]) : [];
  acts(body, {
    pt: b => playWord(b.dataset.say),
    say: () => playLine(src),
    ex: () => playWord(c.example),
    row: b => { const r = lit[[...body.querySelectorAll('[data-act=row]')].indexOf(b)]; playWord(rowSay(r)); },
    pair: b => { const i = [...body.querySelectorAll('[data-act=pair]')].indexOf(b); if (c.pics?.[i]) body.querySelector('.hf-mouth use').setAttribute('href', `#${c.pics[i]}`); playWord(c.pairs[i]); },
    con: b => playWord(b.textContent),
    tw: b => playWord(b.textContent),
  });
  foot('继续', next, { arrow: true });
};

/* ---------- 词包：成套的词一屏给全 ---------- */
RENDER.pack = ({ lesson, step, body, foot, next, skin }) => {
  const p = lesson.wordPack; skin('gr');
  // 分组的词包（数字 13–100）：一屏一组，同一个规律的放一起，规律那一段刷出来，下面一句讲解
  const grp = step.g != null ? p.groups[step.g] : null, items = grp ? p.items.filter(it => it.g === step.g) : p.items;
  const art = it => { const e = entry(it.de); return `${e.art ? `<em class="md-art ${e.art}">${e.art}</em> ` : ''}${esc(e.lemma)}`; }; // 带中文的词包（饮料与点心）：冠词上色，中文在右边
  const word = it => it.zh ? art(it) : grp ? esc(it.mark).replace(/\[(.+?)\]/g, '<span class="md-hl sound">$1</span>') : p.inText.includes(it.de) ? `<span class="md-hl word">${esc(it.de)}</span>` : esc(it.de);
  body.innerHTML = `<p class="hf-task">${esc(grp ? grp.title : p.title)}</p>${grp?.rule ? `<p class="hf-prule">${esc(grp.rule)}</p>` : ''}
    ${clockRows(items) || `<div class="md-pack hf-pack ${grp ? 'one' : ''} ${items[0].zh ? 'words' : ''}">${items.map((it, i) => `<button type="button" class="r ${!it.zh && it.de.length > 11 ? 'wide' : ''}" data-act="it" data-i="${i}">${it.zh ? '' : `<span class="n">${esc(it.n)}</span>`}<span class="w">${word(it)}</span>${it.zh ? `<span class="z">${esc(it.zh)}</span>` : ''}</button>`).join('')}</div>`}
    <div class="hf-ctl">${key('a-spk', { label: '播放', act: 'all', r: -5 })}</div>`;
  let run = 0;
  acts(body, {
    it: b => { run++; playWord(items[+b.dataset.i].de); },
    all: async () => { const mine = ++run; for (const it of items) { if (mine !== run || !await playWord(it.de)) return; } },
  });
  foot('继续', next, { arrow: true });
};

/* ---------- 练习 ---------- */
RENDER.ex = ctx => (EX[ctx.step.ex.type] || EX.choice)(ctx);
export const EX = {};
/** 小材料的题：上面贴出相关的那一句原文（ex.quote = 第几句）。 */
const quoteHtml = ({ lesson, step: { ex } }) => ex.quote == null ? '' : `<div class="hf-quote">${row(lesson.reading.lines[ex.quote], { zh: false, spk: false })}</div>`;
EX.choice = ctx => { const p = ctx.step.ex.prompt, gap = p.includes('___'); choiceUI(ctx, { ex: ctx.step.ex, head: `<p class="task">${gap ? '空里填什么？' : '选一个'}</p>${quoteHtml(ctx)}${gap ? gapHtml(p) : `<p class="qq">${esc(p)}</p>`}` }); };
EX.listenChoice = ctx => {
  const { ex } = ctx.step, say = slow => play(ex.voice, ex.say || ex.audioText, { slow });
  choiceUI(ctx, { ex, replay: () => say(false), head: `<p class="task">${esc(ex.prompt)}</p><div class="ears">${key('a-spk', { cls: 'l', label: '播放', act: 'replay', r: -5 })}${key('a-slow', { cls: 'l', label: '慢速', act: 'slowplay', r: 4 })}</div>` });
  ctx.body.addEventListener('click', e => { if (e.target.closest('[data-act=slowplay]')) say(true); });
  say(false);
};

EX.match = ctx => matchUI(ctx, { pairs: ctx.step.ex.pairs });

/** 两串词的最长公共子序列：返回各自「对上了」的下标集合。排错句子时只划掉没对上的词。 */
export function lcsKeep(a, b) {
  const n = a.length, m = b.length, d = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) d[i][j] = a[i] === b[j] ? d[i + 1][j + 1] + 1 : Math.max(d[i + 1][j], d[i][j + 1]);
  const ka = new Set(), kb = new Set();
  for (let i = 0, j = 0; i < n && j < m;) { if (a[i] === b[j]) { ka.add(i++); kb.add(j++); } else if (d[i + 1][j] >= d[i][j + 1]) i++; else j++; }
  return [ka, kb];
}

EX.assemble = ctx => {
  const { step, body, foot, result, slip, skin, bump } = ctx; skin('qz');
  const { ex } = step, words = ex.answer.split(' ');
  const bank = shuffle([...words.map((t, i) => ({ t, id: i })), ...ex.distractors.map((t, i) => ({ t, id: 100 + i }))]);
  // 每张词卡在词堆里有一个固定的位子（留一张淡影占位）；卡片本身在「位子」和「句子那一行」之间搬来搬去
  body.innerHTML = `<p class="task">把词排成句子</p><p class="zhq">${esc(ex.zh)}</p>
    <div class="hf-sb keep"></div><div class="hf-bank">${bank.map((w, k) => `<span class="hf-slot" data-id="${w.id}" style="--r:${tilt(k)}deg"><span class="md-paper hf-wc ghost" aria-hidden="true">${esc(w.t)}</span><button type="button" class="md-paper hf-wc" data-id="${w.id}">${esc(w.t)}</button></span>`).join('')}</div>`;
  const sb = body.querySelector('.hf-sb'), bankEl = body.querySelector('.hf-bank');
  const cards = [...bankEl.querySelectorAll('button.hf-wc')], slotOf = c => bankEl.querySelector(`.hf-slot[data-id="${c.dataset.id}"]`);
  const inSb = c => c.parentNode === sb, picked = () => [...sb.querySelectorAll('.hf-wc')];
  let done = false, drag = null, skipClick = false;
  const EASE = 'cubic-bezier(.2,.8,.2,1)';
  // 卡片此刻「排版上」的位置：量到的位置减掉正在播的位移
  const shiftOf = c => { const t = getComputedStyle(c).translate; if (!t || t === 'none') return [0, 0]; const [x = 0, y = 0] = t.split(' ').map(parseFloat); return [x, y]; };
  const box = c => { const r = c.getBoundingClientRect(), [x, y] = shiftOf(c); return { l: r.left - x, t: r.top - y, w: r.width, h: r.height }; };
  // 搬动之后：每张挪了位置的卡片从原来的地方滑到新地方
  const move = change => {
    const before = new Map(cards.map(c => [c, c.getBoundingClientRect()]));
    change();
    for (const c of cards) {
      if (c === drag?.c) continue;
      const a = before.get(c), b = box(c), dx = a.left - b.l, dy = a.top - b.t;
      if (Math.abs(dx) + Math.abs(dy) > 1) c.animate({ translate: [`${dx}px ${dy}px`, '0px 0px'] }, { duration: 220, easing: EASE });
    }
  };
  const sync = () => foot('检查', check, { off: !picked().length });
  const put = (c, before = null) => { sb.insertBefore(c, before); };
  const home = c => slotOf(c).append(c);
  // 手指在句子那一行里指着第几个位置
  const spot = (x, y, self) => picked().filter(c => c !== self).find(c => { const b = box(c); return y < b.t || (y < b.t + b.h && x < b.l + b.w / 2); }) || null;
  const check = async () => {
    if (done) return; done = true;
    const cs = picked(), mine = cs.map(c => c.textContent), ok = mine.join(' ') === ex.answer, [keepMine, keepAns] = lcsKeep(mine, words);
    cards.forEach(c => { c.disabled = true; }); bankEl.classList.add('gone'); result?.(ok);
    const line = ctx.lesson?.lines?.find(l => l.de === ex.answer), say = () => playWord(ex.answer);
    if (ok) {
      feel('ok'); sb.classList.add('glue'); burst(sb); bump?.();
      if (!calm()) cs.forEach((c, i) => c.animate({ translate: ['0 0', '0 -8px', '0 0'] }, { duration: 260, delay: i * 38, easing: MOVE.out }));
    } else {
      // 没对上的词用红笔划掉，正确的句子里把你缺的、放错的词划线标出来
      feel('no'); shake(sb); cs.forEach((c, i) => { if (!keepMine.has(i)) { strike(c); c.classList.add('lost'); } }); await wait(260); if (!body.isConnected) return;
    }
    slip({ ok, why: ex.note || '', de: words.map((w, i) => ok || keepAns.has(i) ? esc(w) : `<u>${esc(w)}</u>`).join(' '), zh: ex.zh || line?.zh, say });
  };
  // 点一下：词堆里的飞到句尾，句子里的飞回原位
  body.addEventListener('click', e => {
    const c = e.target.closest('button.hf-wc');
    if (!c || done) return;
    if (skipClick) { skipClick = false; return; }
    move(() => (inSb(c) ? home(c) : put(c)));
    sfx('tap'); sync();
  });
  // 按住拖：在句子里换位置、从词堆拖进句子、拖出句子放回去
  body.addEventListener('pointerdown', e => {
    const c = e.target.closest('button.hf-wc');
    if (!c || done || drag || (e.pointerType === 'mouse' && e.button)) return;
    const b = box(c);
    drag = { c, id: e.pointerId, x0: e.clientX, y0: e.clientY, gx: e.clientX - b.l, gy: e.clientY - b.t, on: false };
  });
  const follow = e => { const b = box(drag.c); drag.c.style.translate = `${e.clientX - drag.gx - b.l}px ${e.clientY - drag.gy - b.t}px`; };
  body.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const { c } = drag;
    if (!drag.on) {
      if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 7) return;
      drag.on = true; c.classList.add('drag'); c.getAnimations().forEach(a => a.cancel());
      try { c.setPointerCapture(e.pointerId); } catch {}
    }
    // 手指过了句子和词堆的中线算进句子，退回去算放回词堆
    const edge = (sb.getBoundingClientRect().bottom + bankEl.getBoundingClientRect().top) / 2;
    if (e.clientY < edge) {
      const before = spot(e.clientX, e.clientY, c);
      if (!inSb(c) || c.nextElementSibling !== before) move(() => put(c, before));
    } else if (inSb(c)) move(() => home(c));
    follow(e);
  });
  const drop = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const { c, on } = drag; drag = null;
    if (!on) return;
    skipClick = true; setTimeout(() => { skipClick = false; }, 60);
    const from = c.style.translate; c.style.translate = ''; c.classList.remove('drag');
    c.animate({ translate: [from, '0px 0px'] }, { duration: 180, easing: EASE });
    sfx('tap'); sync();
  };
  body.addEventListener('pointerup', drop); body.addEventListener('pointercancel', drop);
  sync();
};

/* ---------- 听写：打字和批改在 play.js ---------- */
/* 听写可以只写重点词：勾上以后句子照常显示，只把这一句里要学的词挖空。选择记在本机。 */
const KEYS_KEY = 'md.heft.dictKeys';
const keysOn = () => { try { return localStorage.getItem(KEYS_KEY) === '1'; } catch { return false; } };
const CHECK_SVG = '<svg viewBox="0 0 26 24"><path d="M3 13.5c2.4 1.6 4.4 3.8 6 6.5C13 12 17.6 6.6 23.5 3" fill="none" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
RENDER.dictate = ctx => {
  const draw = () => {
    // 只写重点词时，没有重点词的句子换成有重点词的一句；换不出来就跳过这一屏
    const on = keysOn(), i = on ? keyLine(ctx.lesson, ctx.step.i) : ctx.step.i;
    if (i == null) return ctx.next();
    const line = ctx.lesson.lines[i], gaps = keyGaps(ctx.lesson, i), box = document.createElement('div');
    ctx.body.replaceChildren(box);
    const opt = `<button type="button" class="md-paper sx-zh ${on ? 'on' : ''}" aria-pressed="${on}" data-act="keys"><span class="bx">${CHECK_SVG}</span>只写重点词</button>`;
    const c = { ...ctx, body: box }, say = slow => playLine(line, { slow });
    if (on) gapTyping(c, { line, gaps, opt, say });
    else typing(c, { task: '听写这一句', target: line.de, zh: line.zh, say, opt });
    hydrate(box);
    box.querySelector('[data-act=keys]').addEventListener('click', () => { try { localStorage.setItem(KEYS_KEY, on ? '0' : '1'); } catch { /* 记不住就算了 */ } stop(); draw(); });
  };
  draw();
};
EX.spell = ctx => { const { ex } = ctx.step; typing(ctx, { task: '听拼写，打出这个词', target: ex.answer, say: slow => play(ex.voice, ex.say, { slow }) }); };

/* ---------- 开口：跟读 / 复述 / 开口回应。任务写在“你”的台词框里，录音和评分在 play.js ---------- */
const talk = (lines, last) => lines.map((l, k) => row(l, { zh: false, spk: k === lines.length - 1, cls: k === lines.length - 1 ? '' : 'dim' })).join('');
RENDER.shadow = ctx => {
  const { lesson, step } = ctx, line = lesson.lines[step.i], ref = { who: line.who, text: sayOf(line) };
  speakUI(ctx, { who: line.who, answers: [line.de], ref, zh: line.zh, cue: () => playLine(line), onBody: { orig: () => playLine(line) },
    ask: `<p class="ask1">跟着说</p><p class="md-de">${q(esc(line.de))}</p><p class="md-zh">${esc(line.zh)}</p>${key('a-spk', { cls: 'm inl', label: '听一遍', act: 'orig', r: -4 })}` });
};
RENDER.retell = ctx => {
  const { lesson, step } = ctx, i = step.i, line = lesson.lines[i], before = lesson.lines.slice(Math.max(0, i - 2), i), cue = before.at(-1);
  speakUI(ctx, { who: line.who, before: talk(before), ask: askHtml('用德语说', line.zh), answers: [line.de], ref: { who: line.who, text: sayOf(line) }, zh: line.zh, cue: cue ? () => playLine(cue) : null, onBody: { say: () => cue && playLine(cue) } });
};
RENDER.speak = ctx => {
  const it = ctx.step.item, say = slow => play(it.cue.who, it.cue.de, { slow });
  // 开口的永远是学的人（Lin）；独白课的 role 是说话人，不是“你”
  speakUI(ctx, { ask: askHtml('用德语说', it.prompt), answers: it.answers, ref: { who: 'Lin', text: it.model.replace(/L – I – N/, 'Ell, Ih, Enn') }, cue: it.cue ? () => say(false) : null,
    before: it.cue ? `<div class="md-ln">${avatar(it.cue.who)}<div><span class="md-name">${NAME[it.cue.who]}</span><div class="ears lf">${key('a-spk', { cls: 'm', act: 'cue', label: '播放', r: -4 })}${key('a-slow', { cls: 'm', act: 'cueslow', label: '慢速', r: 4 })}</div></div></div>` : '',
    onBody: { cue: () => say(false), cueslow: () => say(true) } });
};

/* ---------- 完成页（pages.js） ---------- */
RENDER.finish = finishPage;

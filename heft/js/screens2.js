// 第 0 课的小站、隔天复习、单元总表与小测。约定和 screens.js 一样；对照原型：
// 复习卡 lab/ds-explore/round13/i-grammatik.html · 泛读/字母表/读音组/门铃 round16/l-chosen.html · 总表与小测 round15/k-chosen.html
import { STORY_LESSONS, rowSay, plainWord } from '../../data/story-lessons.js';
import { RENDER, EX, esc, lower, row, wordEntry, acts, choiceUI, listenUI, hlClass, fitEntry, TL_COLOR, mark, setToggle, replayLines } from './screens.js';
import { player, timelineHtml, controlsHtml } from './player.js';
import { key, q, tick, seal, hydrate, picOf, avatar, NAME } from './art.js';
import { play, playLine, playWord, sfx, duration, sayOf } from './audio.js';
import { pieces, entry, clozeAt, quizOutcome, reviewOptions, picOfWord, correct } from './flow.js';

const artDe = de => { const e = entry(de); return `${e.art ? `<em class="md-art ${e.art}">${e.art}</em> ` : ''}${esc(e.lemma)}`; };

/* ---------- 复习：先答一题（四级题型），再翻到完整的词卡：贴纸、词性、复数或变位、课文原句、搭配、例句 ---------- */
let vocabById = null;
// 词库 17 万字，用到复习卡时才取；取不到就只少了复数和变位，卡照常出
const vocabOf = async id => { if (!id) return null; try { vocabById ||= Object.fromEntries((await import('../../data/vocab.js')).VOCAB.map(v => [v.id, v])); } catch { vocabById = {}; } return vocabById[id] || null; };
const POS = { 'v.': '动词', 'adj.': '形容词', 'adv.': '副词', 'prep.': '介词', 'konj.': '连词', 'pron.': '代词', 'num.': '数词', 'interj.': '感叹词', phrase: '短语' };
/** 词性。词库没加载时只认得名词和课里自带词性的词。 */
const posOf = w => entry(w.de).art ? 'n.' : vocabById?.[w.id]?.pos || w.pos || 'phrase';
const posName = w => posOf(w) === 'n.' ? '名词' : POS[posOf(w)] || '';
const lemmaHtml = e => `<p class="md-lm">${e.art ? `<em class="md-art ${e.art}">${e.art}</em> ` : ''}<span class="md-hl ${e.art || 'word'}">${esc(e.lemma)}</span>${key('a-spk', { cls: 's', act: 'word', aria: '听', r: 5 })}</p>`;
/** 词卡背面（复习时翻过来看的、手帐页单词签里点开的，是同一张）。喇叭的 data-act：word 读词，say 读课文原句，ex 读搭配和例句。 */
export async function wordBack(lesson, word) {
  const line = lesson.lines[word.line], e = entry(word.de), v = await vocabOf(word.id);
  // 名词给复数，动词给 ich / du / er 三个变位（词尾标蓝）
  const stem = e.lemma.replace(/e?n$/, '');
  const gr = v?.pl ? `<div class="gr"><span>复数 <em class="md-art pl">die</em> <b>${esc(v.pl)}</b></span></div>`
    : v?.forms?.ich ? `<div class="cj">${[['ich', v.forms.ich], ['du', v.forms.du], ['er / sie', v.forms.er]].filter(x => x[1]).map(([p, f]) => `<div><span>${p}</span><b>${f.startsWith(stem) ? `${esc(stem)}<i>${esc(f.slice(stem.length))}</i>` : esc(f)}</b></div>`).join('')}</div>` : '';
  const more = word.more || {}, pic = picOf(picOfWord(lesson, word));
  const list = (items, cl) => items.map(([de, zh], i) => `<div class="ex"><p class="${cl}">${esc(de)}<small>${esc(zh)}</small></p>${key('a-spk', { cls: 's', act: 'ex', aria: '听', r: i % 2 ? 4 : -3 }).replace('data-act="ex"', `data-act="ex" data-say="${esc(de)}"`)}</div>`).join('');
  return `<div class="hf-kk back"><span class="md-tape"></span><div class="hd ${pic ? 'pic' : ''}"><div>${lemmaHtml(e)}<p class="mn"><small>${posName(word)}</small>${esc(word.zh)}</p>${gr}</div>${pic ? `<div class="hf-kpic">${pic}</div>` : ''}</div>
    <div class="sec"><p class="lb">第 ${lesson.n} 课 <em>·</em> ${esc(lesson.title)}</p>${row(line, { html: mark(line.de, word.form, e.art || 'word') })}</div>
    ${more.col?.length ? `<div class="sec"><p class="lb">搭配</p>${list(more.col, 'cl')}</div>` : ''}${more.ex?.length ? `<div class="sec"><p class="lb">例句</p>${list(more.ex, '')}</div>` : ''}<div class="rule"></div></div>`;
}
export const wordActs = (lesson, word) => ({ word: () => playWord(word.de), say: () => playLine(lesson.lines[word.line]), ex: b => playWord(b.dataset.say) });
const ASKS = { mean: '是什么意思？', hear: '听到的是什么意思？', pic: '德语怎么说？', gap: '空里填什么？', art: 'der、die 还是 das？', type: '把空着的词写出来' };
RENDER.rvCard = async ({ step, body, foot, next, result }) => {
  const { lesson, word, kind } = step, backHtml = await wordBack(lesson, word), line = lesson.lines[word.line], e = entry(word.de);
  const say = () => playWord(word.de);
  let over = false, timer = null;
  const back = () => {
    clearTimeout(timer); if (!body.isConnected) return;
    body.innerHTML = backHtml;
    body.classList.add('hf-kkbody');
    hydrate(body); scrollTo(0, 0);
    foot('继续', () => { body.classList.remove('hf-kkbody'); next(); }, { arrow: true });
    playLine(line);
  };
  // 答对了自己翻过去；答错了停一下，看清楚再翻
  const settle = ok => { over = true; result(ok); sfx(ok === true ? 'ok' : 'no'); if (ok === true) { foot('', null); timer = setTimeout(back, 750); } else foot('继续', back, { arrow: true }); };
  const giveUp = () => { over = true; result(false); sfx('tap'); back(); };
  const g = clozeAt(line.de, word.form);
  const sentence = blank => `<div class="hf-gq"><div class="md-ln">${avatar(line.who)}<div><span class="md-name">${NAME[line.who]}</span>
    <p class="gf">${q(`${esc(line.de.slice(0, g.at))}${blank}${esc(line.de.slice(g.at + g.len))}`)}</p><p class="md-zh">${esc(line.zh)}</p></div></div></div>`;
  const task = `<p class="hf-task">${ASKS[kind]}</p>`;
  acts(body, wordActs(lesson, word));

  if (kind === 'type') {
    body.innerHTML = `${task}<p class="hf-rvzh">${esc(word.zh)}</p><div class="hf-rvtype">${sentence(`<span class="hf-gapin" style="--w:${Math.max(3, g.len) + 1}ch"><input type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-label="${ASKS.type}"></span>`)}</div>
      <div class="md-umlaut hf-acc">${['ä', 'ö', 'ü', 'ß'].map(c => `<button type="button" class="md-paper u" data-act="ch">${c}</button>`).join('')}<button type="button" class="md-btn" data-act="check">检查</button></div>`;
    hydrate(body);
    const input = body.querySelector('input'), want = line.de.slice(g.at, g.at + g.len);
    const check = () => {
      if (over || !input.value.trim()) return;
      const r = correct(input.value, want), ok = r.ok ? true : r.items.every(o => o.t === 'ok' || o.t === 'fix') ? 'fuzzy' : false;
      input.parentNode.outerHTML = ok === true ? `<span class="hf-gapok">${esc(want)}</span>${tick('hf-tick')}` : `<span class="hf-gapno"><s>${esc(input.value.trim())}</s> <u>${esc(want)}</u></span>`;
      body.querySelector('.hf-acc').remove(); say(); settle(ok);
    };
    acts(body, { ch: b => { const s0 = input.selectionStart ?? input.value.length, e0 = input.selectionEnd ?? s0; input.setRangeText(b.textContent, s0, e0, 'end'); input.focus(); }, check });
    input.addEventListener('keydown', ev => { if (ev.key === 'Enter') check(); });
    foot('看答案', giveUp, { sec: true });
    return;
  }

  const { options, answer, words } = reviewOptions(kind, lesson, word, step.pool || [], posOf, step.seed);
  const top = kind === 'mean' ? `<div class="hf-rvq">${lemmaHtml(e)}</div>`
    : kind === 'hear' ? `<div class="hf-ctl top hf-rvq">${key('a-spk', { label: '播放', act: 'word', r: -5 })}</div>`
    : kind === 'pic' ? `<div class="hf-rvq"><div class="hf-pic">${picOf(picOfWord(lesson, word))}</div><p class="hf-rvzh">${esc(word.zh)}</p></div>`
    : kind === 'art' ? `<div class="hf-rvq"><p class="big">${esc(e.lemma)}</p><p class="hf-rvzh">${esc(word.zh)}</p></div>`
    : sentence('<span class="md-gap"></span>');
  const wide = kind === 'mean' || kind === 'hear';
  const text = (o, i) => wide ? `<span>${esc(o)}</span><small>${posName(words[i])}</small>` : kind === 'art' ? `<em class="md-art ${o}">${o}</em>` : kind === 'pic' ? artDe(o) : esc(o);
  body.innerHTML = `${task}${top}<div class="hf-chs hf-rvo ${wide ? '' : 'short'}">${options.map((o, i) => `<button type="button" class="md-paper md-opt ${wide ? 'wide' : ''}" style="--r:${[-0.6, 0.5, -0.3, 0.7][i]}deg" data-act="pick" data-i="${i}">${text(o, i)}</button>`).join('')}</div>`;
  hydrate(body);
  const lm = body.querySelector('.hf-rvq .md-lm'); if (lm) for (let size = 40; size > 22 && lm.scrollWidth > lm.clientWidth + 1; size -= 2) lm.style.fontSize = `${size - 2}px`;
  const btns = [...body.querySelectorAll('.hf-rvo .md-opt')];
  acts(body, {
    pick: b => {
      if (over) return;
      const i = +b.dataset.i, ok = i === answer;
      btns.forEach((x, k) => { x.disabled = true; if (k === answer) x.classList.add(ok ? 'ok' : 'tick'); else if (k === i) x.classList.add('no'); });
      const gap = body.querySelector('.md-gap'); if (gap) { gap.textContent = line.de.slice(g.at, g.at + g.len); gap.classList.add('filled'); }
      if (!wide) say();
      settle(ok);
    },
  });
  foot('看答案', giveUp, { sec: true });
  if (wide) say();
};

/* ---------- 词包词：5 个一组，连线或听音点意思 ---------- */
RENDER.rvPack = ctx => {
  const { step, body, foot, next, result } = ctx, items = step.group.items;
  if (step.kind === 'match') return EX.match({ ...ctx, step: { ...step, ex: { type: 'match', pairs: items } } });
  const order = items.map((_, i) => i).sort((a, b) => (items[a].de.length * 7 + a * 3) % 5 - (items[b].de.length * 7 + b * 3) % 5), tiles = [...items.keys()].sort((a, b) => items[a].zh.localeCompare(items[b].zh));
  body.innerHTML = `<p class="hf-task">听到哪个，点哪个</p><div class="hf-ctl top">${key('a-spk', { label: '播放', act: 'say', r: -5 })}</div>
    <div class="hf-rvtiles">${tiles.map((i, k) => `<button type="button" class="md-paper hf-mc" style="--r:${[-0.8, 0.7, -0.4, 0.9, -0.6][k % 5]}deg" data-act="tile" data-i="${i}">${esc(items[i].zh)}</button>`).join('')}</div><p class="hf-rvheard" aria-live="polite"></p>`;
  hydrate(body);
  let n = 0, clean = true, busy = false;
  const say = () => playWord(items[order[n]].de);
  acts(body, {
    say: () => { if (n < order.length) say(); },
    tile: b => {
      if (busy || n >= order.length || b.classList.contains('done')) return;
      const it = items[order[n]];
      if (+b.dataset.i !== order[n]) { clean = false; b.classList.add('shake'); setTimeout(() => b.classList.remove('shake'), 380); sfx('no'); setTimeout(() => body.isConnected && say(), 420); return; }
      b.classList.add('done', 'tick'); b.innerHTML = `${esc(it.zh)}<small>${artDe(it.de)}</small>`; sfx('ok'); n++;
      if (n === order.length) { result?.(clean); foot('继续', next, { arrow: true }); } else { busy = true; setTimeout(() => { busy = false; if (body.isConnected) say(); }, 520); }
    },
  });
  foot('继续', next, { off: true, arrow: true });
  say();
};

/* ---------- 课后小材料：读一读，点词看意思 ---------- */
RENDER.rvRead = ({ step, body, foot, next }) => {
  const { lesson } = step, rd = lesson.reading;
  const newOf = t => rd.newWords.find(w => w.forms.includes(lower(t)));
  // 同一个人连着写的几行算一张便利贴（宿舍群里的消息会有两张）
  const notes = [];
  rd.lines.forEach((l, i) => { const g = notes.at(-1); if (g && g.who === l.who) g.lines.push(i); else notes.push({ who: l.who, lines: [i] }); });
  const lineHtml = i => `<p class="fl" data-l="${i}">${pieces(rd.lines[i].de).map(p => p.word ? `<span class="hf-w ${newOf(p.t) ? 'md-new' : ''}" data-act="gloss" data-w="${esc(lower(p.t))}">${esc(p.t)}</span>` : esc(p.t)).join('')}</p>`;
  body.innerHTML = `<p class="hf-task">读一读，点词看意思</p>
    ${notes.map((n, k) => `<div class="md-fridge hf-fridge" style="--r:${k % 2 ? 1.1 : -1.4}deg"><svg class="mag" viewBox="0 0 40 40"><use href="#a-mag"/></svg>
      ${n.lines.map(lineHtml).join('')}<p class="sig">– ${n.who === 'Krause' ? 'Herr Krause' : n.who}</p></div>`).join('')}`;
  let say = null;
  const close = () => {
    body.querySelectorAll('.md-gloss').forEach(x => x.remove());
    body.querySelectorAll('.hf-w.on').forEach(x => x.classList.remove('on', 'md-hl', 'der', 'die', 'das', 'word'));
  };
  acts(body, {
    gloss: b => {
      const was = b.classList.contains('on'); close();
      if (was) return;
      const nw = newOf(b.textContent), g = lesson.gloss[b.dataset.w], p = b.closest('.fl');
      if (!nw && !g) return;
      // 新词：整条词条（Bis später! 两个词一起亮）；旧词：只给这一个词的意思
      const same = nw ? [...body.querySelectorAll('.hf-w')].filter(x => newOf(x.textContent) === nw && x.closest('.fl') === p) : [b];
      same.forEach(x => x.classList.add('on', 'md-hl', nw ? hlClass(nw.de) : 'word'));
      p.insertAdjacentHTML('afterend', `<div class="md-gloss hf-gloss" style="--x:${Math.max(18, Math.min(b.offsetLeft + b.offsetWidth / 2 - 7, p.offsetWidth - 40))}px"><div><p class="lm">${nw ? artDe(nw.de) : esc(b.textContent)}</p><p class="mn">${esc(nw ? nw.zh : g)}</p></div>${key('a-spk', { cls: 's', act: 'gl', aria: '听', r: 4 })}</div>`);
      hydrate(body);
      say = nw ? () => playWord(nw.de) : () => playLine(rd.lines[+p.dataset.l]);
    },
    gl: () => say?.(),
  });
  foot('回答问题', next);
};

/* ---------- 第 0 课：字母表 / 一组读音 / 门铃名牌 ---------- */
const head = (s, all) => `<div class="hf-ph"><h2 class="hf-gname">${esc(s.title)}</h2>${all ? key('a-spk', { label: '播放', act: 'all', r: -4 }) : ''}</div><p class="md-rule">${esc(s.cue)}</p>`;

function letterTable({ step, body }) {
  const s = step.stop;
  body.innerHTML = `${head(s, true)}
    <div class="md-abc hf-abc">${s.letters.map((x, i) => `<button type="button" class="lt ${s.hard?.includes(x.l) ? 'dif' : ''}" data-act="lt" data-i="${i}"><b>${x.l}</b>${/Umlaut/.test(x.name) ? '' : `<span>${esc(x.name)}</span>`}</button>`).join('')}</div>`;
  const cells = [...body.querySelectorAll('.lt')];
  let run = 0;
  const light = i => cells.forEach((c, k) => c.classList.toggle('on', k === i));
  const one = async i => { light(i); const ok = await playWord(s.letters[i].say); if (ok) light(-1); return ok; };
  acts(body, {
    lt: b => { run++; one(+b.dataset.i); },
    all: async () => { const mine = ++run; for (let i = 0; i < s.letters.length; i++) { if (mine !== run || !await one(i)) return; } },
  });
}

/* 拼读小抄（设计系统 CribSheet / ReadFirst；原型 lab/ds-explore/round23/s-sounds.html）：一张贴了纸胶带的纸，一行一个读音，点一行听那个词。 */
const sound = w => esc(entry(w).lemma).replace(/\[(.+?)\]/g, '<b>$1</b>');
export const mouth = id => `<div class="md-mouth"><svg viewBox="0 0 240 180"><use href="#${id}"/></svg></div>`;
export function cribHtml(s) {
  return `<div class="md-crib hf-crib"><span class="md-tape"></span><h2>${esc(s.title).replace(/ · /g, ' <i>·</i> ')}</h2>
    ${s.rows.map((r, i) => `<button type="button" class="r ${r.gap ? 'gap' : ''}" data-act="crib" data-i="${i}"><span class="s">${esc(r.s)}</span><span class="w">${sound(r.w)}<small>${esc(r.zh)}</small></span>${key('a-spk', { cls: 's', r: i % 2 ? 4 : -3 }).replace('<button', '<span').replace('</button>', '</span>')}</button>`).join('')}</div>`;
}
/** 点一行：念这个词，在这一行下面展开口型图 + 一句说明（没有图的行只出说明）；一次只开一行，再点收起。 */
export function bindCrib(root, s) {
  root.addEventListener('click', e => {
    const r = e.target.closest('[data-act=crib]'); if (!r) return;
    const was = r.classList.contains('on'), row = s.rows[+r.dataset.i];
    root.querySelectorAll('.md-crib .open').forEach(x => x.remove());
    root.querySelectorAll('.md-crib .r.on').forEach(x => x.classList.remove('on'));
    if (was) return;
    r.classList.add('on');
    r.insertAdjacentHTML('afterend', `<div class="open ${row.pic ? '' : 'txt'}">${row.pic ? mouth(row.pic) : ''}<p class="c">${esc(row.c)}</p></div>`);
    playWord(plainWord(row.w));
    r.nextElementSibling.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });
}
function cribSheet({ step, body }) {
  body.innerHTML = `<p class="hf-task">点一下听，跟着读</p>${cribHtml(step.stop)}`;
  bindCrib(body, step.stop);
}
/* 你先读，再听原声：一个词大字居中，不判对错；听过原声才出中文、才能继续 */
RENDER.try = ({ step, body, foot, next }) => {
  const t = step.item, e = entry(t.w);
  body.innerHTML = `<p class="hf-task">${esc(t.prompt || '先自己读出来，再听原声')}</p>
    <div class="md-try hf-try"><p class="big">${e.art ? `<em class="md-art ${e.art}">${e.art}</em>` : ''}${sound(t.w)}</p><p class="mn"></p>${key('a-spk', { label: '听原声', act: 'hear', r: -4 })}</div>`;
  const mn = body.querySelector('.mn');
  acts(body, { hear: () => { mn.textContent = t.zh; mn.classList.add('in'); sfx('tap'); play(t.voice || 'Lena', t.say || plainWord(t.w)); foot('继续', next, { arrow: true }); } });
  foot('继续', next, { arrow: true, off: true });
};

function doorbell({ step, body }) {
  const s = step.stop;
  body.innerHTML = `<p class="hf-task">先读出来，再按门铃听</p>
    <div class="md-door hf-door"><div class="grill"></div>
      ${s.blind.map((b, i) => `<div class="bl"><div class="win"><p class="nm">${artDe(b.de)}</p></div>${key('a-bell', { act: 'bell', aria: '按门铃听', r: [-3, 2, -2, 3][i % 4] })}<p class="zh" hidden>${esc(b.zh)}</p></div>`).join('')}</div>`;
  const rows = [...body.querySelectorAll('.bl')];
  acts(body, { bell: b => { const i = rows.indexOf(b.closest('.bl')), it = s.blind[i]; rows[i].querySelector('.zh').hidden = false; sfx('tap'); playWord(it.say || it.de); } });
}
RENDER.stop = ctx => {
  const s = ctx.step.stop;
  (s.letters ? letterTable : s.rows ? cribSheet : doorbell)(ctx);
  ctx.foot('继续', ctx.next, { arrow: true });
};

/* ---------- 单元总表：这个单元零散学到的变位收成一整张 ---------- */
RENDER.unitTable = ({ unit, body, foot, next }) => {
  // 行头一样的几张表并成一张（sein + kommen 都按人称排）；行头不同的（按性排的 mein、按人称排的 haben）各画各的
  const groups = [];
  for (const t of unit.tables) {
    const id = JSON.stringify([t.labels || null, t.rows.map(r => r[0])]), g = groups.find(x => x.id === id);
    if (g) g.tables.push(t); else groups.push({ id, tables: [t] });
  }
  // 哪几行是这个单元的课文里没点亮过、在总表里第一次见的（课里的表不按人称排时，总表自己写 fresh；分成几张表时写在各张表上）
  const seen = new Set();
  STORY_LESSONS.filter(l => l.unit === unit.unit).forEach(l => (l.cards || []).forEach(c => (c.on || []).forEach(i => seen.add(i))));
  const rowsOf = [];
  const draw = ({ tables }) => {
    const heads = tables.flatMap(t => t.head.slice(1)), rows = tables[0].rows.map((r, i) => [r[0], ...tables.flatMap(t => t.rows[i].slice(1))]);
    const labels = tables[0].labels, fresh = tables[0].fresh || unit.fresh; // 冠词表：行名是阳性 / 阴性 / 中性，一格是“冠词 + 名词”，冠词按这一行的性上色
    const cell = (v, h, i) => { if (labels) { const [a, ...rest] = v.split(' '); return `<span class="md-hl ${['der', 'die', 'das'][i] || 'word'}">${esc(a)}</span> ${esc(rest.join(' '))}`; } const stem = h.endsWith('en') && h !== 'sein' ? h.slice(0, -2) : ''; return stem && v.startsWith(stem) ? `${esc(stem)}<span class="md-hl word">${esc(v.slice(stem.length))}</span>` : esc(v); };
    rowsOf.push(...rows);
    return `<div class="md-unit hf-unit" style="--cols:${heads.map((h, c) => `${Math.max(h.length, ...rows.map(r => r[c + 1].length))}fr`).join(' ')}">
      <div class="h"><span></span><span></span>${heads.map(h => `<span>${esc(h)}</span>`).join('')}<span></span></div>
      ${rows.map((r, i) => `<div class="r">${(fresh ? !fresh.includes(i) : seen.has(i)) ? '<span></span>' : '<span class="tag">新</span>'}<span class="p">${esc(labels?.[i] ?? r[0])}</span>${r.slice(1).map((v, c) => `<span>${cell(v, heads[c], i)}</span>`).join('')}${key('a-spk', { cls: 's', act: 'row', aria: '听这一行', r: i % 2 ? 3 : -4 })}</div>`).join('')}</div>`;
  };
  body.innerHTML = `<h2 class="hf-gname sm">${unit.tables.flatMap(t => t.head.slice(1)).map(esc).join(' · ')}</h2><p class="md-rule">${esc(unit.rule || '')}</p>
    ${groups.map(draw).join('')}
    <div class="md-note hf-newrows" ${unit.newRows.length ? '' : 'hidden'}><span class="md-tape"></span>${unit.newRows.map((r, i) => `<button type="button" data-act="nr" data-i="${i}"><b>${esc(r.de)}</b><small>${esc(r.zh)}</small></button>`).join('')}</div>`;
  let run = 0;
  acts(body, {
    row: async b => { const mine = ++run, r = rowsOf[[...body.querySelectorAll('[data-act=row]')].indexOf(b)]; for (let c = 1; c < r.length; c++) { if (mine !== run || !await playWord(rowSay(r, c))) return; } },
    nr: b => { run++; playWord(unit.newRows[+b.dataset.i].de); },
  });
  foot('继续', next, { arrow: true });
};

/* ---------- 小测：没见过的听力 + 开口回应 → 结果 ---------- */
RENDER.quizListen = ctx => listenUI(ctx, { lesson: { lines: ctx.unit.quiz.listen.lines }, head: '<p class="hf-task">听一段新对话，再回答问题</p>' });
EX.heardChoice = ctx => {
  const lines = ctx.unit.quiz.listen.lines;
  choiceUI(ctx, {
    ex: ctx.step.ex, replay: () => replayLines(lines, ctx.step.ex.from),
    head: `<p class="hf-task">听完回答：</p><p class="hf-qq">${esc(ctx.step.ex.prompt)}</p>`,
    after: `<p class="hf-again">${key('a-spk', { cls: 's', act: 'replay', label: '再听一遍', r: -4 })}</p>`,
  });
};

RENDER.quizResult = ({ unit, body, foot, next, results, steps, redo, flags }) => {
  const [t1, t2] = unit.title.split(' · '), out = quizOutcome(unit, steps, results);
  const say = t => t.replace(/L – I – N/, 'Ell, Ih, Enn');
  body.innerHTML = `<div class="hf-rh q"><div><h2>${esc(t1)}</h2><p>${esc(t2 || '')}</p></div>${seal(unit.unit, 'hf-bigseal q')}</div>
    <div class="md-can hf-res"><h3>现在你能</h3>${out.map((o, i) => `<div class="i ${o.failed.length ? 'not' : ''}">${o.failed.length ? '<span></span>' : tick()}
      <div><p class="c">${esc(o.text)}</p>${o.model ? `<p class="g">${q(esc(o.model))}</p>` : ''}${o.failed.length ? `<button type="button" class="md-paper md-redo" data-act="redo" data-i="${i}">再练一次</button>` : ''}</div>
      ${o.model ? key('a-spk', { cls: 's', act: 'say', aria: '听', r: i % 2 ? 3 : -4 }) : '<span></span>'}</div>`).join('')}</div>`;
  const rowsEl = [...body.querySelectorAll('.i')];
  acts(body, {
    say: b => play('Lin', say(out[rowsEl.indexOf(b.closest('.i'))].model)),
    redo: b => redo(out[+b.dataset.i].failed),
  });
  if (!flags.seen) { flags.seen = true; sfx('stamp'); }
  foot('完成', next);
};

/* ---------- 带字幕听全文（2026-11-14：第一遍不考；作者选的 B 字幕版，原型 lab/ds-explore/round23/s-listen.html） ---------- */
// 屏幕上只留当前这一句（大字 + 水彩）和上一句（淡）。中文翻译由右上角的小开关控制，记住上次的选择。
const ZH_KEY = 'md.heft.zh';
const zhOn = () => { try { return localStorage.getItem(ZH_KEY) !== '0'; } catch { return true; } };
RENDER.watch = async ({ lesson, body, foot, next, flags }) => {
  const lines = lesson.lines, speakers = [...new Set(lines.map(l => l.who))];
  const durs = await Promise.all(lines.map(l => duration(l.who, sayOf(l))));
  let zh = zhOn();
  body.classList.toggle('nozh', !zh);
  body.innerHTML = `<div class="sx-head"><p class="hf-task">听一遍</p>
      <button type="button" class="md-paper sx-zh ${zh ? 'on' : ''}" aria-pressed="${zh}" data-act="zh"><span class="bx"><svg viewBox="0 0 26 24"><path d="M3 13.5c2.4 1.6 4.4 3.8 6 6.5C13 12 17.6 6.6 23.5 3" fill="none" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></span>中文</button></div>
    <div class="sx-cast">${speakers.map(w => `<div class="c" data-who="${w}">${avatar(w)}<span>${NAME[w]}</span><b style="background:${TL_COLOR[w]}"></b></div>`).join('')}</div>
    <div class="sx-sub" aria-live="polite"><div class="prev"></div><div class="cur" hidden></div></div>
    <div class="sx-ctl">${timelineHtml(lines, durs, TL_COLOR)}${controlsHtml()}</div>`;
  const $ = sel => body.querySelector(sel);
  const cast = [...body.querySelectorAll('.sx-cast .c')], toggle = $('[data-act=toggle]'), prevEl = $('.sx-sub .prev'), curEl = $('.sx-sub .cur');
  let shown = -2;
  function showLine(i, playing) {
    cast.forEach(c => c.classList.toggle('on', playing && i >= 0 && i < lines.length && c.dataset.who === lines[i].who));
    if (i === shown) return;
    shown = i;
    const p = lines[i - 1], c = lines[i];
    prevEl.innerHTML = p ? `<p>${q(esc(p.de))}</p><p class="md-zh">${esc(p.zh)}</p>` : '';
    curEl.hidden = !c;
    if (c) { curEl.classList.remove('in'); void curEl.offsetWidth; curEl.classList.add('in'); curEl.innerHTML = `<span class="md-name">${NAME[c.who]}</span><p class="md-de">${q(esc(c.de))}</p><p class="md-zh">${esc(c.zh)}</p>`; }
    // 长句子：字小一号；还放不下就先不显示上一句，别压到进度条上
    const sub = curEl.parentNode;
    curEl.classList.toggle('long', !!c && c.de.length > 44); sub.classList.remove('tight');
    if (c && curEl.getBoundingClientRect().bottom > sub.getBoundingClientRect().bottom + 1) sub.classList.add('tight');
  }
  const p = player({
    body, lines, durs, gap: 260, // 两句之间留一口气
    onToggle: on => setToggle(toggle, on),
    onLine: (i, playing) => { if (i < 0) cast.forEach(c => c.classList.remove('on')); else showLine(i, playing); },
    onEnd: () => { flags.heard = true; foot('继续', next, { arrow: true }); },
  });
  acts(body, {
    ...p,
    zh: b => { zh = !zh; b.classList.toggle('on', zh); b.setAttribute('aria-pressed', zh); body.classList.toggle('nozh', !zh); try { localStorage.setItem(ZH_KEY, zh ? '1' : '0'); } catch { /* 记不住就算了 */ } },
  });
  foot('继续', next, { arrow: true, off: !flags.heard });
};

// 第 0 课的小站、隔天复习、单元总表与小测。约定和 screens.js 一样；对照原型：
// 复习卡 lab/ds-explore/round13/i-grammatik.html · 泛读/字母表/读音组/门铃 round16/l-chosen.html · 总表与小测 round15/k-chosen.html
import { STORY_LESSONS, rowSay, plainWord } from '../../data/story-lessons.js';
import { RENDER, EX, esc, lower, row, acts, listenUI, hlClass, TL_COLOR, mark, setToggle, replayLines, artDe, lemmaHtml, picFor, nounOnce } from './screens.js';
import { Mouth, hasMouth } from './mouth.js';
import { choiceUI, matchUI, keysRow, red, INPUT } from './play.js';
import { chatRead } from './chat.js';
import { feel, fx, wait, ring, under, strike, bigTick, burst, flyFrom, hop, shake, fit, calm, EASE, T } from './feel.js';
import { player, timelineHtml, controlsHtml } from './player.js';
import { key, q, tick, seal, hydrate, picOf, avatar, NAME } from './art.js';
import { play, playLine, playWord, sfx, duration, sayOf } from './audio.js';
import { pieces, entry, clozeAt, quizOutcome, reviewOptions, correct, tableGroups } from './flow.js';

/* ---------- 复习：先答一题（四级题型），再翻到完整的词卡：贴纸、词性、复数或变位、课文原句、搭配、例句 ---------- */
let vocabById = null;
// 词库 17 万字，用到复习卡时才取；取不到就只少了复数和变位，卡照常出
const vocabOf = async id => { try { vocabById ||= Object.fromEntries((await import('../../data/vocab.js')).VOCAB.map(v => [v.id, v])); } catch { vocabById = {}; } return vocabById[id] || null; }; // 词没连到词库也要先取：干扰项要靠它标词性，少标了就露答案
const POS = { 'v.': '动词', 'adj.': '形容词', 'adv.': '副词', 'prep.': '介词', 'konj.': '连词', 'pron.': '代词', 'num.': '数词', 'interj.': '感叹词', phrase: '短语' };
/** 词性。词库没加载时只认得名词和课里自带词性的词。 */
const posOf = w => entry(w.de).art || w.art ? 'n.' : vocabById?.[w.id]?.pos || w.pos || 'phrase';
const posName = w => posOf(w) === 'n.' ? '名词' : POS[posOf(w)] || '';
const GENUS = { der: '阳性', die: '阴性', das: '中性' };
/**
 * 完整词卡（复习时翻过来看的、手帐页单词签里点开的，是同一张）：词 → 贴纸 + 词性 + 义项 → 复数 / 变位 → 课文原句 → 搭配 → 例句。
 * 喇叭的 data-act：word 读词，say 读课文原句，ex 读搭配和例句。mine：刚才答错的那个词 / 打错的字（写好的 HTML）。
 */
export async function wordBack(lesson, word, { ok = null, mine = '' } = {}) {
  const line = lesson.lines[word.line], e = entry(word.de), v = await vocabOf(word.id), more = word.more || {}, pic = picFor(lesson, word), senses = word.senses || null, used = new Set((senses || []).map(s => s.ex[0]));
  const pl = word.pl || v?.pl, stem = e.lemma.replace(/e?n$/, '');
  const spk = (act, i = 0, say = '') => key('a-spk', { cls: 's', act, aria: '听', r: i % 2 ? 4 : -3 }).replace('<button', say ? `<button data-say="${esc(say)}"` : '<button');
  const list = items => (items || []).filter(x => !used.has(x[0])).map(([de, zh], i) => `<div class="ex"><p>${esc(de)}<small>${esc(zh)}</small></p>${spk('ex', i, de)}</div>`).join('');
  const col = list(more.col), ex = list(more.ex);
  return `<article class="kk back">${ok === true ? bigTick('oncard') : ''}<i class="md-tape"></i>${mine ? `<p class="mine">${mine}</p>` : ''}
    <div class="hd"><p class="lm"><span class="t">${lemmaHtml(word.de)}</span>${spk('word', 1)}</p>
      <div class="inf ${pic ? '' : 'nop'}">${pic ? `<div class="pc">${pic}</div>` : ''}<div><p class="pos">${posName(word)}${e.art ? ` · ${GENUS[e.art]}` : ''}</p>
        ${senses ? `<ol class="ss short">${senses.map((s, i) => `<li><i>${i + 1}</i>${esc(s.zh)}</li>`).join('')}</ol>` : `<p class="mn">${esc(word.zh)}</p>`}
        ${pl && e.art ? `<p class="pl">复数 <em class="md-art pl">die</em> <b>${esc(pl)}</b></p>` : ''}</div></div>
      ${!e.art && v?.forms?.ich ? `<div class="cj">${[['ich', v.forms.ich], ['du', v.forms.du], ['er / sie', v.forms.er]].filter(x => x[1]).map(([p, f]) => `<div><span>${p}</span><b>${f.startsWith(stem) ? `${esc(stem)}<i>${esc(f.slice(stem.length))}</i>` : esc(f)}</b></div>`).join('')}</div>` : ''}</div>
    ${senses ? `<section>${senses.map((s, i) => `<div class="ex sn"><i>${i + 1}</i><p>${esc(s.ex[0])}<small>${esc(s.ex[1])}</small></p>${spk('ex', i, s.ex[0])}</div>`).join('')}</section>` : ''}
    <section><h4>第 ${lesson.n} 课 · ${esc(lesson.title)}</h4>${row(line, { html: mark(line.de, word.form, e.art || 'word') })}</section>
    ${col ? `<section><h4>搭配</h4>${col}</section>` : ''}${ex ? `<section><h4>例句</h4>${ex}</section>` : ''}</article>`;
}
export const wordActs = (lesson, word) => ({ word: () => playWord(word.de), say: () => playLine(lesson.lines[word.line]), ex: b => playWord(b.dataset.say) });
const ASKS = { mean: '选意思', hear: '听录音，选意思', pic: '这是哪个词？', gap: '空里填哪个词？', art: '选冠词', type: '打出空着的词' };
/* 题面是一张索引卡，答完整张翻过来就是完整词卡；一道题只多点一次「继续」 */
RENDER.rvCard = async ctx => {
  const { step, body, foot, footHtml, footEl, next, result, skin, bump, cleanup } = ctx, { lesson, word, kind } = step, line = lesson.lines[word.line], e = entry(word.de), g = clozeAt(line.de, word.form);
  await vocabOf(word.id); if (!body.isConnected) return;
  let over = false, left = false; cleanup(() => { left = true; });
  const say = () => playWord(word.de), pic = picFor(lesson, word), blank = html => `<div class="ask side">${avatar(line.who)}<div class="cb"><p class="cz">${q(`${esc(line.de.slice(0, g.at))}${html}${esc(line.de.slice(g.at + g.len))}`)}</p><p class="md-zh">${esc(line.zh)}</p></div></div>`;
  skin(kind === 'type' ? 'rv ty' : 'rv');
  // 翻过来
  async function turn(o) {
    const back = await wordBack(lesson, word, o), f = body.querySelector('.kk.front'); if (left || !f) return;
    body.querySelector('.ops')?.classList.add('gone'); footEl.classList.add('gone'); fx('flip');
    if (!calm()) await f.animate({ transform: ['perspective(1100px) rotateY(0)', 'perspective(1100px) rotateY(88deg)'] }, { duration: T.flipOut, easing: EASE.in, fill: 'forwards' }).finished.catch(() => {});
    if (left) return;
    body.innerHTML = `<div class="flipbox">${back}</div>`; hydrate(body); body.scrollTop = 0; fit(body.querySelector('.kk .lm .t'), 24);
    footEl.classList.remove('gone'); foot('继续', next, { arrow: true });
    if (!calm()) body.querySelector('.kk').animate({ transform: ['perspective(1100px) rotateY(-88deg)', 'perspective(1100px) rotateY(0)'] }, { duration: T.flipIn, easing: EASE.out });
    playLine(line);
  }
  const giveUp = () => { if (over) return; over = true; result(false); fx('tap'); turn({ ok: null }); };
  acts(body, wordActs(lesson, word));

  if (kind === 'type') {
    const want = line.de.slice(g.at, g.at + g.len);
    body.innerHTML = `<div class="tline"><p class="task">${ASKS.type}</p><button type="button" class="md-more see"><u>看答案</u></button></div><div class="flipbox"><article class="kk front"><i class="md-tape"></i>${blank(`<span class="gapin" style="--w:${Math.max(3, g.len) + 1}ch"><input ${INPUT} enterkeyhint="done" aria-label="空着的词"></span>`)}<p class="mz">${esc(word.zh)}</p></article></div>`;
    hydrate(body);
    const input = body.querySelector('input');
    const check = async () => {
      if (over) return; if (!input.value.trim()) return input.focus();
      over = true;
      const r = correct(input.value.trim(), want), ok = r.ok ? true : r.items.every(o => o.t === 'ok' || o.t === 'fix') ? 'fuzzy' : false, box = body.querySelector('.gapin');
      input.disabled = true; input.blur(); result(ok);
      if (ok === true) { feel('ok'); hop(box); under(box); bump(); await wait(640); turn({ ok: true }); }
      else { feel('no'); shake(box); strike(box); await wait(620); turn({ ok: false, mine: red(r) }); }
    };
    input.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); check(); } });
    keysRow({ footHtml }, () => input, check); body.querySelector('.see').onclick = giveUp;
    return;
  }

  const { options, answer, words } = reviewOptions(kind, lesson, word, step.pool || [], posOf, step.seed), wide = kind === 'mean' || kind === 'hear';
  const front = kind === 'mean' ? `<p class="big"><span class="t">${lemmaHtml(word.de)}</span></p>${key('a-spk', { act: 'word', aria: '听', r: 4 })}`
    : kind === 'hear' ? `<div class="ears">${key('a-spk', { cls: 'xl', label: '播放', act: 'word', r: -5 })}</div>`
    : kind === 'pic' ? `<div class="pc xl">${pic}</div>`
    : kind === 'art' ? `${pic ? `<div class="pc xl">${pic}</div>` : ''}<p class="big sm"><span class="gap fillme"></span> ${esc(e.lemma)}</p><p class="mz">${esc(word.zh)}</p>`
    : blank('<span class="gap fillme"></span>');
  const longest = Math.max(...options.map(o => o.length));
  body.innerHTML = `<p class="task">${ASKS[kind]}</p><div class="flipbox"><article class="kk front"><i class="md-tape"></i>${front}</article></div>
    <div class="ops ${kind === 'art' ? 'c3' : (kind === 'gap' && longest > 11) || longest > 15 ? 'c1' : 'c2'}">${options.map((o, i) => `<button type="button" class="md-paper op ${kind === 'art' ? `art ${o}` : ''}" data-act="pick" data-i="${i}" data-t="${esc(o)}">${wide ? `<small>${posName(words[i])}</small>` : ''}<span>${kind === 'pic' ? artDe(o) : esc(o)}</span></button>`).join('')}</div>`;
  hydrate(body); fit(body.querySelector('.big .t'), 22);
  const btns = [...body.querySelectorAll('.op')];
  acts(body, {
    pick: async b => {
      if (over) return; over = true;
      const i = +b.dataset.i, ok = i === answer, good = btns[answer], gap = body.querySelector('.fillme');
      btns.forEach(x => { x.disabled = true; }); footEl.querySelectorAll('button').forEach(x => { x.disabled = true; }); result(ok);
      if (gap) { gap.innerHTML = `<span>${esc(kind === 'gap' ? line.de.slice(g.at, g.at + g.len) : options[answer])}</span>`; gap.classList.add('in', ...(kind === 'art' ? [options[answer]] : [])); flyFrom(gap.firstChild, good.getBoundingClientRect()); }
      if (ok) { feel('ok'); hop(b); ring(b); burst(b); b.classList.add('won'); bump(); await wait(640); }
      else { feel('no'); shake(b); strike(b); b.classList.add('lost'); await wait(320); ring(good); good.classList.add('won'); await wait(780); }
      turn({ ok, mine: ok ? '' : `<s>${esc(options[i])}</s>` });
    },
  });
  footHtml('<button type="button" class="md-more see"><u>看答案</u></button>').querySelector('.see').onclick = giveUp;
  if (wide) say();
};

/* ---------- 词包词：5 个一组，连线或听音点意思 ---------- */
RENDER.rvPack = ctx => {
  const { step, body, foot, next, result } = ctx, items = step.group.items;
  if (step.kind === 'match') return matchUI(ctx, { pairs: items });
  const order = items.map((_, i) => i).sort((a, b) => (items[a].de.length * 7 + a * 3) % 5 - (items[b].de.length * 7 + b * 3) % 5), tiles = [...items.keys()].sort((a, b) => items[a].zh.localeCompare(items[b].zh));
  body.innerHTML = `<p class="hf-task">听到哪个，点哪个</p><div class="mat"><div class="ears">${key('a-spk', { cls: 'l', label: '播放', act: 'say', r: -5 })}</div></div>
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
RENDER.rvRead = ctx => {
  const { step, body, foot, next } = ctx, { lesson } = step, rd = lesson.reading;
  if (rd.chat) return chatRead(ctx); // 群聊样子在 chat.js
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

/* ---------- 手帐里的拼读小抄 ---------- */
/* 拼读小抄（设计系统 CribSheet / ReadFirst；原型 lab/ds-explore/round23/s-sounds.html）：一张贴了纸胶带的纸，一行一个读音，点一行听那个词。 */
const sound = w => esc(entry(w).lemma).replace(/\[(.+?)\]/g, '<b>$1</b>');
export function cribHtml(s) {
  return `<div class="md-crib hf-crib"><span class="md-tape"></span><h2>${esc(s.title).replace(/ · /g, ' <i>·</i> ')}</h2>
    ${s.rows.map((r, i) => `<button type="button" class="r ${r.gap ? 'gap' : ''}" data-act="crib" data-i="${i}"><span class="s">${esc(r.s)}</span><span class="w">${sound(r.w)}<small>${esc(r.zh)}</small></span>${key('a-spk', { cls: 's', r: i % 2 ? 4 : -3 }).replace('<button', '<span').replace('</button>', '</span>')}</button>`).join('')}</div>`;
}
/** 点一行：念这个词，在这一行下面展开会动的口型 + 一句说明（词尾 -b -d -g 只出说明）；一次只开一行，再点收起。 */
export function bindCrib(root, s) {
  root.addEventListener('click', e => {
    const r = e.target.closest('[data-act=crib]'); if (!r) return;
    const was = r.classList.contains('on'), row = s.rows[+r.dataset.i];
    root.querySelectorAll('.md-crib .open').forEach(x => x.remove());
    root.querySelectorAll('.md-crib .r.on').forEach(x => x.classList.remove('on'));
    if (was) return;
    r.classList.add('on');
    const m = hasMouth(row.mouth);
    r.insertAdjacentHTML('afterend', `<div class="open ${m ? '' : 'txt'}">${m ? '<div class="mo"></div>' : ''}<p class="c">${esc(row.c)}</p></div>`);
    if (m) new Mouth(r.nextElementSibling.querySelector('.mo'), row.mouth).go({ z: row.mouth === 'S' && !row.s ? 0 : 1 });
    playWord(plainWord(row.w));
    r.nextElementSibling.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });
}
/* ---------- 单元总表：这个单元零散学到的变位收成一整张 ---------- */
RENDER.unitTable = ({ unit, step, body, foot, next }) => {
  const groups = tableGroups(unit), g = step.g || 0, last = g === groups.length - 1;
  // 上面那段话有几句、表就有几张的，一张表配一句
  const said = (unit.rule || '').split(/(?<=。)/).filter(Boolean), rule = groups.length > 1 && said.length === groups.length ? said[g] : g ? '' : unit.rule || '';
  // 哪几行是这个单元的课文里没点亮过、在总表里第一次见的（课里的表不按人称排时，总表自己写 fresh；分成几张表时写在各张表上）
  const seen = new Set();
  STORY_LESSONS.filter(l => l.unit === unit.unit).forEach(l => (l.cards || []).forEach(c => (c.on || []).forEach(i => seen.add(i))));
  const rowsOf = [];
  const draw = ({ tables }) => {
    const heads = tables.flatMap(t => t.head.slice(1)), rows = tables[0].rows.map((r, i) => [r[0], ...tables.flatMap(t => t.rows[i].slice(1))]);
    const labels = tables[0].labels, fresh = tables[0].fresh || unit.fresh; // 冠词表：行名是阳性 / 阴性 / 中性，一格是“冠词 + 名词”，冠词按这一行的性上色
    const once = tables.length && nounOnce({ labels, rows });
    const cell = (v, h, i, c) => { if (once) { const w = once[i].cells[c]; return `<span class="md-hl ${['der', 'die', 'das'][i] || 'word'}">${esc(w)}</span>`; } if (labels) { const [a, ...rest] = v.split(' '); return `<span class="md-hl ${['der', 'die', 'das'][i] || 'word'}">${esc(a)}</span> ${esc(rest.join(' '))}`; } const stem = h.endsWith('en') && h !== 'sein' ? h.slice(0, -2) : ''; return stem && v.startsWith(stem) ? `${esc(stem)}<span class="md-hl word">${esc(v.slice(stem.length))}</span>` : esc(v); };
    rowsOf.push(...rows);
    return `<div class="md-unit hf-unit ${once ? 'one' : ''}" style="${once ? `--lab:${Math.max(...once.map(x => x.noun.length)) * 10 + 8}px;` : ''}--cols:${heads.map((h, c) => `${Math.max(h.length, ...rows.map(r => r[c + 1].length))}fr`).join(' ')}">
      <div class="h"><span></span><span></span>${heads.map(h => `<span>${esc(h)}</span>`).join('')}<span></span></div>
      ${rows.map((r, i) => `<div class="r">${(fresh ? !fresh.includes(i) : seen.has(i)) ? '<span></span>' : '<span class="tag">新</span>'}<span class="p ${once ? 'n' : ''}">${once ? `<b>${esc(once[i].noun)}</b><small>${esc(labels[i])}</small>` : esc(labels?.[i] ?? r[0])}</span>${r.slice(1).map((v, c) => `<span>${cell(v, heads[c], i, c)}</span>`).join('')}${key('a-spk', { cls: 's', act: 'row', aria: '听这一行', r: i % 2 ? 3 : -4 })}</div>`).join('')}</div>`;
  };
  body.innerHTML = `<h2 class="hf-gname sm">${groups[g].tables.flatMap(t => t.head.slice(1)).map(esc).join(' · ')}</h2>${rule ? `<p class="md-rule">${esc(rule)}</p>` : ''}
    ${draw(groups[g])}
    <div class="md-note hf-newrows" ${last && unit.newRows.length ? '' : 'hidden'}><span class="md-tape"></span>${unit.newRows.map((r, i) => `<button type="button" data-act="nr" data-i="${i}"><b>${esc(r.de)}</b><small>${esc(r.zh)}</small></button>`).join('')}</div>`;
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
    head: `<div class="tline"><p class="task">听完回答</p>${key('a-spk', { cls: 'hp', act: 'replay', label: '再听一遍', r: -4 })}</div>`, mat: `<p class="qq">${esc(ctx.step.ex.prompt)}</p>`,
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

// 做题的样子（设计第 34 轮，原型 lab/ds-explore/round34）：选择、配对、打字、开口。
// 四种题同一套反馈：答案上只留小记号（红笔圈 / 划），大红勾和正确的句子固定出现在底部升起来的批改条里（ctx.slip）。
import { WORD_VOICE } from '../../data/story-lessons.js';
import { esc, shuffle, acts, artDe, mark, lower, replayLines } from './screens.js';
import { avatar, key, q, hydrate, ico } from './art.js';
import { play, playLine, playWord, playUrl, stop, hasClip } from './audio.js';
import { canRecord, record, score, whyFailed } from './speech.js';
import { correct, pieces, sameText } from './flow.js';
import { calm, wait, feel, fx, ring, under, strike, bigTick, burst, flyFrom, hop, shake, EASE, T } from './feel.js';

/**
 * 批改条：从按钮后面升上来的一张纸条。答对 = 大红勾 + 一个学过的德语词；答错 = 划掉的 → 对的 + 一句原因。
 * de 是写好的 HTML（正确的整句），say() 念那一句。
 */
export function showSlip({ page, footEl, foot, bump }, { ok, de = '', zh = '', say = null, bad = '', good = '', why = '', go }) {
  const words = ['Richtig!', 'Gut!', 'Sehr gut!'];
  foot('继续', go, { arrow: true });
  footEl.insertAdjacentHTML('afterbegin', `<div class="slip ${ok ? 'ok' : 'no'}" role="status"><i class="sheet"></i><div class="in">
    ${ok ? `<p class="hd">${bigTick('big')}<b>${words[Math.floor(Math.random() * 3)]}</b></p>` : good ? `<p class="fx">${bad ? `<s>${esc(bad)}</s><span class="ar">${ico('arrow')}</span>` : ''}<b>${esc(good)}</b></p>` : ''}
    ${why ? `<p class="why">${esc(why)}</p>` : ''}
    ${de ? `<div class="sen"><div><p class="de">${de}</p>${zh ? `<p class="md-zh">${esc(zh)}</p>` : ''}</div>${say ? key('a-spk', { cls: 's', aria: '听', r: -4, act: 'slip' }) : ''}</div>` : ''}</div></div>`);
  const s = footEl.firstChild; hydrate(s);
  s.addEventListener('click', e => { if (e.target.closest('[data-act=slip]')) say(); });
  if (!calm()) s.animate({ transform: ['translateY(100%)', 'translateY(0)'] }, { duration: T.slip, easing: 'cubic-bezier(.3,1.25,.5,1)', delay: 120, fill: 'backwards' });
  requestAnimationFrame(() => page.querySelector('.keep')?.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' }));
  if (say) setTimeout(() => { if (s.isConnected) say(); }, calm() ? 200 : 620);
  if (ok) bump?.();
}

/** 念一句能念的：课文里有这一句就用那个角色的录音，没有就用念单词的声音，都没有就不念（返回 null）。 */
async function voiceOf(lines, text) {
  const l = (lines || []).find(x => x.de === text) || (lines || []).find(x => x.de.includes(text));
  if (l) return { say: () => playLine(l), zh: l.de === text ? l.zh : '', line: l };
  return await hasClip(WORD_VOICE, text) ? { say: () => playWord(text), zh: '' } : { say: null, zh: '' };
}
/** 批改条里放哪一句：填空放整句，听力放听到的那几句，听音题放那条录音。 */
async function proof({ step, lesson, unit }, ex) {
  const lines = step.type === 'ex' && ex.type === 'heardChoice' ? unit.quiz.listen.lines : lesson?.lines;
  if (ex.from) {
    const all = ex.from.map(i => lines[i]), show = all.map(l => l.de).join(' ').length <= 64 ? all : all.slice(0, 1);
    return { de: esc(show.map(l => l.de).join(' ')), zh: show.map(l => l.zh).join(''), say: () => replayLines(lines, show === all ? ex.from : ex.from.slice(0, 1)) };
  }
  const right = ex.options[ex.answer];
  if (ex.prompt.includes('___')) { const full = ex.prompt.replace('___', right), v = await voiceOf(lines, full); return { de: mark(full, right, 'word'), zh: v.zh, say: v.say }; }
  if (ex.type === 'listenChoice') return { de: esc(ex.audioText), say: () => play(ex.voice, ex.say || ex.audioText) };
  return {};
}

/** 选项的三种动作：对 = 跳一下、红笔圈、弹出短线；错 = 抖、划掉，再圈出对的。fill：把词填进句子里的空。 */
async function judge(btns, sel, good, ok, { gap = null, bump }) {
  btns.forEach(b => { b.disabled = true; b.classList.remove('sel'); });
  const text = good.dataset.t ?? good.textContent, fill = from => { if (!gap) return; gap.innerHTML = `<span>${esc(text)}</span>`; gap.classList.add('in'); flyFrom(gap.firstChild, from.getBoundingClientRect()); };
  if (ok) { feel('ok'); hop(sel); ring(sel); burst(sel); sel.classList.add('won'); fill(sel); bump?.(); return; }
  feel('no'); shake(sel); strike(sel); sel.classList.add('lost'); await wait(280);
  if (!good.isConnected) return;
  ring(good); good.classList.add('won'); fill(good); fx('pen');
}
const opHtml = (o, i, cls = '') => `<button type="button" class="md-paper op ${cls}" data-act="pick" data-i="${i}" data-t="${esc(o.t)}">${o.html || esc(o.t)}</button>`;

/* ---------- 选择题（听后答题、练习、听音选、小材料） ---------- */
export function choiceUI(ctx, { ex, head, mat = '', replay }) {
  const { body, foot, result, slip, skin, bump } = ctx, gap = ex.prompt.includes('___');
  const opts = shuffle(ex.options.map((t, i) => ({ t, right: i === ex.answer }))), longest = Math.max(...ex.options.map(t => [...t].reduce((n, c) => n + (/[\u4e00-\u9fff]/.test(c) ? 2 : 1), 0)));
  skin('qz');
  body.innerHTML = `${head}<div class="mat">${mat}</div><div class="ops c1 keep">${opts.map((o, i) => opHtml(o, i, longest <= 14 ? 'one' : '')).join('')}</div>`;
  const btns = [...body.querySelectorAll('.op')]; let sel = null, done = false;
  const check = async () => {
    if (done) return; done = true; stop();
    const o = opts[+sel.dataset.i], ok = !!o.right, good = btns[opts.findIndex(x => x.right)], p = proof(ctx, ex);
    result?.(ok);
    await judge(btns, sel, good, ok, { gap: body.querySelector('.gap'), bump });
    const { de = '', zh = '', say = null } = await p; if (!body.isConnected) return;
    slip({ ok, bad: ok ? '' : o.t, good: ok ? '' : ex.options[ex.answer], why: ok ? '' : ex.hint || '', de, zh, say });
  };
  acts(body, {
    pick: b => { if (done) return; sel?.classList.remove('sel'); sel = b; b.classList.add('sel'); feel('tap'); foot('检查', check); },
    replay: () => replay?.(),
  });
  foot('检查', check, { off: true });
}
export const gapHtml = p => `<p class="cz big1">${esc(p).replace('___', '<span class="gap"></span>')}</p>`;

/* ---------- 语法小空：选一个填进课文原句，下面的表跟着亮一格 ---------- */
export function drillUI(ctx, { d, line, hint, slot }) {
  const { body, foot, result, slip, skin, bump } = ctx, at = d.de.indexOf(d.v);
  const opts = shuffle([{ t: d.v, right: true }, ...[].concat(d.no).map(t => ({ t }))]);
  skin('qz tight');
  body.innerHTML = `<p class="task">选一个填进去</p>
    <div class="mat"><div class="ask side">${avatar(line.who)}<div><p class="cz">${q(`${esc(d.de.slice(0, at))}<span class="gap"></span>${esc(d.de.slice(at + d.v.length))}`)}</p><p class="md-zh">${esc(d.zh || line.zh)}</p></div></div></div>
    <div class="ops flow keep">${opts.map((o, i) => opHtml(o, i, 'one')).join('')}</div><div class="hf-gslot">${slot(false)}</div>`;
  const btns = [...body.querySelectorAll('.op')]; let sel = null, done = false;
  const check = async () => {
    if (done) return; done = true;
    const o = opts[+sel.dataset.i], ok = !!o.right, good = btns[opts.findIndex(x => x.right)];
    result?.(ok);
    await judge(btns, sel, good, ok, { gap: body.querySelector('.gap'), bump }); if (!body.isConnected) return;
    const s = body.querySelector('.hf-gslot'); s.innerHTML = slot(true); hydrate(s);
    // 批改条升起来以后，刚点亮的那一行要看得见
    setTimeout(() => s.querySelector('.r.flash')?.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' }), calm() ? 0 : 340);
    slip({ ok, bad: ok ? '' : o.t, good: ok ? '' : d.v, why: ok ? '' : hint, de: mark(d.de, d.v, 'word'), zh: d.zh || line.zh, say: () => playLine(line) });
  };
  acts(body, { pick: b => { if (done) return; sel?.classList.remove('sel'); sel = b; b.classList.add('sel'); feel('tap'); foot('检查', check); } });
  foot('检查', check, { off: true });
}

/* ---------- 配对：连对的两张并成一条，每连对一对音高往上走一格 ---------- */
export function matchUI(ctx, { pairs, task = '把词和意思配对' }) {
  const { body, foot, next, result, skin, bump } = ctx;
  skin('mq');
  const left = shuffle(pairs.map((_, i) => i)), right = shuffle(pairs.map((_, i) => i));
  if (right.every((x, i) => x === left[i])) right.push(right.shift());
  const cell = (s, i) => `<button type="button" class="md-paper mc ${s}" data-act="m" data-s="${s}" data-i="${i}">${s === 'l' ? artDe(pairs[i].de) : esc(pairs[i].zh)}</button>`;
  body.innerHTML = `<p class="task">${task}</p><div class="mt">${left.map((l, k) => `<div class="pr">${cell('l', l)}${cell('r', right[k])}</div>`).join('')}</div>`;
  const box = body.querySelector('.mt'), missed = new Set(); let sel = null, won = 0;
  foot('继续', next, { off: true, arrow: true });
  acts(body, {
    m: async b => {
      if (b.classList.contains('won')) return;
      if (b.dataset.s === 'l') { const w = pairs[b.dataset.i].de.replace('…', '').trim(); hasClip(WORD_VOICE, w).then(yes => yes && playWord(w)); }
      if (!sel || sel.dataset.s === b.dataset.s) { sel?.classList.remove('sel'); sel = sel === b ? null : b; sel?.classList.add('sel'); return feel('tap'); }
      const a = sel; sel = null; a.classList.remove('sel');
      if (a.dataset.i !== b.dataset.i) { [a, b].forEach(x => missed.add(pairs[x.dataset.i].de)); feel('miss'); [a, b].forEach(x => { shake(x); strike(x); setTimeout(() => x.querySelector('.strike')?.remove(), 520); }); return; }
      const [l, r] = a.dataset.s === 'l' ? [a, b] : [b, a], mine = l.parentNode, other = r.parentNode, x = mine.querySelector('.r');
      if (x !== r) { const fr = r.getBoundingClientRect(), fo = x.getBoundingClientRect(); mine.append(r); other.append(x); flyFrom(r, fr); flyFrom(x, fo); }
      feel('pair', won); [l, r].forEach(c => c.classList.add('won')); mine.classList.add('won'); mine.insertAdjacentHTML('beforeend', bigTick('mid')); burst(mine);
      if (++won < pairs.length) return;
      result?.(!missed.size, [...missed]);
      await wait(420); if (!box.isConnected) return;
      feel('ok'); bump?.();
      if (!calm()) [...box.children].forEach((p, i) => p.animate({ translate: ['0 0', '0 -7px', '0 0'] }, { duration: 300, delay: i * 45, easing: EASE.out }));
      foot('继续', next, { arrow: true });
    },
  });
}

/* ---------- 打字：听写一句 / 听拼写打词 / 只写空着的词 ---------- */
/** 德语字母行 + 检查：在底部那一块里，键盘弹出时跟着上来。input()：现在光标在哪个框。 */
export function keysRow({ footHtml }, input, check, extra = '') {
  const el = footHtml(`${extra}<div class="um">${['ä', 'ö', 'ü', 'ß'].map(c => `<button type="button" class="md-paper u">${c}</button>`).join('')}<button type="button" class="md-btn">检查</button></div>`);
  el.querySelectorAll('.u').forEach(b => { b.onpointerdown = e => e.preventDefault(); b.onclick = () => { const i = input(), s = i.selectionStart ?? i.value.length; i.setRangeText(b.textContent, s, i.selectionEnd ?? s, 'end'); i.dispatchEvent(new Event('input')); i.focus(); fx('tap'); }; });
  el.querySelector('.md-btn').onclick = check;
  const shift = on => el.querySelectorAll('.u').forEach(u => { if (u.textContent !== 'ß') u.textContent = on ? u.textContent.toUpperCase() : u.textContent.toLowerCase(); });
  input().closest('.hf-body').addEventListener('keydown', e => { if (e.key === 'Shift') shift(true); });
  input().closest('.hf-body').addEventListener('keyup', e => { if (e.key === 'Shift') shift(false); });
  return el;
}
/** 打错的那一行：对的照抄，差一两个字母的用红笔补，整词错的划掉。每一处红笔带序号，好一笔一笔出现。 */
export function red(r) {
  let k = 0; const c = b => `<span class="md-ins rp" style="--k:${k++}">${b ? `<b>${esc(b)}</b>` : ''}<svg viewBox="0 0 14 11"><path d="M1.5 10 7 2l5.5 8"/></svg></span>`, x = t => `<s class="rp" style="--k:${k++}">${esc(t)}</s>`;
  return r.items.map(i => i.t === 'ok' ? `<span class="okw">${esc(i.typed)}</span>` : i.t === 'fix' ? `<span class="fixw">${i.ops.map(p => p.t === 'keep' ? esc(p.ch) : p.t === 'miss' ? c(p.ch) : x(p.ch)).join('')}</span>` : i.t === 'miss' ? c('') : x(i.typed)).join(' ');
}
const ears = `<div class="ears">${key('a-spk', { cls: 'l', label: '播放', act: 'play', r: -5 })}${key('a-slow', { cls: 'l', label: '慢速', act: 'slow', r: 4 })}</div>`;
export const INPUT = 'type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"';

export function typing(ctx, { task, target, zh = '', say, opt = '' }) {
  const { body, result, slip, skin, bump } = ctx;
  skin('qz ty');
  body.innerHTML = `<div class="tline"><p class="task">${task}</p>${opt}</div>${ears}<div class="wr keep"><i class="wl1"></i><i class="wl1"></i><textarea rows="1" ${INPUT.replace('type="text" ', '')} enterkeyhint="done" aria-label="${task}"></textarea></div>`;
  const input = body.querySelector('textarea'), wr = body.querySelector('.wr');
  const grow = () => { if (/\n/.test(input.value)) input.value = input.value.replace(/\n+/g, ' '); input.style.height = 'auto'; input.style.height = `${input.scrollHeight}px`; const n = Math.max(2, Math.round(input.scrollHeight / 44)); while (wr.querySelectorAll('.wl1').length < n) wr.insertAdjacentHTML('afterbegin', '<i class="wl1"></i>'); };
  input.addEventListener('input', grow); let done = false;
  const check = async () => {
    if (done) return;
    if (!input.value.trim()) return input.focus();
    done = true;
    const r = correct(input.value.trim(), target), box = body.querySelector('.wr'), bad = r.items.filter(i => i.t !== 'ok').length;
    input.blur(); result?.(r.ok);
    box.innerHTML = `<p class="wt">${r.ok ? r.items.map((i, k) => `<span class="lt" style="--k:${k}">${esc(i.typed)}</span>`).join(' ') : red(r)}</p>`;
    if (r.ok) { feel('ok'); burst(box); bump?.(); }
    else { feel('no'); for (let k = 1; k < Math.min(bad, 4); k++) setTimeout(() => fx('pen'), 180 + k * 130); await wait(240 + Math.min(bad, 5) * 130); }
    if (!body.isConnected) return;
    // 只差一两个字母的，划那几个字母；整词错的划整词
    const fixed = o => { const ops = o.ops.filter(c => c.t !== 'extra'); let k = 0; return [...o.word].map(ch => /[a-zäöüß0-9]/i.test(ch) && ops[k++]?.t === 'miss' ? `<u>${esc(ch)}</u>` : esc(ch)).join(''); };
    slip({ ok: r.ok, de: r.items.filter(i => i.t !== 'extra').map(i => i.t === 'ok' ? esc(i.word) : i.t === 'fix' ? fixed(i) : `<u>${esc(i.word)}</u>`).join(' '), zh, say: () => say(false) });
  };
  acts(body, { play: () => say(false), slow: () => say(true) });
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); check(); } });
  keysRow(ctx, () => input, check);
  say(false);
}
/** 句子照常显示，只空出要写的词。gaps：[{ at, len }]。 */
export function gapTyping(ctx, { line, gaps, opt, say }) {
  const { body, result, slip, skin, bump } = ctx, de = line.de;
  let html = '', at = 0;
  gaps.forEach((g, k) => { html += `${esc(de.slice(at, g.at))}<span class="gapin" style="--w:${Math.max(3, g.len) + 1}ch"><input ${INPUT} data-k="${k}" enterkeyhint="${k === gaps.length - 1 ? 'done' : 'next'}" aria-label="第 ${k + 1} 个空"></span>`; at = g.at + g.len; });
  html += esc(de.slice(at));
  skin('qz ty');
  body.innerHTML = `<div class="tline"><p class="task">听写空着的词</p>${opt}</div>${ears}<p class="cz wl keep">${html}</p>`;
  const inputs = [...body.querySelectorAll('.gapin input')]; let last = inputs[0], done = false;
  const check = async () => {
    if (done) return;
    if (inputs.every(i => !i.value.trim())) return inputs[0].focus();
    done = true; document.activeElement?.blur?.();
    let all = true; const wrong = new Set();
    inputs.forEach((inp, k) => {
      const want = de.slice(gaps[k].at, gaps[k].at + gaps[k].len), typed = inp.value.trim(), ok = sameText(typed, want), p = inp.parentNode;
      if (!ok) { all = false; wrong.add(k); }
      const s = document.createElement('span'); s.className = ok ? 'gw' : 'gw bad'; s.textContent = ok ? want : typed || '　　'; p.replaceWith(s);
      if (ok) under(s); else strike(s);
    });
    result?.(all); feel(all ? 'ok' : 'no'); if (all) bump?.(); await wait(all ? 120 : 420); if (!body.isConnected) return;
    let out = '', pos = 0; gaps.forEach((g, k) => { const w = esc(de.slice(g.at, g.at + g.len)); out += esc(de.slice(pos, g.at)) + (wrong.has(k) ? `<u>${w}</u>` : w); pos = g.at + g.len; });
    slip({ ok: all, de: out + esc(de.slice(pos)), zh: line.zh, say: () => say(false) });
  };
  acts(body, { play: () => say(false), slow: () => say(true) });
  inputs.forEach((inp, k) => {
    inp.addEventListener('focus', () => { last = inp; });
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); inputs[k + 1] ? inputs[k + 1].focus() : check(); } });
  });
  keysRow(ctx, () => last, check);
  say(false);
}

/* ---------- 开口：任务写在“你”的台词框里，录音那一套在底部单独一块 ---------- */
/** 评分后把句子重画：没读准的词红笔划波浪线。 */
export function graded(de, words) {
  const bad = new Set((words || []).filter(w => w.bad).map(w => lower(w.word)));
  return q(pieces(de).map(p => p.word && bad.has(lower(p.t)) ? `<span class="wv">${esc(p.t)}</span>` : esc(p.t)).join(''));
}
export const askHtml = (lab, t) => `<p class="ask1">${lab}</p><p class="ask2">${esc(t)}</p>`;
/** who 开口的人；before 前面的对话；ask 台词框里的任务；answers 可接受的说法；ref 原声；zh 中文；cue() 开头放的那一句。 */
export function speakUI(ctx, { who = 'Lin', before = '', lead = '', ask, answers, ref, zh = '', cue = null, onBody = {} }) {
  const { body, foot, footHtml, next, result, skin, bump } = ctx;
  skin('sp');
  body.innerHTML = `<div class="talk"><div>${before}</div></div><div class="me keep">${avatar(who)}<div class="tx"><span class="md-name">你</span>${ask}</div></div>`;
  acts(body, onBody);
  const me = body.querySelector('.me'), tx = body.querySelector('.tx');
  let ctl = null, starting = false, downAt = 0, sticky = false, lastUrl = null, tries = 0, timer = null, busy = false, gone = false;
  ctx.cleanup(() => { gone = true; clearInterval(timer); ctl?.cancel?.(); ctl = null; });
  const micHtml = `<button type="button" class="md-key mic" data-k="a-mic" aria-label="按住说"><i class="rg"></i><span>按住说</span></button>`;
  let mic = null, lb = null;
  const label = t => { lb.textContent = t; };
  const cont = off => footHtml(`<div class="dock three">${key('a-spk', { cls: 'l', label: '听原声', act: 'orig', r: -4 })}${lastUrl ? key('a-mine', { cls: 'l', label: '听我的', act: 'mine', r: 5 }) : ''}<button type="button" class="md-key l mic again ${off ? 'hot' : ''}" data-k="a-again"><i class="rg"></i><span>再说一次</span></button></div><button type="button" class="md-btn wide" data-act="go" ${off ? 'disabled' : ''}>继续${ico('arrow')}</button>`);
  if (!canRecord()) { footHtml(`<p class="nomic">这台设备不能录音</p><button type="button" class="md-btn wide">继续${ico('arrow')}</button>`).querySelector('.md-btn').onclick = next; if (cue) cue(); return; }

  async function begin() {
    if (ctl || starting || busy) return;
    starting = true; stop();
    // 麦克风用不了（没给权限、被别的应用占着）：说明原因，但不把人卡在这一步
    try { ctl = await record({ onLimit: () => end() }); } catch (err) { starting = false; downAt = 0; if (gone) return; result?.(null); footHtml(`<p class="nomic">${esc(err.message || '麦克风用不了')}</p><button type="button" class="md-btn wide">继续${ico('arrow')}</button>`).querySelector('.md-btn').onclick = next; return; }
    starting = false; if (gone) { ctl?.cancel?.(); ctl = null; return; }
    mic.classList.add('rec'); me.classList.add('rec'); feel('tap');
    const t0 = Date.now(), tell = () => label(`${sticky ? '点一下结束' : '松开结束'} 0:${String(Math.floor((Date.now() - t0) / 1000)).padStart(2, '0')}`);
    tell(); timer = setInterval(tell, 250);
    if (!downAt && !sticky) end(); // 还没拿到麦克风手就松开了
  }
  async function end() {
    if (!ctl) return;
    const c = ctl; ctl = null; clearInterval(timer); busy = true;
    mic.classList.remove('rec'); me.classList.remove('rec'); mic.classList.add('busy'); label('评分中');
    const rec = await c.stop(); lastUrl = rec?.url || null; tries++;
    const r = await score(rec, answers); busy = false; if (gone) return;
    const target = r.ok ? r.target : answers[0], msg = r.ok ? '' : whyFailed(r);
    const sc = r.ok ? `<p class="sc"><b>${r.score}</b>${r.pass ? bigTick('') : ''}</p>` : `<p class="sc txt">${esc(msg)}${ctx.step.detail && r.message && r.message !== msg ? `<small>${esc(r.message)}</small>` : ''}</p>`;
    tx.innerHTML = `<span class="md-name">你</span><p class="md-de">${graded(target, r.ok ? r.words : null)}</p>${zh ? `<p class="md-zh">${esc(zh)}</p>` : ''}${sc}`;
    // 过线、说满两次、或者评不了分，都能往下走；不自动翻页，好点「听我的」
    const stuck = r.ok && !r.pass && tries < 2, el = cont(stuck);
    bind(el.querySelector('.again'));
    el.querySelector('[data-act=orig]').onclick = () => play(ref.who, ref.text);
    const mine = el.querySelector('[data-act=mine]'); if (mine) mine.onclick = () => playUrl(lastUrl);
    el.querySelector('[data-act=go]').onclick = next;
    if (!r.ok) { result?.(null); feel('tap'); }
    else if (r.pass) { result?.(true); feel('ok'); burst(tx.querySelector('.sc')); bump?.(); }
    else { feel('no'); if (tries >= 2) result?.(false); }
    if (!calm()) el.querySelectorAll('.dock .md-key').forEach((k, i) => k.animate({ transform: ['translateY(18px) scale(.8)', 'none'], opacity: [0, 1] }, { duration: 260, delay: i * 55, easing: EASE.spring, fill: 'backwards' }));
    me.scrollIntoView({ block: 'nearest' });
  }
  function bind(m) {
    mic = m; lb = m.querySelector('span:last-of-type');
    m.addEventListener('pointerdown', e => { e.preventDefault(); if (ctl && sticky) { sticky = false; end(); return; } try { m.setPointerCapture(e.pointerId); } catch { /* 模拟点击 */ } downAt = Date.now(); begin(); });
    const up = () => { if (!downAt) return; const held = Date.now() - downAt; downAt = 0; if (held < 280) { sticky = true; return; } end(); };
    m.addEventListener('pointerup', up); m.addEventListener('pointercancel', up);
    m.addEventListener('contextmenu', e => e.preventDefault());
  }
  const first = footHtml(`<div class="dock ${lead ? 'lead' : ''}">${lead}${micHtml}</div>`); bind(first.querySelector('.mic')); if (lead) first.querySelector('[data-act=orig]').onclick = () => play(ref.who, ref.text);
  if (cue) cue();
}

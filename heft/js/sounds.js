// 发音小节（2026-12-23）：一音一屏、听辨、自己读一遍、门铃名牌、小节结束。约定和 screens.js 一样。
// 跟读不打分：录完先放原声，再放自己的。
import { plainWord } from '../../data/story-lessons.js';
import { RENDER, esc, acts, artDe } from './screens.js';
import { key, hydrate } from './art.js';
import { play, playWord, playUrl, stop, sfx } from './audio.js';
import { canRecord, record } from './speech.js';
import { entry } from './flow.js';
import { coverCard } from './pages.js';
import { bigTick, fx } from './feel.js';

export const mouth = id => `<div class="md-mouth"><svg viewBox="0 0 240 180"><use href="#${id}"/></svg></div>`;
const sound = w => esc(w).replace(/\[(.+?)\]/g, '<b>$1</b>');
const withArt = w => { const e = entry(w); return `${e.art ? `<em class="md-art ${e.art}">${e.art}</em> ` : ''}<span class="t">${sound(e.lemma)}</span>`; };
const known = new Set(); // 这一次按过「我会」的音：听辨答错了，回到那一屏

/** 读一遍：点一下开始录，再点一下结束，接着放原声、放自己的。say()：放原声，没有原声就不传。 */
function echoBox(ctx, root, say, onDone) {
  if (!canRecord()) { onDone?.(); return; }
  root.insertAdjacentHTML('beforeend', `<div class="hf-echo">${key('a-mic', { label: '读一遍', act: 'rec', r: 0 })}<span class="mine" hidden>${key('a-mine', { label: '听我的', act: 'mine', r: 4 })}</span></div>`);
  const btn = root.querySelector('[data-act=rec]'), mine = root.querySelector('.mine');
  const label = t => { [...btn.childNodes].filter(n => n.nodeType === 3).forEach(n => n.remove()); btn.append(t); };
  let ctl = null, busy = false, url = null, left = false;
  const end = async () => {
    if (!ctl) return;
    const c = ctl; ctl = null; btn.classList.remove('rec'); label('再读一遍');
    const rec = await c.stop().catch(() => null); if (left) return;
    onDone?.();
    if (!rec?.url) return;
    url = rec.url; mine.hidden = false; hydrate(mine);
    if (!say || await say()) playUrl(url);
  };
  acts(root, {
    rec: async () => {
      if (ctl) return end();
      if (busy) return;
      busy = true; stop();
      try { const c = await record({ onLimit: end }); if (left) return c.cancel?.(); ctl = c; btn.classList.add('rec'); label('点一下结束'); }
      catch (err) { label(err.message || '麦克风用不了'); onDone?.(); }
      busy = false;
    },
    mine: () => url && playUrl(url),
  });
  ctx.cleanup(() => { left = true; ctl?.cancel?.(); ctl = null; });
}

/* ---------- 一音一屏 ---------- */
RENDER.sound = ctx => {
  const { step: s, body, foot2, next } = ctx;
  body.innerHTML = `<div class="hf-snd">
    <div class="top"><p class="big">${esc(s.s)}</p>${s.name ? key('a-spk', { label: s.name, act: 'name', r: -4 }) : ''}</div>
    ${s.pic ? mouth(s.pic) : ''}
    <p class="c">${esc(s.c)}</p>
    <div class="ws">${s.words.map((w, i) => `<button type="button" class="md-paper" data-act="w" data-i="${i}"><span class="w">${withArt(w.w)}<small>${esc(w.zh)}</small></span>${key('a-spk', { cls: 's', r: i % 2 ? 4 : -3 }).replace('<button', '<span').replace('</button>', '</span>')}</button>`).join('')}</div></div>`;
  const word = i => playWord(plainWord(s.words[i].w)), all = async () => { for (let i = 0; i < s.words.length; i++) if (!await word(i)) return false; return true; };
  acts(body, { name: () => playWord(s.say), w: b => word(+b.dataset.i) });
  echoBox(ctx, body.firstChild, all);
  foot2(['我会', () => { known.add(s.id); next(); }], ['继续', () => { known.delete(s.id); next(); }]);
  if (s.name) playWord(s.say).then(ok => ok && word(0)); else word(0);
};

/* ---------- 听辨：先并排听两个，再盲听连猜 3 次 ---------- */
RENDER.pair = ctx => {
  const { step, steps, body, foot, next, result, redo, flags } = ctx, it = step.items, ROUNDS = 3;
  body.innerHTML = `<p class="hf-task">听一听，哪里不一样</p>
    <div class="hf-pr2">${it.map((x, i) => `<button type="button" class="md-paper" data-act="card" data-i="${i}"><span class="w">${withArt(x.w)}</span>${x.zh ? `<small>${esc(x.zh)}</small>` : ''}</button>`).join('')}</div>
    <div class="hf-pr-ctl" hidden>${key('a-spk', { label: '再听一遍', act: 'again', r: -4 })}</div>
    <p class="hf-dots" hidden>${'<i></i>'.repeat(ROUNDS)}</p>`;
  const cards = [...body.querySelectorAll('[data-act=card]')], task = body.querySelector('.hf-task'), dots = [...body.querySelectorAll('.hf-dots i')];
  let guessing = false, n = 0, wrong = 0, lock = false, left = false, run = 0;
  ctx.cleanup(() => { left = true; });
  const say = async i => { cards.forEach((c, k) => c.classList.toggle('on', k === i)); const ok = await playWord(it[i].say); if (!left) cards[i].classList.remove('on'); return ok; };
  const demo = async () => { const mine = ++run; for (const i of [0, 1, 0, 1]) { if (left || mine !== run || !await say(i)) return; } };
  // 三次里两个词都会出现，顺序随机
  const seq = [0, 1, Math.random() < 0.5 ? 0 : 1].sort(() => Math.random() - 0.5);
  const hear = () => playWord(it[seq[n]].say);
  const start = () => {
    run++; guessing = true; task.textContent = '听到的是哪个？'; foot('');
    body.querySelector('.hf-pr-ctl').hidden = false; body.querySelector('.hf-dots').hidden = false; cards.forEach(c => c.classList.remove('on')); hear();
  };
  const finish = () => {
    guessing = false; result?.(!wrong);
    const back = flags.back ? [] : steps.map((s, i) => (s.type === 'sound' && step.about.includes(s.id) && known.has(s.id) ? i : -1)).filter(i => i >= 0 && i < steps.indexOf(step));
    if (wrong && back.length) foot('再看一遍这两个音', () => { flags.back = true; back.forEach(i => known.delete(steps[i].id)); redo(back); }, { arrow: true });
    else foot('继续', next, { arrow: true });
  };
  acts(body, {
    again: () => { if (!lock) hear(); },
    card: async b => {
      const i = +b.dataset.i;
      if (!guessing) { run++; say(i); return; }
      if (lock) return;
      lock = true; stop();
      const right = seq[n], ok = i === right;
      dots[n].className = ok ? 'ok' : 'no'; sfx(ok ? 'ok' : 'no');
      cards[right].classList.add('ok'); if (!ok) { wrong++; b.classList.add('no'); }
      await new Promise(r => setTimeout(r, ok ? 620 : 420));
      // 猜错了，马上把两个连着再放一遍
      if (!ok && !left) for (const k of [right, 1 - right]) { if (left || !await say(k)) break; }
      if (left) return;
      cards.forEach(c => c.classList.remove('ok', 'no')); lock = false;
      if (++n >= ROUNDS) finish(); else hear();
    },
  });
  foot('猜一猜', start, { arrow: true });
  demo();
};

/* ---------- 自己拼一遍名字 ---------- */
RENDER.echo = ctx => {
  const { step: s, body, foot, next } = ctx;
  body.innerHTML = `<p class="hf-task">${esc(s.prompt)}</p><div class="hf-snd solo">${s.w ? `<p class="mid">${esc(s.w)}</p>${key('a-spk', { label: '听原声', act: 'orig', r: -4 })}` : ''}</div>`;
  acts(body, { orig: () => play(s.voice, s.say) });
  echoBox(ctx, body.querySelector('.hf-snd'), s.say ? () => play(s.voice, s.say) : null);
  foot('继续', next, { arrow: true });
};

/* ---------- 门铃名牌：先自己读，再按门铃听 ---------- */
RENDER.stop = ({ step, body, foot, next }) => {
  const s = step.stop;
  body.innerHTML = `<p class="hf-task">先读出来，再按门铃听</p>
    <div class="md-door hf-door"><div class="grill"></div>
      ${s.blind.map((b, i) => `<div class="bl"><div class="win"><p class="nm">${artDe(b.de)}</p></div>${key('a-bell', { act: 'bell', aria: '按门铃听', r: [-3, 2, -2, 3][i % 4] })}<p class="zh" hidden>${esc(b.zh)}</p></div>`).join('')}</div>`;
  const rows = [...body.querySelectorAll('.bl')];
  acts(body, { bell: b => { const i = rows.indexOf(b.closest('.bl')), it = s.blind[i]; rows[i].querySelector('.zh').hidden = false; sfx('tap'); playWord(it.say || it.de); } });
  foot('继续', next, { arrow: true });
};

/* ---------- 发音小节学完：接着学课文，或者先停在这儿 ---------- */
RENDER.pause = ({ lesson, body, footHtml, next, exit, skin }) => {
  skin('bt');
  body.innerHTML = `<div class="rdone"><p class="hd">${bigTick('big')}<b>发音学完了</b></p></div>${coverCard({ id: lesson.id, no: `第 ${lesson.n} 课 · 第 1 天`, title: lesson.title, plan: ['预习', '听', '精读'], leaf: true })}`;
  hydrate(body); setTimeout(() => body.isConnected && fx('flip'), 420);
  const el = footHtml('<div class="col"><button type="button" class="md-btn wide main">开始这一课</button><button type="button" class="md-btn sec wide">今天先到这</button></div>');
  el.querySelector('.main').onclick = next; el.querySelector('.sec').onclick = exit;
};

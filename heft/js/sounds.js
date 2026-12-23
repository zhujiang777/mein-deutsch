// 发音（设计第 36 轮，2026-12-23 作者定稿）：一音一屏、听辨、拼名字、门铃名牌、小节结束，和每课的一个发音点。约定和 screens.js 一样。
// 口型是会动的（mouth.js）。跟读不打分：录完先放原声，再放自己的。
import { SOUNDS, plainWord } from '../../data/story-lessons.js';
import { RENDER, esc, acts, artDe, pointsHtml, shuffle } from './screens.js';
import { key, hydrate, lessonRuler, ico } from './art.js';
import { play, playWord, playUrl, stop } from './audio.js';
import { canRecord, record } from './speech.js';
import { entry } from './flow.js';
import { coverCard } from './pages.js';
import { Mouth, hasMouth, trackOf, lenOf } from './mouth.js';
import { bigTick, fx, feel, wait, calm, hop, shake, burst, EASE } from './feel.js';

const sound = w => esc(w).replace(/\[(.+?)\]/g, '<b>$1</b>');
const withArt = w => { const e = entry(w); return `${e.art ? `<em class="md-art ${e.art}">${e.art}</em> ` : ''}<span class="t">${sound(e.lemma)}</span>`; };
const known = new Set(); // 这一次按过「我会」的音：听辨答错了，回到那一屏
/** 字母怎么念：'Ä' → 录音里的 'Ä'。拼自己的名字用。 */
const nameOf = Object.fromEntries(SOUNDS.flatMap(x => x.steps).filter(x => x.type === 'sound' && x.say).map(x => [x.id, x.say]));
const plain = html => html.replace('<button', '<span').replace('</button>', '</span>');

/* ---------- 会动的口型 + 从一个音滑到另一个音的那条线（和进度尺同一种画法，可以拖） ---------- */
/** ids：每个例词看哪个口型。长短音多一根长短条。没有口型就什么都不画。 */
export const mouthHtml = ids => ids?.length ? `<div class="mo" role="button" aria-label="再看一遍"></div>${ids.some(trackOf) || ids.some(lenOf) ? '<div class="tw"></div>' : ''}` : '';
/** show(i)：换成第 i 个口型，停着；go(i)：动一遍。点口型图 = onTap，没给就只动嘴。 */
export function bindMouth(root, ids, onTap) {
  const el = root.querySelector('.mo'), tw = root.querySelector('.tw'); let m = null, cur = null, last = 0, map = null;
  const show = i => {
    const id = ids[i]; last = i; if (id === cur) return; cur = id; m?.halt(); m = new Mouth(el, id, { still: !onTap }); map = null; // 手帐里先摆好这个音的嘴形
    const tr = trackOf(id); if (tw) tw.innerHTML = tr ? `<div class="trk"><span>${tr[0]}</span><i></i><span>${tr[1]}</span></div>` : lenOf(id) ? '<div class="len"><i></i></div>' : '';
    if (!tr) return;
    const line = tw.querySelector('i'), R = lessonRuler(line, [0, 1]), a = m.k[1][0] / m.end, me = m;
    R.set(calm() || !onTap ? 1 : 0); map = p => R.set(Math.min(1, Math.max(0, (p - a) / (1 - a))));
    const to = e => { const r = line.getBoundingClientRect(), p = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)); me.halt(); me.at(a + (1 - a) * p); R.set(p); };
    line.onpointerdown = e => { try { line.setPointerCapture(e.pointerId); } catch { /* 模拟点击 */ } line.onpointermove = to; to(e); };
    line.onpointerup = line.onpointercancel = () => { line.onpointermove = null; };
  };
  const go = (i = last, o = {}) => {
    show(i); m.go({ on: map, ...o });
    const bar = tw?.querySelector('.len i'); if (!bar) return;
    const w = lenOf(cur) * 100; bar.style.width = `${w}%`; if (!calm()) bar.animate({ width: ['0%', `${w}%`] }, { duration: 260 + w * 9, easing: 'linear' });
  };
  show(0); el.addEventListener('click', () => onTap ? onTap(last) : go());
  // 手帐里：点例词时嘴跟着动（声音由那一页自己放）
  if (!onTap) root.addEventListener('click', e => { const b = e.target.closest('.prs [data-i]'); if (b) go(+b.dataset.i); });
  return { show, go };
}

/* ---------- 读一遍：按住说（点一下也行，再点结束），录完先放原声、再放自己的 ---------- */
/** say()：放原声，没有原声就不传。 */
function echoBox(ctx, box, say) {
  if (!canRecord()) return;
  let m = null, ctl = null, starting = false, downAt = 0, sticky = false, gone = false;
  ctx.cleanup(() => { gone = true; ctl?.cancel?.(); ctl = null; });
  const label = t => { m.querySelector('span').textContent = t; };
  const rest = (t = '按住读一遍') => { box.innerHTML = `<div class="dock"><button type="button" class="md-key mic lone" data-k="a-mic" aria-label="${esc(t)}"><i class="rg"></i><span>${esc(t)}</span></button></div>`; hydrate(box); bind(); };
  async function begin() {
    if (ctl || starting) return;
    starting = true; stop();
    try { ctl = await record({ onLimit: () => end() }); } catch (err) { starting = false; downAt = 0; sticky = false; if (!gone) rest(err.message || '麦克风用不了'); return; }
    starting = false; if (gone) { ctl?.cancel?.(); ctl = null; return; }
    m.classList.add('rec'); feel('tap'); label(sticky ? '点一下结束' : '松开结束');
    if (!downAt && !sticky) end(); // 还没拿到麦克风手就松开了
  }
  async function end() {
    if (!ctl) return;
    const c = ctl; ctl = null; sticky = false; m.classList.remove('rec');
    const url = (await c.stop().catch(() => null))?.url; if (gone) return;
    if (!url) return rest('没录到，再读一遍');
    box.innerHTML = `<div class="dock three">${say ? key('a-spk', { cls: 'l', label: '听原声', act: 'eo', r: -4 }) : ''}${key('a-mine', { cls: 'l', label: '听我的', act: 'em', r: 5 })}<button type="button" class="md-key l mic again" data-k="a-again"><i class="rg"></i><span>再读一遍</span></button></div>`; hydrate(box); bind();
    const mine = box.querySelector('[data-act=em]'), orig = box.querySelector('[data-act=eo]'); if (orig) orig.onclick = say; mine.onclick = () => playUrl(url);
    if (!say || await say()) { await wait(160); if (mine.isConnected) playUrl(url); }
  }
  function bind() {
    m = box.querySelector('.mic');
    m.addEventListener('pointerdown', e => { e.preventDefault(); if (ctl && sticky) return end(); try { m.setPointerCapture(e.pointerId); } catch { /* 模拟点击 */ } downAt = Date.now(); begin(); });
    const up = () => { if (!downAt) return; const held = Date.now() - downAt; downAt = 0; if (held < 280) { sticky = true; if (ctl) label('点一下结束'); return; } end(); };
    m.addEventListener('pointerup', up); m.addEventListener('pointercancel', up); m.addEventListener('contextmenu', e => e.preventDefault());
  }
  rest();
}

/* ---------- 一音一屏 ---------- */
RENDER.sound = ctx => {
  const { step: s, body, foot2, next, skin } = ctx, has = hasMouth(s.id), ids = has ? s.words.map(() => s.id) : null;
  skin('snd');
  body.innerHTML = `<div class="hf-snd">
    <div class="top"><p class="big ${s.s.length > 5 ? 'sm' : ''}">${esc(s.s)}</p>${s.name ? key('a-spk', { label: s.name, act: 'name', r: -4 }) : ''}</div>
    ${mouthHtml(ids)}${s.id === '-bdg' ? `<div class="swp">${['b', 'd', 'g'].map((x, i) => `<p>${x}${ico('arrow')}${'ptk'[i]}</p>`).join('')}</div>` : ''}
    <p class="c">${esc(s.c)}</p>
    <div class="ws">${s.words.map((w, i) => `<button type="button" class="md-paper" data-act="w" data-i="${i}"><span class="w">${withArt(w.w)}<small>${esc(w.zh)}</small></span>${plain(key('a-spk', { cls: 's', r: i % 2 ? 4 : -3 }))}</button>`).join('')}</div></div><div class="eb"></div>`;
  const cards = [...body.querySelectorAll('.ws button')], swp = [...body.querySelectorAll('.swp p')];
  const word = async i => {
    cards.forEach((b, k) => b.classList.toggle('on', k === i)); swp.forEach((d, k) => d.classList.toggle('on', k === (i ? 2 : 1)));
    mo?.go(i, { z: s.id === 'S' && i === 1 ? 0 : 1 }); // Sie 的 s 喉咙振动，Bus 的不振动
    const ok = await playWord(plainWord(s.words[i].w)); cards[i].classList.remove('on'); return ok;
  };
  const name = () => { mo?.go(0); return playWord(s.say); }, all = async () => { for (let i = 0; i < s.words.length; i++) if (!await word(i)) return false; return true; };
  const mo = has ? bindMouth(body, ids, () => (s.name ? name() : word(0))) : null;
  acts(body, { name, w: b => word(+b.dataset.i) });
  echoBox(ctx, body.querySelector('.eb'), all);
  foot2(['我会', () => { known.add(s.id); next(); }], ['继续', () => { known.delete(s.id); next(); }]);
  (async () => { await wait(260); if (!body.isConnected) return; if (!s.name || await name()) { await wait(160); if (body.isConnected) word(0); } })();
};

/* ---------- 听辨：先并排看着口型听两个，再盲听连猜 3 次 ---------- */
RENDER.pair = ctx => {
  const { step, steps, body, foot, foot2, next, result, redo, flags, skin, bump } = ctx, it = step.items, ROUNDS = 3;
  skin('lis');
  body.innerHTML = `<p class="hf-task"></p><div class="mat"><div class="ears">${key('a-spk', { cls: 'l', label: '再听一遍', act: 'again', r: -4 })}</div></div>
    <div class="hf-pr2">${it.map((x, i) => `<button type="button" class="md-paper" data-act="card" data-i="${i}"><span class="mo"></span><span class="w ${x.zh ? '' : 'solo'}">${withArt(x.w)}</span>${x.zh ? `<small>${esc(x.zh)}</small>` : ''}<em class="cue">${esc(x.tip)}</em></button>`).join('')}</div>
    <p class="hf-dots" hidden>${'<i></i>'.repeat(ROUNDS)}</p>`;
  const cards = [...body.querySelectorAll('[data-act=card]')], box = body.querySelector('.hf-pr2'), task = body.querySelector('.hf-task'), dotBox = body.querySelector('.hf-dots'), dots = [...dotBox.children];
  const mo = cards.map((c, i) => new Mouth(c.querySelector('.mo'), it[i].mouth, { card: true }));
  let guessing = false, over = false, n = 0, wrong = 0, lock = false, run = 0, seq = [];
  const say = async i => { cards.forEach((c, k) => c.classList.toggle('on', k === i)); if (!guessing) mo[i].go({ hold: 300 }); const ok = await playWord(it[i].say); cards[i].classList.remove('on'); return ok; };
  const demo = async (list = [0, 1, 0, 1]) => { const mine = ++run; for (const i of list) { if (mine !== run || !body.isConnected || !await say(i)) return; await wait(90); } };
  const swap = f => { f(); if (!calm()) cards.forEach((c, i) => c.animate({ opacity: [0, 1], transform: ['translateY(8px)', 'none'] }, { duration: 260, delay: i * 50, easing: EASE.out, fill: 'backwards' })); };
  const hear = () => playWord(it[seq[n]].say);
  // 看着口型听
  const learn = () => { guessing = over = false; task.textContent = '听一听，哪里不一样'; box.classList.remove('gs'); dotBox.hidden = true; dots.forEach(d => { d.className = ''; }); foot('猜一猜', start, { arrow: true }); };
  // 口型收起来，只剩两个词。三次里两个词都会出现，顺序随机
  function start() {
    run++; stop(); guessing = true; n = wrong = 0; lock = false; seq = shuffle([0, 1, Math.random() < 0.5 ? 0 : 1]); task.textContent = '听到的是哪个？'; foot(''); mo.forEach(m => m.halt());
    swap(() => { cards.forEach(c => c.classList.remove('on')); box.classList.add('gs'); }); dotBox.hidden = false; setTimeout(() => body.isConnected && guessing && !lock && hear(), calm() ? 0 : 340);
  }
  const finish = () => {
    over = true; result?.(!wrong);
    const back = flags.back ? [] : steps.map((s, i) => (s.type === 'sound' && step.about.includes(s.id) && known.has(s.id) ? i : -1)).filter(i => i >= 0 && i < steps.indexOf(step));
    if (wrong && back.length) foot('再看一遍这两个音', () => { flags.back = true; back.forEach(i => known.delete(steps[i].id)); redo(back); }, { arrow: true });
    else if (wrong) foot2(['再比一遍', () => { swap(learn); demo(); }], ['继续', next]);
    else { bump(); foot('继续', next, { arrow: true }); }
  };
  acts(body, {
    again: () => { if (!guessing || over) demo(over ? [0, 1] : undefined); else if (!lock) hear(); },
    card: async b => {
      const i = +b.dataset.i;
      if (!guessing || over) { run++; say(i); return; }
      if (lock) return;
      lock = true; stop();
      const right = seq[n], ok = i === right;
      dots[n].className = ok ? 'ok' : 'no'; feel(ok ? 'ok' : 'no'); cards[right].classList.add('ok');
      if (ok) { hop(b); burst(b); await new Promise(r => setTimeout(r, 760)); }
      // 猜错了，马上把两个连着再放一遍
      else { wrong++; b.classList.add('no'); shake(b); await new Promise(r => setTimeout(r, 480)); await demo([right, 1 - right]); }
      if (!body.isConnected) return;
      cards.forEach(c => c.classList.remove('ok', 'no')); lock = false;
      if (++n >= ROUNDS) finish(); else hear();
    },
  });
  learn(); setTimeout(() => body.isConnected && !guessing && demo(), calm() ? 0 : 320);
};

/* ---------- 自己拼一遍名字：字母点哪个念哪个。拼自己的名字时先打字，不保存 ---------- */
RENDER.echo = ctx => {
  const { step: s, body, foot, next, skin } = ctx, own = !s.w;
  skin('spl');
  body.innerHTML = `<p class="hf-task">${esc(s.prompt)}</p>${own ? '<label class="nmi"><input type="text" maxlength="10" placeholder="你的名字" aria-label="你的名字" autocomplete="off" autocapitalize="characters" spellcheck="false" lang="de"></label>' : ''}<div class="lts"></div><div class="eb"></div>`;
  const lts = body.querySelector('.lts'), put = list => { lts.innerHTML = list.map(l => `<button type="button" class="md-paper" data-act="lt" data-l="${l}">${l}</button>`).join(''); };
  acts(body, { lt: async b => { lts.querySelectorAll('.on').forEach(x => x.classList.remove('on')); b.classList.add('on'); fx('tap'); await playWord(nameOf[b.dataset.l]); b.classList.remove('on'); } });
  if (own) { const i = body.querySelector('input'); i.addEventListener('input', () => put([...i.value.normalize('NFC')].map(l => l === 'ß' ? l : l.toUpperCase()).filter(l => nameOf[l]))); i.addEventListener('keydown', e => { if (e.key === 'Enter') i.blur(); }); echoBox(ctx, body.querySelector('.eb'), null); }
  else { put(s.w.split(' – ')); const orig = () => play(s.voice, s.say); echoBox(ctx, body.querySelector('.eb'), orig); setTimeout(() => body.isConnected && orig(), calm() ? 0 : 380); }
  foot('继续', next, { arrow: true });
};

/* ---------- 门铃名牌：先自己读，再按门铃听 ---------- */
RENDER.stop = ({ step, body, foot, next }) => {
  const s = step.stop;
  body.innerHTML = `<p class="hf-task">先读出来，再按门铃听</p>
    <div class="md-door hf-door"><div class="grill"></div>
      ${s.blind.map((b, i) => `<div class="bl"><div class="win"><p class="nm">${artDe(b.de)}</p></div>${key('a-bell', { act: 'bell', aria: '按门铃听', r: [-3, 2, -2, 3][i % 4] })}<p class="zh" hidden>${esc(b.zh)}</p></div>`).join('')}</div>`;
  const rows = [...body.querySelectorAll('.bl')];
  acts(body, { bell: b => { const i = rows.indexOf(b.closest('.bl')), it = s.blind[i]; rows[i].querySelector('.zh').hidden = false; feel('tap'); playWord(it.say || it.de); } });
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

/* ---------- 每课的一个发音点：先看口型、先听，再读讲解 ---------- */
RENDER.pron = ({ step, body, foot, next, skin }) => {
  const c = step.card;
  skin('pn');
  body.innerHTML = `<h2 class="hf-gname">${esc(c.title)}</h2>${mouthHtml(c.mouths)}<div class="prs">${c.pairs.map((p, i) => `<button type="button" class="md-paper" data-act="pw" data-i="${i}">${artDe(p)}</button>`).join('')}</div>${pointsHtml(c)}`;
  const words = [...body.querySelectorAll('.prs button')];
  const say = async i => { words.forEach((b, k) => b.classList.toggle('on', k === i)); mo?.go(i); await playWord(c.pairs[i]); words[i].classList.remove('on'); };
  const mo = c.mouths ? bindMouth(body, c.mouths, say) : null;
  acts(body, { pw: b => say(+b.dataset.i), pt: b => playWord(b.dataset.say) });
  foot('继续', next, { arrow: true });
  setTimeout(() => body.isConnected && say(0), calm() ? 0 : 340);
};

// 群聊样子的小材料（设计第 39 轮）：读的那一屏 chatRead，和答题时贴出来的那一条 bubble，用同一种气泡。数据里填了 reading.chat 才走这里。
import { esc, lower, acts, hlClass, artDe } from './screens.js';
import { pieces } from './flow.js';
import { avatar, key, hydrate, NAME } from './art.js';
import { playLine, playWord, stop } from './audio.js';
import { calm, fx, EASE } from './feel.js';

const ME = 'Lin';
/** 一条消息。我发的在右边；别人的在左边，带头像和名字。words(t) 给了就能点词。同一个人连着发，只有第一条带头像和名字。 */
export function bubble(rd, i, { words = null } = {}) {
  const l = rd.lines[i], me = l.who === ME, more = words && i > 0 && rd.lines[i - 1].who === l.who, t = rd.chat.times[i];
  const de = words ? pieces(l.de).map(p => p.word ? `<span class="hf-w ${words(p.t) ? 'md-new' : ''}" data-act="gloss" data-w="${esc(lower(p.t))}">${esc(p.t)}</span>` : esc(p.t)).join('') : esc(l.de);
  return `<div class="msg ${me ? 'own' : ''} ${more ? 'more' : ''}" data-l="${i}">${me ? '' : more ? '<i></i>' : avatar(l.who)}<div class="col">${me || more ? '' : `<span class="md-name">${NAME[l.who]}</span>`}
    <div class="brow"><div class="bub" data-act="say"><p class="de">${de}<time>${t}</time></p><p class="md-zh">${esc(l.zh)}<time>${t}</time></p></div>${key('a-spk', { cls: 's', act: 'say', aria: '听这一句', r: me ? 4 : -4 })}</div></div></div>`;
}
/** 点气泡念那一句，念的时候喇叭在动。 */
export async function sayBubble(rd, el) {
  const m = el.closest('.msg'); m.parentNode.querySelectorAll('.msg.on').forEach(x => x.classList.remove('on'));
  m.classList.add('on'); const mine = m.dataset.k = String(Math.random());
  await playLine(rd.lines[+m.dataset.l]); if (m.dataset.k === mine) m.classList.remove('on');
}

const TICK = '<span class="bx"><svg viewBox="0 0 26 24"><path d="M3 13.5c2.4 1.6 4.4 3.8 6 6.5C13 12 17.6 6.6 23.5 3" fill="none" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></span>';
export function chatRead({ step, body, foot, next, flags, cleanup }) {
  const { lesson } = step, rd = lesson.reading, newOf = t => rd.newWords.find(w => w.forms.includes(lower(t)));
  const others = [...new Set(rd.lines.map(l => l.who))].filter(w => w !== ME);
  body.classList.add('nozh');
  body.innerHTML = `<div class="tline"><p class="hf-task">读一读，点词看意思</p><button type="button" class="md-paper sx-zh" aria-pressed="false" data-act="zh">${TICK}中文</button></div>
    <div class="hf-chat"><header><span class="pts">${[...others, ME].map(w => avatar(w)).join('')}</span><div><b>${esc(rd.chat.name)}</b><small>${[...others, ME].map(w => NAME[w]).join('、')}</small></div></header>
      <div class="log" role="log"><p class="day">${esc(rd.chat.day)}</p></div></div>`;
  const log = body.querySelector('.log'); let at = 0, timer = 0, held = false, typing = null;
  const close = () => { log.querySelectorAll('.md-gloss').forEach(x => x.remove()); log.querySelectorAll('.hf-w.on').forEach(x => x.classList.remove('on', 'md-hl', 'der', 'die', 'das', 'word')); };

  /* 消息一条条来：别人发之前先冒三个点；自己往上翻了、或者正在看词，就不跟着滚 */
  const nearEnd = () => body.scrollHeight - body.scrollTop - body.clientHeight < 60;
  const follow = was => { if (was && !log.querySelector('.md-gloss')) body.scrollTo({ top: body.scrollHeight, behavior: 'smooth' }); };
  const pop = (el, me) => el.animate([{ opacity: 0, transform: 'translateY(10px) scale(.86)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: EASE.spring, fill: 'backwards' }) && (el.style.transformOrigin = me ? '100% 100%' : '0 0');
  const put = quiet => {
    const was = nearEnd(), i = at++; typing?.remove(); typing = null;
    log.insertAdjacentHTML('beforeend', bubble(rd, i, { words: newOf })); hydrate(log);
    if (!quiet) { pop(log.lastElementChild, rd.lines[i].who === ME); fx('stick'); follow(was); }
    if (at === rd.lines.length) { flags.seen = true; foot('回答问题', next); }
  };
  const rest = () => { clearTimeout(timer); while (at < rd.lines.length) put(true); };
  const come = () => {
    if (at >= rd.lines.length) return; const l = rd.lines[at], read = 700 + (rd.lines[at - 1]?.de.length || 0) * 16;
    if (l.who === ME) { timer = setTimeout(() => { put(); come(); }, at ? read : 350); return; }
    timer = setTimeout(() => {
      const was = nearEnd();
      log.insertAdjacentHTML('beforeend', `<div class="msg wt" aria-hidden="true">${avatar(l.who)}<div class="col"><span class="md-name">${NAME[l.who]}</span><div class="bub"><i></i><i></i><i></i></div></div></div>`);
      typing = log.lastElementChild; hydrate(typing); pop(typing); follow(was);
      timer = setTimeout(() => { put(); come(); }, 900);
    }, read);
  };
  cleanup?.(() => clearTimeout(timer));
  foot('回答问题', next, { off: true });
  if (calm() || flags.seen) rest(); else come();

  acts(body, {
    zh: b => { const on = body.classList.toggle('nozh') === false; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); },
    say: b => { close(); sayBubble(rd, b); },
    word: b => playWord(b.dataset.de),
    gloss: b => {
      const was = b.classList.contains('on'), nw = newOf(b.textContent), g = lesson.gloss[b.dataset.w], row = b.closest('.brow'); close();
      // 点哪里都有声音：新词念这个词，别的词念整句
      if (nw) { stop(); playWord(nw.de); } else sayBubble(rd, b);
      if (was || !nw && !g) return;
      (nw ? [...row.querySelectorAll('.hf-w')].filter(x => newOf(x.textContent) === nw) : [b]).forEach(x => x.classList.add('on', 'md-hl', nw ? hlClass(nw.de) : 'word'));
      row.insertAdjacentHTML('afterend', `<div class="md-gloss hf-gloss ${nw ? '' : 'old'}"><div><p class="lm">${nw ? artDe(nw.de) : esc(b.textContent)}</p><p class="mn">${esc(nw ? nw.zh : g)}</p></div>${nw ? key('a-spk', { cls: 's', act: 'word', aria: '听这个词', r: 4 }).replace('<button', `<button data-de="${esc(nw.de)}"`) : ''}</div>`);
      const s = row.nextElementSibling, x = b.getBoundingClientRect(), r = s.getBoundingClientRect(); hydrate(s);
      s.style.setProperty('--x', `${Math.max(14, Math.min(x.left + x.width / 2 - r.left - 7, s.offsetWidth - 28))}px`);
      s.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' });
    },
  });
  // 不想等：点一下空白处，剩下的消息全出来
  log.parentNode.addEventListener('click', e => { if (!e.target.closest('[data-act],.md-gloss')) { close(); rest(); } });
}
/** 答题那一屏贴出来的原文：同一种气泡，点了能听。 */
export const chatQuote = (rd, i) => `<div class="hf-quote">${bubble(rd, i)}</div>`;
export const bindQuote = (body, rd) => body.querySelector('.hf-quote')?.addEventListener('click', e => { if (e.target.closest('[data-act=say]')) sayBubble(rd, e.target); });

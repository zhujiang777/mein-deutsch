// 试学课入口：首页手帐本 → 一课一屏一屏走 → 完成页。产品规则见 docs/product.md，界面规范见设计系统 README。
import { migrate, addWrong, noteMissed, noteGrammar, notePoint, ratePack, rateWrong, load, save, needsIntro, exportCode, importCode, clock, today, course, findItem, reviewQueue, completeLesson, completeDay1, partOf, completeQuiz, rateCard, submitCheck, markRead, savePlace, placeOf, blank, dayKey, KEY } from './store.js?v=31';
import { buildLesson, buildQuiz, buildReview, rulerOf, askAgain, mistake, isGrammar } from './flow.js';
import { hydrate, lessonRuler, artReady, sceneOf, seal, ico, avatar } from './art.js';
import { bigTick, fx } from './feel.js';
import { RENDER, artDe } from './screens.js';
import { coverCard } from './pages.js';
import { showSlip } from './play.js';
import './sounds.js';
import { STORY_LESSONS } from '../../data/story-lessons.js';
import { calendar } from './album.js';
import { notebook, leaveNotebook, segment, drill, drillWords, did } from './notebook.js';
import { pointOf } from './graph.js';
import { getAssessmentSecrets, setAssessmentSecrets } from '../../js/secrets.js';
import { checkAssessmentConnection, assessmentConfigured, assessmentErrorMessage } from '../../js/pronunciation-assessment.js';
import { loadManifest, stop, sfx, playWord } from './audio.js';

const app = document.getElementById('app');
let state = load(); migrate(state, clock(state));
const now = () => clock(state);
const commit = () => save(state);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const MONTHS = ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sept.', 'Okt.', 'Nov.', 'Dez.'];
const UNIT_COLOR = ['#e8b35e', '#ef907d', '#a5d3b6', '#94c3e8']; // 书签带：颜色跟单元走（illus-* 四色轮换）
const titleOf = item => item.kind === 'quiz' ? `第 ${item.unit.unit} 单元小测` : item.lesson.title;
const coverOf = item => item.kind === 'quiz' ? '单元小测' : (item.lesson.cover || item.lesson.title); // 名签上的短名
const numOf = item => item.kind === 'quiz' ? item.unit.unit : item.lesson.n;
const unitOf = item => item.kind === 'quiz' ? item.unit.unit : item.lesson.unit;
const shortOf = item => item.kind === 'quiz' ? '小测' : `第 ${item.lesson.n} 课`;
function planSteps(item) {
  const part = item.kind === 'lesson' ? partOf(state, item.lesson) : 0;
  const steps = item.kind === 'quiz' ? ['总表', '小测'] : part === 1 ? [...(item.lesson.sounds ? ['发音'] : []), '预习', '听', '精读'] : part === 2 ? [...(item.lesson.packDay === 2 ? ['数字'] : []), '练习', '听写', '跟读'] : ['预习', '听', '精读', '听写', '跟读'];
  return steps;
}
function planOf(item, hasReview) {
  const part = item.kind === 'lesson' ? partOf(state, item.lesson) : 0, steps = planSteps(item);
  const mins = item.kind === 'quiz' ? 10 : part === 1 && item.lesson.sounds ? 20 : part ? 15 : 20;
  return [...(hasReview ? ['复习'] : []), ...steps].join('<i>→</i>') + `<i>·</i>约 ${mins} 分钟`;
}

// 底栏只画一次、固定在屏幕底部：三页切换时它不动，只有选中的那团蓝色滑过去（2026-11-17 改，原来首页的底栏画在会缩放的画布里，和另两页对不上）
const nav = document.body.appendChild(Object.assign(document.createElement('nav'), { className: 'hf-tabs', hidden: true }));
nav.innerHTML = `<i class="blob"></i>${[['today', '今天', '#/'], ['heft', '手帐', '#/heft'], ['me', '我的', '#/me']].map(([k, t, href]) => `<a class="tab" data-tab="${k}" href="${href}"><svg viewBox="0 0 28 28"><use href="#t-${k}"/></svg>${t}</a>`).join('')}`;
function setTab(on) {
  const first = nav.hidden; nav.hidden = !on; nav.classList.remove('away');
  if (!on) return;
  const tab = nav.querySelector(`[data-tab=${on}]`), blob = nav.firstChild;
  nav.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t === tab));
  if (first) blob.style.transition = 'none';
  blob.style.transform = `translateX(${tab.offsetLeft + tab.offsetWidth / 2 - 22}px)`;
  if (first) { blob.offsetWidth; blob.style.transition = ''; }
}

/* ================= 第一次打开 ================= */
const INTRO_KEY = 'md.heft.intro';
function introPage(first = true) {
  const content = first ? `
    <div class="al-book"><i class="edge e1"></i><div class="al-cover">
      <i class="spine"></i><i class="dots"></i><i class="sl"></i>
      <h1 class="lab hf-task" lang="de">Mein Deutsch</h1>
      ${avatar('Lin')}
    </div></div>
    <p>你是 Lin，刚搬进德国的合租公寓。</p>` : `
    <div class="hf-intro-line" aria-hidden="true">
      <svg viewBox="0 0 34 34"><use href="#cards"/></svg>${ico('arrow')}
      <svg class="ico" viewBox="0 0 28 28"><use href="#t-heft"/></svg>${ico('arrow')}
      ${seal('', 'md-mini-seal')}
    </div>
    <h1 class="hf-h1" tabindex="-1">每天约 20 分钟</h1>
    <p>先复习，再学今天的课。</p>`;
  app.innerHTML = `<div class="md-page hf-page hf-intro"><div class="hf-body">${content}</div>
    <div class="hf-foot"><button type="button" class="md-btn wide">${first ? '往后翻' : '开始第 1 课'}</button></div></div>`;
  hydrate(app);
  app.querySelector('button').addEventListener('click', () => {
    if (first) {
      introPage(false);
      app.querySelector('h1').focus({ preventScroll: true });
      return;
    }
    localStorage.setItem(INTRO_KEY, '1');
    if (location.hash === '#/lesson/sl-01') route();
    else location.hash = '#/lesson/sl-01';
  }, { once: true });
}

/* ================= 首页：画出来的一整本手帐 ================= */
const WIN = 'M89 266H323a7 7 0 0 1 7 7V509a7 7 0 0 1 -7 7H89a7 7 0 0 1 -7 -7V273a7 7 0 0 1 7 -7Z';
const COVER = 'M32 96H352a10 10 0 0 1 10 10V556a10 10 0 0 1 -10 10H32a10 10 0 0 1 -10 -10V106a10 10 0 0 1 10 -10Z';
function home() {
  const t = today(state, now()), items = course();
  const item = t.kind === 'go' ? t.item : (t.item || items.at(-1));
  // 今天的课学完了（或全部学完了）但还有到期的复习：按钮只剩「复习」
  const reviewOnly = t.kind === 'rest' && t.reviews > 0;
  const resting = t.kind === 'rest' && !reviewOnly, d = new Date(now());
  const scene = sceneOf(item.id);
  const art = scene
    ? `${scene.svg}${(scene.labels || []).map(l => `<span class="note" style="left:${l.x * 100}%;top:${l.y * 100}%">${l.art ? `<b class="md-art ${l.art}">${l.art}</b> ` : ''}${esc(l.de.replace(/^(der|die|das) /, ''))}</span>`).join('')}`
    : '<svg viewBox="0 0 300 158" style="height:174px"><use href="#scene" width="300" height="190"/></svg>';
  const resume = item.kind === 'lesson' && placeOf(state, item.id) > 0;
  const label = reviewOnly ? (t.cards ? `复习 ${t.cards} 题` : '复习') : t.reviews ? (t.cards ? `先复习 ${t.cards} 题` : '先复习') : resume ? '接着学' : '开始今天的课';
  const plan = reviewOnly ? '复习<i>·</i>约 5 分钟' : planOf(item, t.reviews > 0);
  const stamped = t.kind === 'rest' && t.item; // 今天真的学完了一课，才盖日期章
  const lp = item.kind === 'lesson' && item.lesson.days > 1 ? state.lessons[item.id] || {} : null; // 两天课：名签上写第几天
  const days = lp ? `<p class="s">第 ${lp.done != null || (lp.d1 != null && !(t.kind === 'rest' && t.item === item)) ? 2 : 1} 天</p>` : '';
  app.innerHTML = `<div class="hf-stagewrap"><div class="hf-stage nb">
    <div class="inner"><div class="nbart">${art}</div>
      <svg class="thick" viewBox="0 0 390 844"><defs><clipPath id="wclip2"><path d="${WIN}"/></clipPath></defs><path d="${WIN}" clip-path="url(#wclip2)" fill="none" stroke="#b6d5ef" stroke-width="5" transform="translate(2 2.5)"/></svg></div>
    <div class="cover"><svg class="nbsvg" viewBox="0 0 390 844" aria-hidden="true">
      <g filter="url(#rough-s)" stroke="#2f3237" stroke-width="1.4" stroke-linejoin="round">
        <path d="M42 104H359a10 10 0 0 1 10 10V563a10 10 0 0 1 -10 10H42a10 10 0 0 1 -10 -10V114a10 10 0 0 1 10 -10Z" fill="#fffdf8"/>
        <path d="M38 100H355.5a10 10 0 0 1 10 10V559.5a10 10 0 0 1 -10 10H38a10 10 0 0 1 -10 -10V110a10 10 0 0 1 10 -10Z" fill="#fffdf8"/></g>
      <path d="M290 104V52l9 7 9 -7V104z" fill="${UNIT_COLOR[unitOf(item) % 4]}" transform="translate(1.6 1.2)"/>
      <path d="M296 62V102" stroke="#fff" stroke-opacity=".45" stroke-width="1.4" stroke-linecap="round"/>
      <g fill="none" stroke="#2f3237" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round" filter="url(#rough-s)"><path d="M290 102V52l9 7 9 -7V102"/></g>
      <path d="${COVER}" transform="translate(2.4 2)" fill="#9cc6e8"/>
      <path d="M34 98V564" stroke="#83b3dc" stroke-width="22" transform="translate(2.4 0)"/>
      <path d="${COVER}" fill="url(#dots-ink)" opacity=".045"/>
      <g fill="none" stroke="#2f3237" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" filter="url(#rough-box)">
        <path d="${COVER}"/><path d="M46 99C46.6 246 45.6 396 46.4 563"/><path d="${WIN}"/></g>
      <text x="328" y="544" text-anchor="end" class="nbprint">MEIN DEUTSCH</text></svg>
      <div class="nblabel"><p class="t">${esc(coverOf(item))}</p>${days}
        ${stamped
          ? `<svg class="erl2" viewBox="0 0 118 62"><g filter="url(#rough-s)" fill="none" stroke="#9c6214"><rect x="2" y="2" width="114" height="58" rx="4" stroke-width="2.2" stroke-dasharray="70 2 90 3 60 2 200"/><rect x="6" y="6" width="106" height="50" rx="2" stroke-width=".9"/></g><text x="59" y="27" text-anchor="middle" class="e1" filter="url(#rough-s)">ERLEDIGT</text><text x="59" y="47" text-anchor="middle" class="e2" filter="url(#rough-s)">${d.getDate()}. ${MONTHS[d.getMonth()]}</text></svg>`
          : seal(numOf(item), 'stamp')}</div>
      ${resting
        ? `<p class="donel">${t.item ? '今天学完了' : '都学完了'}${t.next ? `<small>明天 · ${shortOf(t.next)}</small>` : ''}</p>`
        : `<div class="foot"><p class="plan ${t.reviews > 0 && !reviewOnly ? 'tight' : ''}">${plan}</p><button type="button" class="md-btn wide go">${label} ${ico('arrow')}</button></div>`}
      </div></div></div>`;
  hydrate(app); fitStage();
  // 课名按名签宽度收小；收到 22px 还放不下就换成两行（设计稿按 4 个字的课名画的，实际课名最长 9 个字）
  const tt = app.querySelector('.nblabel .t');
  for (let fs = 32; fs > 22 && tt.scrollWidth > tt.clientWidth; fs -= 2) tt.style.cssText = `font-size:${fs - 2}px;line-height:${fs + 4}px`;
  if (tt.scrollWidth > tt.clientWidth) tt.classList.add('wrap');
  if (stamped && sessionStorage.getItem('hf.stamp')) { sessionStorage.removeItem('hf.stamp'); setTimeout(() => sfx('stamp'), 560); } else app.querySelector('.erl2')?.classList.add('still');
  app.querySelector('.go')?.addEventListener('click', () => {
    const nb = app.querySelector('.nb'); sfx('tap');
    nb.classList.add('press'); nav.classList.add('away');
    // 只放大封面：放大到它中间那扇窗（中心 206,391，半宽 124、半高 125）盖住整个屏幕为止；屏幕换算到画布坐标里量。内页不动
    const k = +nb.parentNode.style.getPropertyValue('--k') || 1, W = innerWidth / k, H = innerHeight / k;
    const zoom = Math.max((206 - (195 - W / 2)) / 124, (195 + W / 2 - 206) / 124, 391 / 125, (H - 391) / 125) * 1.18;
    nb.style.setProperty('--zoom', zoom.toFixed(2));
    setTimeout(() => nb.classList.add('open'), 70);
    setTimeout(() => { location.hash = t.reviews ? '#/review' : `#/${item.kind}/${item.id}`; }, 590);
  });
}
function fitStage() {
  const st = app.querySelector('.hf-stage'); if (!st) return;
  const k = Math.min(innerWidth / 390, (innerHeight - nav.offsetHeight) / 764); // 画布最下面 80 高原来是底栏的位置，现在底栏在画布外面
  st.style.transform = `scale(${k})`; st.parentNode.style.setProperty('--k', k);
}
addEventListener('resize', fitStage);

/* ================= 一课：一屏一屏走 ================= */
// keep：中途退出记住停在哪一步（只有课文课需要）。onStep(step, ok)：离开一步时把这一步的结果交出去（复习用它记卡片）。
function run({ id, steps, lesson = null, unit = null, start = 0, keep = false, back = '#/', onStep, onFinish = () => {} }) {
  let at = Math.min(start, steps.length - 1), cleanups = [], detour = [];
  const results = {}, misses = {}, flags = {};
  app.innerHTML = `<div class="md-page hf-page hf-run"><div class="md-top"><button type="button" class="x" aria-label="关闭" data-i="x"></button><div class="hf-rul"></div></div>
    <div class="hf-body"></div><div class="hf-foot"></div></div>`;
  const page = app.firstChild, body = page.querySelector('.hf-body'), footEl = page.querySelector('.hf-foot'), rul = page.querySelector('.hf-rul');
  const R = lessonRuler(rul, rulerOf(steps, 0).marks);
  const leave = () => { cleanups.forEach(f => f()); cleanups = []; stop(); };
  page.querySelector('.x').addEventListener('click', () => { leave(); if (keep) { savePlace(state, id, at); commit(); } location.hash = back; });
  function foot(label, fn, { arrow = false, off = false, sec = false } = {}) {
    if (!label) { footEl.innerHTML = ''; return; }
    footHtml(`<button type="button" class="md-btn wide ${sec ? 'sec' : ''}" ${off ? 'disabled' : ''}>${label}${arrow ? ` ${ico('arrow')}` : ''}</button>`);
    footEl.querySelector('.fi>button').addEventListener('click', () => { if (fn) fn(); }, { once: true });
  }
  // 底部整块自己写（录音键、德语字母行、两个按钮……）。返回那一块，方便接着绑按钮
  function footHtml(html) { footEl.innerHTML = `<div class="fi">${html}</div>`; hydrate(footEl); return footEl.firstChild; }
  // 两个并排的按钮：左边白、右边蓝
  function foot2(a, b) {
    footHtml(`<div class="md-two"><button type="button" class="md-btn sec">${a[0]}</button><button type="button" class="md-btn">${b[0]}</button></div>`);
    [a, b].forEach(([, fn], i) => footEl.querySelectorAll('button')[i].addEventListener('click', fn, { once: true }));
  }
  const slip = o => showSlip({ page, footEl, foot, bump }, { ...o, go: o.go || (mine => () => { if (mine === at) next(); })(at) });
  // 答对了，进度尺马上往前走一格，不等翻页
  function bump() { const r = rulerOf(steps, at), q = rulerOf(steps, Math.min(at + 1, steps.length - 1)); R.set(Math.max(r.p, q.p), r.name); }
  function next() {
    leave(); onStep?.(steps[at], results[at], misses[at]);
    if (detour.length) at = detour.shift(); else at++;
    if (at >= steps.length) { onFinish(results); return; }
    if (keep) { savePlace(state, id, at); commit(); }
    show();
  }
  // 小测结果页的「再练一次」：把没过的那几题重做一遍，再回到结果页
  const redo = list => { if (!list.length) return; detour = [...list, at]; next(); };
  async function show() {
    const step = steps[at], r = rulerOf(steps, at);
    // 每一屏换一个新的容器：上一屏挂的点击监听跟着旧容器一起丢掉
    const fresh = body.cloneNode(false); page.replaceChild(fresh, page.querySelector('.hf-body')); page.className = 'md-page hf-page hf-run';
    const fade = () => fresh.classList.toggle('more', fresh.scrollHeight - fresh.scrollTop - fresh.clientHeight > 6);
    fresh.addEventListener('scroll', fade, { passive: true }); const ro = new ResizeObserver(fade), mo = new MutationObserver(fade); ro.observe(fresh); mo.observe(fresh, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] }); cleanups.push(() => { ro.disconnect(); mo.disconnect(); });
    rul.style.visibility = step.type === 'finish' || step.type === 'quizResult' || step.type === 'nbOver' ? 'hidden' : ''; R.set(r.p, r.name);
    footEl.innerHTML = ''; page.dataset.step = step.type;
    const mine = at;
    await RENDER[step.type]({ back, state, save: commit, again: route, lesson: step.lesson || lesson, unit, step, body: fresh, foot, foot2, footHtml, slip, bump, footEl, skin: (cls = '') => { page.className = `md-page hf-page hf-run p34 ${cls}`; }, redo, next: () => { if (mine === at) next(); }, flags: (flags[at] ||= {}), exit: () => { leave(); if (keep) { savePlace(state, id, at + 1); commit(); } location.hash = back; }, result: (ok, miss) => { results[at] = ok; misses[at] = miss; }, results, steps, cleanup: f => cleanups.push(f) });
    hydrate(page);
  }
  show();
}

/** 这道题考的是哪一条语法，就把对错记到那一条上（手帐的「常错」）。 */
const notedPoint = (id, step, ok) => { const p = pointOf(id, step); if (p && ok != null) notePoint(state, p, ok === true); };
/** 上课、做总表练习时记下没做对的：词早点再来，别的题明天原题再做；语法题累计对错。 */
const learn = (id, lesson) => (step, ok, miss) => {
  if (ok == null || step.counts || step.seg === 'sound' || step.seg === 'preview') return; // 发音和预习只是先见一面，不记错
  if (isGrammar(step)) noteGrammar(state, id, ok);
  notedPoint(id, step, ok);
  if (!ok && step.type === 'ex') {
    const m = mistake(lesson, step), words = miss?.length ? (lesson?.words || []).filter(w => miss.includes(w.de)).map(w => w.de) : m.words;
    if (m.keep) addWrong(state, id, step.ex.id, now());
    if (words.length && state.lessons[id]?.done == null) noteMissed(state, id, words);
  }
  commit();
};
function lessonPage(id, at) {
  const item = findItem(id); if (!item || !item.lesson.lines) { location.hash = '#/'; return; }
  const lesson = item.lesson, done = state.lessons[id]?.done != null, part = partOf(state, lesson);
  run({
    id, lesson, keep: true, onStep: learn(id, lesson), steps: buildLesson(lesson, part), start: at != null ? +at : done ? 0 : placeOf(state, id), // #/lesson/sl-01/12 直接跳到第 12 步（调试用）
    onFinish: () => { if (!done) sessionStorage.setItem('hf.stamp', '1'); (part === 1 ? completeDay1 : completeLesson)(state, lesson, now()); commit(); location.hash = '#/'; },
  });
}
function quizPage(id, at) {
  const item = findItem(id); if (!item) { location.hash = '#/'; return; }
  const steps = buildQuiz(item.unit);
  run({ id, unit: item.unit, steps, start: +at || 0, onStep: learn(id, null), onFinish: results => { completeQuiz(state, item.unit, steps.map((s, i) => s.counts ? results[i] ?? null : undefined).filter(x => x !== undefined), now()); commit(); location.hash = '#/'; } });
}

/* ================= 记录、我的 ================= */
const WEEK = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
function logPage() {
  const days = Object.keys(state.log).sort().reverse(), todayK = dayKey(now());
  const entry = e => {
    if (e.type === 'review') return `<div class="e"><span class="ic"><svg viewBox="0 0 34 34"><use href="#cards"/></svg></span><div>${e.n ? `复习 ${esc(e.n)} 题` : '复习'}</div></div>`;
    const it = findItem(e.id); if (!it) return '';
    return `<div class="e"><span class="ic">${seal(numOf(it), 'md-mini-seal')}</span><div>${it.kind === 'quiz' ? esc(titleOf(it)) : `${shortOf(it)} · ${esc(it.lesson.title)}`}</div></div>`;
  };
  // 只列学过的日子，按月分组；没学的日子不出现
  const months = [];
  for (const k of days) {
    const d = new Date(`${k}T12:00`), m = k.slice(0, 7);
    if (months.at(-1)?.m !== m) months.push({ m, d, rows: [] });
    months.at(-1).rows.push(`<div class="lg ${k === todayK ? 'today' : ''}"><div class="dt"><b>${d.getDate()}</b><span>${k === todayK ? '今天' : WEEK[d.getDay()]}</span></div><div>${state.log[k].map(entry).join('')}</div></div>`);
  }
  app.innerHTML = `<div class="md-page hf-page tabbed"><a class="md-more al-back" href="#/me">${ico('arrow')}<u>我的</u></a>${months.length ? months.map(g => `<div class="hf-calh"><h2>${g.d.getMonth() + 1} 月</h2><span>${g.d.getFullYear()}</span></div><div class="md-log">${g.rows.join('')}</div>`).join('') : '<div class="hf-calh"><h2>学习记录</h2></div><p class="md-cap">还没有记录</p>'}
    </div>`;
  hydrate(app);
}
function mePage() {
  const sec = getAssessmentSecrets();
  app.innerHTML = `<div class="md-page hf-page tabbed">${calendar(state, now(), { numOf, findItem })}<h1 class="hf-h1 sub">课程</h1>
    <div class="hf-toc">${course().map(i => { const done = (i.kind === 'quiz' ? state.quiz[i.id] : state.lessons[i.id])?.done != null; return `<a class="it ${done ? 'done' : ''}" href="#/${i.kind}/${i.id}"><span class="n">${i.kind === 'quiz' ? '测' : numOf(i)}</span><span class="t">${esc(titleOf(i))}</span>${done ? `<svg class="tick" viewBox="0 0 26 24"><use href="#tick"/></svg>` : ''}</a>`; }).join('')}</div>
    <h1 class="hf-h1 sub">发音评分</h1>
    <p class="md-cap hf-as" aria-live="polite">${assessmentConfigured() ? '已设置' : '还没设置'}</p>
    <div class="hf-dev"><button type="button" class="md-btn sec" data-act="test">测试评分</button><button type="button" class="md-btn sec" data-act="set">设置</button></div>
    <form class="hf-set" hidden><label>服务地址<input name="endpoint" type="url" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(sec.endpoint)}"></label>
      <label>访问码<input name="code" type="password" autocomplete="off" placeholder="${sec.accessCode ? '已保存，不改就留空' : ''}"></label><button type="submit" class="md-btn">保存</button></form>
    <h1 class="hf-h1 sub">换手机</h1>
    <div class="hf-dev"><button type="button" class="md-btn sec" data-act="copy">复制进度口令</button><button type="button" class="md-btn sec" data-act="paste">粘贴口令</button></div>
    <div class="hf-set" id="progress-export" hidden><textarea readonly aria-label="复制进度口令"></textarea></div>
    <form class="hf-set" id="progress-import" hidden><textarea aria-label="粘贴口令" autocapitalize="off" spellcheck="false"></textarea><button type="submit" class="md-btn">用这段口令</button></form>
    <p class="md-cap hf-devcap" id="progress-status" aria-live="polite"></p>
    <h1 class="hf-h1 sub">试学</h1>
    <div class="hf-dev"><button type="button" class="md-btn sec" data-act="day">进入下一天</button><button type="button" class="md-btn sec" data-act="reset">清空试学进度</button></div>
    <p class="md-cap hf-devcap">${state.shift ? `已往后拨 ${esc(state.shift)} 天` : ''}</p>
    <section class="hf-privacy"><h1 class="hf-h1 sub">隐私</h1>
    <p class="md-cap">学习进度只存在这台手机的浏览器里，清除浏览器数据就没了；换手机前先复制进度口令。</p>
    <p class="md-cap">跟读录音只在打分时发到评分服务，打完不保存。</p></section>
    </div>`;
  const status = app.querySelector('.hf-as'), form = app.querySelector('.hf-set');
  const exportBox = app.querySelector('#progress-export'), importForm = app.querySelector('#progress-import');
  const progressStatus = app.querySelector('#progress-status'), input = importForm.querySelector('textarea');
  app.querySelector('[data-act=copy]').addEventListener('click', async () => {
    importForm.hidden = true;
    exportBox.hidden = true;
    progressStatus.textContent = '';
    const code = exportCode(state);
    try {
      await navigator.clipboard.writeText(code);
      if (importForm.hidden) progressStatus.textContent = '已复制';
    } catch {
      if (!importForm.hidden) return;
      exportBox.hidden = false;
      const output = exportBox.querySelector('textarea');
      output.value = code;
      output.focus();
      output.select();
      progressStatus.textContent = '长按复制';
    }
  });
  app.querySelector('[data-act=paste]').addEventListener('click', () => {
    exportBox.hidden = true;
    progressStatus.textContent = '';
    importForm.hidden = false;
    input.focus();
  });
  importForm.addEventListener('submit', e => {
    e.preventDefault();
    let imported;
    try { imported = importCode(input.value); migrate(imported, clock(imported)); }
    catch { progressStatus.textContent = '口令不对'; return; }
    progressStatus.textContent = '';
    if (!confirm('用这段口令替换本机进度？')) return;
    state = save(imported);
    location.hash = '#/';
  });
  app.querySelector('[data-act=day]').addEventListener('click', () => { state.shift = (state.shift || 0) + 1; commit(); location.hash = '#/'; });
  app.querySelector('[data-act=reset]').addEventListener('click', () => { if (confirm('清空试学课的全部进度？')) { localStorage.removeItem(KEY); state = blank(); location.hash = '#/'; } });
  app.querySelector('[data-act=set]').addEventListener('click', () => { form.hidden = !form.hidden; });
  form.addEventListener('submit', e => {
    e.preventDefault();
    setAssessmentSecrets({ endpoint: form.endpoint.value, accessCode: form.code.value || getAssessmentSecrets().accessCode });
    form.hidden = true; form.code.value = ''; status.textContent = assessmentConfigured() ? '已保存' : '还没设置';
  });
  // 先看服务通不通（地址、访问码），通了再去说一句真的评一次
  app.querySelector('[data-act=test]').addEventListener('click', async () => {
    status.textContent = '正在连接';
    try { await checkAssessmentConnection(); location.hash = '#/me/score'; }
    catch (err) { status.textContent = assessmentErrorMessage(err); if (err?.code === 'not-configured') form.hidden = false; }
  });
  hydrate(app);
}
function scoreTest() {
  const lesson = { role: 'Lin', lines: [{ who: 'Lin', de: 'Hallo! Ich bin Lin.', zh: '嗨！我是 Lin。' }] };
  run({ id: 'score-test', lesson, back: '#/me', steps: [{ seg: 'test', type: 'shadow', i: 0, detail: true }], onFinish: () => { location.hash = '#/me'; } });
}

/* ================= 复习：到期的卡 → 课后小材料 → 隔天检查，做完直接进今天的课 ================= */
function reviewPage() {
  const queue = reviewQueue(state, now());
  const after = () => { const t = today(state, now()); if (t.kind === 'go') nextUp(t.item, [...again]); else location.replace('#/'); }, again = new Set();
  if (!queue.length) { after(); return; }
  const pool = course().filter(i => i.kind === 'lesson' && state.lessons[i.id]?.done != null).flatMap(i => (i.lesson.words || []).map(word => ({ lesson: i.lesson, word })));
  const steps = buildReview(queue, id => findItem(id).lesson || {}, { seed: Math.floor(now() / 86400000), pool });
  run({
    id: 'review', steps, onFinish: after,
    onStep: (step, ok) => {
      if (step.again) return; // 最后再来一次的题：只练，不改排期
      if (ok != null) {
        if (step.type === 'rvCard') rateCard(state, step.key, ok, now());
        else if (step.type === 'rvPack') ratePack(state, step.key, ok, now());
        else if (step.wrong) { rateWrong(state, step.wrong, ok, now()); notedPoint(null, step, ok); }
        if (ok !== true) { askAgain(steps, step); if (step.type === 'rvCard') again.add(step.word.de); }
      }
      if (step.read) markRead(state, step.read, now());
      else if (step.check) submitCheck(state, step.check, ok !== false, now()); // 评分连不上不算没过
      commit();
    },
  });
}

/* ================= 复习完 → 今天的课：翻过一页，露出这一课的封面 ================= */
function nextUp(item, again) {
  const plan = planSteps(item), part = item.kind === 'lesson' ? partOf(state, item.lesson) : 0;
  app.innerHTML = `<div class="md-page hf-page hf-run p34 bt"><div class="md-top"></div><div class="hf-body">
    <div class="rdone"><p class="hd">${bigTick('big')}<b>复习完了</b></p>${again.length ? `<p class="again"><span>明天再考</span>${again.slice(0, 6).map(w => `<button type="button" class="wd" data-w="${esc(w)}">${artDe(w)}</button>`).join('')}</p>` : ''}</div>
    ${coverCard({ id: item.id, no: item.kind === 'quiz' ? '小测' : `${shortOf(item)}${part ? ` · 第 ${part} 天` : ''}`, title: titleOf(item), plan, leaf: true })}</div>
    <div class="hf-foot"><div class="fi col"><button type="button" class="md-btn wide main">开始今天的课</button><button type="button" class="md-btn sec wide">今天先到这</button></div></div></div>`;
  hydrate(app); setTimeout(() => app.querySelector('.leaf') && fx('flip'), 420);
  app.querySelectorAll('[data-w]').forEach(b => { b.onclick = () => playWord(b.dataset.w); });
  app.querySelector('.main').onclick = () => { location.replace(`#/${item.kind}/${item.id}`); };
  app.querySelector('.sec').onclick = () => { location.replace('#/'); };
}

/* ================= 手帐：看的几页在 notebook.js，练习和“只挑一个环节”走上课那一套 ================= */
function heftPage(parts) {
  const [k, a, b] = parts.map(decodeURIComponent), job = k === 'drill' ? drill(state, a) : k === 'words' ? drillWords(state, Math.floor(now() / 86400000)) : k === 's' ? segment(state, +a, b) : null;
  if (['drill', 'words', 's'].includes(k) && !job) { location.replace('#/heft'); return; }
  if (!job) { notebook(app, state, parts, commit); return; }
  run({ id: 'heft', ...job,
    onStep: k === 's' ? learn(job.lesson.id, job.lesson) : (step, ok) => { if (ok == null || step.type !== 'ex') return; notedPoint(job.from, step, ok); commit(); },
    onFinish: () => { if (k === 's') did.add(`${a}/${b}`); location.replace(job.back); } });
}

/* ================= 路由 ================= */
function route() {
  document.querySelector('.md-pull')?.remove();
  stop();
  const [, name, id, at] = location.hash.split('/'), parts = location.hash.split('/').slice(2).filter(Boolean);
  if (name !== 'heft' || ['drill', 'words', 's'].includes(id)) leaveNotebook();
  app.onclick = null;
  if (needsIntro(state, localStorage.getItem(INTRO_KEY) === '1')) {
    setTab('');
    introPage();
    return;
  }
  setTab(!name ? 'today' : name === 'heft' ? (parts.length || state.fresh ? '' : 'heft') : name === 'log' || (name === 'me' && id !== 'score') ? 'me' : '');
  if (name === 'lesson') lessonPage(id, at);
  else if (name === 'quiz') quizPage(id, at);
  else if (name === 'log') logPage();
  else if (name === 'heft') heftPage(parts);
  else if (name === 'me') (id === 'score' ? scoreTest : mePage)();
  else if (name === 'review') reviewPage();
  else home();
}
addEventListener('hashchange', route);
Promise.all([artReady, loadManifest(), document.fonts?.ready]).then(route);

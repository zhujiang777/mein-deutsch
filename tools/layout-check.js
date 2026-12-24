// 排版检查：把每一课、每次小测的每一屏都打开一遍，找出横向溢出、字压字、中文竖排、被底部按钮挡住的内容。
// 在本机预览里跑（见 docs/engineering.md）：打开 /heft/，把窗口调到要查的宽度，在页面里执行
//   const { check } = await import('/tools/layout-check.js'); await check()
// 复习题和词卡另跑：const { checkWords } = await import('/tools/layout-check.js'); await checkWords()（先打开任意一课，首页上跑不了）
// 首页封面另跑：const { checkHome } = await import('/tools/layout-check.js'); await checkHome()
// 会临时改学习进度（全部学完才看得到每一屏），查完还原。check({ only: ['sl-06'] }) 只查几课。
import { course, blank, save, load, completeLesson, completeQuiz, partOf } from '../heft/js/store.js';
import { buildLesson, buildQuiz } from '../heft/js/flow.js';

const wait = ms => new Promise(r => setTimeout(r, ms));
/** 检查时后台报的错也算问题。 */
const errors = out => { const f = e => { const m = String(e.reason?.stack || e.message || e.reason).split('\n').slice(0, 3).join(' '); if (!/排版检查时不放声音/.test(m)) out.push(`报错 ${location.hash}  ${m}`); }; addEventListener('error', f); addEventListener('unhandledrejection', f); return () => { removeEventListener('error', f); removeEventListener('unhandledrejection', f); }; };
const seen = el => { const s = getComputedStyle(el); return s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0.05; };
/** 每一段文字在屏幕上占的位置。 */
function textBoxes(root) {
  const out = [], w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const n = w.currentNode, el = n.parentElement;
    if (!n.data.trim() || el.closest('svg,[hidden],.ghost,.hf-foot') || !el.getClientRects().length || !seen(el)) continue;
    const r = document.createRange(); r.selectNodeContents(n);
    out.push({ n, el, text: n.data.trim(), rects: [...r.getClientRects()].filter(b => b.width > 1), size: parseFloat(getComputedStyle(el).fontSize) });
  }
  return out;
}
/** 整天的流程连成一串（每天都一样，哪一页都不写）。 */
const DAYPLAN = /预习.{0,8}精读|练习.{0,8}听写.{0,8}跟读/s;
/** 这张画是不是真的有东西：至少有一笔有大小、有颜色。 */
const drawn = svg => svg.getBoundingClientRect().width > 8 && [...svg.querySelectorAll('path,circle,ellipse,rect,line,polyline,polygon,text')].some(x => { if (x.closest('defs,clipPath,mask')) return false; const b = x.getBBox(), c = getComputedStyle(x); return Math.max(b.width, b.height) > 4 && (c.fill !== 'none' || c.stroke !== 'none'); });
/** 该有画却是空的：看图题、词卡、完成页、手帐里放贴纸的地方。 */
const emptyPics = page => [...page.querySelectorAll('.pc,.s-pic>span,.sta .s-in,.un .im')].filter(el => el.getClientRects().length && !([...el.querySelectorAll('svg')].some(drawn))).map(el => `贴纸是空的：${(el.closest('.kk,.s-pic,.sta,.un,button') || el).textContent.trim().replace(/\s+/g, ' ').slice(0, 24) || (page.querySelector('.task')?.textContent ?? '')}`);
/** 场景画上的词签：完整落在画里，而且就在画师定的位置上（left / top）。win 是看得见的那一块。 */
function badLabels(art, labels, win) {
  const a = art.getBoundingClientRect(), kx = a.width / art.offsetWidth, ky = a.height / art.offsetHeight, out = [];
  for (const el of labels) {
    const b = el.getBoundingClientRect(), t = el.textContent.trim(), dx = b.left - a.left - parseFloat(el.style.left) / 100 * art.offsetWidth * kx, dy = b.top - a.top - parseFloat(el.style.top) / 100 * art.offsetHeight * ky;
    if (b.left < win.left - 1 || b.right > win.right + 1 || b.top < win.top - 1 || b.bottom > win.bottom + 1) out.push(`词签出了画：${t}`);
    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) out.push(`词签离开了原位：${t}（偏 ${Math.round(dx)}, ${Math.round(dy)}）`);
  }
  return out;
}
export function inspect(page, stay = false) {
  const bad = [], W = document.documentElement.clientWidth, view = page.querySelector('.hf-body')?.getBoundingClientRect();
  // 滚出去、被裁掉的字不算
  const boxes = textBoxes(page).map(b => ({ ...b, rects: b.rects.filter(r => !view || !b.el.closest('.hf-body') || (r.bottom > view.top + 2 && r.top < view.bottom - 2)).map(r => view && b.el.closest('.hf-body') ? new DOMRect(r.x, Math.max(r.y, view.top), r.width, Math.min(r.bottom, view.bottom) - Math.max(r.y, view.top)) : r) })).filter(b => b.rects.length);
  if (document.documentElement.scrollWidth > W + 1) bad.push(`整页能左右拖（${document.documentElement.scrollWidth} > ${W}）`);
  for (const b of boxes) {
    if (b.rects.some(r => r.right > W + 1 || r.left < -1)) bad.push(`字出屏：${b.text.slice(0, 24)}`);
    const cjk = (b.text.match(/[\u4e00-\u9fff]/g) || []).length, lines = new Set(b.rects.map(r => Math.round(r.top))).size;
    if (cjk >= 2 && lines >= 2 && Math.max(...b.rects.map(r => r.width)) < b.size * 2.2) bad.push(`中文竖排：${b.text.slice(0, 24)}`);
  }
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i], b = boxes[j];
    if (a.el.contains(b.el) && a.el !== b.el || b.el.contains(a.el)) continue;
    if (a.rects.some(p => b.rects.some(q => Math.min(p.right, q.right) - Math.max(p.left, q.left) > 2 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > Math.min(p.height, q.height) * 0.45))) bad.push(`字压字：${a.text.slice(0, 16)} / ${b.text.slice(0, 16)}`);
  }
  bad.push(...emptyPics(page));
  // 只有图标的喇叭压在字上（图标不是字，上面那条查不到）
  for (const k of page.querySelectorAll('.md-key')) {
    if (k.textContent.trim() || !k.getClientRects().length) continue;
    const g = (k.querySelector('svg') || k).getBoundingClientRect(), clip = view && k.closest('.hf-body'); // 滚到顶栏后面、被裁掉的不算
    const r = clip ? { left: g.left, right: g.right, top: Math.max(g.top, view.top), bottom: Math.min(g.bottom, view.bottom) } : g, hit = boxes.find(b => !k.contains(b.el) && !b.el.closest('.md-key') && b.rects.some(q => Math.min(r.right, q.right) - Math.max(r.left, q.left) > 3 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 4));
    if (hit) bad.push(`喇叭压字：${hit.text.slice(0, 24)}`);
  }
  if (!stay && DAYPLAN.test(page.textContent)) bad.push('写了整天的流程');
  for (const art of page.querySelectorAll('.scn:not(.mini)')) if (art.offsetWidth) bad.push(...badLabels(art, art.querySelectorAll(':scope>span'), art.getBoundingClientRect()));
  // 滚到底，最后一样内容还被底部按钮压着
  const foot = page.querySelector('.hf-foot'), body = page.querySelector('.hf-body');
  if (foot?.offsetHeight && body && !stay) {
    if (body.scrollWidth > body.clientWidth + 1) bad.push(`内容能左右拖（${body.scrollWidth} > ${body.clientWidth}）`);
    if (foot.getBoundingClientRect().bottom > innerHeight + 1) bad.push('底部按钮出屏');
    if (body.clientHeight < 90) bad.push(`中间只剩 ${body.clientHeight} 高`);
    body.scrollTop = 1e6; const top = foot.getBoundingClientRect().top;
    const low = [...textBoxes(body).flatMap(b => b.rects.map(r => ({ y: r.bottom, t: b.text }))), ...[...body.querySelectorAll('button')].filter(b => b.getClientRects().length && seen(b)).map(b => ({ y: b.getBoundingClientRect().bottom, t: b.textContent.trim() || b.getAttribute('aria-label') }))].sort((a, b) => b.y - a.y)[0];
    if (low && low.y > top + 2) bad.push(`被底部按钮挡住：${String(low.t).slice(0, 20)}`);
    body.scrollTop = 0;
  }
  return [...new Set(bad)];
}
/** 随便答一下这一题，看答完的样子（批改条、红笔）。不是题目返回 false。 */
async function answer(page) {
  const $ = s => page.querySelector(s), go = () => page.querySelector('.hf-foot .fi .md-btn');
  if ($('.op')) { [...page.querySelectorAll('.op')].at(-1).click(); if (page.querySelector('.see')) { await wait(60); return true; } go().click(); }
  else if ($('.hf-bank')) { [...page.querySelectorAll('.hf-bank button')].reverse().forEach(b => b.click()); go().click(); }
  else if ($('.nmi input')) { const i = $('.nmi input'); i.value = 'Jörg Weiß'; i.dispatchEvent(new Event('input')); }
  else if ($('.um')) { page.querySelectorAll('.hf-body :is(input,textarea)').forEach(i => { i.value = i.matches('textarea') ? 'Auf Wiedersehn und bis morgen früh um halb acht' : 'Wiedersehn'; i.dispatchEvent(new Event('input')); }); page.querySelector('.um .md-btn').click(); }
  else if ($('.hf-pr2')) go().click();
  else return false;
  await wait(60); return true;
}
/** 检查时当作“减少动态效果”：不等动画，直接看结果。 */
const still = () => { const was = window.matchMedia; window.matchMedia = q => /reduced-motion/.test(q) ? { matches: true, addEventListener() {} } : was.call(window, q); return () => { window.matchMedia = was; }; };
export async function check({ only = null, pause = 55 } = {}) {
  const was = localStorage.getItem('md.heft.v1'), play = HTMLMediaElement.prototype.play, out = [], undo = still(), stopErr = errors(out);
  HTMLMediaElement.prototype.play = () => Promise.reject(new Error('排版检查时不放声音'));
  let n = 0;
  try {
    for (const it of course()) {
      if (only && !only.includes(it.id)) continue;
      const steps = it.kind === 'quiz' ? buildQuiz(it.unit) : buildLesson(it.lesson, partOf(load(), it.lesson));
      for (let at = 0; at < steps.length; at++) {
        const want = `#/${it.kind}/${it.id}/${at}`; location.hash = want; await wait(pause);
        // 跳得太快浏览器会把跳转吞掉，查到的就是上一屏：等到真的翻到这一屏再查
        for (let k = 0; k < 40 && (location.hash !== want || document.querySelector('.hf-page')?.dataset.step !== steps[at].type); k++) { await wait(300); if (location.hash !== want) location.hash = want; }
        if (document.querySelector('.hf-page')?.dataset.step !== steps[at].type) { out.push(`${it.id}/${at} 没翻到这一屏`); continue; } document.getAnimations().forEach(a => { try { a.finish(); } catch { /* 循环动画 */ } });
        const page = document.querySelector('.hf-page'); n++;
        for (const b of page ? inspect(page) : ['没画出来']) out.push(`${it.id}/${at} ${steps[at].type}${steps[at].ex ? `·${steps[at].ex.type}` : ''}${steps[at].part ? `·${steps[at].part}` : ''}  ${b}`);
        if (page && await answer(page)) { document.getAnimations().forEach(a => { try { a.finish(); } catch { /* 循环动画 */ } }); n++; for (const b of inspect(document.querySelector('.hf-page'))) out.push(`${it.id}/${at} ${steps[at].type} 答完  ${b}`); }
      }
    }
  } finally { stopErr(); undo(); HTMLMediaElement.prototype.play = play; if (was) localStorage.setItem('md.heft.v1', was); location.hash = '#/'; }
  return { width: innerWidth, screens: n, bad: out };
}
/** 查之前先造一份“全部学完”的进度并刷新页面，这样两天课也能看到每一屏。seed({ upTo: 0 }) = 什么都没学：手帐两种进度都要查。 */
export function seed({ upTo = Infinity } = {}) {
  const s = blank(), D = 86400000; let t = Date.now() - 90 * D;
  for (const it of course().slice(0, upTo)) { t += D; it.kind === 'quiz' ? completeQuiz(s, it.unit, [], t) : completeLesson(s, it.lesson, t); }
  save(s); localStorage.setItem('md.heft.intro', '1'); location.reload();
}

/**
 * 首页封面：每一课、每次小测各看一次。词签要完整落在封面的窗口里、就在画师定的位置上、互不相压。
 * 在一个同样大小的小窗里逐课打开首页，所以从哪一页开始跑都行；要查别的宽度：checkHome({ width: 360 })。
 */
export async function checkHome({ width = innerWidth, height = innerHeight } = {}) {
  const was = localStorage.getItem('md.heft.v1'), intro = localStorage.getItem('md.heft.intro'), out = [], items = course(), D = 86400000, f = document.createElement('iframe'); let n = 0, labels = 0;
  f.style.cssText = `position:fixed;left:0;top:0;z-index:99;border:0;background:#fff;width:${width}px;height:${height}px`; document.body.append(f);
  try {
    localStorage.setItem('md.heft.intro', '1');
    for (let k = 0; k < items.length; k++) {
      const s = blank(); let t = Date.now() - 90 * D, page = null;
      for (const it of items.slice(0, k)) { t += D; it.kind === 'quiz' ? completeQuiz(s, it.unit, [], t) : completeLesson(s, it.lesson, t); }
      save(s); f.src = `${new URL('../heft/', import.meta.url)}?check=${k}#/`; await new Promise(r => { f.onload = r; });
      for (let i = 0; i < 100 && !(page = f.contentDocument.querySelector('.hf-stage')); i++) await wait(50);
      if (!page) { out.push(`${items[k].id} 封面没画出来`); continue; }
      await wait(60); n++;
      const art = page.querySelector('.nbart'), notes = [...art.querySelectorAll('.note')], path = page.querySelector('.thick>path'), b = path.getBBox(), m = path.ownerSVGElement.getScreenCTM();
      const win = { left: b.x * m.a + m.e, right: (b.x + b.width) * m.a + m.e, top: b.y * m.d + m.f, bottom: (b.y + b.height) * m.d + m.f };
      const bad = badLabels(art, notes, win); labels += notes.length;
      if (!art.querySelector('svg')) bad.push('封面没有画');
      if (DAYPLAN.test(page.textContent)) bad.push('写了整天的流程');
      if (items[k].kind === 'lesson' && !notes.length) bad.push('封面没有词签');
      const box = notes.map(x => x.getBoundingClientRect());
      for (let i = 0; i < box.length; i++) for (let j = i + 1; j < box.length; j++) if (Math.min(box[i].right, box[j].right) - Math.max(box[i].left, box[j].left) > 2 && Math.min(box[i].bottom, box[j].bottom) - Math.max(box[i].top, box[j].top) > 4) bad.push(`词签相压：${notes[i].textContent} / ${notes[j].textContent}`);
      if (box.some(r => r.left < 0 || r.right > width)) bad.push('词签出屏');
      for (const x of bad) out.push(`${items[k].id} 封面  ${x}`);
    }
  } finally { f.remove(); was ? localStorage.setItem('md.heft.v1', was) : localStorage.removeItem('md.heft.v1'); if (!intro) localStorage.removeItem('md.heft.intro'); }
  return { width, screens: n, labels, bad: out };
}

/** 每个重点词的每一种复习题、答完翻到的词卡、每一组词包，都画一遍查一次。 */
export async function checkWords({ pause = 12 } = {}) {
  const { STORY_LESSONS } = await import('../data/story-lessons.js');
  const { packGroups, kindOf, entry } = await import('../heft/js/flow.js');
  const { RENDER } = await import('../heft/js/screens.js'); await import('../heft/js/screens2.js');
  const { hydrate } = await import('../heft/js/art.js');
  if (!document.querySelector('.hf-page')) throw new Error('先打开任意一课（如 #/lesson/sl-05/0）再跑 checkWords');
  const play = HTMLMediaElement.prototype.play, app = document.querySelector('.hf-page').parentNode, was = app.innerHTML, out = []; let n = 0, pics = 0;
  HTMLMediaElement.prototype.play = () => Promise.reject(new Error('排版检查时不放声音'));
  const pool = STORY_LESSONS.flatMap(l => (l.words || []).map(word => ({ lesson: l, word })));
  const { showSlip } = await import('../heft/js/play.js'), undo = still();
  const draw = async (type, step, name) => {
    app.innerHTML = '<div class="md-page hf-page hf-run"><header class="md-top"></header><div class="hf-body"></div><div class="hf-foot"></div></div>';
    const page = app.firstChild, footEl = page.querySelector('.hf-foot'), body = page.querySelector('.hf-body');
    const footHtml = html => { footEl.innerHTML = `<div class="fi">${html}</div>`; hydrate(footEl); return footEl.firstChild; };
    const foot = label => { if (label) footHtml(`<button type="button" class="md-btn wide">${label}</button>`); else footEl.innerHTML = ''; };
    const see = async part => { hydrate(page); await wait(pause); document.getAnimations().forEach(a => { try { a.finish(); } catch { /* 循环动画 */ } }); n++; for (const b of inspect(page)) out.push(`${name} ${part}  ${b}`); };
    await RENDER[type]({ step, lesson: step.lesson, body, footEl, foot, footHtml, slip: o => showSlip({ page, footEl, foot }, { go() {}, ...o }), skin: (c = '') => { page.className = `md-page hf-page hf-run p34 ${c}`; }, bump() {}, next() {}, result() {}, cleanup() {} }); await see('题');
    if (type === 'rvCard' && (step.kind === 'mean' || step.kind === 'type') && await answer(page)) await see('词卡');
  };
  try {
    for (const { lesson, word } of pool) for (const kind of ['mean', 'hear', 'pic', 'gap', 'art', 'type']) {
      if ((kind === 'pic' && ![0, 1].some(seed => kindOf(lesson, word, 1, seed) === 'pic')) || (kind === 'art' && !entry(word.de).art)) continue;
      await draw('rvCard', { lesson, word, kind, pool, seed: 0 }, `${lesson.id} ${word.de} ${kind}`); if (kind === 'pic') pics++;
    }
    for (const l of STORY_LESSONS) for (const g of packGroups(l)) for (const kind of ['match', 'hear']) await draw('rvPack', { lesson: l, group: g, kind }, `${g.key} ${kind}`);
  } finally { undo(); HTMLMediaElement.prototype.play = play; app.innerHTML = was; }
  return { width: innerWidth, screens: n, pics, bad: out };
}

/** 手帐：第一屏、每个单元、每一条、每一课、四个目录、每个词，各画一遍查一次。先跑 seed()。 */
export async function checkBook({ pause = 60 } = {}) {
  const { UNITS, nodesOf, PLAN, lessonOf } = await import('../heft/js/graph.js'), undo = still(), play = HTMLMediaElement.prototype.play, out = [], stopErr = errors(out); let n = 0;
  HTMLMediaElement.prototype.play = () => Promise.reject(new Error('排版检查时不放声音'));
  const ls = Object.keys(PLAN).map(Number), e = encodeURIComponent;
  const pages = ['', ...UNITS.map(u => `u/${u.n}`), ...['gm', 'wd', 'pr', 'tp'].map(k => `i/${k}`), 'c/0', 'c/1', 'c/2', 't/1', 't/2', 't/3', 't/4', 't/5', ...ls.map(k => `l/${k}`), ...ls.flatMap(k => nodesOf(k).map(x => `p/${e(x.id)}`)), ...ls.flatMap(k => (lessonOf(k)?.words || []).map((_, i) => `w/${k}/${i}`)), 's/9/listen', 's/9/cards/', 's/12/dict', 's/12/shadow'];
  try {
    for (const h of pages) {
      const want = `#/heft${h ? `/${h}` : ''}`; let page = null;
      document.querySelector('.hf-page')?.setAttribute('data-old', '1'); location.hash = want; await wait(pause);
      for (let k = 0; k < 40 && (!(page = document.querySelector('.hf-page:not([data-old])')) || location.hash !== want); k++) { await wait(200); if (location.hash !== want) location.hash = want; }
      if (!page) { out.push(`${h} 没画出来`); continue; }
      document.getAnimations().forEach(a => { try { a.finish(); } catch { /* 循环动画 */ } }); n++;
      const body = page.querySelector('.hf-body');
      for (let y = 0; ; y += body.clientHeight - 40) { body.scrollTop = y; for (const b of inspect(page, true)) out.push(`${h || '第一屏'}  ${b}`); if (y + body.clientHeight >= body.scrollHeight - 2) break; }
    }
  } finally { stopErr(); undo(); HTMLMediaElement.prototype.play = play; location.hash = '#/'; }
  return { width: innerWidth, screens: n, bad: [...new Set(out)] };
}

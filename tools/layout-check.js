// 排版检查：把每一课、每次小测的每一屏都打开一遍，找出横向溢出、字压字、中文竖排、被底部按钮挡住的内容。
// 在本机预览里跑（见 docs/engineering.md）：打开 /heft/，把窗口调到要查的宽度，在页面里执行
//   const { check } = await import('/tools/layout-check.js'); await check()
// 复习题和词卡另跑：const { checkWords } = await import('/tools/layout-check.js'); await checkWords()
// 会临时改学习进度（全部学完才看得到每一屏），查完还原。check({ only: ['sl-06'] }) 只查几课。
import { course, blank, save, load, completeLesson, completeQuiz, partOf } from '../heft/js/store.js';
import { buildLesson, buildQuiz } from '../heft/js/flow.js';

const wait = ms => new Promise(r => setTimeout(r, ms));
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
export function inspect(page) {
  const bad = [], W = document.documentElement.clientWidth, boxes = textBoxes(page);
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
  // 滚到底，最后一样内容还被底部按钮压着
  const foot = page.querySelector('.hf-foot button');
  if (foot) {
    scrollTo(0, 1e6); const top = foot.getBoundingClientRect().top;
    const low = [...textBoxes(page).flatMap(b => b.rects.map(r => ({ y: r.bottom, t: b.text }))), ...[...page.querySelectorAll('.hf-body button')].filter(b => b.getClientRects().length && seen(b)).map(b => ({ y: b.getBoundingClientRect().bottom, t: b.textContent.trim() || b.getAttribute('aria-label') }))].sort((a, b) => b.y - a.y)[0];
    if (low && low.y > top + 2) bad.push(`被底部按钮挡住：${String(low.t).slice(0, 20)}`);
    scrollTo(0, 0);
  }
  return [...new Set(bad)];
}
export async function check({ only = null, pause = 55 } = {}) {
  const was = localStorage.getItem('md.heft.v1'), play = HTMLMediaElement.prototype.play, out = [];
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
      }
    }
  } finally { HTMLMediaElement.prototype.play = play; if (was) localStorage.setItem('md.heft.v1', was); location.hash = '#/'; }
  return { width: innerWidth, screens: n, bad: out };
}
/** 查之前先造一份“全部学完”的进度并刷新页面，这样两天课也能看到每一屏。 */
export function seed() {
  const s = blank(), D = 86400000; let t = Date.now() - 90 * D;
  for (const it of course()) { t += D; it.kind === 'quiz' ? completeQuiz(s, it.unit, [], t) : completeLesson(s, it.lesson, t); }
  save(s); localStorage.setItem('md.heft.intro', '1'); location.reload();
}

/** 每个重点词的每一种复习题、答完翻到的词卡、每一组词包，都画一遍查一次。 */
export async function checkWords({ pause = 12 } = {}) {
  const { STORY_LESSONS } = await import('../data/story-lessons.js');
  const { packGroups, picOfWord, entry } = await import('../heft/js/flow.js');
  const { RENDER } = await import('../heft/js/screens.js'); await import('../heft/js/screens2.js');
  const { hydrate } = await import('../heft/js/art.js');
  const play = HTMLMediaElement.prototype.play, app = document.querySelector('.hf-page').parentNode, was = app.innerHTML, out = []; let n = 0;
  HTMLMediaElement.prototype.play = () => Promise.reject(new Error('排版检查时不放声音'));
  const pool = STORY_LESSONS.flatMap(l => (l.words || []).map(word => ({ lesson: l, word })));
  const draw = async (type, step, name) => {
    app.innerHTML = '<div class="md-page hf-page"><header class="md-top" style="height:52px"></header><div class="hf-body"></div><div class="hf-foot"></div></div>';
    const page = app.firstChild, footEl = page.querySelector('.hf-foot'), body = page.querySelector('.hf-body');
    let tap = null;
    const foot = (label, fn, { sec } = {}) => { tap = fn; footEl.innerHTML = label ? `<button type="button" class="md-btn wide ${sec ? 'sec' : ''}">${label}</button>` : ''; };
    const see = async part => { hydrate(page); await wait(pause); document.getAnimations().forEach(a => { try { a.finish(); } catch { /* 循环动画 */ } }); n++; for (const b of inspect(page)) out.push(`${name} ${part}  ${b}`); };
    await RENDER[type]({ step, lesson: step.lesson, body, foot, next() {}, result() {}, cleanup() {} }); await see('题');
    if (type === 'rvCard' && step.kind === 'mean') { tap(); await see('词卡'); }
  };
  try {
    for (const { lesson, word } of pool) for (const kind of ['mean', 'hear', 'pic', 'gap', 'art', 'type']) {
      if ((kind === 'pic' && !picOfWord(lesson, word)) || (kind === 'art' && !entry(word.de).art)) continue;
      await draw('rvCard', { lesson, word, kind, pool, seed: 0 }, `${lesson.id} ${word.de} ${kind}`);
    }
    for (const l of STORY_LESSONS) for (const g of packGroups(l)) for (const kind of ['match', 'hear']) await draw('rvPack', { lesson: l, group: g, kind }, `${g.key} ${kind}`);
  } finally { HTMLMediaElement.prototype.play = play; app.innerHTML = was; }
  return { width: innerWidth, screens: n, bad: out };
}

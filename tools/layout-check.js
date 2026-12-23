// 排版检查：把每一课、每次小测的每一屏都打开一遍，找出横向溢出、字压字、中文竖排、被底部按钮挡住的内容。
// 在本机预览里跑（见 docs/engineering.md）：打开 /heft/，把窗口调到要查的宽度，在页面里执行
//   const { check } = await import('/tools/layout-check.js'); await check()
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
export async function check({ only = null, pause = 45 } = {}) {
  const was = localStorage.getItem('md.heft.v1'), play = HTMLMediaElement.prototype.play, out = [];
  HTMLMediaElement.prototype.play = () => Promise.reject(new Error('排版检查时不放声音'));
  let n = 0;
  try {
    for (const it of course()) {
      if (only && !only.includes(it.id)) continue;
      const steps = it.kind === 'quiz' ? buildQuiz(it.unit) : buildLesson(it.lesson, partOf(load(), it.lesson));
      for (let at = 0; at < steps.length; at++) {
        location.hash = `#/${it.kind}/${it.id}/${at}`; await wait(pause); document.getAnimations().forEach(a => { try { a.finish(); } catch { /* 循环动画 */ } });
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

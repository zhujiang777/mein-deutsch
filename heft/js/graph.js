// 手帐的知识网（纯逻辑，不碰页面）：点 = 每课的讲解、词包；线 = 哪一条接着哪一条；常错 = 每一条最近做的题错得多不多。
// 点的编号：'sl-09.akk'（课 id + 讲解的 key）、'sl-09.pack'（词包）、'#15'（还没写的第 15 课）。数据在 data/story-lessons.js 的 NOTES / NOTE_LINKS / TESTS。
import { STORY_LESSONS, STORY_SYLLABUS, STORY_UNIT_SUMMARIES, NOTES, NOTE_LINKS, TESTS, SOUNDS } from '../../data/story-lessons.js';

import { findExercise } from './flow.js';

export const PLAN = Object.fromEntries(STORY_SYLLABUS.flatMap(([, ls], i) => ls.map(([n, name]) => [n, { u: i + 1, name }])));
export const UNITS = STORY_SYLLABUS.map(([name, ls], i) => ({ n: i + 1, name, ls: ls.map(x => x[0]), sum: STORY_UNIT_SUMMARIES.find(u => u.unit === i + 1) || null }));
export const TOTAL = Object.keys(PLAN).length;
export const lessonOf = n => STORY_LESSONS.find(l => l.n === n) || null;

/** 学过了没有：学完第 1 天就收进手帐；算“学了几课”要整课学完。 */
export const got = (s, n) => { const l = lessonOf(n), p = l && s.lessons[l.id]; return !!p && (p.done != null || p.d1 != null); };
export const learnt = (s, n) => { const l = lessonOf(n); return !!l && s.lessons[l.id]?.done != null; };

const kindOf = c => c.kind === 'grammar' || c.shelf === 'grammar' ? 'gm' : c.kind === 'pron' || c.shelf === 'pron' ? 'pr' : 'tp';
/** 一课的所有点。没写好的课，用进度表里的语法名顶上。主语法排第一。 */
export function nodesOf(n) {
  const l = lessonOf(n);
  if (!l) return PLAN[n]?.name ? [{ id: `#${n}`, n, kind: 'gm', main: true, name: PLAN[n].name }] : [];
  const a = l.cards.map(c => { const id = `${l.id}.${c.key}`, more = NOTES[id] || {}; return { id, n, l, c, more, kind: kindOf(c), main: c.kind === 'grammar', name: more.short || c.title.split('：')[0] }; });
  if (l.wordPack) a.push({ id: `${l.id}.pack`, n, l, kind: 'wp', name: l.wordPack.title, pack: l.wordPack, more: {} });
  return a.sort((x, y) => (y.main || 0) - (x.main || 0));
}
export const nodeOf = id => id[0] === '#' ? nodesOf(+id.slice(1))[0] || null : nodesOf(STORY_LESSONS.find(l => l.id === id.split('.')[0])?.n).find(x => x.id === id) || null;
export const linked = id => ({ from: NOTE_LINKS.filter(x => x[1] === id).map(x => x[0]), to: NOTE_LINKS.filter(x => x[0] === id).map(x => x[1]) });

/* ---------- 对错记到哪一条 ---------- */
const TEST_OF = Object.fromEntries(Object.entries(TESTS).flatMap(([id, list]) => list.map(k => [k, id])));
/** 一步练习考的是哪一条；不考语法的返回 null。from：课 id 或 unit-1。 */
export function pointOf(from, step) {
  if (step.point) return step.point;
  if (step.type === 'card' && step.part === 'q') return step.card.key ? `${from}.${step.card.key}` : null;
  if (step.type !== 'ex') return null;
  return TEST_OF[step.wrong || `${from}:${step.ex.id}`] || null;
}

/* ---------- 常错 ---------- */
export const WEAK_MIN = 5, WEAK_RATE = 0.3; // 做满 5 题、错三成以上才算常错（作者 2026-12-23 同意）
/** 这一条是不是常错：是就返回 { no: 错几道, of: 最近做几道 }。 */
export function weakPoint(s, id) { const r = s.pts?.[id]; if (!r || r.length < WEAK_MIN) return null; const no = r.filter(x => !x).length; return no / r.length >= WEAK_RATE ? { no, of: r.length } : null; }
/** 常错的语法，错得多的在前。 */
export const weakPoints = s => Object.keys(s.pts || {}).map(id => ({ x: nodeOf(id), w: weakPoint(s, id) })).filter(o => o.x && o.w).sort((a, b) => b.w.no / b.w.of - a.w.no / a.w.of || b.w.no - a.w.no);
/** 常错的词：错过两次以上、最近一次还没做对，最多 5 个，错得多的在前。 */
export const weakWords = s => STORY_LESSONS.filter(l => got(s, l.n)).flatMap(l => (l.words || []).map(w => ({ l, w, key: `${l.id}:${w.de}`, c: s.cards[`${l.id}:${w.de}`] }))).filter(o => o.c?.weak && (o.c.miss || 0) >= 2).sort((a, b) => b.c.miss - a.c.miss).slice(0, 5);

/* ---------- 练一条 ---------- */
const gap = (de, v) => { const at = de.indexOf(v); return at < 0 ? de : `${de.slice(0, at)}___${de.slice(at + v.length)}`; };
/** 小题的原句有时是半句：单独拿出来考时，句首大写、补句号。 */
const whole = s => s.split(' ').length < 3 ? s : (s[0].toLocaleUpperCase('de') + s.slice(1)).replace(/[,;]?$/, m => /[.!?…]$/.test(s) ? '' : '.');
/** 一轮最多 5 题：主语法先是卡上的小题，再加拼句、填空。 */
export function drillOf(id) {
  const x = nodeOf(id); if (!x?.l) return [];
  if (x.pack) return x.pack.exercises.filter(e => e.type === 'match');
  const small = x.main ? x.c.drill.map((d, i) => ({ id: `d${i}`, type: 'choice', prompt: whole(gap(d.de, d.v)), options: [d.v, ...[].concat(d.no)], answer: 0, hint: d.hint, line: d.line })) : [];
  const more = (x.more.drill || []).map(k => k.includes(':') ? findExercise(...k.split(':')) : x.l.exercises.find(e => e.id === k)).filter(Boolean);
  const seen = new Set(), key = e => `${e.type}|${e.answer && e.type === 'assemble' ? e.answer : e.audioText || e.prompt}`;
  return [...small.slice(0, more.length ? 3 : 5), ...more, ...small.slice(3)].filter(e => !seen.has(key(e)) && seen.add(key(e))).slice(0, 5);
}

/** 拼读小抄：三个发音小节各一张。 */
export const cribs = s => SOUNDS.map(x => { const l = STORY_LESSONS.find(y => y.id === x.lesson); return { title: x.title, rows: x.steps.filter(y => y.type === 'sound').flatMap(y => y.words.map((w, i) => ({ s: i ? '' : y.s, w: w.w, zh: w.zh, c: y.c, mouth: y.id }))), got: got(s, l.n) || s.lessons['sl-00']?.done != null }; });

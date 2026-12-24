// 学习进度：今天该做哪一步、复习安排、学习日志。
// 规则见 docs/product.md：一课两天（lessons[id].d1 = 第 1 天学完的日子）；学过的词隔天起进复习；不惩罚、不计连续天数。
import { STORY_LESSONS, STORY_UNIT_SUMMARIES, LEGACY_LESSON_0 } from '../../data/story-lessons.js';
import { packGroups, findExercise } from './flow.js';

export const KEY = 'md.heft.v1';
const DAY = 86400000;
// 复习是答题（2026-12-23 定）：一个词从第 0 级（看词选意思）做到第 3 级（打字拼写），全过就毕业。
export const DAILY = 15; // 每天最多几题；多的顺延到后面几天，不提示欠债
export const CARD_GAPS = [1, 3, 7, 16]; // 升到第几级，隔几天再来
const SKIP_GAP = 10; // 最多错过一次的词：第 1 级做完直接跳到打字拼写，隔 10 天；错得多的才加做第 2 级
export const PACK_GAPS = [2, 9]; // 词包词 5 个一组，一组算一题
export const WRONG_GAPS = [1]; // 做错的练习：隔天原题再来，做对就移出（当天没做对的，第二天还来）
export const CHECK_GAPS = [1, 4]; // 隔天检查：学完第 2 天一次，过了再隔 4 天一次

export const blank = () => ({ lessons: {}, cards: {}, checks: {}, quiz: {}, log: {}, packs: {}, wrong: {}, gram: {}, pts: {}, shift: 0 });
export function needsIntro(state, seen) {
  return !seen && Object.keys(state.lessons).length === 0 && Object.keys(state.quiz).length === 0;
}
export function load(storage = globalThis.localStorage) {
  try { return { ...blank(), ...JSON.parse(storage.getItem(KEY) || '{}') }; } catch { return blank(); }
}
export function save(s, storage = globalThis.localStorage) { storage.setItem(KEY, JSON.stringify(s)); return s; }

export function exportCode(s) {
  const bytes = new TextEncoder().encode(JSON.stringify(s));
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return 'MD1.' + btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

export function importCode(text) {
  const code = text.trim();
  if (!/^MD1\.[A-Za-z0-9_-]+$/.test(code)) throw new Error('口令不对');
  const binary = atob(code.slice(4).replaceAll('-', '+').replaceAll('_', '/'));
  const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
  const parsed = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  if (!isObject(parsed)) throw new Error('口令不对');
  for (const key of ['lessons', 'cards', 'checks', 'quiz', 'log', 'packs', 'wrong', 'gram', 'pts']) {
    if (Object.hasOwn(parsed, key) && !isObject(parsed[key])) throw new Error('口令不对');
  }
  return { ...blank(), ...parsed };
}

/** 试学用的“进入下一天”：把时钟往后拨 shift 天。 */
export const clock = (s, real = Date.now()) => real + (s.shift || 0) * DAY;
export const dayNum = ts => { const d = new Date(ts); return Math.floor((ts - d.getTimezoneOffset() * 60000) / DAY); };
export const dayKey = ts => { const d = new Date(ts); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/** 课程顺序：课文一课接一课，单元最后一课之后跟一次“总表 + 小测”。 */
export function course() {
  const out = [];
  for (const lesson of STORY_LESSONS) {
    out.push({ kind: 'lesson', id: lesson.id, lesson });
    const unit = STORY_UNIT_SUMMARIES.find(u => u.after === lesson.id);
    if (unit) out.push({ kind: 'quiz', id: `unit-${unit.unit}`, unit });
  }
  return out;
}
export const findItem = id => course().find(i => i.id === id) || (id === LEGACY_LESSON_0.id ? { kind: 'lesson', id, lesson: LEGACY_LESSON_0 } : null);
const doneDay = (s, item) => (item.kind === 'quiz' ? s.quiz[item.id]?.done : s.lessons[item.id]?.done) ?? null;

/**
 * 首页唯一的按钮。
 * - go：今天该学 item
 * - rest：今天的已学完，next 是明天那一课（没有就是全部学完）
 * reviews：今天要做的复习条数（题 + 小材料 + 隔天检查），cards 是其中的题数（最多 DAILY）。
 */
export function today(s, ts) {
  const d = dayNum(ts), items = course();
  const next = items.find(i => doneDay(s, i) == null) || null;
  const half = items.filter(i => i.kind === 'lesson' && s.lessons[i.id]?.d1 === d && s.lessons[i.id]?.done == null).pop(); // 两天课今天学完了第 1 天
  const finishedToday = items.filter(i => doneDay(s, i) === d).pop() || half || null;
  const q = reviewQueue(s, ts);
  const base = { reviews: q.length, cards: q.filter(x => ASK.has(x.type)).length };
  if (finishedToday) return { kind: 'rest', item: finishedToday, next, ...base };
  if (!next) return { kind: 'rest', item: null, next: null, ...base };
  return { kind: 'go', item: next, ...base };
}

export const cardKey = (lessonId, word) => `${lessonId}:${word.de}`;

const ASK = new Set(['card', 'pack', 'wrong']);
const usedToday = (s, d) => (s.rv?.d === d ? s.rv : { d, q: 0, r: 0, c: 0 });
const use = (s, ts, k) => { const d = dayNum(ts); s.rv = { ...usedToday(s, d) }; s.rv[k]++; };

/**
 * 今天的复习。词、词包、做错的练习合在一起排队，最多 DAILY 题：错过的先来 → 拖得最久的 → 级别低的；排不上的明天再说。
 * 后面跟一份小材料、一道隔天检查（各最多一份）。
 * 两天课学了第 1 天、还没学第 2 天的词不出：第 2 天上课正好练这些词，做对就算复习过一次（见 completeLesson）。
 */
export function reviewQueue(s, ts, lessons = STORY_LESSONS) {
  const d = dayNum(ts), used = usedToday(s, d), pool = [], out = [];
  const put = (c, x) => { if (c && !c.grad && c.due <= d) pool.push({ ...x, stage: c.stage || 0, late: d - c.due, miss: !!c.weak, n: pool.length }); };
  for (const lesson of lessons) {
    const p = s.lessons[lesson.id];
    if (p?.done == null || p.done >= d) continue;
    for (const word of lesson.words || []) { const key = cardKey(lesson.id, word); put(s.cards[key], { type: 'card', key, lessonId: lesson.id, word }); }
    for (const g of packGroups(lesson)) put(s.packs[g.key], { type: 'pack', key: g.key, lessonId: lesson.id, group: g });
  }
  for (const [key, c] of Object.entries(s.wrong)) {
    const at = key.indexOf(':'), id = key.slice(0, at), ex = findExercise(id, key.slice(at + 1), lessons);
    if (ex) put({ ...c, weak: true }, { type: 'wrong', key, lessonId: id, ex });
  }
  pool.sort((a, b) => b.miss - a.miss || b.late - a.late || a.stage - b.stage || a.n - b.n);
  out.push(...pool.slice(0, Math.max(0, DAILY - used.q)));
  const done = lessons.filter(l => s.lessons[l.id]?.done < d), check = l => s.checks[l.id];
  const read = used.r ? null : done.find(l => l.reading && !s.lessons[l.id].read);
  if (read) out.push({ type: 'reading', lessonId: read.id });
  const ask = used.c ? null : done.filter(l => l.reviews?.length && check(l) && !check(l).grad && check(l).due <= d).sort((a, b) => check(a).due - check(b).due)[0];
  if (ask) out.push({ type: 'check', lessonId: ask.id, item: ask.reviews[(check(ask).stage + check(ask).tries) % ask.reviews.length] });
  return out;
}
/** 以前学过的课没有词包复习：补上，一天两组慢慢来。每次打开都可以跑，补过的不再动。 */
export function migrate(s, ts, lessons = STORY_LESSONS) {
  // 第 1–4 课 2026-12-23 从一天改成两天：学到一半的，步数对不上了，从头来
  if (!(s.v >= 2)) { for (const id of ['sl-01', 'sl-02', 'sl-03', 'sl-04']) if (s.lessons[id]?.done == null) delete s.lessons[id]?.at; s.v = 2; }
  // 第 4–10 课 2026-12-24 补了预习、讲解和练习：学到一半的，从当天开头来
  if (!(s.v >= 3)) { for (const n of [4, 5, 6, 7, 8, 9, 10]) { const p = s.lessons[`sl-${String(n).padStart(2, '0')}`]; if (p && p.done == null) delete p.at; } s.v = 3; }
  // 第 4 单元 2026-12-24 由 3 课重写成 5 课：同上。新加的两课（sl-11a、sl-12a）没学过，自然排在前面
  if (!(s.v >= 4)) { for (const id of ['sl-11', 'sl-12', 'sl-13']) { const p = s.lessons[id]; if (p && p.done == null) delete p.at; } s.v = 4; }
  let k = 0;
  for (const l of lessons) if (s.lessons[l.id]?.done != null) for (const g of packGroups(l)) if (!s.packs[g.key]) s.packs[g.key] = { due: dayNum(ts) + 1 + Math.floor(k++ / 2), stage: 0 };
  return s;
}

function logDay(s, ts, entry, count = 0) {
  const k = dayKey(ts), list = s.log[k] ||= [];
  let e = list.find(x => x.type === entry.type && x.id === entry.id);
  if (!e) list.push(e = entry);
  if (count) e.n = (e.n || 0) + count; // 这一天复习了几题
}

/** 两天课现在该学第几天：1 / 2；一天课或已学完（重学）返回 0 = 全套。 */
export function partOf(s, lesson) {
  const p = s.lessons[lesson.id];
  return !(lesson.days > 1) || p?.done != null ? 0 : p?.d1 != null ? 2 : 1;
}
/** 两天课的第 1 天学完：词进复习，课还没完。 */
export function completeDay1(s, lesson, ts) {
  const d = dayNum(ts), p = s.lessons[lesson.id] ||= {};
  if (p.d1 != null || p.done != null) return s;
  p.d1 = d; delete p.at; s.fresh = lesson.id; // 下次打开手帐，这一课的铅笔稿涂上颜色
  for (const word of lesson.words || []) s.cards[cardKey(lesson.id, word)] = { due: d + CARD_GAPS[0], stage: 0 };
  logDay(s, ts, { type: 'lesson', id: lesson.id });
  return s;
}
/**
 * 学完一课。两天课：第 2 天刚练过这些词，没做错的直接升到第 1 级，做错过的（lessons[id].miss）明天就来。
 * 一天课：词明天从第 0 级开始。
 */
export function completeLesson(s, lesson, ts) {
  const d = dayNum(ts), p = s.lessons[lesson.id] ||= {};
  if (p.done != null) return s; // 重学不改原日期、不重排复习
  p.done = d; delete p.at;
  const miss = new Set(p.miss || []); delete p.miss;
  for (const word of lesson.words || []) {
    const c = s.cards[cardKey(lesson.id, word)] ||= { due: d + CARD_GAPS[0], stage: 0 };
    if (c.stage || c.grad) continue;
    if (miss.has(word.de)) Object.assign(c, { due: d + 1, weak: true, miss: 1 });
    else if (p.d1 != null) Object.assign(c, { due: d + CARD_GAPS[1], stage: 1 });
  }
  for (const g of packGroups(lesson)) s.packs[g.key] ||= { due: d + PACK_GAPS[0], stage: 0 };
  if (lesson.reviews?.length) s.checks[lesson.id] = { due: d + CHECK_GAPS[0], stage: 0, tries: 0 };
  logDay(s, ts, { type: 'lesson', id: lesson.id });
  return s;
}
export function completeQuiz(s, unit, results, ts) {
  const q = s.quiz[`unit-${unit.unit}`] ||= {};
  q.results = results;
  if (q.done == null) q.done = dayNum(ts);
  logDay(s, ts, { type: 'quiz', id: `unit-${unit.unit}` });
  return s;
}
/** 答完一个词。ok：true 对 / false 错（含「看答案」）/ 'fuzzy' 拼写只差一两个字母（和错一样排，手帐里不算错得多）。 */
export function rateCard(s, key, ok, ts) {
  const c = s.cards[key]; if (!c) return s;
  const d = dayNum(ts);
  // 不熟：最近一次没做对；下次做对就摘掉（手帐页的单词签用）
  c.weak = ok !== true;
  if (ok === true) {
    const skip = c.stage === 1 && (c.miss || 0) < 2; // 最多错过一次：跳过第 2 级
    c.stage = skip ? 3 : c.stage + 1; c.grad = c.stage >= CARD_GAPS.length;
    c.due = d + (skip ? SKIP_GAP : CARD_GAPS[c.stage] || 0);
  } else { c.miss = (c.miss || 0) + 1; c.due = d + 1; } // 没做对：级别不变，明天再来
  use(s, ts, 'q'); logDay(s, ts, { type: 'review', id: 'cards' }, 1);
  return s;
}
export function ratePack(s, key, ok, ts) {
  const c = s.packs[key]; if (!c) return s;
  c.weak = !ok;
  if (ok) { c.stage++; c.grad = c.stage >= PACK_GAPS.length; c.due = dayNum(ts) + (PACK_GAPS[c.stage] || 0); } else c.due = dayNum(ts) + 1;
  use(s, ts, 'q'); logDay(s, ts, { type: 'review', id: 'cards' }, 1);
  return s;
}
/** 上课做错的练习记下来，明天原题再来。 */
export function addWrong(s, id, exId, ts) { s.wrong[`${id}:${exId}`] = { due: dayNum(ts) + WRONG_GAPS[0], stage: 0 }; return s; }
export function rateWrong(s, key, ok, ts) {
  const c = s.wrong[key]; if (!c) return s;
  if (!ok) Object.assign(c, { stage: 0, due: dayNum(ts) + 1 });
  else if (++c.stage >= WRONG_GAPS.length) delete s.wrong[key];
  else c.due = dayNum(ts) + WRONG_GAPS[c.stage];
  use(s, ts, 'q'); logDay(s, ts, { type: 'review', id: 'cards' }, 1);
  return s;
}
const KEEP = 12; // 一条语法记最近几题
/** 手帐的「常错」：一道题的对错记到它考的那一条上（'sl-09.akk'），只留最近 12 题，练好了自然会下榜。 */
export function notePoint(s, id, ok) { s.pts[id] = [...(s.pts[id] || []), ok ? 1 : 0].slice(-KEEP); return s; }
/** 练一轮全对：从常错里拿走，重新记。 */
export function clearPoint(s, id) { delete s.pts[id]; return s; }
export function clearWords(s, keys) { for (const k of keys) if (s.cards[k]) Object.assign(s.cards[k], { weak: false, miss: 0 }); return s; }
/** 旧的按课累计（一课几条语法分不开）。2026-12-23 起「常错」看 pts，这里留着不丢，也不拿来猜。 */
export function noteGrammar(s, id, ok) { const g = s.gram[id] ||= { ok: 0, no: 0 }; g[ok ? 'ok' : 'no']++; return s; }
/** 两天课第 2 天练习里没做对的重点词，学完这课时用。 */
export function noteMissed(s, id, words) { const p = s.lessons[id] ||= {}; p.miss = [...new Set([...(p.miss || []), ...words])]; return s; }
export function submitCheck(s, lessonId, ok, ts) {
  const c = s.checks[lessonId]; if (!c) return s;
  c.tries++;
  if (ok) { c.stage++; c.grad = c.stage >= CHECK_GAPS.length; c.due = dayNum(ts) + (CHECK_GAPS[c.stage] || 0); }
  else c.due = dayNum(ts) + 1;
  use(s, ts, 'c'); logDay(s, ts, { type: 'review', id: 'cards' });
  return s;
}
export function markRead(s, lessonId, ts) { (s.lessons[lessonId] ||= {}).read = true; use(s, ts, 'r'); logDay(s, ts, { type: 'review', id: 'cards' }); return s; }
/** 学到一半退出：记住停在哪一步。 */
export function savePlace(s, id, at) { (s.lessons[id] ||= {}).at = at; return s; }
export const placeOf = (s, id) => s.lessons[id]?.at || 0;

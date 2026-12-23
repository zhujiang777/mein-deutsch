// 把一课的数据排成一屏一屏的步骤。纯逻辑，不碰页面。
// 一天课做全套（2026-11-11 定，2026-11-14 改听的顺序）：预习 → 带字幕听（不考）→ 精读 → 词包 → 练习 → 不看字幕再听并答题 → 听写 → 跟读 → 复述 → 开口回应 → 完成页。
// 每一步带 seg（属于哪一环节）：顶部是整课一条进度尺，刻度是各环节的分界，尺下写当前环节的名字。
import { STORY_LESSONS, STORY_UNIT_SUMMARIES, STORY_SYLLABUS, SOUNDS } from '../../data/story-lessons.js';

export const SEGMENTS = { sound: '发音', preview: '预习', listen: '听', read: '精读', pack: '词包', practice: '练习', relisten: '再听', dictation: '听写', shadow: '跟读', retell: '复述', speak: '开口', finish: '' };

/** 连线题一屏最多 5 对（多了线会乱）：超过的平均拆成几屏。 */
export const splitMatch = ex => {
  if (ex.type !== 'match' || ex.pairs.length <= 5) return [ex];
  const k = Math.ceil(ex.pairs.length / 5), size = Math.ceil(ex.pairs.length / k);
  return Array.from({ length: k }, (_, i) => ({ ...ex, id: `${ex.id}-${i + 1}`, pairs: ex.pairs.slice(i * size, (i + 1) * size) }));
};

/** 一课两天。第 1 天学到哪：发音小节（第 1–3 课）、预习、听、精读、词包；第 2 天是练习、再听、听写、跟读、复述、开口。packDay: 2 的课，词包放第 2 天开头。 */
const DAY1 = ['sound', 'preview', 'listen', 'read'];
export const segsOfDay1 = lesson => lesson.packDay === 2 ? DAY1 : [...DAY1, 'pack'];

/** day：0 = 一口气全套（学完后重学）；1 / 2 = 两天课的第几天。 */
export function buildLesson(lesson, day = 0) {
  const steps = [], add = (seg, type, extra = {}) => steps.push({ seg, type, ...extra });
  // 发音小节：一音一屏，学完可以先停在这儿
  if (lesson.sounds) { lesson.sounds.steps.forEach(({ type, ...x }) => add('sound', type, x)); add('sound', 'pause'); }
  // 预习：先认本课出场的人（“你”也有一屏），再认重点词，末尾一道配对
  for (const who of [...(lesson.cast || []), lesson.role]) add('preview', 'who', { who });
  lesson.preview.forEach((item, i) => add('preview', 'word', { item, i }));
  add('preview', 'pvMatch');
  // 第一遍：像看短剧一样带字幕听，不考
  add('listen', 'watch');
  // 精读：一句一屏；语法点、发音点、小贴士插在它 after 的那一句后面
  lesson.lines.forEach((_, i) => {
    add('read', 'line', { i });
    lesson.cards.filter(c => c.after === i).forEach(card => {
      if (!card.drill) return add('read', 'card', { card });
      // 语法卡先做后讲：课文原句 → 一格一道小题 → 整张表 → 规则
      add('read', 'card', { card, part: 'src' });
      if (card.split) add('read', 'card', { card, part: 'split' }); // 可分动词：先看它怎么拆开
      card.drill.forEach((_, n) => add('read', 'card', { card, part: 'q', n }));
      add('read', 'card', { card, part: 'full' }); if (card.split) add('read', 'card', { card, part: 'split2' }); add('read', 'card', { card, part: 'rule' });
    });
  });
  if (lesson.wordPack) {
    // 分组的词包：一组一屏讲规律，后面紧跟这一组的小题（题上标 g）；没标组的题放最后
    const p = lesson.wordPack, put = list => list.flatMap(splitMatch).forEach(ex => add('pack', 'ex', { ex }));
    if (p.groups) p.groups.forEach((_, g) => { add('pack', 'pack', { g }); put(p.exercises.filter(x => x.g === g)); });
    else add('pack', 'pack');
    put(p.exercises.filter(x => !p.groups || x.g == null));
  }
  lesson.exercises.flatMap(splitMatch).forEach(ex => add('practice', 'ex', { ex }));
  // 学完了再合上字幕听一遍，回答一个问题：这时能听懂
  add('relisten', 'listen'); add('relisten', 'listenQ');
  (lesson.listenMore || []).forEach(q => add('relisten', 'listenQ', { q })); // 盲听的第 2、3 个问题
  lesson.dictation.forEach(i => add('dictation', 'dictate', { i }));
  lesson.shadow.forEach(i => add('shadow', 'shadow', { i }));
  // 复述：我的每句台词；整篇都是我说的独白课在 lesson.retell 里挑几句
  lesson.lines.forEach((l, i) => { if (lesson.retell ? lesson.retell.includes(i) : l.who === lesson.role) add('retell', 'retell', { i }); });
  (lesson.speak || []).forEach(item => add('speak', 'speak', { item }));
  add('finish', 'finish');
  const first = segsOfDay1(lesson);
  if (day === 1) return [...steps.filter(s => first.includes(s.seg)), { seg: 'finish', type: 'finish', day: 1 }];
  if (day === 2) return steps.filter(s => !first.includes(s.seg));
  return steps;
}

/** 总表里的几张表：行头一样的并成一张（sein + kommen 都按人称排），行头不同的（按性排的 mein、按人称排的 haben）各占一屏。 */
export function tableGroups(unit) {
  const groups = [];
  for (const t of unit.tables) { const id = JSON.stringify([t.labels || null, t.rows.map(r => r[0])]), g = groups.find(x => x.id === id); if (g) g.tables.push(t); else groups.push({ id, tables: [t] }); }
  return groups;
}

/** 单元总表 + 小测：总表 → 表格练习 → 没见过的听力 → 开口回应 → 结果。 */
export function buildQuiz(unit) {
  const steps = [];
  // 总表里第一次出现的人称先教再考：小对话 → 一格一道小空 → 再看总表
  if (unit.intro) {
    const lesson = { lines: unit.intro.lines }, card = unit.intro.card;
    steps.push({ seg: 'table', type: 'card', lesson, card, part: 'src' });
    card.drill.forEach((_, n) => steps.push({ seg: 'table', type: 'card', lesson, card, part: 'q', n }));
  }
  tableGroups(unit).forEach((_, g) => steps.push({ seg: 'table', type: 'unitTable', g }));
  unit.exercises.flatMap(splitMatch).forEach(ex => steps.push({ seg: 'table', type: 'ex', ex }));
  if (unit.quiz) {
    steps.push({ seg: 'quiz', type: 'quizListen' });
    unit.quiz.questions.forEach(ex => steps.push({ seg: 'quiz', type: 'ex', ex, counts: true }));
    unit.quiz.speak.forEach(item => steps.push({ seg: 'quiz', type: item.type === 'response' ? 'speak' : 'ex', item, ex: item, counts: true }));
  }
  steps.push({ seg: 'finish', type: 'quizResult' });
  return steps;
}

/* ---------- 复习：词包分组、错题、四级题型 ---------- */
let keyWords = null;
/**
 * 词包词进复习：按词包自己的分组切成 3–5 个一组，已经是哪一课重点词的不重复排（凑不满 3 个时拿来垫）。
 * 返回 [{ key, items: [{ de, zh }] }]，数字的 zh 是阿拉伯数字。
 */
export function packGroups(lesson) {
  const p = lesson.wordPack; if (!p) return [];
  keyWords ||= new Set(STORY_LESSONS.flatMap(l => (l.words || []).map(w => w.de)));
  const out = [];
  for (const g of new Set(p.items.map(i => i.g ?? 0))) {
    const all = p.items.filter(i => (i.g ?? 0) === g).map(i => ({ de: i.de, zh: i.zh ?? String(i.n) }));
    const own = all.filter(i => !keyWords.has(i.de)), pad = all.filter(i => keyWords.has(i.de));
    if (!own.length) continue;
    while (own.length < 3 && pad.length) own.push(pad.shift());
    const k = Math.ceil(own.length / 5);
    for (let n = 0; n < k; n++) out.push({ key: `${lesson.id}:p${g}-${n}`, items: own.filter((_, i) => i % k === n) }); // 隔着分：相邻的两个数不总在一组
  }
  return out;
}
/** 按“哪一课 / 哪个单元 + 题号”找回一道练习；内容改过、题没了就返回 null。 */
export function findExercise(id, exId, lessons = STORY_LESSONS) {
  const l = lessons.find(x => x.id === id), u = l ? null : STORY_UNIT_SUMMARIES.find(x => `unit-${x.unit}` === id);
  return [...(l?.exercises || []), ...(l?.wordPack?.exercises || []), ...(u?.exercises || [])].flatMap(splitMatch).find(x => x.id === exId) || null;
}
/** 做错了要进错题的练习。连线错的是词，记到词上；考课文细节的（detail）隔天脱离课文没法答。 */
export const keepsWrong = ex => ['choice', 'listenChoice', 'assemble', 'spell'].includes(ex?.type) && !ex.detail;
/** 考这一课语法点的题：语法小空、填空、拼句。 */
export const isGrammar = step => (step.type === 'card' && step.part === 'q') || (step.type === 'ex' && (step.ex.type === 'assemble' || (step.ex.type === 'choice' && step.ex.prompt.includes('___'))));
/** 一道做错的题牵涉这一课的哪几个重点词（看正确答案里有没有）。 */
export function wordsIn(lesson, ex) {
  const text = ` ${norm([ex.answer, ex.options?.[ex.answer], ex.audioText, ex.type === 'choice' ? ex.prompt.replace('___', ex.options[ex.answer]) : ''].filter(x => typeof x === 'string').join(' '))} `;
  return (lesson.words || []).filter(w => [w.form, entry(w.de).lemma].some(f => text.includes(` ${norm(f)} `))).map(w => w.de);
}

/**
 * 上课做错一道练习，记到哪：考词的记到那几个词上（词会早点再来），其余（语法、价格、怎么回应）把原题留到明天。同一个错不记两遍。
 * 返回 { words, keep }。
 */
export function mistake(lesson, step) {
  if (!keepsWrong(step.ex)) return { words: [], keep: false };
  const words = isGrammar(step) || !lesson?.words ? [] : wordsIn(lesson, step.ex);
  return { words, keep: !words.length };
}

const pick = (list, n, seed) => list.map((x, i) => [x, Math.imul(seed + i * 7919 + 1, 2654435761) >>> 0]).sort((a, b) => a[1] - b[1]).slice(0, n).map(x => x[0]);
const hash = t => [...t].reduce((h, c) => Math.imul(h, 31) + c.charCodeAt(0) | 0, 7) >>> 0;
const parts = zh => zh.replace(/（.*?）/g, '').split(/[；，、\s]+/).filter(Boolean);
export const LEVELS = [['mean'], ['hear', 'pic'], ['gap', 'art'], ['type']];
/** 这个词这一级考哪一种：能看图的一半看图，名词一半考冠词，其余考默认那种。seed 让同一个词每次不一样。 */
export function kindOf(lesson, word, stage, seed = 0) {
  const [a, b] = LEVELS[Math.min(stage, 3)], can = b === 'pic' ? !!picOfWord(lesson, word) : b === 'art' ? !!entry(word.de).art : false;
  return can && (hash(word.de) + seed) % 2 ? b : a;
}
/** 这个词有没有手绘贴纸（预习时画过的）。 */
export const picOfWord = (lesson, word) => lesson.preview?.find(p => p.de === word.de)?.pic || null;
/**
 * 一道复习选择题：{ options, answer }。干扰项从学过的词里挑，词性一样的优先，意思沾边的不要。
 * pool：[{ lesson, word }]；posOf(word) 给词性。
 */
export function reviewOptions(kind, lesson, word, pool, posOf, seed = 0) {
  if (kind === 'art') return { options: ['der', 'die', 'das'], answer: ['der', 'die', 'das'].indexOf(entry(word.de).art) };
  // 挖空题的选项不带句首大写，免得一眼看出是哪个；名词和整句短语照原样
  const form = w => { const f = w.form.replace(/[?!.…]+$/, ''); return /^(v|adj|adv|prep|konj|pron|num)\.$/.test(posOf(w)) ? f[0].toLocaleLowerCase('de-DE') + f.slice(1) : f; };
  const show = w => kind === 'gap' ? form(w) : kind === 'pic' ? w.de : w.zh, right = show(word), mine = new Set(parts(word.zh));
  const fits = pool.map(x => x.word).filter(w => w.de !== word.de && low(show(w)) !== low(right) && !parts(w.zh).some(z => mine.has(z)));
  const uniq = list => { const seen = new Set(); return list.filter(w => !seen.has(low(show(w))) && seen.add(low(show(w)))); };
  const same = uniq(fits.filter(w => posOf(w) === posOf(word))), rest = uniq(fits.filter(w => posOf(w) !== posOf(word)));
  // 干扰项和答案同一个词性，不然看词性就猜出来了；同词性的凑不满 2 个才借别的
  const wrong = [...pick(same, 3, hash(word.de) + seed), ...(same.length < 2 ? pick(rest, 3, hash(word.de) + seed) : [])].filter((w, i, a) => a.findIndex(x => low(show(x)) === low(show(w))) === i).slice(0, 3).map(show);
  const options = pick([right, ...wrong], 4, hash(word.de) + seed * 13 + 5);
  return { options, answer: options.indexOf(right), words: options.map(o => [word, ...fits].find(w => show(w) === o)) };
}

/**
 * 今天的复习（queue 来自 store.reviewQueue）：词 / 词包 / 错题混着来 → 课后小材料（读 + 一道题）→ 隔天检查（开口说一句）。
 * 每一步自己带着它属于哪一课（lesson），因为一次复习会跨好几课。pool 是学过的词，出干扰项用。
 */
export function buildReview(queue, lessonOf, { seed = 0, pool = [] } = {}) {
  const steps = [];
  for (const q of queue) {
    const lesson = lessonOf(q.lessonId);
    if (q.type === 'card') steps.push({ seg: 'cards', type: 'rvCard', lesson, word: q.word, key: q.key, kind: kindOf(lesson, q.word, q.stage || 0, seed), seed, pool });
    else if (q.type === 'pack') steps.push({ seg: 'cards', type: 'rvPack', lesson, group: q.group, key: q.key, kind: (q.stage || 0) % 2 ? 'hear' : 'match' });
    else if (q.type === 'wrong') steps.push({ seg: 'cards', type: 'ex', lesson, ex: q.ex, wrong: q.key });
    else if (q.type === 'reading') {
      steps.push({ seg: `read-${lesson.id}`, type: 'rvRead', lesson });
      steps.push({ seg: `read-${lesson.id}`, type: 'ex', lesson, ex: lesson.reading.question, read: lesson.id });
    } else steps.push({ seg: 'check', type: 'speak', lesson, item: q.item, check: lesson.id });
  }
  return steps;
}
/** 没做对的那一题，今天这一轮的最后再来一次（只来一次，不算进 15 题，也不改排期）。 */
export function askAgain(steps, step) {
  if (step.again || step.seg !== 'cards') return false;
  steps.splice(steps.findLastIndex(x => x.seg === 'cards') + 1, 0, { ...step, again: true, seed: (step.seed || 0) + 1 });
  return true;
}

const OTHER_SEGS = { cards: '复习', check: '开口', table: '总表', quiz: '小测' };
/**
 * 整课一条进度尺（2026-11-14 改：不再每一段清零）。
 * 返回 { p: 走到哪了 0–1, marks: 各环节的分界 0–1, name: 现在这一环节叫什么 }。完成页不占格。
 */
export function rulerOf(steps, at) {
  const last = steps.at(-1).type, n = Math.max(1, last === 'finish' || last === 'quizResult' ? steps.length - 1 : steps.length), marks = [0];
  for (let i = 1; i < n; i++) if (steps[i].seg !== steps[i - 1].seg) marks.push(i / n);
  marks.push(1);
  const seg = steps[at].seg;
  const name = SEGMENTS[seg] ?? (seg.startsWith('read-') ? '读一读' : OTHER_SEGS[seg] ?? '');
  return { p: Math.min(1, at / n), marks, name };
}

const norm = s => s.toLocaleLowerCase('de-DE').replace(/[^a-zäöüß0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
export const sameText = (a, b) => norm(a) === norm(b);

const lev = (x, y) => { const d = Array.from({ length: x.length + 1 }, (_, i) => [i]); for (let j = 1; j <= y.length; j++) d[0][j] = j; for (let i = 1; i <= x.length; i++) for (let j = 1; j <= y.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1)); return d[x.length][y.length]; };
const letters = w => [...w].filter(c => /[a-zäöüß0-9]/i.test(c));
const bare = w => letters(w).join('').toLocaleLowerCase('de-DE');

/** 一个词里逐字母对齐（不分大小写）。ops: keep（to = 原句里的写法）/ miss（漏的）/ extra（多打或打错的）。 */
function charOps(typed, word) {
  const a = letters(typed), b = letters(word), m = a.length, n = b.length, eq = (p, q) => p.toLocaleLowerCase('de-DE') === q.toLocaleLowerCase('de-DE');
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) dp[i][j] = eq(a[i], b[j]) ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const ops = []; let i = 0, j = 0;
  while (i < m && j < n) {
    if (eq(a[i], b[j])) ops.push({ t: 'keep', ch: a[i++], to: b[j++] });
    else if (dp[i + 1][j] >= dp[i][j + 1]) ops.push({ t: 'extra', ch: a[i++] });
    else ops.push({ t: 'miss', ch: b[j++] });
  }
  while (i < m) ops.push({ t: 'extra', ch: a[i++] });
  while (j < n) ops.push({ t: 'miss', ch: b[j++] });
  return ops;
}

/**
 * 听写批改（2026-11-14 改）：大小写和标点不算错。先按词对齐，再看每个词：
 *   ok 一样 · fix 只差一两个字母（逐字母改，ops 见 charOps）· swap 错了一半以上（整词划掉）· miss 漏了一个词 · extra 多打了一个词
 * 返回 { ok, exact, items }；exact = 连大小写标点都一样。items 里 typed 是你打的、word 是原句里的写法。
 */
export function correct(input, target) {
  const split = s => s.trim().split(/\s+/).map(raw => ({ raw, key: bare(raw) })).filter(w => w.key);
  const a = split(input), b = split(target), m = a.length, n = b.length;
  const near = (x, y) => lev(x, y) * 2 <= Math.max(x.length, y.length);
  const sub = (x, y) => x === y ? 0 : near(x, y) ? 0.5 : 1.2;
  const D = Array.from({ length: m + 1 }, (_, i) => [i]);
  for (let j = 1; j <= n; j++) D[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) D[i][j] = Math.min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + sub(a[i - 1].key, b[j - 1].key));
  const items = []; let i = m, j = n;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && D[i][j] === D[i - 1][j - 1] + sub(a[i - 1].key, b[j - 1].key)) {
      const x = a[--i], y = b[--j];
      items.push(x.key === y.key ? { t: 'ok', typed: x.raw, word: y.raw } : near(x.key, y.key) ? { t: 'fix', typed: x.raw, word: y.raw, ops: charOps(x.raw, y.raw) } : { t: 'swap', typed: x.raw, word: y.raw });
    } else if (i > 0 && D[i][j] === D[i - 1][j] + 1) items.push({ t: 'extra', typed: a[--i].raw });
    else items.push({ t: 'miss', word: b[--j].raw });
  }
  items.reverse();
  return { ok: items.every(o => o.t === 'ok'), exact: input.trim() === target.trim(), items };
}

/** 开口题有几种可接受的说法：挑和识别结果最接近的那一句来评分/展示。 */
export function closest(answers, heard) {
  const h = norm(heard || '');
  if (!h) return answers[0];
  return answers.map(a => [a, lev(norm(a), h)]).sort((p, q) => p[1] - q[1])[0][0];
}

/** 把一句德语切成“词 / 非词”片段，精读里点词用。 */
export function pieces(de) {
  return (de.match(/[A-Za-zÄÖÜäöüß]+|[^A-Za-zÄÖÜäöüß]+/g) || []).map(t => ({ t, word: /[A-Za-zÄÖÜäöüß]/.test(t) }));
}
/** 词条拆成冠词 + 词：'der Kaffee' → { art: 'der', lemma: 'Kaffee' }。 */
export function entry(de) {
  const m = de.match(/^(der|die|das) (.+)$/);
  return m ? { art: m[1], lemma: m[2] } : { art: '', lemma: de };
}

const low = s => s.toLocaleLowerCase('de-DE');
/** 复习卡挖空：词在原句里出现的那一段在哪。找不到返回 null（测试保证每个词都找得到）。 */
export function clozeAt(lineDe, form) {
  const f = form.replace(/[?!.…]+$/, ''), at = low(lineDe).indexOf(low(f));
  return at < 0 ? null : { at, len: f.length };
}
/** 这一句里要挖的空：重点词在句中的位置，从左到右、互不重叠。 */
export function keyGaps(lesson, i) {
  const de = lesson.lines[i].de, out = [];
  for (const w of lesson.words.filter(w => w.line === i)) { const c = clozeAt(de, w.form); if (c && !out.some(o => c.at < o.at + o.len && o.at < c.at + c.len)) out.push(c); }
  return out.sort((a, b) => a.at - b.at);
}
/**
 * 「只写重点词」时听写第 i 句该换成哪一句：有重点词的照旧；没有的换成离它最近、没被听写用过的有重点词的一句；换不出来返回 null（跳过）。
 */
export function keyLine(lesson, i) {
  const has = k => keyGaps(lesson, k).length > 0;
  if (has(i)) return i;
  const used = new Set(lesson.dictation.filter(has));
  for (const d of lesson.dictation.filter(k => !has(k))) {
    const pick = lesson.lines.map((_, k) => k).filter(k => has(k) && !used.has(k)).sort((a, b) => Math.abs(a - d) - Math.abs(b - d) || a - b)[0] ?? null;
    if (d === i) return pick;
    if (pick != null) used.add(pick);
  }
  return null;
}
/* ---------- 播放整段课文 ---------- */
/** 每一句从第几秒开始。 */
export const startsOf = durs => durs.map((_, i) => durs.slice(0, i).reduce((a, b) => a + b, 0));
/** 第 t 秒落在哪一句、这一句里的第几秒。到头了就回到开头。 */
export function spotAt(durs, t) {
  const starts = startsOf(durs), total = durs.reduce((a, b) => a + b, 0);
  if (!(t > 0) || t >= total - 0.05) return { i: 0, offset: 0 };
  const i = starts.findLastIndex(x => x <= t);
  return { i, offset: t - starts[i] };
}

/**
 * 小测结果：每条“现在你能”过没过。它名下的题有一道答错就算没过（评分连不上记的是 null，不算错）。
 * 返回 [{ text, failed: [没过的步骤下标], model: 这一条的示范句 }]。
 */
export function quizOutcome(unit, steps, results) {
  return unit.canDo.map((text, i) => {
    const mine = steps.map((s, at) => ({ s, at })).filter(x => x.s.counts && x.s.ex.can === i);
    return { text, failed: mine.filter(x => results[x.at] === false).map(x => x.at), model: mine.map(x => x.s.ex).find(e => e.type === 'response')?.model || '' };
  });
}

/* ---------- 手帐页的内容 ---------- */
const shelfOf = c => c.kind === 'grammar' ? 'gm' : c.kind === 'pron' ? 'pr' : c.shelf === 'grammar' ? 'gm' : c.shelf === 'pron' ? 'pr' : 'tp';
const G_TOTAL = STORY_SYLLABUS.flatMap(u => u[1]).filter(([, name]) => name).length;

/** 手帐页：学过的内容里发音 / 语法 / 文化各有什么（state 只用到哪几课、哪几次小测做完了）。 */
export function albumOf(state) {
  const done = l => (state.lessons[l.id]?.done ?? state.lessons[l.id]?.d1) != null; // 两天课学完第 1 天就收进手帐
  const texts = STORY_LESSONS;
  const cards = STORY_LESSONS.filter(done).flatMap(l => l.cards.map(c => ({ c, l, shelf: shelfOf(c) })));
  // 拼读小抄：三个发音小节各一张，跟着那一课收进来（旧进度学过第 0 课的也算）
  const cribs = SOUNDS.map(x => ({ s: { title: x.title, rows: x.steps.filter(s => s.type === 'sound').flatMap(s => s.words.map((w, i) => ({ s: i ? '' : s.s, w: w.w, zh: w.zh, c: s.c, pic: s.pic }))) }, got: done({ id: x.lesson }) || done({ id: 'sl-00' }) }));
  const units = STORY_SYLLABUS.map(([name, list], u) => {
    const sum = STORY_UNIT_SUMMARIES.find(x => x.unit === u + 1);
    return { n: u + 1, name, sum, sumGot: !!sum && state.quiz[`unit-${u + 1}`]?.done != null,
      lessons: list.map(([n, plan]) => { const l = texts.find(x => x.n === n), got = !!l && done(l);
        return { n, plan, got, main: got ? cards.find(x => x.l === l && x.c.kind === 'grammar') : null, extra: got ? cards.filter(x => x.l === l && x.shelf === 'gm' && x.c.kind !== 'grammar') : [] }; }) };
  });
  // 单词：学过的课的重点词；最近一次复习没选「认识」的算不熟
  const words = STORY_LESSONS.filter(done).flatMap(l => l.words.map(w => ({ w, l, weak: !!state.cards[`${l.id}:${w.de}`]?.weak })));
  return { cribs, pron: cards.filter(x => x.shelf === 'pr'), tips: cards.filter(x => x.shelf === 'tp'), units, words,
    count: { pr: cribs.filter(x => x.got).length + cards.filter(x => x.shelf === 'pr').length, gm: cards.filter(x => x.c.kind === 'grammar').length, gmAll: G_TOTAL, tp: cards.filter(x => x.shelf === 'tp').length, wd: words.length, weak: words.filter(x => x.weak).length } };
}

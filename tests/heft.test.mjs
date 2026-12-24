import test from 'node:test';
import assert from 'node:assert/strict';
import { STORY_LESSONS, STORY_UNIT_SUMMARIES, SOUNDS, NOTES, NOTE_LINKS, TESTS } from '../data/story-lessons.js';
import { DAILY, migrate, addWrong, rateWrong, ratePack, noteMissed, noteGrammar, notePoint, clearPoint, clearWords, blank, needsIntro, exportCode, importCode, course, today, reviewQueue, findItem, completeLesson, completeDay1, partOf, completeQuiz, rateCard, submitCheck, markRead, dayNum, CARD_GAPS } from '../heft/js/store.js';
import { execFileSync } from 'node:child_process';
import { UNITS, TOTAL, nodesOf, nodeOf, got, learnt, linked, pointOf, weakPoint, weakPoints, weakWords, drillOf, cribs } from '../heft/js/graph.js';
import { PICS } from '../heft/js/art-lessons.js';
import { packGroups, findExercise, reviewOptions, kindOf, mistake, askAgain, spotAt, keyLine, keyGaps, buildLesson, buildQuiz, buildReview, rulerOf, correct, closest, pieces, entry, sameText, clozeAt, quizOutcome, tableGroups } from '../heft/js/flow.js';

const DAY = 86400000, T0 = new Date(2026, 10, 12, 9).getTime();
const L1 = STORY_LESSONS[0];

test('首次引导：新用户要显示，看完后不再显示', () => {
  assert.equal(needsIntro(blank(), false), true);
  assert.equal(needsIntro(blank(), true), false);
});

test('首次引导：已有课程或小测进度就不显示', () => {
  const lesson = blank();
  lesson.lessons['sl-00'] = { at: 1 };
  assert.equal(needsIntro(lesson, false), false);
  const quiz = blank();
  quiz.quiz['unit-1'] = { done: 0 };
  assert.equal(needsIntro(quiz, false), false);
});

test('换手机：进度按 UTF-8 原样往返，含中文字段', () => {
  const s = blank();
  completeLesson(s, L1, T0);
  s.lessons[L1.id].笔记 = '复习 Grüß dich 👋';
  const code = exportCode(s);
  assert.equal(code, 'MD1.' + Buffer.from(JSON.stringify(s)).toString('base64url'));
  assert.deepEqual(importCode(` \n${code}\t`), s);
});

test('换手机：缺少的进度字段补上默认值', () => {
  assert.deepEqual(importCode(exportCode({ shift: 2 })), { ...blank(), shift: 2 });
});

test('换手机：拒绝无效口令和进度格式', () => {
  for (const code of ['', 'MD2.e30', 'MD1.%', 'MD1.A', 'MD1.YQ', exportCode(null), exportCode([]), exportCode(3)]) {
    assert.throws(() => importCode(code), Error);
  }
  for (const key of ['lessons', 'cards', 'checks', 'quiz', 'log']) {
    for (const value of [[], null, '']) assert.throws(() => importCode(exportCode({ [key]: value })), Error);
  }
});

test('课程顺序：第 1–4 课 → 第 1 单元总表与小测 → 第 5–7 课 → 第 2 单元 → 第 8–10 课 → 第 3 单元总表与小测', () => {
  assert.deepEqual(course().map(i => i.id), ['sl-01', 'sl-02', 'sl-03', 'sl-04', 'unit-1', 'sl-05', 'sl-06', 'sl-07', 'unit-2', 'sl-08', 'sl-09', 'sl-10', 'unit-3', 'sl-11a', 'sl-11', 'sl-12', 'sl-12a', 'sl-13', 'unit-4', 'sl-14', 'sl-15', 'unit-5']);
});

test('一天学一天的量：学完第 1 天就休息，第二天接着第 2 天，再下一天才是下一课', () => {
  const s = blank();
  assert.equal(today(s, T0).item.id, 'sl-01'); assert.equal(partOf(s, L1), 1);
  completeDay1(s, L1, T0);
  const rest = today(s, T0 + 3600000);
  assert.equal(rest.kind, 'rest'); assert.equal(rest.next.id, 'sl-01');
  assert.equal(today(s, T0 + DAY).item.id, 'sl-01'); assert.equal(partOf(s, L1), 2);
  completeLesson(s, L1, T0 + DAY);
  assert.equal(today(s, T0 + 2 * DAY).item.id, 'sl-02');
});

test('旧进度：第 0 课没有了，学习记录还认得；第 1–4 课学到一半的从头来，学完的不动', () => {
  const s = blank(); s.lessons = { 'sl-00': { done: 1 }, 'sl-01': { done: 2 }, 'sl-02': { at: 30 } };
  migrate(s, T0);
  assert.equal(findItem('sl-00').lesson.title, '发音入门'); assert.ok(!course().some(i => i.id === 'sl-00'));
  assert.equal(s.lessons['sl-02'].at, undefined); assert.equal(s.lessons['sl-01'].done, 2);
  s.lessons['sl-02'].at = 5; migrate(s, T0); assert.equal(s.lessons['sl-02'].at, 5, '只清一次');
  assert.ok(cribs(s).every(c => c.got), '学过第 0 课的，小抄都在');
});

test('学完的课隔天进复习：卡 + 课后小材料 + 隔天检查', () => {
  const s = blank();
  completeLesson(s, L1, T0);
  assert.equal(reviewQueue(s, T0).length, 0, '当天不复习');
  const q = reviewQueue(s, T0 + DAY);
  assert.equal(q.filter(x => x.type === 'card').length, L1.words.length);
  assert.equal(q.filter(x => x.type === 'reading').length, 1);
  assert.equal(q.filter(x => x.type === 'check').length, 1);
  assert.equal(today(s, T0 + DAY).cards, L1.words.length);
});

test('复习：做对往后推，没做对明天再来，做到第 3 级毕业', () => {
  const s = blank(); completeLesson(s, L1, T0);
  const [a, b] = reviewQueue(s, T0 + DAY).filter(x => x.type === 'card');
  rateCard(s, a.key, true, T0 + DAY); rateCard(s, b.key, false, T0 + DAY);
  assert.equal(s.cards[a.key].due, dayNum(T0 + DAY) + CARD_GAPS[1]);
  assert.equal(s.cards[b.key].due, dayNum(T0 + DAY) + 1);
  for (let i = 1; i < CARD_GAPS.length; i++) rateCard(s, a.key, true, T0 + DAY);
  assert.equal(s.cards[a.key].grad, true);
  assert.ok(!reviewQueue(s, T0 + 400 * DAY).some(x => x.key === a.key));
});

test('小材料读过不再出现；隔天检查两次通过后结束', () => {
  const s = blank(); completeLesson(s, L1, T0);
  markRead(s, L1.id, T0 + DAY);
  assert.ok(!reviewQueue(s, T0 + DAY).some(x => x.type === 'reading'));
  submitCheck(s, L1.id, false, T0 + DAY);
  assert.ok(reviewQueue(s, T0 + 2 * DAY).some(x => x.type === 'check'), '没过，第二天再查');
  submitCheck(s, L1.id, true, T0 + 2 * DAY); submitCheck(s, L1.id, true, T0 + 6 * DAY);
  assert.equal(s.checks[L1.id].grad, true);
});

test('重学一课不改原日期；学习日志只记学过的日子', () => {
  const s = blank(); completeLesson(s, L1, T0); completeLesson(s, L1, T0 + 5 * DAY);
  assert.equal(s.lessons[L1.id].done, dayNum(T0));
  assert.equal(Object.keys(s.log).length, 1);
});

test('全部学完后首页是休息态、没有下一课', () => {
  const s = blank();
  STORY_LESSONS.slice(0, 4).forEach((l, i) => completeLesson(s, l, T0 + i * DAY));
  assert.equal(today(s, T0 + 5 * DAY).item.id, 'unit-1');
  completeQuiz(s, STORY_UNIT_SUMMARIES[0], [], T0 + 5 * DAY);
  STORY_LESSONS.slice(4).forEach((l, i) => completeLesson(s, l, T0 + (6 + i) * DAY));
  STORY_UNIT_SUMMARIES.slice(1).forEach(u => completeQuiz(s, u, [], T0 + 30 * DAY));
  const t = today(s, T0 + 60 * DAY);
  assert.equal(t.kind, 'rest'); assert.equal(t.next, null);
});

test('一课两天：第 1 天预习、听、精读、词包，词当天进复习；第 2 天练习到开口，学完才盖章', () => {
  const L5 = STORY_LESSONS.find(l => l.id === 'sl-05'), s = blank();
  STORY_LESSONS.slice(0, 4).forEach((l, i) => completeLesson(s, l, T0 + i * DAY));
  completeQuiz(s, STORY_UNIT_SUMMARIES[0], [], T0 + 5 * DAY);
  const D = T0 + 6 * DAY;
  assert.equal(today(s, D).item.id, 'sl-05'); assert.equal(partOf(s, L5), 1);
  const d1 = buildLesson(L5, 1), d2 = buildLesson(L5, 2), all = buildLesson(L5);
  assert.deepEqual([...new Set(d1.map(x => x.seg))], ['preview', 'listen', 'read', 'pack', 'finish']);
  assert.deepEqual([...new Set(d2.map(x => x.seg))], ['practice', 'relisten', 'dictation', 'shadow', 'retell', 'speak', 'finish']);
  assert.equal(d1.at(-1).day, 1); assert.equal(d1.length + d2.length, all.length + 1, '两天加起来就是全套，多一张第 1 天的完成页');
  assert.equal(d2.filter(x => x.type === 'listenQ').length, 1 + L5.listenMore.length, '盲听后的问题一题一屏');
  completeDay1(s, L5, D);
  let t = today(s, D + 3600000);
  assert.equal(t.kind, 'rest'); assert.equal(t.item.id, 'sl-05'); assert.equal(t.next.id, 'sl-05', '明天还是这一课');
  assert.equal(s.lessons['sl-05'].done, undefined);
  t = today(s, D + DAY);
  assert.equal(t.kind, 'go'); assert.equal(t.item.id, 'sl-05'); assert.equal(partOf(s, L5), 2);
  assert.equal(reviewQueue(s, D + DAY).filter(x => x.lessonId === 'sl-05').length, 0, '昨天的词第 2 天上课就练，开头不重复出');
  assert.ok(got(s, 5) && !learnt(s, 5), '第 1 天学完就收进手帐，整课学完才算学了一课');
  rateCard(s, `sl-05:${L5.words[0].de}`, true, D + DAY);
  completeLesson(s, L5, D + DAY);
  assert.equal(s.cards[`sl-05:${L5.words[0].de}`].stage, 1, '学完第 2 天不重置已经复习过的卡');
  assert.equal(s.cards[`sl-05:${L5.words[1].de}`].stage, 1, '第 2 天练过、没做错的词算复习过一次');
  assert.equal(s.cards[`sl-05:${L5.words[1].de}`].due, dayNum(D + DAY) + CARD_GAPS[1]);
  assert.equal(partOf(s, L5), 0); assert.equal(today(s, D + DAY).kind, 'rest');
});

test('整课重学：发音 → 预习 → 带字幕听 → 精读 → 练习 → 再听答题 → 听写 → 跟读 → 复述 → 开口 → 完成', () => {
  const steps = buildLesson(L1), segs = [...new Set(steps.map(s => s.seg))];
  assert.deepEqual(segs, ['sound', 'preview', 'listen', 'read', 'practice', 'relisten', 'dictation', 'shadow', 'retell', 'speak', 'finish']);
  assert.deepEqual(steps.filter(s => s.seg === 'listen').map(s => s.type), ['watch'], '第一遍带字幕、不考');
  assert.deepEqual(steps.filter(s => s.seg === 'relisten').map(s => s.type), ['listen', 'listenQ', 'listenQ'], '理解题放在学完之后的盲听');
  assert.equal(steps.filter(s => s.type === 'who').length, L1.cast.length + 1, '“你”也有一屏');
  assert.equal(steps.filter(s => s.type === 'line').length, L1.lines.length);
  assert.equal(new Set(steps.filter(s => s.type === 'card').map(s => s.card)).size, L1.cards.length, '每张卡都排进去了');
  const g = L1.cards.find(c => c.kind === 'grammar');
  assert.deepEqual(steps.filter(s => s.card === g).map(s => s.part), ['src', ...g.drill.map(() => 'q'), 'full', 'rule'], '语法卡先做后讲：原句 → 小题 → 整张表 → 规则');
  assert.equal(steps.filter(s => s.type === 'retell').length, L1.lines.filter(l => l.who === 'Lin').length);
  assert.ok(buildLesson(STORY_LESSONS[2]).some(s => s.type === 'pack'), '第 3 课带词包');
  for (const l of STORY_LESSONS) for (const s of buildLesson(l)) if (s.ex?.type === 'match') assert.ok(s.ex.pairs.length <= 5, `${l.id} 连线一屏不超过 5 对`);
});

test('语法卡紧跟它 after 的那一句', () => {
  const steps = buildLesson(L1).filter(s => s.seg === 'read');
  for (const card of L1.cards) {
    const at = steps.findIndex(s => s.card === card);
    let k = at - 1; while (steps[k].type === 'card') k--;
    assert.equal(steps[k].i, card.after);
  }
});

test('语法卡的小题都出自已经读过的课文原句，答案对得上变位表', () => {
  for (const l of STORY_LESSONS) for (const c of l.cards || []) {
    if (c.kind !== 'grammar') continue;
    assert.ok(c.drill?.length, `${l.id} 语法卡要有小题`);
    for (const d of c.drill) {
      assert.ok(d.line <= c.after, `${l.id} ${d.de} 出在这张卡之前`);
      assert.ok(l.lines[d.line].de.includes(d.de), `${l.id} ${d.de} 是课文原句`);
      assert.ok(d.de.includes(d.v) && l.lines[d.line].de.split(/[^A-Za-zÄÖÜäöüß]+/).includes(d.sj), `${l.id} ${d.de} 标得出动词和主语`);
      assert.equal(c.table.rows[d.row][d.col || 1].replace('⁠', ''), c.table.labels ? d.say : d.v.toLowerCase(), `${l.id} ${d.de} 的答案就是表里那一格`); // 冠词表一格是“冠词 + 名词”
      [].concat(d.no).forEach(n => assert.notEqual(n, d.v));
    }
  }
});

test('发音 3 小节：放在第 1–3 课第 1 天开头，字母一个不漏，一音一屏；每课最后一步都是完成页', () => {
  assert.deepEqual(SOUNDS.map(s => s.lesson), ['sl-01', 'sl-02', 'sl-03']);
  const all = SOUNDS.flatMap(s => s.steps), sounds = all.filter(s => s.type === 'sound');
  assert.deepEqual(sounds.filter(s => s.name).map(s => s.id).sort().join(''), [...'ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜß'].sort().join(''));
  assert.equal(new Set(sounds.map(s => s.id)).size, sounds.length);
  sounds.forEach(s => { assert.ok(!/拼音|英语/.test(s.c), s.id); s.words.forEach(w => assert.ok(/\[.+?\]/.test(w.w), `${s.id} ${w.w} 要标出读音`)); });
  const seen = new Set();
  for (const s of all) { if (s.type === 'sound') seen.add(s.id); if (s.type === 'pair') s.about.forEach(a => assert.ok(seen.has(a), `听辨 ${s.items.map(x => x.w)} 考的 ${a} 还没教`)); }
  assert.equal(all.filter(s => s.type === 'pair').length, 13);
  for (const n of [0, 1, 2]) { const d1 = buildLesson(STORY_LESSONS[n], 1); assert.equal(d1[0].seg, 'sound'); assert.equal(d1.filter(s => s.type === 'pause').length, 1); assert.ok(!buildLesson(STORY_LESSONS[n], 2).some(s => s.seg === 'sound')); }
  assert.equal(buildLesson(STORY_LESSONS[2], 2)[0].type, 'pack', '第 3 课的数字放第 2 天开头');
  assert.ok(!buildLesson(STORY_LESSONS[2], 1).some(s => s.seg === 'pack'));
  for (const l of STORY_LESSONS) assert.equal(buildLesson(l).at(-1).type, 'finish');
  assert.equal(buildQuiz(STORY_UNIT_SUMMARIES[0]).at(-1).type, 'quizResult');
});

test('预习：每个词一屏，末尾一道配对；能配对的词至少 4 个', () => {
  for (const l of STORY_LESSONS) {
    const p = buildLesson(l, 1).filter(s => s.seg === 'preview');
    assert.equal(p.filter(s => s.type === 'word').length, l.preview.length); assert.equal(p.at(-1).type, 'pvMatch');
    assert.ok(new Set(l.preview.filter(x => !x.de.includes(' · ')).map(x => x.zh)).size >= 4, l.id);
  }
});

test('完成页：每条“学会了”都配到一句真的课文；可分动词拆开的那几句对得上', () => {
  for (const l of STORY_LESSONS) {
    assert.equal(l.canEg.length, l.canDo.length, l.id); l.canEg.forEach(i => assert.ok(i == null || l.lines[i], `${l.id} ${i}`));
    for (const c of l.cards) if (c.split) { const s = c.split; assert.ok(l.lines[s.line].de.includes(s.form) && s.pre + s.stem === s.slots.at(-1)[0] + s.stem);
      s.more.forEach(([i, v, p, inf, , part]) => { const de = part || l.lines[i].de; assert.ok(l.lines[i].de.toLowerCase().includes(de.toLowerCase().replace(/^ich /, '')), de); assert.match(de, new RegExp(`\\s${v}\\s.*${p}\\.$`)); assert.ok(inf.startsWith(p)); }); }
  }
});

test('单元总表：行头不同的表各占一屏', () => {
  for (const u of STORY_UNIT_SUMMARIES) assert.equal(buildQuiz(u).filter(s => s.type === 'unitTable').length, tableGroups(u).length);
  assert.equal(tableGroups(STORY_UNIT_SUMMARIES[2]).length, 2); assert.equal(tableGroups(STORY_UNIT_SUMMARIES[0]).length, 1);
});

test('进度尺：整课一条，不在每一环节清零；刻度是环节分界，带当前环节的名字', () => {
  const steps = buildLesson(L1), n = steps.length - 1, at = steps.findIndex(s => s.type === 'dictate');
  const r = rulerOf(steps, at);
  assert.equal(r.p, at / n); assert.equal(r.name, '听写');
  assert.equal(r.marks[0], 0); assert.equal(r.marks.at(-1), 1);
  assert.equal(r.marks.length, new Set(steps.slice(0, n).map(s => s.seg)).size + 1);
  assert.ok(rulerOf(steps, at + 1).p > r.p, '往前走只增不减');
  assert.equal(rulerOf(steps, n).p, 1);
  assert.equal(rulerOf(steps, 0).name, '发音');
});

test('听写批改：大小写和标点不算错；差一两个字母逐字母改，整词错整词划，漏词多词各记一处', () => {
  const lax = correct(' wie bitte tim ', 'Wie bitte? Tim?');
  assert.equal(lax.ok, true); assert.equal(lax.exact, false);
  assert.equal(correct('Wie bitte? Tim?', 'Wie bitte? Tim?').exact, true);
  const r = correct('das ist die Küe', 'Das ist die Küche');
  assert.equal(r.ok, false);
  assert.deepEqual(r.items.map(o => o.t), ['ok', 'ok', 'ok', 'fix']);
  assert.deepEqual(r.items[3].ops.filter(o => o.t === 'miss').map(o => o.ch), ['c', 'h']);
  assert.deepEqual(correct('Tschüßs', 'Tschüss').items[0].ops.filter(o => o.t !== 'keep').map(o => o.t + o.ch), ['extraß', 'misss']);
  assert.deepEqual(correct('Büö', 'Vogel').items.map(o => o.t), ['swap'], '错了一半以上：整词划掉');
  assert.deepEqual(correct('Das die Küche', 'Das ist die Küche').items.map(o => o.t), ['ok', 'miss', 'ok', 'ok']);
  assert.deepEqual(correct('Das ist ist die Küche', 'Das ist die Küche').items.filter(o => o.t === 'extra').length, 1);
});

test('开口题：挑最接近的那句标准答案；点词切分与词条拆冠词', () => {
  assert.equal(closest(['Ja. Ich bin Lin.', 'Ja. Hallo! Ich bin Lin.'], 'ja hallo ich bin lin'), 'Ja. Hallo! Ich bin Lin.');
  assert.equal(closest(['A', 'B'], ''), 'A');
  assert.ok(sameText('Ja, bitte. Danke!', 'ja bitte danke'));
  assert.deepEqual(pieces('Oh nein, mein Bus!').filter(p => p.word).map(p => p.t), ['Oh', 'nein', 'mein', 'Bus']);
  assert.deepEqual(entry('der Kaffee'), { art: 'der', lemma: 'Kaffee' });
  assert.deepEqual(entry('Wie bitte?'), { art: '', lemma: 'Wie bitte?' });
});

test('每条要念的字都有正式录音（改了课文要重跑 voice-script.mjs 和 gen_story_audio.py）', async () => {
  const { readFileSync, existsSync } = await import('node:fs');
  const { createHash } = await import('node:crypto');
  const { storyAudioItems } = await import('../data/story-lessons.js');
  const dir = new URL('../audio/story/', import.meta.url);
  const manifest = JSON.parse(readFileSync(new URL('manifest.json', dir), 'utf8'));
  for (const { voice, text } of storyAudioItems()) {
    const id = createHash('sha1').update(`${voice}|${text}`).digest('hex').slice(0, 12);
    assert.ok(manifest[id] > 0 && existsSync(new URL(`${id}.mp3`, dir)), `缺录音：${voice}「${text}」`);
  }
});

test('复习排成一步步：卡 → 小材料（读 + 一道题）→ 隔天检查；复习了几张卡记进日志', () => {
  const s = blank(); completeLesson(s, L1, T0);
  const steps = buildReview(reviewQueue(s, T0 + DAY), id => findItem(id).lesson);
  assert.deepEqual([...new Set(steps.map(x => x.type))], ['rvCard', 'rvRead', 'ex', 'speak']);
  assert.equal(steps.filter(x => x.type === 'rvCard').length, L1.words.length);
  assert.ok(steps.every(x => x.lesson === L1), '每一步都带着它属于哪一课');
  assert.equal(steps.at(-1).check, L1.id);
  const cards = reviewQueue(s, T0 + DAY).filter(x => x.type === 'card');
  rateCard(s, cards[0].key, true, T0 + DAY); rateCard(s, cards[1].key, false, T0 + DAY);
  const day = Object.keys(s.log).sort().at(-1);
  assert.equal(s.log[day].find(e => e.type === 'review').n, 2);
});

test('复习卡挖空：每个词都能在它那句课文里找到', () => {
  for (const l of STORY_LESSONS) for (const w of l.words || []) assert.ok(clozeAt(l.lines[w.line].de, w.form), `${l.id} ${w.de} 在第 ${w.line} 句里找不到「${w.form}」`);
  assert.deepEqual(clozeAt('Wie bitte? Tim?', 'Wie bitte?'), { at: 0, len: 9 });
});

test('单元小测：总表 → 表格练习 → 新听力 → 开口；每条“现在你能”都有题检验，错一道就要再练', () => {
  const unit = STORY_UNIT_SUMMARIES[0], steps = buildQuiz(unit);
  assert.deepEqual([...new Set(steps.map(x => x.seg))], ['table', 'quiz', 'finish']);
  assert.equal(steps.filter(x => x.type === 'quizListen').length, 1);
  const counted = steps.filter(x => x.counts);
  assert.equal(counted.length, unit.quiz.questions.length + unit.quiz.speak.length);
  unit.canDo.forEach((c, i) => assert.ok(counted.some(x => x.ex.can === i), `没有题检验「${c}」`));
  assert.ok(counted.every(x => x.ex.can >= 0 && x.ex.can < unit.canDo.length));
  const results = {}; steps.forEach((x, at) => { if (x.counts) results[at] = true; });
  assert.ok(quizOutcome(unit, steps, results).every(o => !o.failed.length));
  const bad = steps.findIndex(x => x.counts && x.ex.can === 2), skipped = steps.findIndex(x => x.counts && x.ex.can === 0);
  results[bad] = false; results[skipped] = null; // null = 评分连不上，不算错
  const out = quizOutcome(unit, steps, results);
  assert.deepEqual(out.map(o => o.failed.length), [0, 0, 1, 0, 0]);
  assert.deepEqual(out[2].failed, [bad]);
  assert.equal(out[1].model, 'Ich komme aus Singapur.');
});

test('拼写只差一两个字母：级别不动，明天再来', () => {
  const s = blank(); completeLesson(s, L1, T0);
  const key = Object.keys(s.cards)[0];
  rateCard(s, key, true, T0 + DAY);
  const stage = s.cards[key].stage;
  rateCard(s, key, 'fuzzy', T0 + 4 * DAY);
  assert.equal(s.cards[key].stage, stage);
  assert.equal(s.cards[key].due, dayNum(T0 + 4 * DAY) + 1);
});

test('手帐的知识网：每条讲解有固定编号，补的数据和线都对得上，主语法排第一', () => {
  const ids = new Set();
  for (const l of STORY_LESSONS) {
    l.cards.forEach(c => { const id = `${l.id}.${c.key}`; assert.ok(c.key && !ids.has(id), id); ids.add(id); });
    const nd = nodesOf(l.n); assert.ok(nd[0].main, l.id); assert.equal(nd.filter(x => x.main).length, 1);
    nd.forEach(x => { assert.equal(nodeOf(x.id).id, x.id); if (x.kind !== 'tp') assert.ok([...x.name].length <= 20, `${x.id} 名字太长，网里放不下：${x.name}`); });
  }
  for (const k of [...Object.keys(NOTES), ...Object.keys(TESTS)]) assert.ok(ids.has(k), k);
  NOTE_LINKS.forEach(([a, b]) => { assert.ok(nodeOf(a) && nodeOf(b), `${a} → ${b}`); assert.ok(nodeOf(a).n <= nodeOf(b).n, `${a} → ${b} 倒着接了`); });
  assert.equal(TOTAL, UNITS.reduce((n, u) => n + u.ls.length, 0)); assert.deepEqual(linked('sl-09.akk').from, ['sl-06.ein', 'sl-08.mein', 'sl-09.haben']);
});

test('每道练习最多记到一条上，题号都存在；填空和拼句基本都标了考哪一条', () => {
  const all = Object.values(TESTS).flat(); assert.equal(new Set(all).size, all.length, '同一道题记了两条');
  all.forEach(k => { const [id, ex] = k.split(':'); assert.ok(findExercise(id, ex), k); });
  assert.equal(pointOf('sl-09', { type: 'ex', ex: { id: 'x2' } }), 'sl-09.akk'); assert.equal(pointOf(null, { type: 'ex', wrong: 'unit-3:z5', ex: { id: 'z5' } }), 'sl-09.akk');
  assert.equal(pointOf('sl-09', { type: 'card', part: 'q', card: STORY_LESSONS[8].cards.find(c => c.kind === 'grammar') }), 'sl-09.akk'); assert.equal(pointOf('sl-09', { type: 'ex', ex: { id: 'x12' } }), null);
});

test('常错：做满 5 题、错三成以上才算；只看最近 12 题；练一轮全对就拿走；旧的按课累计留着不猜', () => {
  const s = blank(), id = 'sl-09.akk'; s.gram = { 'sl-09': { ok: 1, no: 9 } };
  assert.equal(weakPoints(s).length, 0, '旧数据分不清是哪一条，不拿来猜'); assert.deepEqual(s.gram, { 'sl-09': { ok: 1, no: 9 } });
  for (const ok of [false, false, true, true]) notePoint(s, id, ok); assert.equal(weakPoint(s, id), null, '不满 5 题');
  notePoint(s, id, true); assert.deepEqual(weakPoint(s, id), { no: 2, of: 5 });
  notePoint(s, 'sl-07.kein', false); for (let i = 0; i < 4; i++) notePoint(s, 'sl-07.kein', false); assert.deepEqual(weakPoints(s).map(o => o.x.id), ['sl-07.kein', id], '错得多的在前');
  for (let i = 0; i < 12; i++) notePoint(s, id, true); assert.equal(weakPoint(s, id), null); assert.equal(s.pts[id].length, 12);
  clearPoint(s, 'sl-07.kein'); assert.equal(weakPoints(s).length, 0);
  completeLesson(s, L1, T0); const key = Object.keys(s.cards)[0]; rateCard(s, key, false, T0 + DAY); assert.equal(weakWords(s).length, 0, '错一次不算');
  rateCard(s, key, false, T0 + 2 * DAY); assert.deepEqual(weakWords(s).map(o => o.key), [key]); clearWords(s, [key]); assert.equal(weakWords(s).length, 0);
});

test('练一条：每条主语法都凑得满 5 题，不重复；小语法点至少 2 题；填空的答案填回去是原句', () => {
  for (const l of STORY_LESSONS) for (const x of nodesOf(l.n)) {
    const d = drillOf(x.id); if (x.main) assert.equal(d.length, 5, x.id); else if (x.kind === 'gm' && x.more.drill) assert.ok(d.length >= 2, x.id);
    if (!x.pack) assert.equal(new Set(d.map(e => `${e.type}${e.answer}${e.prompt}${e.audioText || ''}`)).size, d.length, `${x.id} 有重复的题`);
    d.filter(e => e.id?.startsWith('d')).forEach(e => { assert.ok(e.prompt.includes('___') && e.options.length >= 2, `${x.id} ${e.prompt}`); assert.ok(l.lines[e.line].de.toLowerCase().includes(e.prompt.replace('___', e.options[0]).replace(/[.]$/, '').toLowerCase()), `${x.id} ${e.prompt}`); });
  }
});

test('应用引用的每个本地文件都在仓库里（2026-11-15 清理时误删过录音文件，本机有、线上没有，开口题一直评不了分）', async () => {
  const { readFileSync } = await import('node:fs');
  const tracked = new Set(execFileSync('git', ['-c', 'core.quotepath=off', 'ls-files'], { encoding: 'utf8', maxBuffer: 1 << 26 }).split('\n'));
  const { posix } = await import('node:path');
  const seen = new Set(), todo = ['heft/js/app.js', 'heft/index.html'];
  while (todo.length) {
    const f = todo.pop(); if (seen.has(f)) continue; seen.add(f);
    assert.ok(tracked.has(f), `${f} 没进仓库，线上会找不到`);
    if (!/\.(js|html)$/.test(f)) continue;
    const s = readFileSync(f, 'utf8');
    const re = f.endsWith('.html') ? /(?:src|href)="(?!https?:|data:|#)([^"#]+)"/g : /(?:from|import|import\(|new URL\()\s*['"](\.{1,2}\/[^'"]+)['"]/g;
    for (const m of s.matchAll(re)) { const g = posix.join(posix.dirname(f), m[1].split('?')[0]); if (!g.endsWith('/')) todo.push(g); }
  }
  assert.ok(seen.has('js/pcm-capture-worklet.js'), '要能查到录音文件');
});

test('暂停后从原处接着放：时间换算成第几句、句内第几秒；放到头回到开头', () => {
  assert.deepEqual(spotAt([2, 3, 4], 0), { i: 0, offset: 0 });
  assert.deepEqual(spotAt([2, 3, 4], 3.5), { i: 1, offset: 1.5 });
  assert.deepEqual(spotAt([2, 3, 4], 5), { i: 2, offset: 0 });
  assert.deepEqual(spotAt([2, 3, 4], 9), { i: 0, offset: 0 });
});

test('只写重点词：每一屏都有空可填，不重复同一句；换不出来才跳过', () => {
  for (const l of STORY_LESSONS.filter(l => l.lines)) {
    const got = l.dictation.map(i => keyLine(l, i)), real = got.filter(i => i != null);
    real.forEach(i => assert.ok(keyGaps(l, i).length, `${l.id} 第 ${i} 句没有重点词`));
    assert.equal(new Set(real).size, real.length, `${l.id} 重复听写同一句`);
    assert.ok(real.length >= 3, `${l.id} 只剩 ${real.length} 句`);
  }
});

test('再听一遍只放答案那几句：每道听力题都写了 from，下标有效', () => {
  for (const l of STORY_LESSONS.filter(l => l.lines)) for (const q of [l.listenQuestion, ...(l.listenMore || [])]) assert.ok(q.from?.length && q.from.every(i => l.lines[i]), `${l.id}/${q.id}`);
  for (const u of STORY_UNIT_SUMMARIES) for (const q of u.quiz.questions) assert.ok(q.from?.length && q.from.every(i => u.quiz.listen.lines[i]), `unit-${u.unit}/${q.id}`);
});

/* ---------- 复习答题（2026-12-23） ---------- */
const TWO = STORY_LESSONS.filter(l => l.days > 1);
/** 一个学习者照课程往前学 days 天：练习、复习的答对率是 p。返回每天出几题、当天排不上几题。 */
function learner(p, days, seed) {
  let r = seed; const rnd = () => (r = r * 48271 % 2147483647) / 2147483647;
  const ls = [...STORY_LESSONS]; for (let k = 0; ls.length < 40; k++) ls.push({ ...TWO[k % TWO.length], id: `${TWO[k % TWO.length].id}x${k}` });
  const s = blank(), asked = [], left = []; let i = 0, quiz = false;
  for (let d = 0; d < days; d++) {
    const ts = T0 + d * DAY, all = [s.cards, s.packs, s.wrong].flatMap(x => Object.entries(x)).filter(([k, c]) => !c.grad && c.due <= dayNum(ts) && s.lessons[k.split(':')[0]]?.done != null).length; // 第 2 天还没上的课，词留给上课练
    const q = reviewQueue(s, ts, ls), ask = q.filter(x => ['card', 'pack', 'wrong'].includes(x.type));
    asked.push(ask.length); left.push(all - ask.length);
    for (const x of q) { const ok = rnd() < p; x.type === 'card' ? rateCard(s, x.key, ok, ts) : x.type === 'pack' ? ratePack(s, x.key, ok, ts) : x.type === 'wrong' ? rateWrong(s, x.key, ok, ts) : x.type === 'reading' ? markRead(s, x.lessonId, ts) : submitCheck(s, x.lessonId, ok, ts); }
    assert.equal(reviewQueue(s, ts, ls).filter(x => ['card', 'pack', 'wrong'].includes(x.type)).length, Math.min(all - ask.length, DAILY - ask.length), '今天做完了就不再冒新的');
    if (quiz) { quiz = false; continue; }
    const l = ls[i]; if (partOf(s, l) === 1) { completeDay1(s, l, ts); continue; }
    for (const ex of l.exercises || []) if (rnd() > p) { if (ex.type === 'match') noteMissed(s, l.id, [l.words[0].de]); else { const m = mistake(l, { type: 'ex', ex }); if (m.keep) addWrong(s, l.id, ex.id, ts); noteMissed(s, l.id, m.words); } }
    completeLesson(s, l, ts); i++; quiz = i === 4 || (i > 4 && (i - 4) % 3 === 0);
  }
  return { asked, left };
}
test('每天最多 15 题；答对率 75% 时排不上的题也不会越积越多', () => {
  const avg = (runs, from) => runs.reduce((n, r) => n + r.left.slice(from, from + 10).reduce((a, b) => a + b, 0) / 10, 0) / runs.length;
  for (const [p, most] of [[0.75, 45], [0.85, 20]]) {
    const runs = [11, 222, 3333, 44444, 5555, 666, 77, 8].map(seed => learner(p, 60, seed));
    assert.ok(runs.every(r => Math.max(...r.asked) <= DAILY), '一天超过 15 题');
    assert.ok(avg(runs, 50) < most, `答对率 ${p}：第 50–60 天平均积压 ${avg(runs, 50).toFixed(0)} 题`);
    assert.ok(avg(runs, 50) - avg(runs, 30) < DAILY, `答对率 ${p}：积压还在涨`);
  }
});

test('词包词进复习：每个词包都分成 3–5 个一组，不重复排重点词；老进度打开时补上，一天两组', () => {
  const groups = STORY_LESSONS.flatMap(packGroups), own = new Set(STORY_LESSONS.flatMap(l => (l.words || []).map(w => w.de)));
  groups.forEach(g => { assert.ok(g.items.length >= 3 && g.items.length <= 5, `${g.key} 有 ${g.items.length} 个`); assert.equal(new Set(g.items.map(i => i.zh)).size, g.items.length, `${g.key} 中文重复，没法连线`); });
  for (const l of STORY_LESSONS) for (const i of l.wordPack?.items || []) assert.ok(own.has(i.de) || groups.some(g => g.items.some(x => x.de === i.de)), `${l.id} ${i.de} 从不复习`);
  const s = blank(); STORY_LESSONS.forEach((l, i) => completeLesson(s, l, T0 + i * DAY)); s.packs = {};
  const T = T0 + 20 * DAY; migrate(s, T);
  assert.equal(Object.keys(s.packs).length, groups.length);
  assert.equal(Object.values(s.packs).filter(c => c.due === dayNum(T) + 1).length, 2);
  const due = JSON.stringify(s.packs); migrate(s, T + DAY); assert.equal(JSON.stringify(s.packs), due, '补过的不再动');
});

test('上课做错的练习隔天原题再来，做对就移出；考词的记到词上；考课文细节的不留', () => {
  const s = blank(); completeLesson(s, L1, T0);
  const gap = L1.exercises.find(x => x.type === 'choice' && x.prompt.includes('___')), detail = STORY_LESSONS[3].exercises.find(x => x.detail);
  assert.deepEqual(mistake(L1, { type: 'ex', ex: gap }), { words: [], keep: true });
  assert.deepEqual(mistake(L1, { type: 'ex', ex: detail }), { words: [], keep: false });
  addWrong(s, L1.id, gap.id, T0);
  assert.equal(reviewQueue(s, T0).length, 0);
  const x = reviewQueue(s, T0 + DAY)[0];
  assert.equal(x.type, 'wrong', '错过的排最前'); assert.equal(x.ex.id, gap.id);
  rateWrong(s, x.key, false, T0 + DAY); assert.ok(s.wrong[x.key]);
  rateWrong(s, x.key, true, T0 + 2 * DAY); assert.equal(s.wrong[x.key], undefined);
  for (const l of [...STORY_LESSONS, ...STORY_UNIT_SUMMARIES]) for (const e of l.exercises || []) if (e.type !== 'match') assert.ok(findExercise(l.id || `unit-${l.unit}`, e.id), `${l.id || l.unit}/${e.id} 找不回原题`);
  noteGrammar(s, L1.id, true); noteGrammar(s, L1.id, false); assert.deepEqual(s.gram[L1.id], { ok: 1, no: 1 });
});

test('四级题型：每个重点词每一级都出得了题，选项不重复、只有一个对', () => {
  const pool = STORY_LESSONS.flatMap(l => (l.words || []).map(word => ({ lesson: l, word }))), first = pool.slice(0, L1.words.length);
  const posOf = w => entry(w.de).art ? 'n.' : w.pos || 'v.';
  for (const from of [pool, first]) for (const { lesson, word } of from) for (const kind of ['mean', 'hear', 'pic', 'gap', ...(entry(word.de).art ? ['art'] : [])]) for (const seed of [0, 1, 2]) {
    const { options, answer } = reviewOptions(kind, lesson, word, from, posOf, seed);
    assert.ok(options.length >= 3 && options.length <= 4, `${word.de} ${kind} 只有 ${options.length} 个选项`);
    if (kind !== 'art') { const { words } = reviewOptions(kind, lesson, word, from, posOf, seed); const same = from.filter(x => posOf(x.word) === posOf(word)).length; if (same > 6) assert.ok(words.every(w => posOf(w) === posOf(word)), `${word.de} ${kind} 干扰项词性不同`); }
    assert.equal(new Set(options.map(o => o.toLowerCase())).size, options.length, `${word.de} ${kind} 选项重复：${options}`);
    assert.ok(answer >= 0, `${word.de} ${kind} 没有正确项`);
  }
  assert.equal(kindOf(L1, L1.words[0], 3), 'type'); assert.equal(kindOf(L1, L1.words[0], 0), 'mean');
});

test('看图选词：会出看图题的词，贴纸真的画了；手帐里点名要用的贴纸也都在', () => {
  let n = 0;
  for (const lesson of STORY_LESSONS) for (const word of lesson.words || []) for (const stage of [0, 1, 2, 3]) for (const seed of [0, 1]) {
    if (kindOf(lesson, word, stage, seed) !== 'pic') continue;
    n++; const name = lesson.preview.find(p => p.de === word.de)?.pic;
    assert.match(PICS[name] || '', /<(path|circle|rect|ellipse|text)\b/, `${lesson.id} ${word.de}：贴纸 ${name} 还没画，不能出看图题`);
  }
  assert.ok(n > 40, `看图题只剩 ${n} 道`);
  // 预习里写了贴纸名的，画都要在
  for (const l of STORY_LESSONS) for (const p of l.preview) if (p.pic) assert.ok(PICS[p.pic], `${l.id} ${p.de}：贴纸 ${p.pic} 没有画`);
  // 两个告别词的图不互相当错误选项
  const L4 = STORY_LESSONS.find(l => l.id === 'sl-04'), bye = L1.words.find(w => w.de === 'Tschüss!'), wied = L4.words.find(w => w.de === 'Auf Wiedersehen!'), pool = STORY_LESSONS.flatMap(l => l.words.map(word => ({ lesson: l, word })));
  for (let seed = 0; seed < 60; seed++) { assert.ok(!reviewOptions('pic', L1, bye, pool, () => 'phrase', seed).options.includes('Auf Wiedersehen!')); assert.ok(!reviewOptions('pic', L4, wied, pool, () => 'phrase', seed).options.includes('Tschüss!')); }
  for (const [id, x] of Object.entries(NOTES)) if (x.stamp) assert.ok(PICS[x.stamp], `${id} 的邮票 ${x.stamp} 没有画`);
});

test('哪一页都不写整天的流程（预习 → 听 → 精读……）：每天都一样', async () => {
  const { readdirSync, readFileSync } = await import('node:fs'), dir = new URL('../heft/js/', import.meta.url);
  // flow.js 里是进度尺用的环节名，一次只显示一个，不算
  for (const f of readdirSync(dir).filter(x => x.endsWith('.js') && x !== 'flow.js')) {
    const code = readFileSync(new URL(f, dir), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    assert.doesNotMatch(code, /预习.{0,12}听.{0,12}精读|练习.{0,12}听写.{0,12}跟读/, `${f} 里又写了整天的流程`);
  }
});

test('没做对的那题，这一轮最后再来一次，只来一次', () => {
  const s = blank(); completeLesson(s, L1, T0);
  const steps = buildReview(reviewQueue(s, T0 + DAY), id => findItem(id).lesson), n = steps.length, k = steps.filter(x => x.seg === 'cards').length;
  assert.equal(askAgain(steps, steps[0]), true); assert.equal(steps.length, n + 1);
  assert.equal(steps[k].again, true); assert.equal(steps[k].key, steps[0].key); assert.equal(askAgain(steps, steps[k]), false);
});

test('发音：每个音、每个听辨的词、每张发音卡的例词都有口型（词尾 -b -d -g 和重音卡除外）', async () => {
  const { hasMouth } = await import('../heft/js/mouth.js');
  const { SOUNDS, STORY_LESSONS } = await import('../data/story-lessons.js');
  for (const s of SOUNDS.flatMap(x => x.steps)) {
    if (s.type === 'sound' && s.id !== '-bdg') assert.ok(hasMouth(s.id), `${s.id} 没有口型`);
    if (s.type === 'pair') for (const i of s.items) assert.ok(hasMouth(i.mouth) && i.tip, `听辨 ${i.w} 没写口型或差别`);
  }
  for (const l of STORY_LESSONS) for (const c of l.cards || []) if (c.mouths) {
    assert.equal(c.mouths.length, c.pairs.length, `${l.id} 发音卡的口型和例词数目对不上`);
    for (const m of c.mouths) assert.ok(hasMouth(m), `${l.id} 用了没有的口型 ${m}`);
  }
});

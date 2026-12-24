// 故事课（新版课文课）：固定人物的连续故事。第 0 课发音入门 + 第 1 单元 4 课。
// 应用（heft/）直接读这个文件。字段说明见 docs/schema.md §2，写课规则见 docs/course-authoring.md。
// lines 的下标被 preview.line / cards.after / words.line / dictation / shadow 引用；改课文顺序时一起改，并升级 version。
// 选择题的正确项都写在第一个（answer: 0），页面负责打乱。

const line = (who, de, zh, say) => (say ? { who, de, zh, say } : { who, de, zh });
const choice = (id, prompt, options, extra = {}) => ({ id, type: 'choice', prompt, options, answer: 0, ...extra });
const listen = (id, voice, audioText, prompt, options, extra = {}) => ({ id, type: 'listenChoice', voice, audioText, prompt, options, answer: 0, ...extra });
const match = (id, pairs) => ({ id, type: 'match', pairs: pairs.map(([de, zh]) => ({ de, zh })) });
const assemble = (id, zh, answer, distractors = [], note = '') => ({ id, type: 'assemble', zh, answer, distractors, ...(note ? { note } : {}) }); // note：答完给一句语序说明
const reply = (id, prompt, answers, cue) => ({ id, type: 'response', prompt, answers, model: answers[0], ...(cue ? { cue: { who: cue[0], de: cue[1] } } : {}) });

// 角色 → 固定配音（ElevenLabs 声音名，用户 2026-11-09 选定）。hi 是预习“认人物”时听的那句自我介绍。WORD_VOICE 读单词、词包和发音例词。
export const STORY_CAST = {
  Lin: { zh: '你 · 新加坡来的交换生，学 BWL（会计）', voice: 'Jonas Falk', me: true, hi: 'Hallo! Ich bin Lin.' },
  Lena: { zh: 'Lena Vogel · 学医，来自 Leipzig，永远在赶时间', voice: 'Lea', hi: 'Hallo! Ich bin Lena.' },
  Tom: { zh: 'Tom Becker · 哲学读了六年，来自 Köln，爱做饭不洗碗', voice: 'Dylan Carter', hi: 'Hallo! Ich bin Tom.' },
  Krause: { zh: 'Herr Krause · 宿舍管理员，只说 Sie', voice: 'Erich Steiner', hi: 'Guten Tag. Mein Name ist Krause.' },
  // 第 2 单元起：面包店、咖啡馆（以后超市、药店）共用的店员
  Verk: { zh: '店员 · 面包店、咖啡馆里招呼你的人', voice: 'Petra', hi: 'Guten Morgen! Bitte schön?' },
};
export const WORD_VOICE = 'Lena';
// 人名地名：不算生词，也不要求出现在词库里
export const STORY_NAMES = ['lin', 'lena', 'tom', 'tim', 'mia', 'mai', 'mira', 'krause', 'becker', 'vogel', 'köln', 'leipzig', 'singapur', 'china', 'japan', 'korea'];

const SEIN = { head: ['', 'sein'], rows: [['ich', 'bin'], ['du', 'bist'], ['er / sie', 'ist'], ['wir', 'sind'], ['ihr', 'seid'], ['sie / Sie', 'sind']] };
/** 变位表里一格怎么念：'er / sie' + 'kommt' → “er kommt”。页面和配音清单共用。 */
const END = '\u2060'; // 看不见的记号：这一格是句末的动词原形
export const rowSay = (row, col = 1) => `${row[0].split(' / ')[0]} ${row[col].startsWith(END) ? `${row[1]} ${row[col].slice(1)}` : row[col].replace(' … ', ' ')}`.trim(); // 冠词表的行头是空的（行名写在 table.labels），念的就是那一格：“der Kuchen”
const PERS = ['ich', 'du', 'er / sie', 'wir', 'ihr', 'sie / Sie'];
/** 规则动词现在时的变位表：词干 + -e -st -t -en -t -en。 */
const reg = (...inf) => ({ head: ['', ...inf], rows: PERS.map((p, i) => [p, ...inf.map(v => v.slice(0, -2) + ['e', 'st', 't', 'en', 't', 'en'][i])]) });
const REGULAR = reg('kommen', 'wohnen');
const STUDIEREN = reg('studieren', 'kochen');
const SEIN_KOCHEN = { head: ['', 'sein', 'kochen'], rows: PERS.map((p, i) => [p, SEIN.rows[i][1], STUDIEREN.rows[i][2]]) };
const SEIN_WOHNEN = { head: ['', 'sein', 'wohnen'], rows: PERS.map((p, i) => [p, SEIN.rows[i][1], REGULAR.rows[i][2]]) };
const HABEN = { head: ['', 'haben'], rows: PERS.map((p, i) => [p, ['habe', 'hast', 'hat', 'haben', 'habt', 'haben'][i]]) };
/** 语法卡小题（drill）里那一组怎么写、怎么念：'Bist' + 'du' → “du bist”；尊称保留大写 “Sie sind”。 */
export const drillSay = d => d.say || `${d.sj === 'Sie' && d.row === 5 ? 'Sie' : d.sj.toLowerCase()} ${d.v.toLowerCase()}`; // 不是“主语 + 动词”的小题（冠词、否定）自己写 say：'das Brot'

/* ================= 发音：拆成 3 小节，放在第 1、2、3 课开头（2026-12-23） ================= */
/** 例词里去掉标读音的方括号：'der K[ä]se' → 'der Käse'。页面和配音清单共用。 */
export const plainWord = w => w.replace(/[[\]]/g, '');
/** 一音一屏。name / say：字母名和配音念法（字母合在一起的没有名字）；c：嘴怎么动，不用拼音、英语做类比；words：例词，[ ] 里是这个读音。 */
const S = (id, s, name, say, c, words) => ({ type: 'sound', id, s, ...(name ? { name, say } : {}), c, words: words.map(([w, zh]) => ({ w, zh })) });
/** 听辨时每个词看哪个口型（heft/js/mouth.js 里的名字）、一句话说差在哪。键 = 要放的那条录音。 */
const CUE = {
  Eh: ['E', '嘴张大一点'], Ih: ['I', '嘴角拉得更开'], Oh: ['O', '嘴唇收圆'], Uh: ['U', '收得更小'], Emm: ['M', '双唇闭上'], Enn: ['N', '嘴唇张开'], wir: ['W', '喉咙振动'], vier: ['V', '喉咙不振动'],
  so: ['S', '喉咙振动'], 'der Zoo': ['Z', '先出 t，再出 s'], schon: ['O', '直接收圆'], schön: ['Ö', '先摆 e，再收圆'], für: ['Ü', '嘴唇收圆'], reisen: ['S', '喉咙振动'], reißen: ['ß', '喉咙不振动'],
  Wien: ['ie', '长长的 i'], 'der Wein': ['ei', '从 a 滑到 i'], nein: ['ei', '从 a 滑到 i'], neun: ['eu', '从 o 滑到 i'], 'die Küche': ['ich', '摆 i 的嘴形，送气'], 'der Kuchen': ['ach', '气从最里面擦出来'], 'die Kirche': ['ich', '嘴唇不往前伸'], 'die Kirsche': ['sch', '嘴唇往前伸'],
  bitte: ['-e', '嘴微微张开'], bitter: ['-er', '嘴张大一点'],
};
/** 听辨：先并排听两个，再盲听连猜。about：这一组考的是哪几屏。第 4 项可以给这一组单独写口型和差别。 */
const P2 = (about, a, b) => ({ type: 'pair', about, items: [a, b].map(([w, zh, say, cue]) => { const v = say || plainWord(w), [mouth, tip] = cue || CUE[v]; return { w, zh: zh || '', say: v, mouth, tip }; }) });
const HEAR = (id, name, say, options) => ({ type: 'ex', ex: listen(id, 'Lena', [...name.toUpperCase()].join(' – '), '拼的是哪个名字？', options, { say, detail: true }) });
const BELL = blind => ({ type: 'stop', stop: { blind: blind.map(([de, zh, say]) => ({ de, zh, ...(say ? { say } : {}) })) } });
export const SOUNDS = [
  {
    id: 'snd-1', lesson: 'sl-01', title: '字母（上）',
    steps: [
      S('A', 'A a', 'a', 'Ah', '嘴张大，声音拉长', [['der [A]bend', '晚上']]),
      S('E', 'E e', 'e', 'Eh', '嘴角往两边拉，声音拉长', [['der T[ee]', '茶']]),
      S('I', 'I i', 'i', 'Ih', '嘴角拉得比 e 更开，嘴张得更小', [['das K[i]no', '电影院']]),
      S('O', 'O o', 'o', 'Oh', '嘴唇收圆', [['der [O]pa', '爷爷']]),
      S('U', 'U u', 'u', 'Uh', '嘴唇收得比 o 更小，往前伸', [['g[u]t', '好']]),
      P2(['E', 'I'], ['E', '', 'Eh'], ['I', '', 'Ih']), P2(['O', 'U'], ['O', '', 'Oh'], ['U', '', 'Uh']),
      S('L', 'L l', 'el', 'Ell', '舌尖顶住上牙后面，别松开', [['[L]ena', '人名']]),
      S('M', 'M m', 'em', 'Emm', '双唇闭上', [['die [M]ama', '妈妈']]),
      S('N', 'N n', 'en', 'Enn', '嘴唇张开，舌尖顶住上牙后面', [['[n]ein', '不']]),
      S('S', 'S s', 'es', 'Ess', '在元音前面，喉咙振动；在词尾，喉咙不振动', [['[S]ie', '您'], ['der Bu[s]', '公交车']]),
      S('F', 'F f', 'ef', 'Eff', '上牙轻碰下唇，送气', [['das [F]oto', '照片']]),
      P2(['M', 'N'], ['M', '', 'Emm'], ['N', '', 'Enn']),
      HEAR('a1', 'Lin', 'Ell, Ih, Enn.', ['Lin', 'Lim', 'Len']),
      { type: 'echo', w: 'L – I – N', say: 'Ell, Ih, Enn', voice: 'Lin', prompt: '把 Lin 拼一遍' },
      S('T', 'T t', 'te', 'Teh', '舌尖顶住上牙后面，送一口气', [['der [T]ag', '天']]),
      S('D', 'D d', 'de', 'Deh', '位置和 t 一样，气要轻，别送出来', [['[d]anke', '谢谢']]),
      S('B', 'B b', 'be', 'Beh', '双唇闭上再打开，气要轻', [['[b]itte', '请']]),
      S('W', 'W w', 'we', 'Weh', '上牙轻碰下唇，喉咙振动。嘴唇别收圆', [['[w]o', '在哪里']]),
      S('V', 'V v', 'vau', 'Fau', '大多数词里读 f，喉咙不振动', [['[v]ier', '四']]),
      P2(['W', 'V'], ['[w]ir', '我们'], ['[v]ier', '四']),
      HEAR('a2', 'Tim', 'Teh, Ih, Emm.', ['Tim', 'Tom', 'Tin']), HEAR('a3', 'Lena', 'Ell, Eh, Enn, Ah.', ['Lena', 'Lina', 'Lene']),
      BELL([['Tom', '你的室友'], ['Lena', '你的室友'], ['Lin', '你']]),
    ],
  },
  {
    id: 'snd-2', lesson: 'sl-02', title: '字母（下）',
    steps: [
      S('C', 'C c', 'ce', 'Tseh', '单独出现时大多读 k，这样的词多半是外来词', [['die [C]ola', '可乐']]),
      S('G', 'G g', 'ge', 'Geh', '舌头后部抬起来，气要轻', [['[g]ut', '好']]),
      S('H', 'H h', 'ha', 'Hah', '在词的开头，送气', [['[h]allo', '你好']]),
      S('K', 'K k', 'ka', 'Kah', '位置和 g 一样，送一口气', [['der [K]affee', '咖啡']]),
      S('P', 'P p', 'pe', 'Peh', '双唇闭上再打开，送一口气', [['der [P]apa', '爸爸']]),
      S('J', 'J j', 'jot', 'Jott', '先摆 i 的嘴形，马上接后面的元音', [['[j]a', '是']]),
      S('Q', 'Q q', 'ku', 'Kuh', '后面总跟着 u，qu 读 kw', [['die [Qu]ittung', '收据']]),
      S('R', 'R r', 'er', 'Err', '舌尖贴着下牙不动，舌头后部抬高，喉咙振动。舌尖别卷', [['[r]ot', '红']]),
      S('X', 'X x', 'ix', 'Iks', '读 ks', [['das Ta[x]i', '出租车']]),
      S('Z', 'Z z', 'zett', 'Zett', 't 和 s 连成一个音，要短', [['das [Z]immer', '房间']]),
      P2(['S', 'Z'], ['[s]o', '这样'], ['der [Z]oo', '动物园']),
      S('Ä', 'Ä ä', 'ä', 'Ä', '先发 e，嘴再张大一点', [['der K[ä]se', '奶酪']]),
      S('Ö', 'Ö ö', 'ö', 'Ö', '先发 e，舌头不动，嘴唇收圆', [['sch[ö]n', '美、好']]),
      S('Ü', 'Ü ü', 'ü', 'Ü', '先发 i，舌头不动，嘴唇收圆', [['Tsch[ü]ss!', '拜拜']]),
      S('Y', 'Y y', 'ypsilon', 'Ypsilon', '在这个词里读 ü', [['der T[y]p', '家伙']]),
      S('ß', 'ß', 'Eszett', 'Eszett', '和词尾的 s 一样，喉咙不振动。只出现在元音后面', [['die Stra[ß]e', '街']]),
      P2(['O', 'Ö'], ['sch[o]n', '已经'], ['sch[ö]n', '美、好']), P2(['Ü'], ['v[ie]r', '四', '', ['ie', '嘴角拉开']], ['f[ü]r', '为了']), P2(['S', 'ß'], ['rei[s]en', '旅行'], ['rei[ß]en', '撕']),
      { type: 'echo', w: '', prompt: '把你自己的名字拼一遍' },
      { type: 'card', card: { kind: 'tip', title: '拼写', points: [['名词的第一个字母要大写，放在句子中间也一样。', 'Das ist der **B**us.', '这是公交车。'], 'ä、ö、ü 的两点别漏。schon 是“已经”，schön 是“美”。'] } },
      BELL([['Vogel', 'Lena 的姓'], ['Zürich', '苏黎世（瑞士城市）'], ['Japan', '日本']]),
    ],
  },
  {
    id: 'snd-3', lesson: 'sl-03', title: '字母合在一起',
    steps: [
      S('ei', 'ei', '', '', '从 a 滑到 i', [['n[ei]n', '不']]),
      S('ie', 'ie', '', '', '长长的 i，e 不发音', [['h[ie]r', '这里']]),
      S('eu', 'eu', '', '', '从 o 滑到 i', [['n[eu]', '新的']]),
      S('au', 'au', '', '', '从 a 滑到 u', [['[au]s', '来自']]),
      P2(['ei', 'ie'], ['W[ie]n', '维也纳'], ['der W[ei]n', '葡萄酒']), P2(['ei', 'eu'], ['n[ei]n', '不'], ['n[eu]n', '九']),
      S('ich', 'ch', '', '', 'i、e、ä、ö、ü 后面：摆好 i 的嘴形，不出声，只送气', [['i[ch]', '我']]),
      S('ach', 'ch', '', '', 'a、o、u 后面：舌头后部抬高，气从嘴的最里面擦出来', [['au[ch]', '也']]),
      S('sch', 'sch', '', '', '嘴唇收圆往前伸，舌尖别卷', [['[sch]ön', '美、好']]),
      P2(['ich', 'ach'], ['die Kü[ch]e', '厨房'], ['der Ku[ch]en', '蛋糕']), P2(['ich', 'sch'], ['die Kir[ch]e', '教堂'], ['die Kir[sch]e', '樱桃']),
      S('-e', '-e', '', '', '在词尾：轻轻带过，别读重', [['bitt[e]', '请']]),
      S('-er', '-er', '', '', '在词尾：读成很轻的 a，听不到 r', [['imm[er]', '总是']]),
      S('-ig', '-ig', '', '', '在词尾：和 ich 的后半截一样', [['richt[ig]', '对的']]),
      S('-bdg', '-b -d -g', '', '', '在词尾：读成 p、t、k', [['un[d]', '和'], ['der Ta[g]', '天']]),
      P2(['-e', '-er'], ['bitt[e]', '请'], ['bitt[er]', '苦的']),
      { type: 'card', card: { kind: 'tip', title: 'ss 和 ß', points: [['短元音后面写 ss。', 'das Wa**ss**er', '水'], ['长元音后面写 ß。', 'die Stra**ß**e', '街']] } },
      BELL([['Becker', 'Tom 的姓'], ['Krause', '管理员的姓'], ['Schillerstraße 8', '宿舍地址', 'Schillerstraße acht']]),
    ],
  },
];
/** 旧进度里的“第 0 课”：课没有了，学习记录和日历还认得它。 */
export const LEGACY_LESSON_0 = { id: 'sl-00', unit: 0, n: 0, kind: 'pron', days: 1, title: '发音入门' };

/* ---------- 讲解要点：一条一句，可以带一个例句 [说明, 德语, 中文]。** ** 里的刷荧光笔 ---------- */
export const plainPoint = s => s.replace(/\*\*/g, '');
/** 一张卡的全部说明文字（目录里的小字、检查用）。 */
export const cardText = c => c.body || c.points.map(p => plainPoint(Array.isArray(p) ? p[0] : p)).join('');

/* ================= 第 1 课 ================= */
const LESSON_1 = {
  id: 'sl-01', version: 2, unit: 1, n: 1, days: 2, sounds: SOUNDS[0],
  title: '厨房里的第一面', cover: '厨房初见', titleDe: 'Neu hier',
  scene: '早上，宿舍的公用厨房。你拖着箱子走进来。Lena 叼着面包在找钥匙，Tom 在煮咖啡。',
  canDo: ['自我介绍', '名字被听错时纠正并拼出来'],
  canEg: [1, 3], // 完成页：每条“学会了”配第几句课文
  role: 'Lin', cast: ['Lena', 'Tom'],
  lines: [
    line('Lena', 'Oh, hallo! Bist du neu hier?', '哦，你好！你是新来的？'),
    line('Lin', 'Ja. Hallo! Ich bin Lin.', '对。你好！我是 Lin。'),
    line('Lena', 'Wie bitte? Tim?', '什么？Tim？'),
    line('Lin', 'Nein, Lin. L – I – N.', '不是，Lin。L、I、N。', 'Nein, Lin. Ell, Ih, Enn.'),
    line('Lena', 'Ah, Lin! Ich bin Lena. Und das ist Tom.', '啊，Lin！我是 Lena。这是 Tom。'),
    line('Tom', 'Hallo, Lin! Willkommen! Kaffee?', '你好 Lin！欢迎！来杯咖啡？'),
    line('Lin', 'Ja, bitte. Danke!', '好的，谢谢！'),
    line('Lena', 'Oh nein, mein Bus! Tschüss!', '糟了，我的公交！拜拜！'),
    line('Tom', 'Tschüss, Lena! … Sie ist immer so.', '拜，Lena！……她总是这样。'),
    line('Lin', 'Ach so.', '原来如此。'),
  ],
  preview: [
    { de: 'neu', zh: '新的', line: 0, pic: 'neu' },
    { de: 'hier', zh: '这里', line: 0 },
    { de: 'Wie bitte?', zh: '什么？没听清', line: 2, pic: 'frage' },
    { de: 'willkommen', zh: '欢迎', line: 5 },
    { de: 'der Kaffee', zh: '咖啡', line: 5, pic: 'kaffee' },
    { de: 'der Bus', zh: '公交车', line: 7, pic: 'bus', pl: 'Busse' },
    { de: 'Tschüss!', zh: '拜拜', line: 7, pic: 'tschuess' },
    { de: 'immer', zh: '总是', line: 8 },
  ],
  listenQuestion: choice('hq', 'Tom 请 Lin 喝什么？', ['咖啡', '茶', '水'], { key: 4, from: [5, 6] }),
  listenMore: [choice('hq2', 'Lena 为什么走了？', ['她的公交来了', '她不想喝咖啡', '她去找 Tom'], { from: [7] })],
  words: [
    { id: 'w218', de: 'neu', zh: '新的', line: 0, form: 'neu' },
    { id: 'w247', de: 'hier', zh: '这里', line: 0, form: 'hier' },
    { id: 'w254', de: 'Wie bitte?', zh: '什么？请再说一遍', line: 2, form: 'Wie bitte?' },
    { de: 'willkommen', zh: '欢迎', pos: 'adj.', line: 5, form: 'Willkommen' },
    { id: 'w081', de: 'der Kaffee', zh: '咖啡', line: 5, form: 'Kaffee' },
    { id: 'w153', de: 'der Bus', zh: '公交车', line: 7, form: 'Bus' },
    { id: 'w006', de: 'Tschüss!', zh: '拜拜', line: 7, form: 'Tschüss' },
    { id: 'w249', de: 'immer', zh: '总是', line: 8, form: 'immer' },
  ],
  phrases: [
    { de: 'Ich bin …', zh: '我是……' }, { de: 'Das ist …', zh: '这是……（介绍别人）' }, { de: 'Ja, bitte.', zh: '好的，麻烦了' },
    { de: 'Oh nein!', zh: '糟了！' }, { de: 'Ach so.', zh: '原来如此' }, { de: 'Sie ist immer so.', zh: '她总是这样' },
  ],
  gloss: {
    oh: '哦', hallo: '你好', bist: '是（du 用 bist，原形 sein）', du: '你', neu: '新的', hier: '这里', ja: '是的、好的',
    ich: '我', bin: '是（ich 用 bin，原形 sein）', lin: '你的名字', wie: 'Wie bitte? = 什么？请再说一遍', bitte: '请；Ja, bitte. = 好的，麻烦了',
    tim: '人名', nein: '不、不是', l: '字母 L', i: '字母 I', n: '字母 N', ah: '啊', lena: '人名', und: '和；那……呢',
    das: 'Das ist … = 这是……', ist: '是（er / sie 用 ist，原形 sein）', tom: '人名', willkommen: '欢迎', kaffee: 'der Kaffee 咖啡',
    danke: '谢谢', mein: '我的', bus: 'der Bus 公交车', 'tschüss': '拜拜（口语）', sie: '她', immer: '总是', so: '这样', ach: 'Ach so. = 原来如此',
    in: '在……里', der: '冠词（der Kaffee；in der WG 整体看）', wg: 'die WG 合租公寓', im: '= in dem；im Bus = 在公交车上',
    bis: 'Bis später! = 回头见', 'später': '晚些时候；Bis später! = 回头见',
  },
  cards: [
    { key: 'sein', after: 1, kind: 'grammar', title: 'sein：ich bin · du bist', points: ['sein 的意思是“是”。', ['ich 后面用 bin。', 'Ich **bin** Lin.', '我是 Lin。'], ['du 后面用 bist。', '**Bist** du neu hier?', '你是新来的？'], 'sein 不规则，bin、bist 要单独记。'], table: SEIN, on: [0, 1], example: 'Ich bin Lin. Bist du neu hier?',
      drill: [
        { line: 0, de: 'Bist du neu hier?', zh: '你是新来的？', v: 'Bist', no: 'Bin', sj: 'du', row: 1 },
        { line: 1, de: 'Ich bin Lin.', zh: '我是 Lin。', v: 'bin', no: 'bist', sj: 'Ich', row: 0 },
      ] },
    { key: 'frage', after: 1, kind: 'tip', shelf: 'grammar', title: '问句', points: [['你是新来的：', 'Du bist neu hier.'], ['问“你是新来的吗”，把 bist 放到最前面。', '**Bist** du neu hier?'], '德语没有“吗”。听到动词在最前面，就知道对方在问你。'] },
    { key: 'artikel', after: 5, kind: 'tip', shelf: 'grammar', title: 'der · die · das', points: ['德语名词有三种性：阳性用 der，阴性用 die，中性用 das。', '性很难猜。背“咖啡”的时候，直接背 der Kaffee。'], words: ['der Kaffee', 'die Küche', 'das Zimmer'] },
    { key: 'ch', after: 9, kind: 'pron', title: 'ich 和 ach 里的 ch', points: ['ich：摆好 i 的嘴形，停住，只送气。', 'ach：舌头后部抬高，气从嘴的最里面擦出来。', '读 ich 时嘴唇别收圆，收圆就成了 sch。'], pairs: ['ich', 'Ach so.'], mouths: ['ich', 'ach'], example: 'Ich bin Lin.' },
  ],
  exercises: [
    match('x1', [['neu', '新的'], ['hier', '这里'], ['der Kaffee', '咖啡'], ['der Bus', '公交车'], ['immer', '总是'], ['willkommen', '欢迎']]),
    choice('x2', '___ du neu hier?', ['Bist', 'Bin']),
    choice('x3', 'Ich ___ Lena.', ['bin', 'bist']),
    listen('x4', 'Lena', 'Wie bitte?', '她的意思是……', ['没听清，请再说一遍', '很高兴认识你', '谢谢你']),
    assemble('x6', '这是 Tom。', 'Das ist Tom.', ['bin', 'du']),
    assemble('x7', '你是新来的吗？', 'Bist du neu hier?', ['bin', 'ich'], '这是问句，动词放最前面。'),
    choice('x8', 'Tom 问 “Kaffee?”，你想喝。你说：', ['Ja, bitte.', 'Ach so.', 'Wie bitte?']),
    listen('x9', 'Lena', 'M – I – A', '拼的是哪个名字？', ['Mia', 'Mai', 'Mira'], { say: 'Emm, Ih, Ah.' }),
    listen('x10', 'Tom', 'Willkommen!', '他的意思是……', ['欢迎', '再见', '谢谢']),
    choice('x11', 'Lena 要走了，她说：', ['Tschüss!', 'Willkommen!', 'Ja, bitte.']),
    choice('x12', 'Oh nein, mein ___! Tschüss!', ['Bus', 'Kaffee', 'Hallo']),
    assemble('x13', '她总是这样。', 'Sie ist immer so.', ['bin', 'du']),
  ],
  dictation: [0, 1, 2, 6],
  shadow: [1, 3, 6, 9],
  speak: [
    reply('s1', '回答她，并说出你的名字。', ['Ja. Ich bin Lin.', 'Ja, ich bin Lin.', 'Ja. Hallo! Ich bin Lin.'], ['Lena', 'Hallo! Bist du neu hier?']),
    reply('s2', '纠正他，再把名字拼一遍。', ['Nein, Lin. L – I – N.'], ['Tom', 'Wie bitte? Tim?']),
    reply('s3', '接受，并道谢。', ['Ja, bitte. Danke!', 'Ja, bitte.', 'Ja, danke!'], ['Tom', 'Kaffee?']),
  ],
  reviews: [
    reply('r1', '没听清对方说什么，请他再说一遍。', ['Wie bitte?']),
    reply('r2', '向新认识的同学介绍自己。', ['Ich bin Lin.', 'Hallo! Ich bin Lin.', 'Hallo, ich bin Lin.']),
    reply('r3', '把 Tom 介绍给别人：“这是 Tom。”', ['Das ist Tom.']),
  ],
  reading: {
    title: '冰箱门上的便利贴', kind: 'read',
    lines: [
      line('Lena', 'Hallo, Lin!', '嗨，Lin！'),
      line('Lena', 'Willkommen in der WG!', '欢迎来到我们的合租公寓！'),
      line('Lena', 'Der Kaffee ist hier.', '咖啡在这儿。'),
      line('Lena', 'Tom ist immer hier.', 'Tom 总在这儿。'),
      line('Lena', 'Ich bin immer im Bus.', '我总在公交车上。'),
      line('Lena', 'Bis später!', '回头见！'),
    ],
    newWords: [
      { de: 'die WG', zh: '合租公寓', forms: ['wg'] },
      { de: 'in', zh: '在……里（in der WG、im Bus）', forms: ['in', 'im'] },
      { de: 'Bis später!', zh: '回头见', forms: ['bis', 'später'] },
    ],
    question: choice('q', 'Lena ist immer ___.', ['im Bus', 'in der WG', 'hier'], { quote: 4 }),
  },
};

/* ================= 第 2 课 ================= */
const LESSON_2 = {
  id: 'sl-02', version: 2, unit: 1, n: 2, days: 2, sounds: SOUNDS[1],
  title: '你从哪来', titleDe: 'Woher kommst du?',
  scene: '晚上，厨房。Tom 一边切菜一边打量你。他不让你回答，非要自己猜。',
  canDo: ['说自己来自哪、住在哪', '反问对方'],
  canEg: [7, 9], // 完成页：每条“学会了”配第几句课文
  role: 'Lin', cast: ['Tom'],
  lines: [
    line('Tom', 'Lin, woher kommst du?', 'Lin，你是哪里人？'),
    line('Lin', 'Ich komme aus –', '我来自——', 'Ich komme aus …'),
    line('Tom', 'Moment! Nicht sagen! Aus China?', '等等！别说！中国？'),
    line('Lin', 'Nein.', '不是。'),
    line('Tom', 'Aus Japan?', '日本？'),
    line('Lin', 'Nein.', '不是。'),
    line('Tom', 'Aus Korea?', '韩国？'),
    line('Lin', 'Nein! Ich komme aus Singapur.', '不是！我来自新加坡。'),
    line('Tom', 'Ah, Singapur! Klar.', '啊，新加坡！当然当然。'),
    line('Lin', 'Und du? Wo wohnst du?', '你呢？你住哪儿？'),
    line('Tom', 'Ich wohne hier. Aber ich komme aus Köln.', '我住这儿。不过我是科隆人。'),
    line('Lin', 'Ah, Köln! Klar.', '啊，科隆！当然当然。'),
    line('Tom', 'Und du wohnst auch hier!', '那你也住这儿！'),
    line('Lin', 'Richtig!', '答对了！'),
    line('Tom', 'Na endlich!', '可算对了！'),
  ],
  preview: [
    { de: 'Woher?', zh: '从哪里', line: 0, pic: 'woher' },
    { de: 'kommen aus …', zh: '来自……', line: 7, pic: 'kommen' },
    { de: 'China · Japan · Korea', zh: '中国 · 日本 · 韩国', say: 'China, Japan, Korea', line: 2, pic: 'land' },
    { de: 'Singapur', zh: '新加坡', line: 7, pic: 'land' },
    { de: 'Wo?', zh: '在哪里', line: 9, pic: 'wo' },
    { de: 'wohnen', zh: '住', line: 10, pic: 'haus' },
    { de: 'aber', zh: '但是', line: 10 },
    { de: 'auch', zh: '也', line: 12 },
    { de: 'richtig', zh: '对的', line: 13 },
  ],
  listenQuestion: choice('hq', 'Lin 来自哪个国家？', ['新加坡', '中国', '日本'], { key: 3, from: [7] }),
  listenMore: [choice('hq2', 'Tom 来自哪个城市？', ['Köln', 'Berlin', 'Leipzig'], { from: [10] })],
  words: [
    { id: 'w235', de: 'woher', zh: '从哪里', line: 0, form: 'woher' },
    { id: 'w017', de: 'kommen', zh: '来', line: 7, form: 'komme' },
    { de: 'aus', zh: '从……来；来自', pos: 'prep.', line: 7, form: 'aus' },
    { id: 'w243', de: 'aber', zh: '但是', line: 10, form: 'Aber' },
    { id: 'w018', de: 'wohnen', zh: '住', line: 10, form: 'wohne' },
    { id: 'w234', de: 'wo', zh: '在哪里', line: 9, form: 'Wo' },
    { id: 'w245', de: 'auch', zh: '也', line: 12, form: 'auch' },
    { id: 'w229', de: 'richtig', zh: '对的', line: 13, form: 'Richtig' },
  ],
  phrases: [
    { de: 'Moment!', zh: '等一下！' }, { de: 'Nicht sagen!', zh: '别说！' }, { de: 'Und du?', zh: '你呢？' },
    { de: 'Klar.', zh: '当然' }, { de: 'Na endlich!', zh: '总算！' },
  ],
  gloss: {
    lin: '你的名字', woher: '从哪里', kommst: '来（du 用 kommst，原形 kommen）', du: '你', ich: '我', komme: '来（ich 用 komme，原形 kommen）',
    aus: '从……来；来自', moment: 'Moment! = 等一下', nicht: '不；Nicht sagen! = 别说', sagen: '说；Nicht sagen! = 别说',
    china: '中国', nein: '不、不是', japan: '日本', korea: '韩国', singapur: '新加坡', ah: '啊', klar: '当然、明白',
    und: '和；那……呢', 'köln': '科隆（德国城市）', aber: '但是', wohne: '住（ich 用 wohne，原形 wohnen）', hier: '这里',
    wo: '在哪里', wohnst: '住（du 用 wohnst，原形 wohnen）', auch: '也', richtig: '对的', na: 'Na endlich! = 总算', endlich: '终于；Na endlich! = 总算',
    hallo: '你好', zusammen: '一起；Hallo zusammen! = 大家好', bin: '是（ich 用 bin）', neu: '新的', jetzt: '现在', in: '在……里', zimmer: 'das Zimmer 房间',
  },
  cards: [
    { key: 'woher', after: 10, kind: 'tip', shelf: 'grammar', title: 'Woher? · Wo?', points: [['Woher 问从哪里来，回答用 aus。', 'Woher kommst du? – **Aus** Köln.'], ['Wo 问在哪里。', 'Wo wohnst du? – Hier.']] },
    { key: 'verb', after: 12, kind: 'grammar', title: '规则动词：ich -e · du -st', points: ['kommen 去掉 -en，剩下 komm-，这是词干。', ['ich 后面加 -e。', 'ich komm**e**'], ['du 后面加 -st。', 'du komm**st**'], ['wohnen 也一样。', 'ich wohn**e**, du wohn**st**']], table: REGULAR, on: [0, 1], example: 'Woher kommst du? – Ich komme aus Singapur.',
      drill: [
        { line: 7, de: 'Ich komme aus Singapur.', zh: '我来自新加坡。', v: 'komme', no: 'kommst', sj: 'Ich', row: 0, col: 1 },
        { line: 0, de: 'woher kommst du?', zh: '你是哪里人？', v: 'kommst', no: 'komme', sj: 'du', row: 1, col: 1 },
        { line: 12, de: 'du wohnst auch hier!', zh: '你也住这儿！', v: 'wohnst', no: 'wohne', sj: 'du', row: 1, col: 2 },
      ] },
    { key: 'zweite', after: 12, kind: 'tip', shelf: 'grammar', title: '动词在第二位', points: [['疑问词放第一，动词放第二。别说成 Du wohnst wo?', 'Wo **wohnst** du?'], ['普通的句子，动词也在第二。', 'Ich **wohne** hier.'], ['und 和 aber 不算在内，从它们后面开始数。', 'Aber ich **komme** aus Köln.']] },
    { key: 'lang', after: 11, kind: 'pron', title: '长音和短音', points: ['wohnen：o 后面有 h，o 读长，h 不发音。', 'kommen：o 后面有两个 m，o 读短。'], pairs: ['wohnen', 'kommen'], mouths: ['o:', 'o.'], example: 'Ich wohne hier. Aber ich komme aus Köln.' },
    { key: 'china', after: 2, kind: 'tip', shelf: 'pron', title: 'China', points: ['开头的 Ch 和 ich 里的 ch 读法一样。', '在德国南部，也有人读成 k。'] },
  ],
  exercises: [
    match('x1', [['Woher?', '从哪里'], ['Wo?', '在哪里'], ['kommen aus', '来自'], ['wohnen', '住'], ['auch', '也'], ['aber', '但是'], ['richtig', '对的']]),
    choice('x2', 'Woher ___ du?', ['kommst', 'komme']),
    choice('x3', 'Ich ___ hier.', ['wohne', 'wohnst']),
    choice('x4', '“Wo wohnst du?” 问的是……', ['你住在哪', '你从哪来', '你叫什么']),
    listen('x5', 'Tom', 'Woher kommst du?', '选出合适的回答。', ['Ich komme aus Singapur.', 'Ich wohne hier.', 'Ich bin Lin.']),
    listen('x6', 'Tom', 'Wo wohnst du?', '选出合适的回答。', ['Ich wohne hier.', 'Ich komme aus Köln.', 'Ja, bitte.']),
    assemble('x7', '我来自新加坡。', 'Ich komme aus Singapur.', ['kommst', 'wohne']),
    assemble('x8', '你也住这儿！', 'Du wohnst auch hier!', ['wohne', 'aus'], 'auch 放在动词后面。中文先说“也”，德语先说“住”。'),
    assemble('x9', '你住在哪儿？', 'Wo wohnst du?', ['wohne', 'woher'], '疑问词第一，动词第二。'),
    choice('x11', 'Ich komme aus Singapur. ___ ich wohne hier.', ['Aber', 'Woher', 'Richtig']),
    choice('x12', '对方说对了，你说：', ['Richtig!', 'Nein!', 'Wie bitte?']),
  ],
  dictation: [0, 7, 10, 12],
  shadow: [7, 9, 11, 13],
  speak: [
    reply('s1', '告诉他你来自新加坡。', ['Ich komme aus Singapur.', 'Aus Singapur.'], ['Tom', 'Woher kommst du?']),
    reply('s2', '你就住这儿。', ['Ich wohne hier.', 'Hier.'], ['Lena', 'Und wo wohnst du?']),
    reply('s3', '问 Lena 是哪里人。', ['Woher kommst du?', 'Lena, woher kommst du?', 'Und du? Woher kommst du?']),
  ],
  reviews: [
    reply('r1', '有人问你是哪里人。回答。', ['Ich komme aus Singapur.', 'Aus Singapur.']),
    reply('r2', '问新同学住在哪。', ['Wo wohnst du?']),
    reply('r3', '“我也住这儿。”', ['Ich wohne auch hier.']),
  ],
  reading: {
    title: '宿舍群里的消息', kind: 'read',
    lines: [
      line('Lin', 'Hallo zusammen!', '大家好！'),
      line('Lin', 'Ich bin Lin und ich bin neu hier.', '我是 Lin，新来的。'),
      line('Lin', 'Ich komme aus Singapur.', '我来自新加坡。'),
      line('Lin', 'Ich wohne jetzt in Zimmer 3.', '我现在住三号房间。', 'Ich wohne jetzt in Zimmer drei.'),
      line('Tom', 'Hallo, Lin! Ich wohne auch hier.', '嗨，Lin！我也住这儿。'),
    ],
    newWords: [
      { de: 'Hallo zusammen!', zh: '大家好', forms: ['zusammen'] },
      { de: 'jetzt', zh: '现在', forms: ['jetzt'] },
      { de: 'das Zimmer', zh: '房间', forms: ['zimmer'] },
    ],
    question: choice('q', 'Lin wohnt in ___.', ['Zimmer 3', 'Köln', 'Singapur'], { quote: 3 }),
  },
};

/* ================= 第 3 课 ================= */
const LESSON_3 = {
  id: 'sl-03', version: 2, unit: 1, n: 3, days: 2, packDay: 2, sounds: SOUNDS[2],
  title: '她学医，他读了六年', cover: '读了六年', titleDe: 'Was studierst du?',
  scene: '厨房。你和 Tom 聊起专业。Tom 正说到 Lena，Lena 刚好推门进来。',
  canDo: ['说自己学什么', '介绍别人学什么、做什么', '数 0–12'],
  canEg: [2, 3, null], // 完成页：每条“学会了”配第几句课文
  role: 'Lin', cast: ['Tom', 'Lena'],
  lines: [
    line('Lin', 'Tom, was studierst du?', 'Tom，你学什么专业？'),
    line('Tom', 'Philosophie. Und du?', '哲学。你呢？'),
    line('Lin', 'Ich studiere BWL. Und Lena? Was studiert sie?', '我学 BWL。Lena 呢？她学什么？'),
    line('Tom', 'Sie studiert Medizin. Sie lernt und lernt und lernt.', '她学医。她学啊学啊学。'),
    line('Lena', 'Hallo! Und Tom? Er studiert schon sechs Jahre!', '嗨！那 Tom 呢？他都读了六年了！'),
    line('Lin', 'Sechs Jahre?', '六年？'),
    line('Tom', 'Ja. Aber ich lerne auch!', '对。不过我也在学啊！'),
    line('Lena', 'Was lernst du?', '你在学什么？'),
    line('Tom', 'Ich lerne kochen!', '我在学做饭！'),
    line('Lena', 'Stimmt. Er kocht gut.', '这倒是。他做饭确实好。'),
  ],
  preview: [
    { de: 'was', zh: '什么', line: 0 },
    { de: 'studieren', zh: '上大学；学（专业）', line: 0, pic: 'uni' },
    { de: 'lernen', zh: '学习、用功', line: 3, pic: 'buch' },
    { de: 'schon', zh: '已经', line: 4 },
    { de: 'sechs', zh: '六', line: 4 },
    { de: 'das Jahr', zh: '年', line: 4, pic: 'kalender', pl: 'Jahre' },
    { de: 'kochen', zh: '做饭', line: 8, pic: 'topf' },
    { de: 'gut', zh: '好', line: 9, pic: 'daumen' },
  ],
  major: { Tom: ['Philosophie', '哲学'], Lena: ['Medizin', '医学'], Lin: ['BWL', '企业管理'] }, // 人物介绍里顺带认的专业名
  listenQuestion: choice('hq', 'Tom 读了几年？', ['六年', '三年', '两年'], { key: 4, from: [4, 5] }),
  listenMore: [
    choice('hq2', 'Lena 学什么专业？', ['Medizin', 'Philosophie', 'BWL'], { from: [3] }),
    choice('hq3', 'Tom 在学什么？', ['kochen', 'Medizin', 'BWL'], { from: [6, 7, 8] }),
  ],
  words: [
    { id: 'w233', de: 'was', zh: '什么', line: 0, form: 'was' },
    { id: 'w405', de: 'studieren', zh: '上大学；学（专业）', line: 2, form: 'studiere' },
    { id: 'w112', de: 'lernen', zh: '学习、用功', line: 3, form: 'lernt' },
    { id: 'w433', de: 'schon', zh: '已经', line: 4, form: 'schon' },
    { id: 'w036', de: 'sechs', zh: '六', line: 5, form: 'Sechs' },
    { id: 'w029', de: 'das Jahr', zh: '年', line: 5, form: 'Jahre' },
    { id: 'w117', de: 'kochen', zh: '做饭', line: 9, form: 'kocht' },
    { id: 'w214', de: 'gut', zh: '好', line: 9, form: 'gut' },
  ],
  phrases: [
    { de: 'Und du?', zh: '你呢？' }, { de: 'Ich lerne kochen.', zh: '我在学做饭' }, { de: 'Stimmt.', zh: '没错' },
    { de: 'Sie lernt und lernt und lernt.', zh: '她学啊学啊学（动词重复 = 一直在做）' },
  ],
  gloss: {
    tom: '人名', was: '什么', studierst: '学（专业）（du 用 studierst，原形 studieren）', du: '你', philosophie: 'die Philosophie 哲学',
    und: '和；那……呢', ich: '我', studiere: '学（专业）（ich 用 studiere，原形 studieren）', bwl: '企业管理（Betriebswirtschaftslehre 的缩写，按字母读）',
    lena: '人名', studiert: '学（专业）（er / sie 用 studiert，原形 studieren）', sie: '她', medizin: 'die Medizin 医学',
    lernt: '学习、用功（er / sie 用 lernt，原形 lernen）', hallo: '你好', er: '他', schon: '已经', sechs: '六', jahre: 'das Jahr 年（复数 Jahre）',
    ja: '是的', lerne: '学习（ich 用 lerne，原形 lernen）', lernst: '学习（du 用 lernst，原形 lernen）', auch: '也', kochen: '做饭（原形）；Ich lerne kochen. = 我在学做饭', gut: '好', stimmt: 'Stimmt. = 没错', kocht: '做饭（er / sie 用 kocht，原形 kochen）',
    das: 'Das ist … = 这是……', ist: '是（er / sie 用 ist）', kommt: '来（er / sie 用 kommt，原形 kommen）', aus: '来自', 'köln': '科隆（德国城市）',
    aber: '但是', 'spült': '洗碗（原形 spülen）', nicht: '不', leipzig: '莱比锡（德国城市）', viel: '很多', lin: '你的名字', singapur: '新加坡',
    rechnungswesen: 'das Rechnungswesen 会计', neu: '新的', hier: '这里',
  },
  cards: [
    { key: 'plural', after: 5, kind: 'tip', shelf: 'grammar', title: 'Jahr 和 Jahre', points: [['Jahr 的复数是 Jahre。别说 sechs Jahr。', 'sechs Jahr**e**', '六年'], ['每个名词的复数都不太一样。', 'der Bus, die Busse', '公交车'], '背名词的时候，单数和复数一起背。'] },
    { key: 'lernen', after: 8, kind: 'tip', shelf: 'grammar', title: 'studieren 和 lernen', points: [['在大学读一个专业，用 studieren。', 'Sie studiert Medizin.', '她学医。'], ['学一样东西，用 lernen。', 'Ich lerne Deutsch.', '我在学德语。'], '说 Ich studiere Deutsch，别人会以为德语是你的专业。'] },
    { key: 'er', after: 9, kind: 'grammar', title: 'er / sie：词尾 -t', points: [['er 和 sie 后面，动词加 -t。', 'er koch**t**, sie lern**t**'], ['sein 不规则。', 'er **ist**, sie **ist**'], ['三个放在一起读。', 'ich lern**e**, du lern**st**, er lern**t**']], table: STUDIEREN, on: [2], example: 'Sie studiert Medizin. Er kocht gut.',
      drill: [
        { line: 3, de: 'Sie studiert Medizin.', zh: '她学医。', v: 'studiert', no: 'studiere', sj: 'Sie', row: 2, col: 1 },
        { line: 4, de: 'Er studiert schon sechs Jahre!', zh: '他都读了六年了！', v: 'studiert', no: 'studierst', sj: 'Er', row: 2, col: 1 },
        { line: 9, de: 'Er kocht gut.', zh: '他做饭确实好。', v: 'kocht', no: 'koche', sj: 'Er', row: 2, col: 2 },
      ] },
    { key: 'stsp', after: 2, kind: 'pron', title: '词首的 st、sp', points: ['st 在词的开头，s 读成 sch：studieren。', 'sp 也一样：der Sport（运动）。', 'st 在词尾，s 照常读：du kommst。'], pairs: ['studieren', 'der Sport', 'Stimmt.', 'du kommst'], mouths: ['sch', 'sch', 'sch', 'ß'], example: 'Was studierst du?' },
    { key: 'bwl', after: 2, kind: 'tip', title: 'BWL', points: ['BWL 是企业管理。在德国，学会计的人读的也是这个专业。', ['三个字母分开读：Be-We-El。', 'Ich studiere BWL.', '我学企业管理。']] },
  ],
  // 词包：整套给全，课文里只出现其中一两个
  wordPack: {
    id: 'zahlen-0-12', title: '数字 0–12', refs: ['w035', 'w036', 'w037', 'w038'], inText: ['sechs'],
    groups: [
      { title: '0–4', rule: 'eins、zwei、drei 里都有 ei。vier 开头读 f。' },
      { title: '5–8', rule: 'sechs 里的 chs 读 ks。' },
      { title: '9–12', rule: 'neun 是九，nein 是不，仔细听中间。' },
    ],
    items: [['0', 'null', 0], ['1', '[ei]ns', 0], ['2', 'zw[ei]', 0], ['3', 'dr[ei]', 0], ['4', '[v]ier', 0], ['5', 'fünf', 1], ['6', 'se[chs]', 1], ['7', 'sieben', 1], ['8', 'acht', 1], ['9', 'n[eu]n', 2], ['10', 'zehn', 2], ['11', 'elf', 2], ['12', 'zwölf', 2]]
      .map(([n, mark, g]) => ({ n, mark, g, de: mark.replace(/[[\]]/g, '') })),
    exercises: [
      { ...match('p1', [['null', '0'], ['eins', '1'], ['zwei', '2'], ['drei', '3'], ['vier', '4']]), g: 0 },
      listen('p2', 'Lena', 'zwei', '听到的是几？', ['2', '3', '1'], { g: 0 }),
      listen('p3', 'Lena', 'vier', '听到的是几？', ['4', '3', '0'], { g: 0 }),
      { ...match('p4', [['fünf', '5'], ['sechs', '6'], ['sieben', '7'], ['acht', '8']]), g: 1 },
      listen('p5', 'Lena', 'sieben', '听到的是几？', ['7', '6', '5'], { g: 1 }),
      listen('p6', 'Lena', 'fünf', '听到的是几？', ['5', '4', '8'], { g: 1 }),
      { ...match('p7', [['neun', '9'], ['zehn', '10'], ['elf', '11'], ['zwölf', '12']]), g: 2 },
      listen('p8', 'Lena', 'neun', '听到的是几？', ['9', '10', '0'], { g: 2 }),
      listen('p9', 'Lena', 'zwölf', '听到的是几？', ['12', '11', '2'], { g: 2 }),
      listen('p10', 'Lena', 'null, eins, sieben, sechs, drei, neun', '听到的是哪串数字？', ['0 1 7 6 3 9', '0 1 7 3 6 9', '0 7 1 6 3 9']),
      assemble('p11', '从 5 数到 8。', 'fünf sechs sieben acht', ['vier']),
      choice('p12', 'zwei + drei = ?', ['fünf', 'vier', 'sechs']),
      choice('p13', 'zehn − zwei = ?', ['acht', 'sieben', 'zwölf']),
    ],
  },
  exercises: [
    match('x1', [['was', '什么'], ['studieren', '上大学'], ['lernen', '学习、用功'], ['kochen', '做饭'], ['gut', '好'], ['schon', '已经'], ['das Jahr', '年']]),
    choice('x2', 'Sie ___ Medizin.', ['studiert', 'studiere', 'studierst']),
    choice('x3', 'Er ___ gut.', ['kocht', 'koche', 'kochst']),
    choice('x4', 'Was ___ du?', ['studierst', 'studiert', 'studiere']),
    choice('x5', 'Ich ___ kochen.', ['lerne', 'studiere', 'lernst'], { hint: 'Ich lerne … = 我在学……' }),
    choice('x6', 'Lena ___ und lernt.', ['lernt', 'lerne', 'lernst']),
    assemble('x7', '她学医。', 'Sie studiert Medizin.', ['studiere', 'er']),
    assemble('x8', '他已经读了六年了！', 'Er studiert schon sechs Jahre!', ['studierst', 'gut'], '动词在第二位，schon sechs Jahre 放在后面。他现在还在读，所以用现在时。'),
    listen('x9', 'Lena', 'Er kocht gut.', '她在说谁？', ['一个男生', '一个女生', '她自己']),
    listen('x10', 'Tom', 'Sie lernt und lernt und lernt.', 'Tom 说 Lena 怎么样？', ['一直在学习', '做饭很好', '住在这儿']),
  ],
  dictation: [0, 3, 8, 9],
  shadow: [0, 2, 5],
  speak: [
    reply('s1', '告诉她你的专业。', ['Ich studiere BWL.', 'BWL.'], ['Lena', 'Was studierst du?']),
    reply('s2', '告诉他 Lena 学医。', ['Sie studiert Medizin.', 'Medizin.'], ['Tom', 'Und Lena? Was studiert sie?']),
    reply('s3', '替 Tom 说句好话：他做饭好。', ['Er kocht gut.', 'Tom kocht gut.'], ['Lena', 'Tom studiert schon sechs Jahre!']),
  ],
  reviews: [
    reply('r1', '问对方学什么专业。', ['Was studierst du?']),
    reply('r2', '“她学医。”', ['Sie studiert Medizin.']),
    reply('r3', '“他做饭好。”', ['Er kocht gut.']),
  ],
  reading: {
    title: '冰箱门上的室友档案', kind: 'read',
    lines: [
      line('Lena', 'Das ist Tom.', '这是 Tom。'),
      line('Lena', 'Er kommt aus Köln und studiert Philosophie.', '他来自科隆，学哲学。'),
      line('Lena', 'Er kocht gut, aber er spült nicht.', '他做饭好，但是不洗碗。'),
      line('Lena', 'Das ist Lena.', '这是 Lena。'),
      line('Lena', 'Sie kommt aus Leipzig und studiert Medizin.', '她来自莱比锡，学医。'),
      line('Lena', 'Sie lernt viel.', '她学得很多。'),
      line('Lena', 'Das ist Lin.', '这是 Lin。'),
      line('Lena', 'Er kommt aus Singapur und studiert BWL: Rechnungswesen.', '他来自新加坡，学 BWL：会计。'),
      line('Lena', 'Er ist neu hier.', '他是新来的。'),
    ],
    newWords: [
      { de: 'spülen', zh: '洗碗', forms: ['spült'] },
      { de: 'viel', zh: '很多', forms: ['viel'] },
      { de: 'das Rechnungswesen', zh: '会计', forms: ['rechnungswesen'] },
    ],
    question: choice('q', '这一句说的是谁？', ['Tom', 'Lena', 'Lin'], { quote: 2 }),
  },
};

/* ================= 第 4 课 ================= */
const LESSON_4 = {
  id: 'sl-04', version: 3, unit: 1, n: 4, days: 2,
  title: '管理员来了', titleDe: 'Guten Tag, Herr Krause',
  scene: '有人敲门。Tom 从猫眼里看了一眼，立刻躲到门后。门外是宿舍管理员 Herr Krause。',
  canDo: ['分清什么时候说 du、什么时候说 Sie', '应对正式的提问'],
  canEg: [1, 4], // 完成页：每条“学会了”配第几句课文
  role: 'Lin', cast: ['Tom', 'Krause'],
  lines: [
    line('Tom', 'Oh nein, Herr Krause! Ich bin nicht da!', '糟了，Krause 先生！我不在！'),
    line('Krause', 'Guten Tag. Mein Name ist Krause. Sind Sie neu hier?', '您好。我姓 Krause。您是新来的？'),
    line('Lin', 'Guten Tag! Ja. Ich bin Lin.', '您好！是的。我是 Lin。'),
    line('Krause', 'Wohnen Sie in Zimmer drei?', '您住三号房间？'),
    line('Lin', 'Ja, Zimmer drei.', '对，三号房间。'),
    line('Krause', 'Gut. Hier ist Ihr Schlüssel.', '好。这是您的钥匙。'),
    line('Lin', 'Danke schön!', '非常感谢！'),
    line('Krause', 'Ist Herr Becker auch da?', 'Becker 先生也在吗？'),
    line('Lin', 'Tom? Äh, nein. Er ist nicht da.', 'Tom？呃，不在。他不在。'),
    line('Krause', 'So, so. Auf Wiedersehen.', '是嘛。再见。'),
    line('Lin', 'Auf Wiedersehen!', '再见！'),
    line('Tom', 'Puh! Danke, Lin!', '呼！谢了，Lin！'),
  ],
  preview: [
    { de: 'Guten Tag!', zh: '您好（白天）', line: 1, pic: 'hand' },
    { de: 'Herr …', zh: '……先生', line: 0, pic: 'herr' },
    { de: 'der Name', zh: '名字', line: 1, pl: 'Namen', pic: 'name' },
    { de: 'das Zimmer', zh: '房间', line: 3, pic: 'tuer', pl: 'Zimmer' },
    { de: 'der Schlüssel', zh: '钥匙', line: 5, pic: 'schluessel', pl: 'Schlüssel' },
    { de: 'nicht da', zh: '不在', line: 8 },
    { de: 'Auf Wiedersehen!', zh: '再见（正式）', line: 9, pic: 'wiedersehen' },
  ],
  listenQuestion: choice('hq', 'Herr Krause 给了 Lin 什么？', ['钥匙', '咖啡', '一封信'], { key: 4, from: [5] }),
  listenMore: [
    choice('hq2', 'Tom 真的不在吗？', ['在，他躲起来了', '不在，他去坐公交了', '不在，他在做饭'], { from: [0, 8, 11] }),
    choice('hq3', 'Lin 住几号房间？', ['Zimmer drei', 'Zimmer zwei', 'Zimmer sieben'], { from: [3, 4] }),
  ],
  words: [
    { de: 'Herr', zh: '先生（Herr + 姓）', art: 'der', line: 7, form: 'Herr' },
    { id: 'w003', de: 'Guten Tag!', zh: '您好（白天）', line: 1, form: 'Guten Tag' },
    { id: 'w020', de: 'der Name', zh: '名字', line: 1, form: 'Name' },
    { id: 'w137', de: 'das Zimmer', zh: '房间', line: 3, form: 'Zimmer' },
    { id: 'w146', de: 'der Schlüssel', zh: '钥匙', line: 5, form: 'Schlüssel' },
    { id: 'w244', de: 'nicht', zh: '不', line: 8, form: 'nicht' },
    { de: 'da', zh: '在（这儿、那儿）', pos: 'adv.', line: 8, form: 'da' },
    { id: 'w007', de: 'Auf Wiedersehen!', zh: '再见（正式）', line: 9, form: 'Auf Wiedersehen' },
  ],
  phrases: [
    { de: 'Mein Name ist …', zh: '我姓……／我叫……（正式）' }, { de: 'Hier ist Ihr Schlüssel.', zh: '这是您的钥匙（Ihr = 您的）' },
    { de: 'Ich wohne in Zimmer drei.', zh: '我住三号房间（in 后面直接接 Zimmer 和号码）' },
    { de: 'Danke schön!', zh: '非常感谢' }, { de: 'nicht da', zh: '不在' }, { de: 'So, so.', zh: '是嘛（不太相信）' },
  ],
  gloss: {
    oh: '哦', nein: '不、不是', herr: '先生（Herr + 姓）', krause: '人名（姓）', ich: '我', bin: '是（ich 用 bin）', nicht: '不',
    da: '在（这儿、那儿）；nicht da = 不在', guten: 'Guten Tag. = 您好（白天）', tag: 'der Tag 天；Guten Tag. = 您好', mein: '我的',
    name: 'der Name 名字', ist: '是（er / sie 用 ist）', sind: '是（Sie 用 sind，原形 sein）', sie: 'Sie（大写）= 您；sie（小写）= 她',
    neu: '新的', hier: '这里', ja: '是的', lin: '你的名字', wohnen: '住（Sie 用 wohnen）', in: '在……里', zimmer: 'das Zimmer 房间',
    drei: '三', gut: '好', ihr: 'Ihr（大写）= 您的', 'schlüssel': 'der Schlüssel 钥匙', danke: '谢谢', 'schön': 'Danke schön! = 非常感谢',
    becker: '人名（Tom 的姓）', auch: '也', tom: '人名', 'äh': '呃', er: '他', so: 'So, so. = 是嘛（不太相信）',
    auf: 'Auf Wiedersehen! = 再见（正式）', wiedersehen: 'Auf Wiedersehen! = 再见（正式）', puh: '呼（松一口气）',
    nie: '从不', die: '冠词（die Küche）', 'küche': 'die Küche 厨房', sauber: '干净的', morgen: '明天', im: '= in dem；im Büro = 在办公室', 'büro': 'das Büro 办公室',
  },
  cards: [
    { key: 'sie', after: 3, kind: 'grammar', title: '尊称 Sie：词尾 -en', points: [['Sie 是“您”，S 永远大写。', 'Wohnen **Sie** hier?', '您住这儿吗？'], ['Sie 后面，动词的词尾是 -en，和不定式一样。', 'Sie wohn**en**'], ['sein 不规则，Sie 后面用 sind。', '**Sind** Sie neu hier?', '您是新来的？'], ['“她”在句首也写成 Sie。动词词尾是 -t，说的就是“她”。', 'Sie studier**t** Medizin.', '她学医。']], table: SEIN_WOHNEN, on: [5],
      drill: [
        { line: 1, de: 'Sind Sie neu hier?', zh: '您是新来的？', v: 'Sind', no: 'Bist', sj: 'Sie', row: 5, col: 1 },
        { line: 3, de: 'Wohnen Sie in Zimmer drei?', zh: '您住三号房间？', v: 'Wohnen', no: 'Wohnst', sj: 'Sie', row: 5, col: 2 },
      ],
      contrast: [['Bist du neu hier?', 'Sind Sie neu hier?'], ['Wohnst du hier?', 'Wohnen Sie hier?'], ['Tschüss!', 'Auf Wiedersehen!']], example: 'Sind Sie neu hier? Wohnen Sie in Zimmer drei?' },
    { key: 'z', after: 3, kind: 'pron', title: 'z 和 s', points: ['Zimmer 的 z：舌尖抵住上牙龈，松开时 t 和 s 连着发出来，要短。', 'Sie 的 s 在元音前：气从舌尖和上牙龈之间擦出来，喉咙同时振动。', '手放在喉咙上试：发 s 有振动，发 z 没有。'], pairs: ['das Zimmer', 'Sie', 'zehn', 'so'], mouths: ['Z', 'S', 'Z', 'S'], example: 'Wohnen Sie in Zimmer drei?' },
    { key: 'hierist', after: 5, kind: 'tip', shelf: 'grammar', title: 'Hier ist …', points: [['递东西给别人，先说 hier。', '**Hier** ist Ihr Schlüssel.', '这是您的钥匙。'], 'hier 放在第一，动词 ist 还在第二。', 'Ihr 是“您的”，I 要大写。'] },
    { key: 'nicht', after: 8, kind: 'tip', shelf: 'grammar', title: 'nicht 放哪', points: [['“不在”是 nicht da，nicht 放在 da 前面。', 'Er ist **nicht** da.', '他不在。'], ['“不好”是 nicht gut，也放前面。', 'Das ist **nicht** gut.', '这不好。']] },
    { key: 'du', after: 9, kind: 'tip', title: 'du 和 Sie', points: ['同学、室友之间说 du。', '对管理员、老师、店员、办事窗口的人说 Sie。', '拿不准就先说 Sie。'] },
  ],
  exercises: [
    match('x1', [['Guten Tag!', '您好'], ['Auf Wiedersehen!', '再见（正式）'], ['der Schlüssel', '钥匙'], ['das Zimmer', '房间'], ['der Name', '名字'], ['nicht da', '不在']]),
    choice('x2', '“Bist du neu hier?” 可以对谁说？', ['新来的同学', '管理员 Herr Krause', '面包店的店员']),
    choice('x3', '___ Sie in Zimmer drei?', ['Wohnen', 'Wohnst', 'Wohne']),
    choice('x4', 'Er ___ nicht da.', ['ist', 'bist', 'sind']),
    choice('x5', '和 Herr Krause 告别，你说：', ['Auf Wiedersehen!', 'Tschüss, Krause!', 'Hallo!']),
    choice('x6', '用 Sie 问：“您来自科隆吗？”', ['Kommen Sie aus Köln?', 'Kommst Sie aus Köln?', 'Kommen du aus Köln?']),
    assemble('x7', '您住三号房间吗？', 'Wohnen Sie in Zimmer drei?', ['du', 'wohnst']),
    assemble('x8', '他不在。', 'Er ist nicht da.', ['bin', 'hier'], 'nicht 放在 da 前面：nicht da。'),
    listen('x9', 'Krause', 'Ist Herr Becker auch da?', '他在问什么？', ['Tom 在不在', 'Lin 住几号房间', '钥匙在哪']),
    assemble('x15', '这是您的钥匙。', 'Hier ist Ihr Schlüssel.', ['mein', 'sind'], 'hier 放第一，动词 ist 放第二。'),
    choice('x16', 'Hier ___.', ['ist Ihr Schlüssel', 'Ihr Schlüssel ist'], { hint: 'hier 占了第一位，动词 ist 放第二' }),
    choice('x17', 'Er ist ___.', ['nicht da', 'da nicht'], { hint: 'nicht 放在 da 前面' }),
    choice('x11', 'Mein ___ ist Krause.', ['Name', 'Schlüssel', 'Zimmer']),
    choice('x12', 'Zimmer drei? Gut. Hier ist Ihr ___.', ['Schlüssel', 'Name', 'Tag']),
    listen('x13', 'Krause', 'Zimmer sieben', '听到的是几号房间？', ['7', '6', '9']),
    listen('x14', 'Krause', 'Zimmer elf', '听到的是几号房间？', ['11', '12', '5']),
  ],
  dictation: [3, 5, 8, 10],
  shadow: [2, 4, 6, 8, 10],
  speak: [
    reply('s1', '礼貌回应，并说出名字。', ['Guten Tag! Ja. Ich bin Lin.', 'Guten Tag! Ja, ich bin Lin.', 'Ja. Ich bin Lin.', 'Ja, ich bin Lin.'], ['Krause', 'Guten Tag. Sind Sie neu hier?']),
    reply('s2', '对，三号房间。', ['Ja, Zimmer drei.', 'Ja.', 'Ja, ich wohne in Zimmer drei.'], ['Krause', 'Wohnen Sie in Zimmer drei?']),
    reply('s3', '替 Tom 挡一下：他不在。', ['Nein, er ist nicht da.', 'Nein. Er ist nicht da.', 'Er ist nicht da.'], ['Krause', 'Ist Herr Becker auch da?']),
  ],
  reviews: [
    reply('r1', '白天遇到管理员，向他问好。', ['Guten Tag!', 'Guten Tag, Herr Krause!']),
    reply('r2', '“他不在。”', ['Er ist nicht da.']),
    reply('r3', '用 Sie 问：“您是新来的吗？”', ['Sind Sie neu hier?']),
  ],
  reading: {
    title: '门上的便条', kind: 'read',
    lines: [
      line('Krause', 'Guten Tag, Herr Becker!', '您好，Becker 先生！'),
      line('Krause', 'Sie sind nie da.', '您从来不在。'),
      line('Krause', 'Die Küche ist nicht sauber.', '厨房不干净。'),
      line('Krause', 'Ich bin morgen im Büro.', '我明天在办公室。'),
      line('Krause', 'Auf Wiedersehen!', '再见！'),
    ],
    newWords: [
      { de: 'nie', zh: '从不', forms: ['nie'] },
      { de: 'die Küche', zh: '厨房', forms: ['küche'] },
      { de: 'sauber', zh: '干净的', forms: ['sauber'] },
      { de: 'morgen', zh: '明天', forms: ['morgen'] },
      { de: 'das Büro', zh: '办公室', forms: ['büro'] },
    ],
    question: choice('q', 'Herr Krause ist morgen ___.', ['im Büro', 'nicht da', 'in Zimmer drei'], { quote: 3 }),
  },
};

/* ================= 第 2 单元：数量与简单购买（一课两天） ================= */
/** 冠词表：行头是空的，行名写在 labels；一格就是“冠词 + 名词”，念出来是 der Kuchen。 */
const ARTIKEL_5 = { head: ['', '定冠词'], labels: ['阳性', '阴性', '中性'], rows: [['', 'der Kuchen'], ['', 'die Brezel'], ['', 'das Brot']] };
const LESSON_5 = {
  id: 'sl-05', version: 2, unit: 2, n: 5, days: 2,
  title: '面包店', titleDe: 'In der Bäckerei',
  scene: '早上，宿舍楼下的面包店。你第一次自己买早餐。',
  canDo: ['听懂价格', '在面包店说要什么'],
  canEg: [6, 5], // 完成页：每条“学会了”配第几句课文
  role: 'Lin', cast: ['Verk'],
  lines: [
    line('Verk', 'Guten Morgen! Bitte schön?', '早上好！您要点什么？'),
    line('Lin', 'Guten Morgen! Was kostet das Brot?', '早上好！这个面包多少钱？'),
    line('Verk', 'Das Brot kostet drei Euro zwanzig.', '面包三欧二十。'),
    line('Lin', 'Und die Brezel?', '那碱水结呢？'),
    line('Verk', 'Die Brezel kostet neunzig Cent. Der Kuchen ist heute sehr gut!', '碱水结九十分。今天的蛋糕特别好！'),
    line('Lin', 'Nein, danke. Das Brot und die Brezel, bitte.', '不用了，谢谢。要面包和碱水结。'),
    line('Verk', 'Gern. Das macht vier Euro zehn.', '好的。一共四欧十分。'),
    line('Lin', 'Wie bitte? Vierzehn Euro?!', '什么？十四欧？！'),
    line('Verk', 'Nein, nein! Vier Euro zehn.', '不不！四欧十分。'),
    line('Lin', 'Ach so! Hier, bitte.', '原来如此！给您。'),
    line('Verk', 'Danke. Hier ist die Tüte. Tschüss!', '谢谢。这是袋子。拜拜！'),
    line('Lin', 'Danke schön! Tschüss!', '非常感谢！拜拜！'),
  ],
  preview: [
    { de: 'das Brot', zh: '面包', line: 1, pic: 'brot', pl: 'Brote' },
    { de: 'die Brezel', zh: '碱水结', line: 3, pic: 'brezel', pl: 'Brezeln' },
    { de: 'der Kuchen', zh: '蛋糕', line: 4, pic: 'kuchen', pl: 'Kuchen' },
    { de: 'Was kostet …?', zh: '……多少钱？', line: 1, pic: 'preis' },
    { de: 'der Euro', zh: '欧元', line: 2, pic: 'euro' },
    { de: 'der Cent', zh: '欧分', line: 4 },
    { de: 'heute', zh: '今天', line: 4 },
    { de: 'sehr', zh: '很、非常', line: 4 },
    { de: 'Das macht …', zh: '一共……', line: 6, pic: 'kasse' },
    { de: 'die Tüte', zh: '袋子', line: 10, pl: 'Tüten', pic: 'tuete' },
  ],
  listenQuestion: choice('hq', 'Lin 买了什么？', ['面包和碱水结', '蛋糕', '面包和蛋糕'], { key: 0, from: [5] }),
  listenMore: [
    choice('hq2', '一共多少钱？', ['4,10 €', '14 €', '4,01 €'], { from: [6, 7, 8] }),
    choice('hq3', '店员推荐了什么？', ['蛋糕', '碱水结', '咖啡'], { from: [4] }),
  ],
  words: [
    { id: 'w129', de: 'kosten', zh: '价格是、值……钱', line: 1, form: 'kostet' },
    { id: 'w078', de: 'das Brot', zh: '面包', line: 1, form: 'Brot' },
    { de: 'die Brezel', zh: '碱水结', line: 3, form: 'Brezel' },
    { id: 'w377', de: 'der Kuchen', zh: '蛋糕', line: 4, form: 'Kuchen' },
    { de: 'die Tüte', zh: '袋子', line: 10, form: 'Tüte' },
    { id: 'w364', de: 'der Euro', zh: '欧元', line: 2, form: 'Euro' },
    { de: 'der Cent', zh: '欧分', line: 4, form: 'Cent' },
    { id: 'w057', de: 'heute', zh: '今天', line: 4, form: 'heute' },
    { id: 'w246', de: 'sehr', zh: '很、非常', line: 4, form: 'sehr' },
    { de: 'Das macht …', zh: '一共……', line: 6, form: 'Das macht' },
  ],
  phrases: [
    { de: 'Guten Morgen!', zh: '早上好' }, { de: 'Bitte schön?', zh: '您要点什么？（店员招呼客人）' },
    { de: 'Hier, bitte.', zh: '给您' }, { de: 'Gern.', zh: '好的、乐意' },
  ],
  gloss: {
    guten: 'Guten Morgen! = 早上好', morgen: 'der Morgen 早上；Guten Morgen! = 早上好', bitte: '请；Bitte schön? = 您要点什么？', 'schön': 'Bitte schön? = 您要点什么？Danke schön! = 非常感谢',
    was: '什么；Was kostet …? = ……多少钱？', kostet: '价格是（er / sie / es 用 kostet，原形 kosten）', das: '定冠词（中性）：das Brot；Das macht … = 一共……', brot: 'das Brot 面包',
    drei: '三', euro: 'der Euro 欧元', zwanzig: '二十', und: '和；那……呢', die: '定冠词（阴性）：die Brezel', brezel: 'die Brezel 碱水结', neunzig: '九十', cent: 'der Cent 分',
    der: '定冠词（阳性）：der Kuchen', kuchen: 'der Kuchen 蛋糕', ist: '是', heute: '今天', sehr: '很、非常', gut: '好', nein: '不', danke: '谢谢', gern: '好的、乐意',
    macht: 'Das macht … = 一共……（原形 machen）', vier: '四', zehn: '十', wie: 'Wie bitte? = 什么？请再说一遍', vierzehn: '十四', ach: 'Ach so! = 原来如此', so: 'Ach so! = 原来如此',
    hier: '这里；Hier, bitte. = 给您', 'tüte': 'die Tüte 袋子', 'tschüss': '拜拜',
    im: '= in dem；im Angebot = 在优惠中', angebot: 'das Angebot 优惠', kaffee: 'der Kaffee 咖啡', zusammen: '一起', nur: '只', frisch: '新鲜的',
  },
  cards: [
    { key: 'preis', after: 2, kind: 'tip', title: '价格怎么读', points: ['德国的价格用逗号，不用小数点：3,20 €。', ['读的时候，Euro 放在逗号的位置，后面的 Cent 不说。', 'Das Brot kostet drei **Euro** zwanzig.', '面包三欧二十。'], '说价格时，Euro 和 Cent 不用复数。六年是 sechs Jahre，三欧就是 drei Euro。'] },
    { key: 'derdiedas', after: 5, kind: 'grammar', title: '定冠词 der · die · das', points: [['名词有三种性。阳性名词前面用 der。', '**der** Kuchen', '蛋糕'], ['阴性名词用 die。', '**die** Brezel', '碱水结'], ['中性名词用 das。', '**das** Brot', '面包'], '看词义很难猜出性。背“面包”，就背 das Brot。'], table: ARTIKEL_5, on: [0, 1, 2],
      drill: [
        { line: 2, de: 'Das Brot kostet drei Euro zwanzig.', zh: '面包三欧二十。', v: 'Das', no: ['Der', 'Die'], sj: 'Brot', row: 2, col: 1, say: 'das Brot', hint: 'Brot 是中性名词，用 das' },
        { line: 4, de: 'Die Brezel kostet neunzig Cent.', zh: '碱水结九十分。', v: 'Die', no: ['Der', 'Das'], sj: 'Brezel', row: 1, col: 1, say: 'die Brezel', hint: 'Brezel 是阴性名词，用 die' },
        { line: 4, de: 'Der Kuchen ist heute sehr gut!', zh: '今天的蛋糕特别好！', v: 'Der', no: ['Die', 'Das'], sj: 'Kuchen', row: 0, col: 1, say: 'der Kuchen', hint: 'Kuchen 是阳性名词，用 der' },
      ],
      example: 'Das Brot und die Brezel, bitte.' },
    { key: 'ig', after: 6, kind: 'pron', title: '词尾 -ig', points: ['-ig 在词尾，g 读成 ich 里的 ch。', '先发 i，嘴形别动，接着只送气。', '气别堵住，堵住就读成 k 了。'], pairs: ['zwanzig', 'neunzig', 'dreißig', 'richtig'], mouths: ['-ig', '-ig', '-ig', '-ig'], example: 'Das Brot kostet drei Euro zwanzig.' },
    { key: 'bitte', after: 9, kind: 'tip', shelf: 'grammar', title: 'bitte 的三种用法', points: [['买东西，最后加一个 bitte，是“请给我”。', 'Das Brot und die Brezel, **bitte**.', '请给我面包和碱水结。'], ['店员这样说，是问您要什么。', '**Bitte** schön?', '您要点什么？'], ['把钱或东西递过去，是“给您”。', 'Hier, **bitte**.', '给您。']] },
  ],
  wordPack: {
    id: 'zahlen-13-100', title: '数字 13–100', refs: ['w413', 'w039', 'w040', 'w041'], inText: ['zwanzig', 'neunzig', 'vierzehn'],
    // 五组，按规律分，一组最多 5 个；方括号里是这一组共同的那一段
    groups: [
      { title: '13–19：直接加 zehn', rule: '个位数后面加 zehn：dreizehn。' },
      { title: '40–90：直接加 zig', rule: '个位数后面加 zig：vierzig。' },
      { title: '要少写几个字母的', rule: 'sechs 少一个 s：sechzehn、sechzig。sieben 少一个 en：siebzehn、siebzig。' },
      { title: '20、30、100', rule: '这三个单独背。dreißig 写 ß，别写 z。' },
      { title: '21–99', rule: '先说个位，再说十位，中间加 und：35 是 fünfunddreißig。21 开头说 ein，别说 eins。' },
    ],
    items: [[0, '13', 'drei[zehn]'], [0, '14', 'vier[zehn]'], [0, '15', 'fünf[zehn]'], [0, '18', 'acht[zehn]'], [0, '19', 'neun[zehn]'],
      [1, '40', 'vier[zig]'], [1, '50', 'fünf[zig]'], [1, '80', 'acht[zig]'], [1, '90', 'neun[zig]'],
      [2, '16', '[sech]zehn'], [2, '17', '[sieb]zehn'], [2, '60', '[sech]zig'], [2, '70', '[sieb]zig'],
      [3, '20', 'zwan[zig]'], [3, '30', 'drei[ßig]'], [3, '100', 'hundert'],
      [4, '21', 'ein[und]zwanzig'], [4, '35', 'fünf[und]dreißig'], [4, '67', 'sieben[und]sechzig'], [4, '99', 'neun[und]neunzig']].map(([g, n, mark]) => ({ g, n, de: plainWord(mark), mark })),
    exercises: [
      { ...match('p1', [['dreizehn', '13'], ['vierzehn', '14'], ['fünfzehn', '15'], ['achtzehn', '18'], ['neunzehn', '19']]), g: 0 },
      listen('p2', 'Lena', 'vierzehn', '听到的是几？', ['14', '15', '19'], { g: 0 }),
      listen('p5', 'Lena', 'vierzig', '听到的是几？', ['40', '14', '4'], { g: 1 }),
      choice('p12', 'neunzig = ?', ['90', '19', '9'], { g: 1 }),
      { ...match('p3', [['sechzehn', '16'], ['siebzehn', '17'], ['sechzig', '60'], ['siebzig', '70']]), g: 2 },
      listen('p4', 'Lena', 'dreißig', '听到的是几？', ['30', '13', '3'], { g: 3 }),
      listen('p7', 'Lena', 'einundzwanzig', '听到的是几？', ['21', '12', '20'], { g: 4 }),
      listen('p8', 'Lena', 'siebenundsechzig', '听到的是几？', ['67', '76', '617'], { g: 4 }),
      choice('p6', 'fünfunddreißig = ?', ['35', '53', '530'], { g: 4 }),
      listen('p9', 'Verk', 'Das macht zwei Euro fünfzig.', '一共多少钱？', ['2,50 €', '12,50 €', '2,15 €']),
      listen('p10', 'Verk', 'neunundneunzig Cent', '听到的价格是？', ['0,99 €', '0,90 €', '9,90 €']),
      choice('p11', '3,20 € 怎么读？', ['drei Euro zwanzig', 'dreizehn Euro zwanzig', 'drei Euro zwölf']),
    ],
  },
  exercises: [
    match('x1', [['das Brot', '面包'], ['die Brezel', '碱水结'], ['der Kuchen', '蛋糕'], ['die Tüte', '袋子'], ['heute', '今天'], ['sehr', '很']]),
    choice('x2', '___ Brot kostet drei Euro zwanzig.', ['Das', 'Der', 'Die']),
    choice('x3', '___ Kuchen ist sehr gut.', ['Der', 'Die', 'Das']),
    choice('x4', '___ Tüte ist hier.', ['Die', 'Der', 'Das']),
    choice('x5', '___ Bus ist da.', ['Der', 'Die', 'Das']),
    choice('x6', '___ Zimmer ist neu.', ['Das', 'Der', 'Die']),
    listen('x7', 'Verk', 'Das macht vier Euro zehn.', '一共多少钱？', ['4,10 €', '14 €', '40 €']),
    listen('x8', 'Verk', 'Die Brezel kostet neunzig Cent.', '碱水结多少钱？', ['0,90 €', '0,19 €', '9 €']),
    assemble('x9', '这个面包多少钱？', 'Was kostet das Brot?', ['die', 'kommt']),
    assemble('x10', '今天的蛋糕很好。', 'Der Kuchen ist heute sehr gut.', ['das', 'kostet'], 'heute 放在动词 ist 后面。'),
    choice('x11', '店员说 “Das macht vier Euro zehn.” 意思是：', ['一共 4.10 欧', '找你 4.10 欧', '面包 4.10 欧']),
    choice('x12', '“Guten Morgen!” 什么时候说？', ['早上见面', '晚上见面', '告别']),
  ],
  dictation: [1, 2, 6, 8],
  shadow: [1, 3, 5, 9],
  speak: [
    reply('s1', '问面包多少钱。', ['Was kostet das Brot?', 'Guten Morgen! Was kostet das Brot?'], ['Verk', 'Guten Morgen! Bitte schön?']),
    reply('s2', '谢绝，要面包和碱水结。', ['Nein, danke. Das Brot und die Brezel, bitte.', 'Das Brot und die Brezel, bitte.'], ['Verk', 'Der Kuchen ist heute sehr gut!']),
    reply('s3', '没听清，请她再说一遍。', ['Wie bitte?'], ['Verk', 'Das macht vier Euro zehn.']),
  ],
  reviews: [
    reply('r1', '问碱水结多少钱。', ['Was kostet die Brezel?']),
    reply('r2', '“今天的蛋糕很好。”', ['Der Kuchen ist heute sehr gut.']),
    reply('r3', '早上进店，向店员问好。', ['Guten Morgen!']),
  ],
  reading: {
    title: '面包店门口的小黑板', kind: 'read',
    lines: [
      line('Verk', 'Heute im Angebot!', '今日优惠！'),
      line('Verk', 'Das Brot ist heute frisch: 3,20 Euro.', '面包今天新鲜出炉：3.20 欧。', 'Das Brot ist heute frisch: drei Euro zwanzig.'),
      line('Verk', 'Die Brezel: 90 Cent.', '碱水结：90 分。', 'Die Brezel: neunzig Cent.'),
      line('Verk', 'Der Kuchen: 2,50 Euro.', '蛋糕：2.50 欧。', 'Der Kuchen: zwei Euro fünfzig.'),
      line('Verk', 'Der Kaffee: 1,80 Euro.', '咖啡：1.80 欧。', 'Der Kaffee: ein Euro achtzig.'),
      line('Verk', 'Kaffee und Kuchen zusammen: nur 4 Euro!', '咖啡加蛋糕一起：只要 4 欧！', 'Kaffee und Kuchen zusammen: nur vier Euro!'),
    ],
    newWords: [
      { de: 'das Angebot', zh: '优惠', forms: ['angebot'] },
      { de: 'frisch', zh: '新鲜的', forms: ['frisch'] },
      { de: 'nur', zh: '只', forms: ['nur'] },
      { de: 'zusammen', zh: '一起', forms: ['zusammen'] },
    ],
    question: choice('q', 'Kaffee und Kuchen zusammen kosten ___.', ['vier Euro', 'vier Euro dreißig', 'zwei Euro fünfzig'], { quote: 5 }),
  },
};

/** 冠词表第二列：不定冠词。 */
const ARTIKEL_6 = { head: ['', '定冠词', '不定冠词'], labels: ['阳性', '阴性', '中性'], rows: [['', 'der Kaffee', 'ein Kaffee'], ['', 'die Tasse', 'eine Tasse'], ['', 'das Stück', 'ein Stück']] };
const LESSON_6 = {
  id: 'sl-06', version: 2, unit: 2, n: 6, days: 2,
  title: '一杯咖啡', titleDe: 'Heute zahle ich!',
  scene: '下午，学校的咖啡馆。Tom 拉着你进来，说要请客。',
  canDo: ['点单', '付钱：一起付还是分开付'],
  canEg: [6, 8], // 完成页：每条“学会了”配第几句课文
  role: 'Lin', cast: ['Tom', 'Verk'],
  lines: [
    line('Tom', 'Komm, Lin! Heute zahle ich.', '走，Lin！今天我请。'),
    line('Lin', 'Wirklich? Danke, Tom!', '真的？谢谢你，Tom！'),
    line('Verk', 'Hallo! Bitte schön?', '你们好！要点什么？'),
    line('Tom', 'Was kostet ein Kaffee?', '一杯咖啡多少钱？'),
    line('Verk', 'Zwei Euro fünfzig.', '两欧五十。'),
    line('Tom', 'Gut. Ich möchte eine Tasse Kaffee und ein Stück Kuchen.', '好。我要一杯咖啡和一块蛋糕。'),
    line('Lin', 'Ich möchte ein Wasser und eine Brezel, bitte.', '我要一杯水和一个碱水结。'),
    line('Verk', 'Gern. Zusammen oder getrennt?', '好的。一起付还是分开付？'),
    line('Tom', 'Zusammen!', '一起！'),
    line('Verk', 'Das macht acht Euro fünfzig.', '一共八欧五十。'),
    line('Tom', 'Moment. Oh nein! Mein Geldbeutel ist nicht da!', '等等。糟了！我的钱包不在！'),
    line('Lin', 'Tom! Wirklich?!', 'Tom！真的假的？！'),
    line('Tom', 'Äh, zahlst du heute? Morgen zahle ich!', '呃，今天你付行吗？明天我付！'),
    line('Lin', 'Na gut. Hier, bitte.', '好吧。给您。'),
  ],
  preview: [
    { de: 'zahlen', zh: '付钱', line: 0, pic: 'zahlen' },
    { de: 'wirklich', zh: '真的', line: 1 },
    { de: 'Ich möchte …', zh: '我想要……', line: 5, pic: 'bestellen' },
    { de: 'die Tasse', zh: '杯子', line: 5, pic: 'tasse', pl: 'Tassen' },
    { de: 'das Stück', zh: '块、件', line: 5, pl: 'Stücke', pic: 'stueck' },
    { de: 'das Wasser', zh: '水', line: 6, pic: 'wasser' },
    { de: 'Zusammen oder getrennt?', zh: '一起付还是分开付？', line: 7, pic: 'getrennt' },
    { de: 'der Geldbeutel', zh: '钱包', line: 10, pic: 'geldbeutel', pl: 'Geldbeutel' },
  ],
  listenQuestion: choice('hq', 'Tom 找不到什么了？', ['钱包', '钥匙', '杯子'], { key: 7, from: [10] }),
  listenMore: [
    choice('hq2', '一共多少钱？', ['8,50 €', '5,80 €', '18,50 €'], { from: [9] }),
    choice('hq3', '最后谁付的钱？', ['Lin', 'Tom', '各付各的'], { from: [12, 13] }),
  ],
  words: [
    { id: 'w258', de: 'möchten', zh: '想要', line: 5, form: 'möchte' },
    { id: 'w407', de: 'zahlen', zh: '付钱', line: 0, form: 'zahle' },
    { de: 'die Tasse', zh: '杯子', line: 5, form: 'Tasse' },
    { de: 'das Stück', zh: '块、件', line: 5, form: 'Stück' },
    { id: 'w080', de: 'das Wasser', zh: '水', line: 6, form: 'Wasser' },
    { id: 'w440', de: 'zusammen', zh: '一起', line: 7, form: 'Zusammen' },
    { id: 'w290', de: 'getrennt', zh: '分开', line: 7, form: 'getrennt' },
    { id: 'w242', de: 'oder', zh: '还是、或者', line: 7, form: 'oder' },
    { de: 'wirklich', zh: '真的', pos: 'adv.', line: 1, form: 'Wirklich' },
    { de: 'der Geldbeutel', zh: '钱包', line: 10, form: 'Geldbeutel' },
  ],
  phrases: [
    { de: 'Komm!', zh: '走吧、来' }, { de: 'Heute zahle ich.', zh: '今天我请' },
    { de: 'Ich möchte …', zh: '我想要……（点单用）' }, { de: 'Na gut.', zh: '好吧（勉强答应）' },
  ],
  gloss: {
    komm: 'Komm! = 走吧、来（原形 kommen）', lin: '你的名字', heute: '今天', zahle: '付钱（ich 用 zahle，原形 zahlen）', ich: '我', wirklich: '真的', danke: '谢谢', tom: '人名',
    hallo: '你好', bitte: '请；Bitte schön? = 要点什么？', 'schön': 'Bitte schön? = 要点什么？', was: '什么；Was kostet …? = ……多少钱？', kostet: '价格是（原形 kosten）',
    ein: '不定冠词（阳性、中性）：ein Kaffee、ein Stück', kaffee: 'der Kaffee 咖啡', zwei: '二', euro: 'der Euro 欧元', 'fünfzig': '五十', gut: '好',
    'möchte': '想要（ich 用 möchte，原形 möchten）', eine: '不定冠词（阴性）：eine Tasse', tasse: 'die Tasse 杯子', und: '和', 'stück': 'das Stück 块、件', kuchen: 'der Kuchen 蛋糕',
    wasser: 'das Wasser 水', brezel: 'die Brezel 碱水结', gern: '好的、乐意', zusammen: '一起', oder: '还是、或者', getrennt: '分开', das: 'Das macht … = 一共……', macht: 'Das macht … = 一共……',
    acht: '八', moment: 'Moment! = 等一下', oh: '哦', nein: '不；Oh nein! = 糟了', mein: '我的', geldbeutel: 'der Geldbeutel 钱包（das Geld 钱）', ist: '是', nicht: '不', da: '在；nicht da = 不在',
    'äh': '呃', zahlst: '付钱（du 用 zahlst，原形 zahlen）', du: '你', morgen: '明天（小写）；der Morgen（大写）= 早上，如 Guten Morgen!', na: 'Na gut. = 好吧', hier: '这里；Hier, bitte. = 给您',
    wieder: '又、重新；wieder da = 回来了、找到了', wo: '在哪里', im: '= in dem；im Kühlschrank = 在冰箱里', 'kühlschrank': 'der Kühlschrank 冰箱', 'für': '给；für zwei = 两人份，für Lin = 给 Lin',
  },
  cards: [
    { key: 'heute', after: 1, kind: 'tip', shelf: 'grammar', title: '时间放最前面', points: [['“我今天付钱”，照平常说：', 'Ich zahle **heute**.', '我今天付钱。'], ['想先说“今天”，就把 heute 放到最前面。', '**Heute** zahle ich.', '今天我付。'], '动词 zahle 还在第二位，ich 挪到它后面。别说 Heute ich zahle.'] },
    { key: 'moechte', after: 5, kind: 'tip', shelf: 'grammar', title: 'ich möchte', points: [['点单说 ich möchte，后面接想要的东西。', '**Ich möchte** eine Tasse Kaffee.', '我要一杯咖啡。'], '句末加一个 bitte，更客气。'] },
    { key: 'oe', after: 5, kind: 'pron', title: 'ö', points: ['先发 e，舌头停在那儿别动。', '再把嘴唇收圆，往前伸。', '嘴唇收得不够圆，听起来就还是 e。'], pairs: ['möchte', 'schön', 'Köln', 'zwölf'], mouths: ['Ö', 'Ö', 'Ö', 'Ö'], example: 'Ich möchte eine Tasse Kaffee.' },
    { key: 'ein', after: 6, kind: 'grammar', title: '不定冠词 ein · eine', points: [['说“一个”，用不定冠词。阳性用 ein。', '**ein** Kaffee', '一杯咖啡'], ['阴性加 -e，用 eine。', '**eine** Tasse', '一个杯子'], ['中性和阳性一样，用 ein。', '**ein** Stück', '一块'], ['第一次提到用 ein、eine。两个人都知道是哪一个，用 der、die、das。', 'Wo ist **der** Kuchen?', '蛋糕在哪？']], table: ARTIKEL_6, on: [0, 1, 2],
      drill: [
        { line: 3, de: 'Was kostet ein Kaffee?', zh: '一杯咖啡多少钱？', v: 'ein', no: ['eine'], sj: 'Kaffee', row: 0, col: 2, say: 'ein Kaffee', hint: 'Kaffee 是阳性名词（der），用 ein' },
        { line: 5, de: 'Ich möchte eine Tasse Kaffee', zh: '我要一杯咖啡', v: 'eine', no: ['ein'], sj: 'Tasse', row: 1, col: 2, say: 'eine Tasse', hint: 'Tasse 是阴性名词（die），用 eine' },
        { line: 5, de: 'ein Stück Kuchen.', zh: '一块蛋糕。', v: 'ein', no: ['eine'], sj: 'Stück', row: 2, col: 2, say: 'ein Stück', hint: 'Stück 是中性名词（das），用 ein' },
      ],
      example: 'Ich möchte ein Wasser und eine Brezel, bitte.' },
    { key: 'getrennt', after: 7, kind: 'tip', title: 'Zusammen oder getrennt?', points: ['结账时店员会问这一句：一起付，还是分开付。', ['一个人全付：', 'Zusammen, bitte.', '一起付。'], ['各付各的：', 'Getrennt, bitte.', '分开付。'], '在德国，同学、朋友一起吃饭，各付各的很平常。'] },
  ],
  wordPack: {
    id: 'getraenke', title: '饮料与点心', refs: ['w082', 'w083', 'w084', 'w079'], inText: [],
    // 两组，一组一屏：先喝的，再吃的
    groups: [{ title: '喝的' }, { title: '吃的' }],
    items: [[0, 'der Tee', '茶'], [0, 'der Saft', '果汁'], [0, 'die Milch', '牛奶'], [0, 'die Cola', '可乐'], [0, 'das Bier', '啤酒'],
      [1, 'das Brötchen', '小面包'], [1, 'das Croissant', '牛角包'], [1, 'das Eis', '冰淇淋'], [1, 'die Schokolade', '巧克力']].map(([g, de, zh]) => ({ g, n: '', de, zh })),
    exercises: [
      { ...match('p1', [['der Tee', '茶'], ['der Saft', '果汁'], ['die Milch', '牛奶'], ['das Bier', '啤酒'], ['die Cola', '可乐']]), g: 0 },
      { ...match('p2', [['das Brötchen', '小面包'], ['das Croissant', '牛角包'], ['das Eis', '冰淇淋'], ['die Schokolade', '巧克力']]), g: 1 },
      listen('p3', 'Lena', 'das Brötchen', '听到的是哪个？', ['小面包', '牛角包', '面包'], { g: 1 }),
      choice('p4', 'Das ist ___ Tee.', ['ein', 'eine']),
      choice('p5', 'Das ist ___ Cola.', ['eine', 'ein']),
      choice('p6', 'Ich möchte ___ Brötchen.', ['ein', 'eine']),
    ],
  },
  exercises: [
    match('x1', [['zahlen', '付钱'], ['die Tasse', '杯子'], ['das Stück', '块'], ['das Wasser', '水'], ['der Geldbeutel', '钱包'], ['wirklich', '真的']]),
    choice('x2', 'Was kostet ___ Kaffee?', ['ein', 'eine', 'das']),
    choice('x3', 'Ich möchte ___ Tasse Kaffee.', ['eine', 'ein', 'der']),
    choice('x4', 'Ich möchte ___ Stück Kuchen.', ['ein', 'eine', 'die']),
    choice('x5', 'Ich möchte ___ Brezel.', ['eine', 'ein', 'das']),
    choice('x6', 'Das ist ___ Schlüssel.', ['ein', 'eine', 'die']),
    choice('x7', '___ Wasser kostet zwei Euro.', ['Das', 'Der', 'Die']),
    assemble('x8', '我要一杯水和一个碱水结。', 'Ich möchte ein Wasser und eine Brezel.', ['kostet', 'der']),
    assemble('x14', '明天我付。', 'Morgen zahle ich.', ['zahlst', 'heute'], 'morgen 放第一，动词 zahle 放第二，ich 放后面。'),
    choice('x15', 'Heute ___.', ['zahle ich', 'ich zahle'], { hint: 'heute 占了第一位，动词 zahle 放第二' }),
    assemble('x9', '今天你付吗？', 'Zahlst du heute?', ['zahle', 'ich']),
    listen('x10', 'Verk', 'Zusammen oder getrennt?', '她在问什么？', ['一起付还是分开付', '在这吃还是带走', '要不要袋子']),
    listen('x11', 'Verk', 'Das macht acht Euro fünfzig.', '一共多少钱？', ['8,50 €', '8,15 €', '18,50 €']),
    choice('x12', '店员问 “Zusammen oder getrennt?”，你们各付各的：', ['Getrennt, bitte.', 'Zusammen, bitte.', 'Nein, danke.']),
    choice('x13', '“Wirklich?” 的意思是：', ['真的吗？', '多少钱？', '没关系']),
  ],
  dictation: [3, 6, 9, 12],
  shadow: [1, 6, 11, 13],
  speak: [
    reply('s1', '要一杯水和一个碱水结。', ['Ich möchte ein Wasser und eine Brezel, bitte.', 'Ich möchte ein Wasser und eine Brezel.'], ['Verk', 'Hallo! Bitte schön?']),
    reply('s2', '一起付。', ['Zusammen, bitte.', 'Zusammen.'], ['Verk', 'Zusammen oder getrennt?']),
    reply('s3', '勉强答应。', ['Na gut.'], ['Tom', 'Zahlst du heute? Morgen zahle ich!']),
  ],
  reviews: [
    reply('r1', '问一杯咖啡多少钱。', ['Was kostet ein Kaffee?']),
    reply('r2', '点一块蛋糕。', ['Ich möchte ein Stück Kuchen, bitte.', 'Ich möchte ein Stück Kuchen.']),
    reply('r3', '结账时：各付各的。', ['Getrennt, bitte.', 'Getrennt.']),
  ],
  reading: {
    title: 'Tom 贴在冰箱上的便条', kind: 'read',
    lines: [
      line('Tom', 'Lin!', 'Lin！'),
      line('Tom', 'Mein Geldbeutel ist wieder da.', '我的钱包找到了。'),
      line('Tom', 'Wo? Im Kühlschrank!', '在哪？在冰箱里！'),
      line('Tom', 'Morgen zahle ich.', '明天我请。'),
      line('Tom', 'Kaffee und Kuchen für zwei.', '咖啡加蛋糕，两人份。'),
    ],
    newWords: [
      { de: 'wieder', zh: '又、重新', forms: ['wieder'] },
      { de: 'der Kühlschrank', zh: '冰箱', forms: ['kühlschrank'] },
      { de: 'für', zh: '给（für zwei = 两人份，für Lin = 给 Lin）', forms: ['für'] },
    ],
    question: choice('q', 'Der Geldbeutel ist ___.', ['im Kühlschrank', 'im Büro', 'im Bus'], { quote: 2 }),
  },
};

/** 否定：kein 跟着名词的性变，nicht 管其他成分。 */
const NEG_7 = { head: ['', '否定'], labels: ['阳性', '阴性', '中性', '形容词'], rows: [['', 'kein Fehler'], ['', 'keine Panik'], ['', 'kein Problem'], ['', 'nicht richtig']] };
const LESSON_7 = {
  id: 'sl-07', version: 2, unit: 2, n: 7, days: 2,
  title: '押金瓶', titleDe: 'Was ist Pfand?',
  scene: '小超市门口。你手里拿着刚买的可乐和小票，越看越不对。',
  canDo: ['说“没有、不是”', '问“这是什么”', '看懂小票上的押金'],
  canEg: [10, 0, 6], // 完成页：每条“学会了”配第几句课文
  role: 'Lin', cast: [],
  lines: [
    line('Lin', 'Moment. Was ist das?', '等等。这是什么？'),
    line('Lin', 'Die Cola kostet zwei Euro fünfundzwanzig.', '可乐是两欧二十五。'),
    line('Lin', 'Aber hier steht: zwei Euro fünfzig!', '可这上面写着：两欧五十！'),
    line('Lin', 'Das ist nicht richtig!', '这不对！'),
    line('Lin', 'Ist das ein Fehler?', '是算错了吗？'),
    line('Lin', 'Keine Panik, Lin.', '别慌，Lin。'),
    line('Lin', 'Hier steht auch: Pfand, fünfundzwanzig Cent.', '这儿还写着：Pfand，二十五分。'),
    line('Lin', 'Pfand? Ich verstehe das nicht.', 'Pfand？我不明白。'),
    line('Lin', 'Oh, ein Automat! Flasche zurück, Geld zurück.', '哦，有台机器！瓶子退回，钱退回。'),
    line('Lin', 'Ach so! Das Pfand kommt zurück.', '原来如此！押金会退回来。'),
    line('Lin', 'Das ist kein Fehler.', '这不是错误。'),
    line('Lin', 'Kein Problem!', '没问题！'),
    line('Lin', 'Aber fünfundzwanzig Cent sind auch Geld. Die Flasche kommt morgen zurück!', '不过二十五分也是钱。瓶子明天就拿回来退！'),
  ],
  preview: [
    { de: 'Was ist das?', zh: '这是什么？', line: 0, pic: 'frage' },
    { de: 'Hier steht …', zh: '这上面写着……', line: 2 },
    { de: 'der Fehler', zh: '错误', line: 4, pic: 'fehler', pl: 'Fehler' },
    { de: 'das Pfand', zh: '押金', line: 6, pic: 'pfand' },
    { de: 'Ich verstehe das nicht.', zh: '我不明白。', line: 7 },
    { de: 'der Automat', zh: '自动机器', line: 8, pl: 'Automaten', pic: 'automat' },
    { de: 'die Flasche', zh: '瓶子', line: 8, pic: 'flasche', pl: 'Flaschen' },
    { de: 'zurück', zh: '回来、退回', line: 8, pic: 'zurueck' },
    { de: 'das Geld', zh: '钱', line: 8, pic: 'geld' },
    { de: 'das Problem', zh: '问题', line: 11, pl: 'Probleme' },
  ],
  listenQuestion: choice('hq', '小票上多出来的 25 分是什么？', ['瓶子的押金', '算错了', '袋子的钱'], { key: 3, from: [6, 7, 8] }),
  listenMore: [
    choice('hq2', '可乐本身多少钱？', ['2,25 €', '2,50 €', '2,15 €'], { from: [1] }),
    choice('hq3', '瓶子退回去会怎样？', ['钱退回来', '换一瓶新的', '没有用'], { from: [8, 9] }),
  ],
  words: [
    { de: 'das Pfand', zh: '押金', line: 6, form: 'Pfand' },
    { de: 'die Flasche', zh: '瓶子', line: 8, form: 'Flasche' },
    { de: 'der Fehler', zh: '错误', line: 4, form: 'Fehler' },
    { id: 'w184', de: 'das Geld', zh: '钱', line: 8, form: 'Geld' },
    { de: 'das Problem', zh: '问题', line: 11, form: 'Problem' },
    { id: 'w125', de: 'verstehen', zh: '明白、理解', line: 7, form: 'verstehe' },
    { de: 'zurück', zh: '回来、退回', pos: 'adv.', line: 9, form: 'zurück' },
    { de: 'der Automat', zh: '自动机器', line: 8, form: 'Automat' },
    { id: 'w283', de: 'stehen', zh: '写着；站着', line: 2, form: 'steht' },
  ],
  phrases: [
    { de: 'Was ist das?', zh: '这是什么？' }, { de: 'Hier steht …', zh: '这上面写着……' },
    { de: 'Keine Panik!', zh: '别慌！' }, { de: 'Kein Problem!', zh: '没问题！' },
  ],
  gloss: {
    moment: 'Moment. = 等一下', was: '什么', ist: '是', das: '这；定冠词（中性）', die: '定冠词（阴性）', cola: 'die Cola 可乐', kostet: '价格是（原形 kosten）', zwei: '二', euro: 'der Euro 欧元',
    'fünfundzwanzig': '二十五', aber: '但是', hier: '这里', steht: '写着（原形 stehen）；Hier steht … = 这上面写着……', 'fünfzig': '五十', nicht: '不', richtig: '对的',
    ein: '不定冠词（阳性、中性）', fehler: 'der Fehler 错误', keine: '没有、不是（阴性名词前）；Keine Panik! = 别慌', panik: 'die Panik 慌张；Keine Panik! = 别慌', lin: '你的名字',
    auch: '也', pfand: 'das Pfand 押金', cent: 'der Cent 分', ich: '我', verstehe: '明白（ich 用 verstehe，原形 verstehen）', oh: '哦', automat: 'der Automat 自动机器',
    flasche: 'die Flasche 瓶子', 'zurück': '回来、退回', geld: 'das Geld 钱', ach: 'Ach so! = 原来如此', so: 'Ach so! = 原来如此', kommt: '来（原形 kommen）；kommt zurück = 回来、退回来',
    kein: '没有、不是（阳性、中性名词前）', problem: 'das Problem 问题；Kein Problem! = 没问题', sind: '是（复数用 sind）', morgen: '明天',
    an: 'an alle = 致所有人', alle: '所有人', in: '在……里；in Ordnung = 可以、合规', der: '定冠词', wg: 'die WG 合租公寓', 'küche': 'die Küche 厨房', lager: 'das Lager 仓库',
    flaschen: 'die Flaschen 瓶子（Flasche 的复数）', zwanzig: '二十', ordnung: 'die Ordnung 秩序；in Ordnung = 可以、合规', bitte: '请', bringen: '拿、带；zurückbringen = 拿回去', sie: 'Sie（大写）= 您',
  },
  cards: [
    { key: 'pf', after: 6, kind: 'pron', title: 'pf', points: ['先闭紧双唇，把气憋住。', '双唇一松，上牙马上碰下唇，把气送出去。', 'p 和 f 连成一个音，中间别停。'], pairs: ['Pfand', 'Pfand zurück', 'der Pfandautomat'], mouths: ['pf', 'pf', 'pf'], example: 'Das Pfand kommt zurück.' },
    { key: 'nicht', after: 7, kind: 'tip', shelf: 'grammar', title: 'nicht 放前面，还是句尾', points: [['说“不对”，nicht 放在 richtig 前面。', 'Das ist **nicht** richtig.', '这不对。'], ['说“我不明白”，否定的是动词 verstehen，nicht 放到句子最后。', 'Ich verstehe das **nicht**.', '我不明白。']] },
    { key: 'pfand', after: 9, kind: 'tip', title: 'Pfand', points: ['在德国买瓶装、罐装的饮料，大多要付押金。', '一次性塑料瓶和易拉罐，一个 25 分。', '空瓶拿到超市，放进退瓶机。机器出一张小票，结账时抵钱。'] },
    { key: 'kein', after: 11, kind: 'grammar', title: 'kein · nicht', points: [['“一个错误”是 ein Fehler，“不是错误”就是 kein Fehler。', 'Das ist **kein** Fehler.', '这不是错误。'], ['阴性名词前面加 -e。', 'Das ist kein**e** Cola.', '这不是可乐。'], ['名词前面什么冠词都没有，也用 kein。', '**Kein** Problem!', '没问题！']], table: NEG_7, on: [0, 1, 2, 3],
      drill: [
        { line: 3, de: 'Das ist nicht richtig!', zh: '这不对！', v: 'nicht', no: ['kein'], sj: 'richtig', row: 3, col: 1, say: 'nicht richtig', hint: 'richtig 是形容词，否定用 nicht' },
        { line: 5, de: 'Keine Panik, Lin.', zh: '别慌，Lin。', v: 'Keine', no: ['Kein', 'Nicht'], sj: 'Panik', row: 1, col: 1, say: 'keine Panik', hint: 'Panik 是阴性名词，用 keine' },
        { line: 10, de: 'Das ist kein Fehler.', zh: '这不是错误。', v: 'kein', no: ['nicht', 'keine'], sj: 'Fehler', row: 0, col: 1, say: 'kein Fehler', hint: 'Fehler 是阳性名词，用 kein' },
        { line: 11, de: 'Kein Problem!', zh: '没问题！', v: 'Kein', no: ['Keine', 'Nicht'], sj: 'Problem', row: 2, col: 1, say: 'kein Problem', hint: 'Problem 是中性名词，用 kein' },
      ],
      example: 'Das ist kein Fehler. Ich verstehe das nicht.' },
  ],
  exercises: [
    match('x1', [['das Pfand', '押金'], ['die Flasche', '瓶子'], ['der Fehler', '错误'], ['das Geld', '钱'], ['verstehen', '明白'], ['zurück', '回来、退回']]),
    choice('x2', 'Das ist ___ Fehler.', ['kein', 'nicht', 'keine']),
    choice('x3', 'Das ist ___ richtig.', ['nicht', 'kein', 'keine']),
    choice('x4', 'Ich verstehe das ___.', ['nicht', 'kein', 'keine']),
    choice('x5', 'Das ist ___ Cola. Das ist Wasser.', ['keine', 'kein', 'nicht']),
    choice('x6', '___ Problem!', ['Kein', 'Keine', 'Nicht']),
    choice('x7', 'Tom ist ___ da.', ['nicht', 'kein', 'keine']),
    choice('x8', 'Das ist ___ Kaffee. Das ist Tee.', ['kein', 'keine', 'nicht']),
    assemble('x9', '这不是错误。', 'Das ist kein Fehler.', ['nicht', 'keine']),
    assemble('x10', '我不明白。', 'Ich verstehe das nicht.', ['kein', 'ist'], '否定动词，nicht 放在句子最后。'),
    listen('x11', 'Lin', 'Das Pfand kommt zurück.', '这句话的意思是：', ['押金会退回来', '押金不退', '瓶子要洗']),
    choice('x12', 'Was ist das? – Das ist ___ Automat.', ['ein', 'eine']),
    choice('x13', 'Hier ___: zwei Euro fünfzig.', ['steht', 'kostet', 'kommt']),
    choice('x14', '小票上的 “Pfand 0,25” 是：', ['瓶子的押金', '税', '袋子的钱']),
  ],
  dictation: [0, 3, 7, 10],
  shadow: [2, 4, 9, 11],
  retell: [0, 3, 7, 10, 11],
  speak: [
    reply('s1', '小票上有个不认识的词。问：“这是什么？”', ['Was ist das?']),
    reply('s2', '告诉他：不是错误，是押金。', ['Nein, das ist kein Fehler. Das ist Pfand.', 'Das ist kein Fehler. Das ist Pfand.', 'Nein, das ist kein Fehler.'], ['Tom', 'Ist das ein Fehler?']),
    reply('s3', '你没明白，告诉她。', ['Ich verstehe das nicht.', 'Ich verstehe nicht.'], ['Verk', 'Das macht zwei Euro fünfzig.']),
  ],
  reviews: [
    reply('r1', '“这不对。”', ['Das ist nicht richtig.']),
    reply('r2', '“没问题！”', ['Kein Problem!']),
    reply('r3', '“我不明白。”', ['Ich verstehe das nicht.', 'Ich verstehe nicht.']),
  ],
  reading: {
    title: 'Herr Krause 贴在厨房的通知', kind: 'read',
    lines: [
      line('Krause', 'An alle in der WG:', '致合租公寓全体：'),
      line('Krause', 'Die Küche ist kein Lager!', '厨房不是仓库！'),
      line('Krause', 'Hier sind 20 Flaschen. Zwanzig!', '这里有 20 个瓶子。二十个！', 'Hier sind zwanzig Flaschen. Zwanzig!'),
      line('Krause', 'Das ist nicht in Ordnung.', '这不合规矩。'),
      line('Krause', 'Bitte bringen Sie die Flaschen zurück.', '请把瓶子拿去退掉。'),
      line('Krause', 'Das Pfand: 5 Euro.', '押金：5 欧。', 'Das Pfand: fünf Euro.'),
    ],
    newWords: [
      { de: 'an alle', zh: '致所有人', forms: ['an', 'alle'] },
      { de: 'das Lager', zh: '仓库', forms: ['lager'] },
      { de: 'die Flaschen', zh: '瓶子（Flasche 的复数）', forms: ['flaschen'] },
      { de: 'in Ordnung', zh: '可以、合规', forms: ['ordnung'] },
      { de: 'bringen', zh: '拿、带', forms: ['bringen'] },
    ],
    question: choice('q', 'Herr Krause 要什么？', ['Die Flaschen kommen zurück.', 'Der Automat kommt zurück.', 'Das ist kein Problem.'], { quote: 4 }),
  },
};

/** 物主代词：词尾和 ein 一样，阴性加 -e。 */
const MEIN_8 = { head: ['', '我的', '你的'], labels: ['阳性', '阴性', '中性'], rows: [['', 'mein Joghurt', 'dein Joghurt'], ['', 'meine Milch', 'deine Milch'], ['', 'mein Fach', 'dein Fach']] };
const LESSON_8 = {
  id: 'sl-08', version: 2, unit: 3, n: 8, days: 2,
  title: '冰箱里的酸奶', cover: '酸奶', titleDe: 'Wo ist mein Joghurt?',
  scene: '早上，合租公寓的厨房。冰箱开着。',
  canDo: ['说东西是谁的', '问“这是你的吗”'],
  canEg: [7, 1], // 完成页：每条“学会了”配第几句课文
  role: 'Lin', cast: ['Lena', 'Tom'],
  lines: [
    line('Lena', 'Oh nein! Mein Joghurt ist weg!', '糟了！我的酸奶不见了！'),
    line('Lena', 'Tom! Ist das dein Löffel?', 'Tom！这是你的勺子吗？'),
    line('Tom', 'Ja. Mein Löffel, mein Joghurt.', '对。我的勺子，我的酸奶。'),
    line('Lena', 'Dein Joghurt?', '你的酸奶？'),
    line('Tom', 'Klar! Das ist mein Fach im Kühlschrank.', '当然！这是我在冰箱里的格子。'),
    line('Lena', 'Moment mal. Hier steht: Lin.', '等一下。这上面写着：Lin。'),
    line('Lin', 'Lin? Das ist mein Fach! Da ist meine Milch.', 'Lin？那是我的格子！我的牛奶在那儿。'),
    line('Lin', 'Tom, das ist nicht dein Joghurt. Das ist mein Joghurt!', 'Tom，这不是你的酸奶。这是我的酸奶！'),
    line('Tom', 'Äh, der Joghurt ist sehr lecker.', '呃，这酸奶挺好吃的。'),
    line('Lena', 'Und wo ist mein Joghurt? Ach so, hier!', '那我的酸奶在哪？哦，在这儿！'),
    line('Lin', 'Aber mein Joghurt ist leer. Tom!', '可我的酸奶空了。Tom！'),
    line('Tom', 'Oh. Heute koche ich für alle!', '哦。今天我给大家做饭！'),
    line('Lena', 'Das sagst du immer!', '你老这么说！'),
  ],
  preview: [
    { de: 'der Joghurt', zh: '酸奶', line: 0, pic: 'joghurt', pl: 'Joghurts' },
    { de: 'weg', zh: '不见了', line: 0, pic: 'weg' },
    { de: 'dein', zh: '你的', line: 1 },
    { de: 'der Löffel', zh: '勺子', line: 1, pic: 'loeffel', pl: 'Löffel' },
    { de: 'das Fach', zh: '格子（冰箱里的一层）', line: 4, pic: 'fach', pl: 'Fächer' },
    { de: 'der Kühlschrank', zh: '冰箱', line: 4, pic: 'kuehlschrank', pl: 'Kühlschränke' },
    { de: 'lecker', zh: '好吃', line: 8 },
    { de: 'leer', zh: '空的', line: 10, pic: 'leer' },
  ],
  listenQuestion: choice('hq', 'Tom 吃的是谁格子里的酸奶？', ['Lin 的', 'Lena 的', 'Tom 自己的'], { key: 4, from: [4, 5, 6] }),
  listenMore: [
    choice('hq2', 'Lena 的酸奶找到了吗？', ['找到了', '被 Tom 吃了', '在 Lin 的格子里'], { from: [9] }),
    choice('hq3', 'Tom 说他今天做什么？', ['kochen', 'lernen', 'zahlen'], { from: [11] }),
  ],
  words: [
    { de: 'dein', zh: '你的', pos: 'pron.', line: 1, form: 'dein' },
    { de: 'der Joghurt', zh: '酸奶', line: 0, form: 'Joghurt' },
    { de: 'weg', zh: '不见了、走了', pos: 'adv.', line: 0, form: 'weg' },
    { de: 'der Löffel', zh: '勺子', line: 1, form: 'Löffel' },
    { de: 'das Fach', zh: '格子（冰箱里的一层）', line: 4, form: 'Fach' },
    { de: 'der Kühlschrank', zh: '冰箱', line: 4, form: 'Kühlschrank' },
    { de: 'leer', zh: '空的', pos: 'adj.', line: 10, form: 'leer' },
    { id: 'w100', de: 'lecker', zh: '好吃', line: 8, form: 'lecker' },
  ],
  phrases: [
    { de: 'Moment mal!', zh: '等一下' }, { de: 'Das sagst du immer!', zh: '你老这么说！' },
  ],
  gloss: {
    oh: '哦', nein: '不；Oh nein! = 糟了', mein: '我的（阳性、中性名词前）', joghurt: 'der Joghurt 酸奶', ist: '是', weg: '不见了、走了', tom: '人名', das: '这；定冠词（中性）', dein: '你的（阳性、中性名词前）',
    'löffel': 'der Löffel 勺子', ja: '是、对', klar: '当然', fach: 'das Fach 格子（冰箱里的一层）', im: '= in dem；im Kühlschrank = 在冰箱里', 'kühlschrank': 'der Kühlschrank 冰箱',
    moment: 'Moment mal! = 等一下', mal: 'Moment mal! = 等一下', hier: '这里', steht: '写着（原形 stehen）；Hier steht … = 这上面写着……', lin: '你的名字', da: '那儿、在那儿',
    meine: '我的（阴性名词前）', milch: 'die Milch 牛奶', nicht: '不', 'äh': '呃', der: '定冠词（阳性）', sehr: '很', lecker: '好吃', und: '和；Und …? = 那……呢？', ach: 'Ach so! = 哦、原来如此', so: 'Ach so! = 哦、原来如此',
    aber: '但是', leer: '空的', wo: '在哪里', heute: '今天', koche: '做饭（ich 用 koche，原形 kochen）', 'für': '给', alle: '所有人；für alle = 给大家', ich: '我', sagst: '说（du 用 sagst，原形 sagen）', du: '你', immer: '总是',
    wirklich: '真的', lena: '人名', 'käse': 'der Käse 奶酪', butter: 'die Butter 黄油', voll: '满的',
  },
  cards: [
    { key: 'eiie', after: 1, kind: 'pron', title: 'ei 和 ie', points: ['mein 的 ei：嘴先张开，再滑到 i 的嘴形。', 'hier 的 ie：嘴角往两边拉开，发长长的 i，嘴形不动。', '拼写时看清哪个字母在前：mein 是 e 在前，hier 是 i 在前。'], pairs: ['mein', 'dein', 'nein', 'die', 'hier', 'Bier'], mouths: ['ei', 'ei', 'ei', 'ie', 'ie', 'ie'], example: 'Hier ist mein Joghurt.' },
    { key: 'imk', after: 4, kind: 'tip', shelf: 'grammar', title: 'im Kühlschrank 放哪', points: ['中文说“冰箱里的格子”，冰箱在前面。', ['德语先说格子，再说在哪。', 'mein Fach **im Kühlschrank**', '我在冰箱里的格子'], 'im Kühlschrank 整个记，意思是“在冰箱里”。'] },
    { key: 'kuehl', after: 12, kind: 'tip', title: '合租公寓的冰箱', points: ['合租公寓的冰箱常常一人一格，贴着名字。', '想拿别人格子里的东西，先问一声。'] },
    { key: 'mein', after: 7, kind: 'grammar', title: '物主代词 mein · dein', points: [['“我的”是 mein。阳性、中性名词前面不加词尾。', '**mein** Joghurt', '我的酸奶'], ['阴性名词前面加 -e。', 'mein**e** Milch', '我的牛奶'], ['“你的”是 dein，词尾和 mein 一样。', 'dein**e** Milch', '你的牛奶'], ['词尾看名词的性，不看说话的人。Lena 是女生，这里也说 mein。', '**Mein** Joghurt ist weg!', '我的酸奶不见了！']], table: MEIN_8, on: [0, 1, 2],
      drill: [
        { line: 0, de: 'Mein Joghurt ist weg!', zh: '我的酸奶不见了！', v: 'Mein', no: ['Meine', 'Dein'], sj: 'Joghurt', row: 0, col: 1, say: 'mein Joghurt', hint: 'Joghurt 是阳性名词（der），用 mein' },
        { line: 6, de: 'Das ist mein Fach!', zh: '那是我的格子！', v: 'mein', no: ['meine'], sj: 'Fach', row: 2, col: 1, say: 'mein Fach', hint: 'Fach 是中性名词（das），用 mein' },
        { line: 6, de: 'Da ist meine Milch.', zh: '我的牛奶在那儿。', v: 'meine', no: ['mein'], sj: 'Milch', row: 1, col: 1, say: 'meine Milch', hint: 'Milch 是阴性名词（die），加 -e：meine' },
        { line: 7, de: 'das ist nicht dein Joghurt.', zh: '这不是你的酸奶。', v: 'dein', no: ['mein', 'deine'], sj: 'Joghurt', row: 0, col: 2, say: 'dein Joghurt', hint: '对 Tom 说“你的”，用 dein；Joghurt 是阳性，不加 -e' },
      ],
      example: 'Ist das dein Löffel? – Ja, das ist mein Löffel.' },
    { key: 'nichtdein', after: 8, kind: 'tip', shelf: 'grammar', title: 'kein 和 nicht dein', points: [['“这不是酸奶”，用 kein。', 'Das ist **kein** Joghurt.', '这不是酸奶。'], ['“这不是你的酸奶”，前面已经有 dein 了，用 nicht。', 'Das ist **nicht dein** Joghurt.', '这不是你的酸奶。'], ['mein 也一样。', 'Das ist **nicht mein** Löffel.', '这不是我的勺子。']] },
    { key: 'das', after: 12, kind: 'tip', shelf: 'grammar', title: 'das 放最前面', points: [['照平常说：', 'Du sagst **das** immer.', '你总这么说。'], ['把 das 放到最前面，语气更重。', '**Das** sagst du immer!', '你老这么说！'], '动词 sagst 还在第二位，du 挪到后面，和 Heute zahle ich. 一样。'] },
  ],
  wordPack: {
    id: 'kuehlschrank', title: '冰箱里的食物', refs: ['w083', 'w087', 'w088', 'w086', 'w092', 'w093'], inText: ['joghurt', 'milch'],
    // 三组，一组最多 5 个；奶制品、水果、蔬菜和别的
    groups: [{ title: '奶制品' }, { title: '水果', rule: 'das Obst 是总称，只用单数。' }, { title: '蔬菜、鸡蛋、香肠', rule: 'das Gemüse 是总称，平时只用单数。' }],
    items: [[0, 'die Milch', '牛奶'], [0, 'der Joghurt', '酸奶'], [0, 'der Käse', '奶酪'], [0, 'die Butter', '黄油'],
      [1, 'das Obst', '水果'], [1, 'der Apfel', '苹果'], [1, 'die Banane', '香蕉'],
      [2, 'das Gemüse', '蔬菜'], [2, 'die Tomate', '西红柿'], [2, 'die Gurke', '黄瓜'], [2, 'das Ei', '鸡蛋'], [2, 'die Wurst', '香肠']].map(([g, de, zh]) => ({ g, n: '', de, zh })),
    exercises: [
      { ...match('p1', [['die Milch', '牛奶'], ['der Joghurt', '酸奶'], ['der Käse', '奶酪'], ['die Butter', '黄油']]), g: 0 },
      listen('p7', 'Lena', 'der Apfel', '听到的是哪个？', ['苹果', '香蕉', '水果'], { g: 1 }),
      choice('p8', '哪个是 Obst？', ['die Banane', 'der Käse', 'die Butter'], { g: 1 }),
      { ...match('p2', [['das Gemüse', '蔬菜'], ['die Tomate', '西红柿'], ['die Gurke', '黄瓜'], ['das Ei', '鸡蛋'], ['die Wurst', '香肠']]), g: 2 },
      listen('p3', 'Lena', 'die Gurke', '听到的是哪个？', ['黄瓜', '西红柿', '香肠'], { g: 2 }),
      choice('p4', 'Das ist ___ Käse.', ['mein', 'meine']),
      choice('p5', 'Das ist ___ Butter.', ['meine', 'mein']),
      choice('p6', 'Ist das ___ Ei?', ['dein', 'deine']),
    ],
  },
  exercises: [
    match('x1', [['der Joghurt', '酸奶'], ['der Löffel', '勺子'], ['das Fach', '格子'], ['der Kühlschrank', '冰箱'], ['leer', '空的'], ['lecker', '好吃']]),
    choice('x2', '___ Joghurt ist weg!', ['Mein', 'Meine']),
    choice('x3', 'Lena 问 Tom：Ist das ___ Löffel?', ['dein', 'deine', 'mein']),
    choice('x4', 'Da ist ___ Milch.', ['meine', 'mein']),
    choice('x5', 'Das ist ___ Fach.', ['mein', 'meine']),
    choice('x6', 'Lin, ist das ___ Tasse?', ['deine', 'dein']),
    choice('x7', 'Ist das dein Schlüssel? – Ja, das ist ___ Schlüssel.', ['mein', 'dein', 'meine']),
    choice('x8', 'Tom, wo ist ___ Geldbeutel?', ['dein', 'deine']),
    assemble('x9', '我的酸奶不见了！', 'Mein Joghurt ist weg!', ['Meine', 'dein']),
    assemble('x10', '这不是你的格子！', 'Das ist nicht dein Fach!', ['kein', 'deine']),
    listen('x11', 'Lena', 'Der Käse ist weg.', '这句话的意思是：', ['奶酪没了', '黄油没了', '奶酪很好吃']),
    listen('x12', 'Lena', 'Hier steht: Lin.', '这句话的意思是：', ['这上面写着 Lin', 'Lin 在这儿', '这是给 Lin 的']),
    choice('x13', 'Tom 说 “Heute koche ich für alle!”，Lena 不信。她说：', ['Das sagst du immer!', 'Kein Problem!', 'Danke schön!']),
    assemble('x14', '你老这么说！', 'Das sagst du immer!', ['ich', 'nicht'], 'das 放第一，动词 sagst 放第二，du 放后面。'),
    choice('x16', 'Das ___ immer!', ['sagst du', 'du sagst'], { hint: 'das 占了第一位，动词 sagst 放第二' }),
    choice('x15', 'Das ist ___ mein Löffel.', ['nicht', 'kein', 'keine'], { hint: '前面已经有 mein 了，否定用 nicht' }),
  ],
  dictation: [0, 4, 7, 10],
  shadow: [6, 7, 10],
  speak: [
    reply('s1', '说是你的。', ['Ja, das ist mein Löffel.', 'Das ist mein Löffel.', 'Ja, mein Löffel.'], ['Lena', 'Lin, ist das dein Löffel?']),
    reply('s2', '告诉他：这不是他的酸奶。', ['Das ist nicht dein Joghurt!', 'Nein, das ist nicht dein Joghurt.', 'Das ist mein Joghurt!'], ['Tom', 'Das ist mein Joghurt!']),
    reply('s3', '你不信。', ['Das sagst du immer!'], ['Tom', 'Heute koche ich für alle!']),
  ],
  reviews: [
    reply('r1', '“我的酸奶不见了！”', ['Mein Joghurt ist weg!']),
    reply('r2', '问 Tom：这是你的格子吗？', ['Ist das dein Fach?']),
    reply('r3', '“冰箱是空的。”', ['Der Kühlschrank ist leer.']),
  ],
  reading: {
    title: '冰箱门上的名签和 Lena 的便条', kind: 'read',
    lines: [
      line('Lena', 'Fach 1: Lena', '第 1 格：Lena', 'Fach eins: Lena'),
      line('Lena', 'Fach 2: Tom', '第 2 格：Tom', 'Fach zwei: Tom'),
      line('Lena', 'Fach 3: Lin', '第 3 格：Lin', 'Fach drei: Lin'),
      line('Lena', 'Tom, mein Fach ist nicht dein Fach!', 'Tom，我的格子不是你的格子！'),
      line('Lena', 'Mein Käse ist weg. Meine Butter ist weg.', '我的奶酪没了。我的黄油没了。'),
      line('Lena', 'Dein Fach ist voll. Mein Fach ist leer.', '你的格子是满的。我的格子是空的。'),
      line('Lena', 'Lena', 'Lena'),
    ],
    newWords: [
      { de: 'der Käse', zh: '奶酪', forms: ['käse'] },
      { de: 'die Butter', zh: '黄油', forms: ['butter'] },
      { de: 'voll', zh: '满的', forms: ['voll'] },
    ],
    question: choice('q', '现在谁的格子是满的？', ['Tom', 'Lena', 'Lin'], { quote: 5 }),
  },
};

/** haben 后面是第四格：只有阳性变，ein → einen。 */
const AKK_9 = { head: ['', '第一格（Das ist …）', '第四格（Ich habe …）'], labels: ['阳性', '阴性', '中性'], rows: [['', 'ein Bruder', 'einen Bruder'], ['', 'eine Schwester', 'eine Schwester'], ['', 'ein Foto', 'ein Foto']] };
const LESSON_9 = {
  id: 'sl-09', version: 2, unit: 3, n: 9, days: 2,
  title: '家里的照片', titleDe: 'Meine Familie',
  scene: '晚上，厨房桌边。Lena 拿着手机凑过来。',
  canDo: ['介绍家人', '说“我有……”'],
  canEg: [2, 4], // 完成页：每条“学会了”配第几句课文
  role: 'Lin', cast: ['Lena', 'Tom'],
  lines: [
    line('Lena', 'Lin, ich habe ein Foto. Das ist meine Familie.', 'Lin，我有张照片。这是我的家人。'),
    line('Lin', 'Zeig mal! Wer ist das?', '给我看看！这是谁？'),
    line('Lena', 'Das ist meine Mutter, und das ist mein Vater.', '这是我妈妈，这是我爸爸。'),
    line('Lin', 'Hast du Geschwister?', '你有兄弟姐妹吗？'),
    line('Lena', 'Ja, ich habe einen Bruder und eine Schwester.', '有，我有一个兄弟和一个妹妹。'),
    line('Lena', 'Das ist Mia, meine Schwester. Sie ist sechzehn Jahre alt.', '这是 Mia，我妹妹。她十六岁。'),
    line('Lin', 'Und wer ist das? Dein Bruder?', '那这是谁？你兄弟？'),
    line('Lena', 'Äh, nein. Das ist Tom.', '呃，不是。这是 Tom。'),
    line('Lin', 'Tom? Wirklich?', 'Tom？真的？'),
    line('Lena', 'Ja. Meine Mutter sagt: Lena hat einen Freund!', '是啊。我妈说：“Lena 有男朋友了！”'),
    line('Lin', 'Und? Hast du einen Freund?', '那？你有男朋友吗？'),
    line('Lena', 'Nein! Das ist nur Tom!', '没有！那只是 Tom！'),
    line('Tom', 'Hallo! Wer hat einen Freund?', '嗨！谁有男朋友了？'),
  ],
  preview: [
    { de: 'haben', zh: '有', line: 0 },
    { de: 'das Foto', zh: '照片', line: 0, pic: 'foto', pl: 'Fotos' },
    { de: 'die Familie', zh: '家人、家庭', line: 0, pic: 'familie', pl: 'Familien' },
    { de: 'wer', zh: '谁', line: 1 },
    { de: 'die Mutter', zh: '妈妈', line: 2, pic: 'mutter', pl: 'Mütter' },
    { de: 'der Vater', zh: '爸爸', line: 2, pl: 'Väter', pic: 'vater' },
    { de: 'der Bruder', zh: '兄弟', line: 4, pic: 'bruder', pl: 'Brüder' },
    { de: 'die Schwester', zh: '姐妹', line: 4, pic: 'schwester', pl: 'Schwestern' },
    { de: 'der Freund', zh: '男朋友、朋友', line: 9, pic: 'freund', pl: 'Freunde' },
    { de: 'nur', zh: '只', line: 11 },
  ],
  listenQuestion: choice('hq', 'Lena 有几个兄弟姐妹？', ['一个兄弟、一个妹妹', '两个妹妹', '没有'], { key: 6, from: [4] }),
  listenMore: [
    choice('hq2', 'Mia 多大？', ['16 岁', '6 岁', '60 岁'], { from: [5] }),
    choice('hq3', 'Lena 的妈妈以为照片里的 Tom 是谁？', ['Lena 的男朋友', 'Lena 的兄弟', 'Lena 的室友'], { from: [9] }),
  ],
  words: [
    { id: 'w257', de: 'haben', zh: '有', line: 0, form: 'habe' },
    { id: 'w061', de: 'die Familie', zh: '家人、家庭', line: 0, form: 'Familie' },
    { id: 'w367', de: 'das Foto', zh: '照片', line: 0, form: 'Foto' },
    { id: 'w063', de: 'die Mutter', zh: '妈妈', line: 2, form: 'Mutter' },
    { id: 'w062', de: 'der Vater', zh: '爸爸', line: 2, form: 'Vater' },
    { id: 'w065', de: 'der Bruder', zh: '兄弟', line: 4, form: 'Bruder' },
    { id: 'w066', de: 'die Schwester', zh: '姐妹', line: 4, form: 'Schwester' },
    { id: 'w033', de: 'der Freund', zh: '男朋友；朋友', line: 9, form: 'Freund' },
    { id: 'w232', de: 'wer', zh: '谁', line: 1, form: 'Wer' },
    { id: 'w430', de: 'nur', zh: '只', line: 11, form: 'nur' },
  ],
  phrases: [
    { de: 'Zeig mal!', zh: '给我看看' }, { de: 'Hast du Geschwister?', zh: '你有兄弟姐妹吗？' },
    { de: 'Sie ist sechzehn Jahre alt.', zh: '她十六岁（说年龄用 sein，别用 haben）' },
  ],
  gloss: {
    lin: '你的名字', ich: '我', habe: '有（ich 用 habe，原形 haben）', ein: '不定冠词（中性；阳性第一格）；ein bisschen = 有点儿', foto: 'das Foto 照片', das: '这', ist: '是', meine: '我的（阴性名词前）', familie: 'die Familie 家人、家庭',
    zeig: 'Zeig mal! = 给我看看', mal: 'Zeig mal! = 给我看看', wer: '谁', mutter: 'die Mutter 妈妈', und: '和；Und? = 那？怎么样？', mein: '我的（阳性、中性名词前）', vater: 'der Vater 爸爸',
    hast: '有（du 用 hast，原形 haben）', du: '你', geschwister: 'die Geschwister 兄弟姐妹（只用复数）', ja: '是、对', einen: '不定冠词（阳性第四格）', bruder: 'der Bruder 兄弟',
    eine: '不定冠词（阴性）', schwester: 'die Schwester 姐妹', mia: '人名（Lena 的妹妹）', sie: '她', sechzehn: '十六', jahre: 'die Jahre 年、岁（das Jahr 的复数）', alt: 'sechzehn Jahre alt = 十六岁；老的、旧的', bisschen: 'ein bisschen = 有点儿', dein: '你的', 'äh': '呃', nein: '不', tom: '人名', wirklich: '真的',
    sagt: '说（er / sie 用 sagt，原形 sagen）', lena: '人名', hat: '有（er / sie 用 hat，原形 haben）', freund: 'der Freund 男朋友；朋友', nur: '只', hallo: '你好、嗨',
    sehr: '很', 'schön': '好看', aber: '但是', der: '定冠词（阳性）', mann: 'der Mann 男人', hier: '这里', er: '他', nett: '人好、和气', was: '什么', studiert: '学（er 用 studiert，原形 studieren）',
    liebe: 'Liebe Grüße = 爱你的（信末问候）', 'grüße': 'Liebe Grüße = 爱你的（信末问候）', mama: 'die Mama 妈妈（口语）',
  },
  cards: [
    { key: 'er', after: 2, kind: 'pron', title: '词尾 -er', points: ['Bruder 的 -er：嘴微微张开，发一个很轻、很短的 a。', 'r 不单独发出来，舌头别卷。'], pairs: ['Bruder', 'Schwester', 'Mutter', 'Vater'], mouths: ['-er', '-er', '-er', '-er'], example: 'Das ist meine Mutter, und das ist mein Vater.' },
    { key: 'haben', after: 3, kind: 'tip', shelf: 'grammar', title: 'haben：habe · hast · hat', points: [['ich 后面用 habe。', 'ich **habe**'], ['du 后面用 hast，没有 b。', '**Hast** du Geschwister?', '你有兄弟姐妹吗？'], ['er / sie 后面用 hat，也没有 b。', 'er **hat**']] },
    { key: 'akk', after: 4, kind: 'grammar', title: '第一格和第四格', points: [['先找“谁有”。这个词用第一格。', '**Ich** habe einen Bruder.', '我有一个兄弟。'], ['再找“有什么”。这个词用第四格，阳性的 ein 变成 einen。', 'Ich habe **einen Bruder**.', '我有一个兄弟。'], ['阴性、中性不变。', 'Ich habe **eine Schwester**.', '我有一个姐妹。'], ['Das ist 后面没有“有什么”，用第一格。', 'Das ist **ein** Freund.', '这是一个朋友。']], table: AKK_9, on: [0, 1, 2],
      drill: [
        { line: 0, de: 'ich habe ein Foto.', zh: '我有张照片。', v: 'ein', no: ['einen', 'eine'], sj: 'Foto', row: 2, col: 2, say: 'ein Foto', hint: 'Foto 是中性名词（das），第四格不变：ein' },
        { line: 4, de: 'ich habe einen Bruder', zh: '我有一个兄弟', v: 'einen', no: ['ein', 'eine'], sj: 'Bruder', row: 0, col: 2, say: 'einen Bruder', hint: 'Bruder 是阳性名词（der），haben 后面变成 einen' },
        { line: 4, de: 'und eine Schwester.', zh: '和一个妹妹。', v: 'eine', no: ['einen', 'ein'], sj: 'Schwester', row: 1, col: 2, say: 'eine Schwester', hint: 'Schwester 是阴性名词（die），第四格不变：eine' },
      ],
      example: 'Ich habe einen Bruder und eine Schwester.' },
    { key: 'bruder', after: 5, kind: 'tip', title: 'Bruder · Schwester', points: ['哥哥、弟弟都叫 Bruder。', '姐姐、妹妹都叫 Schwester。'] },
    { key: 'freund', after: 11, kind: 'tip', title: 'Freund', points: [['说 mein Freund，德国人多半听成“我男朋友”。', '**mein** Freund', '我男朋友'], ['说普通朋友，用 ein Freund。', 'Das ist Tom, **ein** Freund.', '这是 Tom，一个朋友。']] },
  ],
  wordPack: {
    id: 'familie', title: '家人称呼', refs: ['w064', 'w068', 'w069', 'w067'], inText: ['geschwister'],
    // 妈妈、爸爸、兄弟、姐妹是重点词，预习里学；这里只放新的
    groups: [{ title: '父母、兄弟姐妹、祖辈', rule: 'Eltern 是爸爸和妈妈，Geschwister 是兄弟姐妹。两个词都只用复数。' }, { title: '孩子', rule: '复数是 die Söhne、die Töchter、die Kinder。' }],
    items: [[0, 'die Eltern', '父母'], [0, 'die Geschwister', '兄弟姐妹'], [0, 'der Opa', '爷爷、外公'], [0, 'die Oma', '奶奶、外婆'],
      [1, 'der Sohn', '儿子'], [1, 'die Tochter', '女儿'], [1, 'das Kind', '孩子']].map(([g, de, zh]) => ({ g, n: '', de, zh })),
    exercises: [
      { ...match('p2', [['die Eltern', '父母'], ['die Geschwister', '兄弟姐妹'], ['der Opa', '爷爷、外公'], ['die Oma', '奶奶、外婆']]), g: 0 },
      listen('p3', 'Lena', 'die Oma', '听到的是哪个？', ['奶奶、外婆', '爷爷、外公', '父母'], { g: 0 }),
      listen('p1', 'Lena', 'die Tochter', '听到的是哪个？', ['女儿', '儿子', '孩子'], { g: 1 }),
      choice('p6', 'Ich habe ___ Kind.', ['ein', 'einen'], { g: 1 }),
      assemble('p4', '我有一个儿子。', 'Ich habe einen Sohn.', ['ein', 'hat']),
      assemble('p5', '我有一个女儿。', 'Ich habe eine Tochter.', ['einen', 'hast']),
    ],
  },
  exercises: [
    match('x1', [['die Familie', '家人'], ['das Foto', '照片'], ['der Bruder', '兄弟'], ['die Schwester', '姐妹'], ['der Freund', '男朋友、朋友'], ['nur', '只']]),
    choice('x2', 'Ich habe ___ Bruder.', ['einen', 'ein', 'eine']),
    choice('x3', 'Ich habe ___ Schwester.', ['eine', 'einen']),
    choice('x4', 'Lena hat ___ Foto.', ['ein', 'einen']),
    choice('x5', 'Das ist ___ Fehler.', ['ein', 'einen']),
    choice('x6', '___ du Geschwister?', ['Hast', 'Hat', 'Habe']),
    choice('x7', 'Lena ___ eine Schwester.', ['hat', 'hast', 'habe']),
    choice('x8', 'Hast du ___ Freund?', ['einen', 'ein']),
    choice('x13', 'Lena hat einen Bruder. 哪个是第四格？', ['einen Bruder', 'Lena', 'hat'], { hint: '“有什么”用第四格，这里是 einen Bruder' }),
    choice('x14', 'Das ist ___ Kaffee.', ['ein', 'einen'], { hint: 'Das ist 后面用第一格：ein Kaffee' }),
    choice('x15', 'Ich möchte ___ Kaffee.', ['einen', 'ein'], { hint: 'möchte 后面是“要什么”，也用第四格' }),
    choice('x16', 'Ich möchte ___ Apfel.', ['einen', 'eine'], { hint: 'Apfel 是阳性名词（der），第四格用 einen' }),
    choice('x17', 'Ich möchte ___ Saft.', ['einen', 'eine'], { hint: 'Saft 是阳性名词（der），第四格用 einen' }),
    assemble('x18', '她十六岁。', 'Sie ist sechzehn Jahre alt.', ['hat', 'Jahr'], '说年龄用 sein，不用 haben。Jahre 用复数。'),
    assemble('x9', '我有一个兄弟和一个姐妹。', 'Ich habe einen Bruder und eine Schwester.', ['ein', 'hat']),
    assemble('x10', '这是我妈妈。', 'Das ist meine Mutter.', ['mein', 'hat']),
    listen('x11', 'Lena', 'Das ist nur Tom.', '这句话的意思是：', ['那只是 Tom', '那是 Tom 的家人', 'Tom 不在']),
    listen('x12', 'Lena', 'Hast du Geschwister?', '她在问什么？', ['你有兄弟姐妹吗？', '你有男朋友吗？', '你家在哪？']),
  ],
  dictation: [2, 4, 9, 11],
  shadow: [1, 3, 6, 10],
  speak: [
    reply('s1', '说你有一个兄弟。', ['Ja, ich habe einen Bruder.', 'Ich habe einen Bruder.'], ['Lena', 'Hast du Geschwister?']),
    reply('s2', '说这是你妈妈。', ['Das ist meine Mutter.'], ['Lena', 'Wer ist das?']),
    reply('s3', '让她给你看看。', ['Zeig mal!'], ['Lena', 'Lin, ich habe ein Foto.']),
  ],
  reviews: [
    reply('r1', '问：“你有兄弟姐妹吗？”', ['Hast du Geschwister?']),
    reply('r2', '“我有一个姐妹。”', ['Ich habe eine Schwester.']),
    reply('r3', '“那只是 Tom。”', ['Das ist nur Tom.']),
  ],
  reading: {
    // Lena 的妈妈没有单独的声音：按大纲，路人和家长都用“店员”那个声音
    title: 'Lena 的妈妈发来的语音转文字', kind: 'read',
    lines: [
      line('Verk', 'Lena, das Foto ist sehr schön!', 'Lena，照片拍得真好看！'),
      line('Verk', 'Aber wer ist der Mann hier?', '可是这个男的是谁？'),
      line('Verk', 'Er ist ein bisschen alt!', '他有点老！'),
      line('Verk', 'Hast du einen Freund?!', '你有男朋友了？！'),
      line('Verk', 'Ist er nett? Was studiert er?', '他人好吗？他学什么？'),
      line('Verk', 'Liebe Grüße, Mama', '爱你的，妈妈'),
    ],
    newWords: [
      { de: 'der Mann', zh: '男人', forms: ['mann'] },
      { de: 'nett', zh: '人好、和气', forms: ['nett'] },
      { de: 'Liebe Grüße', zh: '爱你的（信末问候）', forms: ['liebe', 'grüße'] },
      { de: 'ein bisschen', zh: '有点儿', forms: ['bisschen'] },
      { de: 'die Mama', zh: '妈妈（口语）', forms: ['mama'] },
    ],
    question: choice('q', 'Lena 该怎么回？', ['Nein, Mama! Das ist nur Tom.', 'Ja, ich habe eine Schwester.', 'Danke, ich möchte einen Kaffee.'], { quote: 3 }),
  },
};

/** 复数：冠词都是 die，动词用 sind；词尾分几类，常带变音。 */
const PLURAL_10 = { head: ['', '单数', '复数'], labels: ['-e，加变音', '-e', '-n', '-n', '-er，加变音', '-er', '-s'],
  rows: [['', 'der Fuß', 'die Füße'], ['', 'der Tag', 'die Tage'], ['', 'die Bremse', 'die Bremsen'], ['', 'die Flasche', 'die Flaschen'], ['', 'das Rad', 'die Räder'], ['', 'das Kind', 'die Kinder'], ['', 'das Auto', 'die Autos']] };
const LESSON_10 = {
  id: 'sl-10', version: 2, unit: 3, n: 10, days: 2,
  title: 'Tom 的旧自行车', cover: '旧自行车', titleDe: 'Mein Fahrrad',
  scene: '晚上，Tom 在宿舍群里发了一条语音。',
  canDo: ['描述一件东西', '说几个什么'],
  canEg: [2, 3], // 完成页：每条“学会了”配第几句课文
  // 独白：说话的是 Tom。跟读读他的原句，复述用“替他说一遍”（retell）
  role: 'Tom', cast: [],
  lines: [
    line('Tom', 'Hallo zusammen! Hier ist Tom.', '大家好！我是 Tom。'),
    line('Tom', 'Ich verkaufe mein Fahrrad.', '我要卖我的自行车。'),
    line('Tom', 'Das Fahrrad ist rot und alt, aber es ist schnell. Sehr schnell!', '车是红的，有点旧，但是很快。特别快！'),
    line('Tom', 'Es hat zwei Räder. Die Räder sind neu!', '它有两个轮子。轮子是新的！'),
    line('Tom', 'Und die Bremsen? Die Bremsen sind ein bisschen kaputt.', '刹车呢？刹车有点坏了。'),
    line('Tom', 'Kein Problem! Ich habe zwei Füße.', '没问题！我有两只脚。'),
    line('Tom', 'Die Füße sind die Bremsen!', '脚就是刹车！'),
    line('Tom', 'Das Fahrrad kostet nur zwanzig Euro. Das ist billig!', '车只要二十欧。很便宜！'),
    line('Tom', 'Wer möchte mein Fahrrad? Lena? Lin?', '谁想要我的自行车？Lena？Lin？'),
  ],
  preview: [
    { de: 'das Fahrrad', zh: '自行车', line: 1, pic: 'fahrrad', pl: 'Fahrräder' },
    { de: 'verkaufen', zh: '卖', line: 1, pic: 'verkaufen' },
    { de: 'schnell', zh: '快的', line: 2, pic: 'schnell' },
    { de: 'das Rad', zh: '轮子', line: 3, pl: 'Räder', pic: 'rad' },
    { de: 'die Bremse', zh: '刹车', line: 4, pl: 'Bremsen', pic: 'bremse' },
    { de: 'ein bisschen', zh: '有点儿', line: 4 },
    { de: 'kaputt', zh: '坏了', line: 4, pic: 'kaputt' },
    { de: 'der Fuß', zh: '脚', line: 5, pl: 'Füße', pic: 'fuss' },
    { de: 'billig', zh: '便宜的', line: 7, pic: 'billig' },
  ],
  listenQuestion: choice('hq', '这辆车怎么样？', ['旧，但是快', '新而且快', '旧而且慢'], { key: 2, from: [2] }),
  listenMore: [
    choice('hq2', '车卖多少钱？', ['20 €', '12 €', '22 €'], { from: [7] }),
    choice('hq3', '车哪里坏了？', ['die Bremsen', 'die Räder', 'die Füße'], { from: [4] }),
  ],
  words: [
    { id: 'w156', de: 'das Fahrrad', zh: '自行车', line: 1, form: 'Fahrrad' },
    { de: 'das Rad', zh: '轮子；自行车（口语）', line: 3, form: 'Räder' },
    { de: 'die Bremse', zh: '刹车', line: 4, form: 'Bremsen' },
    { de: 'ein bisschen', zh: '有点儿', pos: 'adv.', line: 4, form: 'ein bisschen' },
    { id: 'w188', de: 'der Fuß', zh: '脚', line: 5, form: 'Füße' },
    { id: 'w028', de: 'alt', zh: '旧的、老的', line: 2, form: 'alt' },
    { id: 'w222', de: 'schnell', zh: '快的', line: 2, form: 'schnell' },
    { id: 'w272', de: 'kaputt', zh: '坏了', line: 4, form: 'kaputt' },
    { de: 'verkaufen', zh: '卖', pos: 'v.', line: 1, form: 'verkaufe' },
    { id: 'w221', de: 'billig', zh: '便宜的', line: 7, form: 'billig' },
  ],
  phrases: [
    { de: 'Hallo zusammen!', zh: '大家好！' }, { de: 'ein bisschen', zh: '有点儿' },
  ],
  gloss: {
    hallo: '你好', zusammen: 'Hallo zusammen! = 大家好', hier: '这里；Hier ist Tom. = 我是 Tom（电话、语音里）', ist: '是', tom: '人名', ich: '我', verkaufe: '卖（ich 用 verkaufe，原形 verkaufen）',
    mein: '我的', fahrrad: 'das Fahrrad 自行车', das: '这；定冠词（中性）', rot: '红的', und: '和', alt: '旧的、老的', aber: '但是', es: '它（中性）', schnell: '快的', sehr: '很',
    hat: '有（er / es 用 hat，原形 haben）', zwei: '二', 'räder': 'die Räder 轮子（das Rad 的复数）', neu: '新的', habe: '有（ich 用 habe，原形 haben）', wer: '谁', 'möchte': '想要（原形 möchten）', lena: '人名', die: '定冠词（阴性；复数）', 
    bremsen: 'die Bremsen 刹车（die Bremse 的复数）', sind: '是（复数用 sind）', ein: 'ein bisschen = 有点儿', bisschen: 'ein bisschen = 有点儿', kaputt: '坏了', kein: 'Kein Problem! = 没问题', problem: 'Kein Problem! = 没问题',
    'füße': 'die Füße 脚（der Fuß 的复数）', kostet: '价格是（原形 kosten）', nur: '只', zwanzig: '二十', euro: 'der Euro 欧元', billig: '便宜的', geld: 'das Geld 钱', 'für': '给', lin: '人名（你）',
    
    an: 'an alle = 致所有人', alle: '所有人', in: '在……里；in Ordnung = 可以、合规', der: '定冠词', wg: 'die WG 合租公寓', im: '= in dem；im Flur = 在走廊里', flur: 'der Flur 走廊',
    'fahrräder': 'die Fahrräder 自行车（Fahrrad 的复数）', nicht: '不', ordnung: 'in Ordnung = 可以、合规', bitte: '请', keller: 'der Keller 地下室', herr: '先生', becker: '人名（Tom 姓 Becker）', ihr: 'Ihr（大写）= 您的', krause: '人名',
  },
  cards: [
    { key: 'kurz', after: 2, kind: 'pron', title: '长元音和短元音', points: ['长元音：嘴形保持不动，把音拉长。', '短元音：发得短，马上接后面的辅音。', '元音后面只有一个辅音，多半读长：rot、gut、Rad。', '元音后面有两个以上辅音，多半读短：alt、schnell。'], pairs: ['Rad', 'rot', 'gut', 'alt', 'schnell', 'kaputt'], mouths: ['a:', 'o:', 'u:', 'a.', 'e.', 'u.'], example: 'Das Fahrrad ist rot und alt.' },
    { key: 'es', after: 2, kind: 'tip', shelf: 'grammar', title: 'er · sie · es 指东西', points: ['说东西也用 er、sie、es，看名词的性来选。', ['Fahrrad 是中性，用 es。', 'Das Fahrrad ist alt, aber **es** ist schnell.', '这辆自行车很旧，但是很快。'], 'Löffel 是阳性，用 er。Bremse 是阴性，用 sie。'], words: ['der Löffel', 'die Bremse', 'das Fahrrad'] },
    { key: 'plural', after: 6, kind: 'grammar', title: '复数', points: [['名词变成复数，前面都用 die。', '**die** Füße', '脚（der Fuß 的复数）'], ['说的是几个东西，动词用 sind。', 'Die Bremsen **sind** kaputt.', '刹车坏了。'], ['很多阴性名词加 -n：die Bremse，die Bremsen。', 'die Bremse**n**', '刹车'], ['阳性、中性常加 -e 或 -er，a、u 常变成 ä、ü：das Rad，die Räder。', 'die R**ä**d**er**', '轮子']], table: PLURAL_10, on: [0, 2, 3, 4],
      drill: [
        { line: 3, de: 'Es hat zwei Räder', zh: '它有两个轮子', v: 'Räder', no: ['Rad'], sj: 'Räder', row: 4, col: 2, say: 'die Räder', hint: 'Rad 的复数加 -er，a 变成 ä' },
        { line: 4, de: 'Die Bremsen sind ein bisschen kaputt.', zh: '刹车有点坏了。', v: 'Bremsen', no: ['Bremse'], sj: 'Bremsen', row: 2, col: 2, say: 'die Bremsen', hint: 'Bremse 的复数加 -n；复数动词用 sind' },
        { line: 5, de: 'Ich habe zwei Füße.', zh: '我有两只脚。', v: 'Füße', no: ['Fuß'], sj: 'Füße', row: 0, col: 2, say: 'die Füße', hint: 'Fuß 的复数加 -e，u 变成 ü' },
      ],
      example: 'Die Bremsen sind kaputt.' },
    { key: 'rad', after: 8, kind: 'tip', title: '二手自行车', points: ['德国学生常在二手平台和宿舍群里买卖旧自行车。', '二三十欧一辆很常见。'] },
  ],
  wordPack: {
    id: 'farben', title: '颜色和常用形容词', refs: ['w028', 'w218', 'w216', 'w217', 'w222', 'w223', 'w220', 'w221', 'w219', 'w272'], inText: ['rot', 'alt', 'schnell', 'billig', 'kaputt'],
    // 四组，一组 4 个，反义词放一起
    groups: [{ title: '颜色' }, { title: '黑和白，旧和新' }, { title: '大和小，贵和便宜' }, { title: '快和慢，好看，坏了' }],
    items: [[0, 'rot', '红'], [0, 'blau', '蓝'], [0, 'gelb', '黄'], [0, 'grün', '绿'],
      [1, 'schwarz', '黑'], [1, 'weiß', '白'], [1, 'alt', '旧的、老的'], [1, 'neu', '新的'],
      [2, 'groß', '大的'], [2, 'klein', '小的'], [2, 'teuer', '贵的'], [2, 'billig', '便宜的'],
      [3, 'schnell', '快的'], [3, 'langsam', '慢的'], [3, 'schön', '好看的'], [3, 'kaputt', '坏了']].map(([g, de, zh]) => ({ g, n: '', de, zh })),
    exercises: [
      { ...match('p1', [['rot', '红'], ['blau', '蓝'], ['gelb', '黄'], ['grün', '绿']]), g: 0 },
      listen('p2', 'Lena', 'grün', '听到的是哪个颜色？', ['绿', '蓝', '黄'], { g: 0 }),
      { ...match('p7', [['schwarz', '黑'], ['weiß', '白'], ['alt', '旧的'], ['neu', '新的']]), g: 1 },
      { ...match('p3', [['groß', '大的'], ['klein', '小的'], ['teuer', '贵的'], ['billig', '便宜的']]), g: 2 },
      { ...match('p8', [['schnell', '快的'], ['langsam', '慢的'], ['schön', '好看的'], ['kaputt', '坏了']]), g: 3 },
      choice('p4', 'Das Fahrrad ist nicht neu. Es ist ___.', ['alt', 'klein', 'teuer']),
      assemble('p5', '杯子很小。', 'Die Tasse ist klein.', ['groß', 'sind']),
      choice('p6', 'Das Brot ist nicht billig. Es ist ___.', ['teuer', 'schnell', 'rot']),
    ],
  },
  exercises: [
    match('x1', [['das Fahrrad', '自行车'], ['der Fuß', '脚'], ['die Bremse', '刹车'], ['ein bisschen', '有点儿'], ['schnell', '快的'], ['billig', '便宜的']]),
    choice('x2', 'Das Fahrrad hat zwei ___.', ['Räder', 'Rad']),
    choice('x3', 'Die ___ sind kaputt.', ['Bremsen', 'Bremse']),
    choice('x4', 'Hier stehen zwanzig ___.', ['Flaschen', 'Flasche']),
    choice('x5', 'Die Bremsen ___ kaputt.', ['sind', 'ist']),
    choice('x6', 'Das Fahrrad ist alt, aber ___ ist schnell.', ['es', 'er', 'sie']),
    choice('x7', 'Die Brezel? ___ ist sehr gut.', ['Sie', 'Er', 'Es'], { hint: 'Brezel 是阴性名词，用 sie' }),
    choice('x13', 'Die Eltern ___ nicht da.', ['sind', 'ist'], { hint: 'Eltern 只用复数，动词用 sind' }),
    choice('x8', 'Das Fahrrad ist nicht teuer. Es ist ___.', ['billig', 'alt', 'schnell']),
    assemble('x9', '这辆自行车很旧，但是很快。', 'Das Fahrrad ist alt, aber es ist schnell.', ['sind', 'er'], 'aber 不算在内，从 es 开始数，动词 ist 在第二位。'),
    assemble('x10', '刹车有点坏了。', 'Die Bremsen sind ein bisschen kaputt.', ['ist', 'Bremse']),
    listen('x11', 'Tom', 'Das Fahrrad kostet nur zwanzig Euro.', '车多少钱？', ['20 €', '12 €', '200 €']),
    listen('x12', 'Tom', 'Die Füße sind die Bremsen.', '这句话的意思是：', ['用脚刹车', '脚坏了', '刹车是新的']),
  ],
  dictation: [1, 3, 5, 7],
  shadow: [2, 3, 6, 8],
  retell: [1, 2, 3, 4, 6, 7],
  speak: [
    reply('s1', '说它旧，但是快。', ['Nein, es ist alt, aber es ist schnell.', 'Es ist alt, aber es ist schnell.', 'Nein, es ist alt, aber schnell.'], ['Lena', 'Ist das Fahrrad neu?']),
    reply('s2', '说不贵，很便宜。', ['Nein, das ist billig.', 'Das ist billig.', 'Nein, es ist billig.'], ['Tom', 'Zwanzig Euro! Ist das teuer?']),
    reply('s3', '说这不是你的车。', ['Nein, das ist nicht mein Fahrrad.', 'Das ist nicht mein Fahrrad.'], ['Krause', 'Ist das Ihr Fahrrad?']),
  ],
  reviews: [
    reply('r1', '“刹车坏了。”', ['Die Bremsen sind kaputt.']),
    reply('r2', '“这辆自行车很便宜。”', ['Das Fahrrad ist billig.']),
    reply('r3', '说自行车：“它有两个轮子。”', ['Es hat zwei Räder.']),
  ],
  reading: {
    title: 'Herr Krause 贴在走廊的通知', kind: 'read',
    lines: [
      line('Krause', 'An alle in der WG:', '致合租公寓全体：'),
      line('Krause', 'Im Flur sind 5 Fahrräder.', '走廊里有 5 辆自行车。', 'Im Flur sind fünf Fahrräder.'),
      line('Krause', 'Das ist nicht in Ordnung!', '这不合规矩！'),
      line('Krause', 'Der Keller ist für Fahrräder!', '地下室才是放自行车的！'),
      line('Krause', 'Ein Fahrrad ist rot und sehr alt. Die Bremsen sind kaputt.', '有一辆是红的，很旧。刹车是坏的。'),
      line('Krause', 'Herr Becker, das ist Ihr Fahrrad!', 'Becker 先生，这是您的自行车！'),
      line('Krause', 'Krause', 'Krause'),
    ],
    newWords: [
      { de: 'der Flur', zh: '走廊', forms: ['flur'] },
      { de: 'der Keller', zh: '地下室', forms: ['keller'] },
      { de: 'die Fahrräder', zh: '自行车（Fahrrad 的复数）', forms: ['fahrräder'] },
    ],
    question: choice('q', '那辆红色的旧车是谁的？', ['Tom', 'Lin', 'Lena'], { quote: 5 }),
  },
};


/* ================= 第 4 单元 · 日常作息（第 11–15 课，2026-12-24 由 3 课重写成 5 课，见 lab/drafts/unit-4-rework.md） ================= */
// 新加的两课用新 id（sl-11a 是第 11 课，sl-12a 是第 14 课），原来三课的 id 不动，学过的进度还在。

/** 时间前面用哪个介词：看时间有多长。 */
const ZEIT_11A = { head: ['', '例子'], labels: ['钟点', '哪一天', '时段', '月份', '起止'],
  rows: [['', 'um neun Uhr'], ['', 'am Montag'], ['', 'am Abend'], ['', 'im Mai'], ['', 'von zwei bis drei']] };
const LESSON_11A = {
  id: 'sl-11a', version: 1, unit: 4, n: 11, days: 2,
  title: '看日历', titleDe: 'Wann spülst du?',
  scene: '星期四晚上，厨房。墙上挂着日历，Lena 拿着笔往上写。',
  canDo: ['说星期几、几点、几月', '约时间：问什么时候有空'],
  canEg: [2, 4],
  role: 'Lin', cast: ['Lena', 'Tom'],
  lines: [
    line('Lena', 'Lin, am Montag habe ich Prüfung!', 'Lin，我星期一有考试！'),
    line('Lin', 'Am Montag? Wann?', '星期一？几点？'),
    line('Lena', 'Um neun Uhr. Am Abend habe ich Zeit!', '九点。晚上我就有空了！'),
    line('Lin', 'Schön! Und meine Familie kommt im Mai.', '真好！还有，我家人五月来。'),
    line('Lena', 'Ah, im Mai! Und du, Tom? Wann spülst du?', '啊，五月！那你呢，Tom？你什么时候洗碗？'),
    line('Lena', 'Am Freitag?', '星期五？'),
    line('Tom', 'Nein, am Freitag koche ich.', '不行，星期五我做饭。'),
    line('Lin', 'Am Samstag?', '星期六？'),
    line('Tom', 'Am Samstag lerne ich. Von zwei bis drei!', '星期六我学习。两点到三点！'),
    line('Lena', 'Und am Sonntag?', '那星期天呢？'),
    line('Tom', 'Nein. Im Mai!', '不行。五月吧！'),
    line('Lena', 'Im Mai?! Tom! Du spülst heute. Um acht Uhr!', '五月？！Tom！你今天就洗。八点！'),
    line('Tom', 'Na gut.', '好吧。'),
  ],
  preview: [
    { de: 'der Montag', zh: '星期一', line: 0, pl: 'Montage' },
    { de: 'die Prüfung', zh: '考试', line: 0, pic: 'pruefung', pl: 'Prüfungen' },
    { de: 'wann', zh: '什么时候', line: 1 },
    { de: 'die Uhr', zh: '……点；钟', line: 2, pic: 'uhr', pl: 'Uhren' },
    { de: 'der Abend', zh: '晚上', line: 2, pl: 'Abende' },
    { de: 'die Zeit', zh: '时间', line: 2, pic: 'zeit' },
    { de: 'der Mai', zh: '五月', line: 3, pic: 'mai' },
    { de: 'spülen', zh: '洗碗', line: 4, pic: 'spuelen' },
  ],
  listenQuestion: choice('hq', 'Lena 星期一有什么事？', ['考试', '做饭', '洗碗'], { key: 1, from: [0] }),
  listenMore: [
    choice('hq2', 'Lena 几点考试？', ['um neun Uhr', 'um acht Uhr', 'um elf Uhr'], { from: [2] }),
    choice('hq3', 'Lin 的家人什么时候来？', ['im Mai', 'am Montag', 'am Sonntag'], { from: [3] }),
    choice('hq4', 'Tom 最后哪天洗碗？', ['heute', 'am Sonntag', 'im Mai'], { from: [10, 11, 12] }),
  ],
  words: [
    { id: 'w050', de: 'der Montag', zh: '星期一', line: 0, form: 'Montag' },
    { id: 'w339', de: 'die Prüfung', zh: '考试', line: 0, form: 'Prüfung' },
    { id: 'w237', de: 'wann', zh: '什么时候', pos: 'adv.', line: 1, form: 'Wann' },
    { id: 'w043', de: 'die Uhr', zh: '……点；钟', line: 2, form: 'Uhr' },
    { id: 'w212', de: 'der Abend', zh: '晚上', line: 2, form: 'Abend' },
    { id: 'w044', de: 'die Zeit', zh: '时间', line: 2, form: 'Zeit' },
    { id: 'w309', de: 'der Mai', zh: '五月', line: 3, form: 'Mai' },
    { de: 'spülen', zh: '洗碗', pos: 'v.', line: 4, form: 'spülst' },
  ],
  phrases: [
    { de: 'Um acht Uhr!', zh: '八点！' }, { de: 'am Montag', zh: '在星期一' }, { de: 'im Mai', zh: '在五月' }, { de: 'in der Nacht', zh: '在夜里' },
  ],
  gloss: {
    lin: '你的名字', am: '= an dem；am Montag = 在星期一，am Abend = 在晚上', montag: 'der Montag 星期一', habe: '有（ich 用 habe，原形 haben）', ich: '我', 'prüfung': 'die Prüfung 考试', wann: '什么时候',
    um: '在……点；um neun Uhr = 九点', neun: '九', uhr: '……点；die Uhr 钟', abend: 'der Abend 晚上', zeit: 'die Zeit 时间；Ich habe Zeit. = 我有空', 'schön': '真好', und: '和；Und du? = 那你呢？', meine: '我的（阴性名词前）', familie: 'die Familie 家人',
    kommt: '来（原形 kommen）', im: '= in dem；im Mai = 在五月，im Büro = 在办公室', mai: 'der Mai 五月', ah: '啊', du: '你', tom: '人名', 'spülst': '洗碗（du 用 spülst，原形 spülen）', freitag: 'der Freitag 星期五', nein: '不',
    koche: '做饭（ich 用 koche，原形 kochen）', samstag: 'der Samstag 星期六', lerne: '学习（ich 用 lerne，原形 lernen）', von: 'von … bis = 从……到……', zwei: '二', bis: 'von … bis = 从……到……', drei: '三', sonntag: 'der Sonntag 星期天',
    heute: '今天', acht: '八', na: 'Na gut. = 好吧', gut: 'Na gut. = 好吧',
    das: '定冠词（中性）', 'büro': 'das Büro 办公室', mittwoch: 'der Mittwoch 星期三', auch: '也', wochenende: 'das Wochenende 周末', ist: '是', zu: '关着的', urlaub: 'der Urlaub 假期', krause: '管理员的姓',
  },
  cards: [
    { key: 'wann', after: 8, kind: 'grammar', title: '时间前面：um · am · im', points: [['说几点，用 um。', '**um** neun Uhr', '九点'], ['说哪一天，用 am。一天里的一段也用 am。', '**am** Montag, **am** Abend', '星期一，晚上'], ['说哪个月，用 im。', '**im** Mai', '五月'], ['从几点到几点，用 von … bis。', '**von** zwei **bis** drei', '两点到三点']], table: ZEIT_11A, on: [0, 1, 2, 3],
      drill: [
        { line: 2, de: 'Um neun Uhr.', zh: '九点。', v: 'Um', no: ['Am', 'Im'], sj: 'Uhr', row: 0, say: 'um neun Uhr', hint: 'neun Uhr 是一个钟点，用 um' },
        { line: 0, de: 'Lin, am Montag habe ich Prüfung!', zh: '我星期一有考试！', v: 'am', no: ['um', 'im'], sj: 'Montag', row: 1, say: 'am Montag', hint: 'Montag 是一天，用 am' },
        { line: 2, de: 'Am Abend habe ich Zeit!', zh: '晚上我有空！', v: 'Am', no: ['Um', 'Im'], sj: 'Abend', row: 2, say: 'am Abend', hint: 'Abend 是一天里的一段，用 am' },
        { line: 3, de: 'Und meine Familie kommt im Mai.', zh: '还有，我家人五月来。', v: 'im', no: ['am', 'um'], sj: 'Mai', row: 3, say: 'im Mai', hint: 'Mai 是一个月，用 im' },
      ],
      example: 'Am Montag um neun Uhr habe ich Prüfung.' },
    { key: 'lang', after: 9, kind: 'tip', shelf: 'grammar', title: '看时间有多长', points: ['um 后面是一个点，am 后面是一天或者半天，im 后面是一个月。', '拿不准，就想日历：一格是一天，用 am；一整页是一个月，用 im。', ['夜里要单独记。', '**in der** Nacht', '夜里']] },
    { key: 'amim', after: 10, kind: 'tip', shelf: 'grammar', title: 'am 和 im 是两个词合成的', points: ['am 是 an dem，im 是 in dem。平时都写成一个词。', ['in 说在什么里面。地方用它，月份也用它。', '**im** Kühlschrank, **im** Mai', '在冰箱里，在五月'], ['另外两个见过的：aus 说从哪来，für 说给谁。', '**aus** Köln, **für** Lin', '从科隆来，给 Lin']] },
    { key: 'heute', after: 11, kind: 'tip', shelf: 'grammar', title: 'heute 和 morgen 前面不加', points: [['heute 和 morgen 前面什么都不加。', 'Du spülst **heute**.', '你今天洗碗。'], ['“今天晚上”也不加 am。', '**Heute Abend** habe ich Zeit.', '今天晚上我有空。']] },
    { key: 'tag', after: 5, kind: 'pron', title: '词尾的 g', points: ['Tag 的 g 在词尾，读 k，喉咙不振动。', '复数 Tage 后面多了 e，g 不在词尾了，喉咙要振动。'], pairs: ['der Tag', 'die Tage', 'der Montag', 'der Freitag'], example: 'Am Freitag koche ich.' },
  ],
  wordPack: {
    id: 'woche', title: '星期和一天的时段', refs: [], inText: ['montag', 'freitag', 'samstag', 'sonntag', 'abend'],
    groups: [
      { title: '星期一到星期四', rule: 'Mittwoch 是 Mitte 加 Woche，一周的中间。别的都以 -tag 结尾，Tag 是“天”。' },
      { title: '星期五到星期天', rule: 'Sonntag 里的 Sonn- 是 Sonne，太阳。' },
      { title: '中午，上午，下午', rule: 'Mittag 是一天的中间，中午。vor 是“在……之前”，中午之前就是上午。nach 是“在……之后”，中午之后就是下午。' },
      { title: '早上，晚上，夜里', rule: '只有 Nacht 用 die，所以说 in der Nacht。' },
    ],
    items: [[0, 'der Montag', '星期一'], [0, 'der Dienstag', '星期二'], [0, 'der Mittwoch', '星期三'], [0, 'der Donnerstag', '星期四'],
      [1, 'der Freitag', '星期五'], [1, 'der Samstag', '星期六'], [1, 'der Sonntag', '星期天'],
      [2, 'der Mittag', '中午'], [2, 'der Vormittag', '上午'], [2, 'der Nachmittag', '下午'],
      [3, 'der Morgen', '早上'], [3, 'der Abend', '晚上'], [3, 'die Nacht', '夜里']].map(([g, de, zh]) => ({ g, n: '', de, zh })),
    exercises: [
      { ...match('p1', [['der Montag', '星期一'], ['der Dienstag', '星期二'], ['der Mittwoch', '星期三'], ['der Donnerstag', '星期四']]), g: 0 },
      listen('p2', 'Lena', 'der Donnerstag', '听到的是哪天？', ['星期四', '星期二', '星期三'], { g: 0 }),
      listen('p3', 'Lena', 'der Samstag', '听到的是哪天？', ['星期六', '星期天', '星期五'], { g: 1 }),
      choice('p4', '哪个是“上午”？', ['der Vormittag', 'der Nachmittag', 'der Mittag'], { g: 2, hint: 'vor 是“在……之前”，中午之前就是上午' }),
      listen('p5', 'Lena', 'der Nachmittag', '听到的是哪个？', ['下午', '上午', '中午'], { g: 2 }),
      { ...match('p6', [['der Morgen', '早上'], ['der Mittag', '中午'], ['der Abend', '晚上'], ['die Nacht', '夜里']]), g: 3 },
    ],
  },
  exercises: [
    match('x1', [['wann', '什么时候'], ['die Prüfung', '考试'], ['die Uhr', '钟'], ['der Abend', '晚上'], ['spülen', '洗碗']]),
    choice('x2', '___ neun Uhr habe ich Prüfung.', ['Um', 'Am', 'Im'], { hint: '钟点前面用 um' }),
    choice('x3', '___ Freitag koche ich.', ['Am', 'Um', 'Im'], { hint: 'Freitag 是一天，用 am' }),
    choice('x4', 'Meine Familie kommt ___ Mai.', ['im', 'am', 'um'], { hint: 'Mai 是一个月，用 im' }),
    choice('x5', '___ Nachmittag habe ich Zeit.', ['Am', 'Im', 'Um'], { hint: 'Nachmittag 是一天里的一段，用 am' }),
    choice('x6', 'Ich lerne ___ zwei bis drei.', ['von', 'um', 'am'], { hint: '从几点到几点，用 von … bis' }),
    choice('x7', '“今天你洗碗。”', ['Heute spülst du.', 'Am heute spülst du.'], { hint: 'heute 前面什么都不加' }),
    assemble('x8', '星期五我做饭。', 'Am Freitag koche ich.', ['um', 'kochst'], 'Am Freitag 放第一，动词 koche 放第二。'),
    assemble('x9', '你什么时候洗碗？', 'Wann spülst du?', ['wo', 'spülen'], '疑问词第一，动词第二。'),
    listen('x10', 'Lena', 'Am Mittwoch um elf Uhr.', '什么时候？', ['星期三 11 点', '星期一 11 点', '星期三 12 点']),
    listen('x11', 'Krause', 'Von acht bis zwölf Uhr.', '几点到几点？', ['8 点到 12 点', '8 点到 11 点', '8 点到 2 点']),
    assemble('x12', '今天晚上我有空。', 'Heute Abend habe ich Zeit.', ['am', 'hast'], '“今天晚上”是 Heute Abend，前面不加 am。'),
  ],
  dictation: [1, 3, 6, 8],
  shadow: [1, 3, 7],
  speak: [
    reply('s1', '说星期五晚上。', ['Am Freitag. Am Abend.', 'Am Freitag, am Abend.', 'Am Abend.', 'Am Freitag.', 'Am Freitag habe ich Zeit.'], ['Lena', 'Lin, wann hast du Zeit?']),
    reply('s2', '说你家人五月来。', ['Meine Familie kommt im Mai.', 'Im Mai.'], ['Tom', 'Wann kommt deine Familie?']),
    reply('s3', '问 Tom 什么时候做饭。', ['Wann kochst du?', 'Tom, wann kochst du?']),
  ],
  reviews: [
    reply('r1', '“星期一我有考试。”', ['Am Montag habe ich Prüfung.', 'Ich habe am Montag Prüfung.']),
    reply('r2', '“我家人五月来。”', ['Meine Familie kommt im Mai.', 'Im Mai kommt meine Familie.']),
    reply('r3', '“你什么时候有空？”', ['Wann hast du Zeit?']),
  ],
  reading: {
    title: 'Herr Krause 办公室门上的牌子', kind: 'read',
    lines: [
      line('Krause', 'Das Büro: Montag bis Freitag, von 8 bis 12 Uhr.', '办公室：星期一到星期五，8 点到 12 点。', 'Das Büro: Montag bis Freitag, von acht bis zwölf Uhr.'),
      line('Krause', 'Am Mittwoch auch von 14 bis 16 Uhr.', '星期三 14 点到 16 点也在。', 'Am Mittwoch auch von vierzehn bis sechzehn Uhr.'),
      line('Krause', 'Am Wochenende ist das Büro zu.', '周末办公室关门。'),
      line('Krause', 'Im Mai habe ich Urlaub!', '五月我休假！'),
      line('Krause', 'Krause', 'Krause'),
    ],
    newWords: [
      { de: 'das Wochenende', zh: '周末', forms: ['wochenende'] },
      { de: 'zu', zh: '关着的', forms: ['zu'] },
      { de: 'der Urlaub', zh: '假期', forms: ['urlaub'] },
      { de: 'der Mittwoch', zh: '星期三', forms: ['mittwoch'] },
    ],
    question: choice('q', 'Um fünfzehn Uhr ist Herr Krause ___ im Büro.', ['am Mittwoch', 'am Freitag', 'am Samstag'], { quote: 1 }),
  },
};

/** 动词第二位：前面几课见过的语序收成一张表。第一位可以放人、时间、地点、宾语、疑问词。 */
const POS2_11 = { head: ['第一位', '动词', '其余'],
  rows: [['Der Bus', 'kommt', 'um Viertel vor neun.'], ['Um neun Uhr', 'habe', 'ich Prüfung.'], ['Heute', 'haben', 'wir Zeit.'], ['Hier', 'ist', 'dein Schlüssel.'], ['Das', 'sagst', 'du immer!'], ['Wo', 'ist', 'mein Schlüssel?']] };
const LESSON_11 = {
  id: 'sl-11', version: 2, unit: 4, n: 12, days: 2,
  title: '几点了', titleDe: 'Wie spät ist es?',
  scene: '星期六早上，厨房。Tom 穿着睡衣慢慢吃早饭，Lin 在泡咖啡。',
  canDo: ['问时间、说现在几点', '说几点做什么'],
  canEg: [1, 2], // 完成页：每条“学会了”配第几句课文
  role: 'Lin', cast: ['Lena', 'Tom'],
  lines: [
    line('Lena', 'Tom! Wie spät ist es?', 'Tom！几点了？'),
    line('Tom', 'Es ist halb neun.', '八点半。'),
    line('Lena', 'Halb neun? Um neun Uhr habe ich Prüfung!', '八点半？我九点有考试！'),
    line('Lin', 'Der Bus kommt um Viertel vor neun.', '公交八点四十五来。'),
    line('Lena', 'Nur noch fünfzehn Minuten! Wo ist mein Schlüssel?', '只剩十五分钟了！我的钥匙呢？'),
    line('Lin', 'Hier ist dein Schlüssel.', '你的钥匙在这儿。'),
    line('Lena', 'Danke! Und mein Handy?', '谢谢！那我的手机呢？'),
    line('Lin', 'Da ist dein Handy.', '你的手机在那儿。'),
    line('Lena', 'Danke! Ich habe keine Zeit. Tschüss!', '谢谢！我没时间了。拜拜！'),
    line('Tom', 'Moment mal, Lena! Heute ist Samstag.', '等一下，Lena！今天是星期六。'),
    line('Lena', 'Samstag? Ach so. Die Prüfung ist am Montag.', '星期六？哦。考试是星期一。'),
    line('Tom', 'Richtig. Heute haben wir Zeit.', '对。今天我们有的是时间。'),
    line('Lena', 'Puh! Ist noch Kaffee da?', '呼！还有咖啡吗？'),
  ],
  preview: [
    { de: 'Wie spät ist es?', zh: '几点了？', line: 0, pic: 'uhr' },
    { de: 'spät', zh: '晚的', line: 0 },
    { de: 'halb', zh: '半（halb neun = 八点半）', line: 1, pic: 'halb' },
    { de: 'das Viertel', zh: '四分之一；一刻钟', line: 3, pic: 'viertel' },
    { de: 'vor', zh: '在……之前', line: 3 },
    { de: 'noch', zh: '还', line: 4 },
    { de: 'die Minute', zh: '分钟', line: 4, pic: 'minute', pl: 'Minuten' },
    { de: 'das Handy', zh: '手机', line: 6, pic: 'handy', pl: 'Handys' },
  ],
  listenQuestion: choice('hq', '现在几点？', ['八点半', '九点半', '九点'], { key: 2, from: [1] }),
  listenMore: [
    choice('hq2', '公交几点来？', ['8:45', '9:15', '8:30'], { from: [3] }),
    choice('hq3', '今天星期几？', ['Samstag', 'Montag', 'Sonntag'], { from: [9, 10] }),
  ],
  words: [
    { id: 'w319', de: 'spät', zh: '晚的', pos: 'adj.', line: 0, form: 'spät' },
    { id: 'w417', de: 'halb', zh: '半', pos: 'adj.', line: 1, form: 'halb' },
    { de: 'das Viertel', zh: '四分之一；一刻钟', line: 3, form: 'Viertel' },
    { de: 'vor', zh: '在……之前', pos: 'prep.', line: 3, form: 'vor' },
    { id: 'w429', de: 'noch', zh: '还', pos: 'adv.', line: 12, form: 'noch' },
    { id: 'w046', de: 'die Minute', zh: '分钟', line: 4, form: 'Minuten' },
    { id: 'w181', de: 'das Handy', zh: '手机', line: 6, form: 'Handy' },
    { de: 'der Samstag', zh: '星期六', line: 9, form: 'Samstag' },
  ],
  phrases: [
    { de: 'Wie spät ist es?', zh: '几点了？' }, { de: 'Ich habe keine Zeit.', zh: '我没时间。' }, { de: 'Moment mal!', zh: '等一下！' },
  ],
  gloss: {
    tom: '人名', wie: '怎么；Wie spät ist es? = 几点了', 'spät': '晚的；Wie spät ist es? = 几点了', ist: '是', es: '它；Es ist … = 现在是……（说时间）',
    halb: '半；halb neun = 八点半', neun: '九', um: '在……点；um neun Uhr = 九点', uhr: '……点；die Uhr 钟', habe: '有（ich 用 habe，原形 haben）', ich: '我', 'prüfung': 'die Prüfung 考试',
    der: '定冠词（阳性）', bus: 'der Bus 公交车', kommt: '来（原形 kommen）', viertel: 'das Viertel 一刻钟；Viertel vor neun = 8:45', vor: '在……之前', nur: '只；nur noch = 只剩', noch: '还；nur noch = 只剩', 'fünfzehn': '十五', minuten: 'die Minuten 分钟（die Minute 的复数）',
    wo: '在哪', mein: '我的', 'schlüssel': 'der Schlüssel 钥匙', hier: '这里', dein: '你的', danke: '谢谢', und: '和；Und …? = 那……呢？', handy: 'das Handy 手机', da: '那儿；Ist noch Kaffee da? = 还有咖啡吗？',
    keine: '没有（阴性名词前）；keine Zeit = 没时间', zeit: 'die Zeit 时间', 'tschüss': '拜拜', moment: 'Moment mal! = 等一下', mal: 'Moment mal! = 等一下', lena: '人名',
    heute: '今天', samstag: 'der Samstag 星期六', ach: 'Ach so = 哦、原来如此', so: 'Ach so = 哦、原来如此', die: '定冠词（阴性）', am: 'am Montag = 在星期一', montag: 'der Montag 星期一',
    richtig: '对', haben: '有', wir: '我们', puh: '呼（松一口气）', kaffee: 'der Kaffee 咖啡',
    mensa: 'die Mensa 学生食堂', bibliothek: 'die Bibliothek 图书馆', kino: 'das Kino 电影院',
  },
  cards: [
    { key: 'halb', after: 1, kind: 'tip', shelf: 'grammar', title: 'halb neun', points: [['halb 是“一半”。halb neun 是正往九点走，走了一半，所以是 8:30。', 'Es ist **halb neun**.', '现在八点半。'], ['看后面那个数：halb zehn 是 9:30。', 'Es ist **halb zehn**.', '现在九点半。']] },
    { key: 'esist', after: 2, kind: 'tip', shelf: 'grammar', title: '什么时候要加 um', points: [['说现在几点，不加 um。', '**Es ist** halb neun.', '现在八点半。'], ['说几点做什么，加 um。', '**Um** neun Uhr habe ich Prüfung.', '我九点有考试。']] },
    { key: 'vornach', after: 3, kind: 'tip', shelf: 'grammar', title: 'vor 和 nach', points: ['Viertel 是四分之一。一小时的四分之一，是 15 分钟。', ['vor 是“在……之前”。九点之前 15 分钟，8:45。', 'Viertel **vor** neun', '八点四十五'], ['nach 是“在……之后”。九点之后 15 分钟，9:15。', 'Viertel **nach** neun', '九点一刻'], 'Vormittag、Nachmittag 里的 vor 和 nach，也是这个意思。'] },
    { key: 'v', after: 4, kind: 'pron', title: 'v 读 f', points: ['vier 的 v 和 f 读法一样，大多数德语词都是这样。', '上牙轻轻碰下唇，只送气，喉咙不振动。'], pairs: ['vier', 'Viertel', 'vor', 'Vater'], mouths: ['V', 'V', 'V', 'V'], example: 'Der Bus kommt um Viertel vor neun.' },
    { key: 'zeit', after: 11, kind: 'grammar', title: '动词在第二位', points: ['第一位可以放人、时间、地点，也可以放疑问词。动词总在第二位。', ['第二位不是第二个词。Um neun Uhr 有三个词，合起来只占一位。', 'Um neun Uhr **habe** ich Prüfung.', '我九点有考试。'], ['第一位放了别的，ich、wir 就挪到动词后面。', 'Heute **haben** wir Zeit.', '今天我们有时间。'], ['问“是不是”，动词放最前面。', '**Ist** noch Kaffee da?', '还有咖啡吗？']], table: POS2_11, on: [0, 1, 2, 3],
      drill: [
        { line: 2, de: 'Um neun Uhr habe ich Prüfung!', zh: '我九点有考试！', v: 'habe', no: ['ich', 'hat'], sj: 'ich', row: 1, col: 1, say: 'Um neun Uhr habe', hint: 'Um neun Uhr 在第一位，动词 habe 在第二位，ich 放在动词后面' },
        { line: 11, de: 'Heute haben wir Zeit.', zh: '今天我们有时间。', v: 'haben', no: ['wir', 'habt'], sj: 'wir', row: 2, col: 1, say: 'Heute haben', hint: 'Heute 在第一位，动词 haben 在第二位，wir 放在动词后面' },
        { line: 5, de: 'Hier ist dein Schlüssel.', zh: '你的钥匙在这儿。', v: 'ist', no: ['dein', 'sind'], sj: 'Hier', row: 3, col: 1, say: 'Hier ist', hint: 'Hier 在第一位，动词 ist 在第二位' },
        { line: 3, de: 'Der Bus kommt um Viertel vor neun.', zh: '公交八点四十五来。', v: 'kommt', no: ['um', 'kommst'], sj: 'Bus', row: 0, col: 1, say: 'Der Bus kommt', hint: 'Der Bus 在第一位，动词 kommt 在第二位' },
      ],
      example: 'Um acht Uhr vierzig kommt der Bus.' },
  ],
  wordPack: {
    id: 'uhrzeit', title: '钟点', refs: [], inText: ['viertel', 'halb'],
    groups: [{ title: '先说几点，再说几分', rule: '车站、通知上多半说 acht Uhr zwanzig。平时说话多用 vor 和 nach。' }, { title: '一刻和半点' }],
    items: [[0, 'acht Uhr', '8:00'], [0, 'fünf nach acht', '8:05'], [0, 'acht Uhr zwanzig', '8:20'], [0, 'zehn vor neun', '8:50'],
      [1, 'Viertel nach acht', '8:15'], [1, 'halb neun', '8:30'], [1, 'Viertel vor neun', '8:45']].map(([g, de, zh]) => ({ g, n: '', de, zh })),
    exercises: [
      { ...match('p1', [['acht Uhr', '8:00'], ['fünf nach acht', '8:05'], ['acht Uhr zwanzig', '8:20'], ['zehn vor neun', '8:50']]), g: 0 },
      listen('p2', 'Lena', 'zehn vor neun', '几点？', ['8:50', '9:10', '8:10'], { g: 0 }),
      listen('p3', 'Lena', 'halb neun', '几点？', ['8:30', '9:30', '8:15'], { g: 1 }),
      choice('p4', '8:45 怎么说？', ['Viertel vor neun', 'Viertel nach neun', 'Viertel vor acht'], { g: 1, hint: '九点之前 15 分钟：Viertel vor neun' }),
    ],
  },
  exercises: [
    match('x1', [['halb', '半'], ['die Minute', '分钟'], ['das Handy', '手机'], ['noch', '还'], ['spät', '晚的']]),
    choice('x4', '8:30 怎么说？', ['halb neun', 'halb acht', 'neun Uhr']),
    listen('x12', 'Tom', 'Es ist halb zehn.', '几点？', ['9:30', '10:30', '9:00']),
    listen('x11', 'Tom', 'Es ist zehn nach acht.', '几点？', ['8:10', '7:50', '10:08']),
    choice('x14', '___ halb neun kommt der Bus.', ['Um', 'Es ist'], { hint: '说几点做什么，加 um' }),
    choice('x15', '“现在八点半。”', ['Es ist halb neun.', 'Um halb neun.'], { hint: '说现在几点，不加 um' }),
    choice('x3', 'Heute ___ wir Zeit.', ['haben', 'habt', 'hat']),
    choice('x2', 'Um neun Uhr ___.', ['habe ich Prüfung', 'ich habe Prüfung'], { hint: 'Um neun Uhr 占了第一位，动词 habe 放第二' }),
    assemble('x8', '我九点有考试。', 'Um neun Uhr habe ich Prüfung.', ['hat', 'am'], 'Um neun Uhr 放第一，动词 habe 放第二。'),
    assemble('x9', '今天我们有时间。', 'Heute haben wir Zeit.', ['habt', 'ist'], 'heute 放第一，动词放第二，wir 放后面。'),
    assemble('x10', '还有咖啡吗？', 'Ist noch Kaffee da?', ['hat', 'hier'], '问“有没有”，动词 ist 放最前面。'),
    listen('x13', 'Lena', 'Ich habe keine Zeit.', '这句话的意思是：', ['我没时间', '我没有手机', '我不考试']),
  ],
  dictation: [1, 2, 9, 11],
  shadow: [3, 5, 7],
  speak: [
    reply('s1', '现在八点半。', ['Es ist halb neun.', 'Halb neun.'], ['Lena', 'Wie spät ist es?']),
    reply('s2', '公交八点四十五来。', ['Um Viertel vor neun.', 'Der Bus kommt um Viertel vor neun.', 'Um Viertel vor neun kommt der Bus.'], ['Tom', 'Wann kommt der Bus?']),
    reply('s3', '说今天你有时间。', ['Ja, heute habe ich Zeit.', 'Heute habe ich Zeit.', 'Ja, ich habe heute Zeit.'], ['Lena', 'Hast du heute Zeit?']),
  ],
  reviews: [
    reply('r1', '问现在几点。', ['Wie spät ist es?']),
    reply('r2', '“我九点有考试。”', ['Um neun Uhr habe ich Prüfung.', 'Ich habe um neun Uhr Prüfung.']),
    reply('r3', '“我没时间。”', ['Ich habe keine Zeit.', 'Keine Zeit!']),
  ],
  reading: {
    title: 'Lena 贴在冰箱上的星期一计划', kind: 'read',
    lines: [
      line('Lena', 'Mein Montag', '我的星期一'),
      line('Lena', '8:40 Uhr: Bus', '8:40：公交', 'acht Uhr vierzig: Bus'),
      line('Lena', '9 Uhr: Prüfung!', '9 点：考试！', 'neun Uhr: Prüfung!'),
      line('Lena', '12 Uhr: Mensa', '12 点：食堂', 'zwölf Uhr: Mensa'),
      line('Lena', '15 Uhr: Bibliothek', '15 点：图书馆', 'fünfzehn Uhr: Bibliothek'),
      line('Lena', '20 Uhr: Kino', '20 点：电影院', 'zwanzig Uhr: Kino'),
    ],
    newWords: [
      { de: 'die Mensa', zh: '学生食堂', forms: ['mensa'] },
      { de: 'die Bibliothek', zh: '图书馆', forms: ['bibliothek'] },
      { de: 'das Kino', zh: '电影院', forms: ['kino'] },
    ],
    question: choice('q', 'Um fünfzehn Uhr ist Lena hier:', ['die Bibliothek', 'die Mensa', 'das Kino'], { quote: 4 }),
  },
};

/** 可分动词：变位的那一半在第二位，前缀在句末。 */
const TRENN_12 = { head: ['动词', '中间', '句末'],
  rows: [['stehe', 'um elf Uhr', 'auf'], ['kaufe', 'um zwei Uhr', 'ein'], ['rufe', 'Mama', 'an'], ['räume', 'nie', 'auf']] };
const LESSON_12 = {
  id: 'sl-12', version: 2, unit: 4, n: 13, days: 2,
  title: 'Tom 的一天', cover: '一天', titleDe: 'Mein Tag',
  scene: '晚饭后，Tom 靠在厨房门口，一本正经地讲他的一天。',
  canDo: ['讲自己的一天', '听懂分开的动词'],
  canEg: [2, 7], // 完成页：每条“学会了”配第几句课文
  // 独白：说话的是 Tom。跟读读他的原句，复述用“替他说一遍”（retell）
  role: 'Tom', cast: [],
  lines: [
    line('Tom', 'Mama sagt: Tom, du lernst nie!', '我妈说：Tom，你从来不学习！'),
    line('Tom', 'Das stimmt nicht! Mein Tag ist voll.', '才不是！我一天满满的。'),
    line('Tom', 'Um elf Uhr stehe ich auf.', '十一点我起床。'),
    line('Tom', 'Dann koche ich Kaffee.', '然后我煮咖啡。'),
    line('Tom', 'Um zwei Uhr kaufe ich ein.', '两点我去买东西。'),
    line('Tom', 'Am Nachmittag koche ich für die WG.', '下午我给全屋做饭。'),
    line('Tom', 'Aufräumen? Nein, ich räume nie auf. Das macht Lena.', '收拾？不，我从来不收拾。那是 Lena 的事。'),
    line('Tom', 'Am Abend rufe ich Mama an.', '晚上我给我妈打电话。'),
    line('Tom', 'Um zehn Uhr lerne ich. Eine Stunde!', '十点我学习。一整个小时！'),
    line('Tom', 'Dann bin ich müde.', '然后我就累了。'),
    line('Tom', 'Philosophie braucht Zeit.', '哲学需要时间。'),
  ],
  preview: [
    { de: 'aufstehen', zh: '起床', line: 2, pic: 'aufstehen' },
    { de: 'dann', zh: '然后', line: 3 },
    { de: 'einkaufen', zh: '去买东西、采购', line: 4, pic: 'einkaufen' },
    { de: 'aufräumen', zh: '收拾', line: 6, pic: 'aufraeumen' },
    { de: 'anrufen', zh: '打电话', line: 7, pic: 'anrufen' },
    { de: 'die Stunde', zh: '小时', line: 8, pl: 'Stunden' },
    { de: 'müde', zh: '累的', line: 9, pic: 'muede' },
    { de: 'brauchen', zh: '需要', line: 10 },
  ],
  listenQuestion: choice('hq', 'Tom 几点起床？', ['十一点', '七点', '十二点'], { key: 0, from: [2] }),
  listenMore: [
    choice('hq2', '谁收拾屋子？', ['Lena', 'Tom', 'Lin'], { from: [6] }),
    choice('hq3', 'Tom 一天学多久？', ['eine Stunde', 'zwei Stunden', 'zehn Stunden'], { from: [8] }),
  ],
  words: [
    { id: 'w130', de: 'aufstehen', zh: '起床', pos: 'v.', line: 2, form: 'stehe' },
    { id: 'w312', de: 'dann', zh: '然后', pos: 'adv.', line: 3, form: 'Dann' },
    { id: 'w131', de: 'einkaufen', zh: '去买东西、采购', pos: 'v.', line: 4, form: 'kaufe' },
    { de: 'aufräumen', zh: '收拾', pos: 'v.', line: 6, form: 'räume' },
    { id: 'w132', de: 'anrufen', zh: '打电话', pos: 'v.', line: 7, form: 'rufe' },
    { id: 'w045', de: 'die Stunde', zh: '小时', line: 8, form: 'Stunde' },
    { id: 'w193', de: 'müde', zh: '累的', pos: 'adj.', line: 9, form: 'müde' },
    { id: 'w126', de: 'brauchen', zh: '需要', pos: 'v.', line: 10, form: 'braucht' },
  ],
  phrases: [
    { de: 'Das stimmt nicht!', zh: '不对！' }, { de: 'Das macht Lena.', zh: '这事 Lena 做。（价格里的 Das macht … 是“一共”）' }, { de: 'Philosophie braucht Zeit.', zh: '哲学需要时间。' },
  ],
  gloss: {
    mama: 'die Mama 妈妈（口语）', sagt: '说（原形 sagen）', tom: '人名', du: '你', lernst: '学习（du 用 lernst，原形 lernen）', nie: '从不',
    das: '这；定冠词（中性）', stimmt: 'Das stimmt nicht! = 不对', nicht: '不', mein: '我的', tag: 'der Tag 天、日子', ist: '是', voll: '满的',
    um: '在……点', elf: '十一', uhr: '……点', stehe: 'aufstehen 起床：ich stehe … auf', ich: '我', auf: 'aufstehen / aufräumen 的前缀，放在句末',
    dann: '然后', koche: '做饭（ich 用 koche，原形 kochen）；Kaffee kochen = 煮咖啡', kaffee: 'der Kaffee 咖啡', zwei: '二', kaufe: 'einkaufen 买东西：ich kaufe … ein', ein: 'einkaufen 的前缀，放在句末',
    am: 'am Nachmittag = 在下午；am Abend = 在晚上', nachmittag: 'der Nachmittag 下午', 'für': '给', die: '定冠词（阴性）', wg: 'die WG 合租公寓',
    'aufräumen': '收拾', nein: '不', 'räume': 'aufräumen 收拾：ich räume … auf', macht: '做（原形 machen）；Das macht Lena. = 这事 Lena 做', lena: '人名',
    abend: 'der Abend 晚上', rufe: 'anrufen 打电话：ich rufe … an', an: 'anrufen 的前缀，放在句末',
    zehn: '十', lerne: '学习（ich 用 lerne，原形 lernen）', eine: '一（阴性）', stunde: 'die Stunde 小时', bin: '是（ich 用 bin）', 'müde': '累的',
    philosophie: 'die Philosophie 哲学', braucht: '需要（原形 brauchen）', zeit: 'die Zeit 时间',
    acht: '八', und: '和', 'frühstücke': '吃早饭（ich 用 frühstücke，原形 frühstücken）', neun: '九', dusche: '洗澡（ich 用 dusche，原形 duschen）', in: '在……里', der: 'in der Uni = 在大学', uni: 'die Uni 大学', vier: '四', stunden: 'die Stunden 小时（复数）',
    'küche': 'die Küche 厨房', steht: 'aufstehen 起床：er steht … auf',
  },
  cards: [
    { key: 'betont', after: 2, kind: 'pron', title: '可分动词的重音', points: ['aufstehen 由前缀 auf 和动词 stehen 组成。重音在 auf 上，stehen 读轻一些。', ['分开以后，句末的 auf 也要重读，别吞掉。', 'Um elf Uhr stehe ich **auf**.', '十一点我起床。']], pairs: ['aufstehen', 'einkaufen', 'anrufen'], example: 'Um elf Uhr stehe ich auf.' },
    { key: 'vorn', after: 4, kind: 'tip', shelf: 'grammar', title: '什么是前缀', points: [['stehen 是“站”，auf 是“往上”。站起来，就是起床。', '**auf**stehen', '起床'], ['kaufen 是“买”，ein 是“往里”。往家里买东西，就是采购。', '**ein**kaufen', '去买东西'], ['rufen 是“喊”，an 是“朝着”。朝着一个人喊，就是给他打电话。', '**an**rufen', '打电话'], '前面这一小块叫前缀。会分开的这种动词，叫可分动词。'] },
    { key: 'sonntag', after: 5, kind: 'tip', title: '星期天商店关门', points: ['德国的超市星期天基本不开门。', '周末要买东西，星期六就去。'] },
    { key: 'trenn', after: 7, kind: 'grammar',
      // 当面拆一次：前缀和动词各自落到句子里的位置。more = 课文里另外几个，[第几句, 动词, 前缀, 原形, 中文, 只取这一段?]
      split: { line: 2, pre: 'auf', stem: 'stehen', form: 'stehe', zh: '起床', slots: [['Um elf Uhr', '第一位'], ['stehe', '第二位'], ['ich', ''], ['auf', '句末']],
        say: [['aufstehen = 前缀 auf + 动词 stehen', '会变的是 stehen 这一半'], ['stehen 要去第二位', 'ich stehe'], ['auf 不会变，留在句末', '意思还是“起床”']],
        more: [[4, 'kaufe', 'ein', 'einkaufen', '去买东西'], [7, 'rufe', 'an', 'anrufen', '打电话'], [6, 'räume', 'auf', 'aufräumen', '收拾', 'Ich räume nie auf.']] },
      title: '可分动词', points: ['动词要放第二位。会变的是 stehen 这一半，所以 stehe 去第二位。', ['auf 不会变，留在句子最后。', 'Um elf Uhr **stehe** ich **auf**.', '十一点我起床。'], ['中间放多少词都行，前缀还在最后。', 'Am Abend **rufe** ich Mama **an**.', '晚上我给妈妈打电话。'], '分开以后意思不变，stehe … auf 还是“起床”。所以听德语要听到最后一个词。'], table: TRENN_12, on: [0, 1, 2, 3],
      drill: [
        { line: 2, de: 'Um elf Uhr stehe ich auf.', zh: '十一点我起床。', v: 'auf', no: ['an', 'ein'], sj: 'stehe', row: 0, col: 2, say: 'stehe auf', hint: 'aufstehen 的前缀是 auf，放到句末' },
        { line: 4, de: 'Um zwei Uhr kaufe ich ein.', zh: '两点我去买东西。', v: 'ein', no: ['auf', 'an'], sj: 'kaufe', row: 1, col: 2, say: 'kaufe ein', hint: 'einkaufen 的前缀是 ein，放到句末' },
        { line: 7, de: 'Am Abend rufe ich Mama an.', zh: '晚上我给妈妈打电话。', v: 'an', no: ['auf', 'ein'], sj: 'rufe', row: 2, col: 2, say: 'rufe an', hint: 'anrufen 的前缀是 an，放到句末' },
        { line: 6, de: 'ich räume nie auf.', zh: '我从来不收拾。', v: 'auf', no: ['an', 'ein'], sj: 'räume', row: 3, col: 2, say: 'räume auf', hint: 'aufräumen 的前缀是 auf，放到句末' },
      ],
      example: 'Ich stehe um sieben Uhr auf.' },
    { key: 'ver', after: 8, kind: 'tip', shelf: 'grammar', title: 'ver- 不分开', points: [['有的前缀不分开，比如 ver-。', 'Ich **verkaufe** mein Fahrrad.', '我卖我的自行车。'], '听重音就知道：aufstehen 重在 auf，能分开。verkaufen 重在 kaufen，不分开。'] },
  ],
  exercises: [
    match('x1', [['aufstehen', '起床'], ['einkaufen', '去买东西'], ['anrufen', '打电话'], ['aufräumen', '收拾'], ['müde', '累的']]),
    choice('x2', 'Ich stehe um elf Uhr ___.', ['auf', 'an', 'ein']),
    choice('x3', 'Um zwei Uhr kaufe ich ___.', ['ein', 'auf', 'an']),
    choice('x4', 'Am Abend ___ ich Mama an.', ['rufe', 'anrufe', 'rufen']),
    choice('x13', '哪个动词不分开？', ['verkaufen', 'einkaufen', 'anrufen'], { hint: 'ver- 读得轻，不分开' }),
    listen('x10', 'Tom', 'Am Abend rufe ich Mama an.', '这句话的意思是：', ['晚上给妈妈打电话', '晚上给妈妈做饭', '晚上和妈妈买东西']),
    choice('x5', 'Um sieben Uhr ___ ich auf.', ['stehe', 'aufstehe', 'stehen']),
    assemble('x7', '我十一点起床。', 'Um elf Uhr stehe ich auf.', ['aufstehe', 'an'], 'stehe 放第二位，auf 放句末。'),
    assemble('x8', '我从来不收拾。', 'Ich räume nie auf.', ['aufräume', 'ein'], 'nie 放在 räume 后面，auf 还在句末。'),
    assemble('x9', '晚上我给妈妈打电话。', 'Am Abend rufe ich Mama an.', ['anrufe', 'um'], 'rufe 放第二位，an 放句末。'),
    choice('x6', 'Tom lernt ___ Stunde.', ['eine', 'ein', 'einen']),
    listen('x11', 'Tom', 'Dann bin ich müde.', '这句话的意思是：', ['然后就累了', '然后就吃饭', '然后就收拾']),
  ],
  dictation: [2, 4, 7, 9],
  shadow: [2, 4, 6, 7],
  retell: [2, 3, 4, 6, 7, 8],
  speak: [
    reply('s1', '说你七点起床。', ['Ich stehe um sieben Uhr auf.', 'Um sieben Uhr stehe ich auf.', 'Um sieben.'], ['Lena', 'Wann stehst du auf?']),
    reply('s2', '说是，你三点去买。', ['Ja, um drei Uhr kaufe ich ein.', 'Ja, ich kaufe um drei Uhr ein.', 'Ja, um drei Uhr.'], ['Tom', 'Kaufst du heute ein?']),
    reply('s3', '说不，你累了。', ['Nein, ich bin müde.', 'Nein. Ich bin müde.'], ['Lena', 'Räumst du heute auf?']),
  ],
  reviews: [
    reply('r1', '“我七点起床。”', ['Ich stehe um sieben Uhr auf.', 'Um sieben Uhr stehe ich auf.']),
    reply('r2', '“我从来不收拾。”', ['Ich räume nie auf.']),
    reply('r3', '“晚上我给妈妈打电话。”', ['Am Abend rufe ich Mama an.', 'Ich rufe am Abend Mama an.']),
  ],
  reading: {
    title: 'Lena 的一天', kind: 'read',
    lines: [
      line('Lena', 'Ich stehe um acht Uhr auf.', '我八点起床。'),
      line('Lena', 'Dann dusche ich und frühstücke.', '然后洗澡、吃早饭。'),
      line('Lena', 'Um neun Uhr bin ich in der Uni.', '九点我就在大学了。'),
      line('Lena', 'Dann lerne ich. Vier Stunden!', '然后学习。四个小时！'),
      line('Lena', 'Am Abend räume ich die Küche auf.', '晚上我收拾厨房。'),
      line('Lena', 'Und Tom? Tom steht um elf Uhr auf.', '那 Tom 呢？Tom 十一点起床。'),
    ],
    newWords: [
      { de: 'duschen', zh: '洗澡', forms: ['dusche'] },
      { de: 'frühstücken', zh: '吃早饭', forms: ['frühstücke'] },
      { de: 'die Uni', zh: '大学', forms: ['uni'] },
      { de: 'die Stunden', zh: '小时（Stunde 的复数）', forms: ['stunden'] },
    ],
    question: choice('q', '晚上谁收拾厨房？', ['Lena', 'Tom', 'Lin'], { quote: 4 }),
  },
};

/** 可分动词的问句：动词放最前面或第二位，前缀还在最后。 */
const FRAGE_12A = { head: ['', '例子'], labels: ['问是不是', '问是不是', '有疑问词', '普通句子'],
  rows: [['', 'Kaufst du ein?'], ['', 'Stehst du früh auf?'], ['', 'Wann steht Lena auf?'], ['', 'Ich stehe um sieben auf.']] };
const LESSON_12A = {
  id: 'sl-12a', version: 1, unit: 4, n: 14, days: 2,
  title: '牛奶咖啡', titleDe: 'Milchkaffee oder Kaffeemilch?',
  scene: '星期一早上六点，天还没亮。Lin 走进厨房，Tom 已经在那儿了。',
  canDo: ['问别人几点起、去不去买东西', '看懂合成词'],
  canEg: [2, 8],
  role: 'Lin', cast: ['Tom', 'Lena'],
  lines: [
    line('Lin', 'Tom! Stehst du immer so früh auf?', 'Tom！你总是起这么早吗？'),
    line('Tom', 'Nein, nur heute. Lena hat Prüfung. Ich mache Frühstück.', '不，就今天。Lena 有考试。我来做早饭。'),
    line('Lin', 'Toll! Und wann steht Lena auf?', '太棒了！那 Lena 几点起？'),
    line('Tom', 'Um sieben. Sie trinkt immer Milchkaffee. Kaufst du ein?', '七点。她总喝牛奶咖啡。你去买一下？'),
    line('Lin', 'Klar!', '没问题！'),
    line('Lin', 'Ich bin zurück! Hier, bitte.', '我回来了！给。'),
    line('Tom', 'Moment mal. Das ist Kaffeemilch!', '等一下。这是咖啡用的奶！'),
    line('Lin', 'Ja, und?', '对啊，怎么了？'),
    line('Tom', 'Kaffeemilch ist Milch. Milchkaffee ist Kaffee!', 'Kaffeemilch 是奶。Milchkaffee 才是咖啡！'),
    line('Lena', 'Guten Morgen! Ist das Frühstück fertig?', '早上好！早饭好了吗？'),
    line('Tom', 'Ja. Aber wir haben nur Kaffee und Kaffeemilch.', '好了。不过我们只有咖啡和咖啡奶。'),
    line('Lena', 'Kaffee und Milch? Das ist Milchkaffee!', '咖啡加奶？那不就是牛奶咖啡！'),
    line('Lena', 'Und wer räumt auf?', '那谁收拾？'),
    line('Tom', 'Äh, ich bin müde.', '呃，我累了。'),
  ],
  preview: [
    { de: 'früh', zh: '早', line: 0, pic: 'frueh' },
    { de: 'machen', zh: '做', line: 1 },
    { de: 'das Frühstück', zh: '早饭', line: 1, pic: 'fruehstueck' },
    { de: 'toll', zh: '太棒了', line: 2 },
    { de: 'trinken', zh: '喝', line: 3, pic: 'trinken' },
    { de: 'der Milchkaffee', zh: '牛奶咖啡', line: 3, pic: 'milchkaffee' },
    { de: 'die Kaffeemilch', zh: '咖啡奶（加在咖啡里）', line: 6, pic: 'kaffeemilch' },
    { de: 'fertig', zh: '好了、做完了', line: 9, pic: 'fertig' },
  ],
  listenQuestion: choice('hq', 'Lin 买回来的是什么？', ['咖啡奶', '牛奶咖啡', '咖啡'], { key: 6, from: [5, 6] }),
  listenMore: [
    choice('hq2', 'Tom 为什么这么早起？', ['Er macht Frühstück.', 'Er hat Prüfung.', 'Er lernt.'], { from: [1] }),
    choice('hq3', '最后 Lena 喝到想喝的了吗？', ['喝到了，咖啡加奶', '没有，只有奶', '没有，她喝了茶'], { from: [10, 11] }),
  ],
  words: [
    { de: 'früh', zh: '早', pos: 'adj.', line: 0, form: 'früh' },
    { id: 'w103', de: 'machen', zh: '做', pos: 'v.', line: 1, form: 'mache' },
    { id: 'w094', de: 'das Frühstück', zh: '早饭', line: 1, form: 'Frühstück' },
    { de: 'toll', zh: '太棒了', pos: 'adj.', line: 2, form: 'Toll' },
    { id: 'w106', de: 'trinken', zh: '喝', pos: 'v.', line: 3, form: 'trinkt' },
    { de: 'der Milchkaffee', zh: '牛奶咖啡', line: 3, form: 'Milchkaffee' },
    { de: 'die Kaffeemilch', zh: '咖啡奶', line: 6, form: 'Kaffeemilch' },
    { de: 'fertig', zh: '好了、做完了', pos: 'adj.', line: 9, form: 'fertig' },
  ],
  phrases: [
    { de: 'Klar!', zh: '没问题！当然！' }, { de: 'Ja, und?', zh: '对啊，怎么了？' }, { de: 'Kommst du mit?', zh: '你一起来吗？' },
  ],
  gloss: {
    tom: '人名', stehst: 'aufstehen 起床：du stehst … auf', du: '你', immer: '总是', so: '这么', 'früh': '早', auf: 'aufstehen / aufräumen 的前缀，放在句末', nein: '不', nur: '只', heute: '今天', lena: '人名', hat: '有（er / sie 用 hat，原形 haben）', 'prüfung': 'die Prüfung 考试',
    ich: '我', mache: '做（ich 用 mache，原形 machen）', 'frühstück': 'das Frühstück 早饭', toll: '太棒了', und: '和；Ja, und? = 对啊，怎么了？', wann: '什么时候', steht: 'aufstehen 起床：sie steht … auf', um: '在……点', sieben: '七', sie: '她', trinkt: '喝（sie 用 trinkt，原形 trinken）',
    milchkaffee: 'der Milchkaffee 牛奶咖啡（Milch + Kaffee）', kaufst: 'einkaufen 去买东西：du kaufst … ein', ein: 'einkaufen 的前缀，放在句末', klar: '没问题、当然', bin: '是（ich 用 bin）', 'zurück': '回来；Ich bin zurück. = 我回来了', hier: '这里', bitte: 'Hier, bitte. = 给你',
    moment: 'Moment mal! = 等一下', mal: 'Moment mal! = 等一下', das: '这；定冠词（中性）', ist: '是', kaffeemilch: 'die Kaffeemilch 咖啡奶（Kaffee + Milch）', ja: '是、对', milch: 'die Milch 牛奶', kaffee: 'der Kaffee 咖啡', guten: 'Guten Morgen! = 早上好', morgen: 'Guten Morgen! = 早上好',
    fertig: '好了、做完了', aber: '但是', wir: '我们', haben: '有', wer: '谁', 'räumt': 'aufräumen 收拾：er räumt … auf', 'äh': '呃', 'müde': '累的',
    in: '在……里', der: 'in der Bäckerei = 在面包店', 'bäckerei': 'die Bäckerei 面包店', montag: 'der Montag 星期一', bis: '到', freitag: 'der Freitag 星期五', von: 'von … bis = 从……到……', uhr: '……点', 'käsebrot': 'das Käsebrot 奶酪面包（Käse + Brot）', euro: 'der Euro 欧元', apfelkuchen: 'der Apfelkuchen 苹果蛋糕（Apfel + Kuchen）', apfelsaft: 'der Apfelsaft 苹果汁（Apfel + Saft）',
  },
  cards: [
    { key: 'frage', after: 3, kind: 'grammar', title: '可分动词的问句', points: [['问“是不是”，动词放最前面，前缀还在最后。', '**Kaufst** du **ein**?', '你去买东西吗？'], ['有疑问词，疑问词第一，动词第二，前缀最后。', 'Wann **steht** Lena **auf**?', 'Lena 几点起床？'], ['换了人，只变动词那一半。', 'du steh**st** auf, sie steh**t** auf', '你起床，她起床']], table: FRAGE_12A, on: [0, 1, 2],
      drill: [
        { line: 3, de: 'Kaufst du ein?', zh: '你去买东西吗？', v: 'Kaufst', no: ['Kauft', 'Einkaufst'], sj: 'du', row: 0, say: 'Kaufst du ein?', hint: '主语是 du，动词 kaufst 放最前面，ein 留在最后' },
        { line: 0, de: 'Stehst du immer so früh auf?', zh: '你总是起这么早吗？', v: 'auf', no: ['an', 'ein'], sj: 'du', row: 1, say: 'Stehst du früh auf?', hint: 'aufstehen 的前缀是 auf，问句里也放最后' },
        { line: 2, de: 'Und wann steht Lena auf?', zh: '那 Lena 几点起床？', v: 'steht', no: ['stehst', 'aufsteht'], sj: 'Lena', row: 2, say: 'Wann steht Lena auf?', hint: '主语是 Lena，动词 steht 放第二位' },
      ],
      example: 'Wann stehst du auf?' },
    { key: 'wort', after: 8, kind: 'tip', shelf: 'grammar', title: '两个词连成一个词', points: ['德语常把两个词连在一起写：die Milch 加 der Kaffee，就是 der Milchkaffee。', ['最后那个词说它是什么。Milchkaffee 是咖啡，Kaffeemilch 是奶。', 'Milch**kaffee** ist Kaffee.', '牛奶咖啡是咖啡。'], '前面那个词说是哪一种：哪种咖啡？加牛奶的。', '用 der、die 还是 das，看最后那个词。'], words: ['der Milchkaffee', 'die Kaffeemilch', 'der Apfelkuchen', 'das Käsebrot'] },
    { key: 'lang', after: 9, kind: 'tip', shelf: 'grammar', title: '长词从后往前看', points: [['Schrank 是柜子，kühl 是凉的。凉的柜子，就是冰箱。', 'der **Kühl**schrank', '冰箱'], ['Beutel 是小袋子，Geld 是钱。装钱的小袋子，就是钱包。', 'der **Geld**beutel', '钱包'], ['Stück 是一块，früh 是早。早上吃的那一块，就是早饭。', 'das **Früh**stück', '早饭']] },
    { key: 'betont', after: 11, kind: 'pron', title: '合成词的重音', points: ['重音放在第一个词上：Milchkaffee 重在 Milch，Kaffeemilch 重在 Kaffee。', '后面那个词读轻一点，中间别停。'], pairs: ['der Milchkaffee', 'die Kaffeemilch', 'das Frühstück', 'der Kühlschrank'], example: 'Das ist Milchkaffee!' },
  ],
  wordPack: {
    id: 'alltag', title: '日常动作', refs: [], inText: [],
    groups: [
      { title: '会分开的', rule: 'mit 是“一起”，aus 是“往外”，fern 是“远处”，看远处就是看电视。anfangen 单独背。' },
      { title: '不分开的', rule: 'frühstücken 从 das Frühstück 来，动词不分开：Ich frühstücke um acht.' },
    ],
    items: [[0, 'mitkommen', '一起来'], [0, 'ausgehen', '出去玩'], [0, 'fernsehen', '看电视'], [0, 'anfangen', '开始'],
      [1, 'frühstücken', '吃早饭'], [1, 'duschen', '洗澡'], [1, 'arbeiten', '工作'], [1, 'putzen', '打扫']].map(([g, de, zh]) => ({ g, n: '', de, zh })),
    exercises: [
      { ...match('p1', [['mitkommen', '一起来'], ['ausgehen', '出去玩'], ['fernsehen', '看电视'], ['anfangen', '开始']]), g: 0 },
      listen('p2', 'Lena', 'mitkommen', '听到的是哪个？', ['一起来', '出去玩', '开始'], { g: 0 }),
      { ...match('p3', [['frühstücken', '吃早饭'], ['duschen', '洗澡'], ['arbeiten', '工作'], ['putzen', '打扫']]), g: 1 },
      choice('p5', '哪个是可分动词？', ['fernsehen', 'frühstücken', 'arbeiten']),
    ],
  },
  exercises: [
    match('x1', [['früh', '早'], ['trinken', '喝'], ['fertig', '好了'], ['machen', '做'], ['das Frühstück', '早饭']]),
    choice('x2', '___ du um sieben Uhr auf?', ['Stehst', 'Steht', 'Aufstehst'], { hint: '问句里 stehst 放最前面，auf 留在最后' }),
    choice('x3', 'Wann ___ Lena auf?', ['steht', 'stehst', 'stehe']),
    choice('x4', 'Kaufst du heute ___?', ['ein', 'auf', 'an']),
    choice('x5', '___ Kaffeemilch ist hier.', ['Die', 'Der', 'Das'], { hint: '看最后的 Milch：die Milch，die Kaffeemilch' }),
    choice('x6', '猜一猜，der Apfelsaft 是什么？', ['苹果汁', '苹果', '苹果蛋糕'], { hint: '看最后的 Saft：是一种果汁' }),
    choice('x7', '___ Apfelkuchen ist lecker.', ['Der', 'Die', 'Das'], { hint: '看最后的 Kuchen：der Kuchen' }),
    choice('x8', '___ Käsebrot kostet drei Euro.', ['Das', 'Der', 'Die'], { hint: '看最后的 Brot：das Brot' }),
    assemble('x9', '你几点起床？', 'Wann stehst du auf?', ['aufstehst', 'steht'], '疑问词第一，stehst 第二，auf 放最后。'),
    assemble('x10', '谁收拾？', 'Wer räumt auf?', ['wo', 'aufräumt'], 'räumt 放第二位，auf 放最后。'),
    assemble('x11', '你去买东西吗？', 'Kaufst du ein?', ['einkaufst', 'kauft'], 'kaufst 放最前面，ein 放最后。'),
    listen('x12', 'Lena', 'Kommst du mit?', '她在问什么？', ['你一起来吗？', '你什么时候来？', '你回来了吗？']),
  ],
  dictation: [0, 2, 8, 12],
  shadow: [0, 2, 5],
  speak: [
    reply('s1', '问 Tom 几点起床。', ['Wann stehst du auf?', 'Tom, wann stehst du auf?']),
    reply('s2', '告诉他你明白了：Kaffeemilch 是奶。', ['Ach so! Kaffeemilch ist Milch.', 'Kaffeemilch ist Milch.', 'Ach so, Kaffeemilch ist Milch!'], ['Tom', 'Das ist Kaffeemilch!']),
    reply('s3', '说 Tom 收拾。', ['Tom räumt auf.', 'Tom!'], ['Lena', 'Und wer räumt auf?']),
  ],
  reviews: [
    reply('r1', '“你几点起床？”', ['Wann stehst du auf?']),
    reply('r2', '“你去买东西吗？”', ['Kaufst du ein?']),
    reply('r3', '“早饭好了吗？”', ['Ist das Frühstück fertig?']),
  ],
  reading: {
    title: '面包店的早餐牌', kind: 'read',
    lines: [
      line('Verk', 'Frühstück in der Bäckerei', '面包店早餐'),
      line('Verk', 'Montag bis Freitag, von 7 bis 11 Uhr', '星期一到星期五，7 点到 11 点', 'Montag bis Freitag, von sieben bis elf Uhr.'),
      line('Verk', 'Käsebrot und Kaffee: 5 Euro', '奶酪面包加咖啡：5 欧', 'Käsebrot und Kaffee: fünf Euro.'),
      line('Verk', 'Apfelkuchen: 2,80 Euro', '苹果蛋糕：2.80 欧', 'Apfelkuchen: zwei Euro achtzig.'),
      line('Verk', 'Milchkaffee: 3,20 Euro', '牛奶咖啡：3.20 欧', 'Milchkaffee: drei Euro zwanzig.'),
      line('Verk', 'Apfelsaft: 2,50 Euro', '苹果汁：2.50 欧', 'Apfelsaft: zwei Euro fünfzig.'),
    ],
    newWords: [
      { de: 'die Bäckerei', zh: '面包店', forms: ['bäckerei'] },
      { de: 'das Käsebrot', zh: '奶酪面包', forms: ['käsebrot'] },
      { de: 'der Apfelkuchen', zh: '苹果蛋糕', forms: ['apfelkuchen'] },
      { de: 'der Apfelsaft', zh: '苹果汁', forms: ['apfelsaft'] },
    ],
    question: choice('q', 'Lena trinkt Milchkaffee. Das macht ___.', ['drei Euro zwanzig', 'zwei Euro achtzig', 'zwei Euro fünfzig'], { quote: 4 }),
  },
};

/** 换音动词：只有 du 和 er / sie 换元音，三种换法各记一个。 */
const UMLAUT_13 = { head: ['', 'schlafen', 'essen', 'lesen'],
  rows: [['ich', 'schlafe', 'esse', 'lese'], ['du', 'schläfst', 'isst', 'liest'], ['er / sie', 'schläft', 'isst', 'liest'], ['wir', 'schlafen', 'essen', 'lesen']] };
const LESSON_13 = {
  id: 'sl-13', version: 2, unit: 4, n: 15, days: 2,
  title: '安静时间', cover: '安静时间', titleDe: 'Ruhezeit',
  scene: '星期一半夜，考试考完了。Tom 和 Lin 在厨房吃东西，有人敲门。Herr Krause 手里拿着一张通知。',
  canDo: ['看懂简单的通知', '说自己和别人在做什么'],
  canEg: [0, 4], // 完成页：每条“学会了”配第几句课文
  role: 'Lin', cast: ['Krause', 'Tom'],
  lines: [
    line('Krause', 'Ruhezeit: von 22 bis 7 Uhr. Bitte leise!', '安静时间：22 点到 7 点。请保持安静！', 'Ruhezeit: von zweiundzwanzig bis sieben Uhr. Bitte leise!'),
    line('Krause', 'Herr Becker! Sie kochen um zwölf Uhr nachts!', 'Becker 先生！您半夜十二点做饭！'),
    line('Tom', 'Ja, ich esse immer spät. Lin isst auch!', '对，我一直吃得晚。Lin 也在吃！'),
    line('Krause', 'Und Frau Vogel? Schläft sie?', '那 Vogel 女士呢？她睡了吗？'),
    line('Tom', 'Ja, Lena schläft schon.', '对，Lena 已经睡了。'),
    line('Krause', 'Und Sie sind laut!', '你们倒是很吵！'),
    line('Lin', 'Ich bin leise. Ich lese.', '我很安静。我在看书。'),
    line('Tom', 'Du liest? Du isst!', '你在看书？你在吃！'),
    line('Lin', 'Ich lese und esse. Leise!', '我边看边吃。很小声！'),
    line('Krause', 'Herr Becker, nachts ist Ruhe!', 'Becker 先生，夜里要安静！'),
    line('Lin', 'Und Sie, Herr Krause? Sie schlafen sehr laut!', '那您呢，Krause 先生？您睡觉可响了！'),
    line('Krause', 'Äh, gute Nacht!', '呃，晚安！'),
  ],
  preview: [
    { de: 'die Ruhezeit', zh: '安静时间', line: 0, pic: 'ruhezeit', pl: 'Ruhezeiten' },
    { de: 'leise', zh: '小声的、安静的', line: 0, pic: 'leise' },
    { de: 'nachts', zh: '夜里', line: 1 },
    { de: 'essen', zh: '吃', line: 2, pic: 'essen' },
    { de: 'schlafen', zh: '睡觉', line: 4, pic: 'schlafen' },
    { de: 'laut', zh: '大声的、吵的', line: 5, pic: 'laut' },
    { de: 'lesen', zh: '读、看书', line: 6, pic: 'lesen' },
    { de: 'die Ruhe', zh: '安静', line: 9 },
  ],
  listenQuestion: choice('hq', '安静时间是几点到几点？', ['22 点到 7 点', '22 点到 6 点', '20 点到 7 点'], { key: 0, from: [0] }),
  listenMore: [
    choice('hq2', '谁已经睡了？', ['Lena', 'Tom', 'Lin'], { from: [3, 4] }),
    choice('hq3', 'Lin 说 Herr Krause 怎么了？', ['Er schläft laut.', 'Er kocht nachts.', 'Er isst spät.'], { from: [10] }),
  ],
  words: [
    { id: 'w115', de: 'schlafen', zh: '睡觉', pos: 'v.', line: 4, form: 'schläft' },
    { id: 'w105', de: 'essen', zh: '吃', pos: 'v.', line: 2, form: 'esse' },
    { id: 'w109', de: 'lesen', zh: '读、看书', pos: 'v.', line: 6, form: 'lese' },
    { de: 'die Ruhe', zh: '安静', line: 9, form: 'Ruhe' },
    { de: 'die Ruhezeit', zh: '安静时间', line: 0, form: 'Ruhezeit' },
    { id: 'w422', de: 'laut', zh: '大声的、吵的', pos: 'adj.', line: 5, form: 'laut' },
    { de: 'leise', zh: '小声的、安静的', pos: 'adj.', line: 0, form: 'leise' },
    { de: 'nachts', zh: '夜里', pos: 'adv.', line: 1, form: 'nachts' },
  ],
  phrases: [
    { de: 'Bitte leise!', zh: '请安静！' }, { de: 'von … bis', zh: '从……到……' }, { de: 'Gute Nacht!', zh: '晚安！' },
  ],
  gloss: {
    ruhezeit: 'die Ruhezeit 安静时间（Ruhe + Zeit）', von: 'von … bis = 从……到……', bis: 'von … bis = 从……到……', uhr: '……点', bitte: '请', leise: '小声的、安静的',
    herr: '先生', becker: 'Tom 的姓', sie: '您（Sie kochen）；她（Schläft sie?）', kochen: '做饭（Sie 用 kochen）', um: '在……点', 'zwölf': '十二', nachts: '夜里',
    ja: '是、对', ich: '我', esse: '吃（ich 用 esse，原形 essen）', immer: '总是', 'spät': '晚', lin: '你的名字', isst: '吃（du 和 er 都用 isst，原形 essen）', auch: '也',
    und: '和；Und …? = 那……呢？', frau: '女士', vogel: 'Lena 的姓', 'schläft': '睡觉（er / sie 用 schläft，原形 schlafen）', lena: '人名', schon: '已经', sind: '是（Sie 用 sind）', laut: '大声的、吵的',
    bin: '是（ich 用 bin）', lese: '读、看书（ich 用 lese，原形 lesen）', du: '你', liest: '读、看书（du 用 liest，原形 lesen）', ist: '是', ruhe: 'die Ruhe 安静；nachts ist Ruhe = 夜里要安静',
    krause: '管理员的姓', schlafen: '睡觉（Sie 用 schlafen）', sehr: '很', 'äh': '呃', gute: 'Gute Nacht! = 晚安', nacht: 'die Nacht 夜里；Gute Nacht! = 晚安',
    hausordnung: 'die Hausordnung 住户守则', montag: 'der Montag 星期一', samstag: 'der Samstag 星期六', sonntag: 'der Sonntag 星期天', die: '定冠词（阴性）', waschmaschine: 'die Waschmaschine 洗衣机', nur: '只',
    musik: 'die Musik 音乐', danke: '谢谢',
  },
  cards: [
    { key: 'ruhe', after: 0, kind: 'tip', title: 'Ruhezeit', points: ['很多楼的住户守则写着：晚上 22 点到早上 6 点或 7 点要安静。', '星期天全天安静。', '吸尘、开洗衣机、大声放音乐都不行。'] },
    { key: 'ae', after: 4, kind: 'pron', title: 'ä', points: ['先发长长的 e，舌头放平。', '嘴再张大一点，就是 schläft 里的长音 ä。'], pairs: ['schläft', 'fährt', 'spät', 'Käse'], mouths: ['Ä', 'Ä', 'Ä', 'Ä'], example: 'Lena schläft schon.' },
    { key: 'umlaut', after: 8, kind: 'grammar', title: '换音动词', points: [['只有 du 和 er / sie 这两格换元音，别的都照原样。', 'Ich schl**a**fe. Er schl**ä**ft.', '我睡觉。他睡觉。'], ['第一种，a 变成 ä。', 'Lena schl**ä**ft schon.', 'Lena 已经睡了。'], ['第二种，e 变成 i。', 'Lin **i**sst auch.', 'Lin 也在吃。'], ['第三种，e 变成长长的 ie。', 'Du l**ie**st?', '你在看书？']], table: UMLAUT_13, on: [1, 2],
      drill: [
        { line: 4, de: 'Lena schläft schon.', zh: 'Lena 已经睡了。', v: 'schläft', no: ['schlaft', 'schlafe'], sj: 'Lena', row: 2, col: 1, say: 'er schläft', hint: 'Lena 是 sie 那一格，schlafen 的 a 变成 ä' },
        { line: 2, de: 'Lin isst auch!', zh: 'Lin 也在吃！', v: 'isst', no: ['esst', 'esse'], sj: 'Lin', row: 2, col: 2, say: 'er isst', hint: 'Lin 是 er / sie 那一格，essen 的 e 变成 i' },
        { line: 7, de: 'Du liest?', zh: '你在看书？', v: 'liest', no: ['lest', 'lese'], sj: 'Du', row: 1, col: 3, hint: '主语是 du，lesen 的 e 变成 ie' },
      ],
      example: 'Liest du oder schläfst du?' },
    { key: 'merken', after: 9, kind: 'tip', shelf: 'grammar', title: '换音动词怎么记', points: [['背动词的时候，连 er 那一格一起背。', 'schlafen, er schl**ä**ft', '睡觉，他睡觉'], ['du 那一格跟着 er 走，元音一样。', 'er schl**ä**ft, du schl**ä**fst', '他睡觉，你睡觉'], ['essen 和 lesen 的词干以 s 结尾，du 只加 -t，所以 du 和 er 一样。', 'du isst, er isst', '你吃，他吃']] },
  ],
  wordPack: {
    id: 'umlaut', title: '照着换元音', refs: [], inText: [],
    groups: [
      { title: 'a 变 ä', rule: '照着 er schläft 换。anfangen 又换元音又分开。' },
      { title: 'e 变 i 或 ie', rule: 'isst、spricht 读短，liest、sieht 读长。fernsehen 又换元音又分开。' },
    ],
    items: [[0, 'schlafen, er schläft', '睡觉'], [0, 'fahren, er fährt', '坐车、骑车'], [0, 'anfangen, er fängt an', '开始'],
      [1, 'essen, er isst', '吃'], [1, 'sprechen, er spricht', '说话'], [1, 'lesen, er liest', '看书'], [1, 'sehen, er sieht', '看'], [1, 'fernsehen, er sieht fern', '看电视']].map(([g, de, zh]) => ({ g, n: '', de, zh })),
    exercises: [
      choice('p1', 'fahren → er ___', ['fährt', 'fahrt', 'fahre'], { g: 0, hint: '照着 er schläft，a 变成 ä' }),
      listen('p2', 'Lena', 'anfangen, er fängt an', '听到的是哪个？', ['开始', '坐车', '睡觉'], { g: 0 }),
      { ...match('p3', [['essen, er isst', '吃'], ['sprechen, er spricht', '说话'], ['lesen, er liest', '看书'], ['fernsehen, er sieht fern', '看电视']]), g: 1 },
      choice('p4', 'sehen → er ___', ['sieht', 'seht', 'sehe'], { g: 1, hint: '照着 er liest，e 变成 ie' }),
    ],
  },
  exercises: [
    match('x1', [['schlafen', '睡觉'], ['essen', '吃'], ['lesen', '看书'], ['laut', '大声'], ['leise', '小声']]),
    choice('x2', 'Lena ___ schon.', ['schläft', 'schlaft', 'schlafe']),
    choice('x4', 'Du ___ immer spät.', ['isst', 'esst', 'esse']),
    choice('x3', '___ du?', ['Liest', 'Lest', 'Lese']),
    choice('x11', 'Ich ___ um elf Uhr.', ['schlafe', 'schläft', 'schläfst'], { hint: 'ich 不换元音' }),
    choice('x5', 'Tom ___ Deutsch.', ['spricht', 'sprecht', 'spreche'], { hint: '照着 er isst，e 变成 i' }),
    choice('x12', 'Lena ___ Fahrrad.', ['fährt', 'fahrt', 'fahre'], { hint: '照着 er schläft，a 变成 ä' }),
    assemble('x8', '她已经睡了。', 'Sie schläft schon.', ['schlaft', 'schlafe']),
    assemble('x7', '你在看书还是在睡觉？', 'Liest du oder schläfst du?', ['lest', 'schlaft']),
    listen('x10', 'Lena', 'Er isst um zwölf Uhr nachts.', '这句话的意思是：', ['他半夜十二点吃东西', '他中午十二点吃饭', '他十二点睡觉']),
    choice('x6', 'Tom ist nicht leise. Er ist ___.', ['laut', 'müde', 'spät']),
  ],
  dictation: [2, 4, 6, 9],
  shadow: [6, 8, 10],
  speak: [
    reply('s1', '说没有，你在看书。', ['Nein, ich lese.', 'Nein. Ich lese.', 'Ich lese.'], ['Krause', 'Schlafen Sie schon?']),
    reply('s2', '说他在吃东西，很吵。', ['Er isst. Er ist laut.', 'Tom isst. Er ist laut.', 'Er isst und er ist laut.'], ['Lena', 'Was macht Tom?']),
    reply('s3', '问 Tom 是不是在看书。', ['Liest du?', 'Tom, liest du?']),
  ],
  reviews: [
    reply('r1', '“Lena 已经睡了。”', ['Lena schläft schon.']),
    reply('r2', '问 Tom：“你在看书吗？”', ['Liest du?', 'Tom, liest du?']),
    reply('r3', '“请安静！”', ['Bitte leise!']),
  ],
  reading: {
    title: '整张 Ruhezeit 通知', kind: 'read',
    lines: [
      line('Krause', 'Hausordnung', '住户守则'),
      line('Krause', 'Ruhezeit: Montag bis Samstag von 22 bis 7 Uhr.', '安静时间：星期一到星期六，22 点到 7 点。', 'Ruhezeit: Montag bis Samstag von zweiundzwanzig bis sieben Uhr.'),
      line('Krause', 'Sonntag: immer Ruhe!', '星期天：全天安静！'),
      line('Krause', 'Die Waschmaschine: nur von 8 bis 20 Uhr.', '洗衣机：只能 8 点到 20 点用。', 'Die Waschmaschine: nur von acht bis zwanzig Uhr.'),
      line('Krause', 'Musik bitte leise.', '音乐请小声。'),
      line('Krause', 'Danke! Krause', '谢谢！Krause'),
    ],
    newWords: [
      { de: 'die Hausordnung', zh: '住户守则', forms: ['hausordnung'] },
      { de: 'die Waschmaschine', zh: '洗衣机', forms: ['waschmaschine'] },
      { de: 'die Musik', zh: '音乐', forms: ['musik'] },
    ],
    question: choice('q', 'Die Waschmaschine: nur ___ Uhr.', ['von acht bis zwanzig', 'von sieben bis elf', 'von acht bis zwölf'], { quote: 3 }),
  },
};

/* ================= 第 5 单元 · 兴趣与邀约（第 16–17 课，2026-12-24，草稿 lab/drafts/unit-5.md） ================= */

/** gern / nicht gern / lieber：都放在动词后面。 */
const GERN_14 = { head: ['', '例子'], labels: ['喜欢', '不喜欢', '更愿意'],
  rows: [['', 'Ich koche gern.'], ['', 'Ich spüle nicht gern.'], ['', 'Ich räume lieber auf.']] };
const LESSON_14 = {
  id: 'sl-14', version: 1, unit: 5, n: 16, days: 2,
  title: '谁洗碗', titleDe: 'Wer spült?',
  scene: '星期六晚饭后，厨房。水池里的碗堆成一座山，三个人站在门口看着。',
  canDo: ['说喜欢和不喜欢做什么', '说更愿意做什么'],
  canEg: [1, 4],
  role: 'Lin', cast: ['Lena', 'Tom'],
  lines: [
    line('Lena', 'Tom, die Küche! Wer spült heute?', 'Tom，看看这厨房！今天谁洗碗？'),
    line('Tom', 'Ich koche gern, aber ich spüle nicht gern.', '我喜欢做饭，但是不喜欢洗碗。'),
    line('Lena', 'Das sagst du immer!', '你老这么说！'),
    line('Tom', 'Und du, Lena? Spülst du gern?', '那你呢，Lena？你喜欢洗碗吗？'),
    line('Lena', 'Nein, ich räume lieber auf.', '不喜欢，我更愿意收拾屋子。'),
    line('Tom', 'Lin, was machst du gern?', 'Lin，你喜欢做什么？'),
    line('Lin', 'Ich? Ich lese gern.', '我？我喜欢看书。'),
    line('Lena', 'Gut, hier ist der Plan: Tom kocht, ich räume auf. Und wer spült?', '好，计划是这样：Tom 做饭，我收拾。那谁洗碗？'),
    line('Tom', 'Schere, Stein, Papier!', '石头剪刀布！'),
    line('Lena', 'Stein!', '石头！'),
    line('Tom', 'Stein!', '石头！'),
    line('Lin', 'Schere. Oh nein!', '剪刀。糟了！'),
    line('Lena', 'Lin spült!', 'Lin 洗碗！'),
    line('Lin', 'Na gut. Dann höre ich Musik. Laut!', '好吧。那我要放音乐。大声放！'),
    line('Tom', 'Lieber leise. Herr Krause schläft!', '还是小声点吧。Krause 先生在睡觉！'),
  ],
  preview: [
    { de: 'gern', zh: '喜欢（做……）', line: 1, pic: 'gern' },
    { de: 'lieber', zh: '更愿意', line: 4 },
    { de: 'der Plan', zh: '计划', line: 7, pic: 'plan', pl: 'Pläne' },
    { de: 'die Schere', zh: '剪刀', line: 8, pic: 'schere', pl: 'Scheren' },
    { de: 'der Stein', zh: '石头', line: 8, pic: 'stein', pl: 'Steine' },
    { de: 'das Papier', zh: '纸', line: 8, pic: 'papier' },
    { de: 'hören', zh: '听', line: 13, pic: 'hoeren' },
    { de: 'die Musik', zh: '音乐', line: 13, pic: 'musik' },
  ],
  listenQuestion: choice('hq', 'Lin 出的是什么？', ['剪刀', '石头', '布'], { key: 3, from: [11] }),
  listenMore: [
    choice('hq2', '最后谁洗碗？', ['Lin', 'Tom', 'Lena'], { from: [11, 12] }),
    choice('hq3', 'Lena 更愿意做什么？', ['aufräumen', 'kochen', 'spülen'], { from: [3, 4] }),
    choice('hq4', '为什么要小声？', ['Herr Krause schläft.', 'Lena lernt.', 'Tom ist müde.'], { from: [13, 14] }),
  ],
  words: [
    { id: 'w014', de: 'gern', zh: '喜欢（做……）', pos: 'adv.', line: 1, form: 'gern' },
    { id: 'w425', de: 'lieber', zh: '更愿意', pos: 'adv.', line: 4, form: 'lieber' },
    { de: 'der Plan', zh: '计划', line: 7, form: 'Plan' },
    { de: 'die Schere', zh: '剪刀', line: 8, form: 'Schere' },
    { de: 'der Stein', zh: '石头', line: 8, form: 'Stein' },
    { id: 'w381', de: 'das Papier', zh: '纸', line: 8, form: 'Papier' },
    { id: 'w108', de: 'hören', zh: '听', pos: 'v.', line: 13, form: 'höre' },
    { id: 'w031', de: 'die Musik', zh: '音乐', line: 13, form: 'Musik' },
  ],
  phrases: [
    { de: 'Schere, Stein, Papier!', zh: '石头剪刀布！' }, { de: 'Das sagst du immer!', zh: '你老这么说！' }, { de: 'Lieber leise.', zh: '还是小声点吧。' },
  ],
  gloss: {
    tom: '人名', die: '定冠词（阴性）', 'küche': 'die Küche 厨房', wer: '谁', 'spült': '洗碗（er / sie 用 spült，原形 spülen）', heute: '今天', ich: '我', koche: '做饭（ich 用 koche，原形 kochen）', gern: '喜欢（做……）；放在动词后面', aber: '但是', 'spüle': '洗碗（ich 用 spüle，原形 spülen）', nicht: '不',
    das: '这；定冠词（中性）', sagst: '说（du 用 sagst，原形 sagen）', du: '你', immer: '总是', und: '和；Und du? = 那你呢？', lena: '人名', 'spülst': '洗碗（du 用 spülst，原形 spülen）', nein: '不；Oh nein! = 糟了', 'räume': 'aufräumen 收拾：ich räume … auf', lieber: '更愿意；Lieber leise. = 还是小声点吧', auf: 'aufräumen 的前缀，放在句末',
    lin: '你的名字', was: '什么', machst: '做（du 用 machst，原形 machen）', lese: '读、看书（ich 用 lese，原形 lesen）', gut: '好', hier: '这里', ist: '是', der: '定冠词（阳性）', plan: 'der Plan 计划', kocht: '做饭（er 用 kocht，原形 kochen）',
    schere: 'die Schere 剪刀；Schere, Stein, Papier! = 石头剪刀布', stein: 'der Stein 石头', papier: 'das Papier 纸', oh: 'Oh nein! = 糟了', na: 'Na gut. = 好吧', dann: '那么、然后', 'höre': '听（ich 用 höre，原形 hören）', musik: 'die Musik 音乐', laut: '大声的', leise: '小声的', herr: '先生', krause: '管理员的姓', 'schläft': '睡觉（er 用 schläft，原形 schlafen）',
    putzplan: 'der Putzplan 值日表（putzen + Plan）', montag: 'der Montag 星期一', mittwoch: 'der Mittwoch 星期三', putzt: '打扫（原形 putzen）', bad: 'das Bad 浴室', freitag: 'der Freitag 星期五', 'müll': 'der Müll 垃圾', sonntag: 'der Sonntag 星期天', frei: '空着、休息',
  },
  cards: [
    { key: 'gern', after: 6, kind: 'grammar', title: 'gern · nicht gern · lieber', points: [['喜欢做一件事，在动词后面加 gern。', 'Ich lese **gern**.', '我喜欢看书。'], ['不喜欢，加 nicht gern。', 'Ich spüle **nicht gern**.', '我不喜欢洗碗。'], ['两样里更愿意做哪样，用 lieber。', 'Ich räume **lieber** auf.', '我更愿意收拾。'], ['问别人喜欢做什么：', 'Was machst du **gern**?', '你喜欢做什么？']], table: GERN_14, on: [0, 1, 2],
      drill: [
        { line: 1, de: 'Ich koche gern', zh: '我喜欢做饭', v: 'gern', no: ['gut', 'nicht'], sj: 'Ich', row: 0, say: 'Ich koche gern.', hint: '“喜欢做”，在动词后面加 gern' },
        { line: 1, de: 'ich spüle nicht gern.', zh: '我不喜欢洗碗。', v: 'nicht', no: ['kein', 'lieber'], sj: 'ich', row: 1, say: 'Ich spüle nicht gern.', hint: '“不喜欢”是 nicht gern' },
        { line: 4, de: 'ich räume lieber auf.', zh: '我更愿意收拾。', v: 'lieber', no: ['gern', 'nicht'], sj: 'ich', row: 2, say: 'Ich räume lieber auf.', hint: '“更愿意”用 lieber' },
      ],
      example: 'Was machst du gern?' },
    { key: 'wo', after: 6, kind: 'tip', shelf: 'grammar', title: 'gern 放哪', points: [['中文先说“喜欢”，再说“看书”。德语倒过来，先说动词。', 'Ich lese **gern**.', '我喜欢看书。'], ['动词后面还有东西，gern 放在它前面。', 'Ich höre **gern** Musik.', '我喜欢听音乐。'], ['可分动词的前缀还在最后。', 'Ich räume **gern** auf.', '我喜欢收拾。']] },
    { key: 'plan', after: 7, kind: 'tip', title: 'Putzplan', points: ['合租公寓常贴一张值日表，叫 Putzplan。写着哪一周谁打扫哪里。', 'putzen 是打扫，Plan 是计划。看最后那个词，所以是 der Putzplan。'] },
    { key: 'ue', after: 4, kind: 'pron', title: 'ü 的长和短', points: ['spülen 的 ü 读长：嘴唇收圆，舌头停在 i 的位置，把音拉住。', 'Küche 的 ü 读短：嘴形一样，发完马上接后面的 ch。'], pairs: ['spülen', 'früh', 'die Küche', 'fünf'], mouths: ['Ü', 'Ü', 'Ü', 'Ü'], example: 'Spülst du gern?' },
  ],
  wordPack: {
    id: 'hobbys', title: '爱好', refs: [], inText: [],
    groups: [
      { title: '动起来', rule: 'Fußball 前面不加冠词：Ich spiele gern Fußball.' },
      { title: '坐下来', rule: 'sehen 要换元音：Tom sieht gern Filme.' },
    ],
    items: [[0, 'Fußball spielen', '踢足球'], [0, 'schwimmen', '游泳'], [0, 'tanzen', '跳舞'], [0, 'joggen', '慢跑'],
      [1, 'Musik hören', '听音乐'], [1, 'Filme sehen', '看电影'], [1, 'Gitarre spielen', '弹吉他'], [1, 'Fotos machen', '拍照']].map(([g, de, zh]) => ({ g, n: '', de, zh })),
    exercises: [
      { ...match('p1', [['Fußball spielen', '踢足球'], ['schwimmen', '游泳'], ['tanzen', '跳舞'], ['joggen', '慢跑']]), g: 0 },
      listen('p2', 'Lena', 'schwimmen', '听到的是哪个？', ['游泳', '跳舞', '慢跑'], { g: 0 }),
      { ...match('p3', [['Musik hören', '听音乐'], ['Filme sehen', '看电影'], ['Gitarre spielen', '弹吉他'], ['Fotos machen', '拍照']]), g: 1 },
      listen('p4', 'Lena', 'Gitarre spielen', '听到的是哪个？', ['弹吉他', '踢足球', '拍照'], { g: 1 }),
    ],
  },
  exercises: [
    match('x1', [['gern', '喜欢'], ['der Plan', '计划'], ['die Schere', '剪刀'], ['der Stein', '石头'], ['hören', '听']]),
    choice('x2', '“我喜欢做饭。” Ich koche ___.', ['gern', 'gut', 'nicht'], { hint: '“喜欢做”，在动词后面加 gern' }),
    choice('x3', '“Tom 不喜欢洗碗。” Tom spült ___ gern.', ['nicht', 'kein', 'lieber'], { hint: '否定 gern，用 nicht' }),
    choice('x4', '“Lena 更愿意收拾。” Lena räumt ___ auf.', ['lieber', 'nicht', 'immer'], { hint: '“更愿意”用 lieber' }),
    choice('x5', '“我喜欢听音乐。”', ['Ich höre gern Musik.', 'Ich gern höre Musik.'], { hint: '动词放第二位，gern 放在动词后面' }),
    choice('x6', 'Lena ___ gern.', ['liest', 'lest', 'lese'], { hint: '照着 er liest，e 变成 ie' }),
    choice('x7', 'Tom ___ gern fern.', ['sieht', 'seht', 'sehe'], { hint: 'fernsehen：er sieht … fern' }),
    assemble('x8', '我不喜欢洗碗。', 'Ich spüle nicht gern.', ['kein', 'spülst'], '动词第二，nicht gern 放在动词后面。'),
    assemble('x9', '你喜欢做什么？', 'Was machst du gern?', ['lieber', 'mache'], '疑问词第一，动词第二。'),
    assemble('x10', '我更愿意看书。', 'Ich lese lieber.', ['liest', 'nicht'], 'lieber 也放在动词后面。'),
    listen('x11', 'Lena', 'Ich spiele gern Fußball.', '这句话的意思是：', ['喜欢踢足球', '不喜欢踢足球', '更愿意踢足球']),
    listen('x12', 'Lena', 'Tom kocht lieber.', '这句话的意思是：', ['Tom 更愿意做饭', 'Tom 不喜欢做饭', 'Tom 今天做饭']),
  ],
  dictation: [1, 4, 6, 13],
  shadow: [6, 11, 13],
  speak: [
    reply('s1', '说你喜欢看书。', ['Ich lese gern.'], ['Tom', 'Lin, was machst du gern?']),
    reply('s2', '说不喜欢，你更愿意做饭。', ['Nein, ich koche lieber.', 'Ich koche lieber.', 'Nein. Ich koche lieber.'], ['Lena', 'Spülst du gern?']),
    reply('s3', '问 Lena 喜不喜欢听音乐。', ['Hörst du gern Musik?', 'Lena, hörst du gern Musik?']),
  ],
  reviews: [
    reply('r1', '“我喜欢做饭。”', ['Ich koche gern.']),
    reply('r2', '“我不喜欢洗碗。”', ['Ich spüle nicht gern.']),
    reply('r3', '“你喜欢做什么？”', ['Was machst du gern?']),
  ],
  reading: {
    title: '贴在冰箱上的值日表', kind: 'read',
    lines: [
      line('Lena', 'Der Putzplan', '值日表'),
      line('Lena', 'Montag: Lin spült.', '星期一：Lin 洗碗。'),
      line('Lena', 'Mittwoch: Lena putzt das Bad.', '星期三：Lena 打扫浴室。'),
      line('Lena', 'Freitag: Tom, der Müll!', '星期五：Tom，倒垃圾！'),
      line('Lena', 'Sonntag: frei!', '星期天：休息！'),
      line('Tom', 'Ich koche lieber!', '我更愿意做饭！'),
    ],
    newWords: [
      { de: 'der Putzplan', zh: '值日表', forms: ['putzplan'] },
      { de: 'das Bad', zh: '浴室', forms: ['bad'] },
      { de: 'der Müll', zh: '垃圾', forms: ['müll'] },
      { de: 'putzen', zh: '打扫', forms: ['putzt'] },
      { de: 'frei', zh: '空着、休息', forms: ['frei'] },
    ],
    question: choice('q', 'Wer putzt am Mittwoch?', ['Lena', 'Lin', 'Tom'], { quote: 2 }),
  },
};

/** können：六个人称 + 句末的动词原形。句末那一格开头带 END（看不见的记号）：念的时候和前面一格连起来（rowSay）。 */
const KANN = ['kann', 'kannst', 'kann', 'können', 'könnt', 'können'], MOECHTE = ['möchte', 'möchtest', 'möchte', 'möchten', 'möchtet', 'möchten'];
const KANN_15 = { head: ['', 'können', '句末'], rows: PERS.map((p, i) => [p, KANN[i], END + ['mitkommen', 'spülen', 'kochen', 'lernen', 'lesen', 'essen'][i]]) };
const LESSON_15 = {
  id: 'sl-15', version: 1, unit: 5, n: 17, days: 2,
  title: '去看电影', titleDe: 'Kannst du am Samstag?',
  scene: '星期三晚上，合租公寓的走廊。Lin 拿着手机，敲 Lena 的门。',
  canDo: ['约人一起去', '答应，或者婉拒'],
  canEg: [0, 3],
  role: 'Lin', cast: ['Lena', 'Tom'],
  lines: [
    line('Lin', 'Lena, möchtest du ins Kino gehen?', 'Lena，想去看电影吗？'),
    line('Lena', 'Ja, gern! Wann?', '好啊！什么时候？'),
    line('Lin', 'Am Freitag?', '星期五？'),
    line('Lena', 'Am Freitag kann ich leider nicht. Mia kommt.', '星期五我去不了，可惜。Mia 要来。'),
    line('Lin', 'Kannst du am Samstag?', '那星期六行吗？'),
    line('Lena', 'Ja, am Samstag kann ich mitkommen!', '行，星期六我能去！'),
    line('Lin', 'Toll! Ich kaufe die Karten. Kannst du um sieben fertig sein?', '太棒了！我来买票。你七点能准备好吗？'),
    line('Lena', 'Um sieben? Der Film fängt um acht an!', '七点？电影八点才开始！'),
    line('Lin', 'Ja. Aber du bist nie pünktlich!', '对。可你从来不准时！'),
    line('Tom', 'Kino? Am Samstag kann ich auch! Ich kann immer!', '看电影？星期六我也行！我什么时候都行！'),
    line('Lena', 'Schön! Dann kannst du am Samstag spülen.', '太好了！那你星期六可以洗碗。'),
    line('Tom', 'Am Samstag? Äh, leider kann ich nicht.', '星期六？呃，可惜我不行。'),
  ],
  preview: [
    { de: 'das Kino', zh: '电影院', line: 0, pic: 'kino', pl: 'Kinos' },
    { de: 'gehen', zh: '去、走', line: 0, pic: 'gehen' },
    { de: 'können', zh: '能、可以；会', line: 3 },
    { de: 'leider', zh: '可惜', line: 3 },
    { de: 'kaufen', zh: '买', line: 6 },
    { de: 'die Karte', zh: '票', line: 6, pic: 'karte', pl: 'Karten' },
    { de: 'der Film', zh: '电影', line: 7, pic: 'film', pl: 'Filme' },
    { de: 'pünktlich', zh: '准时', line: 8, pic: 'puenktlich' },
  ],
  listenQuestion: choice('hq', 'Lin 约 Lena 去哪儿？', ['电影院', '面包店', '图书馆'], { key: 0, from: [0] }),
  listenMore: [
    choice('hq2', 'Lena 星期五为什么去不了？', ['Mia kommt.', 'Sie hat Prüfung.', 'Sie ist müde.'], { from: [3] }),
    choice('hq3', '电影几点开始？', ['um acht Uhr', 'um sieben Uhr', 'um neun Uhr'], { from: [7] }),
    choice('hq4', 'Lin 为什么要 Lena 七点准备好？', ['Lena ist nie pünktlich.', 'Der Film fängt um sieben an.', 'Lin ist müde.'], { from: [6, 7, 8] }),
  ],
  words: [
    { id: 'w259', de: 'können', zh: '能、可以；会', pos: 'v.', line: 3, form: 'kann' },
    { id: 'w376', de: 'das Kino', zh: '电影院', line: 0, form: 'Kino' },
    { id: 'w104', de: 'gehen', zh: '去、走', pos: 'v.', line: 0, form: 'gehen' },
    { id: 'w354', de: 'leider', zh: '可惜', pos: 'adv.', line: 3, form: 'leider' },
    { id: 'w111', de: 'kaufen', zh: '买', pos: 'v.', line: 6, form: 'kaufe' },
    { id: 'w373', de: 'die Karte', zh: '票', line: 6, form: 'Karten' },
    { id: 'w366', de: 'der Film', zh: '电影', line: 7, form: 'Film' },
    { de: 'pünktlich', zh: '准时', pos: 'adj.', line: 8, form: 'pünktlich' },
  ],
  phrases: [
    { de: 'ins Kino gehen', zh: '去看电影' }, { de: 'Kannst du am Samstag?', zh: '你星期六行吗？' }, { de: 'Ich kann leider nicht.', zh: '可惜我不行。' },
  ],
  gloss: {
    lena: '人名', 'möchtest': '想要（du 用 möchtest，原形 möchten）', du: '你', ins: '= in das；ins Kino gehen = 去看电影', kino: 'das Kino 电影院', gehen: '去、走', ja: '是、好', gern: 'Ja, gern! = 好啊', wann: '什么时候', am: 'am Freitag = 在星期五', freitag: 'der Freitag 星期五',
    kann: '能、可以（ich 和 er / sie 用 kann，原形 können）', ich: '我', leider: '可惜', nicht: '不', mia: '人名（Lena 的妹妹）', kommt: '来（原形 kommen）', kannst: '能、可以（du 用 kannst，原形 können）', samstag: 'der Samstag 星期六', mitkommen: '一起来', toll: '太棒了',
    kaufe: '买（ich 用 kaufe，原形 kaufen）', die: '定冠词（阴性；复数）', karten: 'die Karten 票（die Karte 的复数）', um: '在……点', sieben: '七', fertig: '好了、准备好了', sein: '是（原形）', der: '定冠词（阳性）', film: 'der Film 电影', 'fängt': 'anfangen 开始：er fängt … an', acht: '八', an: 'anfangen 的前缀，放在句末',
    aber: '但是', bist: '是（du 用 bist）', nie: '从不', 'pünktlich': '准时', auch: '也', immer: '总是', 'schön': '真好', dann: '那么', 'spülen': '洗碗', 'äh': '呃',
    hallo: '你好', ihr: '你们；ihr zwei = 你们两个', zwei: '二', neun: '九', gut: '好', noch: '还', lernen: '学习', treffpunkt: 'der Treffpunkt 碰头的地方', haltestelle: 'die Haltestelle 车站', halb: '半；halb neun = 八点半', 'spüle': '洗碗（ich 用 spüle，原形 spülen）', 'möchte': '想要（ich 用 möchte）', popcorn: 'das Popcorn 爆米花',
  },
  cards: [
    { key: 'ins', after: 1, kind: 'tip', shelf: 'grammar', title: 'ins 和 im', points: [['去电影院，用 ins。', 'Ich gehe **ins** Kino.', '我去电影院。'], ['人在电影院里，用 im。', 'Ich bin **im** Kino.', '我在电影院。'], 'ins 是 in das 合成的，im 是 in dem 合成的。这两句先整句记。'] },
    { key: 'leider', after: 3, kind: 'tip', title: '怎么说“去不了”', points: [['直接说 Nein 有点硬。加一个 leider，意思是“可惜”。', 'Am Freitag kann ich **leider** nicht.', '可惜星期五我不行。'], ['后面补一句原因，或者说个能行的时间。', 'Kannst du am Samstag?', '你星期六行吗？']] },
    { key: 'ton', after: 4, kind: 'pron', title: '句子的语调', points: ['问“是不是”，句子最后往上走 ↗。', '有疑问词的问句，最后往下走 ↘。', '普通的句子，最后也往下走 ↘。'], pairs: ['Kannst du am Samstag?', 'Wann kommst du?', 'Ich komme mit.'], example: 'Kannst du am Samstag?' },
    { key: 'koennen', after: 10, kind: 'grammar', title: 'können', points: [['ich 和 er / sie 都用 kann，后面不加词尾。', 'Ich **kann** immer.', '我什么时候都行。'], ['du 用 kannst。', '**Kannst** du am Samstag?', '你星期六行吗？'], ['还有一个动词，就用原形，放到句子最后。', 'Dann **kannst** du am Samstag **spülen**.', '那你星期六可以洗碗。'], ['事情已经说清楚了，最后那个动词可以不说。', 'Am Freitag **kann** ich nicht.', '星期五我不行。']], table: KANN_15, on: [0, 1],
      drill: [
        { line: 3, de: 'Am Freitag kann ich leider nicht.', zh: '可惜星期五我不行。', v: 'kann', no: ['kannst', 'können'], sj: 'ich', row: 0, col: 1, hint: '主语是 ich，用 kann' },
        { line: 4, de: 'Kannst du am Samstag?', zh: '你星期六行吗？', v: 'Kannst', no: ['Kann', 'Können'], sj: 'du', row: 1, col: 1, hint: '主语是 du，用 kannst' },
        { line: 5, de: 'am Samstag kann ich mitkommen!', zh: '星期六我能去！', v: 'mitkommen', no: ['komme mit', 'mitkomme'], sj: 'ich', row: 0, col: 2, say: 'ich kann mitkommen', hint: '句末放动词原形：mitkommen' },
        { line: 10, de: 'Dann kannst du am Samstag spülen.', zh: '那你星期六可以洗碗。', v: 'spülen', no: ['spülst', 'spüle'], sj: 'du', row: 1, col: 2, say: 'du kannst spülen', hint: '句末放动词原形：spülen' },
      ],
      example: 'Ich kann um sieben fertig sein.' },
    { key: 'rahmen', after: 10, kind: 'tip', shelf: 'grammar', title: '句框', points: [['可分动词是这样：会变的放第二位，前缀放最后。', 'Ich **stehe** um sieben **auf**.', '我七点起床。'], ['können 也是这样：kann 放第二位，另一个动词放最后。', 'Ich **kann** um sieben **aufstehen**.', '我能七点起床。'], 'aufstehen 放在最后时不用变，所以又合成一个词。', '前后两半把别的词框在中间，这种语序叫句框。'] },
    { key: 'moechte', after: 11, kind: 'tip', shelf: 'grammar', title: 'möchten 也一样', points: [['möchte 放第二位，另一个动词放最后。', 'Ich **möchte** ins Kino **gehen**.', '我想去看电影。'], ['du 用 möchtest。', '**Möchtest** du mitkommen?', '你想一起来吗？'], ['点单的时候，最后那个动词不用说。', 'Ich **möchte** einen Kaffee.', '我要一杯咖啡。']] },
  ],
  wordPack: {
    id: 'antworten', title: '回应邀请', refs: [], inText: [],
    groups: [{ title: '答应' }, { title: '去不了' }],
    items: [[0, 'Ja, gern!', '好啊！'], [0, 'Gute Idee!', '好主意！'], [0, 'Ich komme mit.', '我一起去。'],
      [1, 'Leider nicht.', '可惜不行。'], [1, 'Ich habe keine Zeit.', '我没时间。'], [1, 'Vielleicht am Sonntag.', '也许星期天吧。']].map(([g, de, zh]) => ({ g, n: '', de, zh })),
    exercises: [
      listen('p1', 'Lena', 'Gute Idee!', '她的意思是：', ['好主意', '去不了', '也许吧'], { g: 0 }),
      choice('p2', '你答应一起去，说：', ['Ich komme mit.', 'Leider nicht.', 'Ich habe keine Zeit.'], { g: 1 }),
      { ...match('p3', [['Gute Idee!', '好主意！'], ['Ich komme mit.', '我一起去。'], ['Leider nicht.', '可惜不行。'], ['Vielleicht am Sonntag.', '也许星期天吧。']]), g: 1 },
    ],
  },
  exercises: [
    match('x1', [['gehen', '去'], ['leider', '可惜'], ['kaufen', '买'], ['der Film', '电影'], ['pünktlich', '准时']]),
    choice('x2', 'Am Samstag ___ ich mitkommen.', ['kann', 'kannst', 'können']),
    choice('x3', '___ du am Freitag?', ['Kannst', 'Kann', 'Können']),
    choice('x4', 'Tom ___ gut kochen.', ['kann', 'kannst', 'können'], { hint: 'er 和 ich 一样，用 kann' }),
    choice('x5', 'Kannst du um sieben fertig ___?', ['sein', 'bist', 'ist'], { hint: '句末放动词原形：sein' }),
    choice('x6', 'Ich kann um sieben ___.', ['aufstehen', 'stehe auf', 'aufstehe'], { hint: '放在最后的动词用原形，不分开' }),
    choice('x7', '___ du ins Kino gehen?', ['Möchtest', 'Möchte', 'Möchten']),
    choice('x8', 'Am Samstag gehe ich ___ Kino.', ['ins', 'im', 'am'], { hint: '去电影院，用 ins' }),
    assemble('x9', '星期六我能一起去。', 'Am Samstag kann ich mitkommen.', ['komme', 'kannst'], 'kann 放第二位，mitkommen 放最后。'),
    assemble('x10', '你能七点来吗？', 'Kannst du um sieben kommen?', ['kommst', 'kann'], '问句里 kannst 放最前面，kommen 放最后。'),
    assemble('x11', '可惜星期五我不行。', 'Am Freitag kann ich leider nicht.', ['kein', 'kannst'], 'am Freitag 放第一，kann 放第二。'),
    listen('x12', 'Lena', 'Kannst du am Sonntag?', '听句尾：她在', ['问你行不行', '告诉你她不行'], { hint: '句尾往上走，是在问你' }),
    listen('x13', 'Lena', 'Der Film fängt um Viertel nach acht an.', '几点开始？', ['8:15', '7:45', '8:45']),
  ],
  dictation: [3, 5, 7, 8],
  shadow: [0, 4, 6, 8],
  speak: [
    reply('s1', '答应他，再问什么时候。', ['Ja, gern! Wann?', 'Ja, gern. Wann?', 'Gern! Wann?'], ['Tom', 'Möchtest du ins Kino gehen?']),
    reply('s2', '说可惜星期五不行。', ['Am Freitag kann ich leider nicht.', 'Leider nicht.', 'Ich kann leider nicht.', 'Nein, am Freitag kann ich leider nicht.'], ['Lena', 'Kannst du am Freitag?']),
    reply('s3', '问 Lena 星期六能不能一起去。', ['Kannst du am Samstag mitkommen?', 'Lena, kannst du am Samstag mitkommen?', 'Kannst du am Samstag?']),
  ],
  reviews: [
    reply('r1', '“星期六我能一起去。”', ['Am Samstag kann ich mitkommen.', 'Ich kann am Samstag mitkommen.']),
    reply('r2', '“你星期五行吗？”', ['Kannst du am Freitag?']),
    reply('r3', '“可惜我不行。”', ['Ich kann leider nicht.', 'Leider kann ich nicht.', 'Leider nicht.']),
  ],
  reading: {
    // chat：画成手机群聊（设计第 39 轮）。times 是每条的发送时间，别和题目里的钟点撞上
    title: '三个人的群聊', kind: 'read', chat: { name: 'WG', day: 'Samstag', times: ['16:05', '16:06', '16:08', '16:12'] },
    lines: [
      line('Lin', 'Hallo, ihr zwei! Der Film fängt um neun an, nicht um acht.', '你们两个好！电影九点开始，不是八点。'),
      line('Lena', 'Um neun? Gut! Dann kann ich noch lernen.', '九点？好啊！那我还能学一会儿。'),
      line('Lin', 'Treffpunkt: Haltestelle, um halb neun.', '碰头的地方：车站，八点半。'),
      line('Tom', 'Ich spüle. Aber ich möchte Popcorn!', '我来洗碗。但是我要爆米花！'),
    ],
    newWords: [
      { de: 'der Treffpunkt', zh: '碰头的地方', forms: ['treffpunkt'] },
      { de: 'die Haltestelle', zh: '车站', forms: ['haltestelle'] },
      { de: 'das Popcorn', zh: '爆米花', forms: ['popcorn'] },
    ],
    question: choice('q', 'Der Film fängt um ___ an.', ['neun', 'acht', 'halb neun'], { quote: 0 }),
  },
};

/** 第 4 单元总表的小对话用：wir / ihr 的形式（可分动词只写变位的那一部分）。 */
const INTRO_U4 = { head: ['', 'schlafen', 'essen', 'stehen … auf'],
  rows: PERS.map((p, i) => [p, ['schlafe', 'schläfst', 'schläft', 'schlafen', 'schlaft', 'schlafen'][i], ['esse', 'isst', 'isst', 'essen', 'esst', 'essen'][i], ['stehe', 'stehst', 'steht', 'stehen', 'steht', 'stehen'][i]]) };

export const STORY_LESSONS = [LESSON_1, LESSON_2, LESSON_3, LESSON_4, LESSON_5, LESSON_6, LESSON_7, LESSON_8, LESSON_9, LESSON_10, LESSON_11A, LESSON_11, LESSON_12, LESSON_12A, LESSON_13, LESSON_14, LESSON_15];

// 单元总表：每个单元结束时出一次，把本单元零散学到的语法收成整张表，和小测放在一起
// 复习词卡背面的搭配和例句（2026-11-15 作者定：课文是根，这里是生枝长叶的地方——换地方、换人称、换成问句，让人能举一反三；和课文原句一样的不放）。
// 允许带少量课外常用词，整句都有中文。键是 课号 → 词条。
const WORD_MORE = {
  'sl-01': {
    'neu': { col: [['neu hier', '新来的'], ['ganz neu', '全新的']], ex: [['Bist du auch neu hier?', '你也是新来的吗？'], ['Das Zimmer ist neu.', '房间是新的。'], ['Was ist neu?', '有什么新鲜事？']] },
    'hier': { col: [['Hier, bitte.', '给，请拿好。'], ['hier und da', '这儿那儿、到处']], ex: [['Ich bin hier!', '我在这儿！'], ['Ist Lena hier?', 'Lena 在这儿吗？']] },
    'Wie bitte?': { col: [], ex: [['Wie bitte? Noch einmal, bitte.', '什么？请再说一遍。'], ['Entschuldigung, wie bitte?', '不好意思，您说什么？']] },
    'willkommen': { col: [['Herzlich willkommen!', '热烈欢迎！'], ['Willkommen in Deutschland!', '欢迎来到德国！']], ex: [['Willkommen in der WG!', '欢迎来到合租公寓！'], ['Willkommen, Lin!', '欢迎你，Lin！']] },
    'der Kaffee': { col: [['einen Kaffee trinken', '喝杯咖啡'], ['Kaffee mit Milch', '加奶的咖啡']], ex: [['Ich trinke Kaffee.', '我喝咖啡。'], ['Kaffee oder Tee?', '咖啡还是茶？'], ['Der Kaffee ist gut.', '这咖啡不错。']] },
    'der Bus': { col: [['mit dem Bus', '坐公交车'], ['im Bus', '在公交车上']], ex: [['Der Bus kommt!', '公交车来了！'], ['Wo ist der Bus?', '公交车在哪儿？'], ['Ich bin im Bus.', '我在公交车上。']] },
    'Tschüss!': { col: [['Tschüss, bis später!', '拜，回头见！'], ['Tschüss, bis morgen!', '拜，明天见！']], ex: [['Tschüss, Tom! Bis morgen!', '拜，Tom！明天见！']] },
    'immer': { col: [['immer so', '总是这样'], ['wie immer', '和往常一样']], ex: [['Tom ist immer in der Küche.', 'Tom 总在厨房里。'], ['Kaffee? – Wie immer!', '咖啡？——老样子！']] },
  },
  'sl-02': {
    'woher': { col: [['Woher kommen Sie?', '您从哪里来？']], ex: [['Woher kommt Lena?', 'Lena 是哪里人？'], ['Woher ist das?', '这是哪儿来的？']] },
    'kommen': { col: [['aus China kommen', '来自中国'], ['aus Deutschland kommen', '来自德国']], ex: [['Ich komme aus China.', '我来自中国。'], ['Kommst du aus Deutschland?', '你来自德国吗？'], ['Kommst du? – Ja, ich komme!', '你来吗？——来，我这就来！']] },
    'aus': { col: [['aus China', '来自中国'], ['aus Deutschland', '来自德国'], ['aus Berlin', '来自柏林']], ex: [['Ich bin aus Singapur.', '我是新加坡人。'], ['Lena ist aus Leipzig.', 'Lena 是莱比锡人。']] },
    'aber': { col: [], ex: [['Ich bin neu hier, aber Tom nicht.', '我是新来的，但 Tom 不是。'], ['Ja, aber nicht jetzt.', '好，但不是现在。']] },
    'wohnen': { col: [['in Berlin wohnen', '住在柏林'], ['in Deutschland wohnen', '住在德国'], ['in der WG wohnen', '住在合租公寓']], ex: [['Ich wohne in Berlin.', '我住在柏林。'], ['Wo wohnst du?', '你住哪儿？'], ['Wohnst du auch in der WG?', '你也住合租公寓吗？']] },
    'wo': { col: [['Wo wohnst du?', '你住哪儿？'], ['Wo bist du?', '你在哪儿？']], ex: [['Wo ist der Bus?', '公交车在哪儿？'], ['Wo ist mein Zimmer?', '我的房间在哪儿？'], ['Wo ist das?', '那在哪儿？']] },
    'auch': { col: [['Ich auch!', '我也是！'], ['Ich auch nicht.', '我也不。']], ex: [['Ich komme auch aus Singapur.', '我也来自新加坡。'], ['Kommst du auch?', '你也来吗？']] },
    'richtig': { col: [['Das ist richtig.', '这是对的。'], ['nicht richtig', '不对']], ex: [['Ist das richtig?', '这样对吗？'], ['Ja, richtig!', '对，没错！']] },
  },
  'sl-03': {
    'was': { col: [['Was ist das?', '这是什么？'], ['Was machst du?', '你在做什么？']], ex: [['Was kochst du?', '你在做什么菜？'], ['Was lernst du?', '你在学什么？']] },
    'studieren': { col: [['Medizin studieren', '学医'], ['in Berlin studieren', '在柏林上大学']], ex: [['Ich studiere in Deutschland.', '我在德国上大学。'], ['Studierst du auch?', '你也是大学生吗？'], ['Was studiert Tom?', 'Tom 学什么专业？']] },
    'lernen': { col: [['Deutsch lernen', '学德语'], ['viel lernen', '学得很多']], ex: [['Ich lerne Deutsch.', '我在学德语。'], ['Lernst du auch Deutsch?', '你也在学德语吗？'], ['Wir lernen zusammen.', '我们一起学。']] },
    'schon': { col: [['schon lange', '已经很久了'], ['Schon gut!', '好了好了，没事。']], ex: [['Tom ist schon hier.', 'Tom 已经到了。'], ['Ich wohne schon zwei Jahre hier.', '我在这儿住了两年了。']] },
    'sechs': { col: [['Zimmer sechs', '六号房间'], ['um sechs', '六点钟']], ex: [['Ich wohne in Zimmer sechs.', '我住六号房间。'], ['Der Bus kommt um sechs.', '公交车六点来。']] },
    'das Jahr': { col: [['ein Jahr', '一年'], ['zwei Jahre', '两年'], ['dieses Jahr', '今年']], ex: [['Ich bin ein Jahr hier.', '我在这儿待一年。'], ['Lena wohnt schon drei Jahre hier.', 'Lena 在这儿住了三年了。']] },
    'kochen': { col: [['zusammen kochen', '一起做饭'], ['Kaffee kochen', '煮咖啡']], ex: [['Ich koche, du spülst.', '我做饭，你洗碗。'], ['Was kochst du heute?', '你今天做什么菜？'], ['Wir kochen zusammen.', '我们一起做饭。']] },
    'gut': { col: [['sehr gut', '很好'], ['Alles gut?', '一切都好吗？']], ex: [['Das ist gut.', '这很好。'], ['Der Kaffee ist sehr gut.', '咖啡很好喝。'], ['Ja, alles gut.', '嗯，都好。']] },
  },
  'sl-04': {
    'Herr': { col: [['Herr und Frau Krause', 'Krause 先生和太太']], ex: [['Wo ist Herr Krause?', 'Krause 先生在哪儿？'], ['Entschuldigung, Herr Krause!', '打扰一下，Krause 先生！']] },
    'Guten Tag!': { col: [['Guten Morgen!', '早上好！'], ['Guten Abend!', '晚上好！']], ex: [['Guten Tag, Frau Vogel!', '您好，Vogel 女士！'], ['Guten Tag. Mein Name ist Lin.', '您好，我叫 Lin。']] },
    'der Name': { col: [['Wie ist Ihr Name?', '您贵姓？'], ['Wie ist dein Name?', '你叫什么名字？']], ex: [['Mein Name ist Lin.', '我叫 Lin。'], ['Der Name ist richtig.', '名字是对的。']] },
    'das Zimmer': { col: [['mein Zimmer', '我的房间'], ['ein Zimmer in der WG', '合租公寓里的一个房间']], ex: [['Das ist mein Zimmer.', '这是我的房间。'], ['Wo ist Zimmer vier?', '四号房间在哪儿？'], ['Ist das dein Zimmer?', '这是你的房间吗？']] },
    'der Schlüssel': { col: [['mein Schlüssel', '我的钥匙']], ex: [['Wo ist mein Schlüssel?', '我的钥匙在哪儿？'], ['Das ist nicht mein Schlüssel.', '这不是我的钥匙。'], ['Ist das Ihr Schlüssel?', '这是您的钥匙吗？']] },
    'nicht': { col: [['nicht gut', '不好'], ['nicht hier', '不在这儿'], ['noch nicht', '还没有']], ex: [['Ich bin nicht neu hier.', '我不是新来的。'], ['Das ist nicht richtig.', '这不对。'], ['Ich wohne nicht hier.', '我不住这儿。']] },
    'da': { col: [['Ich bin gleich da.', '我马上到。'], ['Wer ist da?', '谁在那儿？']], ex: [['Ist Lena da?', 'Lena 在吗？'], ['Ich bin da!', '我在！']] },
    'Auf Wiedersehen!': { col: [['Vielen Dank und auf Wiedersehen!', '多谢，再见！']], ex: [['Auf Wiedersehen, Frau Vogel!', '再见，Vogel 女士！'], ['Danke schön. Auf Wiedersehen!', '非常感谢，再见！']] },
  },
  'sl-05': {
    'kosten': { col: [['Was kostet das?', '这个多少钱？'], ['Das kostet viel.', '这个很贵。']], ex: [['Was kostet der Kaffee?', '咖啡多少钱？'], ['Was kostet das Zimmer?', '房间多少钱？']] },
    'das Brot': { col: [['Brot und Butter', '面包和黄油'], ['das Brot hier', '这里的面包']], ex: [['Das Brot ist sehr gut.', '这面包很好。'], ['Wo ist das Brot?', '面包在哪？']] },
    'die Brezel': { col: [['Brezel und Kaffee', '碱水结配咖啡'], ['die Brezel hier', '这个碱水结']], ex: [['Was kostet die Brezel?', '碱水结多少钱？'], ['Die Brezel ist sehr gut.', '这个碱水结很好。']] },
    'der Kuchen': { col: [['Kaffee und Kuchen', '咖啡配蛋糕（德国人的下午茶）'], ['der Kuchen von Tom', 'Tom 做的蛋糕']], ex: [['Wo ist der Kuchen?', '蛋糕在哪？'], ['Tom, der Kuchen ist sehr gut!', 'Tom，蛋糕很好吃！']] },
    'die Tüte': { col: [['Tüte? Ja, bitte.', '要袋子吗？——要。'], ['die Tüte hier', '这个袋子']], ex: [['Die Tüte kostet zwanzig Cent.', '袋子二十分。'], ['Wo ist die Tüte?', '袋子在哪？']] },
    'der Euro': { col: [['zwei Euro fünfzig', '2.50 欧'], ['zehn Euro', '十欧（Euro 不加复数词尾）']], ex: [['Das Brot kostet drei Euro.', '面包三欧。'], ['Das macht zwanzig Euro.', '一共二十欧。']] },
    'der Cent': { col: [['fünfzig Cent', '五十分'], ['zwei Euro und zehn Cent', '两欧零十分']], ex: [['Das kostet nur fünfzig Cent.', '这个只要五十分。'], ['Die Tüte kostet zehn Cent.', '袋子十分。']] },
    'heute': { col: [['heute Morgen', '今天早上'], ['bis heute', '到今天为止']], ex: [['Heute ist Lena nicht da.', '今天 Lena 不在。'], ['Ich koche heute.', '今天我做饭。']] },
    'sehr': { col: [['sehr gut', '很好'], ['Danke sehr!', '非常感谢！']], ex: [['Tom kocht sehr gut.', 'Tom 做饭很好。'], ['Das Zimmer ist sehr sauber.', '房间很干净。']] },
    'Das macht …': { col: [['Das macht zusammen zehn Euro.', '一共十欧。'], ['Was macht das?', '一共多少钱？']], ex: [['Das macht zwei Euro fünfzig.', '一共两欧五十。'], ['Das macht zwölf Euro, bitte.', '一共十二欧。']] },
  },
  'sl-06': {
    'möchten': { col: [['Ich möchte zahlen.', '我想结账。'], ['Was möchtest du?', '你想要什么？']], ex: [['Ich möchte ein Brötchen.', '我要一个小面包。'], ['Möchtest du eine Cola?', '你要可乐吗？']] },
    'zahlen': { col: [['Zahlen, bitte!', '买单！'], ['zusammen zahlen', '一起付']], ex: [['Ich zahle heute.', '今天我付。'], ['Tom zahlt nie.', 'Tom 从来不付钱。']] },
    'die Tasse': { col: [['eine Tasse Tee', '一杯茶'], ['die Tasse hier', '这个杯子']], ex: [['Ich möchte eine Tasse Tee.', '我要一杯茶。'], ['Die Tasse ist nicht sauber.', '杯子不干净。']] },
    'das Stück': { col: [['ein Stück Brot', '一块面包'], ['zwei Stück Kuchen', '两块蛋糕（Stück 作量词不变复数）']], ex: [['Ich möchte ein Stück Brot.', '我要一块面包。'], ['Ein Stück Kuchen kostet drei Euro.', '一块蛋糕三欧。']] },
    'das Wasser': { col: [['ein Glas Wasser', '一杯水'], ['stilles Wasser', '不带气的水']], ex: [['Das Wasser kostet zwei Euro.', '水两欧。'], ['Möchtest du Wasser oder Cola?', '你要水还是可乐？']] },
    'zusammen': { col: [['Zusammen, bitte.', '一起付。'], ['Hallo zusammen!', '大家好！']], ex: [['Wir zahlen zusammen.', '我们一起付。'], ['Wir kochen heute zusammen.', '我们今天一起做饭。']] },
    'getrennt': { col: [['Getrennt, bitte.', '分开付。'], ['getrennt zahlen', '分开付']], ex: [['Wir zahlen getrennt.', '我们各付各的。'], ['Zusammen? Nein, getrennt.', '一起吗？不，分开。']] },
    'oder': { col: [['Kaffee oder Tee?', '咖啡还是茶？'], ['Ja oder nein?', '是还是不是？']], ex: [['Kommst du aus China oder aus Japan?', '你来自中国还是日本？'], ['Möchtest du Brot oder Kuchen?', '你要面包还是蛋糕？']] },
    'wirklich': { col: [['Wirklich?', '真的吗？'], ['wirklich gut', '真的很好']], ex: [['Der Kuchen ist wirklich gut.', '蛋糕真的很好吃。'], ['Kommst du wirklich aus Köln?', '你真的是科隆人？']] },
    'der Geldbeutel': { col: [['mein Geldbeutel', '我的钱包'], ['der Geldbeutel von Tom', 'Tom 的钱包']], ex: [['Wo ist mein Geldbeutel?', '我的钱包在哪？'], ['Der Geldbeutel ist neu.', '这钱包是新的。']] },
  },
  'sl-07': {
    'das Pfand': { col: [['mit Pfand', '带押金'], ['ohne Pfand', '不带押金']], ex: [['Ist das mit Pfand?', '这个带押金吗？'], ['Das Pfand kostet fünfundzwanzig Cent.', '押金二十五分。']] },
    'die Flasche': { col: [['eine Flasche Wasser', '一瓶水'], ['eine Flasche Cola', '一瓶可乐']], ex: [['Ich möchte eine Flasche Wasser.', '我要一瓶水。'], ['Die Flasche ist nicht da.', '瓶子不在这。']] },
    'der Fehler': { col: [['ein Fehler', '一个错误'], ['mein Fehler', '我的错']], ex: [['Das ist mein Fehler.', '是我的错。'], ['Ist hier ein Fehler?', '这里有错吗？']] },
    'das Geld': { col: [['viel Geld', '很多钱'], ['kein Geld', '没钱']], ex: [['Das kostet viel Geld.', '这要花很多钱。'], ['Tom, wo ist das Geld?', 'Tom，钱呢？']] },
    'das Problem': { col: [['ein Problem', '一个问题'], ['Was ist das Problem?', '问题出在哪？']], ex: [['Das ist kein Problem.', '这不是问题。'], ['Ist das ein Problem?', '这有问题吗？']] },
    'verstehen': { col: [['Ich verstehe.', '我明白了。'], ['Ich verstehe nicht.', '我不明白。']], ex: [['Verstehst du das?', '你明白吗？'], ['Tom versteht Lena nicht.', 'Tom 不懂 Lena。']] },
    'zurück': { col: [['Geld zurück', '退钱'], ['Ich bin zurück!', '我回来了！']], ex: [['Lena ist zurück.', 'Lena 回来了。'], ['Zwei Euro zurück.', '找您两欧。']] },
    'der Automat': { col: [['der Pfandautomat', '退瓶机'], ['der Kaffeeautomat', '咖啡机']], ex: [['Wo ist der Automat?', '机器在哪？'], ['Der Automat ist kaputt.', '机器坏了。']] },
    'stehen': { col: [['Was steht hier?', '这上面写的什么？'], ['Hier steht mein Name.', '这上面写着我的名字。']], ex: [['Hier steht: Zimmer drei.', '这上面写着：三号房间。'], ['Was steht da?', '那上面写的什么？']] },
  },
  'sl-08': {
    'dein': { col: [['dein Name', '你的名字'], ['dein Zimmer', '你的房间']], ex: [['Ist das dein Schlüssel?', '这是你的钥匙吗？'], ['Wie ist dein Name?', '你叫什么名字？']] },
    'der Joghurt': { col: [['ein Joghurt', '一盒酸奶'], ['der Joghurt hier', '这盒酸奶']], ex: [['Der Joghurt ist lecker.', '酸奶很好吃。'], ['Wo ist mein Joghurt?', '我的酸奶呢？']] },
    'weg': { col: [['schon weg', '已经走了、已经没了'], ['Mein Geld ist weg.', '我的钱没了。']], ex: [['Lena ist schon weg.', 'Lena 已经走了。'], ['Mein Schlüssel ist weg!', '我的钥匙不见了！']] },
    'der Löffel': { col: [['ein Löffel', '一把勺子'], ['mein Löffel', '我的勺子']], ex: [['Wo ist der Löffel?', '勺子在哪？'], ['Der Löffel ist nicht sauber.', '勺子不干净。']] },
    'das Fach': { col: [['mein Fach', '我那格'], ['das Fach im Kühlschrank', '冰箱里的格子']], ex: [['Das ist dein Fach.', '这是你那格。'], ['Mein Fach ist leer.', '我那格是空的。']] },
    'der Kühlschrank': { col: [['im Kühlschrank', '在冰箱里'], ['der Kühlschrank in der WG', '合租公寓的冰箱']], ex: [['Der Kühlschrank ist leer.', '冰箱空了。'], ['Mein Joghurt ist im Kühlschrank.', '我的酸奶在冰箱里。']] },
    'leer': { col: [['ganz leer', '全空了'], ['leer und sauber', '空的、干净的']], ex: [['Die Flasche ist leer.', '瓶子空了。'], ['Mein Geldbeutel ist leer.', '我的钱包空了。']] },
    'lecker': { col: [['sehr lecker', '很好吃'], ['Lecker!', '好吃！']], ex: [['Der Kuchen ist lecker.', '蛋糕很好吃。'], ['Ist der Joghurt lecker?', '酸奶好吃吗？']] },
  },
  'sl-09': {
    'haben': { col: [['Zeit haben', '有空'], ['ein Zimmer haben', '有个房间']], ex: [['Ich habe einen Bruder.', '我有一个兄弟。'], ['Hast du ein Foto?', '你有照片吗？']] },
    'die Familie': { col: [['meine Familie', '我的家人'], ['Familie Vogel', '沃格尔一家']], ex: [['Meine Familie wohnt in Singapur.', '我家住在新加坡。'], ['Das ist meine Familie.', '这是我的家人。']] },
    'das Foto': { col: [['das Foto hier', '这张照片'], ['ein Foto von Mia', '一张 Mia 的照片']], ex: [['Das Foto ist schön.', '这张照片很好看。'], ['Ist das ein Foto von Mia?', '这是 Mia 的照片吗？']] },
    'die Mutter': { col: [['meine Mutter', '我妈妈'], ['die Mutter von Tom', 'Tom 的妈妈']], ex: [['Meine Mutter kocht sehr gut.', '我妈妈做饭很好吃。'], ['Wo wohnt deine Mutter?', '你妈妈住哪？']] },
    'der Vater': { col: [['mein Vater', '我爸爸'], ['Vater und Mutter', '爸爸和妈妈']], ex: [['Mein Vater kommt aus Leipzig.', '我爸爸是莱比锡人。'], ['Wo wohnt dein Vater?', '你爸爸住哪？']] },
    'der Bruder': { col: [['mein Bruder', '我的兄弟'], ['der Bruder von Lena', 'Lena 的兄弟']], ex: [['Mein Bruder wohnt in Köln.', '我兄弟住在科隆。'], ['Hast du einen Bruder?', '你有兄弟吗？']] },
    'die Schwester': { col: [['meine Schwester', '我的姐妹'], ['die Schwester von Lena', 'Lena 的妹妹']], ex: [['Meine Schwester ist sechzehn.', '我妹妹十六岁。'], ['Ich habe eine Schwester.', '我有一个姐妹。']] },
    'der Freund': { col: [['mein Freund', '我男朋友（也可指好朋友）'], ['ein Freund von Tom', 'Tom 的一个朋友']], ex: [['Hast du einen Freund?', '你有男朋友吗？'], ['Das ist Tom, ein Freund.', '这是 Tom，一个朋友。']] },
    'wer': { col: [['Wer ist das?', '这是谁？'], ['Wer kommt?', '谁来？']], ex: [['Wer ist dein Vater?', '哪个是你爸爸？'], ['Wer hat einen Löffel?', '谁有勺子？']] },
    'nur': { col: [['nur zwei Euro', '只要两欧'], ['nur heute', '只有今天']], ex: [['Das ist nur Tom.', '那只是 Tom。'], ['Ich habe nur eine Schwester.', '我只有一个姐妹。']] },
  },
  'sl-10': {
    'das Fahrrad': { col: [['Fahrrad fahren', '骑自行车'], ['das Fahrrad von Tom', 'Tom 的自行车']], ex: [['Mein Fahrrad ist kaputt.', '我的自行车坏了。'], ['Das Fahrrad ist schnell.', '这辆自行车很快。']] },
    'das Rad': { col: [['zwei Räder', '两个轮子'], ['mein Rad', '我的车（口语）']], ex: [['Das Fahrrad hat zwei Räder.', '自行车有两个轮子。'], ['Mein Rad ist neu.', '我的车是新的。']] },
    'die Bremse': { col: [['die Bremsen', '刹车（常用复数）'], ['die Bremse hier', '这个刹车']], ex: [['Die Bremsen sind kaputt.', '刹车坏了。'], ['Die Bremse ist neu.', '刹车是新的。']] },
    'ein bisschen': { col: [['ein bisschen alt', '有点旧、有点老'], ['ein bisschen teuer', '有点贵']], ex: [['Ich lerne ein bisschen Deutsch.', '我学一点德语。'], ['Der Kaffee ist ein bisschen teuer.', '这咖啡有点贵。']] },
    'der Fuß': { col: [['zu Fuß', '走路、步行'], ['die Füße', '双脚']], ex: [['Ich komme zu Fuß.', '我走路来。'], ['Die Füße sind die Bremsen!', '脚就是刹车！']] },
    'alt': { col: [['sehr alt', '很旧'], ['zwanzig Jahre alt', '二十岁']], ex: [['Wie alt bist du?', '你多大？'], ['Das Fahrrad ist sehr alt.', '这辆车很旧。']] },
    'schnell': { col: [['sehr schnell', '很快'], ['Schnell!', '快！']], ex: [['Komm schnell!', '快来！'], ['Der Bus ist schnell.', '公交车很快。']] },
    'kaputt': { col: [['ganz kaputt', '彻底坏了'], ['Das ist kaputt.', '这个坏了。']], ex: [['Der Automat ist kaputt.', '机器坏了。'], ['Mein Rad ist kaputt.', '我的车坏了。']] },
    'verkaufen': { col: [['das Fahrrad verkaufen', '卖自行车'], ['billig verkaufen', '便宜卖']], ex: [['Ich verkaufe mein Fahrrad.', '我要卖我的自行车。'], ['Tom verkauft das Fahrrad.', 'Tom 在卖那辆车。']] },
    'billig': { col: [['sehr billig', '很便宜'], ['billig und gut', '又便宜又好']], ex: [['Das Brot ist billig.', '面包很便宜。'], ['Ist das billig?', '这个便宜吗？']] },
  },
  'sl-11a': {
    'der Montag': { col: [['am Montag', '在星期一'], ['von Montag bis Freitag', '从星期一到星期五']], ex: [['Heute ist Montag.', '今天星期一。'], ['Am Montag lerne ich.', '星期一我学习。']] },
    'die Prüfung': { col: [['die Prüfung am Montag', '星期一的考试'], ['Prüfung haben', '有考试']], ex: [['Morgen habe ich Prüfung.', '我明天有考试。'], ['Die Prüfung ist um neun Uhr.', '考试九点开始。']] },
    'wann': { col: [['Wann kommst du?', '你什么时候来？'], ['Wann ist die Prüfung?', '考试什么时候？']], ex: [['Wann kommt der Bus?', '公交什么时候来？'], ['Wann hast du Zeit?', '你什么时候有空？']] },
    'die Uhr': { col: [['um neun Uhr', '九点'], ['Wie viel Uhr ist es?', '几点了？']], ex: [['Es ist acht Uhr.', '八点了。'], ['Um zehn Uhr bin ich zurück.', '我十点回来。']] },
    'der Abend': { col: [['am Abend', '在晚上'], ['heute Abend', '今天晚上']], ex: [['Am Abend koche ich.', '晚上我做饭。'], ['Guten Abend!', '晚上好！']] },
    'die Zeit': { col: [['keine Zeit', '没时间'], ['Zeit haben', '有空']], ex: [['Ich habe keine Zeit.', '我没时间。'], ['Hast du heute Zeit?', '你今天有空吗？']] },
    'der Mai': { col: [['im Mai', '在五月']], ex: [['Im Mai habe ich Zeit.', '五月我有空。'], ['Mia kommt im Mai.', 'Mia 五月来。']] },
    'spülen': { col: [['die Tassen spülen', '洗杯子'], ['am Abend spülen', '晚上洗碗']], ex: [['Ich spüle heute.', '今天我洗碗。'], ['Wer spült?', '谁洗碗？']] },
  },
  'sl-11': {
    'spät': { col: [['zu spät', '太晚'], ['Wie spät ist es?', '几点了？']], ex: [['Es ist schon spät.', '已经很晚了。'], ['Ich esse spät.', '我吃得晚。']] },
    'halb': { col: [['halb neun', '八点半'], ['halb zehn', '九点半']], ex: [['Es ist halb neun.', '八点半了。'], ['Um halb acht bin ich da.', '我七点半到。']] },
    'das Viertel': { col: [['Viertel nach acht', '八点一刻'], ['Viertel vor neun', '八点四十五']], ex: [['Es ist Viertel nach acht.', '现在八点一刻。'], ['Um Viertel vor neun kommt der Bus.', '八点四十五公交来。']] },
    'vor': { col: [['vor neun', '九点之前'], ['zehn vor neun', '八点五十']], ex: [['Ich schlafe nie vor zwei.', '我两点前从来不睡。'], ['Es ist fünf vor acht.', '现在七点五十五。']] },
    'noch': { col: [['noch da', '还在'], ['noch nicht', '还没']], ex: [['Lena ist noch da.', 'Lena 还在。'], ['Nur noch zwei Minuten!', '只剩两分钟了！']] },
    'die Minute': { col: [['zehn Minuten', '十分钟'], ['eine Minute', '一分钟']], ex: [['Der Bus kommt in fünf Minuten.', '公交五分钟后来。'], ['Eine Minute, bitte!', '请等一分钟！']] },
    'das Handy': { col: [['mein Handy', '我的手机'], ['das Handy von Lena', 'Lena 的手机']], ex: [['Wo ist mein Handy?', '我的手机呢？'], ['Das Handy ist neu.', '手机是新的。']] },
    'der Samstag': { col: [['am Samstag', '在星期六'], ['heute ist Samstag', '今天星期六']], ex: [['Am Samstag habe ich Zeit.', '星期六我有空。'], ['Heute ist Samstag.', '今天是星期六。']] },
  },
  'sl-12': {
    'aufstehen': { col: [['früh aufstehen', '早起'], ['um sieben Uhr aufstehen', '七点起床']], ex: [['Ich stehe um sieben Uhr auf.', '我七点起床。'], ['Wann stehst du auf?', '你几点起床？']] },
    'einkaufen': { col: [['heute einkaufen', '今天去买东西'], ['am Samstag einkaufen', '星期六买东西']], ex: [['Ich kaufe am Samstag ein.', '我星期六买东西。'], ['Kaufst du heute ein?', '你今天去买东西吗？']] },
    'anrufen': { col: [['Mama anrufen', '给妈妈打电话'], ['am Abend anrufen', '晚上打电话']], ex: [['Ich rufe Lena an.', '我给 Lena 打电话。'], ['Am Abend rufe ich Mama an.', '晚上我给妈妈打电话。']] },
    'aufräumen': { col: [['die Küche aufräumen', '收拾厨房'], ['das Zimmer aufräumen', '收拾房间']], ex: [['Ich räume mein Zimmer auf.', '我收拾我的房间。'], ['Tom räumt nie auf.', 'Tom 从来不收拾。']] },
    'die Stunde': { col: [['eine Stunde', '一个小时'], ['zwei Stunden', '两个小时']], ex: [['Ich lerne eine Stunde.', '我学一个小时。'], ['Eine Stunde ist nicht viel.', '一个小时不算多。']] },
    'dann': { col: [['und dann', '然后'], ['Dann bis morgen!', '那明天见！']], ex: [['Dann bin ich müde.', '然后我就累了。'], ['Ich frühstücke, dann lerne ich.', '我吃早饭，然后学习。']] },
    'brauchen': { col: [['Zeit brauchen', '需要时间'], ['Geld brauchen', '需要钱']], ex: [['Ich brauche Kaffee!', '我需要咖啡！'], ['Was brauchst du?', '你需要什么？']] },
    'müde': { col: [['sehr müde', '很累'], ['zu müde', '太累了']], ex: [['Ich bin müde.', '我累了。'], ['Bist du müde?', '你累吗？']] },
  },
  'sl-12a': {
    'früh': { col: [['früh aufstehen', '早起'], ['morgen früh', '明天一早']], ex: [['Ich stehe früh auf.', '我起得早。'], ['Es ist noch früh.', '还早呢。']] },
    'machen': { col: [['Frühstück machen', '做早饭'], ['Was machst du?', '你在做什么？']], ex: [['Ich mache Kaffee.', '我来煮咖啡。'], ['Was machst du am Samstag?', '你星期六做什么？']] },
    'das Frühstück': { col: [['Frühstück machen', '做早饭'], ['ein Ei zum Frühstück', '早饭吃一个鸡蛋']], ex: [['Das Frühstück ist um acht.', '早饭八点吃。'], ['Das Frühstück ist lecker.', '早饭很好吃。']] },
    'toll': { col: [['Toll!', '太棒了！'], ['sehr toll', '非常棒']], ex: [['Das Foto ist toll!', '照片太棒了！'], ['Du kochst toll!', '你做饭真棒！']] },
    'trinken': { col: [['Kaffee trinken', '喝咖啡'], ['Was trinkst du?', '你喝什么？']], ex: [['Ich trinke Tee.', '我喝茶。'], ['Lena trinkt Wasser.', 'Lena 喝水。']] },
    'der Milchkaffee': { col: [['eine Tasse Milchkaffee', '一杯牛奶咖啡']], ex: [['Ich möchte einen Milchkaffee.', '我要一杯牛奶咖啡。'], ['Der Milchkaffee ist gut.', '牛奶咖啡不错。']] },
    'die Kaffeemilch': { col: [['Kaffee mit Kaffeemilch', '加咖啡奶的咖啡']], ex: [['Die Kaffeemilch ist im Kühlschrank.', '咖啡奶在冰箱里。'], ['Ist noch Kaffeemilch da?', '还有咖啡奶吗？']] },
    'fertig': { col: [['Ich bin fertig.', '我做完了。'], ['noch nicht fertig', '还没好']], ex: [['Bist du fertig?', '你好了吗？'], ['Der Kaffee ist fertig.', '咖啡好了。']] },
  },
  'sl-13': {
    'schlafen': { col: [['gut schlafen', '睡得好'], ['nie vor zwei schlafen', '两点前不睡']], ex: [['Ich schlafe um elf.', '我十一点睡。'], ['Lena schläft schon.', 'Lena 已经睡了。']] },
    'essen': { col: [['spät essen', '吃得晚'], ['zusammen essen', '一起吃']], ex: [['Wir essen um sieben Uhr.', '我们七点吃饭。'], ['Tom isst um zwölf Uhr nachts.', 'Tom 半夜十二点吃东西。']] },
    'lesen': { col: [['am Abend lesen', '晚上看书'], ['leise lesen', '静静地看书']], ex: [['Ich lese am Abend.', '我晚上看书。'], ['Liest du?', '你在看书吗？']] },
    'die Ruhe': { col: [['Ruhe bitte!', '请安静！'], ['in Ruhe', '安安静静地']], ex: [['Nachts ist Ruhe.', '夜里要安静。'], ['Am Sonntag ist Ruhe.', '星期天要安静。']] },
    'die Ruhezeit': { col: [['die Ruhezeit am Abend', '晚上的安静时间'], ['Ruhezeit von 22 bis 7 Uhr', '22 点到 7 点安静']], ex: [['Jetzt ist Ruhezeit.', '现在是安静时间。'], ['Die Ruhezeit ist von 22 bis 7 Uhr.', '安静时间是 22 点到 7 点。']] },
    'laut': { col: [['sehr laut', '很吵'], ['zu laut', '太吵了']], ex: [['Die Musik ist laut.', '音乐很吵。'], ['Tom ist zu laut.', 'Tom 太吵了。']] },
    'leise': { col: [['Bitte leise!', '请安静！'], ['ganz leise', '轻轻地']], ex: [['Hier bitte leise!', '这里请安静！'], ['Lin ist leise.', 'Lin 很安静。']] },
    'nachts': { col: [['um zwölf Uhr nachts', '半夜十二点'], ['nachts arbeiten', '夜里工作']], ex: [['Tom kocht nachts.', 'Tom 夜里做饭。'], ['Nachts ist Ruhe.', '夜里要安静。']] },
  },
  'sl-14': {
    'gern': { col: [['Ja, gern!', '好啊！'], ['nicht gern', '不喜欢']], ex: [['Ich trinke gern Kaffee.', '我喜欢喝咖啡。'], ['Kochst du gern?', '你喜欢做饭吗？']] },
    'lieber': { col: [['lieber morgen', '还是明天吧']], ex: [['Ich trinke lieber Tee.', '我更愿意喝茶。'], ['Tom kocht lieber.', 'Tom 更愿意做饭。']] },
    'der Plan': { col: [['mein Plan', '我的计划'], ['der Putzplan', '值日表']], ex: [['Das ist der Plan.', '计划就是这样。'], ['Hast du einen Plan?', '你有计划吗？']] },
    'die Schere': { col: [['eine Schere', '一把剪刀']], ex: [['Wo ist die Schere?', '剪刀在哪儿？'], ['Ich brauche eine Schere.', '我需要一把剪刀。']] },
    'der Stein': { col: [['ein Stein', '一块石头']], ex: [['Der Stein ist sehr alt.', '这块石头很古老。'], ['Hier sind drei Steine.', '这儿有三块石头。']] },
    'das Papier': { col: [['ein Stück Papier', '一张纸']], ex: [['Das Papier ist weiß.', '纸是白的。'], ['Ich habe kein Papier.', '我没有纸。']] },
    'hören': { col: [['Musik hören', '听音乐']], ex: [['Hörst du das?', '你听见了吗？'], ['Ich höre gern Musik.', '我喜欢听音乐。']] },
    'die Musik': { col: [['laute Musik', '很吵的音乐'], ['Musik machen', '玩音乐']], ex: [['Die Musik ist schön.', '音乐很好听。'], ['Bitte keine Musik!', '请不要放音乐！']] },
  },
  'sl-15': {
    'können': { col: [['gut kochen können', '很会做饭']], ex: [['Ich kann heute nicht.', '我今天不行。'], ['Kannst du kochen?', '你会做饭吗？']] },
    'das Kino': { col: [['ins Kino gehen', '去看电影'], ['im Kino', '在电影院']], ex: [['Wo ist das Kino?', '电影院在哪儿？'], ['Wir gehen heute ins Kino.', '我们今天去看电影。']] },
    'gehen': { col: [['ins Kino gehen', '去看电影'], ['nach Hause gehen', '回家']], ex: [['Ich gehe jetzt.', '我走了。'], ['Gehst du auch?', '你也去吗？']] },
    'leider': { col: [['leider nicht', '可惜不行']], ex: [['Ich habe leider keine Zeit.', '可惜我没时间。'], ['Das Kino ist leider zu.', '可惜电影院关门了。']] },
    'kaufen': { col: [['Brot kaufen', '买面包'], ['die Karten kaufen', '买票']], ex: [['Ich kaufe das Fahrrad.', '我买这辆自行车。'], ['Was kaufst du?', '你买什么？']] },
    'die Karte': { col: [['zwei Karten', '两张票']], ex: [['Eine Karte kostet zehn Euro.', '一张票十欧。'], ['Hast du die Karten?', '票在你那儿吗？']] },
    'der Film': { col: [['einen Film sehen', '看一部电影']], ex: [['Der Film ist toll!', '这部电影太棒了！'], ['Wann fängt der Film an?', '电影几点开始？']] },
    'pünktlich': { col: [['nie pünktlich', '从不准时']], ex: [['Bitte sei pünktlich!', '请准时！'], ['Der Bus ist heute pünktlich.', '公交今天准时。']] },
  },
};
/** 词库里没登记的名词，复数写在这里（2026-12-23 逐个核对）。没有复数、或者平时只用单数的不写：das Wasser、das Geld、das Pfand、die Ruhe。 */
const WORD_PL = {
  'die Brezel': 'Brezeln', 'die Tüte': 'Tüten', 'der Cent': 'Cents', 'die Tasse': 'Tassen', 'das Stück': 'Stücke', 'der Geldbeutel': 'Geldbeutel', 'die Flasche': 'Flaschen', 'der Fehler': 'Fehler',
  'das Problem': 'Probleme', 'der Automat': 'Automaten', 'der Joghurt': 'Joghurts', 'der Löffel': 'Löffel', 'das Fach': 'Fächer', 'der Kühlschrank': 'Kühlschränke', 'das Rad': 'Räder', 'die Bremse': 'Bremsen',
  'der Samstag': 'Samstage', 'der Montag': 'Montage', 'der Plan': 'Pläne', 'die Schere': 'Scheren', 'der Stein': 'Steine', 'die Ruhezeit': 'Ruhezeiten',
};
/** 一个词几个意思，分开写，各配一个例句。 */
const WORD_SENSES = {
  gern: [{ zh: '喜欢（做……）', ex: ['Ich koche gern.', '我喜欢做饭。'] }, { zh: '好的、乐意', ex: ['Ja, gern!', '好啊！'] }],
  lieber: [{ zh: '更愿意', ex: ['Ich räume lieber auf.', '我更愿意收拾。'] }, { zh: '还是……吧', ex: ['Lieber leise.', '还是小声点吧。'] }],
  'können': [{ zh: '能、有空', ex: ['Kannst du am Samstag?', '你星期六行吗？'] }, { zh: '会', ex: ['Tom kann kochen.', 'Tom 会做饭。'] }],
  'die Karte': [{ zh: '票', ex: ['Ich kaufe die Karten.', '我来买票。'] }, { zh: '菜单', ex: ['Die Karte, bitte!', '请给我菜单！'] }],
  'die Uhr': [{ zh: '几点', ex: ['Um neun Uhr habe ich Prüfung.', '我九点有考试。'] }, { zh: '钟、表', ex: ['Die Uhr ist kaputt.', '钟坏了。'] }],
  'spät': [{ zh: '晚', ex: ['Es ist spät.', '很晚了。'] }, { zh: '几点（Wie spät）', ex: ['Wie spät ist es?', '几点了？'] }],
  noch: [{ zh: '还有、还在', ex: ['Ist noch Kaffee da?', '还有咖啡吗？'] }, { zh: '只剩（nur noch）', ex: ['Nur noch fünfzehn Minuten!', '只剩十五分钟了！'] }],
  da: [{ zh: '在', ex: ['Er ist nicht da.', '他不在。'] }, { zh: '那儿', ex: ['Da ist der Bus.', '公交车在那儿。'] }],
  stehen: [{ zh: '写着', ex: ['Hier steht: zwei Euro fünfzig.', '这上面写着：两欧五十。'] }, { zh: '站', ex: ['Tom steht hier.', 'Tom 站在这儿。'] }],
  kommen: [{ zh: '来自', ex: ['Ich komme aus Singapur.', '我来自新加坡。'] }, { zh: '回来、退回', ex: ['Das Pfand kommt zurück.', '押金会退回来。'] }],
  alt: [{ zh: '旧的、老的', ex: ['Das Fahrrad ist alt.', '这辆自行车很旧。'] }, { zh: '几岁', ex: ['Sie ist sechzehn Jahre alt.', '她十六岁。'] }],
  'das Rad': [{ zh: '轮子', ex: ['Es hat zwei Räder.', '它有两个轮子。'] }, { zh: '自行车（口语）', ex: ['Mein Rad ist kaputt.', '我的车坏了。'] }],
  zusammen: [{ zh: '一起', ex: ['Wir zahlen zusammen.', '我们一起付。'] }, { zh: '大家（打招呼）', ex: ['Hallo zusammen!', '大家好！'] }],
};
STORY_LESSONS.forEach(l => (l.words || []).forEach(w => { const m = WORD_MORE[l.id]?.[w.de]; if (m) w.more = m; if (WORD_PL[w.de]) w.pl = WORD_PL[w.de]; if (WORD_SENSES[w.de]) w.senses = WORD_SENSES[w.de]; }));

/* ================= 手帐的知识网（2026-12-23）：每条讲解是一个点，点的编号 = 课 id + '.' + card.key ================= */
/**
 * 一条在手帐里要多填的几样，都可以不填：
 * short 网里放得下的短名字；eg 索引卡写讲解里的第几条例句；drill 练这一条时用哪几道练习（主语法先用自己的小题）；
 * letters / says 冰箱磁铁上的字母和纸条上的词；stamp 邮票用哪张画。
 */
export const NOTES = {
  'sl-01.sein': { drill: ['x13', 'x6', 'x3', 'x2'] }, 'sl-01.frage': { eg: [1], drill: ['x2', 'x7'] }, 'sl-01.artikel': { eg: 'words' }, 'sl-01.ch': { letters: ['ch'], says: ['ich', 'ach'] },
  'sl-02.woher': { eg: [0], drill: ['x4', 'x5', 'x6'] }, 'sl-02.verb': { eg: [1, 2], drill: ['x7', 'x2', 'x3'] }, 'sl-02.zweite': { drill: ['x9', 'x8'] }, 'sl-02.lang': { letters: ['oh', 'mm'], says: ['wohnen', 'kommen'] }, 'sl-02.china': { letters: ['Ch'], says: ['China'] },
  'sl-03.lernen': { eg: [0, 1], drill: ['x2', 'x5', 'x7'] }, 'sl-03.er': { drill: ['x7', 'x8'] }, 'sl-03.stsp': { letters: ['st', 'sp'], says: ['studieren', 'der Sport'] }, 'sl-03.bwl': { stamp: 'uni' },
  'sl-04.sie': { eg: [0], drill: ['x7', 'x3', 'x6', 'unit-1:z5'] }, 'sl-04.z': { letters: ['z', 's'], says: ['zehn', 'so'] }, 'sl-04.hierist': { drill: ['x15', 'x16'] }, 'sl-04.nicht': { drill: ['x8', 'x17'] }, 'sl-04.du': { stamp: 'hand' },
  'sl-05.preis': { stamp: 'preis' }, 'sl-05.derdiedas': { eg: [0, 1, 2], drill: ['x9', 'x10'] }, 'sl-05.ig': { letters: ['ig'] }, 'sl-05.bitte': { eg: [1, 2] },
  'sl-06.heute': { short: '时间放最前面', eg: [1], drill: ['x14', 'x15'] }, 'sl-06.moechte': { drill: ['x3', 'x8'] }, 'sl-06.oe': { letters: ['ö'] }, 'sl-06.ein': { eg: [0, 1], drill: ['x8', 'x5', 'x6'] }, 'sl-06.getrennt': { stamp: 'getrennt' },
  'sl-07.pf': { letters: ['pf'], says: ['Pfand'] }, 'sl-07.pfand': { stamp: 'flasche' }, 'sl-07.nicht': { drill: ['x10', 'x4', 'x3'] }, 'sl-07.kein': { drill: ['x9', 'x2', 'x5'] },
  'sl-08.eiie': { letters: ['ei', 'ie'], says: ['mein', 'hier'] }, 'sl-08.kuehl': { stamp: 'kuehlschrank' }, 'sl-08.imk': { short: 'im … 放名词后面' }, 'sl-08.nichtdein': { eg: [0, 1], drill: ['x15', 'x10'] }, 'sl-08.das': { eg: [1], drill: ['x14', 'x16'] }, 'sl-08.mein': { eg: [0, 1], drill: ['x9', 'x10', 'x4', 'x5'] },
  'sl-09.er': { letters: ['er'] }, 'sl-09.haben': { eg: [0, 2], drill: ['x6', 'x7'] }, 'sl-09.akk': { eg: [1], drill: ['x9', 'x13', 'x15', 'x5'] }, 'sl-09.bruder': { stamp: 'bruder' }, 'sl-09.freund': { stamp: 'freund' },
  'sl-10.kurz': { letters: ['a', 'o', 'u'], says: ['Rad', 'alt'] }, 'sl-10.es': { eg: [1], drill: ['x6', 'x7', 'x9'] }, 'sl-10.plural': { drill: ['x10', 'x2', 'x3'] }, 'sl-10.rad': { stamp: 'fahrrad' },
  'sl-11a.wann': { eg: [0, 2], drill: ['x2', 'x3', 'x5', 'x6'] }, 'sl-11a.amim': { short: 'am 和 im' }, 'sl-11a.heute': { short: 'heute 前面不加', drill: ['x7', 'x12'] }, 'sl-11a.tag': { letters: ['g'], says: ['Tag', 'Tage'] },
  'sl-11.halb': { drill: ['x4', 'x12'] }, 'sl-11.esist': { short: '要不要加 um', eg: [0, 1], drill: ['x14', 'x15'] }, 'sl-11.vornach': { eg: [0, 1], drill: ['x11', 'sl-11:p4'] }, 'sl-11.v': { letters: ['v'] }, 'sl-11.zeit': { drill: ['x8', 'x9', 'x10'] },
  'sl-12.betont': { short: '可分动词的重音', letters: ['auf'], says: ['aufstehen'] }, 'sl-12.vorn': { eg: [0, 1] }, 'sl-12.sonntag': { stamp: 'einkaufen' }, 'sl-12.trenn': { drill: ['x7', 'x8', 'x9'] },
  'sl-12a.frage': { eg: [0, 1], drill: ['x9', 'x10', 'x11'] }, 'sl-12a.wort': { short: '合成词', eg: 'words', drill: ['x5', 'x7', 'x8', 'x6'] }, 'sl-12a.lang': { short: '长词从后看', eg: [0] }, 'sl-12a.betont': { short: '合成词的重音', letters: ['Milch'], says: ['der Milchkaffee'] },
  'sl-13.merken': { short: '连 er 一起背', drill: ['x4', 'x11'] },
  'sl-13.ruhe': { stamp: 'ruhezeit' }, 'sl-13.ae': { letters: ['ä'] }, 'sl-13.umlaut': { drill: ['x7', 'x8'] },
  'sl-14.gern': { short: 'gern · lieber', eg: [0, 1, 2], drill: ['x8', 'x9', 'x10'] }, 'sl-14.wo': { drill: ['x5', 'x7'] }, 'sl-14.plan': { stamp: 'plan' }, 'sl-14.ue': { letters: ['ü'], says: ['spülen', 'die Küche'] },
  'sl-15.koennen': { eg: [0, 1], drill: ['x4', 'x3'] }, 'sl-15.rahmen': { eg: [0, 1], drill: ['x9', 'x10', 'x6', 'x5'] }, 'sl-15.moechte': { short: 'möchten + 原形', eg: [0, 1] }, 'sl-15.leider': { stamp: 'karte' }, 'sl-15.ton': { letters: ['?'], says: ['Kannst du am Samstag?'] },
};
/** 哪一条接着哪一条：[前一条, 接着的一条]。'.pack' 是这一课的词包；'#17' 是还没写的第 17 课。写新课时一起补。 */
export const NOTE_LINKS = [
  ['sl-01.sein', 'sl-02.verb'], ['sl-02.verb', 'sl-03.er'], ['sl-03.er', 'sl-04.sie'], ['sl-01.frage', 'sl-02.woher'], ['sl-02.zweite', 'sl-04.hierist'], ['sl-04.hierist', 'sl-06.heute'], ['sl-06.heute', 'sl-08.das'], ['sl-06.heute', 'sl-11.zeit'], ['sl-04.nicht', 'sl-07.nicht'], ['sl-07.nicht', 'sl-07.kein'], ['sl-07.kein', 'sl-08.nichtdein'], ['sl-08.mein', 'sl-08.nichtdein'], ['sl-01.artikel', 'sl-05.derdiedas'], ['sl-01.ch', 'sl-02.china'], ['sl-03.plural', 'sl-10.plural'],
  ['sl-05.derdiedas', 'sl-06.ein'], ['sl-06.ein', 'sl-07.kein'], ['sl-03.pack', 'sl-05.pack'], ['sl-05.preis', 'sl-05.pack'], ['sl-06.ein', 'sl-08.mein'], ['sl-06.ein', 'sl-09.akk'], ['sl-08.mein', 'sl-09.akk'], ['sl-02.verb', 'sl-09.haben'], ['sl-09.haben', 'sl-09.akk'],
  ['sl-05.derdiedas', 'sl-10.es'], ['sl-05.derdiedas', 'sl-10.plural'], ['sl-02.lang', 'sl-10.kurz'], ['sl-02.zweite', 'sl-11.zeit'], ['sl-05.pack', 'sl-11.pack'], ['sl-11.halb', 'sl-11.pack'], ['sl-11.zeit', 'sl-12.trenn'], ['sl-12.betont', 'sl-12.trenn'],
  ['sl-08.imk', 'sl-11a.amim'], ['sl-11a.wann', 'sl-11a.lang'], ['sl-11a.wann', 'sl-11.esist'], ['sl-11a.pack', 'sl-11.vornach'], ['sl-12.vorn', 'sl-12.trenn'], ['sl-12.trenn', 'sl-12.ver'], ['sl-12.trenn', 'sl-12a.frage'], ['sl-12a.wort', 'sl-12a.lang'], ['sl-12a.pack', 'sl-13.pack'], ['sl-13.umlaut', 'sl-13.merken'],
  ['sl-02.verb', 'sl-13.umlaut'], ['sl-06.oe', 'sl-13.ae'], ['sl-06.moechte', 'sl-15.moechte'], ['sl-09.akk', '#20'], ['sl-09.akk', '#24'], ['sl-09.haben', '#30'], ['sl-12.trenn', 'sl-13.umlaut'], ['sl-11.zeit', '#28'],
  ['sl-04.nicht', 'sl-14.gern'], ['sl-14.gern', 'sl-14.wo'], ['sl-12.trenn', 'sl-14.wo'], ['sl-06.oe', 'sl-14.ue'], ['sl-12a.pack', 'sl-14.pack'], ['sl-11a.amim', 'sl-15.ins'], ['sl-12.trenn', 'sl-15.rahmen'], ['sl-15.koennen', 'sl-15.rahmen'], ['sl-15.rahmen', 'sl-15.moechte'], ['sl-15.koennen', '#23'], ['sl-15.koennen', '#26'],
];
/** 每道练习考的是哪一条（对错记到那一条上，手帐的「常错」用）。考词、考怎么回应的不写。 */
export const TESTS = {
  'sl-01.sein': ['sl-01:x2', 'sl-01:x3', 'sl-01:x6', 'sl-01:x13', 'unit-1:z2'], 'sl-01.frage': ['sl-01:x7', 'sl-06:x9'],
  'sl-02.verb': ['sl-02:x2', 'sl-02:x3', 'sl-02:x7', 'sl-03:x4', 'unit-1:z3', 'unit-1:z4', 'unit-1:z6'], 'sl-02.woher': ['sl-02:x4', 'sl-02:x5', 'sl-02:x6'], 'sl-02.zweite': ['sl-02:x8', 'sl-02:x9'],
  'sl-03.er': ['sl-03:x2', 'sl-03:x3', 'sl-03:x6', 'sl-03:x7', 'sl-03:x8', 'sl-04:x4'], 'sl-03.lernen': ['sl-03:x5'],
  'sl-04.sie': ['sl-04:x3', 'sl-04:x6', 'sl-04:x7', 'unit-1:z5'], 'sl-04.hierist': ['sl-04:x15', 'sl-04:x16'], 'sl-04.nicht': ['sl-04:x8', 'sl-04:x17'],
  'sl-05.derdiedas': ['sl-05:x2', 'sl-05:x3', 'sl-05:x4', 'sl-05:x5', 'sl-05:x6', 'sl-05:x9', 'sl-05:x10', 'sl-06:x7', 'unit-2:z1'],
  'sl-06.heute': ['sl-06:x14', 'sl-06:x15'],
  'sl-06.ein': ['sl-06:x2', 'sl-06:x3', 'sl-06:x4', 'sl-06:x5', 'sl-06:x6', 'sl-06:x8', 'sl-07:x12', 'unit-2:z2', 'unit-2:z5'],
  'sl-07.kein': ['sl-07:x2', 'sl-07:x5', 'sl-07:x6', 'sl-07:x8', 'sl-07:x9', 'unit-2:z3', 'unit-2:z7'], 'sl-07.nicht': ['sl-07:x3', 'sl-07:x4', 'sl-07:x7', 'sl-07:x10', 'unit-2:z4'],
  'sl-08.mein': ['sl-08:x2', 'sl-08:x3', 'sl-08:x4', 'sl-08:x5', 'sl-08:x6', 'sl-08:x7', 'sl-08:x8', 'sl-08:x9', 'sl-09:x10', 'unit-3:z1', 'unit-3:z2', 'unit-3:z13', 'unit-3:z14'], 'sl-08.nichtdein': ['sl-08:x10', 'sl-08:x15'], 'sl-08.das': ['sl-08:x14', 'sl-08:x16'],
  'sl-09.akk': ['sl-09:x2', 'sl-09:x3', 'sl-09:x4', 'sl-09:x5', 'sl-09:x8', 'sl-09:x9', 'sl-09:x13', 'sl-09:x14', 'sl-09:x15', 'sl-09:x16', 'sl-09:x17', 'sl-12:x6', 'unit-3:z5', 'unit-3:z7', 'unit-3:z12', 'unit-3:z16'], 'sl-09.haben': ['sl-09:x6', 'sl-09:x7', 'unit-3:z3', 'unit-3:z4'],
  'sl-10.plural': ['sl-10:x2', 'sl-10:x3', 'sl-10:x4', 'sl-10:x5', 'sl-10:x10', 'sl-10:x13', 'unit-3:z6'], 'sl-10.es': ['sl-10:x6', 'sl-10:x7', 'sl-10:x9'],
  'sl-11a.wann': ['sl-11a:x2', 'sl-11a:x3', 'sl-11a:x4', 'sl-11a:x5', 'sl-11a:x6', 'sl-11a:x8', 'unit-4:z11', 'unit-4:z12'], 'sl-11a.heute': ['sl-11a:x7', 'sl-11a:x12'],
  'sl-11.halb': ['sl-11:x4', 'sl-11:x12'], 'sl-11.esist': ['sl-11:x14', 'sl-11:x15'], 'sl-11.vornach': ['sl-11:x11', 'unit-4:z5'],
  'sl-11.zeit': ['sl-11:x2', 'sl-11:x3', 'sl-11:x8', 'sl-11:x9', 'sl-11:x10', 'sl-11a:x9'],
  'sl-12.trenn': ['sl-12:x2', 'sl-12:x3', 'sl-12:x4', 'sl-12:x5', 'sl-12:x7', 'sl-12:x8', 'sl-12:x9', 'unit-4:z4', 'unit-4:z6'], 'sl-12.ver': ['sl-12:x13'],
  'sl-12a.frage': ['sl-12a:x2', 'sl-12a:x3', 'sl-12a:x4', 'sl-12a:x9', 'sl-12a:x10', 'sl-12a:x11', 'unit-4:z2', 'unit-4:z14'], 'sl-12a.wort': ['sl-12a:x5', 'sl-12a:x6', 'sl-12a:x7', 'sl-12a:x8', 'unit-4:z13'],
  'sl-13.umlaut': ['sl-13:x2', 'sl-13:x3', 'sl-13:x4', 'sl-13:x5', 'sl-13:x7', 'sl-13:x8', 'sl-13:x11', 'sl-13:x12', 'sl-14:x6', 'unit-4:z1', 'unit-4:z3', 'unit-5:z6'],
  'sl-14.gern': ['sl-14:x2', 'sl-14:x3', 'sl-14:x4', 'sl-14:x8', 'sl-14:x9', 'sl-14:x10', 'unit-5:z5', 'unit-5:z8'], 'sl-14.wo': ['sl-14:x5', 'sl-14:x7'],
  'sl-15.koennen': ['sl-15:x2', 'sl-15:x3', 'sl-15:x4', 'unit-5:z1', 'unit-5:z2', 'unit-5:z3'], 'sl-15.rahmen': ['sl-15:x5', 'sl-15:x6', 'sl-15:x9', 'sl-15:x10', 'sl-15:x11', 'unit-5:z7'], 'sl-15.moechte': ['sl-15:x7', 'unit-5:z4'], 'sl-15.ins': ['sl-15:x8'],
};

// 30 课语法进度（docs/course-authoring.md 的进度表）：手帐页的语法地图用。写好的课以语法卡标题为准，没写的用这里的名字。
export const STORY_SYLLABUS = [
  ['认识彼此', [[1, 'sein'], [2, '规则动词'], [3, 'er / sie'], [4, '尊称 Sie']]],
  ['数量与简单购买', [[5, '数字 13–100 · der / die / das'], [6, 'ein / eine · ich möchte'], [7, 'kein / nicht']]],
  ['家人与物品', [[8, 'mein / dein'], [9, 'haben + 第四格'], [10, '复数 · sein + 形容词']]],
  ['日常作息', [[11, '时间前面：um · am · im'], [12, '动词在第二位'], [13, '可分动词'], [14, '可分动词的问句 · 合成词'], [15, '换音动词']]],
  ['兴趣与邀约', [[16, 'gern / lieber'], [17, 'können · 句框']]],
  ['城市出行', [[18, 'mit + 第三格'], [19, '方向词 + 命令式']]],
  ['住所', [[20, 'es gibt + 第四格'], [21, 'in / auf / unter + 第三格']]],
  ['饮食与购物', [[22, '数量词 · wie viel'], [23, 'müssen / wollen'], [24, '第四格代词']]],
  ['身体与求助', [[25, 'mir / dir'], [26, 'sollen / dürfen']]],
  ['预约与留言', [[27, '日期与序数词'], [28, 'und / aber / denn']]],
  ['近期经历', [[29, 'war / hatte'], [30, '完成时 + haben'], [31, '完成时 + sein']]],
  ['日常综合交流', [[32, '']]],
];

export const STORY_UNIT_SUMMARIES = [
  {
    unit: 1, after: 'sl-04', title: '第 1 单元 · 认识彼此', titleDe: 'Präsens',
    canDo: ['自我介绍，纠正并拼出名字', '说来自哪、住在哪', '介绍别人学什么、做什么', '分清 du / Sie，应对正式提问', '数 0–12'],
    rule: 'kommen 去掉 -en，加上人称词尾：ich komme、du kommst。sein 不规则，整列背下来。',
    tables: [SEIN, REGULAR],
    // 先教再考：课文里没出现的 wir / ihr，先用一小段对话带出来、做几个小空，再看总表、做练习
    intro: {
      lines: [
        line('Lena', 'Hallo! Seid ihr da?', '喂！你们在吗？'),
        line('Tom', 'Ja, wir sind hier!', '在，我们在这儿！'),
        line('Lena', 'Was kocht ihr?', '你们在做什么菜？'),
        line('Lin', 'Wir kochen nicht. Wir lernen.', '我们没在做饭，我们在学习。'),
        line('Lena', 'Tom lernt? Wie bitte?!', 'Tom 在学习？什么？！'),
      ],
      card: { kind: 'grammar', title: 'wir · ihr', all: true, table: SEIN_KOCHEN,
        drill: [
          { line: 0, de: 'Seid ihr da?', v: 'Seid', no: 'Sind', sj: 'ihr', row: 4 },
          { line: 1, de: 'Ja, wir sind hier!', v: 'sind', no: 'seid', sj: 'wir', row: 3 },
          { line: 2, de: 'Was kocht ihr?', v: 'kocht', no: 'kochen', sj: 'ihr', row: 4, col: 2 },
          { line: 3, de: 'Wir kochen nicht.', zh: '我们没在做饭。', v: 'kochen', no: 'kocht', sj: 'Wir', row: 3, col: 2 },
        ] },
    },
    // 本单元课文里没出现、在总表里补齐的人称
    newRows: [
      { de: 'Wir wohnen hier.', zh: '我们住这儿。' },
      { de: 'Wohnt ihr auch hier?', zh: '你们也住这儿吗？' },
      { de: 'Tom und Lena kommen aus Deutschland.', zh: 'Tom 和 Lena 来自德国。' },
    ],
    exercises: [
      match('z1', [['ich', 'bin'], ['du', 'bist'], ['er / sie', 'ist'], ['ihr', 'seid'], ['wir', 'sind']]),
      choice('z2', 'Wir ___ neu hier.', ['sind', 'seid', 'bin']),
      choice('z3', '___ ihr auch hier?', ['Wohnt', 'Wohnen', 'Wohnst']),
      choice('z4', 'Tom und Lena ___ hier.', ['wohnen', 'wohnt', 'wohne']),
      choice('z5', 'Woher ___ Sie, Herr Krause?', ['kommen', 'kommst', 'kommt']),
      assemble('z6', '我们住这儿。', 'Wir wohnen hier.', ['wohnt', 'ich']),
    ],
    // 小测（用户 2026-11-11 审过）：一段没见过的听力 + 开口回应。每题的 can 指向它检验的那条 canDo（下标）。
    quiz: {
      listen: {
        lines: [
          line('Krause', 'Guten Tag, Herr Becker!', '您好，Becker 先生！'),
          line('Tom', 'Oh … Guten Tag, Herr Krause.', '哦……您好，Krause 先生。'),
          line('Krause', 'Wohnen Sie in Zimmer vier?', '您住四号房间吗？'),
          line('Tom', 'Nein, in Zimmer zwei. Lena wohnt in Zimmer vier.', '不，二号房间。Lena 住四号房间。'),
          line('Krause', 'Ach so. Und was studieren Sie?', '原来如此。您学什么？'),
          line('Tom', 'Philosophie.', '哲学。'),
          line('Krause', 'Schon sechs Jahre, richtig?', '已经六年了，对吧？'),
          line('Tom', 'Äh, ja. Aber ich lerne auch!', '呃，对。不过我也在学啊！'),
          line('Krause', 'So, so. Auf Wiedersehen.', '是嘛。再见。'),
        ],
      },
      questions: [
        { ...choice('q1', 'Tom 住几号房间？', ['2 号', '4 号', '6 号']), type: 'heardChoice', can: 4, from: [2, 3] },
        { ...choice('q2', 'Lena 住几号房间？', ['4 号', '2 号', '6 号']), type: 'heardChoice', can: 4, from: [3] },
        { ...choice('q3', 'Herr Krause 问 Tom 什么？', ['学什么专业', '从哪里来', '是不是新来的']), type: 'heardChoice', can: 3, from: [4, 5] },
      ],
      speak: [
        { ...reply('k1', '向他问好，并说出你的名字。', ['Guten Tag. Ja, ich bin Lin.', 'Guten Tag! Ich bin Lin.', 'Guten Tag. Ich bin Lin.', 'Ja. Ich bin Lin.'], ['Krause', 'Guten Tag. Sind Sie neu hier?']), can: 0 },
        { ...reply('k2', '纠正他，再把名字拼一遍。', ['Nein, Lin. L – I – N.'], ['Krause', 'Wie bitte? Tim?']), can: 0 },
        { ...reply('k3', '回答她。', ['Ich komme aus Singapur.', 'Aus Singapur.'], ['Lena', 'Woher kommst du?']), can: 1 },
        { ...reply('k4', '回答她。', ['Er studiert Philosophie.', 'Philosophie.', 'Tom studiert Philosophie.'], ['Lena', 'Was studiert Tom?']), can: 2 },
        { ...reply('k5', '问 Herr Krause：您也住这儿吗？', ['Wohnen Sie auch hier?']), can: 3 },
        { ...listen('k6', 'Lena', 'Zimmer vier, Zimmer neun, Zimmer zwölf.', '听到的是哪三个房间号？', ['4 · 9 · 12', '4 · 5 · 12', '5 · 9 · 2']), can: 4 },
      ],
    },
  },
  {
    unit: 2, after: 'sl-07', title: '第 2 单元 · 数量与简单购买', titleDe: 'Artikel',
    canDo: ['听懂 100 以内的价格', '在面包店、咖啡馆说要什么', '付钱：一起付还是分开付', '说“没有、不是”，问“这是什么”'],
    rule: '先看名词的性，再选冠词：der Tee、ein Tee、kein Tee。否定形容词和动词，用 nicht。',
    // 三课各学了一列，正好拼齐，没有要补的新格子（所以不需要 intro）
    tables: [{ head: ['', '定冠词', '不定冠词', '否定'], labels: ['阳性', '阴性', '中性'],
      rows: [['', 'der Tee', 'ein Tee', 'kein Tee'], ['', 'die Cola', 'eine Cola', 'keine Cola'], ['', 'das Brot', 'ein Brot', 'kein Brot']] }],
    newRows: [],
    exercises: [
      choice('z1', '___ Tee kostet zwei Euro.', ['Der', 'Die', 'Das']),
      choice('z2', 'Ich möchte ___ Cola.', ['eine', 'ein', 'der']),
      choice('z3', 'Das ist ___ Brot. Das ist Kuchen.', ['kein', 'keine', 'nicht']),
      choice('z4', 'Das ist ___ richtig.', ['nicht', 'kein', 'keine']),
      choice('z5', 'Ich möchte ___ Stück Kuchen.', ['ein', 'eine', 'die']),
      listen('z6', 'Verk', 'Das macht sieben Euro achtzig.', '一共多少钱？', ['7,80 €', '7,18 €', '17,80 €']),
      assemble('z7', '这不是可乐。', 'Das ist keine Cola.', ['kein', 'nicht']),
    ],
    // 小测（作者 2026-11-16 审过提纲）：Tom 退了瓶子拿回 5 欧，终于把客请了（2026-12-24 改：欠钱到这里了结）
    quiz: {
      listen: {
        lines: [
          line('Tom', 'Lin! Zwanzig Flaschen zurück, fünf Euro zurück!', 'Lin！二十个瓶子退掉，拿回五欧！'),
          line('Tom', 'Komm! Heute zahle ich.', '走！今天我请。'),
          line('Verk', 'Hallo! Bitte schön?', '你们好！要点什么？'),
          line('Tom', 'Ich möchte eine Tasse Tee.', '我要一杯茶。'),
          line('Lin', 'Und ich möchte eine Cola, bitte.', '我要一杯可乐。'),
          line('Verk', 'Zusammen oder getrennt?', '一起付还是分开付？'),
          line('Tom', 'Zusammen!', '一起！'),
          line('Verk', 'Das macht vier Euro fünfzig.', '一共四欧五十。'),
          line('Tom', 'Hier sind fünf Euro!', '给，五欧！'),
          line('Verk', 'Danke! Fünfzig Cent zurück.', '谢谢！找您五十分。'),
          line('Lin', 'Danke, Tom! Na endlich!', '谢谢你，Tom！可算等到了！'),
        ],
      },
      questions: [
        { ...choice('q1', 'Tom 退瓶子拿回多少钱？', ['5 €', '20 €', '0,50 €']), type: 'heardChoice', can: 0, from: [0] },
        { ...choice('q2', '一共多少钱？', ['4,50 €', '4,15 €', '14,50 €']), type: 'heardChoice', can: 0, from: [7] },
        { ...choice('q3', 'Tom 点了什么？', ['Tee', 'Cola', 'Kaffee']), type: 'heardChoice', can: 1, from: [3] },
        { ...choice('q4', '谁付的钱？', ['Tom', 'Lin', '各付各的']), type: 'heardChoice', can: 2, from: [5, 6, 7, 8] },
      ],
      speak: [
        { ...reply('k1', '问面包多少钱。', ['Was kostet das Brot?'], ['Verk', 'Guten Morgen! Bitte schön?']), can: 1 },
        { ...reply('k2', '要一杯水。', ['Ich möchte ein Wasser, bitte.', 'Ich möchte ein Wasser.', 'Ein Wasser, bitte.'], ['Verk', 'Hallo! Bitte schön?']), can: 1 },
        { ...reply('k3', '你们各付各的。', ['Getrennt, bitte.', 'Getrennt.'], ['Verk', 'Zusammen oder getrennt?']), can: 2 },
        { ...reply('k4', '告诉他：这不是错误，是押金。', ['Nein, das ist kein Fehler. Das ist Pfand.', 'Das ist kein Fehler. Das ist Pfand.', 'Das ist kein Fehler.'], ['Tom', 'Ist das ein Fehler?']), can: 3 },
        { ...reply('k5', '你不认识这个东西。问：“这是什么？”', ['Was ist das?']), can: 3 },
        { ...listen('k6', 'Verk', 'Das macht dreizehn Euro vierzig.', '一共多少钱？', ['13,40 €', '30,40 €', '13,14 €']), can: 0 },
      ],
    },
  },
  {
    unit: 3, after: 'sl-10', title: '第 3 单元 · 家人与物品', titleDe: 'mein · haben · Plural',
    canDo: ['说东西是谁的', '介绍家人，说“我有……”', '描述一件东西的颜色和新旧', '用复数说几个什么'],
    rule: '阴性和复数前面，mein、dein 加 -e：meine Milch、meine Schlüssel。haben 只有 du hast 和 er / sie hat 不规则。',
    tables: [
      { head: ['', '我的', '你的'], labels: ['阳性', '阴性', '中性', '复数'], fresh: [3],
        rows: [['', 'mein Joghurt', 'dein Joghurt'], ['', 'meine Milch', 'deine Milch'], ['', 'mein Fach', 'dein Fach'], ['', 'meine Schlüssel', 'deine Schlüssel']] },
      { ...HABEN, fresh: [3, 4, 5] },
    ],
    // 先教再考：复数的 meine / deine 和 haben 的 wir / ihr / sie，先用一段小对话带出来（Lena 又丢了钥匙，最后在地下室）
    intro: {
      lines: [
        line('Lena', 'Wo sind meine Schlüssel? Habt ihr meine Schlüssel?', '我的钥匙呢？你们拿我钥匙了吗？'),
        line('Tom', 'Deine Schlüssel? Nein. Wir haben nur Joghurt.', '你的钥匙？没有。我们只有酸奶。'),
        line('Krause', 'Frau Vogel! Die Schlüssel sind im Keller.', 'Vogel 女士！钥匙在地下室。'),
        line('Krause', 'Sie haben ein Problem, Frau Vogel.', '您有个问题啊，Vogel 女士。'),
      ],
      card: { kind: 'grammar', title: 'haben：wir · ihr · sie', all: true, table: HABEN,
        drill: [
          { line: 0, de: 'Habt ihr meine Schlüssel?', zh: '你们拿我钥匙了吗？', v: 'Habt', no: 'Haben', sj: 'ihr', row: 4 },
          { line: 1, de: 'Wir haben nur Joghurt.', zh: '我们只有酸奶。', v: 'haben', no: 'habt', sj: 'Wir', row: 3 },
          { line: 3, de: 'Sie haben ein Problem', zh: '您有个问题', v: 'haben', no: 'hat', sj: 'Sie', row: 5 },
        ] },
    },
    newRows: [
      { de: 'Das sind meine Schlüssel.', zh: '这是我的钥匙（复数）。' },
      { de: 'Wir haben ein Fahrrad.', zh: '我们有一辆自行车。' },
      { de: 'Tom und Lena haben ein Problem.', zh: 'Tom 和 Lena 有个问题。' },
    ],
    exercises: [
      choice('z1', 'Das sind ___ Schlüssel.', ['meine', 'mein']),
      choice('z2', 'Tom, sind das ___ Flaschen?', ['deine', 'dein']),
      choice('z3', '___ ihr ein Fahrrad?', ['Habt', 'Haben', 'Hat']),
      choice('z4', 'Wir ___ nur Joghurt.', ['haben', 'habt', 'hat']),
      choice('z5', 'Ich habe ___ Bruder.', ['einen', 'ein', 'eine']),
      choice('z6', 'Das Fahrrad hat zwei ___.', ['Räder', 'Rad']),
      assemble('z7', '我们有一个冰箱。', 'Wir haben einen Kühlschrank.', ['ein', 'habt']),
      // 把前面成套的词带回来
      choice('z12', 'Ich habe ___ Opa.', ['einen', 'ein', 'eine']),
      choice('z16', 'Ich habe ___ Oma.', ['eine', 'einen', 'ein']),
      choice('z13', 'Das ist ___ Banane.', ['meine', 'mein']),
      choice('z14', 'Lena, ist das ___ Ei?', ['dein', 'deine']),
      listen('z15', 'Lena', 'Meine Tasse ist klein und grün.', '这个杯子什么样？', ['又小又绿', '又大又绿', '又小又黄']),
      // 辨音（2026-12-02 作者定：只用学过的词）：听一个词，分辨本单元的发音点
      listen('z8', 'Lena', 'vier', '这个词里是哪个音？', ['ie：长 i，嘴形不动', 'ei：从 a 滑到 i']),
      listen('z9', 'Lena', 'nein', '这个词里是哪个音？', ['ei：从 a 滑到 i', 'ie：长 i，嘴形不动']),
      listen('z10', 'Lena', 'Rad', '这个词里的 a 是长还是短？', ['长', '短']),
      listen('z11', 'Lena', 'kaputt', '这个词里的 u 是长还是短？', ['短', '长']),
    ],
    // 小测：Herr Krause 在走廊拦住 Lin 问车，最后自己掏 20 欧买下
    quiz: {
      listen: {
        lines: [
          line('Krause', 'Guten Tag! Ist das Ihr Fahrrad?', '您好！这是您的自行车吗？'),
          line('Lin', 'Nein, das ist nicht mein Fahrrad. Tom verkauft das Fahrrad.', '不，这不是我的车。是 Tom 在卖。'),
          line('Krause', 'Und wo ist Herr Becker?', '那 Becker 先生在哪？'),
          line('Lin', 'Tom ist nicht da.', 'Tom 不在。'),
          line('Krause', 'Das Fahrrad ist alt. Die Bremsen sind kaputt.', '这车很旧。刹车坏了。'),
          line('Lin', 'Ja, aber es ist schnell. Und es kostet nur zwanzig Euro!', '是，但是它很快。而且只要二十欧！'),
          line('Krause', 'Zwanzig Euro? Gut. Hier sind zwanzig Euro.', '二十欧？好。给，二十欧。'),
          line('Lin', 'Aber die Bremsen!', '可是刹车！'),
          line('Krause', 'Kein Problem. Mein Bruder verkauft Bremsen.', '没问题。我兄弟卖刹车。'),
        ],
      },
      questions: [
        { ...choice('q1', '这辆自行车是谁的？', ['Tom 的', 'Lin 的', 'Herr Krause 的']), type: 'heardChoice', can: 0, from: [0, 1] },
        { ...choice('q2', '这辆车哪里坏了？', ['刹车', '轮子', '车座']), type: 'heardChoice', can: 2, from: [4] },
        { ...choice('q3', '最后发生了什么？', ['Herr Krause 买下了车', '他把车搬去地下室', '他去找 Tom']), type: 'heardChoice', can: 0, from: [5, 6] },
      ],
      speak: [
        { ...reply('k1', '说不是你的。', ['Nein, das ist nicht mein Löffel.', 'Das ist nicht mein Löffel.'], ['Lena', 'Ist das dein Löffel?']), can: 0 },
        { ...reply('k2', '介绍一位家人。', ['Das ist meine Mutter.', 'Das ist mein Vater.', 'Das ist mein Bruder.', 'Das ist meine Schwester.'], ['Lena', 'Wer ist das?']), can: 1 },
        { ...reply('k3', '说你有没有兄弟姐妹。', ['Ja, ich habe einen Bruder.', 'Ja, ich habe eine Schwester.', 'Nein, ich habe keine Geschwister.'], ['Lena', 'Hast du Geschwister?']), can: 1 },
        { ...reply('k4', '说你的车不是新的，是旧的。', ['Nein, es ist alt.', 'Nein, mein Fahrrad ist alt.', 'Nein, das Fahrrad ist alt.'], ['Tom', 'Ist dein Fahrrad neu?']), can: 2 },
        { ...reply('k5', '说：自行车有两个轮子。', ['Das Fahrrad hat zwei Räder.', 'Es hat zwei Räder.']), can: 3 },
        { ...listen('k6', 'Tom', 'Hier sind drei Fahrräder.', '听到几辆自行车？', ['3 辆', '2 辆', '13 辆']), can: 3 },
      ],
    },
  },
  {
    unit: 4, after: 'sl-13', title: '第 4 单元 · 日常作息', titleDe: 'Uhrzeit · trennbare Verben',
    canDo: ['说星期几、几点、几月', '问时间、说现在几点', '讲自己的一天', '看懂安静时间的通知', '说别人在做什么'],
    rule: '钟点用 um，一天用 am，一个月用 im。schlafen 只有 du 和 er / sie 换元音：du schläfst、er schläft。aufstehen 要分开，stehe 放第二位，auf 放句末。',
    tables: [
      ZEIT_11A,
      // 三类动词并排：规则、换音、可分。wir / ihr / sie 这三行的换音和可分，是总表里第一次见
      { head: ['', 'spülen', 'schlafen', 'aufstehen'], fresh: [3, 4, 5],
        rows: PERS.map((p, i) => [p, ['spüle', 'spülst', 'spült', 'spülen', 'spült', 'spülen'][i], ['schlafe', 'schläfst', 'schläft', 'schlafen', 'schlaft', 'schlafen'][i], ['stehe … auf', 'stehst … auf', 'steht … auf', 'stehen … auf', 'steht … auf', 'stehen … auf'][i]]) },
    ],
    // 先教再考：wir / ihr 的形式先用一段小对话带出来（Tom 想拉 Lin 下水，Lin 不认）
    intro: {
      lines: [
        line('Lena', 'Morgen ist Sonntag. Wann steht ihr auf?', '明天星期天。你们几点起床？'),
        line('Tom', 'Wir? Wir schlafen. Am Sonntag stehen wir nie auf!', '我们？我们睡觉。星期天我们从来不起床！'),
        line('Lin', 'Wir? Ich stehe um acht auf. Du schläfst, Tom.', '我们？我八点就起了。睡觉的是你，Tom。'),
        line('Lena', 'Und ihr esst nachts. Das ist laut!', '而且你们夜里吃东西。很吵！'),
      ],
      card: { kind: 'grammar', title: 'wir · ihr', all: true, table: INTRO_U4,
        drill: [
          { line: 0, de: 'Wann steht ihr auf?', zh: '你们几点起床？', v: 'steht', no: 'stehen', sj: 'ihr', row: 4, col: 3 },
          { line: 1, de: 'Wir schlafen.', zh: '我们睡觉。', v: 'schlafen', no: 'schlaft', sj: 'Wir', row: 3, col: 1 },
          { line: 1, de: 'stehen wir nie auf', zh: '我们从来不起床', v: 'stehen', no: 'steht', sj: 'wir', row: 3, col: 3 },
          { line: 3, de: 'Und ihr esst nachts.', zh: '而且你们夜里吃东西。', v: 'esst', no: 'isst', sj: 'ihr', row: 4, col: 2 },
        ] },
    },
    newRows: [
      { de: 'Wir stehen um sieben Uhr auf.', zh: '我们七点起床。' },
      { de: 'Schlaft ihr schon?', zh: '你们已经睡了吗？' },
      { de: 'Tom und Lena essen um acht Uhr.', zh: 'Tom 和 Lena 八点吃饭。' },
    ],
    exercises: [
      choice('z1', 'Lena ___ um zehn.', ['schläft', 'schlaft', 'schlafe']),
      choice('z2', 'Wann ___ du auf?', ['stehst', 'steht', 'stehe']),
      choice('z3', 'Ihr ___ nachts.', ['esst', 'isst', 'esse']),
      choice('z4', 'Am Sonntag ___ wir nie auf.', ['stehen', 'steht', 'stehe']),
      choice('z5', '8:15 怎么说？', ['Viertel nach acht', 'Viertel vor acht', 'halb neun']),
      assemble('z6', '星期天我们九点起床。', 'Am Sonntag stehen wir um neun Uhr auf.', ['steht', 'an']),
      listen('z10', 'Lena', 'aufstehen', '重音在哪？', ['在前缀 auf 上', '在后面的 stehen 上']),
      choice('z11', 'Meine Familie kommt ___ Mai.', ['im', 'am', 'um'], { hint: 'Mai 是一个月，用 im' }),
      choice('z12', '___ Mittwoch habe ich Zeit.', ['Am', 'Um', 'Im'], { hint: 'Mittwoch 是一天，用 am' }),
      choice('z13', '___ Apfelsaft ist lecker.', ['Der', 'Die', 'Das'], { hint: '看最后的 Saft：der Saft' }),
      assemble('z14', '你一起来吗？', 'Kommst du mit?', ['mitkommst', 'kommt'], 'kommst 放最前面，mit 放最后。'),
    ],
    // 小测：考试考完了，Lena 发来明天的安排，最后问 Tom 什么时候收拾，用“五月！”收尾
    quiz: {
      listen: {
        lines: [
          line('Lena', 'Hallo, ihr zwei! Morgen ist Dienstag.', '你们两个好！明天星期二。'),
          line('Lena', 'Um sieben Uhr stehe ich auf. Um Viertel nach acht kommt der Bus.', '我七点起床。八点一刻公交来。'),
          line('Lena', 'Von neun bis zwölf bin ich in der Uni.', '九点到十二点我在大学。'),
          line('Lena', 'Am Nachmittag kaufe ich ein. Am Abend koche ich.', '下午我去买东西。晚上我做饭。'),
          line('Lena', 'Tom, wann räumst du auf?', 'Tom，你什么时候收拾？'),
          line('Tom', 'Im Mai!', '五月！'),
        ],
      },
      questions: [
        { ...choice('q1', 'Lena 几点起床？', ['um sieben Uhr', 'um acht Uhr', 'um neun Uhr']), type: 'heardChoice', can: 2, from: [1] },
        { ...choice('q2', '公交几点来？', ['8:15', '7:45', '8:45']), type: 'heardChoice', can: 1, from: [1] },
        { ...choice('q3', '她在大学待到几点？', ['bis zwölf Uhr', 'bis neun Uhr', 'bis zwei Uhr']), type: 'heardChoice', can: 0, from: [2] },
        { ...choice('q4', '晚上谁做饭？', ['Lena', 'Tom', 'Lin']), type: 'heardChoice', can: 4, from: [3] },
      ],
      speak: [
        { ...reply('k1', '现在八点半。', ['Es ist halb neun.', 'Halb neun.'], ['Lena', 'Wie spät ist es?']), can: 1 },
        { ...reply('k2', '说你七点起床。', ['Ich stehe um sieben Uhr auf.', 'Um sieben Uhr stehe ich auf.'], ['Tom', 'Wann stehst du auf?']), can: 2 },
        { ...reply('k3', '问 Tom 什么时候来。', ['Wann kommst du?', 'Tom, wann kommst du?']), can: 0 },
        { ...reply('k4', '说你星期五晚上有空。', ['Am Freitag. Am Abend.', 'Am Abend habe ich Zeit.', 'Am Freitag habe ich Zeit.', 'Am Freitag, am Abend.'], ['Lena', 'Wann hast du Zeit?']), can: 0 },
        { ...reply('k5', '说 Lena 已经睡了。', ['Lena schläft schon.', 'Sie schläft schon.'], ['Tom', 'Was macht Lena?']), can: 4 },
        { ...listen('k6', 'Krause', 'Ruhezeit: von 22 bis 7 Uhr.', '几点要安静？', ['22 点到 7 点', '20 点到 7 点', '22 点到 6 点'], { say: 'Ruhezeit: von zweiundzwanzig bis sieben Uhr.' }), can: 3 },
      ],
    },
  },
  {
    unit: 5, after: 'sl-15', title: '第 5 单元 · 兴趣与邀约', titleDe: 'gern · können',
    canDo: ['说喜欢和不喜欢做什么', '约人一起去', '答应，或者婉拒', '听懂时间和碰头的地方'],
    rule: 'gern 放在动词后面。kann、möchte 放第二位，另一个动词用原形，放到句子最后。',
    tables: [
      { head: ['', 'können', 'möchten'], fresh: [3, 4, 5], rows: PERS.map((p, i) => [p, KANN[i], MOECHTE[i]]) },
      { head: ['', '例子'], labels: ['可分动词', 'können', 'möchten'], rows: [['', 'Ich stehe um sieben auf.'], ['', 'Ich kann um sieben aufstehen.'], ['', 'Ich möchte ins Kino gehen.']] },
    ],
    // 先教再考：wir / ihr / Sie 的 können（Lena 要学习，Krause 顺势问 Tom 能不能小声洗碗）
    intro: {
      lines: [
        line('Lena', 'Könnt ihr bitte leise sein? Ich lerne.', '你们能小声点吗？我在学习。'),
        line('Tom', 'Klar! Wir können leise kochen.', '没问题！我们可以小声做饭。'),
        line('Krause', 'Herr Becker, können Sie auch leise spülen?', 'Becker 先生，您也能小声洗碗吗？'),
        line('Tom', 'Äh, ich spüle nicht gern.', '呃，我不喜欢洗碗。'),
      ],
      card: { kind: 'grammar', title: 'wir · ihr · Sie', all: true, table: { head: ['', 'können'], rows: PERS.map((p, i) => [p, KANN[i]]) },
        drill: [
          { line: 0, de: 'Könnt ihr bitte leise sein?', zh: '你们能小声点吗？', v: 'Könnt', no: 'Können', sj: 'ihr', row: 4 },
          { line: 1, de: 'Wir können leise kochen.', zh: '我们可以小声做饭。', v: 'können', no: 'könnt', sj: 'Wir', row: 3 },
          { line: 2, de: 'können Sie auch leise spülen?', zh: '您也能小声洗碗吗？', v: 'können', no: 'kann', sj: 'Sie', row: 5 },
        ] },
    },
    newRows: [
      { de: 'Möchtet ihr mitkommen?', zh: '你们想一起来吗？' },
      { de: 'Wir möchten ins Kino gehen.', zh: '我们想去看电影。' },
      { de: 'Tom und Lena können heute nicht.', zh: 'Tom 和 Lena 今天不行。' },
    ],
    exercises: [
      choice('z1', '___ ihr leise sein?', ['Könnt', 'Können', 'Kann']),
      choice('z2', 'Wir ___ am Sonntag mitkommen.', ['können', 'könnt', 'kann']),
      choice('z3', 'Herr Krause, ___ Sie gut kochen?', ['können', 'kann', 'könnt']),
      choice('z4', '___ ihr ins Kino gehen?', ['Möchtet', 'Möchten', 'Möchtest'], { hint: '主语是 ihr，用 möchtet' }),
      choice('z5', 'Ich lese gern, aber ich spüle ___ gern.', ['nicht', 'kein', 'keine'], { hint: '否定 gern，用 nicht' }),
      choice('z6', 'Tom ___ gern fern.', ['sieht', 'seht', 'sehe'], { hint: 'fernsehen：er sieht … fern' }),
      assemble('z7', '你们能一起来吗？', 'Könnt ihr mitkommen?', ['kommt', 'können'], 'könnt 放最前面，mitkommen 放最后。'),
      assemble('z8', '我更愿意听音乐。', 'Ich höre lieber Musik.', ['gern', 'hört'], 'lieber 放在动词后面、Musik 前面。'),
    ],
    // 小测：Tom 在群里约人踢球，Lena 说不行，一听有饭吃又来了
    quiz: {
      listen: {
        lines: [
          line('Tom', 'Hallo, ihr zwei! Am Sonntag spiele ich Fußball. Möchtet ihr mitkommen?', '你们两个好！星期天我去踢球。想一起来吗？'),
          line('Lin', 'Ich spiele nicht gern Fußball. Aber ich kann Fotos machen. Wann?', '我不喜欢踢球。不过我可以拍照。几点？'),
          line('Tom', 'Um Viertel nach drei. Treffpunkt: Haltestelle.', '三点一刻。车站碰头。'),
          line('Lena', 'Ich kann leider nicht. Ich habe am Montag Prüfung.', '可惜我不行。我星期一有考试。'),
          line('Tom', 'Um sieben koche ich für alle. Kannst du dann?', '七点我给大家做饭。那时候你行吗？'),
          line('Lena', 'Essen? Ja, gern!', '吃饭？好啊！'),
        ],
      },
      questions: [
        { ...choice('q1', 'Tom 星期天做什么？', ['Fußball spielen', 'schwimmen', 'joggen']), type: 'heardChoice', can: 0, from: [0] },
        { ...choice('q2', '几点碰头？', ['3:15', '2:45', '3:30']), type: 'heardChoice', can: 3, from: [2] },
        { ...choice('q3', '踢球的时候 Lin 做什么？', ['Fotos machen', 'Musik hören', 'kochen']), type: 'heardChoice', can: 0, from: [1] },
        { ...choice('q4', 'Lena 什么时候来？', ['um sieben', 'um Viertel nach drei', 'am Montag']), type: 'heardChoice', can: 3, from: [3, 4, 5] },
      ],
      speak: [
        { ...reply('k1', '说你喜欢看书。', ['Ich lese gern.'], ['Lena', 'Was machst du gern?']), can: 0 },
        { ...reply('k2', '说你不喜欢洗碗。', ['Nein, ich spüle nicht gern.', 'Ich spüle nicht gern.', 'Nein, nicht gern.'], ['Lena', 'Spülst du gern?']), can: 0 },
        { ...reply('k3', '约 Lena 去看电影。', ['Möchtest du ins Kino gehen?', 'Lena, möchtest du ins Kino gehen?']), can: 1 },
        { ...reply('k4', '说可惜星期五不行。', ['Am Freitag kann ich leider nicht.', 'Leider nicht.', 'Ich kann leider nicht.'], ['Tom', 'Kannst du am Freitag?']), can: 2 },
        { ...reply('k5', '说行，星期六你能去。', ['Ja, am Samstag kann ich.', 'Ja, am Samstag kann ich mitkommen.', 'Ja, gern!'], ['Tom', 'Kannst du am Samstag?']), can: 2 },
      ],
    },
  },
];

export const findStoryLesson = id => STORY_LESSONS.find(l => l.id === id) || null;

// 配音清单：每条 { voice, text, kind, lesson }。text 是要念的字（有 say 用 say）。tools/voice-script.mjs 用它生成清单。
export function storyAudioItems() {
  const seen = new Set(), out = [];
  const add = (voice, text, kind, lesson) => {
    if (!text) return;
    const key = `${voice}|${text}`;
    if (!seen.has(key)) { seen.add(key); out.push({ voice, text, kind, lesson }); }
  };
  const fromExercise = (x, id) => {
    if (x.type === 'listenChoice' || x.type === 'spell') add(x.voice, x.say || x.audioText, 'exercise', id);
    if (x.type === 'assemble') add(WORD_VOICE, x.answer, 'exercise', id);
    if (x.type === 'response') { if (x.cue) add(x.cue.who, x.cue.de, 'cue', id); add('Lin', x.model.replace(/L – I – N/, 'Ell, Ih, Enn'), 'model', id); }
  };
  const addPoints = (c, id) => (c.points || []).forEach(p => { if (Array.isArray(p)) add(WORD_VOICE, plainPoint(p[1]), 'card', id); });
  for (const [who, c] of Object.entries(STORY_CAST)) add(who, c.hi, 'intro', 'cast');
  for (const l of STORY_LESSONS) {
    (l.lines || []).forEach(s => add(s.who, s.say || s.de, 'line', l.id));
    (l.preview || []).forEach(p => add(WORD_VOICE, p.say || p.de.replace('…', '').trim(), 'word', l.id));
    (l.words || []).forEach(w => add(WORD_VOICE, w.de, 'word', l.id));
    (l.words || []).forEach(w => [...(w.more?.col || []), ...(w.more?.ex || [])].forEach(([de]) => add(WORD_VOICE, de.replace('…', '').trim(), 'word', l.id)));
    (l.words || []).forEach(w => (w.senses || []).forEach(s => add(WORD_VOICE, s.ex[0], 'word', l.id)));
    (l.cards || []).forEach(c => (c.split?.more || []).forEach(m => add(WORD_VOICE, m[3], 'word', l.id)));
    (l.phrases || []).forEach(p => add(WORD_VOICE, p.de.replace('…', '').trim(), 'word', l.id));
    (l.sounds?.steps || []).forEach(s => {
      if (s.type === 'sound') { add(WORD_VOICE, s.say, 'letter', l.id); s.words.forEach(w => add(WORD_VOICE, plainWord(w.w), 'word', l.id)); }
      if (s.type === 'pair') s.items.forEach(x => add(WORD_VOICE, x.say, 'word', l.id));
      if (s.type === 'echo') add(s.voice, s.say, 'word', l.id);
      if (s.type === 'ex') fromExercise(s.ex, l.id);
      if (s.type === 'stop') s.stop.blind.forEach(b => add(WORD_VOICE, b.say || b.de, 'word', l.id));
      if (s.type === 'card') addPoints(s.card, l.id);
    });
    (l.cards || []).forEach(c => { addPoints(c, l.id); if (c.drill) { c.table.rows.forEach(r => r.slice(1).forEach((_, k) => add(WORD_VOICE, rowSay(r, k + 1), 'card', l.id))); c.drill.forEach(d => add(WORD_VOICE, drillSay(d), 'card', l.id)); } (c.on || []).forEach(i => add(WORD_VOICE, rowSay(c.table.rows[i]), 'card', l.id)); add(WORD_VOICE, c.example, 'card', l.id); (c.pairs || []).forEach(t => add(WORD_VOICE, t, 'card', l.id)); (c.contrast || []).flat().forEach(t => add(WORD_VOICE, t, 'card', l.id)); });
    if (l.wordPack) { l.wordPack.items.forEach(i => add(WORD_VOICE, i.de, 'pack', l.id)); l.wordPack.exercises.forEach(x => fromExercise(x, l.id)); }
    [...(l.exercises || []), ...(l.speak || []), ...(l.reviews || [])].forEach(x => fromExercise(x, l.id));
    if (l.reading) { l.reading.lines.forEach(s => add(s.who, s.say || s.de, 'reading', l.id)); l.reading.newWords.forEach(w => add(WORD_VOICE, w.de, 'word', l.id)); }
  }
  for (const u of STORY_UNIT_SUMMARIES) {
    u.newRows.forEach(r => add(WORD_VOICE, r.de, 'card', `unit-${u.unit}`));
    if (u.intro) {
      u.intro.lines.forEach(x => add(x.who, x.say || x.de, 'line', `unit-${u.unit}`));
      u.intro.card.table.rows.forEach(r => r.slice(1).forEach((_, c) => add(WORD_VOICE, rowSay(r, c + 1), 'card', `unit-${u.unit}`)));
      u.intro.card.drill.forEach(d => add(WORD_VOICE, drillSay(d), 'card', `unit-${u.unit}`));
    }
    u.tables.forEach(t => t.rows.forEach(r => r.slice(1).forEach((_, c) => add(WORD_VOICE, rowSay(r, c + 1), 'card', `unit-${u.unit}`))));
    u.exercises.forEach(x => fromExercise(x, `unit-${u.unit}`));
    if (u.quiz) {
      u.quiz.listen.lines.forEach(s => add(s.who, s.say || s.de, 'line', `unit-${u.unit}`));
      [...u.quiz.questions, ...u.quiz.speak].forEach(x => fromExercise(x, `unit-${u.unit}`));
    }
  }
  return out;
}

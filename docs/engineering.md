# 工程说明：代码在哪、怎么预览、怎么发布

给接手开发的人（或模型）看。产品是什么见 [产品宪法](product.md)；内容怎么写见 [怎么写一篇课文课](course-authoring.md)；字段见 [schema](schema.md)。

## 现状（2026-11-16）

- 纯静态网页，原生 ES Modules，没有构建步骤。部署在 GitHub Pages（`main` 分支根目录），根地址跳到 `heft/`。
- 线上：第 1–17 课（第 1–3 课开头带发音小节）、第 1–5 单元总表和小测。进度表共 32 课。
- 学习进度只存在这台手机的浏览器里（`localStorage` 的 `md.heft.v1`），清缓存就没了。
- 发音评分走 `worker/`（Cloudflare Worker → Azure Speech）。评分连不上时自动退回“听原声 / 听我的”，不卡课。2026-12-23 查明：线上一直录不到评分用的声音，是缺了 `js/pcm-capture-worklet.js`，已补回；补回后再看 Azure 账户通不通。

## 文件地图

| 位置 | 做什么 |
|---|---|
| `data/story-lessons.js` | 全部课程内容：角色、每一课、词卡的搭配例句、单元总表和小测、要录音的清单 |
| `data/vocab.js` | 词库（复数、词性等），课里的重点词用 `id` 引用 |
| `heft/index.html` | 入口。里面的 `?v=N` 是缓存版本号 |
| `heft/js/flow.js` | 把一课排成一屏一屏的步骤（含两天课怎么切、手帐页的数据） |
| `heft/js/store.js` | 学习进度：今天该学什么、复习排期、学习日志 |
| `heft/js/app.js` | 路由、首页、「我的」、学习记录 |
| `heft/js/screens.js`、`screens2.js` | 每一种屏怎么画（`RENDER[type]`）、每一种题怎么做（`EX[type]`） |
| `heft/js/play.js` | 做题：选择、配对、打字、开口，和共用的批改条 `showSlip` |
| `heft/js/pages.js` | 完成页、课的封面卡、可分动词拆开、钟点小钟 |
| `heft/js/feel.js` | 提示音、振动、红笔、贴纸的小动作 |
| `heft/js/sounds.js` | 发音小节：一音一屏、听辨、拼名字、名牌、小节结束；每课的发音点 |
| `heft/js/graph.js` | 手帐的知识网：有哪些点、谁接着谁、哪些算常错、练一条出哪几题（纯逻辑） |
| `heft/js/notebook.js` | 「手帐」各页：常错 + A1 地图、单元页、一条、一课、四个目录 |
| `heft/js/album.js` | 「我的」页上的学习日历 |
| `heft/js/art.js`、`art-lessons.js`、`sprites*.js` | 头像、贴纸、封面场景、图标（见 `docs/design.md`） |
| `heft/js/mouth.js` | 会动的口型：每个音一行时间表 |
| `heft/js/audio.js` | 播放录音、音效 |
| `heft/js/player.js` | 整段课文的播放器：暂停续播、拖动、慢速（带字幕听和盲听共用） |
| `heft/css/` | `tokens.css`、`ds.css` 是设计系统拷贝；`heft.css`、`notebook.css`（手帐，都带 `.nb`）、`play.css`（做题、词卡、完成页；新样子的屏挂 `.p34`）、`lines.css`（每一屏的三条对齐线）、`sounds.css`（发音）是应用自己的 |
| `js/` | 录音和发音评分（应用共用） |
| `audio/story/` | 录音文件和清单 `manifest.json` |
| `tools/voice-script.mjs`、`tools/gen_story_audio.py` | 生成配音清单、批量录音 |
| `tools/check_voice.py`、`tools/voice_review.py` | 机器查读音、做给人听的试听页；结论在 `tools/voice-check.json` |
| `tests/` | `npm test`。`story-lesson.test.mjs` 查内容硬规则，`heft.test.mjs` 查流程和进度 |
| `lab/` | 原型、草稿、设计记录。**不进仓库** |

## 本机预览

```bash
python3 -m http.server 8423 --bind 127.0.0.1
```

打开 `http://localhost:8423/heft/`。直接跳到某一屏：

| 地址 | 去哪 |
|---|---|
| `#/lesson/sl-05/12` | 第 5 课的第 12 步（两天课按当前进度是第 1 天还是第 2 天来数） |
| `#/quiz/unit-2/0` | 第 2 单元总表和小测的第 0 步 |
| `#/review`、`#/heft`、`#/me`、`#/log` | 复习、手帐、我的、学习记录 |

预览时容易上当的三件事：

- **缓存**：改了文件，浏览器还在用旧的。先对改过的文件 `fetch(文件, { cache: 'reload' })`（带 `?v=N` 的要连参数一起），再刷新。
- **动画被冻住**：预览面板里动画和过渡会停在半路，截图看着像坏了。先 `document.getAnimations().forEach(a => a.finish())`，或者直接读页面状态来核对。
- **评分和麦克风**在本机测不了，评分服务只认线上地址。

要造一份学习进度来看后面的课：在页面里 `import('./js/store.js')`，用 `completeLesson` / `completeDay1` / `completeQuiz` 往前推，再 `save`。清空用 `localStorage.removeItem('md.heft.v1')`。

## 复习怎么排（2026-12-23）

- `store.js` 的 `reviewQueue` 出今天的题：词 `cards`、词包组 `packs`、做错的练习 `wrong` 合在一起，每天最多 `DAILY`（15）题；错过的在前，其次是拖得最久的。今天做了几题记在 `rv`。
- 词分 0–3 级，一级一种考法（`flow.js` 的 `LEVELS`）。做对升级；最多错过一次的词跳过第 2 级；没做对级别不变、明天再来，这一轮最后也再问一次（`askAgain`，不改排期）。
- 两天课第 2 天练过、没做错的词算复习过一次，所以学第 2 天之前不出这一课的词。
- 上课做错：考词的记到词上，其余原题留到明天（`mistake`）。
- 改间隔之前先看测试“每天最多 15 题……”：答对率 75% 时积压不能一直涨。

## 手帐的「常错」怎么算（2026-12-23）

- 每道语法题的对错记到它考的那一条上：`store.js` 的 `pts[课 id.key]`，只留最近 12 题。做满 5 题、错三成以上才算常错（`graph.js` 的 `WEAK_MIN`、`WEAK_RATE`）；练一轮全对就清掉重记。
- 词：错过两次以上、最近一次还没做对，最多列 5 个。
- `gram` 是旧的按课累计，一课几条语法分不开，留着不删，也不拿来猜。
- 学完一课的第 1 天，`fresh` 记下这一课，下次打开手帐直接翻到那个单元，看它上色。

## 排版检查（每次上线前必跑）

在本机预览里把窗口调到 412 和 360 宽，各跑一遍：

```js
const { seed } = await import('/tools/layout-check.js'); seed();            // 造一份“全部学完”的进度并刷新（会盖掉本机进度）
const { check } = await import('/tools/layout-check.js'); await check();    // 逐屏查溢出、字压字、中文竖排、被底部按钮挡住；题目会随便答一下，答完的画面也查
const { checkWords } = await import('/tools/layout-check.js'); await checkWords(); // 每个词的每种复习题、词卡、词包组；看图题的贴纸是不是空的。先打开任意一课再跑，首页上跑不了
const { checkHome } = await import('/tools/layout-check.js'); await checkHome();   // 每一课的首页封面：词签在不在窗口里、有没有离开原位
const { checkBook } = await import('/tools/layout-check.js'); await checkBook();   // 手帐的每一页。先 seed() 查一遍，再 seed({ upTo: 0 })（什么都没学）查一遍
```

查不到录完音之后的画面，这个要自己看。跳得太快浏览器会吞掉跳转，脚本会等到真的翻到那一屏再查；一次查三五课，别全部一起跑。

**预览要用从仓库导出的干净副本**，不要直接用项目文件夹：文件夹里有 OneDrive 同步回来的旧文件，会掩盖“线上缺文件”（2026-11-15 误删录音文件就是这样漏掉的，评分坏了一个多月）。`git add` 之后 `git checkout-index -a --prefix=<临时目录>/`，在那里起服务。

### 检查漏过的毛病（2026-12-24 总结）

- **全套检查交给嵌套对话跑**：`node lab/check/run.mjs all`（自己起服务、自己关，端口不会撞；只查几课用 `quick sl-14 unit-5`，截图用 `shot`）。改完代码的对话只看结果。脚本在 `lab/`，不进仓库。
- **0 问题不等于没问题**：脚本只认得它学过的毛病。加了新内容、新画，一定抽十来屏看图。喇叭压住复数、空白贴纸、封面词签掉出窗口，都是人先看到的。
- **每漏一个毛病，就补一条检查**，并确认它在修之前会报、修之后不报。
- **样式要写窄**：新样式别用 `.nb .note` 这种两处都有的类名（手帐的一条规则把 13 课封面的词签全挤掉了）。加样式前先搜一下类名还有谁在用。
- **数据里写了名字，不等于东西真的在**：贴纸、录音、文件都按实物查，不按登记查。
- **插进新课用新 `id`，旧 `id` 不改**；步数变了的课，在 `store.js` 的 `migrate` 里让学到一半的人从当天开头来。

## 发布步骤

> 上线前先拼一份干净副本再测（`git clone` 到临时目录，只拷要提交的文件，`ROOT=副本 node lab/check/run.mjs all`）。本机有 OneDrive 同步回来的旧文件，会掩盖线上缺文件：第 4 单元就这样查出两条录音没进仓库。

**提交和推送都要作者明确说了才做。** 每次推送前都问。

1. 测试全绿：`node --test $(git ls-files tests | grep '\.test\.mjs$')`（`npm test` 会带上本机残留的旧测试）。
2. 改过 `heft/` 下的 js 或 css：把 `heft/index.html` 里所有 `?v=N` 一起加 1。
3. 提交（提交说明用中文，说清对学习的人来说变了什么）。
4. 推到 `main`，等 Pages 发布完：
   ```bash
   gh api repos/zhujiang777/mein-deutsch/pages/builds/latest --jq '.status+" "+.commit'
   ```
   出现 `built <这次的提交号>` 才算发完。
5. 用 `curl` 核对线上：入口里的版本号、这次改动的一个特征字符串、一条新录音能取到。
6. 告诉作者上线了什么、哪些没验证（新录音没人听过、动作手感、没整课走完的部分），请他在手机上看。

## 录音

- 一人一声，声音名字写在 `data/story-lessons.js` 的 `STORY_CAST`；念单词用 `WORD_VOICE` 那个角色的声音。
- 改了任何要念的德语：`node tools/voice-script.mjs`，再 `python3 tools/gen_story_audio.py`（只补缺的；`--dry` 先看条数和额度，`--redo <id>` 重录一条，`--role <角色>` 重录一个角色）。
- 录完跑一次 `python3 tools/level_audio.py --only <新录的 id>`：把录音调到一样响（不重新压缩，音质和大小不变）。
- **单个词和整句用两个模型**：整句的模型不能指定语言，单念一个 `was` 会读成英语（2026-12-24 查出 23 个词错 9 个）。单个词改用能指定德语的模型，工具会自动分。
- 还读错的，把要念的字和音标写进 `tools/voice-fixes.json`（如 `"Jott": "/jɔt/"`），再 `--redo <id>`。界面上的字不变。
- **录完必须查读音**，否则 `npm test` 不过：
  1. `python3 tools/check_voice.py`：本机语音识别听一遍新录的，标出可疑的。它只负责挑，不能证明没问题。
  2. `python3 tools/voice_review.py`：把没人听过的单个词和可疑的做成试听页 `lab/voice-review/index.html`，给作者听。
  3. 作者把结果粘贴回来，存成文件，`python3 tools/voice_review.py --apply <文件>`。录音一重录，旧结论自动作废。
- 识别工具装在项目外 `~/.local/share/mein-deutsch/voice-check/`：`venv/`（Python 3.12，装 `mlx-whisper`，不用装 `torch`）和 `model/`（Hugging Face 的 `mlx-community/whisper-large-v3-turbo`，约 1.6 GB）。只能在 Apple 芯片的 Mac 上跑，录音不上传。
- **密钥只在本机的一个文件里，不进仓库，也不出现在对话里。** 评分服务的访问码和 Azure 的密钥同样只由作者自己填。
- 新角色的声音从作者声音库里现成的德语声音里挑，名字要和库里一致。

### 录音踩过的坑（2026-12-24 排查 1607 条录音的经验）

- **先后顺序不能换**：录音 → 调音量 → 机器查 → 作者听 → 提交。查完再动文件（哪怕只调音量），结论就作废，要重查。
- **换模型、换声音、加新角色，先试音再批量录**：用下面这组容易错的词，每种录法各录一遍，和现在的录音、Mac 德语朗读并排，作者选定再录。
  was、die、wo、so、in、hier、wer、dann、wann、Rad、Bier、null、elf、alt、gelb、Wien、kochen、schön，字母名 Ell、Err、Fau、Jott、Weh
- **录法选对了，也不等于每条都对**：同一种录法每次念出来不一样（Ell 试音时对，批量录时错）。所以按条验收，不按录法验收。
- **容易读错的四类**：和英语同形的词；字母名和拼字母；很短的重复或应答（So, so.）；一串国际通用的地名（China, Japan, Korea）。整句很少错。
- **改读音的次序**：短语先加进 `voice-fixes.json`，换成单个词用的模型重录；还不对再写音标；再不对就录 3–4 条候选让作者挑。
- **机器只负责挑，人负责定**：它抓“读成英语”很准，但正确的单个词也有四成被错怪，元音长短、ch、r 听不出来。换了声音或识别模型，要重新量门槛：先确认已知读错的能全部抓到。
- **作者听的是“有没有读成英语”，不是“标不标准”**：发音课的例词，要另请懂德语发音的人抽听。
- **已经听过的不要整批重录**：`--single`、`--all`、`--role` 会让听过的结论全部作废，个别不对只用 `--redo <id>`。
- **几个对话同时开工时，只由一个跑 `check_voice.py`**：结论都写进同一个文件，同时跑会互相覆盖。

## 几个对话同时开工

- **开工先说清谁动哪些文件**，发现文件被别人改了，先问清楚再动，不覆盖、不还原。
- 设计对话只写 `lab/ds-explore/`，定稿后附一份能直接并的代码和说明（像第 39 轮的 `merge/apply.py`：原文对不上就停）。主对话来并。
- `manifest.json`、`voice-script.json`、`voice-check.json` 同一时间只由一个对话写。
- 各自只提交自己的文件，不用 `git add -A`。后提交的在前一个提交之上接着提。
- 端口被占就换一个，只停自己起的程序。

## 改代码时的规矩

- 课怎么上（步骤的顺序、两天怎么切）是产品宪法定的，不自己改；要改先问作者，并改宪法。
- 加一种新题型或新屏，等于改“一课的结构”，同样先问作者。
- 新字段要同时写进 `docs/schema.md`，新的硬规则尽量写成测试。
- 改已有的画法、样式，先在本机按手机宽度看；作者点名哪里就只改哪里。
- 分段做：每一段都能独立收尾（测试全绿、能提交、能上线），不要留半截。

## 已知没做完的

| 事 | 状态 |
|---|---|
| 发音评分 | 补回录音文件上线后，作者在手机上重测 |
| 动效手感（封面翻开、翻页、拖拽） | 留到做 App 时用真机一起调，之前不零散改 |
| 进度只在本机 | 做 App 时加账号和同步；在那之前给外人试用要先有备份办法 |
| 矮屏（高度 640 左右） | 手帐页要稍微滚动才看全 |
| 第 8–32 课 | 大纲在 `docs/course-outline.md`，按单元写 |

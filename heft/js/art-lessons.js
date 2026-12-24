// heft/js/art-lessons.js —— 试学课插画：首页窗口小场景 + 预习词贴纸。纯数据，无副作用。
// 画法同设计系统 sprites.js：手绘线稿（rough 抖线）+ 错版色块（illus-* 往右下错开 ~2）+ 网点（dots-ink）。
// 依赖页面里已有 sprites.js 的 defs：filter #rough #rough-s #sticker，pattern #dots-ink。
// 自带的 id 只有 sl-01 的 clipPath #al-sl01-win（同一页面里 sl-01 只放一次即可）。
// 颜色全部是 tokens.css 的变量（带回退值）。
//
// SCENES[id] = { svg, labels }
//   svg：viewBox 0 0 300 220，引线已画在图里。
//   labels：[{ de, art, x, y }]，x/y = 这条词「左上角」在场景里的相对位置（0–1）。
//           按首页窗口的排法设计：场景宽约 232px、词 15px 时刚好不压物品。art 为 null 表示专有名词（不上色）。
// PICS[name] = svg：viewBox 0 0 96 96，自带白色贴纸边（#sticker），图形留出 10 以上的边距。

const V = (n, f) => `var(--${n},${f})`;
const K = {
  ink: V('ink', '#24272c'), ink2: V('ink-2', '#3b3e44'),
  ochre: V('illus-ochre', '#e8b35e'), sky: V('illus-sky', '#94c3e8'),
  mint: V('illus-mint', '#a5d3b6'), coral: V('illus-coral', '#ef907d'),
  card: V('card', '#fffdf6'), wash: V('wash', '#e3eef8'),
  skyInk: V('sky-ink', '#3f7aa8'), white: V('sticker-edge', '#ffffff'),
};
const FONT = V('font-sans', "'Instrument Sans',system-ui,sans-serif"); // 只能用单引号：这个值要插进 style="…"，双引号会把属性截断、字号全部失效（2026-11-16 修）

const svg = (vb, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" aria-hidden="true">${body}</svg>`;
// 错版色块：整组往右下错开
const off = (body, dx = 2, dy = 1.6) => `<g transform="translate(${dx} ${dy})">${body}</g>`;
const f = (d, c) => `<path d="${d}" style="fill:${c}"/>`;
const dots = (d, o = 0.16) => `<path d="${d}" style="fill:url(#dots-ink);opacity:${o}"/>`;
const ink = (w, body, flt = 'rough') =>
  `<g style="fill:none;stroke:${K.ink};stroke-width:${w};stroke-linecap:round;stroke-linejoin:round" filter="url(#${flt})">${body}</g>`;
const p = d => `<path d="${d}"/>`;
const lead = (...ds) =>
  `<g style="fill:none;stroke:${K.ink2};stroke-width:1.3;stroke-linecap:round" filter="url(#rough-s)">${ds.map(p).join('')}</g>`;
const txt = (x, y, s, size, color = K.ink, w = 600, anchor = 'middle') =>
  `<text x="${x}" y="${y}" text-anchor="${anchor}" style="font-family:${FONT};font-size:${size}px;font-weight:${w};fill:${color}">${s}</text>`;
const hi = d => `<path d="${d}" style="fill:none;stroke:${K.white};stroke-width:1.6;stroke-linecap:round"/>`;

/* ---------- 场景 ---------- */

// sl-00 楼下：路牌 Schillerstraße、门牌 8、对讲门铃三个名牌、大门
const bellRow = (y, name) => `
  ${off(`<circle cx="52" cy="${y}" r="8.5" style="fill:${K.ochre}"/>`, 1.2, 1)}
  <path d="M68 ${y - 12}H160V${y + 12}H68Z" style="fill:${K.card}"/>
  ${txt(114, y + 6, name, 17, K.ink)}`;
const bellRowInk = y => `<circle cx="52" cy="${y}" r="8.5"/><path d="M68 ${y - 12}H160V${y + 12}H68Z"/>`;
const sl00 = svg('0 0 300 220', `
  ${off(`
    <path d="M30 60H174V198H30Z" style="fill:${K.wash}"/>
    <path d="M198 54H286V206H198Z" style="fill:${K.sky}"/>
    <path d="M222 12H258V42H222Z" style="fill:${K.skyInk}"/>`)}
  ${dots('M246 54H286V206H246Z', 0.14)}
  <path d="M212 70H272V134H212Z" style="fill:${K.wash}"/>
  ${hi('M220 80l10-6M220 92l18-12')}
  <path d="M16 12H160V40H16Z" style="fill:${K.card}"/>
  ${txt(88, 32, 'Schillerstraße', 16, K.ink)}
  ${txt(240, 35, '8', 23, K.white, 700)}
  ${bellRow(108, 'Krause')}${bellRow(140, 'Becker')}${bellRow(172, 'Vogel')}
  <g style="fill:${K.ink}">${[0, 1, 2].map(r => [0, 1, 2, 3, 4, 5].map(c => `<circle cx="${80 + c * 9}" cy="${72 + r * 7}" r="1.4"/>`).join('')).join('')}</g>
  ${ink(1.7, `
    <path d="M10 206C90 205 210 206.5 292 206"/>
    <path d="M30 60H174V198H30Z"/>
    ${bellRowInk(108)}${bellRowInk(140)}${bellRowInk(172)}
    <path d="M198 206V54H286V206"/><path d="M212 70H272V134H212Z"/>
    <path d="M208 150h16M210 150v8"/>
    <path d="M222 12H258V42H222Z"/>
    <path d="M16 12H160V40H16Z"/>`)}
  ${ink(1, '<path d="M20 16H156V36H20Z"/>', 'rough-s')}`);

// sl-01 厨房：窗外公交开过去（被窗框切掉一截），窗边一片窗帘，桌上一杯咖啡，行李箱刚拖进来、还斜着
const mug = 'M146 128H198L194 182C193.5 185.5 150.5 185.5 150 182Z';
const BUS = 'M56 94V64C56 60 58 58 62 58H200V94Z';
const CASE = 'M237 118H279C282 118 284 120 284 123V174C284 177 282 179 279 179H237C234 179 232 177 232 174V123C232 120 234 118 237 118Z';
const sl01 = svg('0 0 300 220', `
  <defs><clipPath id="al-sl01-win"><path d="M24 38H130V104H24Z"/></clipPath></defs>
  ${off(`<path d="M22 36H132V106H22Z" style="fill:${K.wash}"/>`)}
  <g clip-path="url(#al-sl01-win)">
    ${off(`<path d="${BUS}" style="fill:${K.ochre}"/>`)}
    <path d="M62 64H76V82H62Z" style="fill:${K.card}"/><path d="M84 64H160V76H84Z" style="fill:${K.card}"/>
    <circle cx="78" cy="96" r="6" style="fill:${K.ink2}"/>
    ${ink(1.7, `<path d="${BUS}"/><path d="M62 64H76V82H62ZM84 64H160V76H84ZM106 64V76M128 64V76"/><circle cx="78" cy="96" r="6"/>`)}
  </g>
  ${hi('M30 48l10-8M30 60l18-14')}
  ${off(`<path d="M108 36H132V106H124C122 94 128 84 124 74C115 68 110 54 108 36Z" style="fill:${K.mint}"/>`, 1.6, 1.2)}
  ${dots('M108 36H132V106H124C122 94 128 84 124 74C115 68 110 54 108 36Z', 0.14)}
  ${ink(1.7, `<path d="M108 36C110 54 115 68 124 74C128 84 122 94 124 106"/><path d="M119 71C122 67 128 67 131 71" style="stroke-width:1.3"/>
    <path d="M118 42C120 50 122 57 126 63M126 84C127 92 127 99 128 104" style="stroke-width:1.1"/>`)}
  <g transform="rotate(-6 284 183)">
    ${off(`<path d="${CASE}" style="fill:${K.coral}"/><path d="M241 118H247V179H241ZM269 118H275V179H269Z" style="fill:${K.ochre}"/>`)}
    ${dots('M266 118H284V179H266Z', 0.15)}
    ${hi('M237 126v14')}
    <path d="M252 106L262 110L258 120L248 116Z" style="fill:${K.card}"/>
    ${ink(1.7, `<path d="${CASE}"/><path d="M249 118V111C249 109 250 108 252 108H264C266 108 267 109 267 111V118"/>
      <circle cx="240" cy="183" r="3.4"/><circle cx="276" cy="183" r="3.4"/>
      <path d="M252 106L262 110L258 120L248 116Z" style="stroke-width:1.2"/>`)}
  </g>
  ${off(`<path d="${mug}" style="fill:${K.sky}"/><path d="M147.2 143H196.8L196.3 150H147.7Z" style="fill:${K.coral}"/>`)}
  <path d="M150 128C150 125 194 125 194 128S150 131 150 128Z" style="fill:${K.ink2}"/>
  ${ink(1.7, `
    <path d="M10 186C90 185 210 186.5 292 186"/>
    <path d="M22 36H132V106H22Z"/><path d="M16 109H138"/>
    <path d="${mug}"/><path d="M146 128C146 122 198 122 198 128S146 134 146 128Z"/>
    <path d="M197.6 139C213 137 214 165 195.4 167"/><path d="M197 146C205.5 145 205.5 159 196 160.5"/>
    <path d="M174 116C169 110 179 106 174 98M188 116C183 110 193 106 188 98"/>`)}
  ${lead('M44 28C52 38 60 46 68 56', 'M164 72C162 90 158 106 154 122')}`);

// sl-02 地图：折叠地图，两枚图钉 Köln → Singapur，虚线连起来
const pin = (x, y, c) => off(`<path d="M${x} ${y}C${x - 4} ${y - 9} ${x - 10} ${y - 14} ${x - 10} ${y - 21}A10 10 0 0 1 ${x + 10} ${y - 21}C${x + 10} ${y - 14} ${x + 4} ${y - 9} ${x} ${y}Z" style="fill:${c}"/>`, 1.4, 1.2);
const pinInk = (x, y) => `<path d="M${x} ${y}C${x - 4} ${y - 9} ${x - 10} ${y - 14} ${x - 10} ${y - 21}A10 10 0 0 1 ${x + 10} ${y - 21}C${x + 10} ${y - 14} ${x + 4} ${y - 9} ${x} ${y}Z"/><circle cx="${x}" cy="${y - 21}" r="3.6"/>`;
const mapP = 'M14 46L82 40L148 46L214 40V200L148 206L82 200L14 206Z';
const sl02 = svg('0 0 300 220', `
  ${off(`<path d="${mapP}" style="fill:${K.wash}"/>`)}
  ${off(`
    <path d="M34 66C46 56 64 58 72 64C78 72 76 82 68 90C58 96 44 96 38 88C30 82 28 72 34 66Z"/>
    <path d="M44 104C58 98 78 102 84 112C88 126 82 146 74 160C68 172 60 176 56 166C52 150 44 140 40 126C38 116 38 108 44 104Z"/>
    <path d="M86 70C104 56 140 54 168 60C186 66 196 78 194 92C190 104 178 110 170 112C166 122 162 130 158 134C154 130 152 122 148 116C138 118 124 120 112 114C100 108 90 98 88 90C84 82 84 76 86 70Z"/>
    <path d="M178 168C184 160 198 160 204 166C208 174 202 182 194 184C184 186 176 178 178 168Z"/>
    <path d="M170 136C174 134 180 136 182 140C178 142 172 142 170 136Z"/>`.replace(/<path /g, `<path style="fill:${K.mint}" `), 2.2, 1.8)}
  ${dots('M82 40L148 46V206L82 200Z', 0.12)}
  ${pin(62, 78, K.coral)}${pin(160, 136, K.ochre)}
  ${ink(1.7, `
    <path d="${mapP}"/><path d="M82 40V200M148 46V206"/>
    ${pinInk(62, 78)}${pinInk(160, 136)}`)}
  <path d="M68 60C96 30 150 50 154 108" style="fill:none;stroke:${K.ink2};stroke-width:1.6;stroke-linecap:round;stroke-dasharray:1 6" filter="url(#rough-s)"/>
  ${lead('M44 26C50 32 56 38 60 48', 'M218 98C200 104 184 110 172 114')}`);

// sl-03 厨房：墙上的日历（das Jahr）、医学书摞在书上、一口锅冒着气
const pot = 'M206 132H278V164C278 172 272 178 264 178H220C212 178 206 172 206 164Z';
const sl03 = svg('0 0 300 220', `
  ${off(`
    <path d="M22 26H104V118H22Z" style="fill:${K.card}"/>
    <path d="M22 26H104V48H22Z" style="fill:${K.coral}"/>
    <path d="M96 150H186V178H96Z" style="fill:${K.coral}"/>
    <path d="M104 128H178V150H104Z" style="fill:${K.mint}"/>
    <path d="${pot}" style="fill:${K.sky}"/>
    <path d="M202 126C202 118 282 118 282 126Z" style="fill:${K.card}"/>
    <circle cx="242" cy="113" r="5" style="fill:${K.ochre}"/>`)}
  <path d="M22 26H104V118H22Z" style="fill:${K.card}"/>
  ${off('<path d="M22 26H104V48H22Z"/>'.replace('<path', `<path style="fill:${K.coral}"`), 2, 1.6)}
  <g style="fill:${K.ink2}">${[0, 1, 2, 3].map(r => [0, 1, 2, 3, 4].map(c => `<rect x="${32 + c * 14}" y="${58 + r * 14}" width="6" height="4" rx="1"/>`).join('')).join('')}</g>
  <path d="M130 158V170M124 164H136" style="fill:none;stroke:${K.white};stroke-width:3.4;stroke-linecap:round"/>
  ${dots('M252 132H278V164C278 172 272 178 264 178H252Z', 0.16)}
  ${dots('M160 150H186V178H160Z', 0.14)}
  ${ink(1.7, `
    <path d="M10 180C90 179 210 180.5 292 180"/>
    <path d="M22 26H104V118H22Z"/><path d="M22 48H104"/>
    <path d="M40 20V32M86 20V32"/>
    <path d="M57 86A10 10 0 1 0 77 86A10 10 0 1 0 57 86" style="stroke:${K.coral};stroke-width:1.5"/>
    <path d="M96 150H186V178H96Z"/><path d="M104 128H178V150H104Z"/>
    <path d="M178 154H186M178 160H186M178 166H186" style="stroke-width:1.1"/>
    <path d="M110 133H150" style="stroke-width:1.2"/>
    <path d="${pot}"/><path d="M202 126C202 118 282 118 282 126Z"/><path d="M200 127H284"/>
    <circle cx="242" cy="113" r="5"/>
    <path d="M206 140C198 140 196 148 206 148M278 140C286 140 288 148 278 148"/>
    <path d="M226 104C221 98 231 92 226 84M242 98C237 92 247 86 242 76M258 104C253 98 263 92 258 84"/>`)}
  ${lead('M146 22C130 26 118 32 108 40')}`);

// sl-04 门口：3 号房门（猫眼、门把手）、一把大钥匙
const door = 'M40 14H150V206H40Z';
const keyBow = '<circle cx="196" cy="132" r="18"/>';
const keyBit = 'M212 127H282V137H276V149H268V141H262V151H254V137H212Z';
const sl04 = svg('0 0 300 220', `
  ${off(`
    <path d="${door}" style="fill:${K.ochre}"/>
    <path d="M78 38H112V64H78Z" style="fill:${K.card}"/>
    <g transform="translate(0 -34) rotate(-14 236 140)">${keyBow.replace('<circle', `<circle style="fill:${K.ochre}"`)}<path d="${keyBit}" style="fill:${K.ochre}"/></g>`)}
  ${dots('M118 14H150V206H118Z', 0.14)}
  <path d="M124 110H136V148H124Z" style="fill:${K.card}"/>
  <circle cx="95" cy="84" r="4" style="fill:${K.ink2}"/>
  ${txt(95, 59, '3', 21, K.ink, 700)}
  ${ink(1.7, `
    <path d="M10 206C90 205 210 206.5 292 206"/>
    <path d="M34 206V8H156V206"/><path d="${door}"/>
    <path d="M56 100H134V188H56Z" style="stroke-width:1.3"/>
    <path d="M78 38H112V64H78Z"/><circle cx="95" cy="84" r="4"/>
    <path d="M124 110H136V148H124Z"/><path d="M130 118H114"/><circle cx="130" cy="138" r="2"/>
    <g transform="translate(0 -34) rotate(-14 236 140)">${keyBow}<circle cx="196" cy="132" r="6"/><path d="${keyBit}"/></g>`)}
  <g transform="translate(0 -34)">${hi('M184 118c4-4 9-5 13-4')}</g>
  ${lead('M166 30C148 36 132 42 116 48', 'M214 148C212 140 208 134 204 128')}`);

// ===== 第 30 轮 · sl-05 面包店（粘到 art-lessons.js 的「场景」部分、`export const SCENES` 之前） =====
// 面包色：sprites.js 首页场景里 Brezel 用的同一个色（C.bread），这里带回退值。预习贴纸 brot / brezel 也用它。
const BREAD = V('illus-bread', '#cf9455');
// 碱水结：沿用 sprites.js 首页场景那条 pretzel 路径（中心约 195,117），粗墨线垫底 + 窄色线错开 = 带描边的面团（滤镜按路径本身的范围裁，粗描边会被切平，所以组里垫一个透明框把范围撑大）
const PRETZEL = 'M163 140C185 124 210 102 217 94 227 82 250 94 243 117 237 140 210 152 195 152 180 152 153 140 147 117 140 94 163 82 173 94 180 102 205 124 227 140';
const pretzelAt = (cx, cy, s, inner, edge) => `<g transform="translate(${cx} ${cy}) scale(${s}) translate(-195 -117)">
    <g filter="url(#rough)"><rect x="125" y="60" width="140" height="115" style="fill:none"/><path d="${PRETZEL}" style="fill:none;stroke:${K.ink};stroke-width:${inner + edge * 2 / s};stroke-linecap:round"/></g>
    <path d="${PRETZEL}" transform="translate(${1.4 / s} ${1.2 / s})" style="fill:none;stroke:${BREAD};stroke-width:${inner};stroke-linecap:round"/></g>`;

// sl-05 面包店：柜台上一条面包、一个碱水结、一个蛋糕；柜台前沿夹着三张价签
const LOAF5 = 'M24 150C16 128 38 108 63 108S110 128 102 150Z';
const CAKE5 = 'M204 104V136C204 141 276 141 276 136V104';
const priceTag = (x, s) => `<path d="M${x} 158H${x + 44}V178H${x}Z" style="fill:${K.card}"/>${txt(x + 22, 173, s, 13, K.ink, 650)}`;
const sl05 = svg('0 0 300 220', `
  ${off(`
    <path d="M14 156H286V206H14Z" style="fill:${K.wash}"/>
    <path d="M10 148H290V157H10Z" style="fill:${K.sky}"/>
    <path d="${LOAF5}" style="fill:${BREAD}"/>
    <path d="${CAKE5}Z" style="fill:${K.ochre}"/>
    <path d="M222 141H258L254 149H226Z" style="fill:${K.sky}"/>`)}
  ${dots('M246 156H286V206H246Z', 0.12)}
  ${dots('M70 110C92 116 106 132 102 150H70Z', 0.16)}
  <path d="M204 118H276V124H204Z" style="fill:${K.card}"/>
  <path d="M204 104C204 97 276 97 276 104S204 111 204 104Z" style="fill:${K.card}"/>
  ${off(`<circle cx="224" cy="102" r="4.6" style="fill:${K.coral}"/><circle cx="240" cy="99" r="4.6" style="fill:${K.coral}"/><circle cx="256" cy="102" r="4.6" style="fill:${K.coral}"/>`, 1, .8)}
  ${hi('M30 174l14-10M36 192l26-18M196 176l10-7')}
  ${priceTag(42, '3,20')}${priceTag(130, '0,90')}${priceTag(218, '2,50')}
  ${pretzelAt(152, 126, 0.6, 13, 1.7)}
  ${ink(1.7, `
    <path d="M10 206C90 205 210 206.5 292 206"/>
    <path d="M14 157V206M286 157V206"/><path d="M10 148H290V157H10Z"/>
    <path d="${LOAF5}"/>
    <path d="M44 120C48 126 50 132 51 140M62 114C66 121 68 129 69 138M80 118C84 124 86 131 86 139"/>
    <path d="${CAKE5}"/><path d="M204 104C204 97 276 97 276 104S204 111 204 104Z"/>
    <path d="M204 118C220 120.5 260 120.5 276 118M204 124C220 126.5 260 126.5 276 124"/>
    <path d="M196 141H284"/><path d="M226 141L230 148H250L254 141"/>
    <circle cx="224" cy="102" r="4.6"/><circle cx="240" cy="99" r="4.6"/><circle cx="256" cy="102" r="4.6"/>
    <path d="M42 158H86V178H42ZM130 158H174V178H130ZM218 158H262V178H218Z" style="stroke-width:1.4"/>`)}
  <g style="fill:${K.card}">${[[134, 113], [150, 108], [168, 113], [141, 134], [163, 134], [152, 143]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.3"/>`).join('')}</g>
  ${lead('M48 48C52 68 56 86 60 104', 'M154 86C153 92 152 96 152 101', 'M244 42C244 58 242 74 240 90')}`);

// 蛋糕的两条路径：第 5 课 kuchen 贴纸和 sl-06 场景共用
const CAKE_TOP = 'M14 52L66 34L84 46Z';
const CAKE_SIDE = 'M14 52L84 46V70L14 78Z';

// ===== 第 31 轮 · sl-06 咖啡馆、sl-07 押金瓶（粘到 art-lessons.js 的「场景」部分、`export const SCENES` 之前，sl-05 后面） =====
// 复用已经在 art-lessons.js 里的 BREAD，和第 5 课 kuchen 贴纸那块蛋糕的 CAKE_TOP / CAKE_SIDE。
// ⚠ CAKE_TOP、CAKE_SIDE 现在定义在贴纸部分（SCENES 之后），sl-06 先用到它们：请把那两行原样挪到这段代码前面（kuchen 贴纸照用，不受影响）。

// 可乐瓶：sl-07 和贴纸 flasche 共用。w = 墨线粗细（贴纸缩小后要加粗）
function bottle7(w = 1.7) {
  const body = 'M54 80V88C54 94 42 98 42 108V198C42 202 44 204 48 204H74C78 204 80 202 80 198V108C80 98 68 94 68 88V80Z';
  return `
  ${off(`<path d="${body}" style="fill:${K.wash}"/><path d="M52 68H70V80H52Z" style="fill:${K.ochre}"/>`)}
  <path d="M42 116H80V198C80 202 78 204 74 204H48C44 204 42 202 42 198Z" style="fill:${K.ink2}"/>
  <path d="M42 138H80V166H42Z" style="fill:${K.coral}"/>
  ${txt(61, 157, 'Cola', 13, K.white, 700)}
  ${hi('M48 120V134M48 170V196')}
  ${ink(w, `<path d="${body}"/><path d="M52 68H70V80H52Z"/><path d="M42 138H80M42 166H80"/>`)}
  ${ink(w * .7, '<path d="M56 70V78M61 70V78M66 70V78"/>', 'rough-s')}`;
}

// sl-06 咖啡馆：小圆桌上一杯咖啡（杯碟）、一块蛋糕、一杯水
const TABLE6 = 'M30 150C30 144 270 144 270 150S30 156 30 150Z';
const CUP6S = 'M50 116H92L89 136C88 143 54 143 53 136Z';
const GLASS6S = 'M204 90H244L240 146C240 148.5 208 148.5 208 146Z';
const CAKE6 = `<g transform="translate(118 97) scale(.62)">
  ${off(`<path d="${CAKE_SIDE}" style="fill:${K.ochre}"/>`)}
  <path d="${CAKE_TOP}" style="fill:${K.card}"/>
  <path d="M14 61L84 55V60L14 66Z" style="fill:${K.coral}"/>
  ${off(`<circle cx="62" cy="38" r="6" style="fill:${K.coral}"/>`, 1.2, 1)}
  ${ink(2.7, `<path d="${CAKE_SIDE}"/><path d="M14 52L66 34L84 46"/><circle cx="62" cy="38" r="6"/><path d="M62 32C63 29 65 27 68 26"/>`)}
  ${ink(2, '<path d="M14 61L84 55M14 66L84 60"/>', 'rough-s')}</g>`;
const sl06 = svg('0 0 300 220', `
  ${off(`
    <path d="M30 150V156C30 162 270 162 270 156V150Z" style="fill:${K.sky}"/>
    <path d="${CUP6S}" style="fill:${K.mint}"/>
    <path d="${GLASS6S}" style="fill:${K.wash}"/>`)}
  <path d="M145 160H155V202H145Z" style="fill:${K.ink2}"/>
  <path d="${TABLE6}" style="fill:${K.card}"/>
  ${dots('M200 145C240 146 262 147 270 150V156C266 159 240 161 200 161.6Z', 0.14)}
  <path d="M40 146C40 141 102 141 102 146S40 151 40 146Z" style="fill:${K.card}"/>
  <path d="M116 147C116 142.5 188 142.5 188 147S116 151.5 116 147Z" style="fill:${K.card}"/>
  <path d="M50 116C50 112 92 112 92 116S50 120 50 116Z" style="fill:${BREAD}"/>
  <path d="M205.2 108H242.8L240 146C240 148.5 208 148.5 208 146Z" style="fill:${K.sky}"/>
  <g style="fill:${K.card}"><circle cx="218" cy="134" r="1.8"/><circle cx="226" cy="122" r="1.4"/><circle cx="232" cy="138" r="1.3"/></g>
  ${hi('M211 96l2.4 44M58 122l1 12')}
  ${CAKE6}
  ${ink(1.7, `
    <path d="M10 206C90 205 210 206.5 292 206"/>
    <path d="${TABLE6}"/><path d="M30 150V156C30 162 270 162 270 156V150"/>
    <path d="M145 160V202M155 160V202"/><path d="M118 206C126 198 174 198 182 206"/>
    <path d="M40 146C40 141 102 141 102 146S40 151 40 146Z"/>
    <path d="${CUP6S}"/><path d="M50 116C50 112 92 112 92 116S50 120 50 116Z"/><path d="M91.6 121C102 120 102 134 89.8 134.5"/>
    <path d="M64 106C60 101 68 98 64 92M78 106C74 101 82 98 78 92"/>
    <path d="M116 147C116 142.5 188 142.5 188 147S116 151.5 116 147Z"/>
    <path d="${GLASS6S}"/>`)}
  ${ink(1.2, '<path d="M205.2 108C216 110 232 106 242.8 108"/>', 'rough-s')}
  ${lead('M30 52C34 74 40 98 48 114', 'M152 86C152 96 151 106 150 114', 'M232 42C230 58 228 72 226 86')}`);

// sl-07 押金瓶：一瓶可乐、一张小票（多出来的 0,25 那一行涂了荧光笔）、右边退瓶机的一角（屏幕显示 0,25 €）
const BON7 = 'M104 92H164V190L158 196L152 190L146 196L140 190L134 196L128 190L122 196L116 190L110 196L104 190Z';
const MACH7 = 'M206 46H306V206H196V56C196 50 200 46 206 46Z';
const sl07 = svg('0 0 300 220', `
  ${off(`<path d="${MACH7}" style="fill:${K.sky}"/>`)}
  ${dots('M262 46H306V206H262Z', 0.14)}
  <path d="M214 62H284V86H214Z" style="fill:${K.card}"/>
  ${txt(249, 79, '0,25 €', 14, K.skyInk, 650)}
  <circle cx="248" cy="126" r="24" style="fill:${K.card}"/>
  <circle cx="248" cy="126" r="15" style="fill:${K.ink2}"/>
  <path d="M228 168H268V174H228Z" style="fill:${K.ink2}"/>
  ${bottle7()}
  <g transform="rotate(4 134 144)">
    ${off(`<path d="${BON7}" style="fill:${K.wash}"/>`)}
    <path d="${BON7}" style="fill:${K.card}"/>
    <path d="M108 123H160V136H108Z" style="fill:${K.ochre};opacity:.55"/>
    <g style="fill:${K.ink2}"><rect x="110" y="107" width="18" height="4" rx="1"/><rect x="110" y="128" width="22" height="4" rx="1"/></g>
    ${txt(158, 112, '2,25', 12, K.ink, 600, 'end')}${txt(158, 133, '0,25', 12, K.ink, 600, 'end')}
    ${txt(134, 178, '2,50', 17, K.ink, 700)}
    ${ink(1.7, `<path d="${BON7}"/>`)}
    ${ink(1.1, '<path d="M110 148H158M110 152H158"/>', 'rough-s')}</g>
  ${ink(1.7, `
    <path d="M10 206C90 205 210 206.5 292 206"/>
    <path d="${MACH7}"/><path d="M214 62H284V86H214Z"/>
    <circle cx="248" cy="126" r="24"/><circle cx="248" cy="126" r="15"/>
    <path d="M228 168H268V174H228Z"/>`)}
  ${lead('M36 42C40 52 46 60 54 66', 'M150 86C156 98 162 110 165 124', 'M232 36C232 42 232 48 232 56')}`);

// ===== 第 32 轮 · 第 3 单元：sl-08 冰箱、sl-09 全家福、sl-10 旧自行车 =====

// 人物半身像：和 sprites.js 的头像同一套几何（48×48 格子，脸、肩、脖子三条路径照抄），不带底色。
// 全家福（sl-09 场景）和第 9 课的人物贴纸共用。lw = 缩放之后想要的墨线粗细。
const FACE = 'M16 23C16 17 19.5 14 24 14S32 17 32 23 28.5 32.5 24 32.5 16 29 16 23Z';
const SHLD = 'M7.5 48C8.5 39.5 15 35.6 24 35.6S39.5 39.5 40.5 48';
const NECK = 'M20.6 30.6 20.9 35.7M27.4 30.6 27.1 35.7';
const SMILE = '<path d="M21.6 27.6C23 28.8 25 28.8 26.4 27.6"/>';
const FOLK = {
  // Lena 的妈妈：一头卷发（和 Lena 同一路发色往深一档），珍珠耳钉，薄荷色衣服跟 Lena 一样
  mutter: { hc: BREAD, shirt: K.mint, extra: `${SMILE}<circle cx="16" cy="27.6" r="1.1"/><circle cx="32" cy="27.6" r="1.1"/>`,
    hair: 'M14.6 25C12 22 13 17 15.5 15.5 15.5 12 19 10 21.5 10.8 23 8.8 26.8 9 28 10.8 31 10.6 33.6 13.4 32.8 16 35 18 35 22.4 33.4 25 32 21 29 17.6 24 17.6S16 21 14.6 25Z' },
  // 爸爸：头顶稀了，两鬓 + 一圈胡子
  vater: { hc: BREAD, shirt: K.ochre, ey: 23,
    hair: 'M15.6 22C15 17 17 14 19.5 13.4 19.4 15.6 18.6 18 17.8 21.6ZM32.4 22C33 17 31 14 28.5 13.4 28.6 15.6 29.4 18 30.2 21.6ZM16.4 25C17 30.5 20 33.4 24 33.4S31 30.5 31.6 25C30 27.6 27.6 28.6 24 28.6S18 27.6 16.4 25Z' },
  // 弟弟：短刺头，深色连帽衫（两根白帽绳）
  bruder: { hc: K.ochre, shirt: K.ink2, extra: SMILE, after: '<path d="M21.4 38.6V44M26.6 38.6V44" style="fill:none;stroke:#fff;stroke-width:1.1;stroke-linecap:round"/>',
    hair: 'M16 21.5C15.4 15.5 18 12.4 21 12.6L21.8 10 24.4 12 26.8 9.8 27.8 12.6C31 13.2 33 16.2 32 21.5 30 18.4 27 17 24 17.4 20.6 17.8 18 19 16 21.5Z' },
  // 妹妹 Mia（16 岁）：马尾甩在一边
  schwester: { hc: K.ochre, shirt: K.coral, extra: SMILE,
    hair: 'M15.4 24C14.4 15 18.5 11.6 24 11.6S33.6 15 32.6 24C31 19 28 16.9 24 16.9S17 19 15.4 24ZM31.4 14.4C36.8 13.4 39 19 36.8 25.6 35.8 22.2 34.2 19.8 32.2 18.8Z' },
  // Tom：和 sprites.js 的 Tom 头像同一个人（珊瑚色头发、圆眼镜、天蓝衣服）
  tom: { hc: K.coral, shirt: K.sky,
    hair: 'M15.8 21.5C15 14 18.5 11 23 11 24 9.4 27 9.4 28.1 11.2 31.6 12.2 33.1 15.6 32.1 21.5 30.6 17.6 27.6 16.6 24.5 17.3 21 18.1 18 18.8 15.8 21.5Z',
    extra: '<circle cx="20.6" cy="23.8" r="2.9"/><circle cx="27.4" cy="23.8" r="2.9"/><path d="M23.5 23.6h1"/><path d="M22 28.4C23.3 29.3 24.7 29.3 26 28.4"/><path d="M21 35.8 24 39 27 35.8"/>',
    eyes: [[20.8, 24, .8], [27.2, 24, .8]] },
};
const bust = (who, x, y, s, lw = 1.25, rot = 0) => {
  const F = FOLK[who], ey = F.ey || 23.6;
  const eyes = F.eyes || [[21, ey, .95], [27, ey, .95]];
  return `<g transform="translate(${x} ${y}) scale(${s})${rot ? ` rotate(${rot} 24 30)` : ''}">
    <path d="${SHLD}Z" transform="translate(1.2 1)" style="fill:${F.shirt}"/>
    <path d="${FACE}" style="fill:${K.card}"/>
    <path d="${F.hair}" transform="translate(1 .8)" style="fill:${F.hc}"/>
    ${F.after || ''}
    ${ink(lw / s, `<path d="${SHLD}"/><path d="${NECK}"/><path d="${FACE}"/><path d="${F.hair}"/>${F.extra || ''}`, 'rough-s')}
    ${eyes.map(([cx, cy, r]) => `<circle cx="${cx}" cy="${cy}" r="${r}" style="fill:${K.ink}"/>`).join('')}</g>`;
};

// 冰箱格子前沿的名签：sl-08 场景和贴纸 fach 共用
const nameTag = (x, y, name, size = 9.5) => `<path d="M${x - 15} ${y - 5}H${x + 15}V${y + 7}H${x - 15}Z" style="fill:${K.card}"/>
  ${txt(x, y + 4.6, name, size, K.ink, 650)}${ink(1.1, `<path d="M${x - 15} ${y - 5}H${x + 15}V${y + 7}H${x - 15}Z"/>`, 'rough-s')}`;
// 牛奶盒：sl-08 场景和贴纸 fach、weg 共用（底边中点 x,y；k = 大小）
const milk = (x, y, k = 1, lw = 1.7) => `<g transform="translate(${x} ${y}) scale(${k})">
  ${off(`<path d="M-14 0V-26L-10 -36H10L14 -26V0Z" style="fill:${K.wash}"/>`, 1.4 / k, 1.2 / k)}
  <path d="M-14 0V-26L-10 -36H10L14 -26V0Z" style="fill:${K.card}"/><path d="M-14 -17H14V-10H-14Z" style="fill:${K.sky}"/>
  ${ink(lw / k, '<path d="M-14 0V-26L-10 -36H10L14 -26V0Z"/><path d="M-14 -26H14"/><path d="M-4 -40H4V-36H-4Z"/>')}</g>`;

// sl-08 冰箱：门往左开着；三层格子贴着 Lena / Tom / Lin 的名签（Tom 那层空着，Lin 那层只剩牛奶和酸奶留下的虚线印子）；
// 右边台面上躺着一只空酸奶杯和一把勺子
const FR8 = 'M40 40H150V206H40Z';
const DOOR8 = 'M40 40L16 34V212L40 206Z';
const sl08 = svg('0 0 300 220', `
  ${off(`<path d="${FR8}" style="fill:${K.sky}"/><path d="${DOOR8}" style="fill:${K.sky}"/>`)}
  <path d="${FR8}" style="fill:${K.card}"/><path d="${DOOR8}" style="fill:${K.card}"/>
  <path d="M48 48H142V200H48Z" style="fill:${K.wash}"/>
  ${dots('M122 48H142V200H122Z', 0.12)}
  <path d="M18 92L38 96V104L18 100ZM18 152L38 154V162L18 160Z" style="fill:${K.sky}"/>
  <path d="M48 86H142V91H48ZM48 126H142V131H48ZM48 166H142V171H48Z" style="fill:${K.sky}"/>
  ${off(`<path d="M58 86V74L84 64V86Z" style="fill:${K.ochre}"/><path d="M102 86V68C102 66 104 64 106 64H122C124 64 126 66 126 68V86Z" style="fill:${K.mint}"/><path d="M104 58H124V64H104Z" style="fill:${K.coral}"/>`, 1.4, 1.2)}
  <g style="fill:${K.card}"><circle cx="66" cy="78" r="2.2"/><circle cx="75" cy="73" r="1.6"/><circle cx="76" cy="81" r="1.4"/></g>
  ${milk(70, 166)}
  <path d="M100 142H126L122 166H104Z" style="fill:none;stroke:${K.ink2};stroke-width:1.4;stroke-dasharray:3.5 3.5;stroke-linecap:round"/>
  ${ink(1.7, `
    <path d="M10 206C90 205 210 206.5 292 206"/>
    <path d="${FR8}"/><path d="${DOOR8}"/><path d="M48 48H142V200H48Z"/>
    <path d="M48 86H142V91H48ZM48 126H142V131H48ZM48 166H142V171H48Z"/>
    <path d="M18 92L38 96V104L18 100ZM18 152L38 154V162L18 160Z"/>
    <path d="M54 176H136V196H54Z"/><path d="M84 182H106"/>
    <path d="M58 86V74L84 64V86"/>
    <path d="M102 86V68C102 66 104 64 106 64H122C124 64 126 66 126 68V86"/><path d="M104 58H124V64H104Z"/>`)}
  ${nameTag(95, 88, 'Lena')}${nameTag(95, 128, 'Tom')}${nameTag(118, 168, 'Lin')}
  ${off(`<path d="M166 170H296V177H166Z" style="fill:${K.ochre}"/>`)}
  ${dots('M262 177H292V206H262Z', 0.14)}
  ${off(`<path d="M192 146L226 151V165L192 170Z" style="fill:${K.wash}"/>`, 1.4, 1.2)}
  <path d="M192 146L226 151V165L192 170Z" style="fill:${K.card}"/>
  <path d="M202 147.5L214 149.3V166.7L202 168.5Z" style="fill:${K.coral}"/>
  <path d="M192 146C186 146 186 170 192 170C198 170 198 146 192 146Z" style="fill:${K.ink2}"/>
  ${off(`<path d="M244 166C254 165 260 164 266 163" style="fill:none;stroke:${K.sky};stroke-width:4;stroke-linecap:round"/><path d="M266 160C274 157 290 159 290 164S274 170 266 167Z" style="fill:${K.sky}"/>`, 1.2, 1)}
  ${ink(1.7, `
    <path d="M166 170H296V177H166Z"/><path d="M170 177V206M292 177V206M231 181V203"/><path d="M222 190H226M236 190H240"/>
    <path d="M192 146L226 151M192 170L226 165"/><path d="M192 146C186 146 186 170 192 170C198 170 198 146 192 146Z"/><path d="M226 151C230 151 230 165 226 165"/>
    <path d="M266 160C274 157 290 159 290 164S274 170 266 167Z"/>`)}
  ${ink(1.2, '<path d="M244 166C254 165 260 164 266 163"/><path d="M202 147.5V168.5M214 149.3V166.7"/>', 'rough-s')}
  ${lead('M150 28C146 32 140 36 134 40', 'M180 78C164 96 150 130 142 160', 'M202 135C202 139 201 142 200 146')}`);

// sl-09 全家福：桌上一部手机靠着杯子，屏幕里是 Lena 一家四口（爸爸、妈妈后排，弟弟、妹妹 Mia 前排），
// 右边 Tom 戴着眼镜歪着头挤进来，半个肩膀出了画
const PH9 = 'M42 98H246C252 98 256 102 256 108V190C256 196 252 200 246 200H42C36 200 32 196 32 190V108C32 102 36 98 42 98Z';
const SCR9 = 'M46 106H240V192H46Z';
const MUG9 = 'M238 150H284L281 200C280.6 203 241.4 203 241 200Z';
const sl09 = svg('0 0 300 220', `
  <defs><clipPath id="al-sl09-scr"><path d="${SCR9}"/></clipPath></defs>
  ${off(`<path d="${MUG9}" style="fill:${K.ochre}"/>`)}
  ${dots('M266 150H284L281 200C280.8 202 276 202.6 266 202.8Z', 0.16)}
  ${ink(1.7, `<path d="${MUG9}"/><path d="M283.4 162C296 161 296 186 281.6 187"/>`)}
  <g transform="rotate(-3 144 150)">
    ${off(`<path d="${PH9}" style="fill:${K.sky}"/>`)}
    <path d="${PH9}" style="fill:${K.ink2}"/>
    <path d="${SCR9}" style="fill:${K.wash}"/>
    <g clip-path="url(#al-sl09-scr)">
      ${dots('M200 106H240V192H200Z', 0.1)}
      ${bust('vater', 50, 104, 1.35, 1.3)}${bust('mutter', 100, 106, 1.35, 1.3)}
      ${bust('bruder', 32, 130, 1.35, 1.3)}${bust('schwester', 84, 132, 1.35, 1.3)}
      ${bust('tom', 166, 98, 1.5, 1.3, -12)}
    </g>
    <circle cx="39" cy="149" r="1.8" style="fill:${K.card}"/>
    ${ink(1.7, `<path d="${PH9}"/>`)}
    ${hi('M50 110l14 0')}
  </g>
  ${ink(1.7, '<path d="M10 206C90 205 210 206.5 292 206"/>')}
  ${lead('M40 82C42 86 43 90 44 96', 'M132 28C133 60 133 90 132 116', 'M236 28C230 58 220 88 210 112')}`);

// 自行车：sl-10 场景和贴纸 fahrrad 共用。tw = 车架管子的墨线宽，lw = 其余墨线宽，full = 画车铃、刹车线、价签这些细节
const spokes = (cx, cy, r, n) => Array.from({ length: n }, (_, i) => {
  const a = i * Math.PI / n, dx = (r * Math.cos(a)).toFixed(1), dy = (r * Math.sin(a)).toFixed(1);
  return `<path d="M${cx - dx} ${cy - dy}L${cx + +dx} ${cy + +dy}"/>`;
}).join('');
// 轮子：粗墨线垫的轮胎（滤镜按路径范围裁，组里垫一个透明框撑大）+ 车圈 + 辐条
const wheel = (cx, cy, r, lw, n = 8) => `
  <g filter="url(#rough)"><rect x="${cx - r - lw * 3}" y="${cy - r - lw * 3}" width="${2 * r + lw * 6}" height="${2 * r + lw * 6}" style="fill:none"/>
    <circle cx="${cx}" cy="${cy}" r="${r}" style="fill:none;stroke:${K.ink2};stroke-width:${lw * 2.6}"/></g>
  ${ink(lw * .5, spokes(cx, cy, r - lw * 2, n), 'rough-s')}
  ${ink(lw, `<circle cx="${cx}" cy="${cy}" r="${r - lw * 2.4}"/><circle cx="${cx}" cy="${cy}" r="${lw * 1.8}"/>`)}`;
const FRAME10 = 'M70 166L116 110L130 170ZM116 110L186 106M130 170L192 124M186 102L192 124C196 140 200 152 206 166';
const bike = (tw, lw, full = true, wl = lw) => `
  ${wheel(70, 166, 38, wl)}${wheel(206, 166, 38, wl)}
  <g filter="url(#rough)"><rect x="60" y="96" width="160" height="84" style="fill:none"/>
    <path d="${FRAME10}" style="fill:none;stroke:${K.ink};stroke-width:${tw};stroke-linecap:round;stroke-linejoin:round"/></g>
  <path d="${FRAME10}" transform="translate(1.2 1)" style="fill:none;stroke:${K.coral};stroke-width:${tw - lw * 1.7};stroke-linecap:round;stroke-linejoin:round"/>
  ${dots('M70 166L116 110L122 112L80 164Z', 0.2)}
  ${ink(lw, `<path d="M115 110L112 94"/><path d="M186 104L184 90C180 84 172 84 164 86"/><circle cx="130" cy="170" r="${full ? 9 : 10}"/>${full ? '<path d="M130 170L138 186M133 187H144"/><path d="M130 161C108 160 88 160 70 161M130 179C108 176 88 173 70 171"/>' : ''}`)}
  <path d="M94 88C100 82 120 82 130 86C128 91 122 92 112 92C104 92 98 92 94 88Z" style="fill:${K.ink2}"/>
  ${ink(lw, '<path d="M94 88C100 82 120 82 130 86C128 91 122 92 112 92C104 92 98 92 94 88Z"/>')}
  <path d="M164 86L154 88" style="fill:none;stroke:${K.ink2};stroke-width:${lw * 3.2};stroke-linecap:round"/>
  ${full ? `
  <g transform="rotate(-20 108 87)"><path d="M100 84H116V90H100Z" style="fill:${K.ochre};opacity:.9"/></g>
  <g transform="rotate(20 110 87)"><path d="M102 84H118V90H102Z" style="fill:${K.ochre};opacity:.9"/></g>
  ${off(`<circle cx="176" cy="82" r="5" style="fill:${K.ochre}"/>`, 1, .8)}
  ${ink(lw, '<circle cx="176" cy="82" r="5"/><path d="M176 77V75"/><path d="M164 92C160 96 156 98 152 98"/>')}
  ${hi('M173.4 80.4c.8-1 1.8-1.4 2.8-1.4')}
  ${off(`<path d="M164 92C160 112 164 132 178 134C188 135 192 130 194 124" style="fill:none;stroke:${K.sky};stroke-width:2.6;stroke-linecap:round"/>`, 1, .8)}
  ${ink(lw * .8, '<path d="M164 92C160 112 164 132 178 134C188 135 192 130 194 124"/><path d="M196 126C200 132 198 138 202 142"/>', 'rough-s')}
  <g transform="rotate(8 142 128)">
    ${off(`<path d="M134 120H162V136H134L126 128Z" style="fill:${K.ochre}"/>`, 1.4, 1.2)}
    <path d="M134 120H162V136H134L126 128Z" style="fill:${K.card}"/>
    ${txt(146, 132.4, '20 €', 10.5, K.ink, 700)}
    ${ink(lw * .8, '<path d="M134 120H162V136H134L126 128Z"/><circle cx="131" cy="128" r="1.6"/>', 'rough-s')}
  </g>
  ${ink(lw * .6, '<path d="M131 127C126 120 128 114 132 111"/>', 'rough-s')}` : ''}`;

// sl-10 旧自行车：红色旧车（车座上贴着交叉胶布），车铃，刹车线松着垂下来，车架上挂一张二手价签 20 €
const sl10 = svg('0 0 300 220', `
  ${bike(6.4, 1.7)}
  ${ink(1.7, '<path d="M10 206C90 205 210 206.5 292 206"/>')}
  ${lead('M40 82C44 100 50 116 58 128', 'M222 82C214 98 204 112 196 122')}`);

// ===== 第 33 轮 · 第 4 单元：sl-11 八点半、sl-12 Tom 的一天、sl-13 安静时间 =====

// 再添几个人：Lena、Herr Krause、Lin 和 sprites.js 的头像同一套画法；Tom 另有睡衣版、犯困版
// Krause 的灰鬓发、小胡子、灰绿衬衫照抄 sprites.js 的头像色（tokens 里没有这三个色）
const K_HAIR = '#c9c6bd', K_SHIRT = '#b9c7a4', K_MOUS = '#a9a59b';
const TOM_GLASSES = '<circle cx="20.6" cy="23.8" r="2.9"/><circle cx="27.4" cy="23.8" r="2.9"/><path d="M23.5 23.6h1"/>';
Object.assign(FOLK, {
  lena: { hc: K.ochre, shirt: K.mint, extra: SMILE,
    hair: 'M28.3 9.6A4.3 4.3 0 1 1 19.7 9.6A4.3 4.3 0 1 1 28.3 9.6ZM15.4 24C14.4 15 18.5 11.6 24 11.6S33.6 15 32.6 24C31 19 28 16.9 24 16.9S17 19 15.4 24Z' },
  krause: { hc: K_HAIR, shirt: K_SHIRT, eyes: [[21, 23.8, .9], [27, 23.8, .9]],
    after: `<path d="M20.3 27.4C22 26.2 26 26.2 27.7 27.4 26 28.4 22 28.4 20.3 27.4Z" style="fill:${K_MOUS}"/>`,
    extra: '<path d="M20.3 27.4C22 26.2 26 26.2 27.7 27.4"/><path d="M19 35.8 24 40.5 29 35.8"/><path d="M19.4 21.6h3.2M25.4 21.6h3.2"/>',
    hair: 'M15.6 22.5C15 17.5 16.5 15.4 18.4 15.2 18.6 17.5 18.2 19.5 17.6 22.4ZM32.4 22.5C33 17.5 31.5 15.4 29.6 15.2 29.4 17.5 29.8 19.5 30.4 22.4Z' },
  // Lin 闭着眼（贴纸 leise 用，嘴被手指挡着）
  linSh: { hc: K.ink2, shirt: K.ochre, eyes: [],
    extra: '<path d="M19.6 24C20.4 24.8 21.6 24.8 22.4 24M25.6 24C26.4 24.8 27.6 24.8 28.4 24"/>',
    hair: 'M15 28.5C13.6 18 17 11.2 24 11.2S34.4 18 33 28.5C32 28.6 31.4 28.6 30.6 28.4 31.4 23 31 19.5 29.6 17.6 27 19.6 21.5 19.8 18.2 17.9 17 20.5 16.8 24.5 17.4 28.4 16.6 28.6 15.8 28.6 15 28.5Z' },
});
// 睡衣 Tom：天蓝衣服上几道白竖条
FOLK.tomPj = { ...FOLK.tom, after: '<path d="M13 40.5V48M18.5 37.8V48M29.5 37.8V48M35 40.5V48" style="fill:none;stroke:#fff;stroke-width:1.2;opacity:.85"/>' };
// 犯困的 Tom：眼镜后面闭着眼，嘴张成圆的在打哈欠
FOLK.tomTired = { ...FOLK.tom, eyes: [],
  after: `<path d="M24 26.8C25.6 26.8 26 28.4 26 29.4S25.1 31.4 24 31.4 22 30.4 22 29.4 22.4 26.8 24 26.8Z" style="fill:${K.ink2}"/>`,
  extra: `${TOM_GLASSES}<path d="M19.3 23.6C20.1 24.6 21.1 24.6 21.9 23.6M26.1 23.6C26.9 24.6 27.9 24.6 28.7 23.6"/><path d="M21 35.8 24 39 27 35.8"/>` };

// 钟：sl-11、sl-12 和贴纸 uhr、halb 共用。h:m 是指针时间；under = 画在钟面上、指针下面的东西
const clockHand = (cx, cy, L, deg) => {
  const a = deg * Math.PI / 180;
  return `<path d="M${cx} ${cy}L${(cx + L * Math.sin(a)).toFixed(1)} ${(cy - L * Math.cos(a)).toFixed(1)}"/>`;
};
const clock = (cx, cy, r, lw, h, m, under = '') => `
  ${off(`<circle cx="${cx}" cy="${cy}" r="${r}" style="fill:${K.ochre}"/>`)}
  <circle cx="${cx}" cy="${cy}" r="${r}" style="fill:${K.card}"/>${under}
  ${ink(lw * .6, Array.from({ length: 12 }, (_, i) => {
    const a = i * Math.PI / 6, r1 = r * (i % 3 ? .8 : .7), r2 = r * .88;
    return `<path d="M${(cx + r1 * Math.sin(a)).toFixed(1)} ${(cy - r1 * Math.cos(a)).toFixed(1)}L${(cx + r2 * Math.sin(a)).toFixed(1)} ${(cy - r2 * Math.cos(a)).toFixed(1)}"/>`;
  }).join(''), 'rough-s')}
  ${ink(lw, `<circle cx="${cx}" cy="${cy}" r="${r}"/>`)}
  ${ink(lw * 1.15, clockHand(cx, cy, r * .5, (h % 12) * 30 + m * .5) + clockHand(cx, cy, r * .74, m * 6))}
  <circle cx="${cx}" cy="${cy}" r="${lw * 1.1}" style="fill:${K.ink}"/>`;
// 月牙：sl-13 窗外和贴纸 ruhezeit 共用（中心 x,y，k = 大小）
const moon = (x, y, k = 1, lw = 1.6) => `<g transform="translate(${x} ${y}) scale(${k})">
  ${off(`<path d="M-1.3 -8.9A9 9 0 1 0 8.4 3.3A8 8 0 0 1 -1.3 -8.9Z" style="fill:${K.ochre}"/>`, 1 / k, .8 / k)}
  ${ink(lw / k, '<path d="M-1.3 -8.9A9 9 0 1 0 8.4 3.3A8 8 0 0 1 -1.3 -8.9Z"/>', 'rough-s')}</g>`;
// 粗胳膊：先垫一道粗墨线，再压一道衣服色（滤镜按路径范围裁，组里垫透明框）
const arm = (d, box, c, w) => `<g filter="url(#rough)"><rect x="${box[0]}" y="${box[1]}" width="${box[2]}" height="${box[3]}" style="fill:none"/>
    <path d="${d}" style="fill:none;stroke:${K.ink};stroke-width:${w};stroke-linecap:round"/></g>
  <path d="${d}" transform="translate(.8 .6)" style="fill:none;stroke:${c};stroke-width:${w - 3.4};stroke-linecap:round"/>`;

// sl-11 早上八点半：墙上的钟指八点半，旁边小日历翻在 Sa；Lena 从左边门口冲进来；
// Tom 穿条纹睡衣坐在桌子后面吃早饭；右边冰箱门没关严，门缝里夹着 Lena 的钱包
const FRIDGE11 = 'M258 40H300V206H258Z';
const sl11 = svg('0 0 300 220', `
  <path d="M10 48H68V206H10Z" style="fill:${K.wash}"/>
  ${ink(1.7, '<path d="M6 206V44H72V206"/>')}
  ${clock(112, 58, 26, 1.7, 8, 30)}
  ${off(`<path d="M188 42H222V84H188Z" style="fill:${K.wash}"/>`, 1.6, 1.3)}
  <path d="M188 42H222V84H188Z" style="fill:${K.card}"/>
  ${off(`<path d="M188 42H222V53H188Z" style="fill:${K.coral}"/>`, 1.2, 1)}
  ${txt(205, 77, 'Sa', 18, K.ink, 700)}
  ${ink(1.5, '<path d="M188 42H222V84H188Z"/><path d="M188 53H222"/><path d="M197 37V46M213 37V46"/>', 'rough-s')}
  ${bust('lena', 2, 100, 2.2, 1.7, 8)}
  ${ink(1.5, '<path d="M92 112L100 104M96 126L106 122M88 100L91 92"/>', 'rough-s')}
  ${bust('tomPj', 126, 86, 1.85, 1.7)}
  ${off(`<path d="M96 170H252V177H96Z" style="fill:${K.ochre}"/>`)}
  ${dots('M226 177H248V206H226Z', 0.14)}
  ${off(`<path d="M104 167C104 157 126 157 126 167Z" style="fill:${BREAD}"/>`, 1, .8)}
  ${off(`<path d="M214 148H234L232 170H216Z" style="fill:${K.sky}"/>`, 1.2, 1)}
  ${ink(1.7, `<path d="M96 170H252V177H96Z"/><path d="M100 177V206M248 177V206"/>
    <path d="M104 167C104 157 126 157 126 167"/><path d="M98 169.5C104 168 128 168 134 169.5"/>
    <path d="M214 148H234L232 170H216Z"/><path d="M234 153C241 153 241 163 233 164"/>`)}
  ${ink(1.2, '<path d="M110 161C112 159 114 159 116 161"/><path d="M219 142C217 138 221 136 219 132M228 142C226 138 230 136 228 132"/>', 'rough-s')}
  ${off(`<path d="${FRIDGE11}" style="fill:${K.sky}"/>`)}
  <path d="${FRIDGE11}" style="fill:${K.card}"/>
  <path d="M258 40H263V206H258Z" style="fill:${K.ink2}"/>
  ${off(`<path d="M246 115L262 112V130L249 132Z" style="fill:${K.coral}"/>`, 1, .8)}
  ${ink(1.7, `<path d="${FRIDGE11}"/><path d="M263 40V206"/><path d="M263 100H300"/><path d="M272 62V86M272 116V150"/>
    <path d="M262 112L246 115L249 132L262 130"/><path d="M247.5 122L256 121"/>`)}
  ${ink(1.7, '<path d="M4 206C90 205 210 206.5 296 206"/>')}
  ${lead('M64 30C74 36 82 42 90 46', 'M205 28V36')}`);

// sl-12 Tom 的一天：Tom 靠着左边门框，指着作息表一本正经地讲；墙上的钟指十点；
// 右边贴着他的作息表，22:00 那一行用马克笔涂了（“一整个小时”）
const PLAN12 = 'M186 50H278V180H186Z';
const sl12 = svg('0 0 300 220', `
  ${off(`<path d="M12 24H30V206H12Z" style="fill:${BREAD}"/>`, 1.4, 1.2)}
  ${ink(1.7, '<path d="M12 206V24H30V206"/><path d="M30 24H70"/>')}
  ${bust('tom', 8, 74, 2.75, 1.7, -6)}
  ${arm('M106 200C114 176 122 156 138 146', [94, 134, 56, 78], K.sky, 13)}
  <g transform="translate(196 104) scale(-.72 .72)"><path d="M84 44H66C62 44 60 46 58 47H34C30 47 30 55 34 55H56C53 57 53 62 56 63C53 65 53 70 57 71C55 73 57 77 61 77L84 76Z" style="fill:${K.card}"/>${ink(1.7 / .72, '<path d="M84 44H66C62 44 60 46 58 47H34C30 47 30 55 34 55H56C53 57 53 62 56 63C53 65 53 70 57 71C55 73 57 77 61 77L84 76Z"/><path d="M56 55H66M56 63H66M57 71H66"/>')}</g>
  ${clock(166, 54, 20, 1.6, 10, 0)}
  ${off(`<path d="${PLAN12}" style="fill:${K.wash}"/>`, 2.2, 1.8)}
  <path d="${PLAN12}" style="fill:${K.card}"/>
  <path d="M190 121H274V137H190Z" style="fill:${K.ochre};opacity:.8"/>
  ${txt(232, 72, 'Mein Tag', 11.5, K.ink, 700)}
  ${[['11:00', 92], ['14:00', 112], ['22:00', 132], ['24:00', 152]].map(([t, y]) => txt(194, y, t, 10, K.ink2, 650, 'start')).join('')}
  ${ink(1.1, '<path d="M228 88H266M228 108H258M228 128H270M228 148H262"/>', 'rough-s')}
  ${ink(1.7, `<path d="${PLAN12}"/>`)}
  <g transform="rotate(-6 232 48)"><path d="M218 43H246V53H218Z" style="fill:${K.ochre};opacity:.85"/></g>
  ${ink(1.7, '<path d="M4 206C90 205 210 206.5 296 206"/>')}
  ${lead('M150 26C154 28 156 31 158 35', 'M288 28C296 60 294 104 280 126')}`);

// sl-13 夜里的厨房：窗外黑了、挂着月牙；Tom 在灶台后面煮东西（锅冒热气）；
// 右边门口是黑的楼道，Herr Krause 一只手把 Ruhezeit 通知举到前面
const WIN13 = 'M20 22H96V84H20Z';
const POT13 = 'M98 138H152V156C152 162 148 166 142 166H108C102 166 98 162 98 156Z';
const NOTE13 = 'M142 64H204V114H142Z';
const sl13 = svg('0 0 300 220', `
  <path d="${WIN13}" style="fill:${K.ink2}"/>
  ${moon(78, 38, 1, 1.4)}
  <g style="fill:${K.card}"><circle cx="34" cy="34" r="1.3"/><circle cx="46" cy="70" r="1.1"/><circle cx="84" cy="72" r="1.2"/><circle cx="30" cy="62" r=".9"/></g>
  <path d="M58 22V84M20 53H96" style="fill:none;stroke:${K.card};stroke-width:2.6"/>
  ${ink(1.7, `<path d="${WIN13}"/><path d="M14 88H102"/>`)}
  ${ink(1.2, '<path d="M124 0V28"/>', 'rough-s')}
  ${off(`<path d="M110 28H138L146 42H102Z" style="fill:${K.ochre}"/>`)}
  <path d="M110 28H138L146 42H102Z" style="fill:${K.card}"/>
  <path d="M116 42A8 6 0 0 0 132 42Z" style="fill:${K.ochre}"/>
  ${ink(1.7, '<path d="M110 28H138L146 42H102Z"/><path d="M116 42A8 6 0 0 0 132 42"/>')}
  ${bust('tom', 16, 92, 1.75, 1.7)}
  ${off(`<path d="${POT13}" style="fill:${K.sky}"/>`)}
  <path d="${POT13}" style="fill:${K.card}"/>
  <path d="M98 138C98 134 152 134 152 138S98 142 98 138Z" style="fill:${K.ink2}"/>
  ${arm('M118 138L96 110', [88, 102, 38, 44], BREAD, 6.4)}
  ${ink(1.3, '<path d="M114 130C110 122 118 118 114 110M128 130C124 120 132 116 128 106M142 130C138 122 146 118 142 110"/>', 'rough-s')}
  ${off(`<path d="M8 166H192V173H8Z" style="fill:${K.ochre}"/>`)}
  ${dots('M160 173H188V206H160Z', 0.14)}
  ${ink(1.7, `<path d="${POT13}"/><path d="M98 138C98 134 152 134 152 138S98 142 98 138Z"/><path d="M98 146H92M152 146H158"/>
    <path d="M8 166H192V173H8Z"/><path d="M12 173V206M188 173V206M100 180V206"/>`)}
  <path d="M204 46H300V206H204Z" style="fill:${K.ink2}"/>
  ${ink(1.7, '<path d="M200 206V42H300"/>')}
  ${bust('krause', 196, 76, 2.7, 1.7)}
  ${arm('M226 190C220 160 214 138 206 116', [196, 104, 40, 96], K_SHIRT, 13)}
  <g transform="rotate(-6 178 89)">
    ${off(`<path d="${NOTE13}" style="fill:${K.wash}"/>`, 2, 1.6)}
    <path d="${NOTE13}" style="fill:${K.card}"/>
    ${txt(172, 85, 'Ruhezeit', 11, K.ink, 700)}
    ${txt(171, 103, '22–7 Uhr', 10, K.ink2, 600)}
    ${ink(1.6, `<path d="${NOTE13}"/>`)}
  </g>
  <path d="M198 104C198 99 212 99 212 104V116C212 121 198 121 198 116Z" style="fill:${K.card}"/>
  ${ink(1.6, '<path d="M198 104C198 99 212 99 212 104V116C212 121 198 121 198 116Z"/><path d="M198 109H204"/>')}
  ${ink(1.7, '<path d="M4 206C90 205 210 206.5 296 206"/>')}
  ${lead('M177 28C178 40 178 50 178 60')}`);

export const SCENES = {
  'sl-00': { svg: sl00, labels: [] },
  'sl-01': { svg: sl01, labels: [
    { de: 'der Kaffee', art: 'der', x: 0.52, y: 0.22 },
    { de: 'der Bus', art: 'der', x: 0.05, y: 0.03 },
  ] },
  'sl-02': { svg: sl02, labels: [
    { de: 'Köln', art: null, x: 0.05, y: 0.02 },
    { de: 'Singapur', art: null, x: 0.73, y: 0.38 },
  ] },
  'sl-03': { svg: sl03, labels: [
    { de: 'das Jahr', art: 'das', x: 0.50, y: 0.03 },
  ] },
  'sl-04': { svg: sl04, labels: [
    { de: 'das Zimmer', art: 'das', x: 0.56, y: 0.06 },
    { de: 'der Schlüssel', art: 'der', x: 0.56, y: 0.67 },
  ] },  'sl-05': { svg: sl05, labels: [
    { de: 'das Brot', art: 'das', x: 0.04, y: 0.10 },
    { de: 'die Brezel', art: 'die', x: 0.36, y: 0.30 },
    { de: 'der Kuchen', art: 'der', x: 0.62, y: 0.07 },
  ] },
  'sl-06': { svg: sl06, labels: [
    { de: 'die Tasse', art: 'die', x: 0.02, y: 0.12 },
    { de: 'das Stück', art: 'das', x: 0.36, y: 0.30 },
    { de: 'das Wasser', art: 'das', x: 0.62, y: 0.06 },
  ] },
  'sl-07': { svg: sl07, labels: [
    { de: 'die Flasche', art: 'die', x: 0.02, y: 0.06 },
    { de: 'das Pfand', art: 'das', x: 0.27, y: 0.30 },
    { de: 'der Automat', art: 'der', x: 0.62, y: 0.04 },
  ] },
  'sl-08': { svg: sl08, labels: [
    { de: 'der Kühlschrank', art: 'der', x: 0.46, y: 0.02 },
    { de: 'das Fach', art: 'das', x: 0.60, y: 0.30 },
    { de: 'der Joghurt', art: 'der', x: 0.60, y: 0.58 },
  ] },
  'sl-09': { svg: sl09, labels: [
    { de: 'das Foto', art: 'das', x: 0.02, y: 0.30 },
    { de: 'die Mutter', art: 'die', x: 0.26, y: 0.02 },
    { de: 'der Freund', art: 'der', x: 0.64, y: 0.02 },
  ] },
  'sl-10': { svg: sl10, labels: [
    { de: 'das Fahrrad', art: 'das', x: 0.02, y: 0.30 },
    { de: 'die Bremse', art: 'die', x: 0.64, y: 0.30 },
  ] },
  'sl-11': { svg: sl11, labels: [
    { de: 'die Uhr', art: 'die', x: 0.02, y: 0.04 },
    { de: 'der Samstag', art: 'der', x: 0.56, y: 0.02 },
  ] },
  'sl-12': { svg: sl12, labels: [
    { de: 'die Uhr', art: 'die', x: 0.33, y: 0.02 },
    { de: 'die Stunde', art: 'die', x: 0.64, y: 0.02 },
  ] },
  'sl-13': { svg: sl13, labels: [
    { de: 'die Ruhezeit', art: 'die', x: 0.44, y: 0.02 },
  ] },
};

/* ---------- 预习词贴纸 ---------- */

const pic = body => svg('0 0 96 96', `<g filter="url(#sticker)">${body}</g>`);
const W = 2.3; // 贴纸线宽

const PIC_MUG = 'M22 36H64L61 78C60.6 81 25.4 81 25 78Z';
const kaffee = pic(`
  ${off(`<path d="${PIC_MUG}" style="fill:${K.sky}"/><path d="M23 47H63L62.5 53H23.5Z" style="fill:${K.coral}"/>`)}
  <path d="M26 36C26 34 60 34 60 36S26 38 26 36Z" style="fill:${K.ink2}"/>
  ${ink(W, `<path d="${PIC_MUG}"/><path d="M22 36C22 32 64 32 64 36S22 40 22 36Z"/>
    <path d="M63.6 44C78 43 78 68 61.8 69"/><path d="M63 50C70 49.5 70 63 62.3 63.5"/>
    <path d="M36 26C32 21 40 18 36 11M50 26C46 21 54 18 50 11"/>`)}`);

const bus = pic(`
  ${off(`<path d="M12 24H82C85 24 86 26 86 30V66H12Z" style="fill:${K.ochre}"/>`)}
  <path d="M18 32H62V48H18Z" style="fill:${K.card}"/><path d="M68 32H80V54H68Z" style="fill:${K.card}"/>
  ${dots('M12 56H86V66H12Z', 0.18)}
  <circle cx="28" cy="68" r="7.5" style="fill:${K.ink2}"/><circle cx="70" cy="68" r="7.5" style="fill:${K.ink2}"/>
  ${ink(W, `<path d="M12 66V28C12 26 13 24 16 24H82C85 24 86 26 86 30V66Z"/>
    <path d="M18 32H62V48H18ZM33 32V48M48 32V48M68 32H80V54H68Z"/>
    <circle cx="28" cy="68" r="7.5"/><circle cx="70" cy="68" r="7.5"/><path d="M86 60H89"/>`)}
  <circle cx="28" cy="68" r="2.2" style="fill:${K.card}"/><circle cx="70" cy="68" r="2.2" style="fill:${K.card}"/>`);

const BOOK_L = 'M48 30C38 23 24 21 12 24V72C24 69 38 71 48 78Z';
const BOOK_R = 'M48 30C58 23 72 21 84 24V72C72 69 58 71 48 78Z';
const buch = pic(`
  ${off(`<path d="M9 28V76C24 73 38 75 48 82C58 75 72 73 87 76V28Z" style="fill:${K.sky}"/>`, 2, 2)}
  <path d="${BOOK_L}" style="fill:${K.card}"/><path d="${BOOK_R}" style="fill:${K.card}"/>
  ${ink(W, `<path d="${BOOK_L}"/><path d="${BOOK_R}"/><path d="M9 28V76C24 73 38 75 48 82C58 75 72 73 87 76V28"/>`)}
  ${ink(1.4, '<path d="M19 36C27 35 34 36 41 39M19 45C27 44 34 45 41 48M19 54C25 53 30 54 35 56M55 39C62 36 69 35 77 36M55 48C62 45 69 44 77 45M55 57C62 54 69 53 77 54"/>', 'rough-s')}`);

const PIC_POT = 'M18 46H78V70C78 78 72 82 64 82H32C24 82 18 78 18 70Z';
const topf = pic(`
  ${off(`<path d="${PIC_POT}" style="fill:${K.sky}"/><path d="M14 41C14 32 82 32 82 41Z" style="fill:${K.card}"/><circle cx="48" cy="29" r="4.5" style="fill:${K.ochre}"/>`)}
  ${dots('M58 46H78V70C78 78 72 82 64 82H58Z', 0.18)}
  ${ink(W, `<path d="${PIC_POT}"/><path d="M14 41C14 32 82 32 82 41Z"/><path d="M12 42H84"/><circle cx="48" cy="29" r="4.5"/>
    <path d="M18 54C10 54 9 62 18 62M78 54C86 54 87 62 78 62"/>
    <path d="M34 22C30 18 37 15 34 9M62 22C58 18 65 15 62 9"/>`)}`);

const tuer = pic(`
  ${off(`<path d="M28 12H68V86H28Z" style="fill:${K.ochre}"/>`)}
  <path d="M39 18H57V34H39Z" style="fill:${K.card}"/>
  ${dots('M56 12H68V86H56Z', 0.16)}
  ${txt(48, 31, '3', 13, K.ink, 700)}
  ${ink(W, `<path d="M22 86V7H74V86"/><path d="M28 12H68V86H28Z"/><path d="M39 18H57V34H39Z"/>
    <path d="M60 52H52M60 49V56"/><path d="M14 86H82"/>`)}
  ${ink(1.4, '<path d="M35 42H61V78H35Z"/>', 'rough-s')}`);

const haus = pic(`
  ${off(`<path d="M12 46L48 16L84 46Z" style="fill:${K.coral}"/><path d="M42 62H56V84H42Z" style="fill:${K.sky}"/>`)}
  <path d="M20 44H76V84H20Z" style="fill:${K.card}"/>
  ${off(`<path d="M42 62H56V84H42Z" style="fill:${K.sky}"/>`, 1, 1)}
  <path d="M26 54H38V66H26ZM60 54H70V66H60Z" style="fill:${K.wash}"/>
  ${ink(W, `<path d="M12 46L48 16L84 46"/><path d="M20 42V84H76V42"/><path d="M62 30V19H70V37"/>
    <path d="M42 84V62H56V84"/><path d="M26 54H38V66H26ZM60 54H70V66H60ZM32 54V66M65 54V66"/><path d="M10 84H86"/>`)}`);

const uni = pic(`
  ${off(`<path d="M48 20L86 36L48 52L10 36Z" style="fill:${K.sky}"/><path d="M26 44V62C34 70 62 70 70 62V44L48 53Z" style="fill:${K.sky}"/>`)}
  ${dots('M48 52L70 44V62C64 67 56 68.5 48 68.5Z', 0.2)}
  ${off(`<path d="M76 40V62L72 70H82L78 62V40Z" style="fill:${K.ochre}"/>`, 1, 1)}
  ${ink(W, `<path d="M48 20L86 36L48 52L10 36Z"/><path d="M26 44V62C34 70 62 70 70 62V44"/>
    <path d="M48 36L77 40V62"/><path d="M73 70L77 61L81 70Z"/>`)}
  <circle cx="48" cy="36" r="2.4" style="fill:${K.ink}"/>`);

const kalender = pic(`
  ${off(`<path d="M16 22H80V82H16Z" style="fill:${K.card}"/><path d="M16 22H80V38H16Z" style="fill:${K.coral}"/>`)}
  <path d="M16 22H80V82H16Z" style="fill:${K.card}"/>
  ${off(`<path d="M16 22H80V38H16Z" style="fill:${K.coral}"/>`, 1.6, 1.2)}
  <g style="fill:${K.ink2}">${[0, 1, 2].map(r => [0, 1, 2, 3].map(c => `<rect x="${24 + c * 13}" y="${48 + r * 11}" width="7" height="4" rx="1"/>`).join('')).join('')}</g>
  ${ink(W, `<path d="M16 22H80V82H16Z"/><path d="M16 38H80"/><path d="M32 14V28M64 14V28"/>`)}`);

const schluessel = pic(`<g transform="rotate(-32 48 48)">
  ${off(`<circle cx="26" cy="48" r="14" style="fill:${K.ochre}"/><path d="M38 44H86V52H82V62H76V56H70V64H64V52H38Z" style="fill:${K.ochre}"/>`)}
  ${ink(W, '<circle cx="26" cy="48" r="14"/><circle cx="26" cy="48" r="4.5"/><path d="M39.5 44H86V52H82V62H76V56H70V64H64V52H39.5"/>')}
  ${hi('M17 40c3-3 7-4 10-3.5')}</g>`);

const HAND = 'M36 86L34 70C28 64 20 57 19 51C18 45 25 43 29 47L34 53V27C34 21 42 21 42 27V45V22C42 16 50 16 50 22V45V25C50 19 58 19 58 25V48V33C58 28 65 28 65 33V64C65 76 62 82 62 86Z';
const hand = pic(`
  ${off(`<path d="M35 80H63V90H35Z" style="fill:${K.mint}"/>`, 1.4, 1.2)}
  <path d="${HAND}" style="fill:${K.card}"/>
  ${dots('M58 48V33C58 28 65 28 65 33V64C65 76 62 82 62 86H54Z', 0.12)}
  ${ink(W, `<path d="${HAND}"/><path d="M35 80H63V90H35Z"/>
    <path d="M14 30C11 25 12 19 16 15M76 22C81 26 82 33 79 38"/>`)}`);

const THUMB = 'M30 50C30 46 33 44 36 44L37 20C37 13 47 13 47 20L46 42H62C67 42 68 48 64 50C69 51 69 57 64 58C69 59 69 65 64 66C68 67 67 74 62 74L36 76C32 76 30 73 30 70Z';
const daumen = pic(`
  ${off(`<path d="M16 44H30V78H16Z" style="fill:${K.sky}"/>`, 1.4, 1.2)}
  <path d="${THUMB}" style="fill:${K.card}"/>
  ${dots('M46 58H64C69 59 69 65 64 66C68 67 67 74 62 74L46 75Z', 0.12)}
  ${ink(W, `<path d="${THUMB}"/><path d="M46 50H63M46 58H64M46 66H63"/><path d="M16 44H30V78H16Z"/>`)}`);

const MAP_S = 'M12 28L36 24L60 28L84 24V76L60 80L36 76L12 80Z';
const land = pic(`
  ${off(`<path d="${MAP_S}" style="fill:${K.wash}"/>`)}
  ${off(`<path d="M18 38C24 32 34 33 36 38C38 44 34 50 28 52C22 54 16 46 18 38Z" style="fill:${K.mint}"/>
    <path d="M40 36C50 30 66 31 74 36C78 42 74 52 64 54C58 60 56 64 54 60C50 54 44 52 40 48C38 44 38 40 40 36Z" style="fill:${K.mint}"/>
    <path d="M24 58C30 56 36 58 36 64C36 70 32 74 28 72C24 70 22 62 24 58Z" style="fill:${K.mint}"/>`, 1.8, 1.4)}
  ${dots('M36 24L60 28V80L36 76Z', 0.12)}
  ${off('<path d="M58 54C55 47 50 44 50 38A8 8 0 0 1 66 38C66 44 61 47 58 54Z"/>'.replace('<path', `<path style="fill:${K.coral}"`), 1.2, 1)}
  ${ink(W, `<path d="${MAP_S}"/><path d="M36 24V76M60 28V80"/>
    <path d="M58 54C55 47 50 44 50 38A8 8 0 0 1 66 38C66 44 61 47 58 54Z"/><circle cx="58" cy="38" r="2.8"/>`)}`);

// das Brot：一条椭圆面包，表面三道割口
const PIC_LOAF = 'M14 70C8 46 26 28 48 28S88 46 82 70Z';
const brot = pic(`
  ${off(`<path d="${PIC_LOAF}" style="fill:${BREAD}"/>`)}
  ${dots('M56 30C74 34 86 50 82 70H56Z', 0.18)}
  <path d="M28 40C32 47 34 54 34 62M46 34C51 42 53 51 53 60M64 38C69 45 71 53 70 61" style="fill:none;stroke:${K.card};stroke-width:4;stroke-linecap:round"/>
  ${ink(W, `<path d="${PIC_LOAF}"/><path d="M10 72H86"/>
    <path d="M28 40C32 47 34 54 34 62M46 34C51 42 53 51 53 60M64 38C69 45 71 53 70 61"/>`)}`);

// die Brezel：和首页场景同一条碱水结路径，撒几粒盐
const brezel = pic(`
  ${pretzelAt(48, 50, 0.64, 12, 2.3)}
  <g style="fill:${K.card}">${[[32, 37], [42, 33], [56, 33], [66, 38], [37, 60], [59, 60], [48, 65], [27, 47]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.5"/>`).join('')}</g>`);

// der Kuchen：一块蛋糕，侧面看得见夹层，顶上一颗草莓
const kuchen = pic(`
  ${off(`<path d="${CAKE_SIDE}" style="fill:${K.ochre}"/>`)}
  <path d="${CAKE_TOP}" style="fill:${K.card}"/>
  <path d="M14 61L84 55V60L14 66Z" style="fill:${K.coral}"/>
  ${dots('M60 48L84 46V70L60 72.7Z', 0.16)}
  ${off(`<circle cx="62" cy="38" r="6" style="fill:${K.coral}"/>`, 1.2, 1)}
  ${ink(W, `<path d="${CAKE_SIDE}"/><path d="M14 52L66 34L84 46"/><circle cx="62" cy="38" r="6"/><path d="M62 32C63 29 65 27 68 26"/>
    <path d="M10 82C34 79 62 76 88 74"/>`)}
  ${ink(1.4, '<path d="M14 61L84 55M14 66L84 60"/>', 'rough-s')}`);

// Was kostet …?：一张价签，价钱那里是问号
const TAG = 'M34 26H78C80 26 81 27 81 29V67C81 69 80 70 78 70H34L18 48Z';
const preis = pic(`<g transform="rotate(-14 48 48)">
  ${off(`<path d="${TAG}" style="fill:${K.coral}"/>`, 2.4, 2)}
  <path d="${TAG}" style="fill:${K.card}"/>
  ${txt(56, 58, '? €', 25, K.ink, 700)}
  ${ink(W, `<path d="${TAG}"/><circle cx="30" cy="48" r="3.6"/>`)}
  ${ink(1.6, '<path d="M27 46C20 40 16 32 14 22"/>', 'rough-s')}</g>`);

// der Euro：一枚 1 欧（外圈金、里面银）压在一枚铜色硬币上
const euro = pic(`
  ${off(`<circle cx="66" cy="34" r="16" style="fill:${K.coral}"/>`)}
  ${dots('M66 18A16 16 0 0 1 66 50Z', 0.16)}
  ${ink(W, '<circle cx="66" cy="34" r="16"/>')}
  ${off(`<circle cx="42" cy="54" r="28" style="fill:${K.ochre}"/>`)}
  <circle cx="42" cy="54" r="28" style="fill:${K.ochre}"/>
  <circle cx="42" cy="54" r="18" style="fill:${K.wash}"/>
  ${txt(42, 63, '1€', 24, K.ink, 700)}
  ${ink(W, '<circle cx="42" cy="54" r="28"/><circle cx="42" cy="54" r="18"/>')}
  ${hi('M24 40c3-5 8-8 13-9')}`);

// Das macht …：一张小票，前两行是 Brot 和 Brezel，底下一共 4,10
const BON = 'M28 12H68V80L63 84L58 80L53 84L48 80L43 84L38 80L33 84L28 80Z';
const kasse = pic(`<g transform="rotate(-6 48 48)">
  ${off(`<path d="${BON}" style="fill:${K.wash}"/>`, 2.4, 2)}
  <path d="${BON}" style="fill:${K.card}"/>
  <g style="fill:${K.ink2}"><rect x="34" y="22" width="15" height="3.4" rx="1"/><rect x="54" y="22" width="9" height="3.4" rx="1"/>
    <rect x="34" y="32" width="18" height="3.4" rx="1"/><rect x="54" y="32" width="9" height="3.4" rx="1"/></g>
  ${txt(48, 66, '4,10', 16, K.ink, 700)}
  ${ink(W, `<path d="${BON}"/>`)}
  ${ink(1.4, '<path d="M33 45H63M33 48H63"/>', 'rough-s')}</g>`);

const RED = V('rot', '#c8402f');

/* ---------- 第 6 课 ---------- */

// Ich möchte …：手指点在菜单的一行上
const MENU6 = 'M10 14H52V84H10Z';
const POINT6 = 'M84 44H66C62 44 60 46 58 47H34C30 47 30 55 34 55H56C53 57 53 62 56 63C53 65 53 70 57 71C55 73 57 77 61 77L84 76Z';
const bestellen = pic(`
  <g transform="rotate(-5 31 49)">
    ${off(`<path d="${MENU6}" style="fill:${K.sky}"/>`, 2.4, 2)}
    <path d="${MENU6}" style="fill:${K.card}"/>
    <path d="M14 48H48V56H14Z" style="fill:${K.ochre};opacity:.6"/>
    <g style="fill:${K.ink2}"><rect x="17" y="22" width="20" height="4" rx="1"/>${[38, 50, 62, 72].map(y => `<rect x="17" y="${y}" width="${y === 50 ? 22 : 18}" height="3" rx="1"/>`).join('')}</g>
    ${ink(W, `<path d="${MENU6}"/>`)}</g>
  ${off(`<path d="M84 42H90V78H84Z" style="fill:${K.mint}"/>`, 1.2, 1)}
  <path d="${POINT6}" style="fill:${K.card}"/>
  ${dots('M70 44H84V76L62 77C60 70 62 60 66 56Z', 0.12)}
  ${ink(W, `<path d="${POINT6}"/><path d="M84 42H90V78H84Z"/>`)}`);

// zahlen：手心朝上托着一摞硬币，再递出一枚
const PALM6 = 'M8 62C20 62 30 60 38 56C42 50 48 48 50 52C51 55 48 58 44 61H80C86 61 86 69 80 69H76C80 70 80 76 74 76L30 77C20 77 14 74 8 72Z';
const coinStack = y => `<path d="M56 ${y}V${y + 4}C56 ${y + 6} 78 ${y + 6} 78 ${y + 4}V${y}"/><path d="M56 ${y}C56 ${y - 2} 78 ${y - 2} 78 ${y}S56 ${y + 2} 56 ${y}Z"/>`;
const zahlen = pic(`<g transform="translate(4 4)">
  <path d="${PALM6}" style="fill:${K.card}"/>
  ${dots('M44 61H80C86 61 86 69 80 69H76C80 70 80 76 74 76L44 77Z', 0.12)}
  ${off(`<path d="M56 49V61C56 63 78 63 78 61V49C78 47 56 47 56 49Z" style="fill:${K.ochre}"/>
    <circle cx="66" cy="24" r="9" style="fill:${K.ochre}"/>`, 1.2, 1)}
  ${ink(W, `<path d="${PALM6}"/>${[57, 53, 49].map(coinStack).join('')}<circle cx="66" cy="24" r="9"/>`)}
  ${ink(1.6, '<path d="M44 36C48 30 52 27 56 26M40 28C44 22 48 19 52 18"/>', 'rough-s')}
  ${hi('M61 20c2-2 4-3 7-3')}</g>`);

// das Wasser：一只玻璃杯，水面以下是蓝的，几个小气泡
const GLASS6 = 'M28 16H68L63 80C62.8 83 33.2 83 33 80Z';
const wasser = pic(`
  ${off(`<path d="${GLASS6}" style="fill:${K.wash}"/>`)}
  <path d="M29.7 38H66.3L63 80C62.8 83 33.2 83 33 80Z" style="fill:${K.sky}"/>
  ${dots('M54 38H66.3L63 80C62.9 82 58 82.6 54 82.8Z', 0.14)}
  <g style="fill:${K.card}"><circle cx="42" cy="66" r="2"/><circle cx="50" cy="56" r="1.6"/><circle cx="45" cy="48" r="1.3"/><circle cx="56" cy="70" r="1.4"/></g>
  ${hi('M35 24l2.6 50')}
  ${ink(W, `<path d="${GLASS6}"/>`)}
  ${ink(1.4, '<path d="M29.7 38C40 40.4 56 35.6 66.3 38"/>', 'rough-s')}`);

// die Tasse：一只空杯子放在碟子上（不冒热气，杯里看得见杯底）
const CUP6 = 'M24 38H66L63 62C62 70 28 70 27 62Z';
const RIM6 = 'M24 38C24 33.5 66 33.5 66 38S24 42.5 24 38Z';
const SAUCER6 = 'M12 70C12 64.5 84 64.5 84 70S12 75.5 12 70Z';
const tasse = pic(`
  ${off(`<path d="${SAUCER6}" style="fill:${K.sky}"/>`, 2, 1.4)}
  <path d="${SAUCER6}" style="fill:${K.card}"/>
  ${off(`<path d="${CUP6}" style="fill:${K.mint}"/>`)}
  ${dots('M52 40H66L63 62C62.6 65 58 67.4 52 68Z', 0.16)}
  <path d="${RIM6}" style="fill:${K.wash}"/>
  ${ink(W, `<path d="${SAUCER6}"/><path d="${CUP6}"/><path d="${RIM6}"/><path d="M65.4 44C77 43 77 59 63.6 59.5"/><path d="M65 48.5C71 48.4 71 55 64.2 55.2"/>`)}
  ${hi('M30 46l1.6 12')}`);

// der Geldbeutel：一只钱包，扣带上一颗按扣，上面露出一张纸币
const WALLET6 = 'M14 36H76C80 36 82 38 82 42V76C82 80 80 82 76 82H18C15 82 14 80 14 77Z';
const FLAP6 = 'M50 48H82V66H50C47 66 46 64 46 62V52C46 50 47 48 50 48Z';
const geldbeutel = pic(`
  <g transform="rotate(-8 42 30)">${off(`<path d="M22 20H62V40H22Z" style="fill:${K.mint}"/>`, 1.2, 1)}
    ${ink(W, '<path d="M22 20H62V40H22Z"/><circle cx="42" cy="29" r="5"/>')}</g>
  ${off(`<path d="${WALLET6}" style="fill:${K.coral}"/>`)}
  ${dots('M60 36H76C80 36 82 38 82 42V76C82 80 80 82 76 82H60Z', 0.16)}
  <path d="${FLAP6}" style="fill:${K.card}"/>
  ${off(`<circle cx="55" cy="57" r="3.4" style="fill:${K.ochre}"/>`, .8, .8)}
  ${ink(W, `<path d="${WALLET6}"/><path d="${FLAP6}"/><circle cx="55" cy="57" r="3.4"/>`)}
  ${ink(1.2, '<path d="M19 42H40M19 76H76"/>', 'rough-s')}`);

// Zusammen oder getrennt?：一张小票从中间撕成两半
const HALF_L = 'M16 16H44L41 24L45 32L41 40L45 48L41 56L45 64L41 72L44 80L40 84L36 80L32 84L28 80L24 84L20 80L16 84Z';
const HALF_R = 'M52 16H80V84L76 80L72 84L68 80L64 84L60 80L56 84L52 80L49 72L53 64L49 56L53 48L49 40L53 32L49 24Z';
const half = (d, rot, x0, x1) => `<g transform="rotate(${rot} ${(x0 + x1) / 2} 50)">
  ${off(`<path d="${d}" style="fill:${K.wash}"/>`, 2, 1.6)}<path d="${d}" style="fill:${K.card}"/>
  <g style="fill:${K.ink2}">${[26, 36, 46].map(y => `<rect x="${x0}" y="${y}" width="${y === 46 ? 10 : 15}" height="3.2" rx="1"/>`).join('')}<rect x="${x0}" y="62" width="17" height="5" rx="1.2"/></g>
  ${ink(W, `<path d="${d}"/>`)}</g>`;
const getrennt = pic(`${half(HALF_L, -9, 21, 36)}${half(HALF_R, 9, 57, 72)}`);

/* ---------- 第 7 课 ---------- */

// Was ist das?：对话框里一个大问号
const BUB7 = 'M20 14H76C81 14 84 17 84 22V58C84 63 81 66 76 66H46L30 80L33 66H20C15 66 12 63 12 58V22C12 17 15 14 20 14Z';
const frage = pic(`
  ${off(`<path d="${BUB7}" style="fill:${K.sky}"/>`, 2.4, 2)}
  <path d="${BUB7}" style="fill:${K.card}"/>
  ${txt(48, 57, '?', 46, K.ink, 700)}
  ${ink(W, `<path d="${BUB7}"/>`)}`);

// die Flasche：一瓶可乐（和 sl-07 场景里是同一只瓶子）
const flasche = pic(`<g transform="translate(48 48) scale(.55) translate(-61 -136)">${bottle7(W / .55)}</g>`);

// der Fehler：小票上一行被红笔圈出来（就是多出来的 Pfand 那一行），底下一共 2,50
const fehler = pic(`<g transform="rotate(-6 48 48)">
  ${off(`<path d="${BON}" style="fill:${K.wash}"/>`, 2.4, 2)}
  <path d="${BON}" style="fill:${K.card}"/>
  <g style="fill:${K.ink2}"><rect x="33" y="24" width="13" height="3.2" rx="1"/><rect x="53" y="24" width="10" height="3.2" rx="1"/>
    <rect x="33" y="38" width="15" height="3.2" rx="1"/><rect x="53" y="38" width="10" height="3.2" rx="1"/></g>
  ${txt(48, 70, '2,50', 15, K.ink, 700)}
  ${ink(W, `<path d="${BON}"/>`)}
  ${ink(1.3, '<path d="M33 53H63M33 56H63"/>', 'rough-s')}</g>
  <path d="M24 36C30 29 60 28 70 33C77 38 66 46 48 46C34 46 22 43 25 37C27 34 31 32 36 31" style="fill:none;stroke:${RED};stroke-width:2.4;stroke-linecap:round" filter="url(#rough)"/>`);

// das Geld：一张纸币，前面几枚硬币
const NOTE7 = 'M12 18H74V56H12Z';
const geld = pic(`
  <g transform="rotate(-8 43 37)">${off(`<path d="${NOTE7}" style="fill:${K.mint}"/>`)}
    ${dots('M52 18H74V56H52Z', 0.14)}
    <circle cx="28" cy="37" r="9" style="fill:${K.card}"/>
    ${txt(58, 43, '10', 15, K.ink, 700)}
    ${ink(W, `<path d="${NOTE7}"/><circle cx="28" cy="37" r="9"/>`)}
    ${ink(1.2, '<path d="M16 22H70V52H16Z"/>', 'rough-s')}</g>
  ${off(`<circle cx="36" cy="68" r="11" style="fill:${K.coral}"/><circle cx="60" cy="66" r="15" style="fill:${K.ochre}"/>`)}
  <circle cx="60" cy="66" r="15" style="fill:${K.ochre}"/>
  <circle cx="60" cy="66" r="8.5" style="fill:${K.wash}"/>
  ${ink(W, '<circle cx="36" cy="68" r="11"/><circle cx="60" cy="66" r="15"/><circle cx="60" cy="66" r="8.5"/>')}
  ${hi('M50 58c2-3 5-4.6 8-5')}`);

// zurück：一只往回拐的箭头
const BACK7 = 'M18 70H56A25 25 0 0 0 56 20H38V10L14 26L38 42V32H56A13 13 0 0 1 56 58H18Z';
const zurueck = pic(`<g transform="translate(2 8)">
  ${off(`<path d="${BACK7}" style="fill:${K.mint}"/>`)}
  ${dots('M56 20A25 25 0 0 1 56 70V58A13 13 0 0 0 56 32Z', 0.18)}
  ${ink(W, `<path d="${BACK7}"/>`)}</g>`);

/* ---------- 第 8 课 ---------- */

// der Joghurt：一杯没开封的酸奶，金色锡纸盖，左边翘起一个拉片，杯身一圈珊瑚色标签
const JOG8 = 'M22 36H74L67 82C66.6 85 29.4 85 29 82Z';
const LID8 = 'M20 36C20 30 76 30 76 36S20 42 20 36Z';
const joghurt = pic(`
  ${off(`<path d="${JOG8}" style="fill:${K.sky}"/>`)}
  <path d="${JOG8}" style="fill:${K.card}"/>
  <path d="M23.6 50H72.4L70.8 63H25.2Z" style="fill:${K.coral}"/>
  <g style="fill:${K.card}"><circle cx="38" cy="56.5" r="2"/><circle cx="48" cy="56.5" r="2"/><circle cx="58" cy="56.5" r="2"/></g>
  ${dots('M60 36H74L67 82C66.8 83.6 64 84.6 60 85Z', 0.16)}
  ${off(`<path d="${LID8}" style="fill:${K.ochre}"/><path d="M22 35C17 34 14 32 12.5 28.5C16 27.6 19.6 29 23 31.5Z" style="fill:${K.ochre}"/>`, 1.2, 1)}
  ${ink(W, `<path d="${JOG8}"/><path d="${LID8}"/><path d="M22 35C17 34 14 32 12.5 28.5C16 27.6 19.6 29 23 31.5"/>`)}
  ${ink(1.3, '<path d="M23.6 50H72.4M25.2 63H70.8"/>', 'rough-s')}`);

// weg：冰箱格子里，牛奶还在，旁边酸奶的位置只剩一圈虚线
const weg = pic(`
  ${off(`<path d="M8 70H88V78H8Z" style="fill:${K.sky}"/>`)}
  ${milk(28, 70, 1.05, W)}
  <path d="M50 68C50 66 80 66 80 68S50 70 50 68Z" style="fill:${K.ink};opacity:.14"/>
  <path d="M50 36H80L76 68H54Z" style="fill:none;stroke:${K.ink2};stroke-width:2;stroke-dasharray:4 4;stroke-linecap:round"/>
  ${ink(W, '<path d="M8 70H88V78H8Z"/>')}`);

// der Löffel：一把勺子，勺里还沾着一点酸奶
const loeffel = pic(`<g transform="rotate(-38 48 48)">
  ${off(`<path d="M44 48C44 43 52 45 86 45.5V50.5C52 51 44 53 44 48Z" style="fill:${K.sky}"/><path d="M10 48C10 38 22 34 32 36C40 38 44 43 44 48S40 58 32 60C22 62 10 58 10 48Z" style="fill:${K.sky}"/>`)}
  <path d="M18 46C20 41 28 40 33 43C36 46 32 50 27 50C22 50 17 50 18 46Z" style="fill:${K.card}"/>
  ${ink(W, '<path d="M44 48C44 43 52 45 86 45.5V50.5C52 51 44 53 44 48Z"/><path d="M10 48C10 38 22 34 32 36C40 38 44 43 44 48S40 58 32 60C22 62 10 58 10 48Z"/>')}
  ${hi('M56 47.4H78')}</g>`);

// das Fach：冰箱里的一格，前沿贴着名签 Lin，里面一盒牛奶、一罐果酱
const fach = pic(`
  ${off(`<path d="M10 16H86V80H10Z" style="fill:${K.sky}"/>`)}
  <path d="M10 16H86V80H10Z" style="fill:${K.card}"/>
  <path d="M16 22H80V70H16Z" style="fill:${K.wash}"/>
  ${dots('M66 22H80V70H66Z', 0.14)}
  ${milk(32, 70, .9, W)}
  ${off(`<path d="M54 70V54C54 52 56 50 58 50H70C72 50 74 52 74 54V70Z" style="fill:${K.coral}"/><path d="M55 44H73V50H55Z" style="fill:${K.ochre}"/>`, 1.2, 1)}
  <path d="M10 70H86V78H10Z" style="fill:${K.sky}"/>
  ${ink(W, '<path d="M10 16H86V80H10Z"/><path d="M16 22H80V70H16Z"/><path d="M10 70H86"/><path d="M54 70V54C54 52 56 50 58 50H70C72 50 74 52 74 54V70"/><path d="M55 44H73V50H55Z"/>')}
  ${nameTag(48, 74, 'Lin', 11)}`);

// der Kühlschrank：一台关着门的冰箱，冷冻室在上，门上一张便利贴
const FR8S = 'M28 8H68C71 8 72 10 72 12V82C72 84 71 86 68 86H28C25 86 24 84 24 82V12C24 10 25 8 28 8Z';
const kuehlschrank = pic(`
  ${off(`<path d="${FR8S}" style="fill:${K.sky}"/>`)}
  <path d="${FR8S}" style="fill:${K.card}"/>
  ${dots('M60 8H68C71 8 72 10 72 12V82C72 84 71 86 68 86H60Z', 0.14)}
  <g transform="rotate(6 52 55)">${off(`<path d="M42 46H60V64H42Z" style="fill:${K.ochre}"/>`, 1, .8)}
    ${ink(1.4, '<path d="M42 46H60V64H42Z"/><path d="M45 52H56M45 57H54"/>', 'rough-s')}</g>
  ${off(`<circle cx="51" cy="45" r="2.6" style="fill:${K.coral}"/>`, .6, .6)}
  ${ink(W, `<path d="${FR8S}"/><path d="M24 32H72"/><path d="M30 16V26M30 40V60"/><path d="M30 86V90M66 86V90"/>`)}`);

// leer：一只吃空了的酸奶杯倒在桌上，杯口朝外，里面什么都没有
const leer = pic(`
  ${off(`<path d="M30 24L78 34V62L30 72Z" style="fill:${K.sky}"/>`)}
  <path d="M30 24L78 34V62L30 72Z" style="fill:${K.card}"/>
  <path d="M46 27.3L60 30.3V65.7L46 68.7Z" style="fill:${K.coral}"/>
  ${dots('M30 60L78 56V62L30 72Z', 0.16)}
  <path d="M30 24C20 24 20 72 30 72C40 72 40 24 30 24Z" style="fill:${K.ink2}"/>
  ${dots('M30 24C40 24 40 72 30 72C34 60 34 36 30 24Z', 0.3)}
  ${ink(W, '<path d="M30 24L78 34M30 72L78 62"/><path d="M30 24C20 24 20 72 30 72C40 72 40 24 30 24Z"/><path d="M78 34C84 34 84 62 78 62"/><path d="M10 76C34 75 62 74 88 73"/>')}
  ${ink(1.3, '<path d="M46 27.3V68.7M60 30.3V65.7"/>', 'rough-s')}`);

/* ---------- 第 9 课 ---------- */

// die Familie：一家四口挤在一起——爸爸妈妈在后，弟弟和妹妹 Mia 在前（和 sl-09 屏幕里是同一家人）
const familie = pic(`${bust('vater', 4, 2, 1, 1.7)}${bust('mutter', 40, 4, 1, 1.7)}${bust('bruder', 12, 36, .98, 1.7)}${bust('schwester', 44, 38, .98, 1.7)}`);

// das Foto：一张拍立得，上沿贴一截纸胶带，照片里是小山和太阳
const POL9 = 'M18 16H78V86H18Z';
const foto = pic(`<g transform="rotate(5 48 50)">
  ${off(`<path d="${POL9}" style="fill:${K.wash}"/>`, 2.4, 2)}
  <path d="${POL9}" style="fill:${K.card}"/>
  <path d="M24 22H72V68H24Z" style="fill:${K.sky}"/>
  ${off(`<circle cx="60" cy="34" r="5.5" style="fill:${K.ochre}"/>`, .8, .8)}
  <path d="M24 60C32 48 40 48 48 56C54 50 64 48 72 56V68H24Z" style="fill:${K.mint}"/>
  ${dots('M56 22H72V68H56Z', 0.12)}
  ${ink(W, `<path d="${POL9}"/><path d="M24 22H72V68H24Z"/><circle cx="60" cy="34" r="5.5"/><path d="M24 60C32 48 40 48 48 56C54 50 64 48 72 56"/>`)}
  <g transform="rotate(-10 48 14)"><path d="M34 9H62V19H34Z" style="fill:${K.coral};opacity:.75"/></g></g>`);

const mutter = pic(bust('mutter', 8, 2, 1.65, W));
const bruder = pic(bust('bruder', 8, 4, 1.65, W));
const schwester = pic(bust('schwester', 6, 4, 1.65, W));

// der Freund：Tom（和他的头像同一个人），头顶飘一颗心——Lena 的妈妈以为他是男朋友
const HEART9 = 'M74 34C67 29 62 24 62 19A5.5 5.5 0 0 1 74 16A5.5 5.5 0 0 1 86 19C86 24 81 29 74 34Z';
const freund = pic(`${bust('tom', 2, 12, 1.55, W)}
  ${off(`<path d="${HEART9}" style="fill:${K.coral}"/>`, 1.2, 1)}${ink(W, `<path d="${HEART9}"/>`)}`);

/* ---------- 第 10 课 ---------- */

// das Fahrrad：和 sl-10 同一辆车，去掉价签、刹车线这些细节，线条按贴纸加粗
const fahrrad = pic(`<g transform="translate(48 50) scale(.36) translate(-138 -134)">${bike(16, 6.4, false, 3.6)}</g>`);

// verkaufen：墙上贴的二手告示——纸胶带、一辆小车、Fahrrad，下面一排撕条（已经被撕走一条）
const verkaufen = pic(`
  ${off(`<path d="M16 10H80V60H16Z" style="fill:${K.wash}"/>`, 2.2, 1.8)}
  <path d="M16 10H80V60H16Z" style="fill:${K.card}"/>
  ${txt(48, 26, 'Fahrrad', 11, K.ink, 700)}
  ${ink(1.5, '<circle cx="36" cy="44" r="7"/><circle cx="60" cy="44" r="7"/><path d="M36 44L43 35L47 44L60 44L56 34M43 35H55M40 33H46M54 33L58 32"/>', 'rough-s')}
  <g style="fill:${K.card}">${[16, 27, 49, 60, 71].map(x => `<path d="M${x} 60H${x + 9}V86H${x}Z"/>`).join('')}</g>
  ${ink(W, '<path d="M16 10H80V60H16Z"/>')}
  ${ink(1.3, [16, 27, 49, 60, 71].map(x => `<path d="M${x} 60H${x + 9}V86H${x}Z"/><path d="M${x + 4.5} 64V82"/>`).join('') + '<path d="M38 60V63M47 60V62"/>', 'rough-s')}
  <g transform="rotate(-6 48 10)"><path d="M34 5H62V15H34Z" style="fill:${K.ochre};opacity:.8"/></g>`);

// alt：一只老式车座（侧面看，底下两根弹簧），皮面裂了，用两条胶布打了个叉，座杆上有锈点
const SADDLE10 = 'M10 42C24 35 50 32 70 32C82 32 88 36 86 44C84 50 74 52 62 50C46 48 26 47 10 45Z';
const alt = pic(`
  ${off(`<path d="${SADDLE10}" style="fill:${K.sky}"/>`)}
  <path d="${SADDLE10}" style="fill:${K.ink2}"/>
  <g transform="rotate(-24 64 41)"><path d="M52 37.5H76V44.5H52Z" style="fill:${K.ochre}"/></g>
  <g transform="rotate(22 64 41)"><path d="M52 37.5H76V44.5H52Z" style="fill:${K.ochre}"/></g>
  ${ink(W, `<path d="${SADDLE10}"/><path d="M14 46C30 54 44 56 58 54"/><path d="M40 55L36 86M48 55L45 86"/><path d="M28 86H54"/>`)}
  ${ink(1.6, '<path d="M66 51L72 53L64 55L72 57L64 59L72 61L66 63M78 50L84 52L76 54L84 56L76 58L84 60L78 62"/><path d="M58 64H86"/>', 'rough-s')}
  ${ink(1.2, '<g transform="rotate(-24 64 41)"><path d="M52 37.5H76V44.5H52Z"/></g><g transform="rotate(22 64 41)"><path d="M52 37.5H76V44.5H52Z"/></g>', 'rough-s')}
  <g style="fill:${K.coral}"><circle cx="40" cy="66" r="1.6"/><circle cx="43" cy="74" r="1.2"/><circle cx="38.6" cy="79" r="1.4"/></g>`);

// schnell：一只轮子飞快地转，后面拖着速度线和一小团灰
const schnell = pic(`
  ${wheel(56, 50, 28, 2.4, 6)}
  ${ink(W, '<path d="M10 34H24M6 48H20M12 62H24"/>')}
  ${ink(1.6, '<path d="M44 26C50 22 60 22 66 25M82 44C84 50 83 56 80 61"/>', 'rough-s')}
  ${off(`<path d="M18 80C18 74 26 72 30 76C32 72 40 72 40 78C40 82 18 84 18 80Z" style="fill:${K.wash}"/>`, 1, .8)}
  ${ink(1.6, '<path d="M18 80C18 74 26 72 30 76C32 72 40 72 40 78C40 82 18 84 18 80Z"/>', 'rough-s')}`);

// kaputt：车把上的刹车把手，刹车线断成两截，断口的钢丝散开
const kaputt = pic(`
  <path d="M10 30L44 24" style="fill:none;stroke:${K.ink2};stroke-width:9;stroke-linecap:round"/>
  ${ink(W, '<path d="M44 24L84 18"/><path d="M42 30C34 40 26 46 16 48"/><circle cx="44" cy="28" r="3"/>')}
  ${off(`<path d="M44 28C60 34 66 44 64 54" style="fill:none;stroke:${K.sky};stroke-width:4;stroke-linecap:round"/>`, 1, .8)}
  ${off(`<path d="M70 68C70 76 76 82 86 84" style="fill:none;stroke:${K.sky};stroke-width:4;stroke-linecap:round"/>`, 1, .8)}
  ${ink(1.5, '<path d="M44 28C60 34 66 44 64 54"/><path d="M70 68C70 76 76 82 86 84"/><path d="M64 54L60 60M64 54L64 61M64 54L67 60"/><path d="M70 68L66 63M70 68L71 62M70 68L74 63"/>', 'rough-s')}
  <path d="M74 52L80 56L76 58L82 62" style="fill:none;stroke:${RED};stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round" filter="url(#rough-s)"/>`);

// billig：价签上的旧价被红笔划掉，下面写着 20 €
const billig = pic(`<g transform="rotate(-14 48 48)">
  ${off(`<path d="${TAG}" style="fill:${K.mint}"/>`, 2.4, 2)}
  <path d="${TAG}" style="fill:${K.card}"/>
  ${txt(57, 42, '50 €', 12, K.ink2, 600)}
  ${txt(56, 63, '20 €', 19, K.ink, 700)}
  ${ink(W, `<path d="${TAG}"/><circle cx="30" cy="48" r="3.6"/>`)}
  ${ink(1.6, '<path d="M27 46C20 40 16 32 14 22"/>', 'rough-s')}
  <path d="M43 39L71 35" style="fill:none;stroke:${RED};stroke-width:2.4;stroke-linecap:round" filter="url(#rough-s)"/></g>`);

/* ---------- 第 11 课 ---------- */

// Wie spät ist es?：墙上的钟，旁边冒一个问号泡泡
const uhr = pic(`${clock(44, 54, 30, W, 10, 10)}
  ${off(`<circle cx="76" cy="22" r="11" style="fill:${K.coral}"/>`, 1.4, 1.2)}
  <circle cx="76" cy="22" r="11" style="fill:${K.card}"/>
  ${txt(76, 27.6, '?', 16, K.ink, 700)}
  ${ink(1.8, '<circle cx="76" cy="22" r="11"/><path d="M68.6 30L65 35.6L71.6 32.4"/>', 'rough-s')}`);

// halb：钟指八点半，分针扫过的右半边涂上颜色
const halb = pic(clock(48, 50, 33, W, 8, 30, `<path d="M48 22A28 28 0 0 1 48 78Z" style="fill:${K.sky};opacity:.55"/>`));

// die Prüfung：一张考卷，两题打了勾，一支铅笔斜压在上面
const pruefung = pic(`<g transform="rotate(-5 46 48)">
  ${off(`<path d="M18 12H70V86H18Z" style="fill:${K.wash}"/>`, 2.2, 1.8)}
  <path d="M18 12H70V86H18Z" style="fill:${K.card}"/>
  ${txt(44, 27, 'Prüfung', 11, K.ink, 700)}
  ${ink(W, '<path d="M18 12H70V86H18Z"/>')}
  ${ink(1.4, '<path d="M24 38H30V44H24ZM24 52H30V58H24ZM24 66H30V72H24Z"/><path d="M35 41H62M35 55H58M35 69H60"/>', 'rough-s')}
  ${ink(1.8, '<path d="M24.6 40L27 43.4L32 35.6M24.6 54L27 57.4L32 49.6"/>', 'rough-s')}</g>
  <g transform="rotate(-40 72 72)">
    ${off(`<path d="M50 68H86V76H50Z" style="fill:${K.ochre}"/>`, 1.2, 1)}
    <path d="M44 68H50V76H44Z" style="fill:${K.coral}"/><path d="M86 68L96 72L86 76Z" style="fill:${K.card}"/>
    ${ink(1.8, '<path d="M44 68H86L96 72L86 76H44Z"/><path d="M50 68V76M86 68V76"/><path d="M93 70.8L96 72L93 73.2Z"/>', 'rough-s')}</g>`);

// die Zeit：沙漏，上面的沙快漏完了
const GLASS11 = 'M30 22C30 38 44 42 44 48C44 54 30 58 30 74H66C66 58 52 54 52 48C52 42 66 38 66 22Z';
const zeit = pic(`
  ${off(`<path d="${GLASS11}" style="fill:${K.sky}"/>`)}
  <path d="${GLASS11}" style="fill:${K.card}"/>
  <path d="M38 36C41 41 46 44 48 46C50 44 55 41 58 36Z" style="fill:${K.ochre}"/>
  <path d="M33 74C36 63 44 59 48 59S60 63 63 74Z" style="fill:${K.ochre}"/>
  <path d="M48 46V60" style="fill:none;stroke:${K.ochre};stroke-width:1.6"/>
  ${off(`<path d="M20 14H76V22H20ZM20 74H76V82H20Z" style="fill:${BREAD}"/>`, 1.4, 1.2)}
  ${ink(W, `<path d="${GLASS11}"/><path d="M20 14H76V22H20ZM20 74H76V82H20Z"/><path d="M25 22V74M71 22V74"/>`)}
  ${hi('M35 27C36 32 39 36 42 39')}`);

// der Samstag：日历页翻在 Sa
const samstag = pic(`
  ${off(`<path d="M16 20H80V84H16Z" style="fill:${K.wash}"/>`, 2.2, 1.8)}
  <path d="M16 20H80V84H16Z" style="fill:${K.card}"/>
  ${off(`<path d="M16 20H80V38H16Z" style="fill:${K.coral}"/>`, 1.6, 1.2)}
  ${txt(48, 75, 'Sa', 30, K.ink, 700)}
  ${ink(W, '<path d="M16 20H80V84H16Z"/><path d="M16 38H80"/><path d="M32 12V26M64 12V26"/>')}`);

/* ---------- 第 12 课 ---------- */

// aufstehen：Tom 穿着睡衣从床上坐起来，两只胳膊往上伸懒腰
const BLANKET12 = 'M16 60C34 53 62 51 78 55C86 57 88 63 88 70H16Z';
const aufstehen = pic(`
  ${off(`<path d="M10 34H20V84H10Z" style="fill:${BREAD}"/>`, 1.2, 1)}
  <path d="M18 42C18 36 34 36 34 42V60H18Z" style="fill:${K.card}"/>
  ${ink(1.8, '<path d="M18 60V42C18 36 34 36 34 42V60"/>', 'rough-s')}
  ${arm('M31 50L22 22M55 50L64 22', [12, 10, 64, 50], K.sky, 8.4)}
  <g style="fill:${K.card}"><circle cx="21.4" cy="19.6" r="4.4"/><circle cx="64.6" cy="19.6" r="4.4"/></g>
  ${ink(1.8, '<circle cx="21.4" cy="19.6" r="4.4"/><circle cx="64.6" cy="19.6" r="4.4"/>', 'rough-s')}
  ${bust('tomPj', 17, 9, 1.1, 1.4)}
  ${off(`<path d="${BLANKET12}" style="fill:${K.mint}"/>`)}
  <path d="${BLANKET12}" style="fill:${K.card}"/>
  ${dots('M60 51.6C72 52 80 53 84 56C87 59 88 63 88 70H60Z', 0.16)}
  ${ink(W, `<path d="M10 34H20V84H10Z"/><path d="M20 70H88V78H20Z"/><path d="M84 78V86"/><path d="${BLANKET12}"/>`)}`);

// einkaufen：布购物袋，口上露出长面包、一根葱和一个苹果
const BAG12 = 'M18 44H78L72 86H24Z';
const einkaufen = pic(`
  ${ink(W, '<path d="M32 46C32 26 44 26 44 46M52 46C52 26 64 26 64 46"/>')}
  ${off(`<path d="M54 48L70 13C73 8 79 10 77 15L63 50Z" style="fill:${BREAD}"/>`, 1.2, 1)}
  ${ink(1.8, '<path d="M54 48L70 13C73 8 79 10 77 15L63 50Z"/><path d="M64 28L69 30M61 35L66 37M68 21L73 23"/>', 'rough-s')}
  ${off(`<path d="M28 46C26 34 22 26 15 20M33 46C33 34 34 24 38 15" style="fill:none;stroke:${K.mint};stroke-width:5;stroke-linecap:round"/>`, 1, .8)}
  ${ink(1.8, '<path d="M28 46C26 34 22 26 15 20M33 46C33 34 34 24 38 15"/>', 'rough-s')}
  ${off(`<circle cx="45" cy="41" r="7" style="fill:${K.coral}"/>`, 1, .8)}
  ${ink(1.8, '<circle cx="45" cy="41" r="7"/><path d="M45 34C45 31 47 29 49 29"/>', 'rough-s')}
  ${off(`<path d="${BAG12}" style="fill:${K.mint}"/>`)}
  <path d="${BAG12}" style="fill:${K.card}"/>
  ${dots('M60 44H78L72 86H58Z', 0.14)}
  ${ink(W, `<path d="${BAG12}"/>`)}`);

// aufräumen：一只纸箱，书和袜子正往里放，旁边两颗闪光
const BOX12 = 'M18 52H78V86H18Z';
const sparkle = (x, y, k) => `<path d="M${x} ${y - 8 * k}L${x + 2 * k} ${y - 2 * k}L${x + 8 * k} ${y}L${x + 2 * k} ${y + 2 * k}L${x} ${y + 8 * k}L${x - 2 * k} ${y + 2 * k}L${x - 8 * k} ${y}L${x - 2 * k} ${y - 2 * k}Z"/>`;
const aufraeumen = pic(`
  <path d="M18 52L8 40H30L36 52ZM78 52L88 40H66L60 52Z" style="fill:${K.card}"/>
  ${ink(1.8, '<path d="M18 52L8 40H30L36 52M78 52L88 40H66L60 52"/>', 'rough-s')}
  <g transform="rotate(14 42 36)">${off(`<path d="M32 18H52V50H32Z" style="fill:${K.sky}"/>`, 1.2, 1)}
    ${ink(1.8, '<path d="M32 18H52V50H32Z"/><path d="M36 18V50"/>', 'rough-s')}</g>
  ${off(`<path d="M58 14V34C58 42 70 44 74 38L78 32L68 28V14Z" style="fill:${K.coral}"/>`, 1.2, 1)}
  ${ink(1.8, '<path d="M58 14V34C58 42 70 44 74 38L78 32L68 28V14Z"/><path d="M58 19H68"/>', 'rough-s')}
  ${off(`<path d="${BOX12}" style="fill:${K.ochre}"/>`)}
  <path d="${BOX12}" style="fill:${K.card}"/>
  <path d="M42 52H54V86H42Z" style="fill:${K.ochre};opacity:.75"/>
  ${ink(W, `<path d="${BOX12}"/>`)}
  <g style="fill:${K.ochre}">${sparkle(14, 22, .9)}${sparkle(86, 62, .7)}</g>
  ${ink(1.4, sparkle(14, 22, .9) + sparkle(86, 62, .7), 'rough-s')}`);

// anrufen：手机正在拨号（屏幕上一个头像、一个绿色通话键），两边冒出铃声弧线
const PHONE12 = 'M32 10H64C68 10 70 12 70 16V80C70 84 68 86 64 86H32C28 86 26 84 26 80V16C26 12 28 10 32 10Z';
const anrufen = pic(`<g transform="rotate(-8 48 48)">
  ${off(`<path d="${PHONE12}" style="fill:${K.sky}"/>`)}
  <path d="${PHONE12}" style="fill:${K.ink2}"/>
  <path d="M30 18H66V76H30Z" style="fill:${K.wash}"/>
  ${off(`<circle cx="48" cy="37" r="10" style="fill:${K.coral}"/>`, 1, .8)}
  <circle cx="48" cy="34" r="3.6" style="fill:${K.card}"/><path d="M41.6 44C42 39.6 54 39.6 54.4 44Z" style="fill:${K.card}"/>
  ${ink(1.6, '<circle cx="48" cy="37" r="10"/>', 'rough-s')}
  <circle cx="48" cy="63" r="7.5" style="fill:${K.mint}"/>
  <path d="M44.4 60.4C44.6 65 47.6 67.8 51.8 67.8L52.8 65.6 50.6 64.2 49.4 65C48.2 64.4 47.4 63.4 46.8 62.2L47.6 61 46.4 58.8Z" style="fill:#fff"/>
  ${ink(1.6, '<circle cx="48" cy="63" r="7.5"/>', 'rough-s')}
  ${ink(W, `<path d="${PHONE12}"/>`)}</g>
  ${ink(W, '<path d="M78 36C82 42 82 50 78 56M85 28C92 38 92 54 85 64M17 40C14 44 14 50 17 54"/>')}`);

// müde：Tom 打哈欠（眼镜后面闭着眼，嘴张成圆的），右上角一格电的电池
const muede = pic(`${bust('tomTired', 7, 8, 1.7, 1.7)}
  <path d="M68 11H86V23H68Z" style="fill:${K.card}"/><path d="M70.6 13.6H74.4V20.4H70.6Z" style="fill:${RED}"/>
  ${ink(1.8, '<path d="M68 11H86V23H68Z"/><path d="M86 14.5H89V19.5H86"/>', 'rough-s')}`);

/* ---------- 第 13 课 ---------- */

// die Ruhezeit：楼道墙上贴的通知：月牙、Ruhezeit、22–7 Uhr
const ruhezeit = pic(`<g transform="rotate(-3 48 48)">
  ${off(`<path d="M16 14H80V82H16Z" style="fill:${K.wash}"/>`, 2.2, 1.8)}
  <path d="M16 14H80V82H16Z" style="fill:${K.card}"/>
  ${moon(47, 32, .95, 1.6)}
  ${txt(48, 58, 'Ruhezeit', 12.5, K.ink, 700)}
  ${txt(48, 74, '22–7 Uhr', 11.5, K.ink2, 600)}
  ${ink(W, '<path d="M16 14H80V82H16Z"/>')}</g>
  <g transform="rotate(-8 48 12)"><path d="M36 7H60V17H36Z" style="fill:${K.ochre};opacity:.8"/></g>`);

// leise：Lin 闭着眼，一根手指竖在嘴前面
const leise = pic(`${bust('linSh', 10, 8, 1.6, W)}
  <path d="M45.4 68V53C45.4 49.6 51 49.6 51 53V68Z" style="fill:${K.card}"/>
  <path d="M39 68C39 63.5 59 63.5 59 68V79C59 83.5 39 83.5 39 79Z" style="fill:${K.card}"/>
  ${ink(1.9, '<path d="M45.4 65V53C45.4 49.6 51 49.6 51 53V65"/><path d="M39 68C39 63.5 59 63.5 59 68V79C59 83.5 39 83.5 39 79Z"/><path d="M51 66V72M55.2 66V72"/>')}`);

// laut：喇叭开到最大，三道声波
const SPK13 = 'M12 38H26L46 20V76L26 58H12Z';
const WAVES13 = 'M56 36C62 42 62 54 56 60M64 28C74 38 74 58 64 68M72 20C86 34 86 62 72 76';
const laut = pic(`
  ${off(`<path d="${SPK13}" style="fill:${K.coral}"/>`)}
  <path d="${SPK13}" style="fill:${K.ink2}"/>
  ${ink(W, `<path d="${SPK13}"/><path d="M26 38V58"/>`)}
  ${off(`<path d="${WAVES13}" style="fill:none;stroke:${K.coral};stroke-width:3.4;stroke-linecap:round"/>`, 1.2, 1)}
  ${ink(W, `<path d="${WAVES13}"/>`)}`);

// schlafen：一只枕头，上面飘着 z Z Z
const PILLOW13 = 'M12 66C10 54 16 50 48 50S86 54 84 66C86 78 80 82 48 82S10 78 12 66Z';
const schlafen = pic(`
  ${off(`<path d="${PILLOW13}" style="fill:${K.sky}"/>`)}
  <path d="${PILLOW13}" style="fill:${K.card}"/>
  ${dots('M60 50.6C78 51.6 86 56 84 66C86 78 80 82 60 82Z', 0.14)}
  ${ink(W, `<path d="${PILLOW13}"/>`)}
  ${ink(1.5, '<path d="M30 64C40 70 56 70 66 64"/>', 'rough-s')}
  ${txt(40, 44, 'z', 13, K.skyInk, 700)}${txt(54, 35, 'Z', 17, K.skyInk, 700)}${txt(70, 25, 'Z', 21, K.skyInk, 700)}`);

export const PICS = { kaffee, bus, buch, topf, tuer, haus, uni, kalender, schluessel, hand, daumen, land, brot, brezel, kuchen, preis, euro, kasse, bestellen, zahlen, wasser, tasse, geldbeutel, getrennt, frage, flasche, fehler, geld, zurueck,
  joghurt, weg, loeffel, fach, kuehlschrank, leer, familie, foto, mutter, bruder, schwester, freund,
  fahrrad, verkaufen, alt, schnell, kaputt, billig,
  uhr, halb, pruefung, zeit, samstag, aufstehen, einkaufen, aufraeumen, anrufen, muede,
  ruhezeit, leise, laut, schlafen, lesen: buch };

// zusammen：和 getrennt 同一张小票，这次没撕开——两栏一起，底下一个总数
const FULL34 = 'M16 14H80V82L76 78L72 82L68 78L64 82L60 78L56 82L52 78L48 82L44 78L40 82L36 78L32 82L28 78L24 82L20 78L16 82Z';
PICS.zusammen = pic(`<g transform="rotate(-4 48 48)">
  ${off(`<path d="${FULL34}" style="fill:${K.wash}"/>`, 2, 1.6)}<path d="${FULL34}" style="fill:${K.card}"/>
  <g style="fill:${K.ink2}">${[24, 34, 44].map(y => `<rect x="24" y="${y}" width="${y === 44 ? 11 : 16}" height="3.2" rx="1"/><rect x="56" y="${y}" width="${y === 34 ? 11 : 16}" height="3.2" rx="1"/>`).join('')}</g>
  <path d="M22 58C34 55 62 55 74 58L73 70C60 72 36 72 23 70Z" style="fill:${V('hl-word', '#fbe7a1')}"/>
  <rect x="34" y="61.4" width="28" height="5" rx="1.4" style="fill:${K.ink}"/>
  ${ink(W, `<path d="${FULL34}"/>`)}${ink(1.3, '<path d="M23 53H73"/>', 'rough-s')}</g>`);

// ===== 第 38 轮 · 补贴纸（只用那个文件里已有的常量，不引新颜色） =====

// Lin 睁眼版（leise 用的是闭眼的 linSh）；Krause 的背影（只剩一圈鬓发，没有五官）
FOLK.lin = { ...FOLK.linSh, eyes: [[21, 24.2, .95], [27, 24.2, .95]], extra: '<path d="M22 28C23.3 28.9 24.7 28.9 26 28"/>' };
FOLK.krauseBack = { hc: K_HAIR, shirt: K_SHIRT, eyes: [], extra: '<path d="M18.6 36.2C21 38.2 27 38.2 29.4 36.2"/>',
  hair: 'M15.9 21.5C16.6 24.6 20 25.6 24 25.6S31.4 24.6 32.1 21.5C32.6 26 31 30.6 28.4 31.6 25.6 32.6 22.4 32.6 19.6 31.6 17 30.6 15.4 26 15.9 21.5Z' };

// der Name：挂绳胸牌，手写着 Lin
const BADGE38 = 'M14 38H82V82C82 84 81 85 79 85H17C15 85 14 84 14 82Z';
const name38 = pic(`
  ${off('<path d="M26 10L44 30M70 10L52 30" style="fill:none;stroke:' + K.sky + ';stroke-width:6;stroke-linecap:butt"/>', 1, .8)}
  ${ink(1.6, '<path d="M23 12L42 32M30 9L46 27M66 9L50 27M73 12L54 32"/>', 'rough-s')}
  ${off(`<path d="${BADGE38}" style="fill:${K.coral}"/>`)}
  <path d="${BADGE38}" style="fill:${K.card}"/>
  <path d="M14 38H82V48H14Z" style="fill:${K.coral}"/>
  ${dots('M62 38H82V48H62Z', .18)}
  <path d="M42 28H54V42H42Z" style="fill:${K.card}"/>
  ${txt(48, 74, 'Lin', 27, K.ink, 700)}
  ${ink(W, `<path d="${BADGE38}"/><path d="M14 48H82"/><path d="M42 28H54V42H42Z"/>`)}
  ${ink(1.5, '<path d="M26 79C38 77.6 56 77.6 70 78.6"/>', 'rough-s')}`);

// die Tüte：空纸袋，两根提手，印一枝麦穗
const TUE38 = 'M18 36H62V86H18Z', TUE38S = 'M62 36L78 30V80L62 86Z';
const tuete = pic(`
  ${ink(1.8, '<path d="M36 30C36 10 60 10 60 30"/>')}
  ${off(`<path d="M18 36L34 30H78V80L62 86H18Z" style="fill:${BREAD}"/>`)}
  <path d="M18 36L34 30H78L62 36Z" style="fill:${K.ink2}"/>
  <path d="${TUE38}" style="fill:${K.ochre}"/><path d="${TUE38S}" style="fill:${BREAD}"/>
  ${dots(TUE38S, .2)}
  <circle cx="40" cy="63" r="12.5" style="fill:${K.card}"/>
  ${ink(W, `<path d="${TUE38}"/><path d="${TUE38S}"/><path d="M18 36L34 30H78"/><path d="M29 44C29 14 51 14 51 44"/>`)}
  ${ink(1.5, '<path d="M40 72V56M40 70C36 70 34.6 67.6 34.6 65.6 37.6 65.6 40 67 40 70C40 67 42.4 65.6 45.4 65.6 45.4 67.6 44 70 40 70M40 63.4C36 63.4 34.6 61 34.6 59 37.6 59 40 60.4 40 63.4C40 60.4 42.4 59 45.4 59 45.4 61 44 63.4 40 63.4M70 34V56L78 80"/>', 'rough-s')}`);

// das Stück：整个圆蛋糕只有一块上了颜色，被拉出来
const ell38 = (cx, cy, rx, ry, deg) => [cx + rx * Math.cos(deg * Math.PI / 180), cy + ry * Math.sin(deg * Math.PI / 180)].map(v => v.toFixed(1)).join(' ');
const CK = [42, 38, 32, 17], CH = 20, A1 = 22, A2 = 82; // 圆心、半径、蛋糕高、缺口的两条边
const low38 = (cx, cy, rx, ry, d) => ell38(cx, cy + CH, rx, ry, d);
const wedge38 = (() => { const c = [53, 48, 32, 17], [x, y] = c, a = ell38(...c, A1), b = ell38(...c, A2);
  return { top: `M${x} ${y}L${a}A32 17 0 0 1 ${b}Z`, side: `M${b}A32 17 0 0 0 ${a}L${low38(...c, A1)}A32 17 0 0 1 ${low38(...c, A2)}Z`, cut: `M${x} ${y}L${b}L${low38(...c, A2)}L${x} ${y + CH}Z`, c }; })();
const top38 = `M42 38L${ell38(...CK, A2)}A32 17 0 1 1 ${ell38(...CK, A1)}Z`, side38 = `M10 38V58A32 17 0 0 0 ${low38(...CK, A2)}L${ell38(...CK, A2)}A32 17 0 0 1 10 38Z`, wall38 = `M42 38L${ell38(...CK, A1)}L${low38(...CK, A1)}L42 58Z`;
const band38 = `M${ell38(53, 55, 32, 17, A2)}A32 17 0 0 0 ${ell38(53, 55, 32, 17, A1)}L${ell38(53, 60, 32, 17, A1)}A32 17 0 0 1 ${ell38(53, 60, 32, 17, A2)}Z`;
const stueck = pic(`
  <path d="${wall38}" style="fill:${K.wash}"/>${ink(1.9, `<path d="${wall38}"/>`)}
  <path d="${side38}" style="fill:${K.card}"/><path d="${top38}" style="fill:${K.card}"/>
  ${ink(W, `<path d="${top38}"/><path d="${side38}"/>`)}
  ${ink(1.4, `<path d="M42 38L${ell38(...CK, 142)}M42 38L${ell38(...CK, 202)}M42 38L${ell38(...CK, 262)}M42 38L${ell38(...CK, 322)}"/>${[112, 172, 232, 292, 352].map(d => `<circle cx="${ell38(42, 38, 21, 11, d).split(' ')[0]}" cy="${ell38(42, 38, 21, 11, d).split(' ')[1]}" r="2.6"/>`).join('')}`, 'rough-s')}
  ${off(`<path d="${wedge38.side}" style="fill:${K.ochre}"/>`, 2.4, 2)}
  <path d="${wedge38.side}" style="fill:${K.ochre}"/><path d="${band38}" style="fill:${K.coral}"/><path d="${wedge38.top}" style="fill:${K.card}"/>
  ${dots(wedge38.side, .16)}
  ${ink(W, `<path d="${wedge38.top}"/><path d="${wedge38.side}"/>`)}
  ${off('<circle cx="67" cy="53" r="4.6" style="fill:' + K.coral + '"/>', .8, .6)}${ink(1.7, '<circle cx="67" cy="53" r="4.6"/><path d="M67 48.4C67.6 46 69 44.6 71 44"/>')}`);

// 空可乐瓶：外形和贴纸 flasche 同一只，但喝空了。中心 x,y；s = 大小；rot = 转几度
const BOT38 = 'M54 80V88C54 94 42 98 42 108V198C42 202 44 204 48 204H74C78 204 80 202 80 198V108C80 98 68 94 68 88V80Z';
const cola38 = (x, y, s, rot = 0, lw = 1.8) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s}) translate(-61 -136)">
  <path d="${BOT38}" style="fill:${K.wash}"/><path d="M52 68H70V80H52Z" style="fill:${K.ochre}"/><path d="M42 134H80V166H42Z" style="fill:${K.coral}"/>
  ${txt(61, 156, 'Cola', 14, K.white, 700)}
  <path d="M50 112V126M50 174V194" style="fill:none;stroke:${K.white};stroke-width:4;stroke-linecap:round"/>
  ${ink(lw / s, `<path d="${BOT38}"/><path d="M52 68H70V80H52Z"/><path d="M42 134H80M42 166H80"/>`)}</g>`;
const coin38 = (x, y, r, t, c, size) => `${off(`<circle cx="${x}" cy="${y}" r="${r}" style="fill:${c}"/>`, 1.6, 1.3)}<circle cx="${x}" cy="${y}" r="${r}" style="fill:${c}"/>
  ${txt(x, y + size * .36, t, size, K.ink, 700)}${ink(W, `<circle cx="${x}" cy="${y}" r="${r}"/>`)}`;
// das Pfand：空瓶换回两枚硬币（20 + 5 = 25 分）
const pfand = pic(`
  ${cola38(24, 50, .54)}
  ${off(`<path d="M38 26C52 14 68 18 72 32L79 30L70 45L58 35L65 33.6C62 25 52 23 42 32Z" style="fill:${K.mint}"/>`, 1.6, 1.3)}
  ${ink(1.9, '<path d="M38 26C52 14 68 18 72 32L79 30L70 45L58 35L65 33.6C62 25 52 23 42 32Z"/>')}
  ${coin38(57, 65, 15, '20', K.ochre, 16)}${coin38(78, 76, 10.5, '5', K.coral, 13)}`);

// der Automat：退瓶机。瓶子横着塞进圆口，屏幕上 0,25 €，下面吐出小票
const automat = pic(`
  ${off(`<path d="M12 8H64V88H12Z" style="fill:${K.sky}"/>`)}
  <path d="M12 8H64V88H12Z" style="fill:${K.sky}"/>
  ${dots('M50 8H64V88H50Z', .16)}
  <path d="M19 14H57V28H19Z" style="fill:${K.card}"/>
  ${txt(38, 25, '0,25 €', 10.5, K.ink, 700)}
  <circle cx="38" cy="48" r="15" style="fill:${K.card}"/><circle cx="38" cy="48" r="11" style="fill:${K.ink2}"/>
  ${ink(W, '<path d="M12 8H64V88H12Z"/><circle cx="38" cy="48" r="15"/>')}
  ${ink(1.5, '<path d="M19 14H57V28H19Z"/>', 'rough-s')}
  ${cola38(63, 48, .38, 90, 1.9)}
  <path d="M24 70H52V75H24Z" style="fill:${K.ink}"/>
  <path d="M29 73H47V90L44 87.6 41 90 38 87.6 35 90 32 87.6 29 90Z" style="fill:${K.card}"/>
  ${ink(1.6, '<path d="M29 73V90L32 87.6 35 90 38 87.6 41 90 44 87.6 47 90V73"/><path d="M33 79H43"/>', 'rough-s')}`);

// der Vater：全家福里那个爸爸
const vater = pic(bust('vater', 8, 4, 1.65, W));

// das Rad：一只立着的轮子，不动（schnell 那只带速度线）
const rad = pic(`
  ${wheel(48, 48, 33, 2.6, 9)}
  ${off(`<circle cx="48" cy="48" r="5.6" style="fill:${K.coral}"/>`, 1, .8)}
  <path d="M59 26.5L66.5 33L63 37L55.6 30.5Z" style="fill:${K.ochre}"/>
  ${ink(1.6, '<circle cx="48" cy="48" r="5.6"/><path d="M59 26.5L66.5 33L63 37L55.6 30.5Z"/>', 'rough-s')}
  <circle cx="48" cy="48" r="1.8" style="fill:${K.ink}"/>`);

// die Bremse：刹车把 → 线 → 夹住轮子的刹车，上色的只有刹车
const LEV38 = 'M43 22C40 30 30 35 13 39C10 40 9.6 43 13 43C31 41 44 35 50 25Z';
const bremse = pic(`
  ${wheel(62, 66, 21, 2, 6)}
  <path d="M14 22L38 18" style="fill:none;stroke:${K.ink2};stroke-width:10;stroke-linecap:round"/>
  ${ink(W, '<path d="M43 14.6L82 9M44 21L83 15"/>')}
  ${off(`<path d="${LEV38}" style="fill:${K.coral}"/>`, 1.4, 1.2)}<path d="${LEV38}" style="fill:${K.coral}"/>
  ${ink(1.9, `<path d="${LEV38}"/><path d="M41 13L48 12L50 25L43 26Z"/>`)}
  ${ink(1.8, '<path d="M50 22C66 22 74 28 62 38"/>')}
  <path d="M50 38H74V56H67V46H57V56H50Z" style="fill:${K.coral}"/>
  ${ink(1.9, '<path d="M50 38H74V56H67V46H57V56H50Z"/>')}`);

// der Fuß：光脚，裤腿卷上去
const FOOT38 = 'M36 20C37 36 35 46 30 56C23 68 23 84 36 84H50C56 80 62 84 66 84C72 86 90 85 88 75C87 68 76 68 70 62C62 55 57 46 57 36C57 30 57 26 58 20Z';
const fuss = pic(`
  ${off(`<path d="${FOOT38}" style="fill:${K.ochre}"/>`, 2.4, 2)}
  <path d="${FOOT38}" style="fill:${K.card}"/>
  ${dots('M30 56C23 68 23 84 36 84H50C40 80 36 68 38 56Z', .14)}
  ${off(`<path d="M29 8H65V22H29Z" style="fill:${K.sky}"/>`, 1.4, 1.2)}<path d="M29 8H65V22H29Z" style="fill:${K.sky}"/>
  ${ink(W, `<path d="${FOOT38}"/><path d="M29 8H65V22H29Z"/>`)}
  ${ink(1.7, '<path d="M76 84.6C72.6 81 73.6 75.4 78 74.4M68 84C65 81 65.6 76.4 69 75.2M61 82.6C58.6 80 59.4 76.6 62 75.6M54.6 81.6C52.8 79.6 53.4 77 55.6 76.2M83 72.6C85 72.8 86 74 86 75.8M41 54C39 57 40 61 43.6 61"/>', 'rough-s')}`);

// neu：旧杯子没颜色、磕了口还裂了；新杯子有颜色、闪着光
const spark38 = (x, y, r) => { const d = `M${x} ${y - r}C${x + r * .15} ${y - r * .3} ${x + r * .3} ${y - r * .15} ${x + r} ${y}C${x + r * .3} ${y + r * .15} ${x + r * .15} ${y + r * .3} ${x} ${y + r}C${x - r * .15} ${y + r * .3} ${x - r * .3} ${y + r * .15} ${x - r} ${y}C${x - r * .3} ${y - r * .15} ${x - r * .15} ${y - r * .3} ${x} ${y - r}Z`; return `<path d="${d}" style="fill:${K.ochre}"/>${ink(1.4, `<path d="${d}"/>`, 'rough-s')}`; };
const OLD38 = 'M10 34L17 34L20 39L24 34H42L40 64C40 66 12 66 12 64Z', NEW38 = 'M40 42H76L74 80C74 83 42 83 42 80Z';
const neu = pic(`
  <path d="${OLD38}" style="fill:${K.card}"/>
  ${ink(1.9, `<path d="${OLD38}"/><path d="M10 40C2 40 2 54 11 54"/>`)}
  ${ink(1.4, '<path d="M30 34L27 42L32 47L28 55"/>', 'rough-s')}
  ${off(`<path d="${NEW38}" style="fill:${K.coral}"/>`, 2.4, 2)}<path d="${NEW38}" style="fill:${K.coral}"/>
  ${dots('M64 42H76L74 80C74 82 66 82.4 62 82.4Z', .18)}
  ${ink(W, `<path d="${NEW38}"/><path d="M76 50C88 49 88 70 75 70"/>`)}
  ${hi('M47 50V64')}
  ${spark38(60, 22, 10)}${spark38(80, 32, 6.5)}`);

// Tschüss!：Lena 在公交车窗里挥手
const BUS38 = 'M10 74V14C10 11 12 9 15 9H81C84 9 86 11 86 14V74Z', WIN38 = 'M16 16H66V60H16Z';
const tschuess = pic(`
  ${off(`<path d="${BUS38}" style="fill:${K.ochre}"/>`)}<path d="${BUS38}" style="fill:${K.ochre}"/>
  <path d="${WIN38}" style="fill:${K.wash}"/><path d="M72 16H86V44H72Z" style="fill:${K.wash}"/>
  ${dots('M10 64H86V74H10Z', .18)}
  ${bust('lena', 11, 13, .97, 1.6)}
  ${ink(W, `<path d="${BUS38}"/><path d="${WIN38}"/><path d="M86 16H72V44H86"/>`)}
  <circle cx="27" cy="77" r="8.5" style="fill:${K.ink2}"/><circle cx="70" cy="77" r="8.5" style="fill:${K.ink2}"/>
  <circle cx="27" cy="77" r="2.4" style="fill:${K.card}"/><circle cx="70" cy="77" r="2.4" style="fill:${K.card}"/>
  ${arm('M50 58L58 38', [36, 20, 40, 50], K.mint, 9.4)}
  <g transform="translate(45.6 13.4) scale(.29) rotate(12 42 50)"><path d="${HAND}" style="fill:${K.card}"/>${ink(5.6, `<path d="${HAND}"/>`, 'rough-s')}</g>`);

// Auf Wiedersehen!：Krause 先生背对着你出了门，抬手
const wiedersehen = pic(`
  ${off(`<path d="M8 16L24 8V86L8 92Z" style="fill:${K.ochre}"/>`, 0, 1.6)}<path d="M8 16L24 8V86L8 92Z" style="fill:${K.ochre}"/>
  <path d="M24 8H86V86H24Z" style="fill:${K.wash}"/>
  ${dots('M72 8H86V86H72Z', .12)}
  ${bust('krauseBack', 17, 22, 1.32, 1.9)}
  ${arm('M64 80L73 56', [50, 40, 40, 50], K_SHIRT, 10)}
  <g transform="translate(61 27) scale(.32) rotate(10 42 50)"><path d="${HAND}" style="fill:${K.card}"/>${ink(5.6, `<path d="${HAND}"/>`, 'rough-s')}</g>
  ${ink(W, '<path d="M24 86V8H86V86"/><path d="M24 8L8 16V92L24 86H88"/>')}
  <circle cx="19" cy="52" r="2" style="fill:${K.ink}"/>`);

// Woher? / kommen aus …：同一块路牌、同一条路，一个是问号，一个写着地名
const way38 = (board, sign) => `
  <path d="M18 34H24V84H18Z" style="fill:${K.ink2}"/>
  ${sign}
  <path d="M27 78C36 82 40 80 47 74" style="fill:none;stroke:${K.coral};stroke-width:3.4;stroke-linecap:round${board ? '' : ';stroke-dasharray:.1 6.4'}"/>
  <path d="M42 71L49.6 71.6L48 79" style="fill:none;stroke:${K.coral};stroke-width:3.4;stroke-linecap:round;stroke-linejoin:round"/>
  ${bust('lin', 43, 34, 1.08, 1.9)}
  ${ink(W, '<path d="M10 86C34 85.4 62 86.6 88 86"/><path d="M21 84V60"/>')}`;
const sign38 = (d, t) => `${off(`<path d="${d}" style="fill:${K.ochre}"/>`, 1.6, 1.4)}<path d="${d}" style="fill:${K.ochre}"/>${t}${ink(W, `<path d="${d}"/>`)}`;
const woher = pic(way38(0, sign38('M10 10H44V40H10Z', txt(27, 34, '?', 27, K.ink, 700))));
const kommen = pic(way38(1, sign38('M8 13H68V35H8Z', txt(38, 28.4, 'Singapur', 12, K.ink, 700))));

// Wo?：地图上一枚大图钉，里面是问号
const PIN38 = 'M48 78C42 62 24 52 24 33A24 24 0 0 1 72 33C72 52 54 62 48 78Z', MAP38 = 'M10 68L30 62L66 70L86 64V84L66 90L30 82L10 88Z';
const wo = pic(`
  ${off(`<path d="${MAP38}" style="fill:${K.mint}"/>`, 1.6, 1.4)}<path d="${MAP38}" style="fill:${K.mint}"/>
  ${dots('M66 70L86 64V84L66 90Z', .16)}
  ${ink(W, `<path d="${MAP38}"/>`)}${ink(1.5, '<path d="M30 62V82M66 70V90"/>', 'rough-s')}
  ${off(`<path d="${PIN38}" style="fill:${K.coral}"/>`, 1.6, 1.3)}<path d="${PIN38}" style="fill:${K.coral}"/>
  <circle cx="48" cy="33" r="16" style="fill:${K.card}"/>
  ${txt(48, 43, '?', 27, K.ink, 700)}
  ${ink(W, `<path d="${PIN38}"/><circle cx="48" cy="33" r="16"/>`)}`);

// Herr …：Krause 先生 + 门牌，姓前面空着的那一格就是这个词
const herr = pic(`
  ${bust('krause', 12, -4, 1.5, W)}
  ${off(`<path d="M8 62H88V86H8Z" style="fill:${K.sky}"/>`, 1.8, 1.5)}<path d="M8 62H88V86H8Z" style="fill:${K.card}"/>
  <path d="M13 66H38V82H13Z" style="fill:${V('hl-word', '#fbe7a1')}"/>
  ${txt(63, 79, 'Krause', 13, K.ink, 700)}
  ${ink(W, '<path d="M8 62H88V86H8Z"/>')}${ink(1.7, '<path d="M15 79.4C22 78.6 30 80 36 79"/>', 'rough-s')}`);

Object.assign(PICS, { name: name38, tuete, stueck, pfand, automat, vater, rad, bremse, fuss, neu, tschuess, wiedersehen, woher, kommen, wo, herr });

// ===== 第 38 轮 · 第 4 单元重写：贴纸 12 张 + 封面 2 张（用到上一段里的 spark38） =====

// 小盒咖啡奶（底边中点 x,y；k = 大小）：奶牛斑 + 一只小咖啡杯图标。贴纸和 sl-12a 封面共用
const kmilk = (x, y, k = 1, lw = 1.7) => `<g transform="translate(${x} ${y}) scale(${k})">
  ${off('<path d="M-17 0V-38L-11 -46H17V0Z" style="fill:' + K.sky + '"/>', 1.6 / k, 1.3 / k)}
  <path d="M-17 0V-38L-11 -46H17V0Z" style="fill:${K.card}"/>
  <path d="M-17 -36C-12 -39 -6 -35 -8 -30S-15 -26 -17 -28ZM17 -44C10 -45 6 -41 8 -36S14 -31 17 -32ZM-4 -27C0 -30 5 -28 4 -24S-4 -21 -5 -24Z" style="fill:${K.ink2}"/>
  <path d="M-17 -18H17V0H-17Z" style="fill:${K.sky}"/>
  <path d="M-7 -14H5L4 -5C3.8 -3.6 -5.8 -3.6 -6 -5Z" style="fill:${K.card}"/>
  ${ink(lw / k * .7, '<path d="M-7 -14H5L4 -5C3.8 -3.6 -5.8 -3.6 -6 -5Z"/><path d="M4.8 -12C9 -12 9 -6.6 4.4 -6.6"/>', 'rough-s')}
  ${ink(lw / k, '<path d="M-17 0V-38L-11 -46H17V0Z"/><path d="M-17 -18H17"/>')}</g>`;
// 一杯加了奶的咖啡（杯口中心 x,y）：奶咖色的面上一圈白奶
const latte = (x, y, k = 1, lw = 1.7) => { const c = 'M-30 0H30L25 25C24 32 -24 32 -25 25Z', r = 'M-30 0C-30 -10 30 -10 30 0S-30 10 -30 0Z'; return `<g transform="translate(${x} ${y}) scale(${k})">
  <path d="M-38 30C-38 23 38 23 38 30S-38 38 -38 30Z" style="fill:${K.card}"/>${ink(lw / k, '<path d="M-38 30C-38 23 38 23 38 30S-38 38 -38 30Z"/>')}
  ${off(`<path d="${c}" style="fill:${K.coral}"/>`, 1.8 / k, 1.5 / k)}<path d="${c}" style="fill:${K.coral}"/>
  ${dots('M12 6C20 6 27 4 30 0L25 25C24.6 28 20 29.6 12 30Z', .18)}
  <path d="${r}" style="fill:${K.card}"/><path d="M-26 .4C-26 -6.6 26 -6.6 26 .4S-26 7.4 -26 .4Z" style="fill:${BREAD}"/>
  <path d="M-15 .6C-15 -3.6 11 -4.4 13 -.6S-7 3.6 -5 .8 4 -1 4 .2" style="fill:none;stroke:${K.card};stroke-width:2.6;stroke-linecap:round"/>
  ${ink(lw / k, `<path d="M-30 0L-25 25C-24 32 24 32 25 25L30 0"/><path d="${r}"/><path d="M29 6C42 4 42 21 26.4 21"/>`)}</g>`; };

// der Mai：一整年十二格，第五格圈起来，上面一枝铃兰（五月的花）
const mai = pic(`
  ${off('<path d="M14 14H82V86H14Z" style="fill:' + K.wash + '"/>', 2.2, 1.8)}<path d="M14 14H82V86H14Z" style="fill:${K.card}"/>
  <path d="M14 14H82V36H14Z" style="fill:${K.mint}"/>
  <path d="M27 55H48V69H27Z" style="fill:none"/><path d="M15.4 54H30.6V69.4H15.4Z" style="fill:${V('hl-word', '#fbe7a1')}"/>
  ${[...Array(12)].map((_, i) => txt(23 + i % 4 * 16.6, 49.6 + Math.floor(i / 4) * 15.4, i + 1, i === 4 ? 13 : 9.5, i === 4 ? K.ink : K.ink2, i === 4 ? 750 : 550)).join('')}
  <g style="fill:${K.card}">${[[42, 27.6], [51, 28.4], [60, 27.6]].map(([x, y]) => `<path d="M${x - 3.4} ${y + 3}C${x - 3.4} ${y - 4} ${x + 3.4} ${y - 4} ${x + 3.4} ${y + 3}Z"/>`).join('')}</g>
  ${ink(1.5, `<path d="M28 33C34 20 50 16 66 22"/><path d="M42 21V25M51 19.6V25.6M60 20.6V25"/>${[[42, 27.6], [51, 28.4], [60, 27.6]].map(([x, y]) => `<path d="M${x - 3.4} ${y + 3}C${x - 3.4} ${y - 4} ${x + 3.4} ${y - 4} ${x + 3.4} ${y + 3}Z"/>`).join('')}`, 'rough-s')}
  ${ink(W, '<path d="M14 14H82V86H14Z"/><path d="M14 36H82"/><path d="M32 8V19M64 8V19"/>')}
  <path d="M23 53C14 53 13 70 23 70.6S33.6 54 21 52.6" style="fill:none;stroke:${RED};stroke-width:2.4;stroke-linecap:round" filter="url(#rough-s)"/>`);

// spülen：水龙头、盘子、海绵、泡泡
const SPNG = 'M50 62L78 54L82 68L54 76Z';
const spuelen = pic(`
  <path d="M35 28H43V50H35Z" style="fill:${K.sky}"/>
  ${off(`<path d="M10 14H34C42 14 45 18 45 28H33C33 25 32 25 30 25H10Z" style="fill:${K.wash}"/>`, 1.4, 1.2)}<path d="M10 14H34C42 14 45 18 45 28H33C33 25 32 25 30 25H10Z" style="fill:${K.card}"/>
  ${ink(W, '<path d="M10 14H34C42 14 45 18 45 28H33C33 25 32 25 30 25H10Z"/><path d="M22 14V8M16 8H28"/>')}
  ${off('<circle cx="45" cy="62" r="25" style="fill:' + K.sky + '"/>')}<circle cx="45" cy="62" r="25" style="fill:${K.card}"/>
  ${ink(W, '<circle cx="45" cy="62" r="25"/>')}${ink(1.5, '<circle cx="45" cy="62" r="16"/>', 'rough-s')}
  <path d="M36 28H42.6L43.4 42C41 45 37 45 35 42Z" style="fill:${K.sky}"/>
  ${off(`<path d="${SPNG}" style="fill:${K.ochre}"/>`, 1.4, 1.2)}<path d="${SPNG}" style="fill:${K.ochre}"/><path d="M50 62L78 54L79.4 59L51.4 67Z" style="fill:${K.mint}"/>
  ${ink(1.9, `<path d="${SPNG}"/><path d="M51.4 67L79.4 59"/>`)}
  <g style="fill:${K.card}"><circle cx="50" cy="80" r="6"/><circle cx="60" cy="82" r="4.4"/><circle cx="69" cy="42" r="6.4"/><circle cx="80" cy="34" r="4"/><circle cx="78" cy="79" r="5"/></g>
  ${ink(1.6, '<circle cx="50" cy="80" r="6"/><circle cx="60" cy="82" r="4.4"/><circle cx="69" cy="42" r="6.4"/><circle cx="80" cy="34" r="4"/><circle cx="78" cy="79" r="5"/><path d="M66 40C67 38.6 68 38.2 69 38.2"/>', 'rough-s')}`);

// das Viertel：和 halb 同一只钟，只涂四分之一，换成珊瑚色
const viertel = pic(clock(48, 50, 33, W, 8, 15, `<path d="M48 50V22A28 28 0 0 1 76 50Z" style="fill:${K.coral};opacity:.75"/>`));

// das Handy：手里拿着的手机，一屏小图标（anrufen 那只是来电）
const handy = pic(`<g transform="rotate(7 48 48)">
  ${off(`<path d="${PHONE12}" style="fill:${K.coral}"/>`, 2.4, 2)}<path d="${PHONE12}" style="fill:${K.ink2}"/>
  <path d="M30 18H66V76H30Z" style="fill:${K.wash}"/>
  ${txt(48, 36, '7:45', 14, K.ink, 700)}
  ${[K.coral, K.ochre, K.mint, K.mint, K.sky, K.coral].map((c, i) => `<rect x="${34 + i % 3 * 10.4}" y="${46 + Math.floor(i / 3) * 12}" width="7.4" height="7.4" rx="2" style="fill:${c}"/>`).join('')}
  ${ink(1.3, [0, 1, 2, 3, 4, 5].map(i => `<rect x="${34 + i % 3 * 10.4}" y="${46 + Math.floor(i / 3) * 12}" width="7.4" height="7.4" rx="2"/>`).join(''), 'rough-s')}
  ${ink(W, `<path d="${PHONE12}"/>`)}${hi('M44 14H52')}</g>`);

// die Minute：放大镜照着钟边上的小格，一格就是一分钟
const minute = pic(`${clock(40, 40, 29, W, 10, 10)}
  ${ink(2.4, '<path d="M78 80L87 89"/>')}
  ${off('<circle cx="66" cy="68" r="19" style="fill:' + K.sky + '"/>', 1.6, 1.3)}<circle cx="66" cy="68" r="19" style="fill:${K.card}"/>
  <path d="M61.6 51.6C64.4 51 67.6 51 70.4 51.6L69.6 64H62.4Z" style="fill:${K.coral}"/>
  ${ink(1.8, '<path d="M61.8 52L62.6 64M70.2 52L69.4 64M54.4 56.4L55.6 65M77.6 56.4L76.4 65"/>', 'rough-s')}
  ${txt(66, 82, '1', 16, K.ink, 700)}
  ${ink(W, '<circle cx="66" cy="68" r="19"/>')}`);

// früh：窗外还黑着，天边刚露一点太阳；钟才五点
const frueh = pic(`
  ${off('<path d="M10 10H74V68H10Z" style="fill:' + K.sky + '"/>', 2.2, 1.8)}<path d="M10 10H74V68H10Z" style="fill:${K.ink2}"/>
  <path d="M12 58C24 54 60 54 72 58V66H12Z" style="fill:${K.coral};opacity:.55"/>
  <path d="M25 66A13 13 0 0 1 51 66Z" style="fill:${K.ochre}"/>
  ${ink(1.7, '<path d="M25 66A13 13 0 0 1 51 66"/>')}<path d="M38 48V43M26.6 52.6L23 49M20 62.6L15.6 61.4" style="fill:none;stroke:${K.ochre};stroke-width:2.4;stroke-linecap:round"/>
  <g style="fill:${K.card}"><circle cx="22" cy="24" r="1.8"/><circle cx="34" cy="34" r="1.3"/><circle cx="58" cy="20" r="1.8"/><circle cx="46" cy="22" r="1.2"/><circle cx="20" cy="42" r="1.3"/></g>
  ${ink(W, '<path d="M10 10H74V68H10Z"/><path d="M5 69C30 68.4 56 69.6 79 69"/>')}
  ${ink(2, '<path d="M54 80L50 87M76 80L80 87M52 46L58 41M78 46L72 41"/>')}
  ${clock(65, 63, 19, 2, 5, 0)}`);

// das Frühstück：木板上一只溏心蛋、一个小面包、一杯咖啡
const fruehstueck = pic(`
  ${off(`<path d="M8 72H88V80H8Z" style="fill:${BREAD}"/>`, 1.6, 1.4)}<path d="M8 72H88V80H8Z" style="fill:${BREAD}"/>
  <path d="M15 42C15 32 20 25 25 25S35 32 35 42Z" style="fill:${K.card}"/>
  ${off(`<path d="M12 42H38C38 52 32 56 28 57V66H33V71H17V66H22V57C18 56 12 52 12 42Z" style="fill:${K.sky}"/>`, 1.3, 1.1)}<path d="M12 42H38C38 52 32 56 28 57V66H33V71H17V66H22V57C18 56 12 52 12 42Z" style="fill:${K.sky}"/>
  <path d="M17.6 33C21 30 29 30 32.4 33 30 27 28 25 25 25S20 27 17.6 33Z" style="fill:${K.ochre}"/>
  ${ink(1.9, '<path d="M15 42C15 32 20 25 25 25S35 32 35 42"/><path d="M17 33.6L21 31L24 33.6L28 31L33 33.6"/><path d="M12 42H38C38 52 32 56 28 57V66H33V71H17V66H22V57C18 56 12 52 12 42Z"/>')}
  ${off(`<path d="M41 71C37 60 44 54 53 54S69 60 65 71Z" style="fill:${K.ochre}"/>`, 1.2, 1)}<path d="M41 71C37 60 44 54 53 54S69 60 65 71Z" style="fill:${K.ochre}"/>
  ${ink(1.8, '<path d="M41 71C37 60 44 54 53 54S69 60 65 71"/>')}${ink(1.7, '<path d="M46 63C46.6 60.4 48 58.6 50 57.8M53.6 64C54 61 55.6 59 57.6 58.2"/>')}
  ${off(`<path d="M68 50H84L83 71H69Z" style="fill:${K.mint}"/>`, 1.2, 1)}<path d="M68 50H84L83 71H69Z" style="fill:${K.mint}"/>
  ${ink(1.8, '<path d="M68 50H84L83 71H69Z"/><path d="M84 55C90.6 55 90.6 65 83.4 65"/><path d="M73 44C71 40 75 38 73 33M80 44C78 40 82 38 80 33"/>')}
  ${ink(W, '<path d="M8 72H88V80H8Z"/>')}`);

// trinken：Lena 端起杯子喝，眼睛眯着
FOLK.lenaTrink = { ...FOLK.lena, eyes: [], extra: '<path d="M19.4 22.4C20.2 23.2 21.4 23.2 22.2 22.4M25.8 22.4C26.6 23.2 27.8 23.2 28.6 22.4"/>' };
const trinken = pic(`${bust('lenaTrink', 6, 4, 1.7, W)}
  ${arm('M70 84C76 74 72 66 63 60', [44, 40, 50, 56], K.mint, 11)}
  ${off(`<path d="M35 44H59L57 62C56.6 65 37.4 65 37 62Z" style="fill:${K.sky}"/>`, 1.2, 1)}<path d="M35 44H59L57 62C56.6 65 37.4 65 37 62Z" style="fill:${K.sky}"/>
  ${ink(1.9, '<path d="M35 44H59L57 62C56.6 65 37.4 65 37 62Z"/>')}
  <path d="M54 52C54 48 64 47.6 65 52L66 60C66 64 56 65 55 61Z" style="fill:${K.card}"/>
  ${ink(1.8, '<path d="M54 52C54 48 64 47.6 65 52L66 60C66 64 56 65 55 61Z"/><path d="M54.6 55H60M55 58.4H60.4"/>', 'rough-s')}`);

// der Milchkaffee：一大杯咖啡，奶正倒进去，面上是奶咖色
const milchkaffee = pic(`
  ${latte(44, 56, .98, W)}
  <path d="M46 30C45 40 44 48 44 57" style="fill:none;stroke:${K.ink};stroke-width:7;stroke-linecap:butt"/>
  <path d="M46 28C45 40 44 48 44 57.6" style="fill:none;stroke:${K.card};stroke-width:3.6;stroke-linecap:round"/>
  <g transform="rotate(-38 62 22)">
    ${off(`<path d="M50 10H74L77 36H47Z" style="fill:${K.sky}"/>`, 1.2, 1)}<path d="M50 10L44 8L48 20L47 36H77L74 10Z" style="fill:${K.wash}"/>
    ${ink(W, '<path d="M50 10L44 8L48 20L47 36H77L74 10Z"/><path d="M75 15C84 15 85 29 76.6 30"/>')}</g>`);

// die Kaffeemilch：小盒奶（奶牛斑、小杯子图标）+ 一颗撕开的小奶球
const kaffeemilch = pic(`
  ${kmilk(37, 80, 1.42, W)}
  ${off('<path d="M64 62H88L85 79C84.6 81 67.4 81 67 79Z" style="fill:' + K.sky + '"/>', 1.4, 1.2)}<path d="M64 62H88L85 79C84.6 81 67.4 81 67 79Z" style="fill:${K.wash}"/>
  <path d="M62 61C62 56.6 90 56.6 90 61S62 65.4 62 61Z" style="fill:${K.white}"/>
  <path d="M66 59C66 50 70 44 77 41L90 49C84 51 81 55 81 60Z" style="fill:${K.ochre}"/>
  ${ink(1.9, '<path d="M64 63L67 79C67.4 81 84.6 81 85 79L88 63"/><path d="M62 61C62 56.6 90 56.6 90 61S62 65.4 62 61Z"/><path d="M66 59C66 50 70 44 77 41L90 49C84 51 81 55 81 60"/>')}`);

// fertig：烤面包机“叮”一声弹出来，旁边一个大勾
const TOA = 'M12 50C12 45 15 43 20 43H66C71 43 74 45 74 50V80H12Z';
const slice38 = (x, y) => `${off(`<path d="M${x} ${y + 30}V${y + 11}C${x - 5} ${y + 7} ${x - 3} ${y} ${x + 4} ${y}H${x + 16}C${x + 23} ${y} ${x + 25} ${y + 7} ${x + 20} ${y + 11}V${y + 30}Z" style="fill:${BREAD}"/>`, 1.2, 1)}<path d="M${x} ${y + 30}V${y + 11}C${x - 5} ${y + 7} ${x - 3} ${y} ${x + 4} ${y}H${x + 16}C${x + 23} ${y} ${x + 25} ${y + 7} ${x + 20} ${y + 11}V${y + 30}Z" style="fill:${K.ochre}"/>${ink(1.9, `<path d="M${x} ${y + 30}V${y + 11}C${x - 5} ${y + 7} ${x - 3} ${y} ${x + 4} ${y}H${x + 16}C${x + 23} ${y} ${x + 25} ${y + 7} ${x + 20} ${y + 11}V${y + 30}"/>`)}`;
const fertig = pic(`
  ${slice38(19, 18)}${slice38(46, 14)}
  ${off(`<path d="${TOA}" style="fill:${K.sky}"/>`)}<path d="${TOA}" style="fill:${K.sky}"/>${dots('M58 43H66C71 43 74 45 74 50V80H58Z', .16)}
  ${ink(W, `<path d="${TOA}"/><path d="M18 80V85M68 80V85"/>`)}
  ${ink(1.8, '<path d="M12 22L8 17M10 32L4 31M75 12L79 7"/>')}
  ${off('<circle cx="72" cy="63" r="16" style="fill:' + K.ochre + '"/>', 1.4, 1.2)}<circle cx="72" cy="63" r="16" style="fill:${K.card}"/>
  ${ink(W, '<circle cx="72" cy="63" r="16"/>')}
  <path d="M64.6 63.6L70.4 70L80.4 55.6" style="fill:none;stroke:${RED};stroke-width:4;stroke-linecap:round;stroke-linejoin:round" filter="url(#rough-s)"/>`);

// essen：Tom 张着嘴，叉子上一口面，面前一盘
FOLK.tomIss = { ...FOLK.tom, after: `<path d="M21.4 27.4C22.6 26.8 25.4 26.8 26.6 27.4 26.6 30.4 25.4 31.4 24 31.4S21.4 30.4 21.4 27.4Z" style="fill:${K.ink2}"/>`, extra: `${TOM_GLASSES}<path d="M21 35.8 24 39 27 35.8"/>` };
const essen = pic(`${bust('tomIss', 2, -4, 1.62, W)}
  ${arm('M72 80C80 70 80 62 74 54', [50, 34, 44, 60], K.sky, 11)}
  ${ink(2.2, '<path d="M80 59L62 47"/>')}
  <circle cx="58" cy="44.6" r="5.6" style="fill:${K.ochre}"/>${ink(1.6, '<circle cx="58" cy="44.6" r="5.6"/><path d="M54 43C57 41 60.6 42 62.4 45M55 48C57 45.6 60 46 61.4 48"/>', 'rough-s')}
  <path d="M70 52C71 48.6 80 49 80.6 53L81 58C80.4 62 71.6 62 70.6 58Z" style="fill:${K.card}"/>${ink(1.8, '<path d="M70 52C71 48.6 80 49 80.6 53L81 58C80.4 62 71.6 62 70.6 58Z"/>', 'rough-s')}
  <path d="M18 74C18 62 58 62 58 74Z" style="fill:${K.ochre}"/>
  ${ink(1.7, '<path d="M18 74C18 62 58 62 58 74"/><path d="M24 72C26 66 34 66 34 72M32 70C36 64 44 66 44 72M42 70C46 65 52 68 52 72"/>', 'rough-s')}
  ${off(`<path d="M10 74H66C64 84 56 87 50 87H26C20 87 12 84 10 74Z" style="fill:${K.coral}"/>`, 1.6, 1.3)}<path d="M10 74H66C64 84 56 87 50 87H26C20 87 12 84 10 74Z" style="fill:${K.card}"/>
  ${ink(W, '<path d="M10 74H66C64 84 56 87 50 87H26C20 87 12 84 10 74Z"/>')}`);

Object.assign(PICS, { mai, spuelen, viertel, handy, minute, frueh, fruehstueck, trinken, milchkaffee, kaffeemilch, fertig, essen });

// sl-11a 看日历：墙上一本周历，星期一那格写着 Prüfung，笔用线挂在旁边；灶台上一摞没洗的盘子
const CAL11A = 'M70 48H196V188H70Z', DAYS11A = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const sl11a = svg('0 0 300 220', `
  ${off(`<path d="${CAL11A}" style="fill:${K.wash}"/>`, 2.4, 2)}<path d="${CAL11A}" style="fill:${K.card}"/>
  ${off('<path d="M70 48H196V62H70Z" style="fill:' + K.coral + '"/>', 1.4, 1.2)}
  <path d="M71 63H195V80H71Z" style="fill:${V('hl-word', '#fbe7a1')}"/>
  ${DAYS11A.map((d, i) => txt(78, 76.4 + i * 18, d, 12, i > 4 ? K.coral : K.ink, 700, 'start')).join('')}
  ${txt(106, 76.8, 'Prüfung', 14.5, K.ink, 700, 'start')}
  ${ink(1.1, `<path d="M100 62V188"/>${[1, 2, 3, 4, 5, 6].map(i => `<path d="M70 ${62 + i * 18}C110 ${61.4 + i * 18} 150 ${62.6 + i * 18} 196 ${62 + i * 18}"/>`).join('')}`, 'rough-s')}
  ${ink(1.7, `<path d="${CAL11A}"/><path d="M70 62H196"/><path d="M96 42V54M170 42V54"/>`)}
  <path d="M106 81.4C124 79.4 146 82.6 166 80.6" style="fill:none;stroke:${RED};stroke-width:2;stroke-linecap:round" filter="url(#rough-s)"/>
  ${ink(1.2, '<path d="M196 58C214 60 222 70 219 84"/>', 'rough-s')}
  <g transform="translate(219 84) rotate(12)">
    ${off(`<path d="M-4.5 0H4.5V46H-4.5Z" style="fill:${K.ochre}"/>`, 1.2, 1)}<path d="M-4.5 0H4.5V46H-4.5Z" style="fill:${K.ochre}"/><path d="M-4.5 0H4.5V7H-4.5Z" style="fill:${K.coral}"/><path d="M-4.5 46L0 58L4.5 46Z" style="fill:${K.card}"/><path d="M-1.6 54L0 58L1.6 54Z" style="fill:${K.ink}"/>
    ${ink(1.6, '<path d="M-4.5 0H4.5V46L0 58L-4.5 46Z"/><path d="M-4.5 7H4.5M-4.5 46H4.5"/>')}</g>
  ${off(`<path d="M222 178H296V185H222Z" style="fill:${K.ochre}"/>`)}
  ${dots('M270 185H292V206H270Z', .14)}
  ${[0, 1, 2, 3].map(i => `<path d="M${238 + i % 2 * 3} ${172 - i * 6.5}H${280 + i % 2 * 3}L${274 + i % 2 * 3} ${177.4 - i * 6.5}H${244 + i % 2 * 3}Z" style="fill:${[K.card, K.sky, K.card, K.mint][i]}"/>`).join('')}
  ${ink(1.5, [0, 1, 2, 3].map(i => `<path d="M${238 + i % 2 * 3} ${172 - i * 6.5}H${280 + i % 2 * 3}L${274 + i % 2 * 3} ${177.4 - i * 6.5}H${244 + i % 2 * 3}Z"/>`).join(''))}
  ${ink(1.7, '<path d="M222 178H296V185H222Z"/><path d="M227 185V206M291 185V206"/><path d="M10 206C90 205 210 206.5 292 206"/>')}
  ${lead('M46 32C44 48 52 64 66 70', 'M214 32C204 46 186 56 172 64')}`);

// sl-12a 牛奶咖啡：天没亮的厨房，桌上一杯奶咖、一小盒咖啡奶
const WIN12A = 'M96 58H182V126H96Z';
const sl12a = svg('0 0 300 220', `
  ${off(`<path d="${WIN12A}" style="fill:${K.sky}"/>`, 2, 1.6)}<path d="${WIN12A}" style="fill:${K.ink2}"/>
  <path d="M98 112C120 107 160 107 180 112V124H98Z" style="fill:${K.coral};opacity:.5"/>
  <path d="M166 70A9 9 0 1 0 174 83A7.6 7.6 0 0 1 166 70Z" style="fill:${K.ochre}"/>
  <g style="fill:${K.card}"><circle cx="108" cy="70" r="1.6"/><circle cx="124" cy="80" r="1.2"/><circle cx="130" cy="66" r="1.2"/><circle cx="112" cy="94" r="1.3"/><circle cx="152" cy="96" r="1.4"/></g>
  <path d="M137 58H141V126H137ZM96 89H182V92.6H96Z" style="fill:${K.card}"/>
  ${ink(1.7, `<path d="${WIN12A}"/><path d="M88 127C120 126.4 160 127.6 190 127"/>`)}${ink(1.2, '<path d="M137 58V126M141 58V126"/>', 'rough-s')}
  ${off(`<path d="M20 172H280V180H20Z" style="fill:${K.ochre}"/>`)}
  ${dots('M236 180H270V206H236Z', .14)}
  ${latte(82, 140, .98, 1.7)}
  ${ink(1.5, '<path d="M72 122C68 116 76 113 72 107M90 122C86 116 94 113 90 107"/>', 'rough-s')}
  ${kmilk(224, 171, 1.12, 1.7)}
  ${ink(1.7, '<path d="M20 172H280V180H20Z"/><path d="M30 180V206M270 180V206"/><path d="M10 206C90 205 210 206.5 292 206"/>')}
  ${lead('M34 34C32 66 38 100 52 128', 'M252 56C254 76 250 96 242 114')}`);

Object.assign(SCENES, {
  'sl-11a': { svg: sl11a, labels: [{ de: 'der Montag', art: 'der', x: 0.02, y: 0.02 }, { de: 'die Prüfung', art: 'die', x: 0.58, y: 0.02 }] },
  'sl-12a': { svg: sl12a, labels: [{ de: 'der Milchkaffee', art: 'der', x: 0.02, y: 0.02 }, { de: 'die Kaffeemilch', art: 'die', x: 0.49, y: 0.13 }] },
});

// ===== 第 40 轮 · 第 5 单元：贴纸 12 张 + 封面 2 张（只用前面已有的常量，不引新颜色） =====

// gern：Lin 眯着眼笑，抱着一颗大大的心
FOLK.linGern = { ...FOLK.linSh, extra: '<path d="M19.6 24.6C20.4 23.4 21.6 23.4 22.4 24.6M25.6 24.6C26.4 23.4 27.6 23.4 28.4 24.6"/><path d="M21.4 27.6C23 29.4 25 29.4 26.6 27.6"/>' };
const HEART40 = 'M48 87C37 80 30 74 30 66.6A9 9 0 0 1 48 63A9 9 0 0 1 66 66.6C66 74 59 80 48 87Z';
const gern = pic(`${bust('linGern', 5.8, -4, 1.76, W)}
  <path d="M19 78H77V88H19Z" style="fill:${K.ochre}"/>${ink(W, '<path d="M19 80C18.6 83 18.6 86 18.8 88M77 80C77.4 83 77.4 86 77.2 88"/>')}
  ${off(`<path d="${HEART40}" style="fill:${K.ink2};opacity:.25"/>`, 1.6, 1.3)}<path d="${HEART40}" style="fill:${K.coral}"/>${dots('M66 66.6C66 74 59 80 48 87C54 79 59 72 60 58.6C64 60 66 63 66 66.6Z', .18)}
  ${ink(W, `<path d="${HEART40}"/>`)}${hi('M34.6 65.6C35 63 37 61.6 39 61.6')}
  <path d="M27 77C27 72.6 34 71 37 74L40 78C41 82 36 84 33 83L27 82ZM69 77C69 72.6 62 71 59 74L56 78C55 82 60 84 63 83L69 82Z" style="fill:${K.card}"/>
  ${ink(1.9, '<path d="M27 77C27 72.6 34 71 37 74L40 78C41 82 36 84 33 83L27 82M69 77C69 72.6 62 71 59 74L56 78C55 82 60 84 63 83L69 82"/><path d="M27 73.6V85.6M69 73.6V85.6"/>', 'rough-s')}`);

// 值日表的一行图标（中心 x,y）：锅、扫帚、盘子。贴纸 plan 和 sl-14 封面共用
const duty40 = [
  (x, y, w) => `<path d="M${x - 8} ${y - 3}H${x + 8}V${y + 4}C${x + 8} ${y + 7} ${x + 6} ${y + 8} ${x + 4} ${y + 8}H${x - 4}C${x - 6} ${y + 8} ${x - 8} ${y + 7} ${x - 8} ${y + 4}Z" style="fill:${K.sky}"/>${ink(w, `<path d="M${x - 8} ${y - 3}H${x + 8}V${y + 4}C${x + 8} ${y + 7} ${x + 6} ${y + 8} ${x + 4} ${y + 8}H${x - 4}C${x - 6} ${y + 8} ${x - 8} ${y + 7} ${x - 8} ${y + 4}Z"/><path d="M${x - 11.4} ${y}H${x - 8}M${x + 8} ${y}H${x + 11.4}M${x - 3} ${y - 6.4}V${y - 10}M${x + 3} ${y - 6.4}V${y - 10}"/>`, 'rough-s')}`,
  (x, y, w) => `<path d="M${x - 4} ${y + 1}H${x + 4}L${x + 8} ${y + 10}H${x - 8}Z" style="fill:${K.ochre}"/>${ink(w, `<path d="M${x - 4} ${y + 1}H${x + 4}L${x + 8} ${y + 10}H${x - 8}Z"/><path d="M${x} ${y + 1}L${x + .6} ${y - 11}M${x - 2} ${y + 5}L${x - 3} ${y + 9.6}M${x + 2} ${y + 5}L${x + 3} ${y + 9.6}"/>`, 'rough-s')}`,
  (x, y, w) => `<circle cx="${x - 1}" cy="${y + 1}" r="8.6" style="fill:${K.mint}"/>${ink(w, `<circle cx="${x - 1}" cy="${y + 1}" r="8.6"/><circle cx="${x - 1}" cy="${y + 1}" r="4.6"/><circle cx="${x + 9}" cy="${y - 7}" r="2.4"/><circle cx="${x + 10.4}" cy="${y + 1}" r="1.4"/>`, 'rough-s')}`,
];
// der Plan：值日表，谁做什么——Tom 做饭、Lena 收拾、Lin 洗碗
const plan = pic(`<g transform="rotate(-3 48 48)">
  ${off(`<path d="M14 11H82V88H14Z" style="fill:${K.sky}"/>`)}<path d="M14 11H82V88H14Z" style="fill:${K.card}"/>
  <path d="M14 11H47V88H14Z" style="fill:${K.wash}"/>
  ${['tom', 'lena', 'lin'].map((n, i) => bust(n, 18.6, 12.4 + i * 25, .5, 1.25)).join('')}
  ${duty40.map((d, i) => d(64, 24 + i * 25.4, 1.5)).join('')}
  ${ink(1.4, '<path d="M14 36.6C36 36.2 60 37 82 36.6M14 62.4C36 62 60 62.8 82 62.4M47 11C46.6 36 47.4 62 47 88"/>', 'rough-s')}
  ${ink(W, '<path d="M14 11H82V88H14Z"/>')}
  <path d="M36 5.6H60V15H36Z" style="fill:${K.ochre};opacity:.9"/></g>`);

// die Schere：张开的剪刀，珊瑚色手柄
const BL40 = 'M42.6 53L57.4 9C64.6 20 64.4 34 53.4 57Z', BR40 = 'M53.4 53L38.6 9C31.4 20 31.6 34 42.6 57Z';
const grip40 = 'M46 52L38 62.6A13 13 0 1 0 45.6 73.4L51.6 57Z', gripR40 = 'M50 52L58 62.6A13 13 0 1 1 50.4 73.4L44.4 57Z';
const schere = pic(`
  ${off(`<path d="${BL40}" style="fill:${K.sky}"/><path d="${BR40}" style="fill:${K.sky}"/>`, 1.6, 1.3)}
  <path d="${BL40}" style="fill:${K.wash}"/>${ink(W, `<path d="${BL40}"/>`)}
  ${off(`<path d="${grip40}" style="fill:${K.coral}"/>`, 1.4, 1.2)}<path d="${grip40}" style="fill:${K.coral}"/><circle cx="33" cy="74.4" r="6.6" style="fill:${K.white}"/>${ink(W, `<path d="${grip40}"/><circle cx="33" cy="74.4" r="6.6"/>`)}
  <path d="${BR40}" style="fill:${K.wash}"/>${ink(W, `<path d="${BR40}"/>`)}
  ${off(`<path d="${gripR40}" style="fill:${K.coral}"/>`, 1.4, 1.2)}<path d="${gripR40}" style="fill:${K.coral}"/><circle cx="63" cy="74.4" r="6.6" style="fill:${K.white}"/>${ink(W, `<path d="${gripR40}"/><circle cx="63" cy="74.4" r="6.6"/>`)}
  <circle cx="48" cy="52" r="2.6" style="fill:${K.ink}"/>`);

// der Stein：一块有棱有角的灰石头，旁边一颗小的
const ST40 = 'M10 70L15 47L33 26L56 20L78 38L86 64L79 80H20Z';
const stein = pic(`
  ${off(`<path d="${ST40}" style="fill:${K.sky}"/>`)}<path d="${ST40}" style="fill:${K_HAIR}"/>
  <path d="M33 26L56 20L78 38L55 45L38 41Z" style="fill:${K.card};opacity:.75"/><path d="M55 45L78 38L86 64L79 80H52Z" style="fill:${K_MOUS}"/>${dots('M55 45L78 38L86 64L79 80H52Z', .22)}
  ${ink(W, `<path d="${ST40}"/>`)}${ink(1.7, '<path d="M33 26L38 41L55 45L78 38M38 41L15 47M38 41L29 62L20 80M55 45L52 80"/><path d="M64 56L69 61L67 68M42 56L45 61"/>', 'rough-s')}
  <path d="M4 82L8 74L18 73L24 82L20 87H8Z" style="fill:${K_HAIR}"/>${ink(1.9, '<path d="M4 82L8 74L18 73L24 82L20 87H8Z"/>')}`);

// das Papier：一沓白纸，最上面一张翘着角；旁边一个纸团
const papier = pic(`
  <g transform="rotate(9 50 44)">${off(`<path d="M24 12H76V78H24Z" style="fill:${K.sky}"/>`, 1.6, 1.4)}<path d="M24 12H76V78H24Z" style="fill:${K.wash}"/>${ink(W, '<path d="M24 12H76V78H24Z"/>')}</g>
  <g transform="rotate(-4 48 44)"><path d="M22 10H74V62L60 77H22Z" style="fill:${K.card}"/>
    <path d="M74 62C68 60 63 60 59 61C61 66 61 72 60 77Z" style="fill:${K.sky}"/>
    ${ink(W, '<path d="M22 10H74V62L60 77H22Z"/>')}${ink(1.9, '<path d="M74 62C68 60 63 60 59 61C61 66 61 72 60 77"/>')}</g>
  ${off('<path d="M7 75L11 68L10 62L18 61L23 56L29 60L36 61L36 68L41 74L36 80L35 86L27 85L20 89L16 84L9 83Z" style="fill:' + K.sky + '"/>', 1.4, 1.2)}<path d="M7 75L11 68L10 62L18 61L23 56L29 60L36 61L36 68L41 74L36 80L35 86L27 85L20 89L16 84L9 83Z" style="fill:${K.card}"/>
  ${ink(2, '<path d="M7 75L11 68L10 62L18 61L23 56L29 60L36 61L36 68L41 74L36 80L35 86L27 85L20 89L16 84L9 83Z"/>')}${ink(1.4, '<path d="M18 61L21 69L15 73M23 56L27 65L36 68M21 69L28 73L25 79M28 73L35 76M16 84L19 78L12 77M27 85L29 80"/>', 'rough-s')}`);

// hören：一只大耳朵，声波传进来
const EAR40 = 'M42 45C39 24 50 10 64 11C82 12 89 30 83 46C79 57 72 59 70 70C68 82 58 88 50 84C43 80 42 73 44 66C46 60 43 54 42 45Z';
const hoeren = pic(`
  ${off(`<path d="${EAR40}" style="fill:${K.coral}"/>`)}<path d="${EAR40}" style="fill:${K.card}"/>
  <path d="M53 42C52 48 57 50 56 57C55 63 60 65 63 60C65 54 71 50 73 43C70 36 58 34 53 42Z" style="fill:${K.coral};opacity:.55"/>
  ${ink(W, `<path d="${EAR40}"/>`)}${ink(2, '<path d="M51 36C51 26 57 20 64 21C73 22 77 32 73 43C71 50 65 54 63 60C61 66 55 64 56 57C57 50 52 49 53 42C57 35 65 36 67 41"/>')}
  ${off('<path d="M31 34C27 41 27 51 31 58M21 28C14 39 14 53 21 64M11 22C2 37 2 55 11 70" style="fill:none;stroke:' + K.sky + ';stroke-width:3.4;stroke-linecap:round"/>', 1.2, 1)}
  ${ink(W, '<path d="M31 34C27 41 27 51 31 58M21 28C14 39 14 53 21 64M11 22C2 37 2 55 11 70"/>')}`);

// die Musik：音符从五线谱上跳起来
const musik = pic(`
  <g style="fill:none;stroke:${K.sky};stroke-width:2.4;stroke-linecap:round">${[0, 1, 2, 3].map(i => `<path d="M6 ${46 + i * 10}C24 ${36 + i * 10} 44 ${58 + i * 10} 64 ${46 + i * 10}S84 ${42 + i * 10} 91 ${44 + i * 10}"/>`).join('')}</g>
  ${off(`<path d="M30 22L70 12V25L30 35Z" style="fill:${K.coral}"/>`, 1.6, 1.3)}<path d="M30 22L70 12V25L30 35Z" style="fill:${K.coral}"/>
  <g style="fill:${K.ink2}"><ellipse cx="22.6" cy="73" rx="10" ry="7.6" transform="rotate(-20 22.6 73)"/><ellipse cx="62.6" cy="63" rx="10" ry="7.6" transform="rotate(-20 62.6 63)"/></g>
  ${ink(3, '<path d="M31.4 71V22L71.4 12V61"/>')}${ink(W, '<path d="M30 22L70 12V25L30 35Z"/><ellipse cx="22.6" cy="73" rx="10" ry="7.6" transform="rotate(-20 22.6 73)"/><ellipse cx="62.6" cy="63" rx="10" ry="7.6" transform="rotate(-20 62.6 63)"/>')}
  <ellipse cx="75" cy="82" rx="5.4" ry="4.2" transform="rotate(-20 75 82)" style="fill:${K.ochre}"/>${ink(2, '<ellipse cx="75" cy="82" rx="5.4" ry="4.2" transform="rotate(-20 75 82)"/><path d="M80 80V63C82 67 86 67 85.4 72"/>')}`);

// 银幕（左上角 x,y，宽 w 高 h）：夜空里一枚火箭。贴纸 kino 和 sl-15 封面共用
const screen40 = (x, y, w, h, lw) => { const k = h / 50; return `<path d="M${x} ${y}H${x + w}V${y + h}H${x}Z" style="fill:${K.sky}"/>
  <g transform="translate(${x + w / 2} ${y + h * .46}) scale(${k})"><g style="fill:${K.card}"><circle cx="-19" cy="-12" r="1.6"/><circle cx="-14" cy="8" r="1.3"/><circle cx="19" cy="10" r="1.5"/><circle cx="5" cy="-17" r="1.2"/></g>
    <circle cx="19" cy="-10" r="5.6" style="fill:${K.ochre}"/>
    <g transform="rotate(32)"><path d="M-4 11L0 21L4 11Z" style="fill:${K.ochre}"/><path d="M-6 3L-11.6 12H-5ZM6 3L11.6 12H5Z" style="fill:${K.coral}"/><path d="M0 -17C7.6 -10 7.6 3 5 11H-5C-7.6 3 -7.6 -10 0 -17Z" style="fill:${K.card}"/>
      ${ink(lw / k, '<path d="M-6 3L-11.6 12H-5M6 3L11.6 12H5M0 -17C7.6 -10 7.6 3 5 11H-5C-7.6 3 -7.6 -10 0 -17Z"/><circle cx="0" cy="-4" r="2.6"/>', 'rough-s')}</g></g>`; };
// 坐在椅子上的后脑勺（椅背顶边中点 x,y）：0 Tom、1 Lena、2 Lin
const back40 = (who, x, y, k, lw) => { const h = [`<path d="M-9 4C-11 -8 -6 -14 0 -14S11 -8 9 4Z"/>`, `<circle cx="0" cy="-17" r="4.6"/><path d="M-9 4C-11 -8 -6 -14 0 -14S11 -8 9 4Z"/>`, `<path d="M-10.6 5C-12 -8 -7 -14 0 -14S12 -8 10.6 5Z"/>`][who], s = '<path d="M-14 22V6C-14 2 -12 0 -8 0H8C12 0 14 2 14 6V22Z"/>'; return `<g transform="translate(${x} ${y}) scale(${k})"><g style="fill:${[K.coral, K.ochre, K.ink2][who]}">${h}</g>${ink(lw / k, h)}<g style="fill:${RED}">${s}</g>${ink(lw / k, s)}</g>`; };
// das Kino：放映厅——幕布、银幕、一排观众的后脑勺
const kino = pic(`
  ${off(`<path d="M8 10H88V86H8Z" style="fill:${K.ochre}"/>`)}<path d="M8 10H88V86H8Z" style="fill:${K.ink2}"/>
  ${screen40(18, 15, 60, 44, 1.6)}${ink(1.8, '<path d="M18 15H78V59H18Z"/>')}
  <path d="M8 10H21C22 30 19 48 14 62H8ZM88 10H75C74 30 77 48 82 62H88Z" style="fill:${K.coral}"/>
  ${ink(1.8, '<path d="M21 10C22 30 19 48 14 62H8M75 10C74 30 77 48 82 62H88"/><path d="M14.6 11C15 28 13 44 11 58M81.4 11C81 28 83 44 85 58"/>')}
  ${back40(1, 24, 72, .84, 1.8)}${back40(0, 48, 72, .84, 1.8)}${back40(2, 72, 72, .84, 1.8)}
  ${ink(W, '<path d="M8 10H88V86H8Z"/>')}`);

// gehen：Lena 迈开步子往前走
const gehen = pic(`
  ${arm('M39 60C38 68 34 73 29 79', [10, 50, 44, 42], K.ink2, 10.5)}
  ${arm('M45 60C48 68 51 74 53 81', [30, 50, 40, 42], K.ink2, 10.5)}
  <path d="M51 80C58 79 65 83 66 88H47C46 85 48 81 51 80Z" style="fill:${K.coral}"/><path d="M32 78L26 89L19 86C18 82 21 77 25 74Z" style="fill:${K.coral}"/>
  ${ink(2, '<path d="M51 80C58 79 65 83 66 88H47C46 85 48 81 51 80Z"/><path d="M32 78L26 89L19 86C18 82 21 77 25 74Z"/>')}
  ${arm('M28 46C24 52 21 56 19 61', [6, 34, 34, 38], K.mint, 9)}<circle cx="18.4" cy="63" r="3.8" style="fill:${K.card}"/>${ink(1.8, '<circle cx="18.4" cy="63" r="3.8"/>', 'rough-s')}
  ${bust('lena', 17, 0, .96, 2)}
  <path d="M25 45C26 52 26 58 25 64H56C55 58 55 52 55.6 45Z" style="fill:${K.mint}"/>${ink(2, '<path d="M24.6 45C26 52 26 58 25 64H56C55 58 55 52 55.8 45"/>')}
  ${arm('M50 45C52 52 55 56 60 60', [38, 32, 36, 40], K.mint, 9)}<circle cx="62" cy="61.4" r="3.8" style="fill:${K.card}"/>${ink(1.8, '<circle cx="62" cy="61.4" r="3.8"/>', 'rough-s')}
  <path d="M66 32H85M77.6 24L86 32L77.6 40" style="fill:none;stroke:${K.coral};stroke-width:4.4;stroke-linecap:round;stroke-linejoin:round"/>`);

// 电影票（中心 x,y）：小放映机、20:00、座位号。贴纸 karte 和 sl-15 封面共用
const TICK40 = 'M-40 -21H40V-6A6 6 0 0 0 40 6V21H-40V6A6 6 0 0 0 -40 -6Z';
const ticket40 = (x, y, k, rot, lw, seat = 7, c = K.ochre) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${k})">
  ${off(`<path d="${TICK40}" style="fill:${K.sky}"/>`, 2 / k, 1.6 / k)}<path d="${TICK40}" style="fill:${c}"/>
  <path d="M-32 -15H14V15H-32Z" style="fill:${K.card}"/>
  <path d="M-27 -2H-10V10H-27ZM-10 2L-4 -1V9L-10 6Z" style="fill:${K.ink2}"/><circle cx="-23.4" cy="-6.4" r="4" style="fill:${K.ink2}"/><circle cx="-14.4" cy="-7" r="4.6" style="fill:${K.ink2}"/><circle cx="-23.4" cy="-6.4" r="1.3" style="fill:${K.card}"/><circle cx="-14.4" cy="-7" r="1.6" style="fill:${K.card}"/>
  <path d="M0 -6H9M0 0H9M0 6H9" style="fill:none;stroke:${K.ink2};stroke-width:2;stroke-linecap:round"/>
  ${txt(26.4, 5.4, seat, 15, K.ink, 700)}
  ${ink(lw / k * .8, '<path d="M-32 -15H14V15H-32Z"/>', 'rough-s')}<path d="M18.4 -18V18" style="fill:none;stroke:${K.ink};stroke-width:${lw / k * .8};stroke-dasharray:2.4 3.4;stroke-linecap:round"/>
  ${ink(lw / k, `<path d="${TICK40}"/>`)}</g>`;
// die Karte（电影票）
const karte = pic(ticket40(48, 48, 1, -14, W));

// der Film：场记板 + 一条胶片
const STRIP40 = 'M58 6H86V90H58Z';
const film = pic(`
  <g transform="rotate(7 72 48)">${off(`<path d="${STRIP40}" style="fill:${K.sky}"/>`, 1.6, 1.3)}<path d="${STRIP40}" style="fill:${K.ink2}"/>
    ${[12, 36, 60].map((y, i) => `<rect x="64" y="${y}" width="16" height="19" rx="1.5" style="fill:${[K.sky, K.mint, K.ochre][i]}"/>`).join('')}
    <g style="fill:${K.card}">${[...Array(9)].map((_, i) => `<rect x="59.8" y="${9.6 + i * 8.9}" width="2.6" height="4" rx=".6"/><rect x="81.6" y="${9.6 + i * 8.9}" width="2.6" height="4" rx=".6"/>`).join('')}</g>${ink(W, `<path d="${STRIP40}"/>`)}</g>
  ${off(`<path d="M8 42H68V84H8Z" style="fill:${K.coral}"/>`)}<path d="M8 42H68V84H8Z" style="fill:${K.ink2}"/>
  <path d="M31 53L48 63.4L31 74Z" style="fill:${K.card}"/>
  <g transform="rotate(-15 10 40)"><path d="M8 28H68V40H8Z" style="fill:${K.card}"/><path d="M16 28H26L20 40H10ZM36 28H46L40 40H30ZM56 28H66L60 40H50Z" style="fill:${K.ink2}"/>${ink(W, '<path d="M8 28H68V40H8Z"/>')}</g>
  ${ink(W, '<path d="M8 42H68V84H8Z"/>')}`);

// pünktlich：说好 8:00，钟正好八点，Lena 已经站在这儿了
const puenktlich = pic(`
  ${clock(29, 34, 22, 2.1, 8, 0)}
  ${bust('lena', 32, 33, 1.13, 2)}
  <path d="M58 9H92V29H58Z" style="fill:${K.card}"/>${off('<path d="M58 9H92V29H58Z" style="fill:none"/>')}
  ${txt(75, 24, '8:00', 14, K.ink, 700)}${ink(2, '<path d="M58 9H92V29H58Z"/>')}
  <path d="M78 42L83 48L92 34" style="fill:none;stroke:${RED};stroke-width:4;stroke-linecap:round;stroke-linejoin:round" filter="url(#rough-s)"/>`);

Object.assign(PICS, { gern, plan, schere, stein, papier, hoeren, musik, kino, gehen, karte, film, puenktlich });

// 一摞碟子（最下面一只的底边中点 x,y，n 只，半宽 r）/ 一只碗 / 一只杯子
const plates40 = (x, y, n, r = 26, cs = [K.card, K.sky, K.card, K.mint]) => [...Array(n)].map((_, i) => { const X = x + [0, 2.4, -1.6, 1.2][i % 4], Y = y - i * 6.4, d = `M${X - r} ${Y - 5.6}H${X + r}L${X + r - 7} ${Y}H${X - r + 7}Z`; return `<path d="${d}" style="fill:${cs[i % 4]}"/>${ink(1.5, `<path d="${d}"/>`)}`; }).join('');
const bowl40 = (x, y, r, c, rot = 0) => { const d = `M${-r} ${-r * .8}H${r}C${r * .9} ${-r * .1} ${r * .5} 0 ${r * .4} 0H${-r * .4}C${-r * .5} 0 ${-r * .9} ${-r * .1} ${-r} ${-r * .8}Z`; return `<g transform="translate(${x} ${y}) rotate(${rot})">${off(`<path d="${d}" style="fill:${c}"/>`, 1.2, 1)}<path d="${d}" style="fill:${c}"/>${ink(1.6, `<path d="${d}"/>`)}</g>`; };
const cup40 = (x, y, c, rot = 0) => `<g transform="translate(${x} ${y}) rotate(${rot})"><path d="M-9 -18H9L8 0H-8Z" style="fill:${c}"/>${ink(1.6, '<path d="M-9 -18H9L8 0H-8Z"/><path d="M9 -14C16 -14 16 -4 8.4 -4"/>')}</g>`;
// sl-14 谁洗碗：水池里的碗堆成山，最上面一只杯子歪着；墙上贴着值日表
const POT40 = 'M-23 -28H23V-4C23 -1 21 0 18 0H-18C-21 0 -23 -1 -23 -4Z', SINK40 = 'M104 150H254V180C254 186 250 188 246 188H112C107 188 104 185 104 180Z';
const sl14 = svg('0 0 300 220', `
  <g transform="rotate(-2 52 96)">${off(`<path d="M22 58H82V130H22Z" style="fill:${K.sky}"/>`)}<path d="M22 58H82V130H22Z" style="fill:${K.card}"/><path d="M22 58H51V130H22Z" style="fill:${K.wash}"/>
    ${['tom', 'lena', 'lin'].map((n, i) => bust(n, 25.4, 59.6 + i * 23.6, .46, 1.1)).join('')}${duty40.map((d, i) => d(66, 70 + i * 24, 1.2)).join('')}
    ${ink(1.1, '<path d="M22 82C42 81.6 62 82.4 82 82M22 106C42 105.6 62 106.4 82 106M51 58C50.6 82 51.4 106 51 130"/>', 'rough-s')}${ink(1.7, '<path d="M22 58H82V130H22Z"/>')}
    <path d="M40 53H64V62H40Z" style="fill:${K.ochre};opacity:.9"/></g>
  ${ink(8, '<path d="M270 148V92C270 76 246 76 246 92V98"/>')}<path d="M270 148V92C270 76 246 76 246 92V97" style="fill:none;stroke:${K.wash};stroke-width:4.8"/>
  ${ink(1.7, '<path d="M262 134H278M278 126V140"/>')}
  ${ink(1.6, '<path d="M196 104L212 64M208 104L229 80M225.4 76.4L232.6 83.4M225.4 76.4L230 71M229 80L234.4 74.6M232.6 83.4L238 78"/>')}<ellipse cx="214" cy="60" rx="5" ry="7.6" transform="rotate(24 214 60)" style="fill:${K.wash}"/>${ink(1.6, '<ellipse cx="214" cy="60" rx="5" ry="7.6" transform="rotate(24 214 60)"/>')}
  ${plates40(138, 152, 6, 27)}
  <g transform="translate(192 132)">${off(`<path d="${POT40}" style="fill:${K.coral}"/>`)}<path d="${POT40}" style="fill:${K.coral}"/>${dots('M8 -28H23V-4C23 -1 21 0 18 0H8Z', .18)}${ink(1.7, `<path d="${POT40}"/><path d="M-23 -20H-30M23 -20H30"/>`)}</g>
  ${bowl40(182, 154, 25, K.sky)}${bowl40(228, 154, 22, K.ochre)}${bowl40(229, 142, 20, K.card, 6)}
  ${bowl40(136, 114, 23, K.mint, -5)}${plates40(168, 100, 3, 25, [K.card, K.ochre, K.card, K.sky])}
  ${cup40(130, 96, K.coral, -9)}${bowl40(166, 81, 17, K.sky, 4)}${cup40(168, 68, K.ochre, 13)}
  ${off(`<path d="M92 146H292V153H92Z" style="fill:${K.ochre}"/>`)}<path d="M10 146H292V153H10Z" style="fill:${K.ochre}"/>
  ${off(`<path d="${SINK40}" style="fill:${K.sky}"/>`)}<path d="${SINK40}" style="fill:${K.card}"/>${dots('M220 150H254V180C254 186 250 188 246 188H220Z', .14)}
  <g style="fill:${K.card}"><circle cx="118" cy="148" r="6"/><circle cx="129" cy="151" r="4.4"/><circle cx="240" cy="148" r="5.6"/><circle cx="110" cy="154" r="3.6"/></g>
  ${ink(1.7, `<path d="M104 146H10V153H104M254 146H292V153H254"/><path d="${SINK40}"/><path d="M14 153V206M288 153V206M58 153V206"/><path d="M48 176V184M68 176V184M270 172V180"/><path d="M6 206C90 205 210 206.5 296 206"/>`)}
  ${ink(1.3, '<circle cx="118" cy="148" r="6"/><circle cx="129" cy="151" r="4.4"/><circle cx="240" cy="148" r="5.6"/><circle cx="110" cy="154" r="3.6"/>', 'rough-s')}
  ${lead('M34 32C36 38 38 44 42 50', 'M286 34C294 66 292 110 284 142')}`);

// sl-15 去看电影：后面是拉开幕布的银幕，前面两张票和一桶爆米花
const corn40 = (x, y, r, c) => { const d = `M${x - r} ${y}C${x - r * 1.3} ${y - r} ${x - r * .3} ${y - r * 1.4} ${x} ${y - r * .8}C${x + r * .4} ${y - r * 1.5} ${x + r * 1.4} ${y - r * .8} ${x + r} ${y}C${x + r * 1.2} ${y + r} ${x - r * .9} ${y + r * 1.1} ${x - r} ${y}Z`; return `<path d="${d}" style="fill:${c}"/>${ink(1.4, `<path d="${d}"/>`, 'rough-s')}`; };
const PAIL40 = 'M26 128H94L86 202C85.6 205 34.4 205 34 202Z';
const sl15 = svg('0 0 300 220', `
  ${off(`<path d="M80 42H260V148H80Z" style="fill:${K.wash}"/>`)}${screen40(102, 48, 136, 90, 1.6)}
  <path d="M80 42H108C110 76 104 112 92 148H80ZM260 42H232C230 76 236 112 248 148H260Z" style="fill:${K.coral}"/>${dots('M80 42H92C94 76 92 112 86 148H80ZM248 42H260V148H254C248 112 246 76 248 42Z', .18)}
  ${ink(1.7, '<path d="M80 42H260V148H80Z"/><path d="M108 42C110 76 104 112 92 148M232 42C230 76 236 112 248 148"/><path d="M104 138H236"/>')}${ink(1.2, '<path d="M94 43C95 76 92 110 86 146M246 43C245 76 248 110 254 146"/>', 'rough-s')}
  ${ticket40(222, 148, 1.12, 9, 1.7, 8, K.mint)}${ticket40(188, 172, 1.12, -9, 1.7, 7)}
  ${[[36, 122, 8], [52, 120, 9], [69, 121, 8], [84, 122, 8], [44, 108, 8], [61, 106, 9], [77, 110, 8], [55, 95, 7.6], [68, 94, 7]].map(([x, y, r], i) => corn40(x, y, r, i % 3 === 1 ? K.ochre : K.card)).join('')}
  ${off(`<path d="${PAIL40}" style="fill:${K.sky}"/>`)}<path d="${PAIL40}" style="fill:${K.card}"/>
  <path d="M26 128H38L43 204H35ZM51 128H64L64 204.4H54ZM78 128H94L86 203L75 204Z" style="fill:${RED}"/>
  ${ink(1.7, `<path d="${PAIL40}"/>`)}${corn40(16, 200, 7, K.card)}${corn40(107, 199, 7, K.ochre)}
  ${ink(1.7, '<path d="M8 206C90 205 210 206.5 292 206"/>')}
  ${lead('M84 32C92 40 102 50 112 58', 'M280 34C290 66 288 106 268 132')}`);

Object.assign(SCENES, {
  'sl-14': { svg: sl14, labels: [{ de: 'der Plan', art: 'der', x: 0.02, y: 0.02 }, { de: 'die Küche', art: 'die', x: 0.62, y: 0.02 }] },
  'sl-15': { svg: sl15, labels: [{ de: 'das Kino', art: 'das', x: 0.02, y: 0.02 }, { de: 'die Karte', art: 'die', x: 0.62, y: 0.02 }] },
});

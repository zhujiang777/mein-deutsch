// 手帐（设计第 35 轮，原型 lab/ds-explore/round35）：常错 + A1 地图 → 一个单元一页网 → 一条 / 一课；语法、单词、发音、文化四个目录。
// 页面只在这里画；点和线、常错怎么算在 graph.js；练习和一课的五个环节走 app.js 的 run()，这里只排步骤。
import { STORY_LESSONS, rowSay } from '../../data/story-lessons.js';
import { RENDER, esc, artDe, acts, buildTbl, pointsHtml, picFor, hlClass } from './screens.js';
import { cribHtml, bindCrib, wordBack, wordActs } from './screens2.js';
import { avatar, hydrate, ico, sceneOf, picOf } from './art.js';
import { playLine, playWord, stop } from './audio.js';
import { splitMatch, reviewOptions, entry } from './flow.js';
import { calm, wait, feel, fx, buzz, bigTick, burst, fit, EASE } from './feel.js';
import { PLAN, UNITS, TOTAL, lessonOf, nodesOf, nodeOf, linked, got, learnt, weakPoint, weakPoints, weakWords, drillOf, cribs } from './graph.js';
import { clearPoint, clearWords } from './store.js';

/* 新图标：铅笔（练习）、索引卡（讲解）、ä 键（听写）。画法同 sprites.js 的按键贴纸 */
document.body.insertAdjacentHTML('afterbegin', `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<symbol id="a-pen" viewBox="0 0 40 40"><path transform="translate(1.2 1)" d="M9 31l2.4-8.6L26 7.8l6.2 6.2L17.6 28.6Z" style="fill:var(--illus-ochre)"/><path transform="translate(1.2 1)" d="M26 7.8l3-3 6.2 6.2-3 3Z" style="fill:var(--illus-coral)"/><g style="fill:none;stroke:var(--ink);stroke-width:2;stroke-linejoin:round;stroke-linecap:round" filter="url(#rough-s)"><path d="M9 31l2.4-8.6L29 4.8 35.2 11 17.6 28.6Z"/><path d="M11.4 22.4l6.2 6.2M26 7.8l6.2 6.2"/><path d="M9 31l3-.9-2.1-2.1Z" style="fill:var(--ink)"/><path d="M22 34c4-1.5 7 1 12-1" style="stroke-width:1.6"/></g></symbol>
<symbol id="a-note" viewBox="0 0 40 40"><path transform="translate(1.4 1.2)" d="M9 5.5H31V34.5H9Z" style="fill:var(--card)"/><path d="M13 17.5H27V22.5H13Z" style="fill:var(--hl-word)"/><path transform="translate(1.2 1)" d="M9 5.5H31V11H9Z" style="fill:var(--illus-sky)"/><g style="fill:none;stroke:var(--ink);stroke-width:2;stroke-linejoin:round;stroke-linecap:round" filter="url(#rough-s)"><path d="M9 5.5H31V34.5H9Z"/><path d="M9 11h22" style="stroke-width:1.5"/><path d="M13.5 15.5h9M13.5 20.5h13M13.5 26h11M13.5 30h7" style="stroke-width:1.7"/></g></symbol>
<symbol id="a-keys" viewBox="0 0 40 40"><path transform="translate(1.4 1.4)" d="M6 9H34V31H6Z" style="fill:var(--illus-mint)"/><g style="fill:none;stroke:var(--ink);stroke-width:2;stroke-linejoin:round;stroke-linecap:round" filter="url(#rough-s)"><path d="M6 9H34V31H6Z"/><path d="M6 26.5h28" style="stroke-width:1.4"/><path d="M24 14.5v8.2M24 18.6a4.2 4.2 0 1 0 0 .1" style="stroke-width:2"/></g><circle cx="17.8" cy="12.3" r="1.3" style="fill:var(--ink)"/><circle cx="22.2" cy="12.3" r="1.3" style="fill:var(--ink)"/></symbol></defs></svg>`);

/* ---------- 小件 ---------- */
const link = (...a) => `#/heft/${a.map(encodeURIComponent).join('/')}`;
const healed = new Set(); // 刚练好的那几条：回到网上时把红波浪线擦掉
export const did = new Set(); // 这次打开手帐做过的环节，一课那页上打勾
/** 手绘线：同一条线每次画出来都一样。 */
const rnd = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 9973; return () => ((h = (h * 9301 + 49297) % 233280) / 233280) - 0.5; };
const wob = (x1, y1, x2, y2, seed, bend = 10) => { const r = rnd(seed), dx = x2 - x1, dy = y2 - y1, k = Math.hypot(dx, dy) || 1, b = bend * (r() > 0 ? 1 : -1) + r() * 6; return `M${x1.toFixed(1)} ${y1.toFixed(1)}Q${(x1 + dx / 2 - dy / k * b).toFixed(1)} ${(y1 + dy / 2 + dx / k * b).toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`; };
/** 课的封面画。suffix：同一页放两份时，图里自带的编号要换掉，不然会互相遮。 */
const scene = (n, suffix = '') => {
  const s = sceneOf(lessonOf(n)?.id)?.svg || '';
  return suffix ? [...s.matchAll(/ id="([^"]+)"/g)].reduce((t, [, id]) => t.replaceAll(`"${id}"`, `"${id}${suffix}"`).replaceAll(`#${id})`, `#${id}${suffix})`).replaceAll(`"#${id}"`, `"#${id}${suffix}"`), s) : s;
};
// 地图上每个单元一幅画：写好的单元用自己某一课的封面，没写的先借一张贴纸（写到时换）
const UNIT_SCENE = { 1: 1, 2: 5, 3: 8, 4: 12 }, UNIT_PIC = { 5: 'zeit', 6: 'bus', 7: 'haus', 8: 'topf', 9: 'hand', 10: 'kalender', 11: 'foto', 12: 'uni' };
const unitArt = u => UNIT_SCENE[u.n] ? scene(UNIT_SCENE[u.n]) : picOf(UNIT_PIC[u.n]);
const left = (done, all) => done >= all ? `${all} 课都学了` : done ? `学了 ${done} 课，还剩 ${all - done} 课` : `${all} 课，还没学`;
const bold = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<span class="md-hl word">$1</span>');

/** 手帐页的外壳：顶上一行回去的路，中间自己滚，底部可以有按钮。 */
function leaf(app, { back = '', label = '', cls = '', body, foot = '' }) {
  app.innerHTML = `<div class="md-page hf-page hf-run p34 nb ${cls}">${back ? `<header class="nt"><a class="bk" href="${back}">${ico('arrow')}<span>${esc(label)}</span></a></header>` : ''}<div class="hf-body">${body}</div>${foot ? `<div class="hf-foot"><div class="fi">${foot}</div></div>` : ''}</div>`;
  hydrate(app);
  const page = app.firstChild, bd = page.querySelector('.hf-body'), fade = () => bd.classList.toggle('more', bd.scrollHeight - bd.scrollTop - bd.clientHeight > 6);
  bd.addEventListener('scroll', fade, { passive: true }); new ResizeObserver(fade).observe(bd); fade();
  page.addEventListener('click', e => { const b = e.target.closest('[data-say]'); if (b && page.contains(b)) playWord(b.dataset.say); });
  return { page, bd, $: s => page.querySelector(s), $$: s => [...page.querySelectorAll(s)] };
}

/* ================= 第一屏：常错 + 整个 A1 ================= */
const MAG = ['coral', 'ochre', 'mint', 'sky'];
/** 冰箱磁铁字母：和插画一个画法，颜色块和墨线错开一点。 */
const magnet = (s, i, on = true) => { const w = [...s].reduce((a, c) => a + (/[ijltf]/.test(c) ? 19 : /[mMW]/.test(c) ? 46 : /r/.test(c) ? 23 : 31), 0) + 12, c = MAG[i % 4]; return `<svg class="mg" viewBox="0 0 ${w} 62" style="width:${w * 0.8}px" aria-hidden="true"><g text-anchor="middle" style="font:700 54px var(--font-sans)">${on ? `<text x="${w / 2 + 2}" y="47" style="fill:var(--illus-${c});stroke:var(--illus-${c});stroke-width:5;stroke-linejoin:round">${s}</text>` : ''}<text x="${w / 2}" y="45" style="fill:${on ? `var(--illus-${c})` : 'none'};stroke:${on ? 'var(--ink)' : 'var(--unlit)'};stroke-width:${on ? 6 : 1.8};stroke-linejoin:round;paint-order:stroke">${s}</text></g></svg>`; };

function home(app, s) {
  const weak = weakPoints(s), words = weakWords(s), cap = words.length ? 2 : 3;
  const rows = weak.map(({ x, w }, i) => `<li ${i >= cap ? 'class="xt" hidden' : ''}><a class="wk" href="${link('p', x.id)}"><b class="wavy">${esc(x.name)}</b><small>${w.of} 题错 ${w.no} 题</small></a><a class="md-btn mini" href="${link('drill', x.id)}">练</a></li>`);
  const rest = Math.max(0, weak.length - cap);
  if (words.length) rows.splice(cap, 0, `<li><a class="wk" href="${link('i', 'wd')}"><b class="wavy">${words.length} 个词</b><small>${words.slice(0, 2).map(o => esc(entry(o.w.de).lemma)).join('、')}${words.length > 2 ? ' …' : ''}</small></a><a class="md-btn mini" href="${link('words')}">练</a></li>`);
  const nDone = Object.keys(PLAN).filter(n => learnt(s, +n)).length, next = Object.keys(PLAN).map(Number).find(n => !learnt(s, n)) ?? TOTAL, cur = PLAN[next].u;
  const cell = u => { const d = u.ls.filter(n => got(s, n)).length, cls = d === 0 ? 'pencil' : d === u.ls.length ? 'done' : 'half';
    const pips = u.ls.map(n => `<i class="${learnt(s, n) ? 'on' : ''} ${got(s, n) && nodesOf(n).some(x => weakPoint(s, x.id)) ? 'bad' : ''}"></i>`).join('');
    return `<a class="un ${cls}" href="${link('u', u.n)}" aria-label="第 ${u.n} 单元 ${esc(u.name)}，${left(u.ls.filter(n => learnt(s, n)).length, u.ls.length)}"><span class="im ${UNIT_SCENE[u.n] ? '' : 'sq'}">${unitArt(u)}${u.n === cur ? avatar('Lin', 'here') : ''}</span><b><i>${u.n}</i>${esc(u.name)}</b><span class="pips">${pips}</span></a>`; };
  const BY = { gm: '<i></i>', wd: picOf('tasse'), pr: magnet('ä', 0), tp: `<i>${picOf('bus')}</i>` };
  const pg = leaf(app, { cls: 'hm', body: `
    ${rows.length ? `<section class="note"><i class="md-tape"></i><div class="nh"><h2>常错</h2>${rest ? `<button type="button" class="md-more all"><u>还有 ${rest} 条</u></button>` : ''}</div><ul>${rows.join('')}</ul></section>` : ''}
    <section class="book"><i class="rib"></i><div class="a1"><h2>A1<small>${left(nDone, TOTAL)}</small></h2><div class="map"><svg class="way"></svg>${UNITS.map(cell).join('')}</div></div></section>
    <nav class="by">${[['gm', '语法'], ['wd', '单词'], ['pr', '发音'], ['tp', '文化']].map(([k, t]) => `<a href="${link('i', k)}"><span class="bi_ i-${k}">${BY[k]}</span>${t}</a>`).join('')}</nav>` });
  const more = pg.$('.note .all'); if (more) more.onclick = () => { pg.$$('.xt').forEach(x => { x.hidden = false; }); more.hidden = true; };
  const way = () => { const m = pg.$('.map'); if (!m?.isConnected) return; const o = m.getBoundingClientRect(), c = pg.$$('.un .im').map(e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2 - o.left, r.top + r.height / 2 - o.top]; });
    pg.$('.way').innerHTML = c.slice(1).map((b, i) => `<path class="${i + 2 <= cur ? 'on' : ''}" d="${wob(...c[i], ...b, i + 3, 7)}"/>`).join(''); };
  way(); new ResizeObserver(way).observe(pg.$('.map'));
}

/* ================= 一个单元：一页网 ================= */
const ICON = { pr: ['spk', '0 0 28 28'], wp: ['cards', '0 0 34 34'] };
function chip(s, x, { tag = 'a', num = false } = {}) {
  const on = got(s, x.n), w = weakPoint(s, x.id);
  return `<${tag} class="nd ${x.kind} ${on ? 'on' : 'no'} ${w ? 'bad' : ''} ${healed.has(x.id) ? 'heal' : ''}" data-id="${esc(x.id)}" ${tag === 'a' ? `href="${link('p', x.id)}"` : ''}>${num ? `<small>${x.n}</small>` : ''}${ICON[x.kind] ? `<svg class="ic" viewBox="${ICON[x.kind][1]}"><use href="#${ICON[x.kind][0]}"/></svg>` : ''}<span>${esc(x.name)}</span>${w ? `<em>错 ${w.no}</em>` : ''}</${tag}>`;
}
function unit(app, s, n, save) {
  const u = UNITS[n - 1]; if (!u) return home(app, s);
  const fresh = u.ls.find(k => lessonOf(k)?.id === s.fresh && got(s, k)) || null; if (fresh) { s.fresh = null; save(); }
  const mine = u.ls.map(k => ({ k, l: lessonOf(k), nd: nodesOf(k).filter(x => x.kind !== 'tp') }));
  // 一课最多接一根线：先看上一课的主语法有没有接过来，没有才放一条更早学过的
  const has = (a, b) => linked(b).from.includes(a), thread = mine.map((m, i) => !!i && !!mine[i - 1].nd[0] && !!m.nd[0] && has(mine[i - 1].nd[0].id, m.nd[0].id));
  const early = (m, i) => { const x = m.nd[0]; if (!x || thread[i] || x.kind !== 'gm') return ''; const z = linked(x.id).from.map(nodeOf).filter(y => y && y.n < m.k - 1).pop(); return z ? `<div class="edge">${chip(s, z, { num: true })}</div>` : ''; };
  const prev = UNITS[n - 2], next = UNITS[n];
  const pg = leaf(app, { back: '#/heft', label: '手帐', cls: `ut ${fresh ? 'fresh' : ''}`, body: `<div class="uh"><h1><i>${u.n}</i>${esc(u.name)}</h1><p>${left(u.ls.filter(k => learnt(s, k)).length, u.ls.length)}</p></div>
    <div class="net"><svg class="ties"></svg>
    ${mine.map((m, i) => { const { k, l, nd } = m, on = got(s, k); return `<section class="ls ${on ? 'on' : 'no'} ${i % 2 ? 'r' : ''} ${fresh === k ? 'just' : ''}" ${thread[i] ? 'data-th' : ''}><a class="ill" href="${link('l', k)}"><span class="im">${scene(k) ? `${on && fresh !== k ? '' : `<span class="pencil">${scene(k, '-p')}</span>`}${on ? `<span class="col">${scene(k)}</span>` : ''}` : `<span class="blank">${k}</span>`}</span><b><i>${l ? k : `第 ${k} 课`}</i>${l ? esc(l.title) : ''}</b></a><div class="nds">${early(m, i)}${nd.map(x => chip(s, x)).join('')}</div></section>`; }).join('')}</div>
    <nav class="pgr">${prev ? `<a href="${link('u', prev.n)}" data-dir="-1">${ico('arrow')}<span>${prev.n} ${esc(prev.name)}</span></a>` : '<span></span>'}${next ? `<a href="${link('u', next.n)}" data-dir="1"><span>${next.n} ${esc(next.name)}</span>${ico('arrow')}</a>` : ''}</nav>` });
  const net = pg.$('.net');
  const tie = () => {
    if (!net.isConnected) return; const o = net.getBoundingClientRect(), box = e => { const r = e.getBoundingClientRect(); return { l: r.left - o.left, r: r.right - o.left, t: r.top - o.top, b: r.bottom - o.top, y: r.top + r.height / 2 - o.top }; };
    const P = [], ls = pg.$$('.ls'), f = v => v.toFixed(1);
    ls.forEach((sec, i) => {
      const rev = sec.classList.contains('r'), all = [...sec.querySelectorAll('.nds>.nd')].map(box), on = sec.classList.contains('on'); if (!all.length) return;
      // 大括号：这几条都是这一课的
      const pic = box(sec.querySelector('.ill .im')), edge = rev ? Math.max(...all.map(q => q.r)) : Math.min(...all.map(q => q.l)), d = rev ? 1 : -1, x = edge + d * 9, y1 = all[0].t + 4, y2 = all.at(-1).b - 4, my = Math.min(y2 - 16, Math.max(y1 + 16, pic.y));
      if (all.length > 1) P.push(`<path class="brace ${on ? 'on' : ''}" d="M${f(x - d * 6)} ${f(y1)}Q${f(x + d)} ${f(y1)} ${f(x)} ${f(y1 + 10)}L${f(x + d * 0.8)} ${f(my - 9)}Q${f(x + d)} ${f(my - 1)} ${f(x + d * 7)} ${f(my)}Q${f(x + d)} ${f(my + 1)} ${f(x)} ${f(my + 9)}L${f(x - d * 0.6)} ${f(y2 - 10)}Q${f(x)} ${f(y2)} ${f(x - d * 6)} ${f(y2)}"/>`);
      // 蓝线：从上一课的主语法走到这一课的主语法，中间从自己这几条后面穿过去
      const at = (e, q) => e.classList.contains('r') ? q.r - 32 : q.l + 32, eg = sec.querySelector('.edge .nd'), X = at(sec, all[0]);
      if (eg) { const q = box(eg); P.push(`<path class="tie ${on ? 'on' : ''}" d="${wob(X, q.b - 4, X, all[0].t + 4, i + 2, 2)}"/>`); }
      const nx = ls[i + 1]; if (!nx?.hasAttribute('data-th')) return; const q = box(nx.querySelector('.nds>.nd')), sb = box(sec).b, X2 = at(nx, q), nt = box(nx).t;
      P.push(`<path class="tie ${nx.classList.contains('on') ? 'on' : ''}" d="M${f(X)} ${f(all[0].b - 4)}L${f(X)} ${f(sb - 6)}C${f(X)} ${f(sb + 34)} ${f(X2)} ${f(nt - 34)} ${f(X2)} ${f(nt + 6)}L${f(X2)} ${f(q.t + 4)}"/>`);
    });
    pg.$('.ties').innerHTML = P.join('');
  };
  tie(); new ResizeObserver(tie).observe(net);
  // 刚学完的那一课：铅笔稿被涂上颜色，再把几条一张张贴上去
  const just = pg.$('.ls.just');
  if (just && !calm()) (async () => {
    const c = just.querySelector('.col'), nd = [...just.querySelectorAll('.nd')], ties = pg.$('.ties');
    just.scrollIntoView({ block: 'center' }); nd.forEach(e => { e.style.opacity = 0; }); ties.style.opacity = 0;
    await wait(520); if (!just.isConnected) return; fx('pen'); buzz('tap');
    await c.animate({ clipPath: [[-12, -4], [18, 24], [44, 38], [70, 78], [112, 120]].map(([a, b]) => `polygon(0 0,${a}% 0,${b}% 20%,${a - 4}% 40%,${b + 3}% 60%,${a}% 80%,${b}% 100%,0 100%)`) }, { duration: 1000, easing: 'cubic-bezier(.4,.1,.4,1)' }).finished.catch(() => {});
    c.style.clipPath = 'none';
    for (const e of nd) { if (!e.isConnected) return; e.style.opacity = ''; e.animate({ transform: ['scale(1.35) rotate(3deg)', 'none'], opacity: [0, 1] }, { duration: 220, easing: EASE.out }); fx('stick'); await wait(130); }
    ties.style.opacity = ''; ties.animate({ opacity: [0, 1] }, { duration: 320 });
  })(); else if (just) just.querySelector('.col').style.clipPath = 'none';
  pg.$$('.heal').forEach(e => setTimeout(() => healed.delete(e.dataset.id), 1500));
}

/* ================= 按类找：语法 = 索引卡，单词 = 贴纸册，发音 = 冰箱磁铁，文化 = 邮票 ================= */
const TITLE = { gm: '语法', wd: '单词', pr: '发音', tp: '文化' };
function egHtml(x) {
  if (x.more.eg === 'words') return x.c.words.map(w => `<span>${artDe(w)}</span>`).join('');
  const has = p => Array.isArray(p) && p[1], a = x.more.eg ? x.more.eg.map(i => x.c.points[i]).filter(has) : [x.c.points.find(has)].filter(Boolean);
  return a.map(p => `<span>${bold(p[1])}</span>`).join('');
}
const grammar = s => UNITS.map((u, i) => {
  const xs = u.ls.flatMap(n => nodesOf(n).filter(x => x.kind === 'gm')); if (!xs.length) return '';
  if (!u.ls.some(n => got(s, n))) return `<section class="fo no"><h3><i>${u.n}</i>${esc(u.name)}</h3><p>${xs.map(x => `<span>${esc(x.name)}</span>`).join('')}</p></section>`;
  const sum = u.sum && s.quiz[`unit-${u.n}`]?.done != null ? `<a class="kc" href="${link('t', u.n)}"><header><b>单元总表</b><small>测</small></header></a>` : '';
  return `<section class="fo c${i % 4}"><h3><i>${u.n}</i>${esc(u.name)}</h3><div>${xs.map(x => { const w = weakPoint(s, x.id), e = got(s, x.n) ? egHtml(x) : ''; return got(s, x.n) ? `<a class="kc" href="${link('p', x.id)}"><header><b class="${w ? 'wavy' : ''}">${esc(x.name)}</b>${w ? `<em>错 ${w.no}</em>` : ''}<small>${x.n}</small></header>${e ? `<p>${e}</p>` : ''}</a>` : `<div class="kc no"><header><b>${esc(x.name)}</b><small>${x.n}</small></header></div>`; }).join('')}${sum}</div></section>`;
}).join('');
function album(s) {
  const hot = weakWords(s), bad = new Set(hot.map(o => o.key));
  const st = (l, w, on = true) => { const p = picFor(l, w), c = bad.has(`${l.id}:${w.de}`) ? 'wavy' : '', tag = on ? 'a' : 'span', h = on ? `href="${link('w', l.n, l.words.indexOf(w))}"` : '', de = on ? artDe(w.de) : esc(w.de);
    return p ? `<${tag} class="s-pic" ${h}><span>${p}</span><b class="${c}">${de}</b><small>${esc(w.zh)}</small></${tag}>` : `<${tag} class="s-lbl" ${h}><b class="${c}">${de}</b><small>${esc(w.zh)}</small></${tag}>`; };
  const set = (list, on = true) => `<div class="stks">${[...list.filter(([l, w]) => picFor(l, w)), ...list.filter(([l, w]) => !picFor(l, w))].map(([l, w]) => st(l, w, on)).join('')}</div>`;
  const mine = STORY_LESSONS.filter(l => got(s, l.n)), nx = STORY_LESSONS.find(l => !got(s, l.n)), soon = nx ? nx.words.filter(w => picFor(nx, w)).map(w => [nx, w]) : [];
  return `${hot.length ? `<section class="alb hot"><i class="md-tape"></i><div class="nh"><h3>常错</h3><a class="md-btn mini" href="${link('words')}">练</a></div>${set(hot.map(o => [o.l, o.w]))}</section>` : ''}
    ${mine.map(l => `<section class="alb"><h3><i>${l.n}</i>${esc(l.title)}</h3>${set(l.words.map(w => [l, w]))}</section>`).join('')}${soon.length ? `<section class="alb pencil no"><h3><i>${nx.n}</i>${esc(nx.title)}</h3>${set(soon, false)}</section>` : ''}`;
}
const lit = (w, ls) => { const m = entry(w).lemma, l = [...ls].sort((a, b) => b.length - a.length).map(x => x.toLowerCase()).find(x => m.toLowerCase().includes(x)); if (!l) return esc(m); const i = m.toLowerCase().lastIndexOf(l); return `${esc(m.slice(0, i))}<u>${esc(m.slice(i, i + l.length))}</u>${esc(m.slice(i + l.length))}`; };
function fridge(s) {
  const next = STORY_LESSONS.find(l => !got(s, l.n)); let c = 0;
  const sheets = cribs(s).map((x, i) => { const on = x.got, m = [['A'], ['Ä'], ['ei']][i]; return `<${on ? `a href="${link('c', i)}"` : 'div'} class="mgt ${on ? '' : 'no'}"><span class="mgr">${m.map(z => magnet(z, c++, on)).join('')}</span><span class="mslip"><b><span>${esc(x.title)}</span></b></span></${on ? 'a' : 'div'}>`; });
  const xs = STORY_LESSONS.filter(l => got(s, l.n) || l === next).flatMap(l => nodesOf(l.n).filter(x => x.kind === 'pr'));
  return `<div class="frg"><i class="hd"></i><div class="mgs">${sheets.join('')}${xs.map(x => { const on = got(s, x.n), ls = x.more.letters || [x.name.slice(-2)], ws = x.more.says || (x.c.pairs || []).slice(0, 2);
    return `<${on ? `a href="${link('p', x.id)}"` : 'div'} class="mgt ${on ? '' : 'no'}"><span class="mgr">${ls.map(z => magnet(z, c++, on)).join('')}</span><span class="mslip"><b>${ws.map(w => `<span>${lit(w, ls)}</span>`).join('')}</b>${ls.join() === x.name || ws.join() === x.name ? '' : `<small>${esc(x.name)}</small>`}</span></${on ? 'a' : 'div'}>`; }).join('')}</div></div>`;
}
function stamps(s) {
  const all = STORY_LESSONS.flatMap(l => nodesOf(l.n).filter(x => x.kind === 'tp')), xs = all.slice(0, all.filter(x => got(s, x.n)).length + 1);
  return `<div class="sts">${xs.map((x, i) => { const on = got(s, x.n); return `<div class="stw"><${on ? `a href="${link('p', x.id)}"` : 'div'} class="sta c${i % 4} ${on ? '' : 'no pencil'}"><span class="s-in"><i>${x.n}</i>${picOf(x.more.stamp)}<b>${esc(x.name)}</b></span></${on ? 'a' : 'div'}></div>`; }).join('')}</div>`;
}
const index = (app, s, k) => TITLE[k] ? leaf(app, { back: '#/heft', label: '手帐', cls: `ix2 x-${k}`, body: `<h1 class="t1">${TITLE[k]}</h1>${{ gm: grammar, wd: album, pr: fridge, tp: stamps }[k](s)}` }) : home(app, s);

/* ================= 一条 ================= */
const packList = p => { let g = -1; return `<div class="pks">${p.items.map(x => { const h = p.groups && x.g !== g ? `<h3>${esc(p.groups[g = x.g]?.title || '')}</h3>` : ''; return `${h}<button type="button" class="pk" data-say="${esc(x.de)}"><b>${artDe(x.de)}</b><span>${esc(x.zh ?? x.n)}</span></button>`; }).join('')}</div>`; };
const GEN = { der: '阳性', die: '阴性', das: '中性' };
/** 一条讲解的全部内容：要点 + 例词 + 表。 */
function bodyOf(x) {
  if (x.pack) return packList(x.pack);
  const c = x.c, lit_ = new Set((c.drill || []).map(d => `${d.row}:${d.col || 1}`));
  return `${pointsHtml(c)}${c.pics ? `<div class="md-mouth hf-mouth"><svg viewBox="0 0 240 180"><use href="#${c.pics[0]}"/></svg></div>` : ''}${c.pairs ? `<div class="prs">${c.pairs.map((p, i) => `<button type="button" class="md-paper" data-say="${esc(p)}" ${c.pics?.[i] ? `data-pic="${c.pics[i]}"` : ''}>${esc(p)}</button>`).join('')}</div>` : ''}${c.words ? `<div class="prs">${c.words.map(w => `<button type="button" class="md-paper" data-say="${esc(w)}"><small>${GEN[hlClass(w)] || ''}</small>${artDe(w)}</button>`).join('')}</div>` : ''}${c.contrast ? `<div class="hf-contrast">${c.contrast.map(([a, b]) => `<div class="pr"><button type="button" class="md-paper" data-say="${esc(a)}">${esc(a)}</button><button type="button" class="md-paper" data-say="${esc(b)}">${esc(b)}</button></div>`).join('')}</div>` : ''}${c.table && c.drill ? buildTbl(c, lit_, { full: true }) : ''}`;
}
/** 表里点一行就念一行；口型图跟着点的那个词换。 */
function bindBody(root, tables) {
  let run = 0;
  root.addEventListener('click', async e => {
    const p = e.target.closest('[data-pic]'); if (p) root.querySelector('.hf-mouth use')?.setAttribute('href', `#${p.dataset.pic}`);
    const r = e.target.closest('[data-act=row]'); if (!r) return;
    const t = tables[[...root.querySelectorAll('.hf-btbl')].indexOf(r.closest('.hf-btbl'))]; if (!t) return;
    const row = t.rows[+r.dataset.row], me = ++run; for (let k = 1; k < row.length; k++) if (me !== run || !await playWord(rowSay(row, k))) return;
  });
}
function point(app, s, id) {
  const x = nodeOf(id); if (!x) return home(app, s);
  const u = PLAN[x.n].u, on = got(s, x.n), { from, to } = linked(id), w = weakPoint(s, id), n = drillOf(id).flatMap(splitMatch).length;
  const side = (a, t) => { const z = a.map(nodeOf).filter(Boolean); return z.length ? `<div class="lk"><h4>${t}</h4><div>${z.map(y => chip(s, y, { num: true })).join('')}</div></div>` : ''; };
  const pg = leaf(app, { back: link('u', u), label: `第 ${u} 单元`, cls: `pt ${on ? '' : 'off'}`, body: `<p class="src">${x.l ? `<a href="${link('l', x.n)}">第 ${x.n} 课 · ${esc(x.l.title)}</a>` : `第 ${x.n} 课`}</p>
    <h1 class="t1"><span class="${w ? 'wavy' : ''}">${esc(x.c ? x.c.title : x.name)}</span></h1>${w ? `<p class="err">${w.of} 题错 ${w.no} 题</p>` : ''}
    ${on ? bodyOf(x) : '<p class="none">还没学</p>'}
    ${from.length || to.length ? `<div class="lks">${side(from, '先学过')}${side(to, '接着学')}</div>` : ''}`,
    foot: on && n ? `<a class="md-btn wide" href="${link('drill', id)}">${x.pack ? '配对' : `练 ${n} 题`}</a>` : '' });
  if (x.c?.table) bindBody(pg.bd, [x.c.table]); else if (x.c?.pics) bindBody(pg.bd, []);
}
function crib(app, s, i) { const x = cribs(s)[i]; if (!x?.got) return index(app, s, 'pr'); const pg = leaf(app, { back: link('i', 'pr'), label: '发音', cls: 'cr', body: cribHtml(x) }); bindCrib(pg.bd, x); }
function unitTable(app, s, n) {
  const u = UNITS[n - 1]; if (!u?.sum) return index(app, s, 'gm');
  const all = t => new Set(t.rows.flatMap((r, i) => r.slice(1).map((_, k) => `${i}:${k + 1}`)));
  const pg = leaf(app, { back: link('i', 'gm'), label: '语法', cls: 'pt', body: `<p class="src">第 ${u.n} 单元 · ${esc(u.name)}</p><h1 class="t1">单元总表</h1><p class="k1">${esc(u.sum.rule || '')}</p>${u.sum.tables.map(t => buildTbl({ table: t }, all(t), { full: true })).join('')}` });
  bindBody(pg.bd, u.sum.tables);
}
async function word(app, s, n, i) {
  const l = lessonOf(n), w = l?.words[i]; if (!w) return index(app, s, 'wd');
  const html = await wordBack(l, w), pg = leaf(app, { back: link('i', 'wd'), label: '单词', cls: 'wdp', body: html });
  fit(pg.$('.kk .lm .t'), 24); acts(pg.bd, wordActs(l, w));
}

/* ================= 一课：只挑一个环节 ================= */
const SEGS = [['listen', '听课文', l => `${l.lines.length} 句`, 'a-spk'], ['cards', '看讲解', l => `${l.cards.length} 条`, 'a-note'], ['ex', '练习', l => `${l.exercises.flatMap(splitMatch).length} 题`, 'a-pen'], ['dict', '听写', l => `${l.dictation.length} 句`, 'a-keys'], ['shadow', '跟读', l => `${l.shadow.length} 句`, 'a-mic']];
function lesson(app, s, n) {
  if (!PLAN[n]) return home(app, s);
  const l = lessonOf(n), on = got(s, n), u = PLAN[n].u, back = { back: link('u', u), label: `第 ${u} 单元` };
  if (!l) return leaf(app, { ...back, cls: 'le off', body: `<div class="lh"><span class="blank">${n}</span><p class="src">第 ${n} 课</p><h1 class="t1">${esc(PLAN[n].name || '综合运用')}</h1><p class="none">还没学</p></div>` });
  leaf(app, { ...back, cls: `le ${on ? '' : 'off'}`, body: `<div class="lh"><span class="im ${on ? '' : 'pencil'}">${scene(n)}</span><p class="src">第 ${n} 课</p><h1 class="t1">${esc(l.title)}</h1></div>
    ${on ? `<div class="segs">${SEGS.map(([k, t, c, i]) => `<a href="${link('s', n, k)}"><i class="sk" data-k="${i}"></i><b>${t}</b><small>${c(l)}</small>${did.has(`${n}/${k}`) ? bigTick('') : ''}</a>`).join('')}</div>` : `<p class="none">还没学</p><div class="lks"><div class="lk"><div>${nodesOf(n).filter(x => x.kind !== 'tp').map(x => chip(s, x, { tag: 'span' })).join('')}</div></div></div>`}` });
}
/** 一个环节的步骤。返回 { lesson, steps, back }，给 app.js 的 run() 跑。 */
export function segment(s, n, k) {
  const l = lessonOf(n); if (!l || !got(s, n)) return null;
  const seg = { listen: 'nb-listen', cards: 'nb-cards', ex: 'practice', dict: 'dictation', shadow: 'shadow' }[k], end = { seg: 'finish', type: 'nbOver', name: `第 ${n} 课 · 练习`, did: `${n}/ex` };
  const steps = k === 'listen' ? [{ seg, type: 'nbLines' }] : k === 'cards' ? nodesOf(n).filter(x => x.c).map(x => ({ seg, type: 'nbCard', x })) : k === 'ex' ? [...l.exercises.flatMap(splitMatch).map(ex => ({ seg, type: 'ex', ex })), end] : k === 'dict' ? l.dictation.map(i => ({ seg, type: 'dictate', i })) : k === 'shadow' ? l.shadow.map(i => ({ seg, type: 'shadow', i })) : null;
  return steps && { lesson: l, steps, back: link('l', n) };
}
/** 练一条 / 练常错的词。was：练之前是不是常错（全对就拿走）。 */
export function drill(s, id) {
  const x = nodeOf(id), qs = drillOf(id).flatMap(splitMatch); if (!x?.l || !got(s, x.n) || !qs.length) return null;
  const was = !!weakPoint(s, id);
  return { lesson: x.l, from: x.l.id, back: was ? '#/heft' : link('p', id), steps: [...qs.map(ex => ({ seg: 'nb-drill', type: 'ex', ex, point: x.pack ? null : id })), { seg: 'finish', type: 'nbOver', name: x.name, was, id }] };
}
export function drillWords(s, seed = 0) {
  const ws = weakWords(s); if (!ws.length) return null;
  const pool = STORY_LESSONS.filter(l => got(s, l.n)).flatMap(l => l.words.map(word => ({ lesson: l, word }))), pos = w => entry(w.de).art || w.art ? 'n.' : w.pos || 'x';
  const qs = ws.length >= 3 ? [{ type: 'match', pairs: ws.map(o => ({ de: o.w.de, zh: o.w.zh })) }] : ws.map(o => { const r = reviewOptions('mean', o.l, o.w, pool, pos, seed); return { type: 'choice', prompt: o.w.de, options: [o.w.zh, ...r.options.filter((_, i) => i !== r.answer)], answer: 0, word: true }; });
  const cloze = ws.slice(0, 3).map(o => { const line = o.l.lines[o.w.line], r = reviewOptions('gap', o.l, o.w, pool, pos, seed), right = r.options[r.answer]; return { type: 'choice', prompt: line.de.replace(o.w.form.replace(/[?!.…]+$/, ''), '___'), options: [right, ...r.options.filter((_, i) => i !== r.answer)], answer: 0 }; }).filter(q => q.prompt.includes('___'));
  return { lesson: null, back: '#/heft', keys: ws.map(o => o.key), steps: [...qs, ...cloze].map(ex => ({ seg: 'nb-words', type: 'ex', ex })).concat({ seg: 'finish', type: 'nbOver', name: `${ws.length} 个词`, was: true, words: ws.map(o => o.key) }) };
}

/* ---------- run() 里多出来的三种屏 ---------- */
/** 听课文：整篇列出来，念到哪亮到哪，点一句从那句放。 */
RENDER.nbLines = ctx => {
  const { lesson: l, body, foot, footHtml, next, skin, cleanup } = ctx; skin('nb lsn');
  let at = 0, on = true, run = 0, zh = localStorage.getItem('md.heft.zh') !== '0'; cleanup(() => { run++; });
  body.innerHTML = `<div class="lns">${l.lines.map((s, i) => `<button type="button" class="ln1" data-act="at" data-i="${i}">${avatar(s.who)}<span><b>${esc(s.de)}</b><small>${esc(s.zh)}</small></span></button>`).join('')}</div>`;
  hydrate(body);
  const rows = [...body.querySelectorAll('.ln1')], showZh = () => body.classList.toggle('nozh', !zh);
  const bar = () => {
    const el = footHtml(`<div class="dock ctl"><button type="button" class="md-key l zh ${zh ? '' : 'off'}"><i class="ztx">中</i><span>中文</span></button><button type="button" class="md-key l pl" data-k="${on ? 'a-pause' : 'a-spk'}"><span>${on ? '暂停' : '播放'}</span></button><button type="button" class="md-key l nx"><i class="ztx">${ico('arrow')}</i><span>下一句</span></button></div>`);
    el.querySelector('.zh').onclick = () => { zh = !zh; try { localStorage.setItem('md.heft.zh', zh ? '1' : '0'); } catch { /* 记不住就算了 */ } showZh(); bar(); };
    el.querySelector('.pl').onclick = () => { on = !on; bar(); if (on) go(at >= rows.length ? 0 : at); else { run++; stop(); } };
    el.querySelector('.nx').onclick = () => { on = true; bar(); go(Math.min(at + 1, rows.length - 1)); };
  };
  async function go(i) {
    const me = ++run;
    for (at = i; at < rows.length; at++) {
      rows.forEach((r, k) => r.classList.toggle('now', k === at)); rows[at].scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' });
      const ok = await playLine(l.lines[at]); if (me !== run) return; if (!ok) { on = false; return bar(); }
      await new Promise(r => setTimeout(r, 260)); if (me !== run) return;
    }
    on = false; rows.forEach(r => r.classList.remove('now')); foot('完成', next);
  }
  acts(body, { at: b => { on = true; bar(); go(+b.dataset.i); } });
  showZh(); bar(); go(0);
};
/** 看讲解：一条一屏。 */
RENDER.nbCard = ({ step, steps, body, foot, next, skin }) => {
  const x = step.x; skin('nb pt gr');
  body.innerHTML = `<h1 class="t1">${esc(x.c.title)}</h1>${bodyOf(x)}`; hydrate(body);
  body.addEventListener('click', e => { const b = e.target.closest('[data-say]'); if (b) playWord(b.dataset.say); });
  bindBody(body, x.c.table ? [x.c.table] : []);
  const last = steps.at(-1) === step; foot(last ? '完成' : '继续', next, { arrow: !last });
};
/** 练完：那一条拿出来看一眼。全对就把红波浪线擦掉，从常错里拿走。 */
RENDER.nbOver = ({ step, steps, results, body, footHtml, skin, back, again, state, save }) => {
  const qs = steps.map((x, i) => (x.type === 'ex' ? results[i] : undefined)).filter(x => x !== undefined), all = qs.length, right = qs.filter(x => x === true).length, ok = right === all, heal = ok && step.was;
  if (heal) { if (step.id) { clearPoint(state, step.id); healed.add(step.id); } if (step.words) clearWords(state, step.words); save(); }
  if (step.did) did.add(step.did);
  skin('nb ov');
  body.innerHTML = `<div class="ovc"><p class="ovn ${heal ? 'wipe' : ''}"><span class="${step.was ? 'wavy' : ''}">${esc(step.name)}</span></p><p class="ovs">${ok ? bigTick('big') : ''}<b>${all} 题对 ${right} 题</b></p></div>`;
  const el = footHtml(`<div class="col">${ok ? '' : '<button type="button" class="md-btn wide main">再练一次</button>'}<a class="md-btn wide ${ok ? 'main' : 'sec'}" href="${back}">${back === '#/heft' ? '回手帐' : '完成'}</a></div>`);
  if (!ok) el.querySelector('button').onclick = again;
  if (ok) { feel('done'); burst(body.querySelector('.ovn')); }
};

/* ================= 路由和翻页 ================= */
const DEPTH = { '': 0, i: 1, u: 1, c: 2, t: 2, p: 2, l: 2, w: 2 }, seen = {}; let was = null;
/** 画手帐的一页。parts：#/heft/ 后面那几段。练习和环节不归这里（见 app.js）。 */
export async function notebook(app, state, parts, save) {
  const [k = '', a, b] = parts.map(decodeURIComponent); let kk = k, here = parts.join('/');
  const draw = async () => {
    // 刚学完一课：直接翻到那个单元，看它上色
    const fresh = !k && state.fresh && STORY_LESSONS.find(l => l.id === state.fresh);
    if (fresh && PLAN[fresh.n]) { history.replaceState(null, '', link('u', PLAN[fresh.n].u)); kk = 'u'; here = `u/${PLAN[fresh.n].u}`; unit(app, state, PLAN[fresh.n].u, save); return; }
    if (k === 'u') unit(app, state, +a, save); else if (k === 'i') index(app, state, a); else if (k === 'p') point(app, state, a); else if (k === 'l') lesson(app, state, +a);
    else if (k === 'c') crib(app, state, +a); else if (k === 't') unitTable(app, state, +a); else if (k === 'w') await word(app, state, +a, +b); else home(app, state);
  };
  const from = was, d = from == null ? 0 : DEPTH[k] - DEPTH[from.k];
  if (from?.body) seen[from.here] = from.top;
  const go = document.documentElement; go.dataset.go = from == null ? 'fade' : d > 0 ? 'in' : d < 0 ? 'out' : dir < 0 ? 'left' : 'right'; dir = 1;
  const paint = async () => { await draw(); const bd = app.querySelector('.hf-body'); if (bd && d < 0 && seen[here]) bd.scrollTop = seen[here]; was = { k: kk, here, body: bd, top: 0 }; bd?.addEventListener('scroll', () => { if (was?.body === bd) was.top = bd.scrollTop; }, { passive: true }); };
  if (from && document.startViewTransition && !calm() && document.visibilityState === 'visible') await document.startViewTransition(paint).updateCallbackDone.catch(() => {}); else await paint();
}
/** 离开手帐页（去练习、去别的页）：翻页方向不带过去。 */
export const leaveNotebook = () => { if (was?.body) seen[was.here] = was.top; was = null; };
let dir = 1;
document.addEventListener('click', e => {
  const a = e.target.closest?.('.nb a[href^="#"]'); if (!a) return;
  dir = +(a.dataset.dir || 1); document.documentElement.style.setProperty('--ox', `${e.clientX || innerWidth / 2}px`); document.documentElement.style.setProperty('--oy', `${e.clientY || innerHeight / 2}px`);
  if (a.matches('.md-btn')) feel('tap'); else { fx('flip'); buzz('tap'); }
}, true);

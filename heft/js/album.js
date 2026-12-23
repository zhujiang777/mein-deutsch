// 学习日历：最近两周（「我的」页最上面）。手帐页 2026-12-23 起在 notebook.js。
import { ico, seal } from './art.js';
import { dayKey } from './store.js';

const DAY = 86400000;
/* 顶上的日历：最近两周。学过的那天盖那一课的章，只复习的那天是复习卡，今天画圈。 */
export function calendar(state, ts, { numOf, findItem }) {
  const t0 = new Date(ts), mon = ts - ((t0.getDay() + 6) % 7) * DAY, todayK = dayKey(ts);
  const month = todayK.slice(0, 7), days = Object.keys(state.log).filter(k => k.startsWith(month)).length;
  const cells = [...Array(14)].map((_, i) => { const d = new Date(mon - 7 * DAY + i * DAY), k = dayKey(d.getTime()), log = state.log[k];
    const it = log?.map(e => e.type !== 'review' && findItem(e.id)).filter(Boolean).at(-1);
    const mark = it ? seal(it.kind === 'quiz' ? '测' : numOf(it), 'md-mini-seal').replace('<svg', `<svg style="--r:${[-8, 6, -4, 9, -6, 5, -9][i % 7]}deg"`) : log ? '<svg class="rv" viewBox="0 0 34 34"><use href="#cards"/></svg>' : '';
    return `<span class="d ${log ? 'on' : ''} ${k === todayK ? 'today' : ''}">${d.getDate()}${mark}</span>`; });
  return `<div class="al-h"><h2>${t0.getMonth() + 1} 月</h2><span>学了 <b>${days}</b> 天</span><a class="md-more" href="#/log"><u>全部</u>${ico('arrow')}</a></div>
    <div class="al-cal">${['一', '二', '三', '四', '五', '六', '日'].map(w => `<span class="w">${w}</span>`).join('')}${cells.join('')}</div>`;
}

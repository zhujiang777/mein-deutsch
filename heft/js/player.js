// 整段课文的播放器：播放 / 暂停 / 慢速 / 拖动时间线。带字幕听和盲听共用。
// 暂停停在哪就从哪接着放；时间一律按录音本身的秒数算，慢速不影响。
import { play, stop, position, sayOf } from './audio.js';
import { key } from './art.js';
import { startsOf, spotAt } from './flow.js';

export const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export const timelineHtml = (lines, durs, color) => `<div class="hf-tl" role="slider" tabindex="0" aria-label="播放进度" aria-valuemin="0" aria-valuemax="${Math.round(durs.reduce((a, b) => a + b, 0))}"><div class="bar">${lines.map((l, i) => `<i style="flex:${durs[i]};background:${color[l.who]}"></i>`).join('')}<u></u></div>
  <div class="t"><span class="now">0:00</span><span>${mmss(durs.reduce((a, b) => a + b, 0))}</span></div></div>`;
export const controlsHtml = () => `<div class="hf-ctl">${key('a-slow', { label: '慢速', act: 'slow', r: 4 })}${key('a-spk', { label: '播放', act: 'toggle', r: -5 })}</div>`;

/**
 * onLine(i, playing)：现在是第几句（-1 = 都放完了）。onToggle(playing)：播放键该显示什么。onEnd()：整段放完。
 * gap：两句之间停多少毫秒。返回 { toggle, slow }，给按钮用。
 */
export function player({ body, lines, durs, gap = 0, onLine, onToggle, onEnd }) {
  const starts = startsOf(durs), total = durs.reduce((a, b) => a + b, 0);
  const tl = body.querySelector('.hf-tl'), track = tl.querySelector('.bar'), bar = tl.querySelector('u'), nowEl = tl.querySelector('.now');
  let at = 0, cur = -1, playing = false, slow = false, run = 0, drag = null;
  const paint = t => { bar.style.width = `${Math.min(100, t / total * 100)}%`; nowEl.textContent = mmss(t); tl.setAttribute('aria-valuenow', Math.round(t)); tl.setAttribute('aria-valuetext', mmss(t)); };
  // 正在放：按「前面几句的总长 + 这一句放到第几秒」往前走
  const sync = () => { const p = position(); if (playing && cur >= 0 && p != null) at = starts[cur] + Math.min(durs[cur], p); };
  const frame = () => { if (!body.isConnected) return; if (playing && !drag) { sync(); paint(at); } requestAnimationFrame(frame); };
  requestAnimationFrame(frame);
  const halt = () => { sync(); run++; playing = false; cur = -1; stop(); };
  async function start() {
    const mine = ++run, from = spotAt(durs, at);
    let offset = from.offset;
    playing = true; onToggle(true);
    for (let i = from.i; i < lines.length; i++) {
      cur = i; at = starts[i] + offset; onLine(i, true);
      const ok = await play(lines[i].who, sayOf(lines[i]), { slow, from: offset });
      if (mine !== run) return;
      if (!ok) { playing = false; cur = -1; onToggle(false); onLine(i, false); return; }
      offset = 0;
      if (gap) await new Promise(r => setTimeout(r, gap));
      if (mine !== run) return;
    }
    playing = false; cur = -1; at = 0; onToggle(false); onLine(-1, false); paint(total); onEnd();
  }
  const seek = (t, go) => { at = Math.max(0, Math.min(total - 0.06, t)); paint(at); if (go) start(); else onLine(spotAt(durs, at).i, false); };
  const timeOf = e => { const r = track.getBoundingClientRect(); return (e.clientX - r.left) / r.width * total; };
  tl.addEventListener('pointerdown', e => {
    if (drag || (e.pointerType === 'mouse' && e.button)) return;
    drag = { id: e.pointerId, was: playing };
    if (playing) { halt(); onToggle(false); }
    try { tl.setPointerCapture(e.pointerId); } catch { /* 拿不到就只当点一下 */ }
    seek(timeOf(e), false);
  });
  tl.addEventListener('pointermove', e => { if (drag?.id === e.pointerId) seek(timeOf(e), false); });
  const drop = e => { if (drag?.id !== e.pointerId) return; const { was } = drag; drag = null; if (was) start(); };
  tl.addEventListener('pointerup', drop); tl.addEventListener('pointercancel', drop);
  tl.addEventListener('keydown', e => {
    const step = { ArrowLeft: -2, ArrowRight: 2 }[e.key]; if (!step) return;
    e.preventDefault(); const was = playing; if (was) halt(); seek(at + step, was);
  });
  return {
    toggle: () => { if (playing) { const i = cur; halt(); paint(at); onToggle(false); onLine(i, false); } else start(); },
    slow: b => { slow = !slow; b.classList.toggle('on', slow); if (playing) { halt(); start(); } },
  };
}

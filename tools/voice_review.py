#!/usr/bin/env python3
"""给人听的试听页：没人听过的单个词 + check_voice.py 标出可疑的，做成一个能直接打开的网页。

用法: python3 tools/voice_review.py                    # 生成 lab/voice-review/index.html
      python3 tools/voice_review.py --only a1b2c3,...   # 只放这几条（加 --out unit4 另存成 unit4.html，不盖掉正在听的那页）
      python3 tools/voice_review.py --apply 结果.txt     # 把页面上「复制结果」的内容记进 tools/voice-check.json
录音重录以后，以前的结论自动作废，会重新出现在页面里。旁边的“参照”是 Mac 自带的德语朗读，只用来对照读音。
"""
import base64, json, os, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from check_voice import OUT, ROOT, arg, digest, doubts, items, load, save

PAGE = os.path.join(ROOT, 'lab', 'voice-review', (arg('--out') or 'index') + '.html')
VERDICT = {'对': 'ok', '不对': 'bad', '拿不准': 'unsure'}


def heard(res, i, h):
    r = res.get(i, {})
    return r.get('human') if r.get('hash') == h else None


def apply(path):
    its, res, n = items(), load(), {}
    for line in open(path, encoding='utf-8'):
        k, _, rest = line.strip().partition(' ')
        if k not in VERDICT: continue
        for pair in rest.split():
            i, _, h = pair.partition(':')
            full = [x for x in its if x.startswith(i)]
            if not full: print('课里已经不念了，跳过：', i); continue
            if len(full) != 1: sys.exit(f'认不出是哪条录音：{i}')
            now = digest(os.path.join(OUT, full[0] + '.mp3'))
            if not now.startswith(h): print('听完以后又重录过，这条不算：', its[full[0]]['text']); continue
            old = res.get(full[0], {})
            res[full[0]] = {**(old if old.get('hash') == now else {'hash': now}), 'human': VERDICT[k]}
            n[k] = n.get(k, 0) + 1
    save(res); print('记下：', n)
    for i, r in res.items():
        if r.get('human') in ('bad', 'unsure'): print(f"  {'不对' if r['human'] == 'bad' else '拿不准'}  {i}  {its[i]['text']}")


def main():
    if arg('--apply'): return apply(arg('--apply'))
    its, res, only = items(), load(), set((arg('--only') or '').split(',')) - {''}
    rows = []
    for i, it in its.items():
        p = os.path.join(OUT, i + '.mp3')
        if not os.path.exists(p) or (only and i not in only): continue
        h = digest(p); r = res.get(i, {}); fresh = r.get('hash') == h
        why = doubts(r, it['text'], it['kind']) if fresh and 'heard' in r else []
        if only or (heard(res, i, h) != 'ok' and (why or len(it['text'].split()) == 1)): rows.append((not why, len(it['text'].split()), it, h, why, r.get('heard', '')))
    rows.sort(key=lambda x: (x[0], x[1]))
    b64 = lambda p: base64.b64encode(open(p, 'rb').read()).decode()
    with tempfile.TemporaryDirectory() as tmp:
        def make(x):
            _, _, it, h, why, said = x; a = os.path.join(tmp, it['id'])
            subprocess.run(['say', '-v', 'Anna', '-o', a + '.aiff', it['text']], check=True)
            subprocess.run(['afconvert', '-f', 'm4af', '-d', 'aac', '-b', '48000', a + '.aiff', a + '.m4a'], check=True, capture_output=True)
            return {'id': it['id'][:8] + ':' + h[:4], 't': it['text'], 'r': it['role'], 'why': '、'.join(why), 'said': said if why else '', 'a': b64(os.path.join(OUT, it['id'] + '.mp3')), 'm': b64(a + '.m4a')}
        with ThreadPoolExecutor(4) as ex: data = list(ex.map(make, rows))
    os.makedirs(os.path.dirname(PAGE), exist_ok=True)
    open(PAGE, 'w', encoding='utf-8').write(HTML.replace('__D__', json.dumps(data, ensure_ascii=False).replace('</', '<\\/')))
    print(f'{len(data)} 条（可疑 {sum(bool(d["why"]) for d in data)} 条排在前面） → {os.path.relpath(PAGE, ROOT)}，{os.path.getsize(PAGE) / 1e6:.1f} MB')


HTML = '''<!DOCTYPE html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>听录音</title>
<style>:root{color-scheme:light}body{margin:0;background:#faf8f3;color:#222;font:16px/1.5 -apple-system,"PingFang SC",sans-serif}main{max-width:760px;margin:auto;padding:20px 12px 150px}h1{font-size:22px;margin:0 0 6px}p{margin:0 0 14px;color:#555}
.w{display:grid;grid-template-columns:1fr auto;gap:6px 12px;align-items:center;border-top:1px solid #ddd6c8;padding:10px 6px;scroll-margin:90px}.w.now{background:#e8f0f8}.w b{font-size:19px;font-weight:600}.w small{display:block;color:#8a4b12;font-size:13px}.w.done b::after{content:" ✓";color:#4a7a4a;font-size:14px}
.k{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}button{font:inherit;font-size:15px;border:1px solid #bbb2a0;border-radius:8px;background:#fff;min-height:44px;padding:0 12px;cursor:pointer;color:inherit;white-space:nowrap}button[aria-pressed=true].no{background:#b3372b;border-color:#b3372b;color:#fff}button[aria-pressed=true].q{background:#e2b23c;border-color:#c4952a}
footer{position:fixed;inset:auto 0 0;background:#fff;border-top:1px solid #ddd6c8;padding:10px 12px}footer div{max-width:760px;margin:auto;display:flex;gap:8px;align-items:center;flex-wrap:wrap}#s{flex:1;min-width:150px;font-size:14px}#go{background:#2f5d8c;border-color:#2f5d8c;color:#fff}
@media(max-width:520px){.w{grid-template-columns:1fr}.k{justify-content:flex-start}}</style>
<main><h1>听录音</h1><p>点「连续播放」，听到不对的点「不对」，拿不准的点「拿不准」；没点的算对。听完复制结果发给我。</p><div id="m"></div></main>
<footer><div><span id="s"></span><button id="go">连续播放</button><button id="cp">复制结果</button></div></footer>
<script>const D=__D__,K='vr:',$=i=>document.getElementById(i),st=JSON.parse(localStorage[K]||'{}');let a,cur=-1,run=false,timer;
const keep=()=>{localStorage[K]=JSON.stringify(st);const v=D.map(d=>st[d.id]);$('s').textContent='听过 '+v.filter(Boolean).length+' / '+D.length+' · 不对 '+v.filter(x=>x=='不对').length+' · 拿不准 '+v.filter(x=>x=='拿不准').length};
const paint=i=>{const e=$('m').children[i],v=st[D[i].id];e.classList.toggle('done',v=='对');e.querySelector('.no').setAttribute('aria-pressed',v=='不对');e.querySelector('.q').setAttribute('aria-pressed',v=='拿不准')};
function play(i,ref){a&&a.pause();clearTimeout(timer);cur>=0&&$('m').children[cur].classList.remove('now');cur=i;const e=$('m').children[i],d=D[i];e.classList.add('now');if(run)e.scrollIntoView({block:'center'});a=new Audio(ref?'data:audio/mp4;base64,'+d.m:'data:audio/mpeg;base64,'+d.a);
a.onended=()=>{if(!ref){st[d.id]=st[d.id]||'对';paint(i);keep()}if(run)timer=setTimeout(next,900)};a.play().catch(()=>stop())}
const next=()=>{let i=cur+1;while(i<D.length&&st[D[i].id])i++;i<D.length?play(i):stop()};const stop=()=>{run=false;clearTimeout(timer);a&&a.pause();$('go').textContent='连续播放'};
D.forEach((d,i)=>{const e=document.createElement('div');e.className='w';e.innerHTML='<div><b lang="de"></b><small></small></div><div class="k"><button>听</button><button>参照</button><button class="no">不对</button><button class="q">拿不准</button></div>';e.querySelector('b').textContent=d.t;e.querySelector('small').textContent=d.why?d.why+(d.said?'，机器听成：'+d.said:''):'';const b=e.querySelectorAll('button');b[0].onclick=()=>{stop();play(i)};b[1].onclick=()=>{stop();play(i,1)};[2,3].forEach(n=>b[n].onclick=()=>{const v=n==2?'不对':'拿不准';st[d.id]=st[d.id]==v?'对':v;paint(i);keep()});$('m').append(e);paint(i)});keep();
$('go').onclick=()=>{if(run)return stop();run=true;$('go').textContent='暂停';cur>=0&&$('m').children[cur].classList.remove('now');cur=-1;next()};
$('cp').onclick=async e=>{const t=['对','不对','拿不准'].map(v=>v+' '+D.filter(d=>st[d.id]==v).map(d=>d.id).join(' ')).join('\\n');try{await navigator.clipboard.writeText(t);e.target.textContent='已复制'}catch{prompt('复制这段',t)}}</script></html>'''

if __name__ == '__main__': main()

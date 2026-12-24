#!/usr/bin/env python3
"""检查录音读得对不对：本机语音识别把 audio/story/ 逐条听一遍，挑出可疑的给人听。录音不上传。

每条看三件事：像德语还是像英语；听写出来的字和原文对不对得上；时长正不正常。
它只负责把可疑的排到前面，不能证明一条录音没问题——单个词太短，机器会看走眼。

用法: python3 tools/check_voice.py               # 只查新增的、重录过的（先单个词，再两个词，再整句）
      python3 tools/check_voice.py --words 1     # 只查单个词
      python3 tools/check_voice.py --only a1b2c3,d4e5f6
      python3 tools/check_voice.py --report      # 不听，只列出可疑的
结果逐条存进 tools/voice-check.json，中途停了再跑会接着查。
只在 Apple 芯片的 Mac 上能跑。识别工具和模型装在项目外：~/.local/share/mein-deutsch/voice-check/
"""
import hashlib, json, math, os, re, subprocess, sys, tempfile, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'audio', 'story')
SCRIPT = os.path.join(ROOT, 'tools', 'voice-script.json')
RESULT = os.path.join(ROOT, 'tools', 'voice-check.json')
HOME = os.path.expanduser('~/.local/share/mein-deutsch/voice-check')
RATE = 16000

ONES = 'null eins zwei drei vier fünf sechs sieben acht neun zehn elf zwölf dreizehn vierzehn fünfzehn sechzehn siebzehn achtzehn neunzehn'.split()
TENS = ' . zwanzig dreißig vierzig fünfzig sechzig siebzig achtzig neunzig'.split(' ')
LETTERS = dict(zip('ah eh ih oh uh ell emm enn ess eff teh deh beh weh fau tseh geh hah kah peh jott kuh err iks zett ä ö ü ypsilon eszett'.split(),
                   'a e i o u l m n s f t d b w v c g h k p j q r x z ä ö ü y ß'.split()))

NAMES = {v: k for k, v in LETTERS.items()}


def number(n):
    if n < 20: return ONES[n]
    if n < 100: return (('ein' if n % 10 == 1 else ONES[n % 10]) + 'und' if n % 10 else '') + TENS[n // 10]
    if n < 1000: return ('' if n < 200 else ONES[n // 100]) + 'hundert' + (number(n % 100) if n % 100 else '')
    return str(n)


def plain(text, letters=False):
    """比较用的写法：小写、去标点、数字写成词、ß 当 ss。"""
    t = text.lower().replace('lynn', 'lin')  # 识别工具爱把 Lin 写成 Lynn
    t = re.sub(r'(\d+),(\d\d) (?:€|euro)', r'\1 euro \2', t)                 # 2,50 Euro = zwei Euro fünfzig
    t = re.sub(r'(\d+)[:.](\d\d)(?: uhr)?\b', r'\1 uhr \2', t)              # 8.20 Uhr = acht Uhr zwanzig
    t = re.sub(r'\b\d{4,}\b', lambda m: ' '.join(m[0]), t)                   # 5678 = 一个个念的数字
    t = re.sub(r'\d+', lambda m: number(int(m[0])), t.replace('€', ' euro '))
    words = re.findall(r'[a-zäöüß]+', t)
    if letters: words = [LETTERS.get(w, w) for w in words]
    else: words = [NAMES.get(w, w) for w in words]                           # L-I-N = Ell, Ih, Enn
    return ''.join(words).replace('ß', 'ss') if not letters else ''.join(words)


def distance(a, b):
    row = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        prev, row[0] = row[0], i
        for j, y in enumerate(b, 1): prev, row[j] = row[j], min(row[j] + 1, row[j - 1] + 1, prev + (x != y))
    return row[-1]


def miss(text, heard, kind=''):
    """听写和原文差多少：0 = 一样，1 = 完全不同。字母名按字母比。"""
    l = kind == 'letter'
    a, b = plain(text, l), plain(heard, l)
    return round(min(1, distance(a, b) / max(1, len(a))), 2)


def digest(path):
    with open(path, 'rb') as f: return hashlib.sha1(f.read()).hexdigest()[:12]


class Listener:
    def __init__(self):
        import numpy as np, mlx.core as mx
        from mlx_whisper import audio, decoding, load_models
        self.np, self.mx, self.audio, self.dec = np, mx, audio, decoding
        self.model = load_models.load_model(os.path.join(HOME, 'model'), dtype=mx.float16)
        self.tmp = tempfile.TemporaryDirectory()

    def pcm(self, path):
        wav = os.path.join(self.tmp.name, 'a.wav')
        subprocess.run(['afconvert', '-f', 'WAVE', '-d', f'LEI16@{RATE}', '-c', '1', path, wav], check=True, capture_output=True)
        with open(wav, 'rb') as f: d = f.read()
        d = d[d.index(b'data') + 8:]
        return self.np.frombuffer(d[:len(d) // 2 * 2], self.np.int16).astype(self.np.float32) / 32768

    def hear(self, path, repeat=1):
        """返回 { lean, heard, heardEn, dur, speech }。lean > 0 偏德语，< 0 偏英语（概率之比的对数）。"""
        np = self.np
        a = self.pcm(path)
        r = np.sqrt(np.convolve(a * a, np.ones(320) / 320, 'same')); on = np.nonzero(r > r.max() * .05)[0]
        gap = np.zeros(int(RATE * .35), np.float32)
        x = np.concatenate([np.concatenate([a, gap])] * repeat) if repeat > 1 else a
        mel = self.audio.log_mel_spectrogram(self.audio.pad_or_trim(self.mx.array(x)), n_mels=self.model.dims.n_mels)
        feat = self.model.encoder(mel[None].astype(self.mx.float16))
        _, p = self.dec.detect_language(self.model, feat); p = p[0] if isinstance(p, list) else p
        say = lambda lang: self.dec.decode(self.model, feat, self.dec.DecodingOptions(language=lang, without_timestamps=True, sample_len=80))
        de = say('de'); de = de[0] if isinstance(de, list) else de
        return {'lean': round(math.log(max(p['de'], 1e-9) / max(p['en'], 1e-9)), 2), 'top': max(p, key=p.get), 'heard': de.text.strip(),
                'dur': round(len(a) / RATE, 2), 'speech': round(float(on[-1] - on[0]) / RATE, 2)}


# 门槛是 2026-12-24 量出来的：作者听出读错的 9 个词全部抓到；两个词的短语，英语声念的 24 条全部低于 1.6，
# 我们自己的 24 条只有 1 条低于它。单个词错怪得多（对的也有四成被标），所以单个词一律要人听。
LEAN = 1.6      # 低于它 = 听着更像英语
MISS = 0.2      # 听写和原文差这么多就算对不上


def doubts(r, text, kind):
    """这条录音可疑在哪。空 = 机器没挑出问题。"""
    out = []
    if r['lean'] < LEAN: out.append('像英语')
    if miss(text, r['heard'], kind) >= MISS: out.append('听写对不上')
    n = len(text)
    if r['speech'] > 0.9 + n * 0.16: out.append('太长')
    if r['speech'] < min(.12, n * 0.03) or (n > 12 and r['speech'] < n * 0.035): out.append('太短')
    return out


def items():
    voices = json.load(open(SCRIPT))['voices']
    out = {}
    for role, v in voices.items():
        for it in v['items']: out[it['id']] = {**it, 'role': role}
    return out


def load():
    return json.load(open(RESULT)) if os.path.exists(RESULT) else {}


def save(res):
    tmp = RESULT + '.tmp'
    with open(tmp, 'w') as f: f.write('{\n' + ',\n'.join(f'{json.dumps(k)}: {json.dumps(v, ensure_ascii=False)}' for k, v in sorted(res.items())) + '\n}\n')
    os.replace(tmp, RESULT)


def arg(name):
    return sys.argv[sys.argv.index(name) + 1] if name in sys.argv else None


def needs(r, h):
    """要不要听：没听过、重录过。人已经判断为对的不用机器再听。"""
    return r.get('hash') != h or ('heard' not in r and r.get('human') != 'ok')


def report(its, res):
    bad = [(its[i], res[i], doubts(res[i], its[i]['text'], its[i]['kind'])) for i in its if 'heard' in res.get(i, {}) and res[i].get('human') != 'ok']
    bad = sorted((x for x in bad if x[2]), key=lambda x: (len(x[0]['text'].split()), x[1]['lean']))
    for it, r, d in bad: print(f"{it['id']}  {it['role']:6} {it['lesson']:7} {it['text'][:46]!r} → 听成 {r['heard'][:46]!r}  德/英 {r['lean']:+.1f}  {'、'.join(d)}")
    print(f'机器查过 {sum("heard" in res.get(i, {}) for i in its)} / {len(its)} 条，还没人听过的可疑 {len(bad)} 条')


def main():
    its, res = items(), load()
    if '--report' in sys.argv:
        for i, r in res.items():
            if i in its and 'heard' in r: r['doubt'] = doubts(r, its[i]['text'], its[i]['kind'])  # 门槛改过的话，按新的重算
        save(res); return report(its, res)
    only, words = set((arg('--only') or '').split(',')) - {''}, int(arg('--words') or 0)
    todo = [it for i, it in its.items() if os.path.exists(os.path.join(OUT, i + '.mp3')) and (i in only if only else needs(res.get(i, {}), digest(os.path.join(OUT, i + '.mp3'))))]
    if words: todo = [it for it in todo if len(it['text'].split()) == words]
    todo.sort(key=lambda it: len(it['text'].split()))
    res = {i: r for i, r in res.items() if i in its}  # 课里已经不念的，结论一并删掉
    print(f'要听 {len(todo)} 条', flush=True)
    if todo:
        ear, t0 = Listener(), time.time()
        for n, it in enumerate(todo, 1):
            p = os.path.join(OUT, it['id'] + '.mp3'); old = res.get(it['id'], {}); h = digest(p)
            r = ear.hear(p)
            res[it['id']] = {'hash': h, **r, 'doubt': doubts(r, it['text'], it['kind']), **({'human': old['human']} if old.get('human') and old.get('hash') == h else {})}
            if n % 25 == 0 or n == len(todo): save(res); print(f'  {n}/{len(todo)}  {time.time() - t0:.0f} 秒', flush=True)
    report(its, res)


if __name__ == '__main__':
    try: import mlx_whisper  # noqa: F401
    except ImportError:
        py = os.path.join(HOME, 'venv', 'bin', 'python')
        if '--report' not in sys.argv:
            if not os.path.exists(py) or sys.executable == py: sys.exit(f'识别工具还没装好：{HOME}（装法见 docs/engineering.md「录音」）')
            os.execv(py, [py, *sys.argv])
    main()

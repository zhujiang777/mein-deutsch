#!/usr/bin/env python3
"""把 audio/story/ 里的录音调到差不多一样响（每句之间、每个角色之间）。

做法：只改 mp3 每一帧里的“总音量”数字（每格 1.5 分贝），不重新压缩：音质不变、文件大小不变、可以原样调回去。
新录了音之后再跑一次就行；已经够接近的不会动。最响的地方会留余量，不会破音。

用法: python3 tools/level_audio.py --dry    # 只看会动多少条
      python3 tools/level_audio.py          # 调
      python3 tools/level_audio.py --only a1b2c3,d4e5f6
只在 Mac 上能跑（用系统自带的 afconvert 量响度）。
"""
import array, collections, json, math, os, statistics, subprocess, sys, tempfile, wave
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'audio', 'story')
SCRIPT = os.path.join(ROOT, 'tools', 'voice-script.json')
TARGET = -20.0   # 说话部分的平均响度（分贝）
PEAK = -1.0      # 最响的一下不超过这里
STEP = 1.505     # 一格多少分贝（20·log10(2) / 4）
RATES = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320]
HZ = [44100, 48000, 32000]


def frames(b):
    """每一帧的起点、边信息的起点、声道数。只认 MPEG-1 Layer III（我们的录音都是）。"""
    i, out = 0, []
    if b[:3] == b'ID3':
        i = 10 + (b[6] << 21 | b[7] << 14 | b[8] << 7 | b[9])
    while i + 4 <= len(b):
        if b[i] != 0xFF or b[i + 1] & 0xFE != 0xFA:
            if b[i:i + 3] == b'TAG': break
            i += 1; continue
        br, sr = b[i + 2] >> 4, b[i + 2] >> 2 & 3
        if br in (0, 15) or sr == 3: i += 1; continue
        size = 144000 * RATES[br] // HZ[sr] + (b[i + 2] >> 1 & 1)
        if i + size > len(b): break
        out.append((i, i + 4 + (0 if b[i + 1] & 1 else 2), 1 if b[i + 3] >> 6 == 3 else 2, not b[i + 1] & 1))
        i += size
    return out


def shift(b, steps):
    b = bytearray(b)
    for _, side, ch, crc in frames(b):
        if crc: raise ValueError('带校验码的录音，不改')
        bit = side * 8 + (18 if ch == 1 else 20)
        for g in range(2 * ch):
            p = bit + g * 59 + 21
            word = int.from_bytes(b[p // 8:p // 8 + 2], 'big'); off = 8 - p % 8
            gain = word >> off & 0xFF
            if gain: word = word & ~(0xFF << off) | max(1, min(255, gain + steps)) << off
            b[p // 8:p // 8 + 2] = word.to_bytes(2, 'big')
    return bytes(b)


def measure(path, tmp):
    wav = os.path.join(tmp, os.path.basename(path) + '.wav')
    subprocess.run(['afconvert', '-f', 'WAVE', '-d', 'LEI16@22050', '-c', '1', path, wav], check=True, capture_output=True)
    with wave.open(wav) as w: a = array.array('h', w.readframes(w.getnframes()))
    os.remove(wav)
    n = 441
    fr = [sum(x * x for x in a[k:k + n]) / n for k in range(0, len(a) - n, n)]
    top = max(fr, default=0)
    if top < 100: return None
    voiced = [x for x in fr if x > top * 0.003]
    return 10 * math.log10(sum(voiced) / len(voiced) / 32768 ** 2), 20 * math.log10(max(abs(x) for x in a) / 32768)


def main():
    who = {it['id']: role for role, v in json.load(open(SCRIPT))['voices'].items() for it in v['items']}
    only = set(sys.argv[sys.argv.index('--only') + 1].split(',')) if '--only' in sys.argv else None
    ids = [i for i in who if os.path.exists(os.path.join(OUT, i + '.mp3')) and (not only or i in only)]
    before, after, moved = collections.defaultdict(list), collections.defaultdict(list), 0
    with tempfile.TemporaryDirectory() as tmp:
        def work(i):
            path = os.path.join(OUT, i + '.mp3'); m = measure(path, tmp)
            if not m: return i, None, 0
            steps = min(round((TARGET - m[0]) / STEP), math.floor((PEAK - m[1]) / STEP)) if TARGET > m[0] else round((TARGET - m[0]) / STEP)
            if steps and '--dry' not in sys.argv:
                data = open(path, 'rb').read(); new = shift(data, steps); assert len(new) == len(data)
                with open(path, 'wb') as fh: fh.write(new)
            return i, m, steps
        with ThreadPoolExecutor(6) as ex:
            for i, m, steps in ex.map(work, ids):
                if not m: print('太安静，没动', i); continue
                before[who[i]].append(m[0]); after[who[i]].append(m[0] + steps * STEP); moved += bool(steps)
    print(f'{len(ids)} 条里{"会" if "--dry" in sys.argv else ""}调整 {moved} 条')
    for r in before:
        f = lambda v: f'{statistics.mean(v):.1f}（最轻 {min(v):.1f}，最响 {max(v):.1f}）'
        print(f'  {r}: {f(before[r])} → {f(after[r])}')


if __name__ == '__main__':
    main()

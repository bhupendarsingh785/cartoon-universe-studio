#!/usr/bin/env python3
"""VAD TIMELINE — audio se ASLI line timing nikaalo.

Problem: shots line ki "maani hui" duration se bante hain. Audio me 600ms ke gaps hain,
to 76% shots chup jagah par shuru hote hain (visual badal jaata hai, koi bolta nahi).

Hal: audio ko suno (energy VAD), speech segments nikalo, aur script ki lines ko
un segments par baanto — jitna bolne me laga, utna hi shot.
"""
import json, subprocess, sys
from pathlib import Path
import numpy as np
from imageio_ffmpeg import get_ffmpeg_exe

FF = get_ffmpeg_exe()
SR = 16000
WIN = 0.05          # 50ms window
THR = 0.012         # RMS se neeche = chup
MIN_GAP = 0.15      # itne se bada gap = line ke beech ka break
MIN_SEG = 0.08      # itna chhota segment = shor, chhod do


def load_audio(path):
    r = subprocess.run([FF, "-v", "quiet", "-i", str(path), "-ac", "1", "-ar", str(SR),
                        "-f", "s16le", "-"], capture_output=True)
    return np.frombuffer(r.stdout, dtype=np.int16).astype(np.float32) / 32768


def segments(y):
    w = int(SR * WIN); n = len(y) // w
    rms = np.array([np.sqrt((y[i*w:(i+1)*w]**2).mean()) for i in range(n)])
    sil = rms < THR
    segs, i = [], 0
    while i < n:
        if not sil[i]:
            j = i
            while j < n and not sil[j]:
                j += 1
            a, b = i * WIN, j * WIN
            if b - a >= MIN_SEG:
                segs.append([a, b])
            i = j
        else:
            i += 1
    # chhote gap jodo (ek hi line ke andar ka saans)
    merged = []
    for s in segs:
        if merged and s[0] - merged[-1][1] < MIN_GAP:
            merged[-1][1] = s[1]
        else:
            merged.append(s)
    return merged


def split_to_lines(segs, n_lines, texts):
    """segments ko n_lines me baanto — har line ka expected waqt text ki lambai se."""
    # expected: akshar ki ginti ke hisaab se (bolne ki raftaar lagbhag barabar)
    w = np.array([max(1, len(t)) for t in texts], dtype=float)
    w /= w.sum()
    total = sum(b - a for a, b in segs)
    want = w * total

    # DP: segs[i:j] -> line k, cost = |actual - want|
    ns, nl = len(segs), n_lines
    INF = float("inf")
    dp = [[INF] * (ns + 1) for _ in range(nl + 1)]
    cut = [[0] * (ns + 1) for _ in range(nl + 1)]
    dp[0][0] = 0.0
    pref = [0.0]
    for a, b in segs:
        pref.append(pref[-1] + (b - a))
    for k in range(1, nl + 1):
        for j in range(k, ns - (nl - k) + 1):
            best, bi = INF, -1
            for i in range(k - 1, j):
                if dp[k-1][i] == INF:
                    continue
                act = pref[j] - pref[i]
                c = dp[k-1][i] + abs(act - want[k-1])
                if c < best:
                    best, bi = c, i
            dp[k][j] = best; cut[k][j] = bi

    # trace back
    out, j = [], ns
    for k in range(nl, 0, -1):
        i = cut[k][j]
        out.append((segs[i][0], segs[j-1][1]))
        j = i
    return out[::-1]


def main(audio, script_json, out_json):
    y = load_audio(audio)
    total = len(y) / SR
    segs = segments(y)
    lines = json.loads(Path(script_json).read_text(encoding="utf-8"))
    texts = [l["text"] for l in lines]

    if len(segs) < len(lines):
        print(f"❌ segments {len(segs)} < lines {len(lines)} — VAD bahut kathor hai")
        return 1

    spans = split_to_lines(segs, len(lines), texts)
    out = []
    for i, (l, (a, b)) in enumerate(zip(lines, spans)):
        out.append({"i": i, "who": l.get("who"), "text": l["text"],
                    "start": round(a, 3), "end": round(b, 3), "dur": round(b - a, 3)})

    # gap cover — shot agle line ke start tak chale (warna drift)
    for i in range(len(out) - 1):
        out[i]["end"] = out[i + 1]["start"]
        out[i]["dur"] = round(out[i]["end"] - out[i]["start"], 3)
    out[-1]["end"] = round(total, 3)
    out[-1]["dur"] = round(out[-1]["end"] - out[-1]["start"], 3)

    res = {"total": round(total, 3), "segments": len(segs), "lines": out}
    Path(out_json).write_text(json.dumps(res, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"audio {total:.2f}s | segments {len(segs)} | lines {len(out)} -> {out_json}")
    print(f"pehli line: {out[0]['start']:.2f}-{out[0]['end']:.2f}s  {out[0]['text'][:30]}")
    return 0


if __name__ == "__main__":
    import sys as _s
    if "-h" in _s.argv or "--help" in _s.argv:
        print("vad_timeline.py: VAD TIMELINE — audio se ASLI line timing nikaalo.")
        _s.exit(0)

    a = sys.argv[1:]
    if len(a) < 3:
        print("use: vad_timeline.py <audio> <script.json> <out.json>"); sys.exit(2)
    sys.exit(main(*a[:3]))

#!/usr/bin/env python3
"""量 audio/*.wav 的實際長度，輸出 AUDIO_DUR 表（貼回 index.html 用）。
用法：python3 tools/measure_audio.py
"""
import os, subprocess, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
AUDIO = os.path.join(os.path.dirname(HERE), "audio")

def dur(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                          "-of", "default=nw=1:nk=1", path], capture_output=True, text=True).stdout.strip()
    return float(out) if out else 0.0

def main():
    items = []
    for f in sorted(os.listdir(AUDIO)):
        if not f.endswith(".wav") or not re.match(r"^[NV]\d\d\.wav$", f):
            continue
        items.append((f[:-4], round(dur(os.path.join(AUDIO, f)), 2)))
    if not items:
        sys.exit("audio/ 裡沒有 Nxx/Vxx.wav")
    half = (len(items) + 1) // 2
    def row(seq): return ", ".join(f"{k}:{v}" for k, v in seq)
    print("const AUDIO_DUR = {\n  " + row(items[:half]) + ",\n  " + row(items[half:]) + "\n};")
    print(f"\n# 共 {len(items)} 個，總長 {sum(v for _, v in items):.1f} 秒")

if __name__ == "__main__":
    main()

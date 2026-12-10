"""
make_test_plates.py — demo/test ke liye apni (original) plates banao, koi download nahi:
  assets/plates/hero_greenscreen.mp4   green screen par cartoon kirdaar (haath uthata, chalta)
  assets/plates/city_night.png         raat ka shehar (chaand, imaaratein, khidkiyaan)
  assets/plates/haveli_night.png       purani haveli (gumbad, khidkiyaan, chaand)

  python scripts/make_test_plates.py
"""
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
OUT = os.path.join(ROOT, "assets", "plates")
W, H = 1280, 720


def sky(top, bottom):
    y = np.linspace(0, 1, H)[:, None, None]
    a, b = np.array(top, float), np.array(bottom, float)
    return (a * (1 - y) + b * y).repeat(W, 1).astype(np.uint8)


def stars(img, n=220, seed=1):
    rng = np.random.default_rng(seed)
    for _ in range(n):
        x, y = rng.integers(0, W), rng.integers(0, int(H * 0.55))
        img[y, x] = np.minimum(255, img[y, x] + rng.integers(80, 200))
    return img


def city():
    arr = stars(sky((8, 12, 34), (48, 30, 70)))
    im = Image.fromarray(arr)
    d = ImageDraw.Draw(im)
    d.ellipse((980, 70, 1080, 170), fill=(240, 236, 210))
    rng = np.random.default_rng(3)
    for layer, (col, hmin, hmax) in enumerate([((28, 24, 50), 180, 360), ((14, 12, 28), 120, 300)]):
        x = -20
        while x < W:
            bw = int(rng.integers(60, 140))
            bh = int(rng.integers(hmin, hmax))
            top = H - 90 - bh + layer * 40
            d.rectangle((x, top, x + bw, H), fill=col)
            for wy in range(top + 14, H - 100, 22):
                for wx in range(x + 10, x + bw - 12, 18):
                    if rng.random() < 0.35:
                        c = (255, 214, 120) if rng.random() < 0.8 else (140, 200, 255)
                        d.rectangle((wx, wy, wx + 8, wy + 12), fill=c)
            x += bw + int(rng.integers(4, 20))
    d.rectangle((0, H - 90, W, H), fill=(22, 20, 26))
    return im.filter(ImageFilter.GaussianBlur(0.6))


def haveli():
    arr = stars(sky((6, 8, 20), (40, 36, 52)), seed=7)
    im = Image.fromarray(arr)
    d = ImageDraw.Draw(im)
    d.ellipse((140, 60, 250, 170), fill=(230, 228, 214))
    base = (20, 16, 18)
    d.rectangle((300, 330, 980, 640), fill=base)                 # mukhya imaarat
    d.rectangle((250, 260, 380, 640), fill=base)                 # burj
    d.rectangle((900, 260, 1030, 640), fill=base)
    for cx in (315, 965):
        d.ellipse((cx - 70, 200, cx + 70, 320), fill=base)       # gumbad
        d.rectangle((cx - 3, 160, cx + 3, 205), fill=base)
    d.ellipse((560, 230, 720, 380), fill=base)
    rng = np.random.default_rng(9)
    for wx in range(340, 950, 70):
        for wy in (400, 500):
            lit = rng.random() < 0.25
            c = (255, 170, 70) if lit else (8, 8, 10)
            d.rounded_rectangle((wx, wy, wx + 34, wy + 60), 14, fill=c)
    d.rounded_rectangle((600, 520, 680, 640), 30, fill=(4, 4, 6))  # darwaza
    d.rectangle((0, 630, W, H), fill=(14, 12, 12))
    for x in range(0, W, 6):                                       # sookhi ghaas
        h = int(rng.integers(4, 18))
        d.line((x, 632, x + int(rng.integers(-3, 4)), 632 - h), fill=(24, 22, 18))
    return im.filter(ImageFilter.GaussianBlur(0.5))


def hero_frame(t, Wv=960, Hv=540):
    """Green screen par saaf cartoon kirdaar. t sec. Haath t=1.0 ke baad aage uthta hai."""
    im = Image.new("RGB", (Wv, Hv), (0, 177, 64))
    d = ImageDraw.Draw(im)
    cx = int(Wv * 0.32 + 18 * np.sin(t * 1.3))
    bob = int(5 * np.sin(t * 6))
    ground = int(Hv * 0.93)
    skin, shirt, pant = (231, 182, 140), (200, 40, 50), (40, 50, 90)
    # pair
    for s in (-1, 1):
        d.rounded_rectangle((cx + s * 22 - 14, ground - 120, cx + s * 22 + 14, ground), 8, fill=pant)
    # dhad
    d.rounded_rectangle((cx - 55, ground - 250 + bob, cx + 55, ground - 110 + bob), 30, fill=shirt)
    # haath: ek neeche, ek uthta hua (power pose)
    raise_u = np.clip((t - 1.0) / 0.4, 0, 1)
    sx, sy = cx + 50, ground - 225 + bob
    ex = sx + int(40 + 70 * raise_u)
    ey = sy + int(70 - 75 * raise_u)
    d.line((sx, sy, ex, ey), fill=shirt, width=26)
    d.ellipse((ex - 16, ey - 16, ex + 16, ey + 16), fill=skin)
    d.line((cx - 50, ground - 225 + bob, cx - 75, ground - 140 + bob), fill=shirt, width=26)
    d.ellipse((cx - 91, ground - 156 + bob, cx - 59, ground - 124 + bob), fill=skin)
    # sir
    hy = ground - 300 + bob
    d.ellipse((cx - 48, hy - 50, cx + 48, hy + 50), fill=skin)
    d.chord((cx - 50, hy - 58, cx + 50, hy + 10), 180, 360, fill=(30, 22, 18))   # baal
    blink = (t % 2.7) < 0.12
    for s in (-1, 1):
        ex2 = cx + s * 18
        if blink:
            d.line((ex2 - 8, hy + 2, ex2 + 8, hy + 2), fill=(20, 20, 20), width=3)
        else:
            d.ellipse((ex2 - 9, hy - 8, ex2 + 9, hy + 10), fill=(255, 255, 255))
            d.ellipse((ex2 - 4, hy - 3, ex2 + 5, hy + 6), fill=(20, 20, 20))
    d.arc((cx - 18, hy + 8, cx + 18, hy + 30), 20, 160, fill=(120, 40, 40), width=4)
    return np.asarray(im)


def hero_video(path, dur=4.0, fps=24):
    import subprocess, shutil, os

    def _ff():
        q = shutil.which("ffmpeg")
        if q: return q
        try:
            from imageio_ffmpeg import get_ffmpeg_exe
            return get_ffmpeg_exe()
        except Exception:
            return "ffmpeg"

    FFMPEG = _ff()
    Wv, Hv = 960, 540
    p = subprocess.Popen([FFMPEG, "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{Wv}x{Hv}",
                          "-r", str(fps), "-i", "-", "-c:v", "libx264", "-preset", "veryfast", "-crf", "16",
                          "-pix_fmt", "yuv420p", path], stdin=subprocess.PIPE)
    for i in range(int(dur * fps)):
        p.stdin.write(hero_frame(i / fps, Wv, Hv).tobytes())
    p.stdin.close()
    p.wait()


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    city().save(os.path.join(OUT, "city_night.png"))
    haveli().save(os.path.join(OUT, "haveli_night.png"))
    hero_video(os.path.join(OUT, "hero_greenscreen.mp4"))
    print("ban gaye:", sorted(os.listdir(OUT)))

"""
io.py — video/photo padhna-likhna ffmpeg ke zariye (phone par Termux mein bhi ffmpeg hai).

  probe(path)              -> {w, h, fps, duration, has_audio}
  read_frames(path, ...)   -> frames ek-ek karke (float RGB), chahe video ho ya photo
  Writer(path, w, h, fps)  -> frames likho; close() par mp4 (H.264, sab jagah chalta hai)
  extract_audio / mux_audio
  make_plate(spec, ...)    -> plate na ho to rang/gradient/photo se 'plate' (background) banao
"""
import json
import os
import shutil
import subprocess

import numpy as np

from .img import from_u8, to_u8, hex_rgb, resize

def _find_ffmpeg():
    """PATH -> imageio_ffmpeg -> system paths. Warna phone/GitHub par fail."""
    p = shutil.which("ffmpeg")
    if p:
        return p
    try:
        from imageio_ffmpeg import get_ffmpeg_exe
        return get_ffmpeg_exe()
    except Exception:
        pass
    for c in ("/usr/bin/ffmpeg", "/usr/local/bin/ffmpeg", "/opt/homebrew/bin/ffmpeg"):
        if os.path.exists(c):
            return c
    return "ffmpeg"


FFMPEG = _find_ffmpeg()
def _find_ffprobe():
    p = shutil.which("ffprobe")
    if p:
        return p
    try:
        from imageio_ffmpeg import get_ffmpeg_exe
        cand = get_ffmpeg_exe().replace("ffmpeg", "ffprobe")
        if os.path.exists(cand):
            return cand
    except Exception:
        pass
    for c in ("/usr/bin/ffprobe", "/usr/local/bin/ffprobe"):
        if os.path.exists(c):
            return c
    return "ffprobe"


FFPROBE = _find_ffprobe()
IMAGE_EXT = (".png", ".jpg", ".jpeg", ".webp", ".bmp")


def probe(path):
    """ffprobe se; na mile/na chale to ffmpeg -i se. Phone par ffprobe nahi hota."""
    try:
        r = subprocess.run([FFPROBE, "-v", "error", "-show_streams", "-show_format",
                            "-of", "json", path], capture_output=True, text=True, timeout=60)
        if r.returncode == 0 and r.stdout.strip():
            d = json.loads(r.stdout)
            v = next((x for x in d["streams"] if x["codec_type"] == "video"), None)
            if v is None:
                raise ValueError(f"{path}: video stream nahi mila")
            num, den = (v.get("r_frame_rate") or "25/1").split("/")
            fps = float(num) / max(1.0, float(den))
            dur = float(d["format"].get("duration", v.get("duration", 0)) or 0)
            rot = 0
            for sd in v.get("side_data_list", []) or []:
                if "rotation" in sd:
                    rot = int(sd["rotation"])
            w, h = int(v["width"]), int(v["height"])
            if abs(rot) in (90, 270):
                w, h = h, w
            return {"w": w, "h": h, "fps": fps, "duration": dur,
                    "has_audio": any(x["codec_type"] == "audio" for x in d["streams"])}
    except (FileNotFoundError, subprocess.SubprocessError, ValueError, KeyError):
        pass

    # fallback — ffmpeg -i ki stderr se padho
    r = subprocess.run([FFMPEG, "-i", path], capture_output=True, text=True, timeout=60)
    import re as _re
    if "No such file" in r.stderr or not r.stderr.strip():
        raise FileNotFoundError(f"{path}: nahi mila")
    d = _re.search(r"Duration:\s*(\d+):(\d+):(\d+\.\d+)", r.stderr)
    dur = (int(d.group(1)) * 3600 + int(d.group(2)) * 60 + float(d.group(3))) if d else 0.0
    v = _re.search(r"Video:.*?[ ,](\d{2,5})x(\d{2,5})", r.stderr)
    w, h = (int(v.group(1)), int(v.group(2))) if v else (0, 0)
    f = _re.search(r"(\d+(?:\.\d+)?)\s*fps", r.stderr)
    fps = float(f.group(1)) if f else 25.0
    return {"w": w, "h": h, "fps": fps, "duration": dur, "has_audio": "Audio:" in r.stderr}


def read_frames(path, w, h, fps, max_frames=None, start=0.0):
    """Video ko (w,h,fps) par laakar frame dene wala generator. Photo ho to wahi baar-baar."""
    if path.lower().endswith(IMAGE_EXT):
        img = load_image(path, w, h)
        n = 0
        while max_frames is None or n < max_frames:
            yield img.copy()
            n += 1
        return
    cmd = [FFMPEG, "-v", "error", "-ss", str(start), "-i", path, "-vf",
           f"fps={fps},scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h}",
           "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]
    p = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)   # (jaldi band karne par "broken pipe" shor nahi)
    size = w * h * 3
    n = 0
    last = None
    try:
        while max_frames is None or n < max_frames:
            buf = p.stdout.read(size)
            if len(buf) < size:
                break
            last = from_u8(np.frombuffer(buf, np.uint8).reshape(h, w, 3))
            yield last
            n += 1
    finally:
        p.stdout.close()
        p.terminate()
        p.wait()
    # video chhoti ho aur shot lamba: aakhri frame rok kar do (freeze)
    while last is not None and max_frames is not None and n < max_frames:
        yield last.copy()
        n += 1


def load_image(path, w=None, h=None, alpha=False):
    from PIL import Image
    im = Image.open(path).convert("RGBA" if alpha else "RGB")
    arr = from_u8(np.asarray(im))
    if w and h:
        # cover-fit + beech se kaato (khinchaav nahi)
        ih, iw = arr.shape[:2]
        s = max(w / iw, h / ih)
        arr = resize(arr, (int(np.ceil(iw * s)), int(np.ceil(ih * s))))
        y0 = (arr.shape[0] - h) // 2
        x0 = (arr.shape[1] - w) // 2
        arr = arr[y0:y0 + h, x0:x0 + w]
    return arr


class Writer:
    def __init__(self, path, w, h, fps, crf=18, preset="veryfast"):
        os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
        self.path = path
        self.p = subprocess.Popen(
            [FFMPEG, "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{w}x{h}",
             "-r", str(fps), "-i", "-", "-c:v", "libx264", "-preset", preset, "-crf", str(crf),
             "-pix_fmt", "yuv420p", "-movflags", "+faststart", path],
            stdin=subprocess.PIPE)
        self.n = 0

    def write(self, frame):
        self.p.stdin.write(to_u8(frame).tobytes())
        self.n += 1

    def close(self):
        self.p.stdin.close()
        rc = self.p.wait()
        if rc != 0:
            raise RuntimeError(f"ffmpeg video likhne mein fail (code {rc})")
        return self.path


def extract_audio(path, sr=44100, start=0.0, duration=None):
    """Video ki aawaz -> numpy stereo (n, 2). Aawaz na ho to None."""
    cmd = [FFMPEG, "-v", "error", "-ss", str(start), "-i", path]
    if duration:
        cmd += ["-t", str(duration)]
    cmd += ["-vn", "-f", "s16le", "-ac", "2", "-ar", str(sr), "-"]
    r = subprocess.run(cmd, capture_output=True)
    if r.returncode != 0 or not r.stdout:
        return None
    return np.frombuffer(r.stdout, np.int16).reshape(-1, 2).astype(np.float32) / 32768.0


def mux_audio(video_path, audio, sr, out_path):
    """Video + numpy aawaz -> final mp4 (AAC)."""
    tmp = out_path + ".tmp.wav"
    from scipy.io import wavfile
    wavfile.write(tmp, sr, (np.clip(audio, -1, 1) * 32767).astype(np.int16))
    tmp_out = out_path + ".tmp.mp4"
    subprocess.run([FFMPEG, "-v", "error", "-y", "-i", video_path, "-i", tmp, "-c:v", "copy",
                    "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", tmp_out],
                   check=True)
    os.replace(tmp_out, out_path)
    os.remove(tmp)


def make_plate(spec, w, h):
    """
    plate na ho to:
      {color: "#101820"}                       sthir rang
      {gradient: ["#0b1026", "#3a1c4a"]}       upar se neeche
      {image: path}                            photo
    """
    if "image" in spec:
        return load_image(spec["image"], w, h)
    if "gradient" in spec:
        a, b = hex_rgb(spec["gradient"][0]), hex_rgb(spec["gradient"][1])
        y = np.linspace(0, 1, h, dtype=np.float32)[:, None, None]
        return np.broadcast_to(a * (1 - y) + b * y, (h, w, 3)).astype(np.float32).copy()
    return np.broadcast_to(hex_rgb(spec.get("color", "#000000")), (h, w, 3)).astype(np.float32).copy()

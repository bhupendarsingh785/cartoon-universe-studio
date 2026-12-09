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
import os
import shutil
import subprocess

import numpy as np

from .img import from_u8, to_u8, hex_rgb, resize

def _find_ffmpeg():
    """PATH -> imageio_ffmpeg -> system paths (phone/GitHub par ffmpeg PATH me nahi hota)."""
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


def _rate(s):
    try:
        num, den = str(s).split("/")
        return float(num) / float(den) if float(den) else 0.0
    except (ValueError, ZeroDivisionError):
        return 0.0


def probe(path):
    r = None
    try:
        r = subprocess.run([FFPROBE, "-v", "error", "-show_streams", "-show_format", "-of", "json", path],
                           capture_output=True, text=True, timeout=60)
    except (FileNotFoundError, subprocess.SubprocessError):
        r = None
    if r is None or r.returncode != 0 or not r.stdout.strip():
        # ffprobe na mile/chale — ffmpeg -i se padho (phone par ffprobe nahi hota)
        rr = subprocess.run([FFMPEG, "-i", path], capture_output=True, text=True, timeout=60)
        import re as _re
        if "No such file" in rr.stderr:
            raise FileNotFoundError(f"{path}: nahi mila")
        d = _re.search(r"Duration:\s*(\d+):(\d+):(\d+\.\d+)", rr.stderr)
        dur = (int(d.group(1)) * 3600 + int(d.group(2)) * 60 + float(d.group(3))) if d else 0.0
        v = _re.search(r"Video:.*?[ ,](\d{2,5})x(\d{2,5})", rr.stderr)
        if not v:
            raise ValueError(f"{path}: video stream nahi mila")
        w, h = int(v.group(1)), int(v.group(2))
        f = _re.search(r"(\d+(?:\.\d+)?)\s*fps", rr.stderr)
        return {"w": w, "h": h, "fps": float(f.group(1)) if f else 25.0,
                "duration": dur, "has_audio": "Audio:" in rr.stderr}
    d = json.loads(r.stdout or "{}")
    v = next((s for s in d.get("streams", []) if s.get("codec_type") == "video"), None)
    if v is None:
        raise ValueError(f"{path}: video stream nahi mila")
    # phone ki video aksar VFR hoti hai: r_frame_rate kabhi 90000/1 jaisa aata hai -> avg_frame_rate behtar
    fps = 0.0
    for cand in (_rate(v.get("avg_frame_rate")), _rate(v.get("r_frame_rate"))):
        if 1 <= cand <= 120:
            fps = cand
            break
    fps = fps or 25.0
    dur = 0.0
    for cand in (d.get("format", {}).get("duration"), v.get("duration")):
        try:
            dur = float(cand)
            if dur > 0:
                break
        except (TypeError, ValueError):
            pass
    if dur <= 0 and v.get("nb_frames"):
        dur = int(v["nb_frames"]) / fps
    rot = 0
    try:
        rot = int(float((v.get("tags") or {}).get("rotate", 0)))
    except ValueError:
        pass
    for sd in v.get("side_data_list", []) or []:
        if "rotation" in sd:
            rot = int(float(sd["rotation"]))
    w, h = int(v["width"]), int(v["height"])
    if abs(rot) in (90, 270):               # phone ki khadi video
        w, h = h, w
    return {"w": w, "h": h, "fps": fps, "duration": dur,
            "has_audio": any(s["codec_type"] == "audio" for s in d["streams"])}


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
        self.err = open(path + ".log", "w+b")
        self.p = subprocess.Popen(
            [FFMPEG, "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{w}x{h}",
             "-r", str(fps), "-i", "-", "-c:v", "libx264", "-preset", preset, "-crf", str(crf),
             "-pix_fmt", "yuv420p", "-movflags", "+faststart", path],
            stdin=subprocess.PIPE, stderr=self.err)
        self.n = 0

    def _why(self):
        self.err.seek(0)
        return self.err.read().decode(errors="replace").strip()[-400:]

    def write(self, frame):
        try:
            self.p.stdin.write(to_u8(frame).tobytes())
        except (BrokenPipeError, OSError):
            self.p.wait()
            raise RuntimeError(f"ffmpeg beech mein band ho gaya: {self._why() or 'disk bhari?'}") from None
        self.n += 1

    def close(self):
        try:
            self.p.stdin.close()
        except OSError:
            pass
        rc = self.p.wait()
        why = self._why()
        self._cleanup()
        if rc != 0:
            raise RuntimeError(f"ffmpeg video likhne mein fail (code {rc}): {why}")
        return self.path

    def abort(self):
        """Galti/Ctrl-C par: ffmpeg band, adhuri file hatao."""
        try:
            self.p.stdin.close()
        except OSError:
            pass
        self.p.kill()
        self.p.wait()
        self._cleanup()
        if os.path.exists(self.path):
            os.remove(self.path)

    def _cleanup(self):
        try:
            self.err.close()
            os.remove(self.path + ".log")
        except OSError:
            pass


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
    r = subprocess.run([FFMPEG, "-v", "error", "-y", "-i", video_path, "-i", tmp, "-c:v", "copy",
                        "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", tmp_out],
                       capture_output=True, text=True)
    os.remove(tmp)
    if r.returncode != 0:
        raise RuntimeError(f"aawaz jodne mein ffmpeg fail: {r.stderr.strip()[-300:]}")
    os.replace(tmp_out, out_path)


def make_plate(spec, w, h):
    """
    plate na ho to:
      {color: "#101820"}                       sthir rang
      {gradient: ["#0b1026", "#3a1c4a"]}       upar se neeche
      {image: path}                            photo
    """
    bad = set(spec) - {"image", "gradient", "color"}
    if bad:
        raise ValueError(f"anjaan {sorted(bad)} (color / gradient / image)")
    if "image" in spec:
        if not os.path.exists(str(spec["image"])):
            raise ValueError(f"photo nahi mili: {spec['image']}")
        return load_image(spec["image"], w, h)
    if "gradient" in spec:
        a, b = hex_rgb(spec["gradient"][0]), hex_rgb(spec["gradient"][1])
        y = np.linspace(0, 1, h, dtype=np.float32)[:, None, None]
        return np.broadcast_to(a * (1 - y) + b * y, (h, w, 3)).astype(np.float32).copy()
    return np.broadcast_to(hex_rgb(spec.get("color", "#000000")), (h, w, 3)).astype(np.float32).copy()

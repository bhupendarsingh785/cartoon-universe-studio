"""
matte.py — insaan (ya mukhya cheez) ko background se alag karna. Bina GPU, ONNX Runtime CPU par.

Models (GitHub release se apne aap download, HF token nahi chahiye):
  rvm    : RobustVideoMatting MobileNetV3 (15 MB). VIDEO ke liye best: pichhle frames yaad rakhta
           hai (recurrent), isliye matte jhilmilata nahi. Baal tak ka naram kinaara.
  u2netp : rembg ka chhota U2-Net (4.5 MB). Photo/koi bhi cheez (sirf insaan nahi).
  chroma : green/blue screen — koi model nahi, sabse tez aur saaf (agar screen ke saamne shoot kiya)

ASTRA_MODEL_DIR se models ka folder badal sakte ho (default: models/).
"""
import os
import urllib.request

import numpy as np

from .img import resize, blur

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODEL_DIR = os.environ.get("ASTRA_MODEL_DIR", os.path.join(ROOT, "models"))
URLS = {
    "rvm": ("rvm_mobilenetv3_fp32.onnx",
            "https://github.com/PeterL1n/RobustVideoMatting/releases/download/v1.0.0/rvm_mobilenetv3_fp32.onnx"),
    "u2netp": ("u2netp.onnx", "https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx"),
}


def model_path(name):
    fname, url = URLS[name]
    p = os.path.join(MODEL_DIR, fname)
    if not os.path.exists(p):
        os.makedirs(MODEL_DIR, exist_ok=True)
        print(f"  [matte] {fname} download ho raha hai (ek baar)...")
        download(url, p)
    return p


def download(url, path, tries=3, min_bytes=100_000):
    """Timeout + 3 koshish + adhuri file kabhi model na bane (.part -> poora hone par hi naam badle)."""
    import socket
    import time
    last = None
    for k in range(tries):
        try:
            with urllib.request.urlopen(url, timeout=60) as r, open(path + ".part", "wb") as f:
                while True:
                    b = r.read(1 << 20)
                    if not b:
                        break
                    f.write(b)
            if os.path.getsize(path + ".part") < min_bytes:
                raise IOError("file bahut chhoti aayi (download adhura)")
            os.replace(path + ".part", path)
            return path
        except (OSError, socket.timeout) as e:
            last = e
            time.sleep(2 * (k + 1))
    if os.path.exists(path + ".part"):
        os.remove(path + ".part")
    raise RuntimeError(f"model download nahi hua ({url}): {last}. Internet dekho, ya file khud {path} par rakho. "
                       f"Green screen ho to matte: {{model: chroma}} se bina model ke chalta hai")


def _session(path):
    import onnxruntime as ort
    so = ort.SessionOptions()
    so.intra_op_num_threads = max(1, os.cpu_count() or 1)
    so.log_severity_level = 3
    return ort.InferenceSession(path, so, providers=["CPUExecutionProvider"])


class Matter:
    def __init__(self, model="rvm", work_width=512, **chroma):
        """chroma ke liye: key, tolerance, softness, spill (shot YAML: matte: {model: chroma, key: ...})"""
        self.model = model
        self.work_width = work_width
        self.chroma = chroma
        self.sess = None
        self.rec = None
        if model in URLS:
            self.sess = _session(model_path(model))

    def reset(self):
        self.rec = None

    def alpha(self, frame):
        """frame (H,W,3) 0..1 -> alpha (H,W) 0..1"""
        if self.model == "rvm":
            return self._rvm(frame)
        if self.model == "u2netp":
            return self._u2net(frame)
        if self.model == "chroma":
            return chroma_key(frame, **self.chroma)[0]
        raise ValueError(f"matte model '{self.model}' nahi hai (rvm / u2netp / chroma)")

    def _rvm(self, frame):
        H, W = frame.shape[:2]
        ww = min(self.work_width, W) // 16 * 16
        hh = max(16, int(round(H * ww / W / 16)) * 16)
        x = resize(frame, (ww, hh)).transpose(2, 0, 1)[None].astype(np.float32)
        if self.rec is None:
            self.rec = [np.zeros((1, 1, 1, 1), np.float32)] * 4
        out = self.sess.run(None, {"src": x, "r1i": self.rec[0], "r2i": self.rec[1], "r3i": self.rec[2],
                                   "r4i": self.rec[3], "downsample_ratio": np.array([0.5], np.float32)})
        self.rec = out[2:6]
        return np.clip(resize(out[1][0, 0], (W, H)), 0, 1)

    def _u2net(self, frame):
        H, W = frame.shape[:2]
        x = resize(frame, (320, 320))
        x = x / max(1e-6, x.max())
        x = (x - np.array([0.485, 0.456, 0.406], np.float32)) / np.array([0.229, 0.224, 0.225], np.float32)
        inp = self.sess.get_inputs()[0].name
        pred = self.sess.run(None, {inp: x.transpose(2, 0, 1)[None].astype(np.float32)})[0][0, 0]
        pred = (pred - pred.min()) / max(1e-6, pred.max() - pred.min())
        return np.clip(resize(pred, (W, H)), 0, 1)


def chroma_key(frame, key="#00b140", tolerance=0.18, softness=0.12, spill=0.8):
    """
    Green/blue screen hatao. Returns (alpha, saaf_rang).
    tolerance: key rang se kitna paas = background. softness: kinaare ki narmi.
    spill: kinaaron par hara 'rissaav' hatao (balon par hari chamak).
    """
    from .img import hex_rgb
    k = hex_rgb(key)
    # rang ki doori sirf 'chroma' mein (roshni/chhaya se fark na pade): YCbCr jaisa
    def cbcr(c):
        y = c[..., 0] * 0.299 + c[..., 1] * 0.587 + c[..., 2] * 0.114
        return np.stack([c[..., 2] - y, c[..., 0] - y], -1)
    d = np.linalg.norm(cbcr(frame) - cbcr(k[None, None, :]), axis=-1)
    alpha = np.clip((d - tolerance) / max(1e-4, softness), 0, 1)
    out = frame.copy()
    if spill > 0:
        g = int(np.argmax(k))                       # key ka mukhya channel (hara=1, neela=2)
        others = [c for c in range(3) if c != g]
        lim = np.maximum(out[..., others[0]], out[..., others[1]])
        out[..., g] = out[..., g] - (np.maximum(out[..., g] - lim, 0) * spill)
    return alpha.astype(np.float32), out


def refine(alpha, shrink=0.0, feather=1.0):
    """Matte ke kinaare: thoda andar (shrink, pixels) + naram (feather)."""
    a = alpha
    if shrink > 0:
        a = np.clip((blur(a, shrink) - 0.5) * 2 + 0.5, 0, 1)
    if feather > 0:
        a = blur(a, feather)
    return a

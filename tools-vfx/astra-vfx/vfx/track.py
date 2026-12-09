"""
track.py — effect ko kisi cheez ke saath chipkana (chehra, aankh, haath, koi bhi bindu, insaan).

Naam (shot YAML ke pos/from/to mein):
  face, face.center, face.top, face.left_eye, face.right_eye, face.eyes, face.mouth, face.nose, face.chin
      -> YuNet (OpenCV ka DNN face detector, 227 KB, GitHub se ek baar download): chehra + asli
         aankh/naak/munh ke points. Na mile to purana Haar (agar OpenCV mein ho).
         Chehra kho jaaye to 0.5 sec purani jagah, phir None (effect us pal ruk jaata hai).
         Jhilmil kam karne ke liye smoothing. (left_eye = tasveer mein baayein wali aankh)
  person.top, person.center, person.left, person.right, person.bottom
      -> insaan ke matte se (matte.py)
  point:naam
      -> shot mein `points: {haath: [0.3, 0.6]}` do; pehle frame se Lucas-Kanade optical flow
         us bindu ko har frame follow karta hai (koi bhi cheez: haath, gaadi, gend)
"""
import numpy as np

from .img import HAS_CV2, to_u8, luminance

if HAS_CV2:
    import cv2
    try:                                    # OpenCV 5 ke DNN ki faaltu WARN lines band
        cv2.utils.logging.setLogLevel(cv2.utils.logging.LOG_LEVEL_ERROR)
    except Exception:  # noqa: BLE001
        pass

_WARNED = False
YUNET_URL = ("https://media.githubusercontent.com/media/opencv/opencv_zoo/main/models/"
             "face_detection_yunet/face_detection_yunet_2023mar.onnx")


class Tracker:
    def __init__(self, W, H, points, ctx):
        self.W, self.H = W, H
        self.ctx = ctx
        self.face = None            # smoothed [x, y, w, h, le_x, le_y, re_x, re_y, nose_x, nose_y, mouth_x, mouth_y]
        self.face_age = 99.0
        self.points = {k: np.array([v[0] * W, v[1] * H], np.float32) for k, v in (points or {}).items()}
        self.vel = {}
        self.lost = {}
        self.prev_gray = None
        self.frame_i = -1
        self.cascade = None
        self.yunet = None
        self.want_face = bool(getattr(ctx, "needs_face", False))
        self.warned = False

    def update(self, plate, i):
        if i == self.frame_i:
            return
        self.frame_i = i
        gray = to_u8(luminance(plate))
        if not HAS_CV2:
            global _WARNED
            if not self.warned and not _WARNED:
                _WARNED = True
                print("  [track] OpenCV nahi mila: face tracking band, points apni jagah ruke rahenge (pip install opencv-python-headless)")
                self.warned = True
            return
        if self.want_face:
            self._face(plate, gray)
        if self.points and self.prev_gray is not None:
            names = list(self.points)
            p0 = np.array([self.points[n] for n in names], np.float32).reshape(-1, 1, 2)
            lk = dict(winSize=(31, 31), maxLevel=3,
                      criteria=(cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 30, 0.01))
            p1, st, _ = cv2.calcOpticalFlowPyrLK(self.prev_gray, gray, p0, None, **lk)
            # aage-peeche jaanch (forward-backward): ulta track karke wapas usi jagah aaye tabhi bharosa
            pb, st2, _ = cv2.calcOpticalFlowPyrLK(gray, self.prev_gray, p1, None, **lk)
            fb = np.linalg.norm((pb - p0).reshape(-1, 2), axis=1)
            tol = max(1.5, 0.004 * max(self.W, self.H))
            for n, q, ok, ok2, e in zip(names, p1.reshape(-1, 2), st.reshape(-1), st2.reshape(-1), fb):
                old = self.points[n]
                if ok and ok2 and e < tol:
                    self.vel[n] = self.vel.get(n, np.zeros(2, np.float32)) * 0.5 + (q - old) * 0.5
                    self.lost[n] = 0
                    self.points[n] = q
                else:
                    # bindu kho gaya (haath dhundhla/chhup gaya): pichhli raftaar se aage (thodi der), phir ruk jao
                    self.lost[n] = self.lost.get(n, 0) + 1
                    v = self.vel.get(n, np.zeros(2, np.float32)) * (0.8 ** self.lost[n])
                    self.points[n] = old + v
                p = self.points[n]
                self.points[n] = np.array([np.clip(p[0], 0, self.W - 1), np.clip(p[1], 0, self.H - 1)], np.float32)
        self.prev_gray = gray

    def _detector(self):
        if self.yunet is None and self.cascade is None:
            try:
                from .matte import MODEL_DIR
                import os
                p = os.path.join(MODEL_DIR, "face_detection_yunet_2023mar.onnx")
                if not os.path.exists(p):
                    os.makedirs(MODEL_DIR, exist_ok=True)
                    print("  [track] YuNet face model download ho raha hai (227 KB, ek baar)...")
                    from .matte import download
                    download(YUNET_URL, p, min_bytes=100_000)
                self.yunet = cv2.FaceDetectorYN.create(p, "", (320, 320), 0.6, 0.3, 50)
            except Exception as e:
                hc = cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
                c = cv2.CascadeClassifier(hc)
                if c.empty():
                    raise RuntimeError(f"face detector nahi mila (YuNet: {e}; Haar file bhi nahi)")
                self.cascade = c
        return self.yunet or self.cascade

    def _face(self, plate, gray):
        dt = 1.0 / self.ctx.fps
        det = self._detector()
        f = None
        if self.yunet is not None:
            s = min(1.0, 640 / self.W)
            img = to_u8(plate[..., ::-1])                           # BGR
            if s != 1:
                img = cv2.resize(img, None, fx=s, fy=s)
            self.yunet.setInputSize((img.shape[1], img.shape[0]))
            _, faces = self.yunet.detect(img)
            if faces is not None and len(faces):
                b = max(faces, key=lambda r: r[2] * r[3])
                # [x,y,w,h, re(img-left), le(img-right), nose, mouth_r, mouth_l, score]
                mouth = ((b[10] + b[12]) / 2, (b[11] + b[13]) / 2)
                f = np.array([b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7], b[8], b[9],
                              mouth[0], mouth[1]], np.float32) / s
        else:
            s = 0.5 if self.W > 700 else 1.0
            small = cv2.equalizeHist(cv2.resize(gray, None, fx=s, fy=s) if s != 1 else gray)
            faces = det.detectMultiScale(small, 1.15, 5, minSize=(int(48 * s), int(48 * s)))
            if len(faces):
                x, y, w, h = np.array(max(faces, key=lambda r: r[2] * r[3]), np.float32) / s
                f = np.array([x, y, w, h, x + .32 * w, y + .4 * h, x + .68 * w, y + .4 * h,
                              x + .5 * w, y + .6 * h, x + .5 * w, y + .78 * h], np.float32)
        if f is not None:
            if self.face is None or self.face_age > 0.5:
                self.face = f
            else:                                       # smoothing: jhilmil nahi
                jump = np.linalg.norm(f[:2] - self.face[:2]) / max(1.0, self.face[2])
                k = 0.45 if jump < 0.5 else 0.85
                self.face = self.face * (1 - k) + f * k
            self.face_age = 0.0
        else:
            self.face_age += dt

    def get(self, name):
        if name.startswith("point:"):
            p = self.points.get(name[6:])
            return None if p is None else (float(p[0]), float(p[1]))
        if name.startswith("face"):
            self.want_face = True
            if self.face is None or self.face_age > 0.5:
                return None
            x, y, w, h, lx, ly, rx, ry, nx, ny, mx, my = [float(v) for v in self.face]
            part = name.split(".", 1)[1] if "." in name else "center"
            table = {"center": (x + w / 2, y + h / 2), "top": (x + w / 2, y - 0.05 * h),
                     "left_eye": (lx, ly), "right_eye": (rx, ry), "eyes": ((lx + rx) / 2, (ly + ry) / 2),
                     "nose": (nx, ny), "mouth": (mx, my), "chin": (x + w / 2, y + 1.02 * h)}
            if part not in table:
                raise ValueError(f"face.{part} nahi hai. Chalne wale: {sorted(table)}")
            return table[part]
        if name == "face_size":
            self.want_face = True
            return None if self.face is None or self.face_age > 0.5 else (float(self.face[2]), float(self.face[3]))
        if name.startswith("person"):
            A = self.ctx.person_alpha()
            m = A > 0.5
            if m.sum() < 50:
                return None
            ys, xs = np.nonzero(m)
            part = name.split(".", 1)[1] if "." in name else "center"
            if part == "center":
                return (float(xs.mean()), float(ys.mean()))
            if part == "top":
                y0 = ys.min()
                sel = ys < y0 + max(3, (ys.max() - y0) * 0.04)
                return (float(xs[sel].mean()), float(y0))
            if part == "bottom":
                return (float(xs.mean()), float(ys.max()))
            if part == "left":
                return (float(xs.min()), float(ys[xs == xs.min()].mean()))
            if part == "right":
                return (float(xs.max()), float(ys[xs == xs.max()].mean()))
            raise ValueError(f"person.{part} nahi hai (center/top/bottom/left/right)")
        raise ValueError(f"anjaan tracker '{name}'")

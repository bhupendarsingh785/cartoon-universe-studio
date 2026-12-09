"""
img.py — tasveer ke buniyaadi kaam. Ek hi jagah, taaki OpenCV ho to tez raasta, na ho (phone)
to numpy/scipy/PIL wala raasta. Baaki saara code sirf yahi functions bulata hai.

Frame ka roop poore system mein:  float32, shape (H, W, 3), RGB, 0..1 (1 se upar = 'HDR' roshni,
                                  jo glow/bloom ke liye kaam aati hai; save se pehle clip).
Mask/alpha:                       float32, shape (H, W), 0..1
"""
import numpy as np

try:
    import cv2
    cv2.setNumThreads(max(1, cv2.getNumberOfCPUs()))
    HAS_CV2 = True
except Exception:  # phone par opencv na ho
    cv2 = None
    HAS_CV2 = False


# ------------------------------------------------------------ rang
def hex_rgb(c):
    """'#ff8800' / 'ff8800' / [1,0.5,0] / 'orange' -> np.array([r,g,b]) 0..1"""
    named = {"white": "#ffffff", "black": "#000000", "red": "#ff2a2a", "green": "#2aff5a",
             "blue": "#3a7bff", "yellow": "#ffe14a", "orange": "#ff8a1e", "purple": "#a24bff",
             "cyan": "#3ff2ff", "pink": "#ff5fc8", "gold": "#ffc83a"}
    if isinstance(c, (list, tuple, np.ndarray)):
        v = np.array(c, np.float32).reshape(-1)
        if v.size != 3:
            raise ValueError(f"rang {list(c)} samajh nahi aaya: [r, g, b] chahiye")
        return v / 255.0 if v.max() > 1.0 else v
    s = named.get(str(c).lower(), str(c)).strip().lstrip("#")
    if len(s) == 3:
        s = "".join(ch * 2 for ch in s)
    try:
        if len(s) != 6:
            raise ValueError
        return np.array([int(s[i:i + 2], 16) / 255.0 for i in (0, 2, 4)], np.float32)
    except ValueError:
        raise ValueError(f"rang '{c}' samajh nahi aaya. '#ff8800' jaisa likho ya naam: {sorted(named)}") from None


def ramp(t, stops):
    """t (array 0..1) -> rang. stops: [(0.0,'#000'), (0.5,'#f80'), (1.0,'#fff')]"""
    t = np.clip(t, 0, 1)
    xs = np.array([s[0] for s in stops], np.float32)
    cs = np.stack([hex_rgb(s[1]) for s in stops])
    out = np.empty(t.shape + (3,), np.float32)
    for ch in range(3):
        out[..., ch] = np.interp(t, xs, cs[:, ch])
    return out


def luminance(img):
    return img[..., 0] * 0.2126 + img[..., 1] * 0.7152 + img[..., 2] * 0.0722


# ------------------------------------------------------------ blur / resize / warp
def blur(img, sigma):
    """Gaussian blur. sigma pixels mein. Bada sigma: chhota karke blur karke wapas bada (tez)."""
    if sigma <= 0.3:
        return img
    if img.ndim == 3 and img.shape[2] == 1:          # cv2 akela channel gira deta hai
        return blur(img[..., 0], sigma)[..., None]
    if sigma > 12:                       # bade blur ko sasta banao
        f = sigma / 6.0
        h, w = img.shape[:2]
        small = resize(img, (max(1, int(w / f)), max(1, int(h / f))))
        return resize(blur(small, 6.0), (w, h))
    if HAS_CV2:
        k = int(sigma * 3) * 2 + 1
        return cv2.GaussianBlur(img, (k, k), sigma, borderType=cv2.BORDER_REFLECT)
    from scipy.ndimage import gaussian_filter
    s = (sigma, sigma, 0) if img.ndim == 3 else (sigma, sigma)
    return gaussian_filter(img, s, mode="reflect").astype(np.float32)


def resize(img, size, nearest=False):
    """size = (W, H)"""
    w, h = int(size[0]), int(size[1])
    if img.shape[1] == w and img.shape[0] == h:
        return img
    if img.ndim == 3 and img.shape[2] == 1:
        return resize(img[..., 0], size, nearest)[..., None]
    if HAS_CV2:
        interp = cv2.INTER_NEAREST if nearest else (cv2.INTER_AREA if w < img.shape[1] else cv2.INTER_LINEAR)
        return cv2.resize(img, (w, h), interpolation=interp)
    from PIL import Image
    chans = [img] if img.ndim == 2 else [img[..., c] for c in range(img.shape[2])]
    res = Image.NEAREST if nearest else Image.BILINEAR
    out = [np.asarray(Image.fromarray(c.astype(np.float32), mode="F").resize((w, h), res)) for c in chans]
    return out[0] if img.ndim == 2 else np.stack(out, axis=-1).astype(np.float32)


def remap(img, map_x, map_y):
    """Har pixel (y,x) par img[map_y, map_x] uthao (distortion/refraction ke liye)."""
    if HAS_CV2:
        return cv2.remap(img, map_x.astype(np.float32), map_y.astype(np.float32),
                         cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    from scipy.ndimage import map_coordinates
    coords = [map_y, map_x]
    if img.ndim == 2:
        return map_coordinates(img, coords, order=1, mode="reflect").astype(np.float32)
    return np.stack([map_coordinates(img[..., c], coords, order=1, mode="reflect")
                     for c in range(img.shape[2])], axis=-1).astype(np.float32)


def warp_affine(img, M, size=None):
    """2x3 matrix se ghumao/khiskao/bada karo."""
    h, w = img.shape[:2]
    size = size or (w, h)
    if HAS_CV2:
        return cv2.warpAffine(img, M.astype(np.float32), size, flags=cv2.INTER_LINEAR,
                              borderMode=cv2.BORDER_REFLECT)
    A = np.vstack([M, [0, 0, 1]])
    inv = np.linalg.inv(A)
    yy, xx = np.mgrid[0:size[1], 0:size[0]].astype(np.float32)
    mx = inv[0, 0] * xx + inv[0, 1] * yy + inv[0, 2]
    my = inv[1, 0] * xx + inv[1, 1] * yy + inv[1, 2]
    return remap(img, mx, my)


def grid(h, w):
    """Normalized coordinates: x 0..1 (left->right), y 0..1 (top->bottom), aspect sahi."""
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    return xx / max(1, w - 1), yy / max(1, h - 1)


# ------------------------------------------------------------ blend
def over(base, rgb, alpha):
    """Aam parat: rgb ko alpha ke saath base ke upar."""
    a = np.asarray(alpha, np.float32)
    a = a[..., None] if a.ndim == 2 else a
    return base * (1 - a) + rgb * a


def add(base, light, amount=1.0):
    """Roshni jodo (aag, bijli, glow): kabhi andhera nahi karta."""
    return base + light * amount


def screen(base, light, amount=1.0):
    l = np.clip(light * amount, 0, 1)
    return 1 - (1 - np.clip(base, 0, None)) * (1 - l) + np.maximum(base - 1, 0)


def multiply(base, shade):
    return base * shade


TONE_KNEE = 0.9


def tonemap(img):
    """
    HDR roshni -> 0..1, camera sensor jaisa:
      1) kisi channel ki 1 se upar wali roshni baaki channels mein bhi failti hai (sensor ka 'bleed') —
         isliye bahut tez rangeen roshni (aag ka dil, beam ka core) safed ho jaati hai, jaisa asli camera mein.
      2) 0.9 tak rang bilkul waise hi (aapki video ke rang nahi badalte), upar naram 'shoulder'.
    """
    excess = np.maximum(img.max(axis=-1, keepdims=True) - 1.0, 0) if img.ndim == 3 else 0.0
    x = img + excess * 0.5
    k = TONE_KNEE
    over1 = np.maximum(x - k, 0)
    return np.minimum(x, k) + (1 - k) * (1 - np.exp(-over1 / (1 - k)))


def illuminate(frame, cx, cy, color, power, radius, scatter=0.12):
    """
    Ek roshni ke srot (aag, portal, beam, bijli) se aas-paas ki cheezon par roshni — physics jaisi:
      roshni = sataha ka rang (albedo) × rang × power × r²/(d² + r²)      (inverse-square)
    Isliye kaali cheez kaali hi rehti hai (purane 'add' mein kaala bhi naarangi ho jaata tha);
    scatter = hawa/dhundh mein bikhri thodi roshni (seedha add).
    """
    H, W = frame.shape[:2]
    if power <= 0 or radius <= 0:
        return frame
    yy, xx = np.ogrid[0:H, 0:W]
    E = (radius * radius) / ((xx - cx) ** 2 + (yy - cy) ** 2 + radius * radius)
    albedo = np.clip(frame, 0, 1)
    c = np.asarray(color, np.float32)
    return frame + (albedo * (1 - scatter) + scatter) * c * (E * power).astype(np.float32)[..., None]


def to_u8(img):
    return (np.clip(img, 0, 1) * 255 + 0.5).astype(np.uint8)


def from_u8(img):
    return img.astype(np.float32) / 255.0


# ------------------------------------------------------------ shapes
def soft_circle(h, w, cx, cy, r, soft=0.5):
    """cx, cy, r pixels mein. soft: kinaare ki narmi (r ka hissa)."""
    yy, xx = np.ogrid[0:h, 0:w]
    d = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2)
    inner = r * (1 - soft)
    return np.clip(1 - (d - inner) / max(1e-3, r - inner), 0, 1).astype(np.float32)


def line_dist(h, w, x0, y0, x1, y1, xx=None, yy=None):
    """Har pixel ki (x0,y0)-(x1,y1) line se doori + line par t (0..1)."""
    if xx is None:
        yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    dx, dy = x1 - x0, y1 - y0
    L2 = dx * dx + dy * dy + 1e-9
    t = np.clip(((xx - x0) * dx + (yy - y0) * dy) / L2, 0, 1)
    px, py = x0 + t * dx, y0 + t * dy
    return np.sqrt((xx - px) ** 2 + (yy - py) ** 2), t


def draw_polyline_glow(h, w, pts, width=2.0, glow=12.0):
    """Points ki line ki 'roshni' map: patla tez core + chauda glow. (bijli, laser)"""
    canvas = np.zeros((h, w), np.float32)
    if HAS_CV2:
        p = np.round(np.asarray(pts) * 4).astype(np.int32)       # 2-bit subpixel
        cv2.polylines(canvas, [p], False, 1.0, thickness=max(1, int(round(width))),
                      lineType=cv2.LINE_AA, shift=2)
    else:
        from PIL import Image, ImageDraw
        im = Image.new("F", (w, h), 0.0)
        ImageDraw.Draw(im).line([tuple(map(float, q)) for q in pts], fill=1.0, width=max(1, int(round(width))))
        canvas = np.asarray(im, np.float32)
    core = canvas
    if glow <= 0:
        return core, np.zeros_like(core)
    # do parat glow: paas ka tez + door ka naram (peak lagbhag 0.6 + 0.25, sigma se aazaad)
    g = blur(core, glow * 0.35) * (glow * 0.35) * 1.5 + blur(core, glow) * glow * 0.35
    return core, g

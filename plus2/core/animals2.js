// PLUS2 — janwar dobara: asli haddi-dhancha (research ke hisaab se)
// * Sharir: ek smooth silhouette (Catmull-Rom spline) — anupaat asli janwar se (L = sharir lambai, H = kandhe tak unchai)
// * Taang: 4 haddi — upar (humerus/femur) → neeche (forearm/tibia) → cannon (metacarpus/metatarsus) → khur/panja
//   ghoda/gaay "khur" (unguligrade) par, kutta/billi "ungliyon" (digitigrade) par chalte hain.
//   pichhla "ulta ghutna" asal me takhna (hock) hai — isliye wahan peeche ki taraf mudta hai.
// * Chaal: walk (LH→LF→RH→RF, duty ~0.65), trot (tirchhe jode, duty ~0.45), gallop (duty ~0.25, hawa me pal)
// * Kaam: stand, walk, trot, run, graze, drink, sit, lie, sleep, roar/bark, look
import { splinePath, fillStroke, taperedPath, ik2, lerp, clamp, ease, hash, shade, ell, shadowEll, rot, OL } from "./geom.js";

// ---------------- sharir ke parameters (x: L ki ikai me, -0.5 = peechha, +0.5 = seena; y: H ki ikai me zameen se unchai)
const B = (o) => Object.assign({ wx: 0.3, wy: 1.0, back: 0.95, croup: 0.98, tail: 0.93, butt: 0.8, thighB: 0.66, hindTop: 0.56, stifle: 0.55, flank: 0.56, belly: 0.52, girth: 0.52, elbow: 0.54, chestB: 0.58, chestF: 0.7, shoulder: 0.8, nbf: 0.9, hump: 0, humpX: 0.25, dewlap: 0 }, o);
function bodyPts(b) {
  const p = [
    [b.wx, b.wy], [0.1, (b.wy + b.back) / 2], [-0.08, b.back], [-0.3, b.croup], [-0.44, (b.croup + b.tail) / 2 + 0.01], [-0.5, b.tail],
    [-0.54, b.butt], [-0.51, b.thighB], [-0.43, b.hindTop], [-0.3, b.stifle], [-0.18, b.flank], [0.0, b.belly], [0.2, b.girth],
    [0.31, b.elbow], [0.4, b.chestB], [0.49, b.chestF], [0.52, b.shoulder], [0.47, b.nbf],
  ];
  if (b.hump) { p.splice(1, 0, [b.humpX, b.wy + b.hump]); p[0] = [b.wx + 0.06, b.wy + b.hump * 0.3]; }
  if (b.dewlap) { const i = p.findIndex((q) => q[0] === 0.49); p.splice(i, 0, [0.46, b.chestB - b.dewlap]); }
  return p;
}

// ---------------- prajatiyan
// legs: root [x,y] (kandha/kulha jod), f = haddiyon ke anupaat, w = chaudai (H ki ikai), foot type
const SP = {
  horse: { fam: "equine", L: 1.6, H: 1.6, col: "#8a5a34", belly: "#a2703f", mane: "#2a1a10", sock: null,
    body: B({}), neck: { len: 0.42, ang: -48, wb: 0.42, wt: 0.17, top: [0.27, 0.99], bot: [0.48, 0.86] }, head: { len: 0.4, flex: 62 },
    front: { root: [0.4, 0.66], f: [0.18, 0.27, 0.2, 0.09], w: [0.16, 0.12, 0.065, 0.055, 0.07], foot: "hoof" },
    hind: { root: [-0.33, 0.78], f: [0.24, 0.28, 0.24, 0.09], w: [0.2, 0.15, 0.07, 0.055, 0.07], foot: "hoof" },
    tail: { root: [-0.5, 0.93], len: 0.48, type: "hair" }, gait: { walk: 0.95, trot: 1.5, run: 2.8 }, spd: [1.6, 3.8, 12] },
  zebra: { base: "horse", col: "#f4f4ef", belly: "#f4f4ef", mane: "#1c1c1c", stripes: "#1c1c1c", H: 1.35, L: 1.4, tail: { root: [-0.5, 0.93], len: 0.42, type: "tuft" } },
  donkey: { base: "horse", col: "#8e8a86", belly: "#d8d4cf", mane: "#4a4642", H: 1.1, L: 1.15, ears: 1.7, head: { len: 0.44, flex: 55 }, tail: { root: [-0.5, 0.93], len: 0.4, type: "tuft" } },
  cow: { fam: "bovine", L: 1.45, H: 1.3, col: "#f0ebe1", belly: "#f6f2ea", patches: null, muzzle: "#3a3530", horn: "zebu", hornCol: "#d9cdb0",
    body: B({ wx: 0.27, back: 0.97, croup: 1.01, tail: 0.99, butt: 0.83, thighB: 0.62, hindTop: 0.5, stifle: 0.46, flank: 0.44, belly: 0.39, girth: 0.42, elbow: 0.46, chestB: 0.5, chestF: 0.64, shoulder: 0.74, nbf: 0.86, hump: 0.13, humpX: 0.27, dewlap: 0.16 }),
    neck: { len: 0.32, ang: -15, wb: 0.46, wt: 0.3, top: [0.33, 1.02], bot: [0.47, 0.8] }, head: { len: 0.52, flex: 55 },
    front: { root: [0.37, 0.62], f: [0.2, 0.26, 0.17, 0.07], w: [0.17, 0.12, 0.07, 0.06, 0.08], foot: "cloven" },
    hind: { root: [-0.34, 0.75], f: [0.25, 0.27, 0.22, 0.07], w: [0.22, 0.15, 0.07, 0.06, 0.08], foot: "cloven" },
    tail: { root: [-0.5, 0.99], len: 0.7, type: "tuft" }, gait: { walk: 0.85, trot: 1.3, run: 2.2 }, spd: [0.9, 2, 5] },
  buffalo: { base: "cow", col: "#33333b", belly: "#3e3e47", muzzle: "#55555e", horn: "buffalo", hornCol: "#4a4642", L: 1.55, H: 1.3,
    body: B({ wx: 0.27, back: 0.96, croup: 0.98, tail: 0.95, butt: 0.8, thighB: 0.6, hindTop: 0.48, stifle: 0.44, flank: 0.42, belly: 0.36, girth: 0.4, elbow: 0.44, chestB: 0.48, chestF: 0.62, shoulder: 0.74, nbf: 0.86 }) },
  goat: { fam: "caprine", L: 0.78, H: 0.7, col: "#3a3430", belly: "#4a423c", muzzle: "#2a2420", horn: "goat", hornCol: "#8a7a62", beard: true, ears: 1,
    body: B({ wx: 0.3, back: 0.98, croup: 1.0, tail: 1.0, butt: 0.85, thighB: 0.7, hindTop: 0.6, stifle: 0.58, flank: 0.62, belly: 0.55, girth: 0.55, elbow: 0.58, chestB: 0.6, chestF: 0.72, shoulder: 0.8, nbf: 0.9 }),
    neck: { len: 0.36, ang: -52, wb: 0.36, wt: 0.2, top: [0.29, 0.99], bot: [0.48, 0.84] }, head: { len: 0.42, flex: 60 },
    front: { root: [0.4, 0.68], f: [0.19, 0.25, 0.2, 0.08], w: [0.13, 0.09, 0.05, 0.045, 0.06], foot: "cloven" },
    hind: { root: [-0.33, 0.8], f: [0.24, 0.28, 0.23, 0.08], w: [0.17, 0.11, 0.05, 0.045, 0.06], foot: "cloven" },
    tail: { root: [-0.5, 1.0], len: 0.12, type: "flag" }, gait: { walk: 0.9, trot: 1.4, run: 2.4 }, spd: [1, 2.2, 5] },
  deer: { fam: "cervine", L: 1.0, H: 0.95, col: "#b8743a", belly: "#f3e6d2", spots: "#f8efe0", muzzle: "#2a1d18", antler: true,
    body: B({ wx: 0.3, back: 0.98, croup: 1.02, tail: 0.98, butt: 0.85, thighB: 0.7, hindTop: 0.62, stifle: 0.6, flank: 0.66, belly: 0.6, girth: 0.58, elbow: 0.62, chestB: 0.64, chestF: 0.76, shoulder: 0.85, nbf: 0.93 }),
    neck: { len: 0.45, ang: -60, wb: 0.32, wt: 0.14, top: [0.28, 0.99], bot: [0.48, 0.88] }, head: { len: 0.38, flex: 62 },
    front: { root: [0.4, 0.72], f: [0.2, 0.26, 0.24, 0.08], w: [0.12, 0.08, 0.042, 0.038, 0.05], foot: "cloven" },
    hind: { root: [-0.33, 0.84], f: [0.25, 0.3, 0.28, 0.08], w: [0.16, 0.1, 0.045, 0.038, 0.05], foot: "cloven" },
    tail: { root: [-0.5, 0.98], len: 0.14, type: "flag" }, gait: { walk: 1.0, trot: 1.6, run: 3.2 }, spd: [1.3, 3.5, 13] },
  dog: { fam: "canine", L: 0.62, H: 0.55, col: "#c08a55", belly: "#f0dcc0", ears: "erect", nose: "#1d1512",
    body: B({ wx: 0.3, back: 0.97, croup: 0.95, tail: 0.94, butt: 0.86, thighB: 0.74, hindTop: 0.64, stifle: 0.6, flank: 0.7, belly: 0.64, girth: 0.53, elbow: 0.53, chestB: 0.55, chestF: 0.7, shoulder: 0.82, nbf: 0.92 }),
    neck: { len: 0.32, ang: -50, wb: 0.36, wt: 0.22, top: [0.28, 0.99], bot: [0.48, 0.85] }, head: { len: 0.5, flex: 18 },
    front: { root: [0.4, 0.74], f: [0.24, 0.28, 0.13, 0.1], w: [0.17, 0.11, 0.075, 0.07, 0.1], foot: "paw" },
    hind: { root: [-0.33, 0.82], f: [0.28, 0.3, 0.2, 0.1], w: [0.22, 0.13, 0.07, 0.065, 0.1], foot: "paw" },
    tail: { root: [-0.5, 0.94], len: 0.42, type: "curl" }, gait: { walk: 1.0, trot: 1.6, run: 3.2 }, spd: [1.1, 2.4, 7] },
  wolf: { base: "dog", col: "#7f7d80", belly: "#d4d2d4", L: 0.9, H: 0.75, tail: { root: [-0.5, 0.92], len: 0.55, type: "brush" } },
  fox: { base: "dog", col: "#d8692a", belly: "#fff5e8", L: 0.55, H: 0.38, sock: "#2e221c", ears: "big", tail: { root: [-0.5, 0.92], len: 0.75, type: "brush", tip: "#ffffff" } },
  jackal: { base: "dog", col: "#b89464", belly: "#e8d8bc", L: 0.62, H: 0.45, tail: { root: [-0.5, 0.92], len: 0.5, type: "brush", tip: "#2a2420" } },
  cat: { fam: "feline", L: 0.4, H: 0.26, col: "#e39a4a", belly: "#f8e2c0", stripes: "#b8692a", nose: "#e88a96",
    body: B({ wx: 0.3, back: 1.0, croup: 1.04, tail: 1.0, butt: 0.88, thighB: 0.74, hindTop: 0.62, stifle: 0.58, flank: 0.66, belly: 0.58, girth: 0.52, elbow: 0.52, chestB: 0.53, chestF: 0.7, shoulder: 0.84, nbf: 0.94 }),
    neck: { len: 0.25, ang: -40, wb: 0.42, wt: 0.34, top: [0.28, 1.0], bot: [0.48, 0.84] }, head: { len: 0.72, flex: 8 },
    front: { root: [0.4, 0.76], f: [0.24, 0.3, 0.12, 0.12], w: [0.2, 0.13, 0.09, 0.09, 0.12], foot: "paw" },
    hind: { root: [-0.33, 0.86], f: [0.3, 0.3, 0.22, 0.12], w: [0.25, 0.15, 0.09, 0.085, 0.12], foot: "paw" },
    tail: { root: [-0.5, 1.0], len: 0.95, type: "long" }, gait: { walk: 1.0, trot: 1.5, run: 3.0 }, spd: [0.8, 1.8, 7] },
  tiger: { base: "cat", col: "#e8842a", belly: "#fbf1e2", stripes: "#211611", nose: "#3a2420", L: 1.4, H: 0.95,
    body: B({ wx: 0.3, back: 0.94, croup: 0.96, tail: 0.94, butt: 0.82, thighB: 0.66, hindTop: 0.54, stifle: 0.5, flank: 0.52, belly: 0.44, girth: 0.44, elbow: 0.46, chestB: 0.5, chestF: 0.66, shoulder: 0.8, nbf: 0.92 }),
    neck: { len: 0.27, ang: -22, wb: 0.5, wt: 0.42, top: [0.3, 0.98], bot: [0.48, 0.8] }, head: { len: 0.62, flex: 10 },
    tail: { root: [-0.5, 0.94], len: 0.95, type: "long" } },
  lion: { base: "tiger", col: "#d4a35e", belly: "#ecd4a6", stripes: null, maneCol: "#8a4e1e", tail: { root: [-0.5, 0.94], len: 0.9, type: "tuft" } },
  leopard: { base: "tiger", col: "#e0a64a", belly: "#f8ecd8", stripes: null, rosettes: "#2a1d18", L: 1.05, H: 0.65 },
  elephant: { fam: "elephant", L: 2.7, H: 2.7, col: "#8c8e98", belly: "#999ba4", tusk: true,
    pts: [[0.32, 0.97], [0.1, 1.0], [-0.12, 0.99], [-0.32, 0.92], [-0.46, 0.8], [-0.52, 0.66], [-0.48, 0.52], [-0.38, 0.47], [-0.15, 0.45], [0.1, 0.45], [0.3, 0.48], [0.42, 0.55], [0.48, 0.68], [0.48, 0.82], [0.42, 0.93]],
    neck: null, headAt: [0.44, 0.88], head: { len: 0.42, flex: 25 },
    front: { root: [0.32, 0.62], f: [0.15, 0.27, 0.14, 0.04], w: [0.26, 0.2, 0.17, 0.17, 0.19], foot: "pillar" },
    hind: { root: [-0.32, 0.7], f: [0.2, 0.28, 0.15, 0.04], w: [0.3, 0.21, 0.17, 0.17, 0.19], foot: "pillar" },
    tail: { root: [-0.52, 0.78], len: 0.45, type: "thin" }, gait: { walk: 0.85, trot: 1.2, run: 1.6 }, spd: [1.1, 2.2, 4.5] },
  camel: { fam: "camel", L: 1.45, H: 1.9, col: "#c99c62", belly: "#d9b27c",
    body: B({ wx: 0.3, wy: 0.95, back: 1.12, croup: 0.92, tail: 0.88, butt: 0.8, thighB: 0.7, hindTop: 0.62, stifle: 0.6, flank: 0.6, belly: 0.56, girth: 0.58, elbow: 0.6, chestB: 0.62, chestF: 0.72, shoulder: 0.8, nbf: 0.86, hump: 0.28, humpX: -0.02 }),
    neck: { len: 0.6, ang: 18, wb: 0.26, wt: 0.12, top: [0.32, 0.93], bot: [0.46, 0.78], camel: true }, head: { len: 0.25, flex: 5 },
    front: { root: [0.38, 0.72], f: [0.18, 0.3, 0.26, 0.06], w: [0.12, 0.08, 0.05, 0.05, 0.1], foot: "pad" },
    hind: { root: [-0.33, 0.8], f: [0.22, 0.32, 0.28, 0.06], w: [0.15, 0.09, 0.05, 0.05, 0.1], foot: "pad" },
    tail: { root: [-0.5, 0.88], len: 0.3, type: "tuft" }, gait: { walk: 0.9, trot: 1.4, run: 2.2 }, spd: [1.2, 2.8, 9] },
  giraffe: { fam: "giraffe", L: 1.5, H: 2.1, col: "#f2cd82", belly: "#f6dfaa", giraffe: "#a8602a", mane: "#8a4a20",
    body: B({ wx: 0.3, wy: 1.0, back: 0.92, croup: 0.84, tail: 0.82, butt: 0.74, thighB: 0.64, hindTop: 0.58, stifle: 0.56, flank: 0.57, belly: 0.56, girth: 0.58, elbow: 0.6, chestB: 0.63, chestF: 0.74, shoulder: 0.84, nbf: 0.94 }),
    neck: { len: 1.1, ang: -62, wb: 0.3, wt: 0.1, top: [0.27, 0.99], bot: [0.47, 0.88] }, head: { len: 0.27, flex: 58 },
    front: { root: [0.38, 0.72], f: [0.18, 0.3, 0.3, 0.06], w: [0.12, 0.07, 0.045, 0.04, 0.06], foot: "cloven" },
    hind: { root: [-0.33, 0.72], f: [0.2, 0.3, 0.3, 0.06], w: [0.14, 0.08, 0.045, 0.04, 0.06], foot: "cloven" },
    tail: { root: [-0.5, 0.82], len: 0.45, type: "tuft" }, gait: { walk: 1.0, trot: 1.4, run: 2.4 }, spd: [1.2, 3, 10] },
  pig: { fam: "pig", L: 0.85, H: 0.55, col: "#ecaaa4", belly: "#f4c2bc",
    body: B({ wx: 0.3, back: 1.04, croup: 1.02, tail: 0.92, butt: 0.78, thighB: 0.55, hindTop: 0.42, stifle: 0.38, flank: 0.34, belly: 0.3, girth: 0.32, elbow: 0.36, chestB: 0.42, chestF: 0.58, shoulder: 0.72, nbf: 0.86 }),
    neck: { len: 0.08, ang: -10, wb: 0.6, wt: 0.55, top: [0.35, 0.98], bot: [0.48, 0.6] }, head: { len: 0.62, flex: 18 },
    front: { root: [0.36, 0.5], f: [0.14, 0.2, 0.1, 0.05], w: [0.2, 0.15, 0.1, 0.09, 0.1], foot: "cloven" },
    hind: { root: [-0.33, 0.55], f: [0.16, 0.22, 0.12, 0.05], w: [0.24, 0.16, 0.1, 0.09, 0.1], foot: "cloven" },
    tail: { root: [-0.5, 0.9], len: 0.18, type: "pig" }, gait: { walk: 0.8, trot: 1.2, run: 2 }, spd: [0.8, 1.8, 4] },
  bear: { fam: "bear", L: 1.25, H: 0.85, col: "#2a2220", belly: "#352b28", muzzle: "#c8b8a0", chestV: "#efe6d2",
    body: B({ wx: 0.28, wy: 1.03, back: 0.97, croup: 0.98, tail: 0.92, butt: 0.78, thighB: 0.6, hindTop: 0.48, stifle: 0.44, flank: 0.45, belly: 0.42, girth: 0.42, elbow: 0.44, chestB: 0.48, chestF: 0.64, shoulder: 0.8, nbf: 0.94, hump: 0.04, humpX: 0.2 }),
    neck: { len: 0.2, ang: -10, wb: 0.55, wt: 0.46, top: [0.32, 1.0], bot: [0.48, 0.74] }, head: { len: 0.56, flex: 22 },
    front: { root: [0.36, 0.62], f: [0.2, 0.26, 0.1, 0.12], w: [0.26, 0.2, 0.15, 0.14, 0.17], foot: "bigpaw" },
    hind: { root: [-0.33, 0.66], f: [0.22, 0.26, 0.1, 0.18], w: [0.28, 0.2, 0.15, 0.14, 0.15], foot: "plantigrade" },
    tail: { root: [-0.5, 0.9], len: 0.06, type: "short" }, gait: { walk: 0.8, trot: 1.2, run: 2 }, spd: [0.9, 2, 8] },
  rhino: { fam: "rhino", L: 2.4, H: 1.7, col: "#8f8b86", belly: "#9b9792",
    body: B({ wx: 0.3, back: 0.96, croup: 0.98, tail: 0.94, butt: 0.78, thighB: 0.6, hindTop: 0.46, stifle: 0.42, flank: 0.4, belly: 0.36, girth: 0.38, elbow: 0.42, chestB: 0.46, chestF: 0.6, shoulder: 0.76, nbf: 0.9, hump: 0.05, humpX: 0.25 }),
    neck: { len: 0.2, ang: -5, wb: 0.58, wt: 0.5, top: [0.32, 1.0], bot: [0.48, 0.68] }, head: { len: 0.62, flex: 28 },
    front: { root: [0.35, 0.58], f: [0.17, 0.25, 0.12, 0.04], w: [0.3, 0.22, 0.18, 0.18, 0.2], foot: "pillar" },
    hind: { root: [-0.33, 0.62], f: [0.2, 0.26, 0.12, 0.04], w: [0.32, 0.23, 0.18, 0.18, 0.2], foot: "pillar" },
    tail: { root: [-0.5, 0.92], len: 0.3, type: "thin" }, gait: { walk: 0.8, trot: 1.2, run: 2 }, spd: [1, 2.5, 11] },
  monkey: { fam: "monkey", L: 0.55, H: 0.48, col: "#b9b0a2", belly: "#d8d0c4", face: "#1e1a18", // langur (hanuman langur)
    body: B({ wx: 0.3, wy: 0.92, back: 0.96, croup: 1.0, tail: 0.98, butt: 0.86, thighB: 0.72, hindTop: 0.66, stifle: 0.64, flank: 0.66, belly: 0.62, girth: 0.6, elbow: 0.6, chestB: 0.62, chestF: 0.72, shoulder: 0.82, nbf: 0.88 }),
    neck: { len: 0.12, ang: -30, wb: 0.36, wt: 0.3, top: [0.3, 0.92], bot: [0.47, 0.78] }, head: { len: 0.5, flex: 15 },
    front: { root: [0.38, 0.76], f: [0.3, 0.3, 0.12, 0.12], w: [0.13, 0.1, 0.07, 0.07, 0.1], foot: "hand" },
    hind: { root: [-0.33, 0.86], f: [0.34, 0.34, 0.14, 0.18], w: [0.16, 0.11, 0.07, 0.07, 0.1], foot: "hand" },
    tail: { root: [-0.5, 0.98], len: 1.35, type: "monkey" }, gait: { walk: 1.0, trot: 1.5, run: 2.6 }, spd: [1, 2.5, 5] },
  rabbit: { fam: "rabbit", L: 0.36, H: 0.22, col: "#a98a6a", belly: "#efe4d4", hop: true,
    body: B({ wx: 0.25, wy: 0.95, back: 1.1, croup: 1.15, tail: 1.0, butt: 0.8, thighB: 0.55, hindTop: 0.35, stifle: 0.3, flank: 0.3, belly: 0.35, girth: 0.42, elbow: 0.45, chestB: 0.48, chestF: 0.6, shoulder: 0.75, nbf: 0.88 }),
    neck: { len: 0.1, ang: -40, wb: 0.5, wt: 0.45, top: [0.25, 0.95], bot: [0.46, 0.7] }, head: { len: 0.7, flex: 5 },
    front: { root: [0.35, 0.55], f: [0.2, 0.25, 0.1, 0.12], w: [0.16, 0.12, 0.09, 0.08, 0.1], foot: "paw" },
    hind: { root: [-0.3, 0.6], f: [0.3, 0.32, 0.12, 0.35], w: [0.4, 0.2, 0.12, 0.1, 0.12], foot: "plantigrade" },
    tail: { root: [-0.52, 0.95], len: 0.15, type: "puff" }, gait: { walk: 1.6, trot: 2.4, run: 3.5 }, spd: [0.8, 2, 6] },
  squirrel: { base: "rabbit", col: "#8a6a4a", belly: "#efd9b8", L: 0.2, H: 0.09, squirrel: true, tail: { root: [-0.5, 0.95], len: 2.6, type: "squirrel" } },
};
// "base" wale merge
for (const [k, v] of Object.entries(SP)) if (v.base) { const b = SP[v.base].base ? { ...SP[SP[v.base].base], ...SP[v.base] } : SP[v.base]; SP[k] = { ...b, ...v, base: undefined }; }
for (const v of Object.values(SP)) if (v.base) delete v.base;
export const SPECIES2 = SP;
export const isAnimal2 = (t) => !!SP[t];
export const speeds2 = (t) => (SP[t] ? SP[t].spd : [1, 2, 4]);

// ---------------- chaal
const GAITS = {
  walk: { o: { LH: 0, LF: 0.25, RH: 0.5, RF: 0.75 }, duty: 0.65, lift: 0.11 },
  trot: { o: { LH: 0, RF: 0, RH: 0.5, LF: 0.5 }, duty: 0.45, lift: 0.18 },
  run:  { o: { LH: 0, RH: 0.1, LF: 0.48, RF: 0.58 }, duty: 0.28, lift: 0.24 },
};

// a: {type, seed}, st: {mode, dir, dist (px), t, wind}
export function drawAnimal2(ctx, a, x, y, ppm, st) {
  const T = SP[a.type]; if (!T) return false;
  const t = st.t || 0, seed = a.seed || 1;
  const Lp = T.L * ppm, Hp = T.H * ppm;
  const ow = clamp(Hp * 0.012 + 0.8, 1, 3.2);
  let mode = st.mode || "stand";
  const canSit = ["canine", "feline", "bear", "monkey", "rabbit"].includes(T.fam);
  if (mode === "sit" && !canSit) mode = "lie";
  const moving = mode === "walk" || mode === "trot" || mode === "run";
  const gk = moving ? mode : "walk";
  const G = GAITS[gk];
  const cyc = (T.gait[gk] || 1) * Hp;              // ek chakra me aage badhna (px)
  const p = moving ? ((((st.dist || 0) / cyc) % 1) + 1) % 1 : 0;
  const S = cyc * G.duty;                           // zameen par paanv peeche khiskta
  const P = (bx, by) => [bx * Lp, -by * Hp];       // body units -> px (body frame)

  // ---- mudra
  let pitch = 0, drop = 0, neckA = (T.neck ? T.neck.ang : 0), headFlex = T.head.flex, jaw = 0, eyes = false, legMode = moving ? "gait" : "stand";
  const breathe = Math.sin(t * (moving ? 4 : 1.7) + seed) * 0.006;
  if (moving) {
    if (gk === "run") { pitch = 0.09 * Math.sin(p * Math.PI * 2); drop = -Math.max(0, Math.sin(p * Math.PI * 2 - 0.9)) * 0.08 * Hp; neckA += 10; headFlex -= 15; if (T.fam === "canine") jaw = 0.25; }
    else if (gk === "trot") drop = -Math.abs(Math.sin(p * Math.PI * 2)) * 0.025 * Hp;
    else { drop = (Math.cos(p * Math.PI * 4) * 0.5 - 0.5) * 0.012 * Hp; neckA += Math.sin(p * Math.PI * 4) * (T.fam === "equine" ? 6 : 3); }
  }
  if (T.hop && moving) { const k = Math.max(0, Math.sin(p * Math.PI * 2)); drop = -k * 0.9 * Hp; pitch = -Math.cos(p * Math.PI * 2) * 0.25; legMode = "hop"; }
  if (mode === "graze" || mode === "drink") { neckA = T.fam === "giraffe" ? 20 : T.fam === "elephant" ? 0 : 62; headFlex = T.fam === "giraffe" ? 60 : 50; jaw = Math.max(0, Math.sin(t * 5)) * 0.15; if (T.fam === "giraffe") legMode = "splay"; }
  if (mode === "look") { neckA -= 15; headFlex -= 20 + Math.sin(t * 0.8) * 10; }
  if (mode === "roar" || mode === "bark") { const k = Math.max(0, Math.sin(t * (mode === "bark" ? 7 : 2.2))); jaw = 0.15 + 0.6 * k; neckA -= 12 * k; headFlex -= 18 * k; }
  if (mode === "sit") { legMode = "sit"; }
  if (mode === "lie" || mode === "sleep") { legMode = "lie"; drop = (T.body ? T.body.belly : 0.45) * Hp - 0.07 * Hp; if (mode === "sleep") { neckA = T.neck ? Math.max(5, T.neck.ang + 45) : 0; headFlex = 30; eyes = true; } }
  if (!eyes) eyes = ((t + seed * 0.37) % 4.3) < 0.12;
  const earFlick = ((t + seed) % 3.7) < 0.3 ? Math.sin(((t + seed) % 3.7) * 22) * 0.2 : 0;

  ctx.save(); ctx.translate(x, y); if (st.dir < 0) ctx.scale(-1, 1);
  shadowEll(ctx, 0, 0, Lp * (legMode === "lie" ? 0.62 : 0.55), Hp * 0.045, 0.24 / (1 + Math.max(0, -drop) / Hp * 4));

  // sharir ka frame
  const hindRoot = P(...T.hind.root), frontRoot = P(...T.front.root);
  // baithna: kulha zameen ke paas (0.22H), sharir aage se utha (kon nikaalkar, taaki agle pair seedhe rahen)
  let sitPitch = 0, sitLift = 0;
  if (legMode === "sit") {
    const dx = (T.front.root[0] - T.hind.root[0]) * Lp;
    const sinF = clamp(((T.hind.root[1] - 0.05 * T.front.root[1] - 0.22) * Hp) / dx, -0.9, 0.9);
    sitPitch = -Math.asin(sinF);
    sitLift = (T.hind.root[1] - 0.22) * Hp;
  }
  const pivot = [0, -0.6 * Hp];
  const BTs = (pt) => {
    let [px, py] = pt;
    if (legMode === "sit") { const r = rot([px - hindRoot[0], py - hindRoot[1]], sitPitch); return [r[0] + hindRoot[0], r[1] + hindRoot[1] + sitLift]; }
    if (pitch) { const r = rot([px - pivot[0], py - pivot[1]], pitch); px = r[0] + pivot[0]; py = r[1] + pivot[1]; }
    return [px, py + drop];
  };

  const col = a.color || T.col;
  const dark = shade(col, -0.22);

  // ---- taang ka hal: 4 haddi
  const legs = {};
  for (const name of ["LH", "LF", "RH", "RF"]) {
    const front = name[1] === "F", D = front ? T.front : T.hind;
    const root = BTs(P(...D.root));
    const tot = D.f.reduce((s, v) => s + v, 0);
    const k = (D.root[1] * Hp * 1.06) / tot;          // haddiyan root ki unchai ke hisaab se
    const [l1, l2, l3, l4] = D.f.map((v) => v * k);
    const side = name[0] === "L" ? -1 : 1;
    let fx, fy = 0, u = -1, stance = true;
    const baseX = root[0] + (front ? 0.02 : 0.04) * Hp + side * 0.015 * Lp;
    if (legMode === "gait") {
      const q = (p + G.o[name]) % 1;
      if (q < G.duty) fx = baseX + S / 2 - S * (q / G.duty);
      else { u = (q - G.duty) / (1 - G.duty); stance = false; fx = baseX - S / 2 + S * ease(u); fy = -G.lift * Hp * Math.sin(Math.PI * u); }
    } else if (legMode === "hop") {
      const kk = Math.sin(p * Math.PI * 2); fx = baseX + (front ? 1 : -1) * kk * 0.25 * Lp; fy = Math.min(0, drop * 0.25);
    } else fx = baseX;
    if (legMode === "splay" && front) fx = baseX + 0.25 * Lp;
    // distal kon (vertical se, + = aage)
    let c, pa;
    const isPaw = D.foot === "paw" || D.foot === "hand" || D.foot === "bigpaw";
    if (D.foot === "plantigrade") { c = 0.15; pa = 1.5; }
    else if (isPaw) { c = front ? 0.22 : 0.42; pa = 1.25; }
    else if (D.foot === "pillar") { c = 0; pa = 0.4; }
    else { c = front ? 0.02 : 0.14; pa = 0.72; }
    if (!stance) {
      const fl = Math.sin(Math.PI * u);
      if (front) { c -= (D.foot === "pillar" ? 0.5 : 1.5) * fl; pa -= 0.9 * fl; }
      else { c += (D.foot === "pillar" ? 0.3 : 0.6) * fl; pa -= 0.7 * fl; }
    } else if (legMode === "gait") {
      // stance ke aakhir me edi uthti (toe-off)
      const q = (p + G.o[name]) % 1, late = clamp((q / G.duty - 0.7) / 0.3, 0, 1);
      if (front) c -= 0.35 * late; else c += 0.25 * late;
    }
    let toe = [fx, fy];
    // baithna / letna: mude hue pair
    if (legMode === "lie") {
      const gy = 0;
      if (front) {
        if (isPaw) { toe = [root[0] + 0.32 * Hp, gy]; c = 1.5; pa = 1.55; }
        else { toe = [root[0] - 0.05 * Hp, gy]; c = -2.4; pa = -1.6; }
      } else { toe = [root[0] + 0.28 * Hp, gy]; c = 1.55; pa = 1.5; }
    }
    if (legMode === "sit") {
      if (front) { toe = [root[0] + 0.06 * Hp + side * 0.01 * Lp, 0]; }
      else { toe = [root[0] + 0.34 * Hp, 0]; c = 1.5; pa = 1.5; }
    }
    // peechhe se ganana: toe -> fetlock -> carpus/hock -> IK
    const fet = [toe[0] - Math.sin(pa) * l4, toe[1] - Math.cos(pa) * l4];
    const mid = [fet[0] - Math.sin(c) * l3, fet[1] - Math.cos(c) * l3];
    const s = ik2(root[0], root[1], mid[0], mid[1], l1, l2, front ? -1 : 1);
    legs[name] = { root, j1: s.joint, j2: s.end, fet, toe, D, front, Hp };
  }

  const drawLeg = (L, shadeIt) => {
    const D = L.D, w = D.w.map((v) => v * L.Hp);
    const c = shadeIt ? dark : col;
    const joints = [L.root, L.j1, L.j2, L.fet];
    const isPaw = D.foot === "paw" || D.foot === "hand" || D.foot === "bigpaw";
    taperedPath(ctx, D.foot === "plantigrade" ? [...joints, L.toe] : joints, D.foot === "plantigrade" ? [w[0], w[1], w[2], w[3], w[4] * 0.8] : [w[0], w[1], w[2], w[3]]);
    fillStroke(ctx, c, ow);
    const sock = T.sock && !shadeIt;
    if (sock) { taperedPath(ctx, [L.j2, L.fet], [w[2], w[3]]); fillStroke(ctx, T.sock, ow); }
    // paanv
    const ang = Math.atan2(L.toe[1] - L.fet[1], L.toe[0] - L.fet[0]);
    ctx.save(); ctx.translate(L.fet[0], L.fet[1]);
    if (D.foot === "hoof" || D.foot === "cloven") {
      ctx.rotate(ang - Math.PI / 2);
      const hl = Math.hypot(L.toe[0] - L.fet[0], L.toe[1] - L.fet[1]), hw = w[4];
      ctx.beginPath(); ctx.moveTo(-hw * 0.45, 0); ctx.lineTo(hw * 0.45, 0); ctx.lineTo(hw * 0.55, hl * 0.55); ctx.lineTo(-hw * 0.55, hl * 0.55); ctx.closePath(); fillStroke(ctx, sock ? T.sock : c, ow);
      ctx.beginPath(); ctx.moveTo(-hw * 0.55, hl * 0.55); ctx.lineTo(hw * 0.55, hl * 0.55); ctx.lineTo(hw * 0.68, hl * 1.02); ctx.lineTo(-hw * 0.62, hl * 1.02); ctx.closePath(); fillStroke(ctx, "#2e2620", ow);
      if (D.foot === "cloven") { ctx.strokeStyle = "#6a5a4a"; ctx.lineWidth = Math.max(1, ow * 0.6); ctx.beginPath(); ctx.moveTo(0, hl * 0.6); ctx.lineTo(0, hl * 1.0); ctx.stroke(); }
    } else if (isPaw) {
      ctx.rotate(ang);
      const pl = Math.hypot(L.toe[0] - L.fet[0], L.toe[1] - L.fet[1]);
      ell(ctx, pl * 0.55, -w[4] * 0.05, pl * 0.62, w[4] * 0.42); fillStroke(ctx, sock ? T.sock : (D.foot === "hand" ? shade(col, -0.35) : c), ow);
      if (D.foot !== "hand") { ctx.strokeStyle = OL; ctx.lineWidth = Math.max(1, ow * 0.6); for (const k of [0.75, 0.95]) { ctx.beginPath(); ctx.moveTo(pl * k, w[4] * 0.38); ctx.lineTo(pl * k, w[4] * 0.12); ctx.stroke(); } }
    } else if (D.foot === "pillar") {
      ctx.beginPath(); ctx.ellipse(0, (L.toe[1] - L.fet[1]) * 0.6, w[4] * 0.56, Math.max(2, (L.toe[1] - L.fet[1]) * 0.6), 0, 0, Math.PI * 2); fillStroke(ctx, c, ow);
      ctx.fillStyle = "#ece4d0"; for (let i = 0; i < 3; i++) { ell(ctx, -w[4] * 0.3 + i * w[4] * 0.3, (L.toe[1] - L.fet[1]) * 0.85, w[4] * 0.1, w[4] * 0.08); ctx.fill(); }
    } else if (D.foot === "pad") {
      ell(ctx, (L.toe[0] - L.fet[0]) * 0.6, (L.toe[1] - L.fet[1]) * 0.7, w[4] * 0.7, w[4] * 0.28); fillStroke(ctx, shade(col, -0.18), ow);
    } else if (D.foot === "plantigrade") {
      // tala zameen par (bhaalu ka pichhla pair)
    }
    ctx.restore();
    // ghutna/takhna ki gaanth
    ell(ctx, L.j2[0], L.j2[1], w[2] * 0.62, w[2] * 0.62); ctx.fillStyle = c; ctx.fill();
  };

  // ---- poonchh (lehar)
  const drawTail = () => {
    const tl = T.tail; const base = BTs(P(...tl.root));
    const len = tl.len * Hp, n = 10;
    let restA = { hair: 1.75, tuft: 1.65, brush: 2.2, curl: -2.0, long: 2.0, flag: -2.2, thin: 1.6, short: 2.4, pig: 2.2, puff: 2.5, monkey: -2.5, squirrel: -1.9 }[tl.type];
    if (moving && gk === "run" && ["hair", "tuft", "brush", "long", "thin"].includes(tl.type)) restA = 2.85;
    if (moving && gk !== "run" && ["long"].includes(tl.type)) restA = 2.3;
    if (legMode === "lie" || legMode === "sit") { if (["long", "brush", "tuft", "hair"].includes(tl.type)) restA = 2.95; }
    const wind = (st.wind || 0) * 0.02;
    const pts = [base]; let A = restA;
    for (let i = 1; i <= n; i++) {
      const k = i / n;
      const wave = Math.sin(t * (tl.type === "curl" ? 6 : tl.type === "tuft" || tl.type === "hair" ? 1.4 : 2.4) * 2 - k * 2.6 + seed) * (tl.type === "curl" && !moving ? 0.25 : 0.12);
      A += wave * k * 0.5 + wind * k;
      if (tl.type === "curl") A += 0.3;
      if (tl.type === "monkey") A += 0.18 * k;
      if (tl.type === "squirrel") A += 0.32 * k;
      if (tl.type === "tuft" || tl.type === "thin" || tl.type === "hair") A += (Math.PI / 2 - A) * 0.12 * k;   // gravity
      const prev = pts[i - 1]; pts.push([prev[0] + Math.cos(A) * len / n, prev[1] + Math.sin(A) * len / n]);
    }
    const tw = Hp * (tl.type === "brush" ? 0.12 : tl.type === "squirrel" ? 0.5 : tl.type === "hair" ? 0.08 : 0.045);
    if (tl.type === "hair") {
      const L2 = [], R2 = [];
      for (let i = 0; i <= n; i++) { const a2 = i < n ? Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0]) : Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]); const w2 = tw * (0.6 + 0.9 * i / n); L2.push([pts[i][0] - Math.sin(a2) * w2, pts[i][1] + Math.cos(a2) * w2]); R2.push([pts[i][0] + Math.sin(a2) * w2, pts[i][1] - Math.cos(a2) * w2]); }
      ctx.beginPath(); splinePath(ctx, [...L2, ...R2.reverse()], true, 0.4); fillStroke(ctx, T.mane || shade(col, -0.4), ow);
      ctx.strokeStyle = shade(T.mane || col, 0.15); ctx.lineWidth = 1; for (let k2 = 3; k2 < n; k2 += 2) { ctx.beginPath(); ctx.moveTo(pts[k2][0], pts[k2][1]); ctx.lineTo(pts[k2 + 1][0] + 2, pts[k2 + 1][1] + 3); ctx.stroke(); }
      return;
    }
    if (tl.type === "brush" || tl.type === "squirrel") {
      const ws = pts.map((_, i) => tw * (0.35 + Math.sin(Math.PI * Math.min(1, i / n * 1.1)) * 0.9));
      taperedPath(ctx, pts, ws); fillStroke(ctx, col, ow);
      if (tl.tip) { const e = pts[n]; ell(ctx, e[0], e[1], tw * 0.5, tw * 0.4); fillStroke(ctx, tl.tip, ow * 0.7); }
      return;
    }
    if (tl.type === "puff") { ell(ctx, base[0] - tw, base[1], Hp * 0.12, Hp * 0.12); fillStroke(ctx, "#ffffff", ow); return; }
    if (tl.type === "pig") { ctx.strokeStyle = OL; ctx.lineWidth = Math.max(1.5, Hp * 0.025); ctx.beginPath(); ctx.arc(base[0] - Hp * 0.04, base[1], Hp * 0.035, -0.5, Math.PI * 1.6); ctx.stroke(); return; }
    if (tl.type === "flag") { const e = pts[3]; ell(ctx, (base[0] + e[0]) / 2, (base[1] + e[1]) / 2, Hp * 0.06, Hp * 0.035, Math.atan2(e[1] - base[1], e[0] - base[0])); fillStroke(ctx, T.fam === "cervine" ? "#ffffff" : col, ow); return; }
    taperedPath(ctx, pts, pts.map((_, i) => tw * (1 - 0.55 * i / n) * (tl.type === "long" || tl.type === "monkey" ? 1.4 : 1)));
    fillStroke(ctx, col, ow);
    if (T.stripes && tl.type === "long") { ctx.fillStyle = T.stripes; for (let i = 3; i < n; i += 2) { ell(ctx, pts[i][0], pts[i][1], tw * 0.8, tw * 0.7); ctx.fill(); } }
    if (tl.type === "tuft") { const e = pts[n]; ell(ctx, e[0], e[1] + tw, tw * 1.3, tw * 2.4, Math.atan2(e[1] - pts[n - 1][1], e[0] - pts[n - 1][0]) - Math.PI / 2); fillStroke(ctx, T.mane || T.maneCol || shade(col, -0.5), ow); }
  };

  // ---- sharir
  const pts = (T.pts || bodyPts(T.body)).map(([bx, by]) => BTs(P(bx, by * (1 + breathe * (by > 0.7 ? 1 : 0)))));
  const bodyPath = () => { ctx.beginPath(); splinePath(ctx, pts, true, 0.5); };

  // kram: door ki taangein -> poonchh -> sharir -> paas ki taangein -> sharir ka dhakkan -> gardan -> sir
  drawLeg(legs.LH, true); drawLeg(legs.LF, true);
  drawTail();
  bodyPath(); fillStroke(ctx, col, ow * 2);
  // pet ki chhaya + halka rang
  ctx.save(); bodyPath(); ctx.clip();
  const bot = BTs(P(0, (T.body ? T.body.belly : 0.45)));
  ctx.fillStyle = T.belly; ell(ctx, bot[0], bot[1], Lp * 0.5, Hp * 0.12); ctx.fill();
  marks(ctx, T, BTs, P, Lp, Hp, seed);
  ctx.fillStyle = "rgba(0,0,0,0.08)"; ell(ctx, bot[0], bot[1] + Hp * 0.02, Lp * 0.55, Hp * 0.07); ctx.fill();
  ctx.restore();
  drawLeg(legs.RH, false); drawLeg(legs.RF, false);
  // dhakkan: taang ka upar ka hissa sharir me ghul jaye
  ctx.save(); bodyPath(); ctx.clip();
  for (const L of [legs.RH, legs.RF]) { const w0 = L.D.w[0] * Hp; taperedPath(ctx, [L.root, L.j1], [w0 * 1.1, L.D.w[1] * Hp * 1.05]); ctx.fillStyle = col; ctx.fill(); }
  ctx.restore();
  // maanspeshi ki rekha (kandha, jaangh)
  ctx.strokeStyle = shade(col, -0.3); ctx.lineWidth = Math.max(1, ow * 0.7); ctx.lineCap = "round";
  if (legMode !== "lie") {
    const sh = legs.RF.root, hp = legs.RH.root;
    ctx.beginPath(); ctx.moveTo(sh[0] - Hp * 0.04, sh[1] - Hp * 0.16); ctx.quadraticCurveTo(sh[0] - Hp * 0.1, sh[1] + Hp * 0.02, legs.RF.j1[0] + Hp * 0.02, legs.RF.j1[1] - Hp * 0.02); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(hp[0] + Hp * 0.08, hp[1] - Hp * 0.12); ctx.quadraticCurveTo(hp[0] + Hp * 0.16, hp[1] + Hp * 0.05, legs.RH.j1[0] + Hp * 0.02, legs.RH.j1[1] - Hp * 0.03); ctx.stroke();
  }
  if (T.chestV) { const c0 = BTs(P(0.47, 0.72)); ctx.fillStyle = T.chestV; ctx.beginPath(); ctx.moveTo(c0[0] - Hp * 0.08, c0[1] - Hp * 0.12); ctx.lineTo(c0[0], c0[1] + Hp * 0.04); ctx.lineTo(c0[0] + Hp * 0.02, c0[1] - Hp * 0.14); ctx.lineTo(c0[0] - Hp * 0.02, c0[1] - Hp * 0.04); ctx.closePath(); ctx.fill(); }

  // ---- gardan + sir
  let poll, headDir;
  if (T.neck) {
    const nk = T.neck;
    const nt = BTs(P(...nk.top)), nb = BTs(P(...nk.bot));
    const ang = (neckA * Math.PI) / 180 - (pitch + sitPitch);     // canvas: minus = upar
    const len = nk.len * Hp;
    if (nk.camel) {
      // oont: gardan pehle neeche-aage, phir upar (S)
      const m1 = [nb[0] + len * 0.55, nb[1] + len * 0.18 * Math.cos(ang)];
      poll = [m1[0] + len * 0.45, m1[1] - len * 0.75 + Math.sin(ang) * len * 0.4];
      const wb = nk.wb * Hp, wt = nk.wt * Hp;
      taperedPath(ctx, [[(nt[0] + nb[0]) / 2, (nt[1] + nb[1]) / 2], m1, [poll[0] - wt * 0.3, poll[1] + wt * 0.5]], [wb, wb * 0.55, wt]);
      fillStroke(ctx, col, ow);
      headDir = (T.head.flex * Math.PI) / 180;
    } else {
      poll = [nt[0] + Math.cos(ang) * len, nt[1] + Math.sin(ang) * len];
      headDir = ang + (headFlex * Math.PI) / 180 + (Math.PI / 2 + ang) * 0;
      headDir = (headFlex * Math.PI) / 180 + ang * 0.35;
      const hl = T.head.len * Hp;
      const throat = [poll[0] + Math.cos(headDir + 1.25) * hl * 0.32, poll[1] + Math.sin(headDir + 1.25) * hl * 0.32];
      // gardan: crest (upar) mehrab jaisi, neeche thodi andar
      const nx = (poll[0] - nt[0]), ny = (poll[1] - nt[1]);
      const crest = [nt[0] + nx * 0.5 - ny * -0.12 * (T.fam === "equine" ? 1.3 : 0.6), nt[1] + ny * 0.5 + nx * -0.12 * (T.fam === "equine" ? 1.3 : 0.6)];
      const under = [(nb[0] + throat[0]) / 2 + (throat[1] - nb[1]) * 0.05, (nb[1] + throat[1]) / 2];
      ctx.beginPath(); ctx.moveTo(nt[0] - Hp * 0.04, nt[1] + Hp * 0.03);
      ctx.quadraticCurveTo(crest[0], crest[1], poll[0], poll[1]);
      ctx.lineTo(throat[0], throat[1]);
      ctx.quadraticCurveTo(under[0], under[1], nb[0], nb[1] + Hp * 0.04);
      ctx.lineTo(nt[0] - Hp * 0.04, nt[1] + Hp * 0.08); ctx.closePath();
      ctx.fillStyle = col; ctx.fill();
      ctx.strokeStyle = OL; ctx.lineWidth = ow; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(nt[0] - Hp * 0.02, nt[1] + Hp * 0.01); ctx.quadraticCurveTo(crest[0], crest[1], poll[0], poll[1]); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(throat[0], throat[1]); ctx.quadraticCurveTo(under[0], under[1], nb[0], nb[1] + Hp * 0.03); ctx.stroke();
      if (T.stripes && T.fam === "equine") { ctx.save(); ctx.beginPath(); ctx.moveTo(nt[0], nt[1]); ctx.quadraticCurveTo(crest[0], crest[1], poll[0], poll[1]); ctx.lineTo(throat[0], throat[1]); ctx.quadraticCurveTo(under[0], under[1], nb[0], nb[1]); ctx.closePath(); ctx.clip(); ctx.strokeStyle = T.stripes; ctx.lineWidth = Hp * 0.05; for (let i = 0; i < 6; i++) { const k = 0.1 + i * 0.15; const ax = lerp(nt[0], poll[0], k), ay = lerp(nt[1], poll[1], k), bx = lerp(nb[0], throat[0], k), by2 = lerp(nb[1], throat[1], k); ctx.beginPath(); ctx.moveTo(ax - 5, ay - 5); ctx.lineTo(bx, by2 + 5); ctx.stroke(); } ctx.restore(); }
      if (T.giraffe) { ctx.fillStyle = T.giraffe; for (let i = 1; i < 6; i++) { const k = i / 6; ell(ctx, lerp(lerp(nt[0], nb[0], 0.5), lerp(poll[0], throat[0], 0.5), k), lerp(lerp(nt[1], nb[1], 0.5), lerp(poll[1], throat[1], 0.5), k), Hp * 0.045 * (1 - k * 0.5), Hp * 0.035 * (1 - k * 0.5), ang); ctx.fill(); } }
      if (T.mane && T.fam !== "giraffe") {
        // ayaal: crest ke saath, lehrati
        ctx.beginPath(); ctx.moveTo(nt[0], nt[1]);
        const n = 9;
        for (let i = 0; i <= n; i++) { const k = i / n; const qx = (1 - k) * (1 - k) * nt[0] + 2 * (1 - k) * k * crest[0] + k * k * poll[0], qy = (1 - k) * (1 - k) * nt[1] + 2 * (1 - k) * k * crest[1] + k * k * poll[1]; const fl = Math.sin(t * 5 - k * 4 + seed) * (moving ? 3 : 1); ctx.lineTo(qx + fl - Hp * 0.06, qy - Hp * 0.02 + (i % 2 ? Hp * 0.05 : 0)); }
        ctx.lineTo(poll[0] + Hp * 0.02, poll[1] + Hp * 0.04);
        for (let i = n; i >= 0; i--) { const k = i / n; const qx = (1 - k) * (1 - k) * nt[0] + 2 * (1 - k) * k * crest[0] + k * k * poll[0], qy = (1 - k) * (1 - k) * nt[1] + 2 * (1 - k) * k * crest[1] + k * k * poll[1]; ctx.lineTo(qx + Hp * 0.015, qy + Hp * 0.04); }
        ctx.closePath(); fillStroke(ctx, T.mane, ow * 0.8);
      }
      if (T.giraffe && T.mane) { ctx.strokeStyle = T.mane; ctx.lineWidth = Hp * 0.025; ctx.beginPath(); ctx.moveTo(nt[0], nt[1]); ctx.quadraticCurveTo(crest[0], crest[1], poll[0], poll[1]); ctx.stroke(); }
      if (T.maneCol) { // sher ki ayaal: sir ke peeche, gardan par
        const mc = [lerp(nt[0], poll[0], 0.7), lerp(nt[1], poll[1], 0.7) + hl * 0.22]; const R = hl * 0.66;
        const mp = []; for (let i = 0; i < 18; i++) { const an = (i / 18) * Math.PI * 2; const rr = R * (i % 2 ? 0.9 : 1.04) + Math.sin(t * 2 + i) * R * 0.02; mp.push([mc[0] + Math.cos(an) * rr * 1.1, mc[1] + Math.sin(an) * rr]); }
        ctx.beginPath(); splinePath(ctx, mp, true, 0.6); fillStroke(ctx, T.maneCol, ow);
        ctx.strokeStyle = shade(T.maneCol, -0.25); ctx.lineWidth = ow * 0.6; for (let i = 0; i < 9; i++) { const an = (i / 9) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(mc[0] + Math.cos(an) * R * 0.45, mc[1] + Math.sin(an) * R * 0.4); ctx.lineTo(mc[0] + Math.cos(an) * R * 0.85, mc[1] + Math.sin(an) * R * 0.78); ctx.stroke(); }
      }
    }
  } else {
    poll = BTs(P(...T.headAt)); headDir = ((headFlex) * Math.PI) / 180 - pitch * 0.5;
  }
  const hl = T.head.len * Hp;
  ctx.save(); ctx.translate(poll[0], poll[1]); ctx.rotate(headDir);
  HEAD[T.fam](ctx, T, a, col, hl, ow, { jaw, eyes, t, earFlick, mode, moving, seed });
  ctx.restore();
  if (mode === "sleep") zzz(ctx, poll[0] + hl * 0.4, poll[1] - hl * 0.5, hl * 0.45, t);
  ctx.restore();
  return true;
}

function marks(ctx, T, BTs, P, Lp, Hp, seed) {
  if (T.stripes) {
    ctx.strokeStyle = T.stripes; ctx.lineCap = "round";
    const zebra = T.fam === "equine";
    for (let i = 0; i < (zebra ? 13 : 11); i++) {
      const bx = -0.48 + i * 0.075 + (hash(i + seed) - 0.5) * 0.02;
      const a0 = BTs(P(bx, 1.05)), a1 = BTs(P(bx + 0.03, 0.78)), a2 = BTs(P(bx - 0.01, zebra ? 0.45 : 0.62));
      ctx.lineWidth = Hp * (zebra ? 0.045 : 0.03) * (0.7 + hash(i * 3) * 0.6);
      ctx.beginPath(); ctx.moveTo(a0[0], a0[1]); ctx.quadraticCurveTo(a1[0], a1[1], a2[0], a2[1]); ctx.stroke();
    }
  }
  if (T.giraffe) { ctx.fillStyle = T.giraffe; for (let i = 0; i < 26; i++) { const c = BTs(P(-0.5 + (i % 7) * 0.16 + (hash(i) - 0.5) * 0.05, 0.62 + Math.floor(i / 7) * 0.11 + (hash(i * 2) - 0.5) * 0.03)); ctx.beginPath(); for (let k = 0; k < 6; k++) { const an = (k / 6) * Math.PI * 2 + hash(i); const rr = Hp * 0.045 * (0.8 + hash(i * 9 + k) * 0.4); ctx.lineTo(c[0] + Math.cos(an) * rr * 1.25, c[1] + Math.sin(an) * rr); } ctx.closePath(); ctx.fill(); } }
  if (T.spots) { ctx.fillStyle = T.spots; for (let i = 0; i < 22; i++) { const c = BTs(P(-0.45 + hash(i * 1.3) * 0.85, 0.68 + hash(i * 2.7) * 0.25)); ell(ctx, c[0], c[1], Hp * 0.018, Hp * 0.014); ctx.fill(); } }
  if (T.rosettes) { ctx.strokeStyle = T.rosettes; ctx.lineWidth = Hp * 0.02; for (let i = 0; i < 26; i++) { const c = BTs(P(-0.45 + hash(i * 1.9) * 0.9, 0.55 + hash(i * 3.1) * 0.42)); ctx.beginPath(); ctx.arc(c[0], c[1], Hp * 0.03, 0.3, Math.PI * 1.7); ctx.stroke(); } }
  if (T.patches) { ctx.fillStyle = T.patches; for (let i = 0; i < 4; i++) { const c = BTs(P(-0.35 + hash(i * 5 + seed) * 0.7, 0.6 + hash(i * 7 + seed) * 0.3)); ctx.beginPath(); for (let k = 0; k < 8; k++) { const an = (k / 8) * Math.PI * 2; const rr = Hp * 0.12 * (0.6 + hash(i * 11 + k) * 0.6); ctx.lineTo(c[0] + Math.cos(an) * rr * 1.3, c[1] + Math.sin(an) * rr); } ctx.closePath(); ctx.fill(); } }
  if (T.squirrel) { ctx.strokeStyle = "#f6ead0"; ctx.lineWidth = Hp * 0.06; for (const dy of [0.86, 0.96, 1.06]) { const a0 = BTs(P(-0.4, dy)), a1 = BTs(P(0.3, dy)); ctx.beginPath(); ctx.moveTo(a0[0], a0[1]); ctx.lineTo(a1[0], a1[1]); ctx.stroke(); } }
}

function zzz(ctx, x, y, s, t) {
  for (let k = 0; k < 3; k++) { const a = (t * 0.5 + k / 3) % 1; ctx.save(); ctx.globalAlpha = Math.sin(Math.PI * a); ctx.font = `bold ${Math.round(s * (0.5 + a * 0.5))}px sans-serif`; ctx.fillStyle = "#eef3ff"; ctx.strokeStyle = OL; ctx.lineWidth = 2; ctx.strokeText("Z", x + a * s * 1.2, y - a * s * 2); ctx.fillText("Z", x + a * s * 1.2, y - a * s * 2); ctx.restore(); }
}

// ---------------- sir (head frame: poll = 0,0; x = naak ki taraf; y = neeche; ikai = sir ki lambai)
const pts2 = (arr, s) => arr.map(([x, y]) => [x * s, y * s]);
const shape = (ctx, arr, s, fill, ow, tension = 0.5) => { ctx.beginPath(); splinePath(ctx, pts2(arr, s), true, tension); fillStroke(ctx, fill, ow); };
function eye(ctx, x, y, r, ow, closed, lid) {
  if (closed) { ctx.strokeStyle = OL; ctx.lineWidth = ow; ctx.beginPath(); ctx.arc(x, y - r * 0.2, r, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); return; }
  ell(ctx, x, y, r * 1.15, r); fillStroke(ctx, "#ffffff", ow * 0.7);
  ell(ctx, x + r * 0.25, y + r * 0.05, r * 0.62, r * 0.72); ctx.fillStyle = "#1a120e"; ctx.fill();
  ell(ctx, x + r * 0.42, y - r * 0.22, r * 0.2, r * 0.2); ctx.fillStyle = "#fff"; ctx.fill();
  if (lid) { ctx.save(); ell(ctx, x, y, r * 1.15, r); ctx.clip(); ctx.fillStyle = lid; ctx.fillRect(x - r * 1.3, y - r * 1.2, r * 2.6, r * 0.75); ctx.restore(); ell(ctx, x, y, r * 1.15, r); ctx.strokeStyle = OL; ctx.lineWidth = ow * 0.7; ctx.stroke(); }
}
function ear(ctx, base, tip, w, fill, inner, ow, flick = 0) {
  ctx.save(); ctx.translate(base[0], base[1]); ctx.rotate(flick);
  const dx = tip[0] - base[0], dy = tip[1] - base[1], L = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
  ctx.rotate(a);
  ctx.beginPath(); ctx.moveTo(0, -w / 2); ctx.quadraticCurveTo(L * 0.55, -w * 0.75, L, 0); ctx.quadraticCurveTo(L * 0.55, w * 0.75, 0, w / 2); ctx.closePath(); fillStroke(ctx, fill, ow);
  if (inner) { ctx.beginPath(); ctx.moveTo(L * 0.1, -w * 0.22); ctx.quadraticCurveTo(L * 0.55, -w * 0.38, L * 0.86, 0); ctx.quadraticCurveTo(L * 0.55, w * 0.38, L * 0.1, w * 0.22); ctx.closePath(); ctx.fillStyle = inner; ctx.fill(); }
  ctx.restore();
}
const nostril = (ctx, x, y, r, rot2 = 0) => { ell(ctx, x, y, r, r * 0.6, rot2); ctx.fillStyle = "#1e1512"; ctx.fill(); };

const HEAD = {
  equine(ctx, T, a, col, s, ow, st) {
    const big = T.ears || 1;
    ear(ctx, [0.06 * s, -0.08 * s], [-0.02 * s, -0.38 * big * s], 0.1 * s * big, shade(col, -0.15), null, ow, st.earFlick * 0.5);
    // jabda (khulta)
    ctx.save(); ctx.translate(0.5 * s, 0.22 * s); ctx.rotate(st.jaw * 0.4);
    shape(ctx, [[0, -0.02], [0.45, 0.0], [0.47, 0.06], [0.3, 0.08], [0.0, 0.08]], s, shade(col, 0.05), ow); ctx.restore();
    shape(ctx, [[-0.02, -0.06], [0.12, -0.12], [0.38, -0.1], [0.72, -0.03], [0.93, 0.03], [1.0, 0.13], [0.97, 0.22], [0.86, 0.26], [0.62, 0.24], [0.4, 0.33], [0.18, 0.33], [0.04, 0.24], [-0.04, 0.1]], s, col, ow);
    ell(ctx, 0.88 * s, 0.14 * s, 0.13 * s, 0.12 * s); ctx.fillStyle = shade(col, -0.25); ctx.fill();
    if (T.stripes) { ctx.save(); ctx.beginPath(); splinePath(ctx, pts2([[-0.02, -0.06], [0.12, -0.12], [0.38, -0.1], [0.72, -0.03], [0.93, 0.03], [1.0, 0.13], [0.97, 0.22], [0.86, 0.26], [0.62, 0.24], [0.4, 0.33], [0.18, 0.33], [0.04, 0.24], [-0.04, 0.1]], s)); ctx.clip(); ctx.strokeStyle = T.stripes; ctx.lineWidth = 0.05 * s; for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.moveTo((0.05 + i * 0.1) * s, -0.2 * s); ctx.lineTo((0.1 + i * 0.1) * s, 0.4 * s); ctx.stroke(); } ctx.restore(); ell(ctx, 0.9 * s, 0.14 * s, 0.14 * s, 0.13 * s); ctx.fillStyle = "#222"; ctx.fill(); }
    ctx.strokeStyle = shade(col, -0.35); ctx.lineWidth = ow * 0.7; ctx.beginPath(); ctx.arc(0.22 * s, 0.17 * s, 0.13 * s, 0.4, 2.2); ctx.stroke();
    nostril(ctx, 0.93 * s, 0.09 * s, 0.035 * s, 0.5);
    ctx.strokeStyle = OL; ctx.lineWidth = ow * 0.8; ctx.beginPath(); ctx.moveTo(0.97 * s, 0.21 * s); ctx.lineTo(0.84 * s, 0.22 * s); ctx.stroke();
    eye(ctx, 0.28 * s, -0.02 * s, 0.055 * s, ow, st.eyes, shade(col, -0.1));
    ear(ctx, [0.1 * s, -0.08 * s], [0.06 * s, -0.4 * big * s], 0.11 * s * big, col, shade(col, -0.35), ow, st.earFlick);
    if (T.mane) { ctx.beginPath(); ctx.moveTo(0.04 * s, -0.1 * s); ctx.quadraticCurveTo(0.2 * s, -0.2 * s, 0.3 * s, -0.06 * s); ctx.quadraticCurveTo(0.18 * s, -0.08 * s, 0.1 * s, -0.02 * s); ctx.closePath(); fillStroke(ctx, T.mane, ow * 0.7); }
  },
  bovine(ctx, T, a, col, s, ow, st) {
    const buf = T.horn === "buffalo";
    if (buf) { ctx.beginPath(); ctx.moveTo(0.02 * s, -0.1 * s); ctx.quadraticCurveTo(-0.55 * s, -0.4 * s, -0.62 * s, 0.05 * s); ctx.quadraticCurveTo(-0.5 * s, -0.18 * s, 0.1 * s, 0.0); ctx.closePath(); fillStroke(ctx, T.hornCol, ow); }
    // latakte kaan (zebu)
    ear(ctx, [0.04 * s, 0.04 * s], [-0.3 * s, 0.32 * s], 0.15 * s, shade(col, -0.08), "#e9b2a6", ow, st.earFlick * 0.6);
    ctx.save(); ctx.translate(0.55 * s, 0.25 * s); ctx.rotate(st.jaw * 0.35);
    shape(ctx, [[0, 0], [0.42, 0.02], [0.44, 0.09], [0.2, 0.12], [-0.02, 0.08]], s, col, ow); ctx.restore();
    shape(ctx, [[-0.05, -0.06], [0.05, -0.15], [0.32, -0.15], [0.7, -0.08], [0.92, -0.02], [1.02, 0.12], [0.98, 0.27], [0.84, 0.3], [0.56, 0.3], [0.3, 0.36], [0.1, 0.32], [-0.04, 0.14]], s, col, ow);
    if (!buf && T.col !== "#3a3430") { ell(ctx, 0.2 * s, -0.02 * s, 0.14 * s, 0.1 * s, 0.2); ctx.fillStyle = shade(col, -0.06); ctx.fill(); }
    ell(ctx, 0.92 * s, 0.14 * s, 0.13 * s, 0.15 * s); fillStroke(ctx, T.muzzle, ow * 0.8);
    nostril(ctx, 0.98 * s, 0.08 * s, 0.03 * s, 0.8);
    ctx.strokeStyle = OL; ctx.lineWidth = ow * 0.7; ctx.beginPath(); ctx.moveTo(0.99 * s, 0.25 * s); ctx.lineTo(0.82 * s, 0.27 * s); ctx.stroke();
    eye(ctx, 0.28 * s, 0.0, 0.05 * s, ow, st.eyes, shade(col, -0.12));
    if (!buf) { ctx.lineCap = "round"; ctx.strokeStyle = OL; ctx.lineWidth = 0.07 * s + ow * 2; ctx.beginPath(); ctx.moveTo(0.06 * s, -0.12 * s); ctx.quadraticCurveTo(0.0, -0.3 * s, 0.1 * s, -0.38 * s); ctx.stroke(); ctx.strokeStyle = T.hornCol; ctx.lineWidth = 0.07 * s; ctx.stroke(); }
    ctx.fillStyle = shade(col, -0.25); ell(ctx, 0.05 * s, -0.13 * s, 0.08 * s, 0.04 * s); ctx.fill();
  },
  caprine(ctx, T, a, col, s, ow, st) {
    ctx.lineCap = "round"; ctx.strokeStyle = OL; ctx.lineWidth = 0.07 * s + ow * 2; ctx.beginPath(); ctx.moveTo(0.12 * s, -0.1 * s); ctx.quadraticCurveTo(-0.05 * s, -0.42 * s, -0.32 * s, -0.3 * s); ctx.stroke(); ctx.strokeStyle = T.hornCol; ctx.lineWidth = 0.07 * s; ctx.stroke();
    ctx.save(); ctx.translate(0.5 * s, 0.17 * s); ctx.rotate(st.jaw * 0.35); shape(ctx, [[0, 0], [0.42, 0.02], [0.4, 0.08], [0.05, 0.08]], s, col, ow); ctx.restore();
    shape(ctx, [[-0.04, -0.04], [0.06, -0.12], [0.3, -0.12], [0.72, -0.02], [0.96, 0.06], [1.0, 0.14], [0.93, 0.21], [0.62, 0.2], [0.35, 0.28], [0.12, 0.26], [-0.03, 0.12]], s, col, ow);
    if (T.beard) { ctx.beginPath(); ctx.moveTo(0.7 * s, 0.2 * s); ctx.quadraticCurveTo(0.62 * s, 0.42 * s, 0.6 * s, 0.5 * s); ctx.lineTo(0.78 * s, 0.22 * s); ctx.closePath(); fillStroke(ctx, shade(col, -0.15), ow * 0.8); }
    nostril(ctx, 0.95 * s, 0.1 * s, 0.025 * s);
    eye(ctx, 0.3 * s, 0.0, 0.055 * s, ow, st.eyes, shade(col, -0.1));
    ear(ctx, [0.08 * s, 0.0], [-0.28 * s, 0.14 * s], 0.11 * s, shade(col, -0.05), shade(col, 0.25), ow, st.earFlick);
  },
  cervine(ctx, T, a, col, s, ow, st) {
    if (T.antler) { const c = "#6e4f32"; ctx.lineCap = "round"; const br = (pts3, w) => { ctx.strokeStyle = OL; ctx.lineWidth = w + ow * 1.6; ctx.beginPath(); ctx.moveTo(pts3[0][0] * s, pts3[0][1] * s); for (const q of pts3.slice(1)) ctx.lineTo(q[0] * s, q[1] * s); ctx.stroke(); ctx.strokeStyle = c; ctx.lineWidth = w; ctx.stroke(); };
      br([[0.1, -0.1], [0.0, -0.55], [-0.25, -0.95], [-0.45, -1.15]], 0.045 * s); br([[0.02, -0.45], [0.25, -0.75]], 0.035 * s); br([[-0.2, -0.88], [-0.1, -1.15]], 0.03 * s); }
    ear(ctx, [0.05 * s, -0.06 * s], [-0.32 * s, -0.32 * s], 0.16 * s, shade(col, -0.15), null, ow, st.earFlick * 0.5);
    shape(ctx, [[-0.04, -0.04], [0.06, -0.13], [0.3, -0.12], [0.7, -0.03], [0.95, 0.06], [1.0, 0.14], [0.94, 0.21], [0.62, 0.2], [0.35, 0.28], [0.12, 0.26], [-0.03, 0.12]], s, col, ow);
    ell(ctx, 0.95 * s, 0.12 * s, 0.07 * s, 0.07 * s); ctx.fillStyle = T.muzzle; ctx.fill();
    ctx.fillStyle = "#ffffff"; ell(ctx, 0.75 * s, 0.22 * s, 0.14 * s, 0.04 * s); ctx.fill();
    eye(ctx, 0.3 * s, -0.01 * s, 0.065 * s, ow, st.eyes);
    ear(ctx, [0.08 * s, -0.08 * s], [-0.22 * s, -0.42 * s], 0.17 * s, col, "#e9c9b8", ow, st.earFlick);
  },
  canine(ctx, T, a, col, s, ow, st) {
    const big = T.ears === "big" ? 1.35 : 1;
    if (T.ears !== "floppy") ear(ctx, [0.1 * s, -0.24 * s], [-0.02 * s, -0.62 * big * s], 0.17 * s * big, shade(col, -0.15), null, ow, st.earFlick * 0.6);
    // neeche ka jabda
    ctx.save(); ctx.translate(0.48 * s, 0.1 * s); ctx.rotate(st.jaw * 0.55);
    shape(ctx, [[0, -0.02], [0.42, 0.0], [0.44, 0.06], [0.2, 0.1], [0.0, 0.08]], s, shade(col, 0.1), ow);
    if (st.jaw > 0.15) { ell(ctx, 0.25 * s, 0.03 * s, 0.14 * s, 0.035 * s); ctx.fillStyle = "#e3687a"; ctx.fill(); }
    ctx.restore();
    shape(ctx, [[-0.06, 0.0], [0.0, -0.22], [0.22, -0.3], [0.45, -0.22], [0.56, -0.1], [0.95, -0.05], [1.0, 0.03], [0.96, 0.1], [0.62, 0.12], [0.42, 0.2], [0.18, 0.22], [0.0, 0.14]], s, col, ow);
    ctx.fillStyle = T.belly; ctx.beginPath(); ctx.moveTo(0.5 * s, 0.1 * s); ctx.quadraticCurveTo(0.75 * s, 0.14 * s, 0.95 * s, 0.09 * s); ctx.lineTo(0.62 * s, 0.03 * s); ctx.closePath(); ctx.fill();
    ell(ctx, 0.98 * s, -0.02 * s, 0.06 * s, 0.05 * s); fillStroke(ctx, T.nose || "#1d1512", ow * 0.6);
    ctx.strokeStyle = OL; ctx.lineWidth = ow * 0.8; ctx.beginPath(); ctx.moveTo(0.95 * s, 0.05 * s); ctx.quadraticCurveTo(0.8 * s, 0.11 * s, 0.6 * s, 0.1 * s); ctx.stroke();
    eye(ctx, 0.42 * s, -0.12 * s, 0.055 * s, ow, st.eyes);
    ctx.strokeStyle = shade(col, -0.4); ctx.lineWidth = ow; ctx.beginPath(); ctx.moveTo(0.34 * s, -0.2 * s); ctx.lineTo(0.47 * s, -0.19 * s); ctx.stroke();
    if (T.ears === "floppy") ear(ctx, [0.14 * s, -0.2 * s], [0.02 * s, 0.22 * s], 0.18 * s, shade(col, -0.2), null, ow, st.earFlick);
    else ear(ctx, [0.16 * s, -0.24 * s], [0.12 * s, -0.62 * big * s], 0.18 * s * big, col, T.sock ? "#2e221c" : "#e9b5aa", ow, st.earFlick);
  },
  feline(ctx, T, a, col, s, ow, st) {
    const cat = T.L < 0.6;
    ear(ctx, [0.12 * s, -0.24 * s], [cat ? 0.06 * s : 0.1 * s, cat ? -0.55 * s : -0.42 * s], cat ? 0.2 * s : 0.18 * s, shade(col, -0.15), null, ow, st.earFlick * 0.5);
    ctx.save(); ctx.translate(0.5 * s, 0.18 * s); ctx.rotate(st.jaw * 0.6);
    shape(ctx, [[0, -0.02], [0.3, 0.0], [0.3, 0.06], [0.1, 0.1], [-0.02, 0.06]], s, T.belly, ow);
    if (st.jaw > 0.2) { ctx.fillStyle = "#ffffff"; for (const xx of [0.05, 0.24]) { ctx.beginPath(); ctx.moveTo(xx * s, 0); ctx.lineTo((xx + 0.02) * s, -0.06 * s); ctx.lineTo((xx + 0.04) * s, 0); ctx.fill(); } }
    ctx.restore();
    if (st.jaw > 0.2) { ell(ctx, 0.62 * s, 0.18 * s, 0.14 * s, 0.07 * st.jaw * s); ctx.fillStyle = "#7a1e22"; ctx.fill(); }
    shape(ctx, [[-0.04, 0.02], [0.02, -0.22], [0.3, -0.3], [0.55, -0.22], [0.7, -0.1], [0.82, 0.0], [0.84, 0.08], [0.76, 0.18], [0.5, 0.22], [0.25, 0.26], [0.05, 0.18]], s, col, ow);
    ell(ctx, 0.72 * s, 0.1 * s, 0.11 * s, 0.08 * s); ctx.fillStyle = T.belly; ctx.fill();
    ctx.beginPath(); ctx.moveTo(0.76 * s, 0.02 * s); ctx.lineTo(0.85 * s, 0.02 * s); ctx.lineTo(0.8 * s, 0.07 * s); ctx.closePath(); fillStroke(ctx, T.nose || "#3a2420", ow * 0.6);
    if (T.stripes) { ctx.strokeStyle = T.stripes; ctx.lineWidth = 0.035 * s; ctx.lineCap = "round"; for (const [x1, y1, x2, y2] of [[0.2, -0.27, 0.25, -0.15], [0.32, -0.29, 0.33, -0.18], [0.02, -0.05, 0.16, -0.02], [0.03, 0.08, 0.17, 0.08], [0.48, -0.24, 0.42, -0.16]]) { ctx.beginPath(); ctx.moveTo(x1 * s, y1 * s); ctx.lineTo(x2 * s, y2 * s); ctx.stroke(); } }
    // aankh: badaam
    if (st.eyes) eye(ctx, 0.52 * s, -0.1 * s, 0.05 * s, ow, true);
    else { ctx.beginPath(); ctx.moveTo(0.44 * s, -0.1 * s); ctx.quadraticCurveTo(0.52 * s, -0.17 * s, 0.6 * s, -0.11 * s); ctx.quadraticCurveTo(0.52 * s, -0.05 * s, 0.44 * s, -0.1 * s); fillStroke(ctx, cat ? "#c8d84a" : "#e8c04a", ow * 0.7); ell(ctx, 0.53 * s, -0.11 * s, 0.014 * s, 0.04 * s); ctx.fillStyle = "#111"; ctx.fill(); }
    ctx.strokeStyle = "rgba(255,255,255,0.9)"; ctx.lineWidth = Math.max(1, ow * 0.4);
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(0.74 * s, 0.1 * s); ctx.lineTo(1.05 * s, (0.02 + i * 0.07) * s); ctx.stroke(); }
    ear(ctx, [0.18 * s, -0.25 * s], [cat ? 0.18 * s : 0.2 * s, cat ? -0.56 * s : -0.44 * s], cat ? 0.2 * s : 0.19 * s, col, cat ? "#eaa0a8" : "#2a1d18", ow, st.earFlick);
  },
  elephant(ctx, T, a, col, s, ow, st) {
    // soond: tapered, lehrati (aadhar se nok tak der se)
    const n = 12, pts = []; let A = 1.3, px = 0.82 * s, py = 0.22 * s;
    for (let i = 0; i <= n; i++) {
      pts.push([px, py]); const k = i / n;
      A += (0.04 + Math.sin(st.t * 1.5 - k * 3) * 0.05) * (st.mode === "roar" ? -2.2 : 1) + (st.mode === "graze" || st.mode === "drink" ? 0.03 : 0);
      px += Math.cos(A) * 0.11 * s; py += Math.sin(A) * 0.11 * s;
    }
    taperedPath(ctx, pts, pts.map((_, i) => s * (0.3 - 0.21 * i / n))); fillStroke(ctx, col, ow);
    ctx.strokeStyle = shade(col, -0.25); ctx.lineWidth = ow * 0.6; for (let i = 3; i < n; i++) { const [qx, qy] = pts[i]; const w = s * (0.3 - 0.21 * i / n) * 0.45; ctx.beginPath(); ctx.moveTo(qx - w, qy); ctx.lineTo(qx + w, qy); ctx.stroke(); }
    if (T.tusk) { ctx.beginPath(); ctx.moveTo(0.66 * s, 0.34 * s); ctx.quadraticCurveTo(0.95 * s, 0.62 * s, 1.15 * s, 0.5 * s); ctx.quadraticCurveTo(0.95 * s, 0.52 * s, 0.72 * s, 0.26 * s); ctx.closePath(); fillStroke(ctx, "#f6efdc", ow); }
    ctx.save(); ctx.translate(0.55 * s, 0.38 * s); ctx.rotate(st.jaw * 0.3); shape(ctx, [[0, 0], [0.12, -0.02], [0.12, 0.08], [-0.05, 0.1]], s, shade(col, 0.05), ow); ctx.restore();
    // sir: do gumbad (asian haathi)
    shape(ctx, [[-0.12, 0.12], [-0.08, -0.22], [0.15, -0.42], [0.35, -0.36], [0.5, -0.42], [0.72, -0.25], [0.88, 0.05], [0.82, 0.3], [0.62, 0.42], [0.35, 0.44], [0.08, 0.38]], s, col, ow);
    eye(ctx, 0.55 * s, -0.02 * s, 0.04 * s, ow, st.eyes, shade(col, -0.12));
    ctx.strokeStyle = shade(col, -0.3); ctx.lineWidth = ow * 0.7; ctx.beginPath(); ctx.arc(0.55 * s, -0.02 * s, 0.09 * s, 0.5, 2.3); ctx.stroke();
    // kaan (pankhe jaisa hilta)
    const fl = Math.sin(st.t * 1.6 + st.seed) * 0.12;
    ctx.save(); ctx.translate(0.15 * s, -0.12 * s); ctx.rotate(fl);
    shape(ctx, [[0, 0], [-0.05, -0.12], [-0.32, -0.08], [-0.42, 0.18], [-0.35, 0.5], [-0.18, 0.62], [-0.02, 0.45], [0.05, 0.2]], s, shade(col, -0.04), ow);
    ctx.strokeStyle = shade(col, -0.25); ctx.lineWidth = ow * 0.6; ctx.beginPath(); ctx.moveTo(-0.08 * s, 0.05 * s); ctx.quadraticCurveTo(-0.3 * s, 0.25 * s, -0.2 * s, 0.5 * s); ctx.stroke();
    ctx.restore();
  },
  camel(ctx, T, a, col, s, ow, st) {
    ear(ctx, [0.06 * s, -0.08 * s], [-0.06 * s, -0.24 * s], 0.09 * s, shade(col, -0.12), null, ow, st.earFlick);
    const ch = Math.sin(st.t * 3.5) * 0.02;
    shape(ctx, [[-0.05, 0.0], [0.08, -0.12], [0.4, -0.12], [0.75, -0.05], [0.95, 0.05], [1.0, 0.16], [0.97, 0.3 + ch], [0.84, 0.36 + ch], [0.6, 0.28], [0.3, 0.26], [0.06, 0.2]], s, col, ow);
    ctx.strokeStyle = OL; ctx.lineWidth = ow * 0.8; ctx.beginPath(); ctx.moveTo(0.98 * s, (0.24 + ch) * s); ctx.lineTo(0.8 * s, 0.26 * s); ctx.stroke();
    nostril(ctx, 0.95 * s, 0.08 * s, 0.03 * s, 0.6);
    eye(ctx, 0.32 * s, -0.02 * s, 0.06 * s, ow, st.eyes, shade(col, -0.12));
    ctx.strokeStyle = OL; ctx.lineWidth = ow * 0.8; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo((0.28 + i * 0.04) * s, -0.06 * s); ctx.lineTo((0.27 + i * 0.05) * s, -0.1 * s); ctx.stroke(); }
  },
  giraffe(ctx, T, a, col, s, ow, st) {
    for (const dx of [0, 0.08]) { ctx.lineCap = "round"; ctx.strokeStyle = OL; ctx.lineWidth = 0.06 * s + ow * 2; ctx.beginPath(); ctx.moveTo((0.08 + dx) * s, -0.1 * s); ctx.lineTo((0.02 + dx) * s, -0.36 * s); ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = 0.06 * s; ctx.stroke(); ell(ctx, (0.02 + dx) * s, -0.38 * s, 0.05 * s, 0.05 * s); fillStroke(ctx, "#4a2a14", ow); }
    ear(ctx, [0.05 * s, -0.04 * s], [-0.3 * s, -0.12 * s], 0.09 * s, col, "#e9c9a8", ow, st.earFlick);
    shape(ctx, [[-0.04, -0.04], [0.08, -0.12], [0.4, -0.1], [0.78, -0.02], [0.98, 0.08], [1.0, 0.18], [0.9, 0.25], [0.6, 0.22], [0.32, 0.28], [0.08, 0.24], [-0.04, 0.12]], s, col, ow);
    ctx.fillStyle = T.giraffe; ell(ctx, 0.3 * s, 0.12 * s, 0.07 * s, 0.05 * s); ctx.fill(); ell(ctx, 0.5 * s, 0.0, 0.05 * s, 0.04 * s); ctx.fill();
    nostril(ctx, 0.95 * s, 0.1 * s, 0.025 * s, 0.6);
    eye(ctx, 0.3 * s, -0.03 * s, 0.065 * s, ow, st.eyes, shade(col, -0.1));
  },
  pig(ctx, T, a, col, s, ow, st) {
    shape(ctx, [[-0.04, 0.0], [0.08, -0.28], [0.42, -0.26], [0.78, -0.1], [0.98, -0.04], [1.0, 0.16], [0.9, 0.22], [0.6, 0.3], [0.28, 0.36], [0.04, 0.24]], s, col, ow);
    ell(ctx, 0.98 * s, 0.06 * s, 0.06 * s, 0.13 * s); fillStroke(ctx, shade(col, -0.1), ow);
    nostril(ctx, 0.99 * s, 0.02 * s, 0.018 * s, 1.5); nostril(ctx, 0.99 * s, 0.11 * s, 0.018 * s, 1.5);
    ctx.strokeStyle = OL; ctx.lineWidth = ow * 0.8; ctx.beginPath(); ctx.moveTo(0.88 * s, 0.2 * s); ctx.quadraticCurveTo(0.75 * s, 0.24 * s, 0.66 * s, 0.2 * s); ctx.stroke();
    eye(ctx, 0.48 * s, -0.1 * s, 0.045 * s, ow, st.eyes);
    ear(ctx, [0.22 * s, -0.24 * s], [0.6 * s, -0.08 * s], 0.18 * s, shade(col, -0.08), shade(col, -0.2), ow, st.earFlick * 0.4);
  },
  bear(ctx, T, a, col, s, ow, st) {
    ell(ctx, 0.12 * s, -0.3 * s, 0.1 * s, 0.1 * s); fillStroke(ctx, col, ow);
    ctx.save(); ctx.translate(0.5 * s, 0.12 * s); ctx.rotate(st.jaw * 0.5); shape(ctx, [[0, 0], [0.4, 0.0], [0.38, 0.07], [0.05, 0.1]], s, T.muzzle, ow); ctx.restore();
    // shaggy (sloth bear)
    ctx.beginPath(); for (let i = 0; i <= 16; i++) { const an = Math.PI * 0.55 + (i / 16) * Math.PI * 1.2; const rr = (i % 2 ? 0.36 : 0.44) * s; ctx.lineTo(0.1 * s + Math.cos(an) * rr, 0.02 * s + Math.sin(an) * rr); } ctx.closePath(); fillStroke(ctx, col, ow);
    shape(ctx, [[0.0, 0.0], [0.08, -0.26], [0.36, -0.28], [0.58, -0.12], [0.95, -0.04], [1.0, 0.06], [0.92, 0.14], [0.62, 0.18], [0.36, 0.24], [0.08, 0.18]], s, col, ow);
    shape(ctx, [[0.55, -0.1], [0.95, -0.04], [1.0, 0.06], [0.92, 0.14], [0.6, 0.16], [0.5, 0.04]], s, T.muzzle, ow * 0.7);
    ell(ctx, 0.97 * s, 0.0, 0.05 * s, 0.045 * s); fillStroke(ctx, "#111", ow * 0.5);
    eye(ctx, 0.42 * s, -0.12 * s, 0.04 * s, ow, st.eyes);
  },
  rhino(ctx, T, a, col, s, ow, st) {
    ear(ctx, [0.06 * s, -0.16 * s], [-0.02 * s, -0.4 * s], 0.1 * s, shade(col, -0.1), null, ow, st.earFlick);
    shape(ctx, [[-0.06, 0.02], [0.05, -0.18], [0.4, -0.16], [0.75, -0.06], [0.96, 0.06], [1.0, 0.2], [0.9, 0.3], [0.62, 0.32], [0.32, 0.38], [0.05, 0.3]], s, col, ow);
    ctx.beginPath(); ctx.moveTo(0.72 * s, -0.06 * s); ctx.quadraticCurveTo(0.84 * s, -0.42 * s, 0.7 * s, -0.5 * s); ctx.quadraticCurveTo(0.74 * s, -0.25 * s, 0.56 * s, -0.11 * s); ctx.closePath(); fillStroke(ctx, "#cfc6b2", ow);
    nostril(ctx, 0.93 * s, 0.14 * s, 0.025 * s, 0.6);
    eye(ctx, 0.32 * s, -0.02 * s, 0.035 * s, ow, st.eyes, shade(col, -0.12));
    ctx.strokeStyle = shade(col, -0.3); ctx.lineWidth = ow * 0.7; ctx.beginPath(); ctx.arc(0.15 * s, 0.15 * s, 0.16 * s, 0.3, 1.9); ctx.stroke();
  },
  monkey(ctx, T, a, col, s, ow, st) {
    ell(ctx, 0.12 * s, 0.0, 0.08 * s, 0.1 * s); fillStroke(ctx, T.face, ow);
    // langur: chandi jaise baal ka ghera
    ctx.beginPath(); for (let i = 0; i <= 18; i++) { const an = (i / 18) * Math.PI * 2; const rr = (i % 2 ? 0.34 : 0.4) * s; ctx.lineTo(0.38 * s + Math.cos(an) * rr, Math.sin(an) * rr * 0.95); } ctx.closePath(); fillStroke(ctx, col, ow);
    shape(ctx, [[0.32, -0.25], [0.62, -0.22], [0.78, -0.05], [0.8, 0.14], [0.66, 0.28], [0.42, 0.26], [0.3, 0.05]], s, T.face, ow);
    ctx.fillStyle = "#ffffff"; ell(ctx, 0.58 * s, -0.1 * s, 0.05 * s, 0.035 * s); ctx.fill(); ell(ctx, 0.6 * s, -0.1 * s, 0.022 * s, 0.025 * s); ctx.fillStyle = "#c88a2a"; ctx.fill();
    if (st.eyes) { ctx.strokeStyle = "#888"; ctx.lineWidth = ow; ctx.beginPath(); ctx.moveTo(0.53 * s, -0.1 * s); ctx.lineTo(0.63 * s, -0.1 * s); ctx.stroke(); }
    ctx.strokeStyle = "#5a504a"; ctx.lineWidth = ow * 0.7; ctx.beginPath(); ctx.moveTo(0.7 * s, 0.18 * s); ctx.quadraticCurveTo(0.62 * s, 0.22 * s, 0.56 * s, 0.18 * s); ctx.stroke();
  },
  rabbit(ctx, T, a, col, s, ow, st) {
    const sq = !!T.squirrel;
    if (!sq) for (const k of [0, 1]) ear(ctx, [(0.22 - k * 0.06) * s, -0.24 * s], [(-0.25 - k * 0.1) * s, (-1.0 + k * 0.08) * s], 0.2 * s, k ? shade(col, -0.12) : col, k ? null : "#efb4bc", ow, st.earFlick * 0.6 + k * 0.1);
    else ear(ctx, [0.2 * s, -0.24 * s], [0.12 * s, -0.48 * s], 0.13 * s, col, "#d8a888", ow, st.earFlick);
    shape(ctx, [[-0.04, 0.02], [0.04, -0.24], [0.38, -0.28], [0.72, -0.12], [0.88, 0.02], [0.86, 0.14], [0.6, 0.26], [0.26, 0.28], [0.04, 0.18]], s, col, ow);
    ell(ctx, 0.66 * s, 0.1 * s, 0.14 * s, 0.1 * s); ctx.fillStyle = T.belly; ctx.fill();
    ell(ctx, 0.86 * s, 0.04 * s, 0.035 * s, 0.03 * s); fillStroke(ctx, "#d87a8a", ow * 0.5);
    eye(ctx, 0.46 * s, -0.08 * s, 0.07 * s, ow, st.eyes);
    ctx.strokeStyle = "rgba(60,40,30,0.6)"; ctx.lineWidth = 1; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(0.82 * s, 0.08 * s); ctx.lineTo(1.15 * s, (0.0 + i * 0.07) * s); ctx.stroke(); }
  },
};

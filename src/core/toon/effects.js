// Effects — aag, dhuaan, dhool, paani ke chhinte, chamak. Sab particle physics.
const G = 9.81;

export function makeParticles(kind, x, y, count = 24, seed = 1) {
  let s = seed >>> 0;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const P = [];
  for (let i = 0; i < count; i++) {
    const a = rnd() * Math.PI * 2;
    const sp = kind === "fire" ? 20 + rnd() * 45 : 8 + rnd() * 30;
    P.push({
      x: x + (rnd() - 0.5) * 14, y: y + (rnd() - 0.5) * 8,
      vx: Math.cos(a) * sp * (kind === "smoke" ? 0.4 : 1),
      vy: kind === "fire" ? -(40 + rnd() * 60) : -(10 + rnd() * 40),
      life: 0, max: 0.6 + rnd() * 1.4, r: 2 + rnd() * 5,
    });
  }
  return { kind, x, y, P, seed };
}

export function stepParticles(F, dt) {
  for (const p of F.P) {
    p.life += dt;
    // aag/dhua upar, dhool neeche girta
    if (F.kind === "dust") p.vy += 900 * dt;          // px/s² — dhool wapas girti hai
    else p.vy -= (F.kind === "fire" ? 260 : 70) * dt;  // px/s² — garmi se upar
    p.vx *= 0.985;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.life > p.max) {
      p.life = 0;
      p.max = 0.6 + Math.random() * 1.4;
      p.x = F.x + (Math.random() - 0.5) * 14;
      p.y = F.y + (Math.random() - 0.5) * 8;
      p.vy = -(20 + Math.random() * 40);
      p.vx = (Math.random() - 0.5) * 20;
    }
  }
}

export function drawParticles(ctx, F) {
  ctx.save();
  if (F.kind === "fire") ctx.globalCompositeOperation = "lighter";
  for (const p of F.P) {
    const k = p.life / p.max;
    const a = (1 - k) * (F.kind === "smoke" ? 0.32 : F.kind === "dust" ? 0.28 : 0.75);
    const r = p.r * (F.kind === "smoke" ? 1 + k * 2.2 : 1 - k * 0.55);
    if (F.kind === "fire") {
      ctx.fillStyle = `rgba(${255},${Math.round(180 - k * 120)},${Math.round(60 - k * 60)},${a})`;
    } else if (F.kind === "smoke") {
      ctx.fillStyle = `rgba(90,95,105,${a})`;
    } else if (F.kind === "dust") {
      ctx.fillStyle = `rgba(170,150,120,${a})`;
    } else {
      ctx.fillStyle = `rgba(200,225,245,${a})`;
    }
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(0.6, r), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// mashal / diya — aag + roshni ka ghera
export function drawTorch(ctx, x, y, t, scale = 1) {
  const fl = 0.82 + 0.12 * Math.sin(t * 9.1) + 0.06 * Math.sin(t * 21.7);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const [r, a] of [[46, 0.16], [110, 0.07], [240, 0.03]]) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * scale);
    g.addColorStop(0, `rgba(255,196,120,${a * fl})`);
    g.addColorStop(1, "rgba(255,150,60,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r * scale, 0, Math.PI * 2); ctx.fill();
  }
  // lau
  ctx.fillStyle = `rgba(255,${Math.round(200 * fl)},${Math.round(90 * fl)},0.95)`;
  ctx.beginPath();
  ctx.ellipse(x, y - 4 * scale, 4 * scale, 9 * scale * fl, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// bijli ki lakeer (toofan me)
export function drawBolt(ctx, x, y0, y1, seed = 1) {
  let s = seed >>> 0;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  ctx.save();
  ctx.strokeStyle = "rgba(235,245,255,0.9)";
  ctx.lineWidth = 2.5;
  ctx.shadowColor = "rgba(180,210,255,0.9)";
  ctx.shadowBlur = 18;
  ctx.beginPath();
  let cx = x, cy = y0;
  ctx.moveTo(cx, cy);
  while (cy < y1) {
    cx += (rnd() - 0.5) * 46;
    cy += 26 + rnd() * 34;
    ctx.lineTo(cx, cy);
  }
  ctx.stroke();
  ctx.restore();
}

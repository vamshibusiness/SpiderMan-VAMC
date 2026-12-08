// A few tiny spiders that rappel down from the top of the screen on silk threads.
// Drawn on a 2D canvas (cheap): shaded abdomen + cephalothorax, 8 two-segment legs
// that twitch independently, a thread that stays attached to the spinnerets.
// Objects are pooled; at most `maxAlive` exist at once.

const rand = (a, b) => a + Math.random() * (b - a);

// Leg layout (right side; mirrored for the left). Angles in radians, 0 = outward (+x),
// positive = toward the head (+y). Front legs reach forward, rear legs trail back.
const LEGS = [
  { a: 1.05, l1: 1.15, l2: 1.35, bend: 0.75 },
  { a: 0.38, l1: 1.20, l2: 1.45, bend: 0.65 },
  { a: -0.22, l1: 1.20, l2: 1.45, bend: -0.55 },
  { a: -0.80, l1: 1.10, l2: 1.30, bend: -0.70 },
];

export class FallingSpiders {
  constructor(canvas, cfg) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.cfg = cfg;
    this.items = []; this.pool = [];
    this.spawnIn = rand(0.5, 2.5);
    this.w = 0; this.h = 0; this.dpr = 1; this.time = 0;
  }

  resize(w, h, dpr) {
    this.w = w; this.h = h; this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = w + 'px'; this.canvas.style.height = h + 'px';
  }

  _spawn() {
    const s = this.pool.pop() || {};
    s.size = rand(4.6, 10.5);                         // body unit; whole spider ~ 1.7 * size long
    s.x0 = rand(0.04, 0.96) * this.w;
    s.y = -rand(8, 40);
    s.vy = 0;
    s.vMax = rand(26, 70) * (0.7 + s.size / 20);      // bigger (closer) spiders drop a bit faster
    s.mode = 'drop'; s.modeT = rand(1.2, 3.2);
    s.phase = rand(0, 6.28); s.freq = rand(0.7, 1.5); s.swing = rand(5, 15);
    s.twist = rand(0, 6.28); s.twistF = rand(0.3, 0.8);
    s.legPhase = rand(0, 6.28); s.legF = rand(5, 9);
    s.alpha = rand(0.62, 0.95);
    this.items.push(s);
  }

  update(dt) {
    this.time += dt;
    this.spawnIn -= dt;
    if (this.spawnIn <= 0) {
      if (this.items.length < this.cfg.maxAlive) this._spawn();
      this.spawnIn = rand(this.cfg.spawnMin, this.cfg.spawnMax);
    }
    for (let i = this.items.length - 1; i >= 0; i--) {
      const s = this.items[i];
      s.modeT -= dt;
      if (s.modeT <= 0) {                              // stop-and-go descent on the thread
        if (s.mode === 'drop') { s.mode = 'hang'; s.modeT = rand(0.7, 2.0); }
        else { s.mode = 'drop'; s.modeT = rand(1.4, 3.6); }
      }
      // Gravity-like acceleration toward the target speed; hanging brakes (slight rebound).
      const target = s.mode === 'drop' ? s.vMax : -4;
      const rate = s.mode === 'drop' ? 1.1 : 3.0;
      s.vy += (target - s.vy) * Math.min(1, rate * dt);
      s.y += s.vy * dt;
      s.phase += s.freq * dt; s.twist += s.twistF * dt; s.legPhase += s.legF * dt * (s.mode === 'drop' ? 1 : 0.6);
      if (s.y > this.h + 40) { this.items.splice(i, 1); this.pool.push(s); }
    }
  }

  draw() {
    const g = this.ctx, d = this.dpr;
    g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, this.w, this.h);
    for (const s of this.items) this._drawSpider(g, s);
  }

  _drawSpider(g, s) {
    const lenFactor = Math.min(1, Math.max(0.15, s.y / 420));     // longer thread => larger swing
    const sway = Math.sin(s.phase) * s.swing * lenFactor;
    const x = s.x0 + sway;
    const y = s.y;
    const tilt = Math.atan2(sway * 0.5, Math.max(40, y)) + Math.sin(s.twist) * 0.12;
    const u = s.size;

    // Silk thread (fixed top point -> spinnerets), slight curve from the sway.
    g.save();
    g.globalAlpha = s.alpha * 0.55;
    g.strokeStyle = 'rgba(235,225,225,0.55)'; g.lineWidth = 0.7;
    g.beginPath(); g.moveTo(s.x0, -4);
    g.quadraticCurveTo(s.x0 + sway * 0.25, y * 0.5, x, y - 1.05 * u);
    g.stroke();
    g.restore();

    g.save();
    g.translate(x, y); g.rotate(tilt);
    g.globalAlpha = s.alpha;

    // Legs: head points +y (down). Thorax centre at (0, 0.15u).
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (let side = -1; side <= 1; side += 2) {
      for (let i = 0; i < 4; i++) {
        const L = LEGS[i];
        const wig = Math.sin(s.legPhase + i * 1.7 + (side > 0 ? 0 : 0.9)) * 0.22;
        const a1 = L.a + wig;
        const a2 = a1 + L.bend * 0.8 + wig * 0.8;
        const bx = side * 0.22 * u, by = (0.02 + i * 0.12) * u;
        const kx = bx + side * Math.cos(a1) * L.l1 * u, ky = by + Math.sin(a1) * L.l1 * u * 0.9 - 0.12 * u;
        const fx = kx + side * Math.cos(a2) * L.l2 * u, fy = ky + Math.sin(a2) * L.l2 * u;
        g.strokeStyle = '#0a0a0c'; g.lineWidth = Math.max(0.8, u * 0.17);
        g.beginPath(); g.moveTo(bx, by); g.lineTo(kx, ky); g.stroke();
        g.lineWidth = Math.max(0.6, u * 0.11);
        g.beginPath(); g.moveTo(kx, ky); g.lineTo(fx, fy); g.stroke();
        g.strokeStyle = 'rgba(150,130,140,0.35)'; g.lineWidth = Math.max(0.35, u * 0.04);
        g.beginPath(); g.moveTo(bx, by - u * 0.03); g.lineTo(kx, ky - u * 0.03); g.stroke();
      }
    }

    // Abdomen (top, attached to the thread) and cephalothorax.
    const ab = g.createRadialGradient(-0.18 * u, -0.78 * u, 0.05 * u, 0, -0.55 * u, 0.75 * u);
    ab.addColorStop(0, '#6e6670'); ab.addColorStop(0.35, '#26232a'); ab.addColorStop(1, '#050507');
    g.fillStyle = ab; g.beginPath(); g.ellipse(0, -0.5 * u, 0.5 * u, 0.7 * u, 0, 0, 6.2832); g.fill();
    const th = g.createRadialGradient(-0.1 * u, 0.05 * u, 0.03 * u, 0, 0.2 * u, 0.55 * u);
    th.addColorStop(0, '#5f5964'); th.addColorStop(0.5, '#1d1b20'); th.addColorStop(1, '#060608');
    g.fillStyle = th; g.beginPath(); g.ellipse(0, 0.22 * u, 0.34 * u, 0.42 * u, 0, 0, 6.2832); g.fill();
    // Tiny eyes + abdomen sheen.
    g.fillStyle = 'rgba(210,195,205,0.65)';
    g.beginPath(); g.arc(-0.1 * u, 0.5 * u, Math.max(0.35, u * 0.055), 0, 6.2832); g.arc(0.1 * u, 0.5 * u, Math.max(0.35, u * 0.055), 0, 6.2832); g.fill();
    g.strokeStyle = 'rgba(190,170,180,0.28)'; g.lineWidth = Math.max(0.4, u * 0.05);
    g.beginPath(); g.arc(0, -0.5 * u, 0.4 * u, 3.5, 4.5); g.stroke();
    g.restore();
  }

  dispose() { this.items.length = 0; this.pool.length = 0; this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height); }
}
